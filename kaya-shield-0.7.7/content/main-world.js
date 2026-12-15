/* KAYA Shield v0.7.5 : garde principale unifiée dans le contexte de la page (world MAIN). */
(() => {
  "use strict";
  if (window.__kayaLoaded) return;

  const ART = String.raw`
  ██╗  ██╗ █████╗ ██╗   ██╗ █████╗
  ██║ ██╔╝██╔══██╗╚██╗ ██╔╝██╔══██╗
  █████╔╝ ███████║ ╚████╔╝ ███████║
  ██╔═██╗ ██╔══██║  ╚██╔╝  ██╔══██║
  ██║  ██╗██║  ██║   ██║   ██║  ██║
  ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝`;

  const N = {
    defineProperty: Object.defineProperty,
    getOwnPropertyDescriptor: Object.getOwnPropertyDescriptor,
    apply: Reflect.apply,
    construct: Reflect.construct,
    URL: URL,
    Request: Request,
    Promise: Promise,
    reject: Promise.reject.bind(Promise),
    dispatch: window.dispatchEvent.bind(window),
    CustomEvent: CustomEvent,
    now: performance.now.bind(performance),
    setInterval: window.setInterval.bind(window),
    WeakMap: WeakMap,
    realOpen: window.open,
    realFetch: window.fetch,
    xhrOpen: XMLHttpRequest.prototype.open,
    xhrSend: XMLHttpRequest.prototype.send,
    realBeacon: navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null,
    realSubmit: HTMLFormElement.prototype.submit,
    realRequestSubmit: HTMLFormElement.prototype.requestSubmit,
    realSetAttr: Element.prototype.setAttribute,
    appendChild: Node.prototype.appendChild,
    insertBefore: Node.prototype.insertBefore,
    replaceChild: Node.prototype.replaceChild
  };

  const DEFAULT_BLOCK = [
    "doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com",
    "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com",
    "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com", "korbo.fr"
  ];
  const DEFAULT_ALLOW = [
    "anime-sama", "googlevideo.com", "youtube.com", "ytimg.com",
    "gstatic.com", "googleapis.com", "recaptcha.net", "cloudflare.com"
  ];

  let cfg = {
    active: true,
    mode: "AUTO",
    lockCache: false,
    modules: {
      network: true, ads: true, redirects: true, popups: true,
      iframes: true, scripts: true, workers: true, cache: true
    },
    allow: [...DEFAULT_ALLOW],
    block: [...DEFAULT_BLOCK]
  };

  let port = null;
  let token = "";
  let bannerPrinted = false;

  const printBanner = () => {
    if (bannerPrinted || window !== window.top) return;
    bannerPrinted = true;
    try {
      console.log("%c" + ART, "color:#00e5a0;font:bold 12px monospace;text-shadow:0 0 6px #00e5a0");
      console.log(
        "%c🛡 KAYA SHIELD %c everything under control",
        "background:#00e5a0;color:#000;padding:4px 10px;border-radius:4px 0 0 4px;font-weight:bold;font-size:13px",
        "background:#0b1f18;color:#00e5a0;padding:4px 10px;border-radius:0 4px 4px 0;font-size:13px"
      );
      console.log("%c✔ réseau  ✔ pop-ups  ✔ anti-altération  ✔ iframes", "color:#7fd9b8;font:12px monospace");
    } catch {}
  };

  const applyConfig = c => {
    if (!c || typeof c !== "object") return;
    cfg = {
      active: c.active !== false,
      mode: ["AUTO", "STRICT", "OBSERVATION", "CUSTOM"].includes(c.mode) ? c.mode : cfg.mode,
      lockCache: c.lockCache === true,
      modules: { ...cfg.modules, ...(c.modules && typeof c.modules === "object" ? c.modules : {}) },
      allow: [...new Set([...DEFAULT_ALLOW, ...(Array.isArray(c.allow) ? c.allow.slice(0, 5000) : [])])],
      block: [...new Set([...DEFAULT_BLOCK, ...(Array.isArray(c.block) ? c.block.slice(0, 5000) : [])])]
    };
    if (c.consoleBanner !== false) printBanner();
  };

  const log = (level, message, url = location.href) => {
    const cleanMsg = String(message || "").slice(0, 400);
    const cleanUrl = String(url || location.href).slice(0, 1800);
    try {
      port?.postMessage({ token, type: "LOG", level, message: cleanMsg, meta: { url: cleanUrl } });
    } catch {}
    try {
      N.dispatch(new N.CustomEvent("kaya-shield-event", { detail: { kind: level, url: cleanUrl } }));
    } catch {}
  };

  const validHandshake = e => {
    const d = e.data;
    if (
      port ||
      e.source !== window ||
      e.origin !== location.origin ||
      d?.__kayaShieldHandshake !== "v070" ||
      !/^[a-f0-9]{64}$/.test(d.token || "") ||
      !e.ports?.[0]
    ) return false;
    token = d.token;
    port = e.ports[0];
    return true;
  };

  const onHandshake = e => {
    if (validHandshake(e)) {
      window.removeEventListener("message", onHandshake, true);
      port.onmessage = x => {
        const p = x.data;
        if (!p || p.token !== token) return;
        if (p.type === "CONFIG") applyConfig(p.config);
      };
      port.start();
      port.postMessage({ token, type: "READY" });
    } else if (e.data?.__kayaShieldHandshake) {
      log("bridge-rejected", "Handshake forgé ignoré");
    }
  };
  window.addEventListener("message", onHandshake, true);

  window.addEventListener("kaya-shield-config", ev => {
    try {
      const parsed = typeof ev.detail === "string" ? JSON.parse(ev.detail) : ev.detail;
      applyConfig(parsed);
    } catch {}
  });

  const active = k => Boolean(cfg.active) && cfg.mode !== "OBSERVATION" && cfg.modules[k] !== false;
  const sig = /(?:^|\/)(?:pagead|gampad|adserver|popunder)(?:\/|\?|$)/i;

  const parseURL = u => {
    try { return new N.URL(String(u ?? ""), location.href); } catch { return null; }
  };
  const originOf = u => {
    const p = parseURL(u);
    return p ? p.origin : "";
  };
  const match = (h, r) => {
    r = String(r || "").trim().toLowerCase().replace(/^\*\./, "");
    if (!r || !h) return false;
    return r.includes(".") ? (h === r || h.endsWith("." + r)) : h.split(".").includes(r);
  };
  const isBad = u => {
    const s = String(u ?? "").trim();
    if (!s || /^(blob|data|javascript|about):/i.test(s)) return false;
    const p = parseURL(s);
    const h = p ? p.hostname.toLowerCase() : "";
    if (!h || cfg.allow.some(r => match(h, r))) return false;
    const pathAndSearch = p ? (p.pathname + p.search) : s;
    return cfg.block.some(r => match(h, r)) || sig.test(pathAndSearch);
  };
  const urlOf = i => {
    try {
      if (typeof i === "string") return i;
      if (i instanceof N.Request) return i.url;
      if (i && typeof i === "object" && "url" in i) return String(i.url || "");
      return String(i ?? "");
    } catch { return ""; }
  };

  const locked = [];
  const lock = (obj, prop, fn) => {
    try {
      N.defineProperty(fn, "name", { value: prop, configurable: true });
    } catch {}
    try {
      N.defineProperty(obj, prop, {
        get: () => fn,
        set: () => { log("tamper", "Tentative de remplacement bloquée sur " + prop); },
        configurable: false,
        enumerable: true
      });
      locked.push([obj, prop, fn]);
      return true;
    } catch {
      try { obj[prop] = fn; } catch {}
      return false;
    }
  };

  // Gestes utilisateur
  let lastGesture = { t: -1e9, el: null };
  let opensThisGesture = 0;
  let lastOpenGestureT = -1;
  const recordGesture = e => {
    if (e.isTrusted) lastGesture = { t: N.now(), el: e.target };
  };
  window.addEventListener("pointerdown", recordGesture, true);
  window.addEventListener("click", recordGesture, true);

  const hasRecentGesture = () => {
    if (navigator.userActivation && typeof navigator.userActivation.isActive === "boolean") {
      if (navigator.userActivation.isActive) return true;
    }
    return (N.now() - lastGesture.t) <= 2500;
  };

  const intended = u => {
    const el = lastGesture.el;
    if (!el || !el.closest) return false;
    const a = el.closest("a[href]");
    if (a) {
      const targetOrigin = originOf(u);
      const linkOrigin = originOf(a.href);
      return targetOrigin === location.origin || (linkOrigin && linkOrigin === targetOrigin);
    }
    return Boolean(el.closest("button,input,select,summary,label,[role=button],[role=link]"));
  };

  if (typeof N.realOpen === "function") {
    lock(window, "open", function open(url, ...rest) {
      const u = String(url || "");
      if (active("popups")) {
        if (isBad(u) || !hasRecentGesture()) {
          log("popup", "Pop-up bloqué", u || "about:blank");
          return null;
        }
        if (originOf(u) && originOf(u) !== location.origin) {
          if (lastOpenGestureT === lastGesture.t) opensThisGesture++;
          else { opensThisGesture = 1; lastOpenGestureT = lastGesture.t; }
          if (opensThisGesture > 1 || (cfg.mode === "STRICT" ? !(lastGesture.el?.closest?.("a[href]") && intended(u)) : !intended(u))) {
            log("popup", "Pop-up externe non sollicité bloqué", u || "about:blank");
            return null;
          }
        }
      }
      return N.apply(N.realOpen, this, [url, ...rest]);
    });
  }

  if (typeof N.realFetch === "function") {
    lock(window, "fetch", function fetch(input, init) {
      const u = urlOf(input);
      if ((active("network") || active("scripts")) && isBad(u)) {
        log("tracker", "Fetch bloqué", u);
        return N.reject(new TypeError("Blocked by KAYA Shield"));
      }
      return N.apply(N.realFetch, this, [input, init]);
    });
  }

  const BAD_XHR = new N.WeakMap();
  if (typeof N.xhrOpen === "function") {
    lock(XMLHttpRequest.prototype, "open", function open(method, u, ...r) {
      if ((active("network") || active("scripts")) && isBad(u)) {
        log("tracker", "XHR bloqué", u);
        BAD_XHR.set(this, true);
        return N.apply(N.xhrOpen, this, [method, "about:blank", ...r]);
      }
      BAD_XHR.delete(this);
      return N.apply(N.xhrOpen, this, [method, u, ...r]);
    });
  }
  if (typeof N.xhrSend === "function") {
    lock(XMLHttpRequest.prototype, "send", function send(body) {
      if (BAD_XHR.get(this)) return undefined;
      return N.apply(N.xhrSend, this, [body]);
    });
  }

  if (N.realBeacon) {
    lock(Navigator.prototype, "sendBeacon", function sendBeacon(u, d) {
      if ((active("network") || active("scripts")) && isBad(u)) {
        log("tracker", "Beacon bloqué", u);
        return false;
      }
      return N.apply(N.realBeacon, this, [u, d]);
    });
  }

  for (const name of ["WebSocket", "EventSource", "Worker", "SharedWorker"]) {
    const Real = window[name];
    if (!Real) continue;
    const Guard = function (u, ...r) {
      if ((active("network") || active("scripts") || active("workers")) && isBad(u)) {
        log("tracker", name + " bloqué", u);
        throw new DOMException("Blocked by KAYA Shield", "SecurityError");
      }
      return N.construct(Real, [u, ...r], new.target || Guard);
    };
    Guard.prototype = Real.prototype;
    try { Object.setPrototypeOf(Guard, Real); } catch {}
    lock(window, name, Guard);
  }

  // Scripts dynamiques
  const stopScript = node => {
    if (!node || node.nodeType !== 1 || node.tagName !== "SCRIPT") return false;
    const u = node.src || node.getAttribute?.("src") || "";
    if (u && active("scripts") && isBad(u)) {
      log("tracker", "Script dynamique bloqué", u);
      try {
        node.type = "application/x-kaya-blocked";
        node.removeAttribute("src");
      } catch {}
      return true;
    }
    return false;
  };

  for (const [k, base] of [
    ["appendChild", N.appendChild],
    ["insertBefore", N.insertBefore],
    ["replaceChild", N.replaceChild]
  ]) {
    if (typeof base === "function") {
      lock(Node.prototype, k, function (node, ...a) {
        if (stopScript(node)) return node;
        return N.apply(base, this, [node, ...a]);
      });
    }
  }

  // Formulaires
  if (typeof N.realSubmit === "function") {
    lock(HTMLFormElement.prototype, "submit", function submit() {
      const action = this.getAttribute("action") || this.action;
      if (active("redirects") && isBad(action)) {
        log("redirect", "Soumission de formulaire bloquée", action);
        return undefined;
      }
      return N.apply(N.realSubmit, this, []);
    });
  }
  if (typeof N.realRequestSubmit === "function") {
    lock(HTMLFormElement.prototype, "requestSubmit", function requestSubmit(submitter) {
      const action = submitter?.getAttribute?.("formaction") || this.getAttribute("action") || this.action;
      if (active("redirects") && isBad(action)) {
        log("redirect", "requestSubmit bloqué", action);
        return undefined;
      }
      return N.apply(N.realRequestSubmit, this, submitter !== undefined ? [submitter] : []);
    });
  }

  // Attributs & setters sensibles
  const URL_ATTRS = new Set(["src", "href", "data", "action", "poster", "formaction"]);
  if (typeof N.realSetAttr === "function") {
    lock(Element.prototype, "setAttribute", function setAttribute(name, value) {
      const attr = String(name || "").toLowerCase();
      if (active("scripts") && URL_ATTRS.has(attr) && isBad(value)) {
        log("tracker", "Attribut bloqué (" + attr + ")", value);
        return undefined;
      }
      return N.apply(N.realSetAttr, this, [name, value]);
    });
  }

  // Cache & Service Workers
  try {
    let lastNote = -1e9;
    const deny = what => {
      const t = N.now();
      if (t - lastNote > 5000) {
        lastNote = t;
        log("cache", "Écriture en cache refusée : " + what, location.href);
      }
      return N.reject(new DOMException("Blocked by KAYA Shield: " + what, "SecurityError"));
    };
    if (typeof CacheStorage !== "undefined") {
      const open = CacheStorage.prototype.open;
      lock(CacheStorage.prototype, "open", function open2(...a) {
        return cfg.lockCache ? deny("caches.open") : N.apply(open, this, a);
      });
    }
    if (typeof ServiceWorkerContainer !== "undefined") {
      const reg = ServiceWorkerContainer.prototype.register;
      lock(ServiceWorkerContainer.prototype, "register", function register(...a) {
        if (active("workers") && isBad(a[0])) return deny("serviceWorker.register:" + String(a[0] || ""));
        return cfg.lockCache ? deny("serviceWorker.register") : N.apply(reg, this, a);
      });
    }
  } catch {}

  // Neutralisation de debugger dans les chaînes dynamiques
  const stripDebugger = s => typeof s === "string" ? s.replace(/\bdebugger\s*;?/g, "") : s;
  for (const name of ["setTimeout", "setInterval"]) {
    const base = window[name];
    if (typeof base === "function") {
      lock(window, name, function (handler, ...a) {
        if (typeof handler === "string" && /\bdebugger\b/.test(handler)) {
          handler = stripDebugger(handler);
        }
        return N.apply(base, this, [handler, ...a]);
      });
    }
  }

  // Contrôle d'intégrité périodique
  N.setInterval(() => {
    for (const [obj, prop, fn] of locked) {
      try {
        const d = N.getOwnPropertyDescriptor(obj, prop);
        if (!d || (d.get && d.get() !== fn)) {
          log("tamper", "Intégrité altérée sur " + prop);
        }
      } catch {}
    }
  }, 3000);

  try {
    N.defineProperty(window, "__kayaLoaded", {
      value: true,
      writable: false,
      configurable: false,
      enumerable: false
    });
  } catch {}
})();