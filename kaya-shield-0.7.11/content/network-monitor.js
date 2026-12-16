/* Moniteur réseau léger qui signale les appels sans casser les propriétés non configurables. */
(() => {
  "use strict";
  try {
    const inspect = u => {
      try {
        if (!u) return;
        globalThis.__kayaReport?.("network", new URL(String(u), location.href).href, "low");
      } catch {}
    };
    const wrapIfConfigurable = (obj, key, fn) => {
      try {
        const desc = Object.getOwnPropertyDescriptor(obj, key);
        if (desc && desc.configurable === false && !desc.writable) return;
        const base = obj?.[key];
        if (typeof base !== "function") return;
        obj[key] = function (...a) {
          try { fn(a); } catch {}
          return base.apply(this, a);
        };
      } catch {}
    };

    wrapIfConfigurable(window, "fetch", a => inspect(typeof a[0] === "string" ? a[0] : a[0]?.url));
    wrapIfConfigurable(XMLHttpRequest.prototype, "open", a => inspect(a[1]));
    wrapIfConfigurable(navigator, "sendBeacon", a => inspect(a[0]));
  } catch (e) {
    console.warn("KAYA network monitor", e);
  }
})();