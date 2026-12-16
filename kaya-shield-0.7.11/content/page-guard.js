/* KAYA Shield : observateur de page (monde isolé). */
(() => {
  "use strict";
  const api = globalThis.browser;
  if (!api?.storage?.local || !api?.runtime?.sendMessage) return;

  const DEFAULT_BLOCK = [
    "doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com",
    "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com",
    "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com", "korbo.fr"
  ];
  const DEFAULT_ALLOW = [
    "anime-sama", "googlevideo.com", "youtube.com", "ytimg.com",
    "gstatic.com", "googleapis.com", "recaptcha.net", "cloudflare.com"
  ];

  let blocked = [...DEFAULT_BLOCK];
  let allow = [...DEFAULT_ALLOW];
  let enabled = true;
  let mode = "AUTO";
  let modules = {
    network: true, ads: true, redirects: true, popups: true,
    iframes: true, scripts: true, workers: true, cache: true
  };

  const hostOf = u => {
    try { return new URL(u, location.href).hostname.toLowerCase(); } catch { return ""; }
  };
  const m = (h, r) => {
    r = String(r || "").trim().toLowerCase().replace(/^\*\./, "");
    if (!r || !h) return false;
    return r.includes(".") ? (h === r || h.endsWith("." + r)) : h.split(".").includes(r);
  };
  const sig = /\/(pagead|gampad|adserver|popunder)(\/|\.|$)/i;
  const isBad = u => {
    const h = hostOf(u);
    if (!h) return false;
    if (blocked.some(r => m(h, r))) return true;
    const siteAllowed = allow.some(r => m(location.hostname.toLowerCase(), r));
    const firstParty = h === location.hostname.toLowerCase() || h.endsWith("." + location.hostname.toLowerCase());
    if (siteAllowed && firstParty) return false;
    return sig.test(String(u));
  };
  const active = () => enabled && mode !== "OBSERVATION";
  const on = k => modules[k] !== false;
  const lockCache = () => enabled && on("cache") && allow.some(r => m(location.hostname.toLowerCase(), r));

  const pushConfig = () => {
    const config = {
      active: active(),
      mode,
      modules,
      block: blocked,
      allow,
      lockCache: lockCache()
    };
    // La configuration ne passe que par le port privé du pont, jamais par un CustomEvent page-visible.
    try { globalThis.__kayaBridgeV070?.sendConfig(config); } catch {}
  };

  const send = (category, url, detail = "", key = "scripts", type = "", action = "observed") => {
    let p;
    try { p = api.runtime.sendMessage({
      type: "KAYA_EVENT",
      module: "Page Guardian",
      moduleKey: key,
      category,
      url: String(url || location.href),
      detail,
      resourceType: type,
      forcedAction: action
    }); } catch { return; }
    if (p && typeof p.catch === "function") p.catch(() => ({}));
  };

  const visible = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return {
      width: Math.round(r.width),
      height: Math.round(r.height),
      visible: !!(r.width && r.height && s.display !== "none" && s.visibility !== "hidden")
    };
  };

  window.addEventListener("kaya-shield-event", ev => {
    const d = ev.detail || {};
    const kind = String(d.kind || "tracker").slice(0, 48);
    // Seul un refus réel est compté « bloqué » : une simple observation (ex. service worker déjà présent) ne doit pas gonfler le compteur.
    const BLOCKING = new Set(["popup", "redirect", "tracker", "cache", "tamper", "worker-blocked"]);
    const map = { popup: "popups", redirect: "redirects", tracker: "scripts", cache: "cache", "worker-blocked": "workers", "worker-register": "workers" };
    const refused = BLOCKING.has(kind);
    send(
      kind,
      String(d.url || location.href).slice(0, 4000),
      kind === "cache" ? "Écriture en cache refusée (site autorisé)" : refused ? "Bloqué dans la page" : "Observé dans la page",
      map[kind] || "scripts",
      "",
      refused ? "blocked" : "observed"
    );
  });

  const ATTRS = ["src", "href", "data-src", "data-href", "data-url", "data-lazy-src", "srcset", "poster", "action"];
  const SEL = ATTRS.map(a => `[${a}]`).join(",") + ',meta[http-equiv="refresh" i]';
  const seen = new WeakSet();

  const badIn = (a, v) => {
    const parts = a === "srcset" ? v.split(",").map(x => x.trim().split(/\s+/)[0]) : [v];
    return parts.find(x => x && isBad(x)) || "";
  };

  const badUrlOf = el => {
    for (const a of ATTRS) {
      const v = el.getAttribute?.(a);
      if (v) {
        const b = badIn(a, v);
        if (b) return b;
      }
    }
    if (el.tagName === "META") {
      const t = (el.getAttribute("content") || "").split(/url=/i)[1];
      if (t && isBad(t.trim())) return t.trim();
    }
    return "";
  };

  const collapse = el => {
    let t = el;
    for (let i = 0; i < 2; i++) {
      const p = t.parentElement;
      if (!p || p === document.body || p === document.documentElement || p.children.length !== 1 || p.textContent.trim()) break;
      t = p;
    }
    return t;
  };

  function hideEl(el, u) {
    seen.add(el);
    const tag = el.tagName.toLowerCase();
    if (active() && (on("scripts") || on("ads"))) {
      if (tag === "script" || tag === "iframe" || tag === "meta") el.remove();
      else collapse(el).style.setProperty("display", "none", "important");
      send("resource", u, "Élément masqué (référence un domaine bloqué)", "scripts", tag, "blocked");
    } else {
      send("resource", u, "Référence à un domaine bloqué", "scripts", tag);
    }
  }

  function check(el) {
    if (el.nodeType !== 1 || seen.has(el) || /^(HTML|BODY|HEAD|LINK|STYLE)$/.test(el.tagName)) return;
    const u = badUrlOf(el);
    if (u) {
      hideEl(el, u);
      return;
    }
    if (el.tagName === "IFRAME" && on("iframes")) {
      seen.add(el);
      send("iframe", el.src || "about:blank", JSON.stringify(visible(el)), "iframes", "sub_frame");
    }
  }

  function scan(root) {
    if (!root) return;
    if (root.nodeType === 1) check(root);
    for (const el of root.querySelectorAll?.(SEL) || []) check(el);
  }

  let sheet = null;
  let styleEl = null;

  function applyCss() {
    const doms = [
      ...new Set(
        blocked
          .map(r => String(r || "").trim().toLowerCase().replace(/^\*\./, ""))
          .filter(d => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) && (blocked.some(b => m(d, b)) || !allow.some(a => m(d, a))))
      )
    ].slice(0, 400);

    const css = active() && on("ads") && doms.length
      ? doms.map(d => ATTRS.map(a => `[${a}*="${d}"]`).join(",")).join(",") + "{display:none!important}"
      : "";

    try {
      if (!sheet) sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      if (!document.adoptedStyleSheets.includes(sheet)) {
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }
      return;
    } catch {}

    try {
      if (!styleEl) {
        styleEl = document.createElement("style");
        (document.head || document.documentElement)?.appendChild(styleEl);
      }
      styleEl.textContent = css;
    } catch {}
  }

  api.storage.local.get(["block", "allow", "enabled", "mode", "modules"]).then(d => {
    blocked = [...new Set([...DEFAULT_BLOCK, ...(Array.isArray(d.block) ? d.block : [])])];
    allow = [...new Set([...DEFAULT_ALLOW, ...(Array.isArray(d.allow) ? d.allow : [])])];
    enabled = d.enabled !== false;
    mode = d.mode || "AUTO";
    modules = { ...modules, ...(d.modules || {}) };
    pushConfig();
    applyCss();
    if (document.readyState !== "loading") scan(document);
  }).catch(() => {});

  api.storage.onChanged.addListener(c => {
    if (c.block) blocked = [...new Set([...DEFAULT_BLOCK, ...(Array.isArray(c.block.newValue) ? c.block.newValue : [])])];
    if (c.allow) allow = [...new Set([...DEFAULT_ALLOW, ...(Array.isArray(c.allow.newValue) ? c.allow.newValue : [])])];
    if (c.enabled) enabled = c.enabled.newValue !== false;
    if (c.mode) mode = c.mode.newValue || "AUTO";
    if (c.modules) modules = { ...modules, ...(c.modules.newValue || {}) };
    if (c.block || c.allow || c.enabled || c.mode || c.modules) {
      pushConfig();
      applyCss();
      if (document.readyState !== "loading") scan(document);
    }
  });

  document.addEventListener("click", ev => {
    const a = ev.composedPath?.().find(x => x?.tagName === "A" && x.href);
    if (a && isBad(a.href) && on("redirects")) {
      if (active()) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        send("redirect", a.href, "Lien bloqué", "redirects", "", "blocked");
      } else {
        send("redirect", a.href, "Lien détecté", "redirects");
      }
    }
  }, true);

  document.addEventListener("submit", ev => {
    const f = ev.target;
    if (f?.action && isBad(f.action) && active() && on("redirects")) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      send("redirect", f.action, "Formulaire bloqué", "redirects", "", "blocked");
    }
  }, true);

  const observer = new MutationObserver(ms => {
    for (const r of ms) {
      if (r.type === "attributes") {
        seen.delete(r.target);
        check(r.target);
      } else {
        r.addedNodes.forEach(n => {
          if (n.nodeType === 1) scan(n);
        });
      }
    }
  });

  if (document.documentElement) {
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }
  document.addEventListener("DOMContentLoaded", () => scan(document), { once: true });

  api.runtime.onMessage.addListener(msg => {
    if (msg?.type !== "PAGE_REPORT" && msg?.type !== "UNREGISTER_SW") return undefined;
    return (async () => {
      if (msg.type === "UNREGISTER_SW") {
        try {
          if (!msg.scope || new URL(msg.scope).origin !== location.origin) return { error: "Portée invalide" };
          const regs = await navigator.serviceWorker.getRegistrations();
          const r = regs.find(x => x.scope === msg.scope);
          return r ? { ok: await r.unregister() } : { error: "Introuvable" };
        } catch (e) {
          return { error: String(e) };
        }
      }
      const frames = [...document.querySelectorAll("iframe")].map(f => ({ url: f.src || "about:blank", ...visible(f) }));
      const scripts = [...document.scripts].map(x => ({ url: x.src || "inline" }));
      let workers = [];
      const resources = [];
      try {
        if (navigator.serviceWorker) {
          workers = (await navigator.serviceWorker.getRegistrations()).map(r => ({
            scope: r.scope,
            active: r.active?.scriptURL || "",
            state: r.active?.state || "unknown"
          }));
        }
        if (window.caches) {
          for (const name of await caches.keys()) {
            const c = await caches.open(name);
            for (const q of await c.keys()) resources.push({ name, url: q.url });
          }
        }
      } catch {}
      return {
        url: location.href,
        frames,
        scripts,
        workers,
        cacheResources: resources,
        limits: "Origine courante uniquement; iframes externes inaccessibles."
      };
    })();
  });

  addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();