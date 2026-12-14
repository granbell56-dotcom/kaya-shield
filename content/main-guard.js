/* KAYA Shield : garde exécuté dans le contexte de la page (world MAIN).
   Neutralise window.open sans clic réel, ainsi que les requêtes vers des régies connues.
   L'état (activé, mode, modules, listes) est transmis par page-guard.js via l'évènement "kaya-shield-config". */
(() => {
  "use strict";
  // Valeurs par défaut tant que page-guard n'a pas transmis la configuration.
  let cfg = {active: true, lockCache: false, modules: {}, allow: [], block: ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com", "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com", "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com"]};
  window.addEventListener("kaya-shield-config", ev => { try { cfg = {...cfg, ...JSON.parse(ev.detail)}; } catch {} });

  const sig = /\/(pagead|gampad|adserver|popunder)(\/|\.|$)/i;
  const hostOf = u => { try { return new URL(String(u), location.href).hostname.toLowerCase(); } catch { return ""; } };
  const m = (h, r) => { r = String(r || "").trim().toLowerCase().replace(/^\*\./, ""); if (!r) return false; return r.includes(".") ? (h === r || h.endsWith("." + r)) : h.split(".").includes(r); };
  // Comparaison sur le nom d'hôte (et non sur toute l'URL) pour éviter les faux positifs sur les chemins/paramètres.
  const isBad = u => { const h = hostOf(u); if (!h || cfg.allow.some(r => m(h, r))) return false; return cfg.block.some(r => m(h, r)) || sig.test(String(u)); };
  const on = k => cfg.active && cfg.modules[k] !== false;
  const notify = (kind, url) => { try { window.dispatchEvent(new CustomEvent("kaya-shield-event", {detail: {kind, url: String(url || "")}})); } catch {} };
  const urlOf = i => { try { return typeof i === "string" ? i : i instanceof Request ? i.url : String(i); } catch { return ""; } };

  // Dernier clic réel : sert à distinguer un lien voulu d'un clic détourné par une pub (overlay, onclick caché).
  let lastClick = {t: -1e9, el: null};
  window.addEventListener("click", e => { if (e.isTrusted) lastClick = {t: performance.now(), el: e.target}; }, true);
  let opensThisClick = 0, lastOpenClickT = -1;
  const originOf = u => { try { return new URL(String(u), location.href).origin; } catch { return ""; } };
  // Le clic visait-il un vrai contrôle (lien vers cette même origine, bouton, champ) ?
  const intended = u => {
    const el = lastClick.el; if (!el || !el.closest) return false;
    const a = el.closest("a[href]");
    if (a) return originOf(a.href) === originOf(u);
    return !!el.closest("button,input,select,summary,label,[role=button],[role=link]");
  };

  const realOpen = window.open;
  window.open = function (url, ...rest) {
    const u = String(url || "");
    const noGesture = !(navigator.userActivation && navigator.userActivation.isActive);
    let block = on("popups") && (isBad(u) || noGesture);
    if (!block && on("popups") && originOf(u) !== location.origin) {
      // Pop-under typique : plusieurs ouvertures pour un seul clic, ou clic sur une zone qui n'est pas un lien vers cette destination.
      if (lastOpenClickT === lastClick.t) opensThisClick++; else { opensThisClick = 1; lastOpenClickT = lastClick.t; }
      if (opensThisClick > 1 || (cfg.mode === "STRICT" ? !(lastClick.el && lastClick.el.closest && lastClick.el.closest("a[href]") && intended(u)) : !intended(u))) block = true;
    }
    if (block) { notify("popup", u || "about:blank"); return null; }
    return realOpen.call(this, url, ...rest);
  };

  // Sites autorisés : interdiction de créer ou remplir des caches (Cache Storage) et d'enregistrer des service workers.
  try {
    let lastNote = -1e9;
    const deny = what => {
      const t = performance.now();
      if (t - lastNote > 5000) { lastNote = t; notify("cache", location.href); }
      return Promise.reject(new DOMException("Blocked by KAYA Shield: " + what, "SecurityError"));
    };
    if (typeof CacheStorage !== "undefined") {
      const open = CacheStorage.prototype.open;
      CacheStorage.prototype.open = function (...a) { return cfg.lockCache ? deny("caches.open") : open.apply(this, a); };
    }
    if (typeof Cache !== "undefined") for (const k of ["put", "add", "addAll"]) {
      const orig = Cache.prototype[k];
      if (orig) Cache.prototype[k] = function (...a) { return cfg.lockCache ? deny("cache." + k) : orig.apply(this, a); };
    }
    if (typeof ServiceWorkerContainer !== "undefined") {
      const reg = ServiceWorkerContainer.prototype.register;
      ServiceWorkerContainer.prototype.register = function (...a) { return cfg.lockCache ? deny("serviceWorker.register") : reg.apply(this, a); };
    }
  } catch {}

  // Note : assign/replace sont des propriétés non modifiables de l'instance `location` (LegacyUnforgeable),
  // elles ne peuvent pas être interceptées depuis Location.prototype. Les redirections sont couvertes
  // par le blocage des clics/formulaires (page-guard) et par les règles réseau (DNR).

  // Blocage des requêtes fetch / XHR / beacon vers des régies connues.
  try {
    const f = window.fetch;
    window.fetch = function (input, init) {
      const u = urlOf(input);
      if (on("scripts") && isBad(u)) { notify("tracker", u); return Promise.reject(new TypeError("Blocked by KAYA Shield")); }
      return f.call(this, input, init);
    };
    const xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, u, ...r) {
      if (on("scripts") && isBad(u)) { notify("tracker", u); u = "about:blank"; }
      return xo.call(this, method, u, ...r);
    };
    const sb = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    if (sb) navigator.sendBeacon = (u, d) => { if (on("scripts") && isBad(u)) { notify("tracker", u); return false; } return sb(u, d); };
  } catch {}
})();
