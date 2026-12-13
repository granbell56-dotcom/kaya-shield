/* KAYA Shield : observateur de page (monde isolé).
   Décisions synchrones basées sur la liste locale, sans attendre le background. */
(() => {
  "use strict";
  const api = globalThis.browser;
  let blocked = [], allow = [], enabled = true, mode = "AUTO", modules = {};
  const hostOf = u => { try { return new URL(u, location.href).hostname.toLowerCase(); } catch { return ""; } };
  const m = (h, r) => { r = String(r || "").trim().toLowerCase().replace(/^\*\./, ""); if (!r) return false; return r.includes(".") ? (h === r || h.endsWith("." + r)) : h.split(".").includes(r); };
  const sig = /\/(pagead|gampad|adserver|popunder)(\/|\.|$)/i;
  const isBad = u => { const h = hostOf(u); if (!h || allow.some(r => m(h, r))) return false; return blocked.some(r => m(h, r)) || sig.test(String(u)); };
  const active = () => enabled && mode !== "OBSERVATION";
  const on = k => modules[k] !== false;

  // Le garde du monde MAIN ne peut pas lire le stockage : on lui transmet l'état courant (chaîne JSON, sûre entre mondes).
  const pushConfig = () => { try { window.dispatchEvent(new CustomEvent("kaya-shield-config", {detail: JSON.stringify({active: active(), mode, modules, block: blocked, allow})})); } catch {} };

  api.storage.local.get(["block", "allow", "enabled", "mode", "modules"]).then(d => {
    blocked = d.block || []; allow = d.allow || []; enabled = d.enabled !== false; mode = d.mode || "AUTO"; modules = d.modules || {};
    pushConfig();
  });
  api.storage.onChanged.addListener(c => {
    if (c.block) blocked = c.block.newValue || [];
    if (c.allow) allow = c.allow.newValue || [];
    if (c.enabled) enabled = c.enabled.newValue !== false;
    if (c.mode) mode = c.mode.newValue || "AUTO";
    if (c.modules) modules = c.modules.newValue || {};
    if (c.block || c.allow || c.enabled || c.mode || c.modules) pushConfig();
  });

  const send = (category, url, detail = "", key = "scripts", type = "", action = "observed") =>
    api.runtime.sendMessage({type: "KAYA_EVENT", module: "Page Guardian", moduleKey: key, category, url: String(url || location.href), detail, resourceType: type, forcedAction: action}).catch(() => ({}));

  const visible = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return {width: Math.round(r.width), height: Math.round(r.height), visible: !!(r.width && r.height && s.display !== "none" && s.visibility !== "hidden")}; };

  // Les événements du garde MAIN world sont relayés au background.
  window.addEventListener("kaya-shield-event", ev => {
    const d = ev.detail || {};
    const map = {popup: "popups", redirect: "redirects", tracker: "scripts"};
    void send(d.kind, d.url, "Bloqué dans la page", map[d.kind] || "scripts", "", "blocked");
  });

  function scan(root) {
    for (const el of root.querySelectorAll?.('script[src],iframe[src],img[src],a[href],meta[http-equiv="refresh" i]') || []) {
      const u = el.src || el.href || el.content;
      if (!u) continue;
      if (isBad(u)) {
        if (active() && on("scripts") && (el.tagName === "SCRIPT" || el.tagName === "IFRAME" || el.tagName === "IMG")) { el.remove(); void send("resource", u, "Élément retiré", "scripts", el.tagName.toLowerCase(), "blocked"); continue; }
        void send("resource", u, "Signature connue", "scripts", el.tagName.toLowerCase());
      }
      if (el.tagName === "IFRAME" && on("iframes")) void send("iframe", u || "about:blank", JSON.stringify(visible(el)), "iframes", "sub_frame");
    }
  }

  // Décision SYNCHRONE : preventDefault avant que le navigateur navigue.
  document.addEventListener("click", ev => {
    const a = ev.composedPath().find(x => x?.tagName === "A" && x.href);
    if (a && isBad(a.href) && on("redirects")) {
      if (active()) { ev.preventDefault(); ev.stopImmediatePropagation(); void send("redirect", a.href, "Lien bloqué", "redirects", "", "blocked"); }
      else void send("redirect", a.href, "Lien détecté", "redirects");
    }
  }, true);
  document.addEventListener("submit", ev => {
    const f = ev.target;
    if (f?.action && isBad(f.action) && active() && on("redirects")) { ev.preventDefault(); ev.stopImmediatePropagation(); void send("redirect", f.action, "Formulaire bloqué", "redirects", "", "blocked"); }
  }, true);

  const observer = new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.matches?.("script[src],iframe[src],img[src]")) {
      const u = n.src;
      if (u && isBad(u) && active() && on("scripts")) { n.remove(); void send("resource", u, "Élément injecté retiré", "scripts", n.tagName.toLowerCase(), "blocked"); return; }
      if (n.tagName === "IFRAME" && on("iframes")) void send("iframe", u, JSON.stringify(visible(n)), "iframes", "sub_frame");
    }
    scan(n);
  })));
  observer.observe(document, {childList: true, subtree: true});
  document.addEventListener("DOMContentLoaded", () => scan(document), {once: true});

  // Ne retourne une promesse que pour nos messages : sinon Firefox prend cette réponse vide pour la réponse officielle.
  api.runtime.onMessage.addListener(msg => {
    if (msg?.type !== "PAGE_REPORT" && msg?.type !== "UNREGISTER_SW") return undefined;
    return (async () => {
    if (msg.type === "UNREGISTER_SW") {
      try {
        if (!msg.scope || new URL(msg.scope).origin !== location.origin) return {error: "Portée invalide"};
        const regs = await navigator.serviceWorker.getRegistrations();
        const r = regs.find(x => x.scope === msg.scope);
        return r ? {ok: await r.unregister()} : {error: "Introuvable"};
      } catch (e) { return {error: String(e)}; }
    }
    const frames = [...document.querySelectorAll("iframe")].map(f => ({url: f.src || "about:blank", ...visible(f)}));
    const scripts = [...document.scripts].map(x => ({url: x.src || "inline"}));
    let workers = [], resources = [];
    try {
      if (navigator.serviceWorker) workers = (await navigator.serviceWorker.getRegistrations()).map(r => ({scope: r.scope, active: r.active?.scriptURL || "", state: r.active?.state || "unknown"}));
      if (window.caches) for (const name of await caches.keys()) { const c = await caches.open(name); for (const q of await c.keys()) resources.push({name, url: q.url}); }
    } catch {}
    return {url: location.href, frames, scripts, workers, cacheResources: resources, limits: "Origine courante uniquement; iframes externes inaccessibles."};
    })();
  });
  addEventListener("pagehide", () => observer.disconnect(), {once: true});
})();
