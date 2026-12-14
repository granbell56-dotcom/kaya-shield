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
  // Page autorisée (allow) : on lui retire le droit d'écrire dans le cache (Cache Storage, service workers) si le module « cache » est actif.
  const lockCache = () => enabled && on("cache") && allow.some(r => m(location.hostname.toLowerCase(), r));
  const pushConfig = () => { try { window.dispatchEvent(new CustomEvent("kaya-shield-config", {detail: JSON.stringify({active: active(), mode, modules, block: blocked, allow, lockCache: lockCache()})})); } catch {} };

  api.storage.local.get(["block", "allow", "enabled", "mode", "modules"]).then(d => {
    blocked = d.block || []; allow = d.allow || []; enabled = d.enabled !== false; mode = d.mode || "AUTO"; modules = d.modules || {};
    pushConfig(); applyCss();
    if (document.readyState !== "loading") scan(document);
  });
  api.storage.onChanged.addListener(c => {
    if (c.block) blocked = c.block.newValue || [];
    if (c.allow) allow = c.allow.newValue || [];
    if (c.enabled) enabled = c.enabled.newValue !== false;
    if (c.mode) mode = c.mode.newValue || "AUTO";
    if (c.modules) modules = c.modules.newValue || {};
    if (c.block || c.allow || c.enabled || c.mode || c.modules) { pushConfig(); applyCss(); if (document.readyState !== "loading") scan(document); }
  });

  const send = (category, url, detail = "", key = "scripts", type = "", action = "observed") =>
    api.runtime.sendMessage({type: "KAYA_EVENT", module: "Page Guardian", moduleKey: key, category, url: String(url || location.href), detail, resourceType: type, forcedAction: action}).catch(() => ({}));

  const visible = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return {width: Math.round(r.width), height: Math.round(r.height), visible: !!(r.width && r.height && s.display !== "none" && s.visibility !== "hidden")}; };

  // Les événements du garde MAIN world sont relayés au background.
  window.addEventListener("kaya-shield-event", ev => {
    const d = ev.detail || {};
    const map = {popup: "popups", redirect: "redirects", tracker: "scripts", cache: "cache"};
    void send(d.kind, d.url, d.kind === "cache" ? "Écriture en cache refusée (site autorisé)" : "Bloqué dans la page", map[d.kind] || "scripts", "", "blocked");
  });

  // --- Masquage de TOUT élément qui référence un domaine bloqué (lien, image, cadre, script, attributs data-*, etc.).
  const ATTRS = ["src", "href", "data-src", "data-href", "data-url", "data-lazy-src", "srcset", "poster", "action"];
  const SEL = ATTRS.map(a => `[${a}]`).join(",") + ',meta[http-equiv="refresh" i]';
  const seen = new WeakSet();
  const badIn = (a, v) => { const parts = a === "srcset" ? v.split(",").map(x => x.trim().split(/\s+/)[0]) : [v]; return parts.find(x => x && isBad(x)) || ""; };
  const badUrlOf = el => {
    for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v) { const b = badIn(a, v); if (b) return b; } }
    if (el.tagName === "META") { const t = (el.getAttribute("content") || "").split(/url=/i)[1]; if (t && isBad(t.trim())) return t.trim(); }
    return "";
  };
  // Si l'élément est seul dans son conteneur vide de texte (cadre de bannière), on masque aussi le conteneur.
  const collapse = el => { let t = el; for (let i = 0; i < 2; i++) { const p = t.parentElement; if (!p || p === document.body || p === document.documentElement || p.children.length !== 1 || p.textContent.trim()) break; t = p; } return t; };
  function hideEl(el, u) {
    seen.add(el);
    const tag = el.tagName.toLowerCase();
    if (active() && (on("scripts") || on("ads"))) {
      if (tag === "script" || tag === "iframe" || tag === "meta") el.remove();
      else collapse(el).style.setProperty("display", "none", "important");
      void send("resource", u, "Élément masqué (référence un domaine bloqué)", "scripts", tag, "blocked");
    } else void send("resource", u, "Référence à un domaine bloqué", "scripts", tag);
  }
  function check(el) {
    if (el.nodeType !== 1 || seen.has(el) || /^(HTML|BODY|HEAD|LINK|STYLE)$/.test(el.tagName)) return;
    const u = badUrlOf(el);
    if (u) { hideEl(el, u); return; }
    if (el.tagName === "IFRAME" && on("iframes")) { seen.add(el); void send("iframe", el.src || "about:blank", JSON.stringify(visible(el)), "iframes", "sub_frame"); }
  }
  function scan(root) {
    if (root.nodeType === 1) check(root);
    for (const el of root.querySelectorAll?.(SEL) || []) check(el);
  }

  // Feuille de style instantanée (avant même que le HTML soit analysé) pour les domaines bloqués connus.
  let sheet = null, styleEl = null;
  function applyCss() {
    const doms = [...new Set(blocked.map(r => String(r || "").trim().toLowerCase().replace(/^\*\./, "")).filter(d => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) && !allow.some(a => m(d, a))))];
    const css = active() && on("ads") && doms.length ? doms.map(d => ATTRS.map(a => `[${a}*="//${d}"],[${a}*=".${d}/"]`).join(",")).join(",") + "{display:none!important}" : "";
    try {
      if (!sheet) sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      return;
    } catch {}
    try {
      if (!styleEl) { styleEl = document.createElement("style"); (document.head || document.documentElement).appendChild(styleEl); }
      styleEl.textContent = css;
    } catch {}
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

  const observer = new MutationObserver(ms => ms.forEach(r => {
    if (r.type === "attributes") { seen.delete(r.target); check(r.target); return; }
    r.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); });
  }));
  observer.observe(document, {childList: true, subtree: true, attributes: true, attributeFilter: ATTRS});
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
