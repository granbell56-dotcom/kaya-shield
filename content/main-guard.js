/* KAYA Shield : garde exécuté dans le contexte de la page (world MAIN).
   Neutralise window.open sans clic réel, ainsi que les requêtes vers des régies connues.
   L'état (activé, mode, modules, listes) est transmis par page-guard.js via l'évènement "kaya-shield-config". */
(() => {
  "use strict";
  // Valeurs par défaut tant que page-guard n'a pas transmis la configuration.
  let cfg = {active: true, modules: {}, allow: [], block: ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com", "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com", "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com"]};
  window.addEventListener("kaya-shield-config", ev => { try { cfg = {...cfg, ...JSON.parse(ev.detail)}; } catch {} });

  const sig = /\/(pagead|gampad|adserver|popunder)(\/|\.|$)/i;
  const hostOf = u => { try { return new URL(String(u), location.href).hostname.toLowerCase(); } catch { return ""; } };
  const m = (h, r) => { r = String(r || "").trim().toLowerCase().replace(/^\*\./, ""); if (!r) return false; return r.includes(".") ? (h === r || h.endsWith("." + r)) : h.split(".").includes(r); };
  // Comparaison sur le nom d'hôte (et non sur toute l'URL) pour éviter les faux positifs sur les chemins/paramètres.
  const isBad = u => { const h = hostOf(u); if (!h || cfg.allow.some(r => m(h, r))) return false; return cfg.block.some(r => m(h, r)) || sig.test(String(u)); };
  const on = k => cfg.active && cfg.modules[k] !== false;
  const notify = (kind, url) => { try { window.dispatchEvent(new CustomEvent("kaya-shield-event", {detail: {kind, url: String(url || "")}})); } catch {} };
  const urlOf = i => { try { return typeof i === "string" ? i : i instanceof Request ? i.url : String(i); } catch { return ""; } };

  const realOpen = window.open;
  window.open = function (url, ...rest) {
    const u = String(url || "");
    const noGesture = !(navigator.userActivation && navigator.userActivation.isActive);
    if (on("popups") && (isBad(u) || noGesture)) { notify("popup", u || "about:blank"); return null; }
    return realOpen.call(this, url, ...rest);
  };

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
