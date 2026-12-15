/* KAYA Shield 0.7.10 : garde exécutée dans le contexte de la page (world MAIN). */
(() => {
  "use strict";
  if (window.__kayaLoaded) return;

  // ---------- Références natives capturées avant toute modification ----------
  const N = {
    defineProperty: Object.defineProperty,
    getOwnPropertyDescriptor: Object.getOwnPropertyDescriptor,
    apply: Reflect.apply,
    construct: Reflect.construct,
    fnToString: Function.prototype.toString,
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
    realSetAttr: Element.prototype.setAttribute
  };

  // ---------- Configuration ----------
  let cfg = {
    active: true,
    lockCache: false,
    modules: {},
    allow: [],
    block: [
      "doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com",
      "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com",
      "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com", "korbo.fr"
    ]
  };

  window.addEventListener("kaya-shield-config", ev => {
    try {
      const parsed = typeof ev.detail === "string" ? JSON.parse(ev.detail) : ev.detail;
      if (!parsed || typeof parsed !== "object") return;
      cfg = {
        ...cfg,
        ...parsed,
        modules: { ...cfg.modules, ...(parsed.modules && typeof parsed.modules === "object" ? parsed.modules : {}) },
        allow: Array.isArray(parsed.allow) ? parsed.allow : cfg.allow,
        block: Array.isArray(parsed.block) ? parsed.block : cfg.block
      };
    } catch {}
  });

  // Cible des segments d'URL d'adserver / popunder plus précis pour limiter les faux positifs
  const sig = /(?:^|\/)(?:pagead|gampad|adserver|popunder)(?:\/|\?|$)/i;

  const parseURL = u => {
    try { return new N.URL(String(u ?? ""), location.href); } catch { return null; }
  };
  const hostOf = u => {
    const p = parseURL(u);
    return p ? p.hostname.toLowerCase() : "";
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
  const on = k => Boolean(cfg.active) && cfg.modules[k] !== false;
  const notify = (kind, url) => {
    try {
      N.dispatch(new N.CustomEvent("kaya-shield-event", { detail: { kind, url: String(url || "") } }));
    } catch {}
  };
  const urlOf = i => {
    try {
      if (typeof i === "string") return i;
      if (i instanceof N.Request) return i.url;
      if (i && typeof i === "object" && "url" in i) return String(i.url || "");
      return String(i ?? "");
    } catch { return ""; }
  };

  // ---------- Masquage du code : toString renvoie [native code] ----------
  const FAKE = new N.WeakMap();
  const disguise = (fn, name) => {
    try { N.defineProperty(fn, "name", { value: name, configurable: true }); } catch {}
    FAKE.set(fn, "function " + name + "() { [native code] }");
    return fn;
  };
  const fakeToString = function toString() {
    if (FAKE.has(this)) return FAKE.get(this);
    return N.apply(N.fnToString, this, []);
  };
  FAKE.set(fakeToString, "function toString() { [native code] }");
  try {
    N.defineProperty(Function.prototype, "toString", {
      value: fakeToString,
      writable: false,
      configurable: false
    });
  } catch {}

  // ---------- Verrouillage : l'affectation est ignorée et journalisée ----------
  const locked = [];
  const lock = (obj, prop, fn) => {
    try {
      disguise(fn, prop);
      N.defineProperty(obj, prop, {
        get: () => fn,
        set: () => { notify("tamper", "override:" + prop); },
        configurable: false,
        enumerable: true
      });
      locked.push([obj, prop, fn]);
    } catch {}
  };

  // ---------- Dernier geste utilisateur réel ----------
  let lastGesture = { t: -1e9, el: null };
  const recordGesture = e => {
    if (e.isTrusted) lastGesture = { t: N.now(), el: e.target };
  };
  window.addEventListener("pointerdown", recordGesture, true);
  window.addEventListener("click", recordGesture, true);

  let opensThisGesture = 0;
  let lastOpenGestureT = -1;

  const hasRecentGesture = () => {
    if (navigator.userActivation && typeof navigator.userActivation.isActive === "boolean") {
      if (navigator.userActivation.isActive) return true;
    }
    return (N.now() - lastGesture.t) <= 1500;
  };

  const intended = u => {
    const el = lastGesture.el;
    if (!el || !el.closest) return false;
    const a = el.closest("a[href]");
    if (a) {
      const targetOrigin = originOf(u);
      const linkOrigin = originOf(a.href);
      // Autorise si même origine ou si le lien cible déjà l'origine demandée
      return targetOrigin === location.origin || (linkOrigin && linkOrigin === targetOrigin);
    }
    return Boolean(el.closest("button,input,select,summary,label,[role=button],[role=link]"));
  };

  // ---------- window.open ----------
  lock(window, "open", function open(url, ...rest) {
    const u = String(url || "");
    if (on("popups")) {
      if (isBad(u)) {
        notify("popup", u || "about:blank");
        return null;
      }
      if (!hasRecentGesture()) {
        notify("popup", u || "about:blank");
        return null;
      }
      if (originOf(u) && originOf(u) !== location.origin) {
        if (lastOpenGestureT === lastGesture.t) opensThisGesture++;
        else { opensThisGesture = 1; lastOpenGestureT = lastGesture.t; }
        if (opensThisGesture > 1 || !intended(u)) {
          notify("popup", u || "about:blank");
          return null;
        }
      }
    }
    return N.apply(N.realOpen, this, [url, ...rest]);
  });

  // ---------- fetch ----------
  lock(window, "fetch", function fetch(input, init) {
    const u = urlOf(input);
    if (on("scripts") && isBad(u)) {
      notify("tracker", u);
      return N.reject(new TypeError("Blocked by KAYA Shield"));
    }
    return N.apply(N.realFetch, this, [input, init]);
  });

  // ---------- XMLHttpRequest ----------
  const BAD_XHR = new N.WeakMap();
  lock(XMLHttpRequest.prototype, "open", function open(method, u, ...r) {
    if (on("scripts") && isBad(u)) {
      notify("tracker", u);
      BAD_XHR.set(this, true);
      return N.apply(N.xhrOpen, this, [method, "about:blank", ...r]);
    }
    BAD_XHR.delete(this);
    return N.apply(N.xhrOpen, this, [method, u, ...r]);
  });
  lock(XMLHttpRequest.prototype, "send", function send(body) {
    if (BAD_XHR.get(this)) return undefined;
    return N.apply(N.xhrSend, this, [body]);
  });

  // ---------- sendBeacon ----------
  if (N.realBeacon) {
    lock(Navigator.prototype, "sendBeacon", function sendBeacon(u, d) {
      if (on("scripts") && isBad(u)) {
        notify("tracker", u);
        return false;
      }
      return N.apply(N.realBeacon, this, [u, d]);
    });
  }

  // ---------- WebSocket / EventSource ----------
  for (const name of ["WebSocket", "EventSource"]) {
    const Real = window[name];
    if (!Real) continue;
    const Guard = function (u, ...r) {
      if (on("scripts") && isBad(u)) {
        notify("tracker", u);
        throw new DOMException("Blocked by KAYA Shield", "SecurityError");
      }
      return N.construct(Real, [u, ...r], new.target || Guard);
    };
    Guard.prototype = Real.prototype;
    for (const k of ["CONNECTING", "OPEN", "CLOSING", "CLOSED"]) {
      if (k in Real) try { N.defineProperty(Guard, k, { value: Real[k] }); } catch {}
    }
    lock(window, name, Guard);
  }

  // ---------- Worker / SharedWorker ----------
  for (const name of ["Worker", "SharedWorker"]) {
    const Real = window[name];
    if (!Real) continue;
    const Guard = function (u, ...r) {
      if (on("scripts") && isBad(u)) {
        notify("tracker", u);
        throw new DOMException("Blocked by KAYA Shield", "SecurityError");
      }
      return N.construct(Real, [u, ...r], new.target || Guard);
    };
    Guard.prototype = Real.prototype;
    lock(window, name, Guard);
  }

  // ---------- Formulaires ----------
  lock(HTMLFormElement.prototype, "submit", function submit() {
    const action = this.getAttribute("action") || this.action;
    if (on("redirects") && isBad(action)) {
      notify("redirect", action);
      return undefined;
    }
    return N.apply(N.realSubmit, this, []);
  });

  if (typeof N.realRequestSubmit === "function") {
    lock(HTMLFormElement.prototype, "requestSubmit", function requestSubmit(submitter) {
      const action = (submitter && submitter.getAttribute && submitter.getAttribute("formaction"))
        || this.getAttribute("action")
        || this.action;
      if (on("redirects") && isBad(action)) {
        notify("redirect", action);
        return undefined;
      }
      return N.apply(N.realRequestSubmit, this, submitter !== undefined ? [submitter] : []);
    });
  }

  // ---------- setAttribute et propriétés src / href ----------
  const URL_ATTRS = new Set(["src", "href", "data", "action", "poster", "formaction"]);
  lock(Element.prototype, "setAttribute", function setAttribute(name, value) {
    const attr = String(name || "").toLowerCase();
    if (on("scripts") && URL_ATTRS.has(attr) && isBad(value)) {
      notify("tracker", value);
      return undefined;
    }
    return N.apply(N.realSetAttr, this, [name, value]);
  });

  const guardSetter = (proto, prop) => {
    try {
      const d = N.getOwnPropertyDescriptor(proto, prop);
      if (!d || !d.set || !d.configurable) return;
      const realSet = d.set;
      const setter = function (v) {
        if (on("scripts") && isBad(v)) {
          notify("tracker", v);
          return;
        }
        N.apply(realSet, this, [v]);
      };
      disguise(setter, "set " + prop);
      N.defineProperty(proto, prop, {
        get: d.get,
        set: setter,
        configurable: false,
        enumerable: d.enumerable
      });
    } catch {}
  };

  for (const [ctor, prop] of [
    [HTMLScriptElement, "src"], [HTMLIFrameElement, "src"], [HTMLImageElement, "src"],
    [HTMLEmbedElement, "src"], [HTMLObjectElement, "data"], [HTMLSourceElement, "src"],
    [HTMLLinkElement, "href"], [HTMLAnchorElement, "href"]
  ]) {
    if (typeof ctor !== "undefined") guardSetter(ctor.prototype, prop);
  }

  // ---------- Cache Storage / Service Workers (sites autorisés) ----------
  try {
    let lastNote = -1e9;
    const deny = what => {
      const t = N.now();
      if (t - lastNote > 5000) { lastNote = t; notify("cache", location.href); }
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
        if (cfg.lockCache || (on("scripts") && isBad(a[0]))) return deny("serviceWorker.register");
        return N.apply(reg, this, a);
      });
    }
  } catch {}

  // ---------- Contrôle d'intégrité (toutes les 3 s) ----------
  N.setInterval(() => {
    for (const [obj, prop, fn] of locked) {
      let d;
      try { d = N.getOwnPropertyDescriptor(obj, prop); } catch { continue; }
      if (!d || (d.get && d.get() !== fn)) notify("tamper", "integrity:" + prop);
    }
  }, 3000);

  // ---------- Marqueur ----------
  try {
    N.defineProperty(window, "__kayaLoaded", {
      value: true,
      writable: false,
      configurable: false,
      enumerable: false
    });
  } catch {}

  // ---------- Bannière ----------
  try {
    if (window === window.top) {
      const ART = [
        "  ██╗  ██╗ █████╗ ██╗   ██╗ █████╗ ",
        "  ██║ ██╔╝██╔══██╗╚██╗ ██╔╝██╔══██╗",
        "  █████╔╝ ███████║ ╚████╔╝ ███████║",
        "  ██╔═██╗ ██╔══██║  ╚██╔╝  ██╔══██║",
        "  ██║  ██╗██║  ██║   ██║   ██║  ██║",
        "  ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝"
      ].join("\n");
      console.log("%c" + ART, "color:#00e5a0;font:bold 12px monospace;text-shadow:0 0 6px #00e5a0");
      console.log(
        "%c KAYA SHIELD %c everything under control ",
        "background:#00e5a0;color:#000;padding:4px 10px;border-radius:4px 0 0 4px;font-weight:bold;font-size:13px",
        "background:#0b1f18;color:#00e5a0;padding:4px 10px;border-radius:0 4px 4px 0;font-size:13px"
      );
      console.log(
        "%c✔ réseau  ✔ pop-ups  ✔ anti-altération  ✔ iframes",
        "color:#7fd9b8;font:12px monospace"
      );
    }
  } catch {}
})();