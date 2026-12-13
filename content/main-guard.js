/* KAYA Shield : garde exécuté dans le contexte de la page (world MAIN).
   Neutralise window.open sans clic réel, ainsi que les redirections vers des régies connues. */
(() => {
  "use strict";
  const bad = /doubleclick|googlesyndication|googleadservices|popads|popcash|propellerads|adsterra|exoclick|onclicka|trafficjunky|adnxs|taboola|outbrain|\/(pagead|gampad|adserver|popunder)(\/|\.|$)/i;
  const notify = (kind, url) => { try { window.dispatchEvent(new CustomEvent("kaya-shield-event", {detail: {kind, url: String(url || "")}})); } catch {} };

  const realOpen = window.open;
  window.open = function (url, ...rest) {
    const u = String(url || "");
    const noGesture = !(navigator.userActivation && navigator.userActivation.isActive);
    if (bad.test(u) || noGesture) { notify("popup", u || "about:blank"); return null; }
    return realOpen.call(this, url, ...rest);
  };

  // Redirections via location.assign / replace vers des régies connues.
  try {
    const L = Location.prototype;
    for (const fn of ["assign", "replace"]) {
      const orig = L[fn];
      L[fn] = function (u) {
        if (bad.test(String(u))) { notify("redirect", u); return; }
        return orig.call(this, u);
      };
    }
  } catch {}

  // Blocage des requêtes fetch / XHR / beacon vers des régies connues.
  try {
    const f = window.fetch;
    window.fetch = function (input, init) {
      const u = typeof input === "string" ? input : (input && input.url) || "";
      if (bad.test(u)) { notify("tracker", u); return Promise.reject(new TypeError("Blocked by KAYA Shield")); }
      return f.call(this, input, init);
    };
    const xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u, ...r) {
      if (bad.test(String(u))) { notify("tracker", u); u = "about:blank"; }
      return xo.call(this, m, u, ...r);
    };
    const sb = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    if (sb) navigator.sendBeacon = (u, d) => { if (bad.test(String(u))) { notify("tracker", u); return false; } return sb(u, d); };
  } catch {}
})();
