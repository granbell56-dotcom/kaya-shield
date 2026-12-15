/* KAYA Shield v0.7.10 : initialisation du pont (contexte isolé). */
(() => {
  "use strict";
  const stateKey = "__kayaBootstrapV073";
  if (globalThis[stateKey]) return;

  const state = { status: "starting" };
  try {
    Object.defineProperty(globalThis, stateKey, {
      value: state,
      writable: false,
      configurable: false
    });
  } catch {
    return;
  }

  const log = (level, message, meta = {}) => {
    const event = {
      type: "KAYA_BRIDGE_EVENT",
      event: {
        type: String(level || "observed").slice(0, 48),
        origin: location.origin,
        url: location.href,
        time: Date.now(),
        module: "integrity",
        risk: level === "tamper" || level === "worker-blocked" ? "high" : "low",
        detail: String(message || "").slice(0, 400),
        meta
      }
    };
    try {
      const p = globalThis.browser?.runtime?.sendMessage?.(event);
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {}
  };

  if (!globalThis.__kayaReport) {
    try {
      Object.defineProperty(globalThis, "__kayaReport", {
        value: (category, url, risk = "low") => {
          log(category || "observed", String(url || location.href), { risk });
        },
        writable: false,
        configurable: false
      });
    } catch {}
  }

  try {
    if (globalThis.__kayaBridgeV070) {
      state.status = "ready";
      return;
    }

    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
    const channel = new MessageChannel();
    let ready = false;
    const queued = [];

    const send = (type, payload = {}) => {
      const packet = { type, ...payload };
      if (!ready) {
        queued.push(packet);
        return true;
      }
      try {
        channel.port1.postMessage({ token, ...packet });
        return true;
      } catch {
        return false;
      }
    };

    channel.port1.onmessage = e => {
      const d = e.data;
      if (!d || d.token !== token || typeof d.type !== "string") {
        log("bridge-rejected", "Paquet de pont invalide");
        return;
      }
      if (d.type === "READY") {
        ready = true;
        for (const p of queued.splice(0)) send(p.type, p);
        return;
      }
      if (d.type === "LOG") {
        log(d.level || "observed", d.message || "", d.meta || {});
      }
    };

    channel.port1.start();

    const bridge = Object.freeze({
      sendConfig: c => send("CONFIG", { config: c }),
      sendRequest: (type, payload) => send(type, { payload }),
      log
    });

    Object.defineProperty(globalThis, "__kayaBridgeV070", {
      value: bridge,
      writable: false,
      configurable: false
    });

    const targetOrigin = location.origin && location.origin !== "null" ? location.origin : "*";
    window.postMessage({ __kayaShieldHandshake: "v070", token }, targetOrigin, [channel.port2]);
    state.status = "ready";
  } catch (e) {
    state.status = "failed";
    try { console.warn("KAYA bootstrap failed", e); } catch {}
  }
})();