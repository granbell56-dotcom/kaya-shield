/* KAYA Shield v0.7.11 : garde principale unifiée dans le contexte de la page (world MAIN). */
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
    fnToString: Function.prototype.toString,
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
  let pendingLogs = [];
  let scanExistingWorkers = () => {};

  const printBanner = () => {
    if (bannerPrinted || window !== window.top) return;
    bannerPrinted = true;
    try {
      console.log("%c" + ART, "color:#00e5a0;font:bold 12px monospace;text-shadow:0 0 6px #00e5a0");
      const enabled = cfg.active;
      const protectionActive = enabled && cfg.mode !== "OBSERVATION" && Object.values(cfg.modules).some(on => on !== false);
      const siteAllowed = cfg.allow.some(r => match(location.hostname.toLowerCase(), r));
      console.log(
        `%c🛡 KAYA SHIELD 0.7.11 %c ${protectionActive ? "protection active" : "protection inactive"}`,
        "background:#00e5a0;color:#000;padding:4px 10px;border-radius:4px 0 0 4px;font-weight:bold;font-size:13px",
        "background:#0b1f18;color:#00e5a0;padding:4px 10px;border-radius:0 4px 4px 0;font-size:13px"
      );
      const enabledModules = protectionActive ? Object.entries(cfg.modules).filter(([, on]) => on !== false).map(([k]) => k).join(", ") || "aucun" : "aucun";
      console.info(`[KAYA] Mode=${cfg.mode}; activé=${enabled}; site allowlisté=${siteAllowed}; modules actifs=${enabledModules}`);
      console.info("[KAYA] L’allowlist du site préserve ses fonctionnalités/cosmétiques; elle ne désactive pas le blocage des domaines bloqués.");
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
    scanExistingWorkers();
    if (c.consoleBanner !== false) { bannerPrinted = false; printBanner(); }
  };

  const log = (level, message, url = location.href) => {
    const cleanMsg = String(message || "").slice(0, 400);
    const cleanUrl = String(url || location.href).slice(0, 1800);
    const packet = { token, type: "LOG", level, message: cleanMsg, meta: { url: cleanUrl } };
    if (port) {
      try { port.postMessage(packet); } catch { pendingLogs.push(packet); }
    } else {
      pendingLogs.push(packet);
      if (pendingLogs.length > 100) pendingLogs.shift();
    }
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
      for (const packet of pendingLogs.splice(0)) {
        try { port.postMessage(packet); } catch {}
      }
    } else if (e.data?.__kayaShieldHandshake) {
      log("bridge-rejected", "Handshake forgé ignoré");
    }
  };
  window.addEventListener("message", onHandshake, true);

  const active = k => Boolean(cfg.active) && cfg.mode !== "OBSERVATION" && cfg.modules[k] !== false;
  try {
    N.defineProperty(window, "__kayaStatus", { configurable: false, enumerable: false, value: Object.freeze({
      get enabled() { return cfg.active; },
      get mode() { return cfg.mode; },
      get siteAllowlisted() { return cfg.allow.some(r => match(location.hostname.toLowerCase(), r)); },
      get modules() { return Object.freeze({ ...cfg.modules }); }
    }) });
  } catch {}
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
  // Avant la réception de la configuration, un site de la liste d'autorisation par défaut est déjà verrouillé (cache + service workers).
  cfg.lockCache = cfg.modules.cache !== false && cfg.allow.some(r => match(location.hostname.toLowerCase(), r));
  const siteLocked = () => cfg.lockCache === true && active("cache");
  const isBad = u => {
    const s = String(u ?? "").trim();
    if (!s || /^(blob|data|javascript|about):/i.test(s)) return false;
    const p = parseURL(s);
    const h = p ? p.hostname.toLowerCase() : "";
    if (!h) return false;
    // Les listes de blocage ont priorité sur une exception allow, pour tout type de requête.
    if (cfg.block.some(r => match(h, r))) return true;
    const siteAllowed = cfg.allow.some(r => match(location.hostname.toLowerCase(), r));
    const firstParty = h === location.hostname.toLowerCase() || h.endsWith("." + location.hostname.toLowerCase());
    if (siteAllowed && firstParty) return false;
    const pathAndSearch = p ? (p.pathname + p.search) : s;
    return sig.test(pathAndSearch);
  };
  // Affiche le mode local bloquant par défaut même si le pont/configuration tarde ou échoue.
  printBanner();

  const urlOf = i => {
    try {
      if (typeof i === "string") return i;
      if (i instanceof N.Request) return i.url;
      if (i && typeof i === "object" && "url" in i) return String(i.url || "");
      return String(i ?? "");
    } catch { return ""; }
  };

  // Les wrappers restent non configurables et leur source apparente suit le format natif Firefox.
  const nativeSources = new N.WeakMap();
  const nativeText = name => `function ${name}() {\n    [native code]\n}`;
  const sourceMap = nativeSources;
  const fakeToString = function toString() {
    if (sourceMap.has(this)) return sourceMap.get(this);
    return N.apply(N.fnToString, this, []);
  };
  nativeSources.set(fakeToString, nativeText("toString"));
  try { N.defineProperty(Function.prototype, "toString", {value: fakeToString, writable: false, configurable: false}); } catch {}

  const locked = [];
  const lock = (obj, prop, fn, original = obj[prop]) => {
    try {
      N.defineProperty(fn, "name", { value: typeof prop === "string" ? prop : original?.name || "", configurable: true });
      N.defineProperty(fn, "length", { value: typeof original === "function" ? original.length : fn.length, configurable: true });
      nativeSources.set(fn, nativeText(fn.name));
    } catch {}
    try {
      N.defineProperty(obj, prop, {
        get: () => fn,
        set: () => { log("tamper", "Tentative de remplacement bloquée sur " + String(prop)); },
        configurable: false,
        enumerable: true
      });
      locked.push([obj, prop, fn]);
      return true;
    } catch { return false; }
  };

  // Signale les tentatives via les API réfléchissantes (l’opérateur delete n’est pas interposable en JS).
  try {
    const nativeDefine = Object.defineProperty;
    const wrappedDefine = function defineProperty(target, key, descriptor) {
      if ((target === window && ["fetch", "open", "WebSocket", "Worker"].includes(String(key))) ||
          (target === XMLHttpRequest.prototype && ["open", "send"].includes(String(key))) ||
          (target === Navigator.prototype && String(key) === "sendBeacon")) {
        log("tamper", "Tentative defineProperty bloquée sur " + String(key));
      }
      return N.apply(nativeDefine, this, [target, key, descriptor]);
    };
    N.defineProperty(wrappedDefine, "name", {value: "defineProperty", configurable: true});
    nativeSources.set(wrappedDefine, nativeText("defineProperty"));
    N.defineProperty(Object, "defineProperty", {value: wrappedDefine, writable: false, configurable: false});
  } catch {}
  try {
    const nativeDelete = Reflect.deleteProperty;
    const wrappedDelete = function deleteProperty(target, key) {
      if ((target === window && ["fetch", "open", "WebSocket", "Worker"].includes(String(key))) ||
          (target === XMLHttpRequest.prototype && ["open", "send"].includes(String(key))) ||
          (target === Navigator.prototype && String(key) === "sendBeacon")) {
        log("tamper", "Tentative Reflect.deleteProperty bloquée sur " + String(key));
      }
      return N.apply(nativeDelete, this, [target, key]);
    };
    N.defineProperty(wrappedDelete, "name", {value: "deleteProperty", configurable: true});
    nativeSources.set(wrappedDelete, nativeText("deleteProperty"));
    N.defineProperty(Reflect, "deleteProperty", {value: wrappedDelete, writable: false, configurable: false});
  } catch {}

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
        const rejected = N.reject(new TypeError("Blocked by KAYA Shield"));
        // Reste rejetée pour l’appelant, mais prévient le bruit d’un rejet non géré si le site ignore la promesse.
        rejected.catch(() => {});
        return rejected;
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
        throw new TypeError("Blocked by KAYA Shield");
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
    lock(window, name, Guard, Real);
  }

  // Bloque les affectations directes d’URL avant que le navigateur ne lance la requête.
  const guardURLSetter = (ctor, prop) => {
    try {
      const d = N.getOwnPropertyDescriptor(ctor.prototype, prop);
      if (!d || typeof d.set !== "function" || !d.configurable) return;
      const setter = function (value) {
        const moduleKey = this?.tagName === "IFRAME" ? "iframes" : "scripts";
        if (active(moduleKey) && isBad(value)) {
          log("tracker", "Propriété " + prop + " bloquée", value);
          return;
        }
        return N.apply(d.set, this, [value]);
      };
      try {
        N.defineProperty(setter, "name", {value: "set " + prop, configurable: true});
        nativeSources.set(setter, nativeText("set " + prop));
      } catch {}
      N.defineProperty(ctor.prototype, prop, {get: d.get, set: setter, configurable: false, enumerable: d.enumerable});
    } catch {}
  };
  for (const [ctor, prop] of [
    [window.HTMLScriptElement, "src"], [window.HTMLIFrameElement, "src"],
    [window.HTMLImageElement, "src"], [window.HTMLSourceElement, "src"],
    [window.HTMLLinkElement, "href"], [window.HTMLEmbedElement, "src"],
    [window.HTMLObjectElement, "data"]
  ]) if (ctor) guardURLSetter(ctor, prop);

  // Scripts dynamiques
  const stopScript = node => {
    if (!node || node.nodeType !== 1 || !["SCRIPT", "IFRAME"].includes(node.tagName)) return false;
    const u = node.src || node.getAttribute?.("src") || "";
    const moduleKey = node.tagName === "IFRAME" ? "iframes" : "scripts";
    if (u && active(moduleKey) && isBad(u)) {
      log("tracker", (node.tagName === "SCRIPT" ? "Script" : "Iframe") + " dynamique bloqué", u);
      try { node.removeAttribute("src"); node.src = "about:blank"; } catch {}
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

  // Intercepte aussi les affectations directes à .src/.href/.data (les iframes et scripts sont prioritaires).
  const guardSetter = (proto, prop) => {
    try {
      const d = N.getOwnPropertyDescriptor(proto, prop);
      if (!d || !d.set || !d.configurable) return;
      const setter = function (value) {
        const moduleKey = this?.tagName === "IFRAME" ? "iframes" : "scripts";
        if (active(moduleKey) && isBad(value)) {
          log("tracker", "Propriété " + prop + " bloquée", value);
          return;
        }
        return N.apply(d.set, this, [value]);
      };
      try { N.defineProperty(setter, "name", {value: "set " + prop, configurable: true}); nativeSources.set(setter, nativeText("set " + prop)); } catch {}
      N.defineProperty(proto, prop, {get: d.get, set: setter, configurable: false, enumerable: d.enumerable});
    } catch {}
  };
  for (const [ctor, prop] of [
    [window.HTMLScriptElement, "src"], [window.HTMLIFrameElement, "src"],
    [window.HTMLImageElement, "src"], [window.HTMLSourceElement, "src"],
    [window.HTMLLinkElement, "href"], [window.HTMLEmbedElement, "src"], [window.HTMLObjectElement, "data"]
  ]) if (ctor) guardSetter(ctor.prototype, prop);

  // Le MutationObserver est un filet de sécurité pour écritures internes/DOM impossibles à verrouiller.
  try {
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "attributes") stopScript(record.target);
        for (const node of record.addedNodes || []) {
          if (stopScript(node)) continue;
          if (node?.querySelectorAll) for (const child of node.querySelectorAll("script[src],iframe[src]")) stopScript(child);
        }
      }
    });
    observer.observe(document, {subtree: true, childList: true, attributes: true, attributeFilter: ["src"]});
  } catch {}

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
      const moduleKey = this?.tagName === "IFRAME" ? "iframes" : "scripts";
    if (active(moduleKey) && URL_ATTRS.has(attr) && isBad(value)) {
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
      const rejected = N.reject(new DOMException("Blocked by KAYA Shield: " + what, "SecurityError"));
      rejected.catch(() => {});
      return rejected;
    };
    if (typeof CacheStorage !== "undefined") {
      const open = CacheStorage.prototype.open;
      lock(CacheStorage.prototype, "open", function open2(...a) {
        return siteLocked() ? deny("caches.open") : N.apply(open, this, a);
      });
    }
    if (typeof ServiceWorkerContainer !== "undefined") {
      const swProto = ServiceWorkerContainer.prototype;
      const reg = swProto.register;
      const getRegs = swProto.getRegistrations;
      const blockedWorkerHosts = host => cfg.block.some(rule => match(host, rule));
      const workerViolation = (script, options) => {
        const scriptText = String(script ?? "").trim();
        if (/^(?:blob|data):/i.test(scriptText)) return "URL " + scriptText.slice(0, 300);
        let scriptUrl;
        try { scriptUrl = new N.URL(scriptText, location.href); } catch { return "URL invalide " + scriptText.slice(0, 300); }
        if (scriptUrl.origin !== location.origin) return "script cross-origin " + scriptUrl.href;
        if (blockedWorkerHosts(scriptUrl.hostname.toLowerCase())) return "script domaine bloqué " + scriptUrl.href;
        if (options && options.scope != null) {
          let scopeUrl;
          try { scopeUrl = new N.URL(String(options.scope), location.href); } catch { return "scope invalide " + String(options.scope).slice(0, 300); }
          if (scopeUrl.origin !== location.origin) return "scope cross-origin " + scopeUrl.href;
        }
        return "";
      };
      if (typeof reg === "function") {
        lock(swProto, "register", function register(script, options) {
          const violation = workerViolation(script, options);
          // Site autorisé : ses caches et service workers restent verrouillés (module « cache »), comme avant la 0.7.7.
          const siteLock = siteLocked();
          const refuse = siteLock || (violation && active("workers"));
          if (violation || siteLock) {
            const detail = "Service Worker " + (refuse ? "refusé" : "observé") + " : " + (violation || "site autorisé, écriture persistante verrouillée");
            log(refuse ? "worker-blocked" : "worker-register", detail);
            if (refuse) {
              const rejected = N.reject(new DOMException("Blocked by KAYA Shield: serviceWorker.register", "SecurityError"));
              rejected.catch(() => {});
              return rejected;
            }
          }
          return N.apply(reg, this, [script, options]);
        }, reg);
      }
      if (typeof getRegs === "function" && window === window.top) {
        let scanned = false;
        scanExistingWorkers = () => {
          if (scanned) return;
          scanned = true;
          try {
            N.apply(getRegs, navigator.serviceWorker, []).then(registrations => {
              for (const registration of registrations || []) {
                const scriptUrl = registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL || "inconnu";
                const violation = workerViolation(scriptUrl, {scope: registration.scope});
                log("worker-register", "Service Worker déjà enregistré" + (violation ? " (à examiner : " + violation + ")" : "") + ": " + scriptUrl);
              }
            }).catch(() => {});
          } catch {}
        };
      }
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