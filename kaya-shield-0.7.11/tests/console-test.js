/*
 * Tests console KAYA Shield 0.7.11 — chaque vérification est isolée.
 * À lancer dans la console d’une page web après activation de l’extension.
 */
(async () => {
  const results = [];
  const check = (name, ok, detail = "") => {
    results.push({name, ok: !!ok, detail});
    console[ok ? "log" : "error"](`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
  };
  const run = async (name, fn) => {
    try { check(name, await fn()); }
    catch (e) { check(name, false, String(e?.message || e)); }
  };
  const nativeShape = fn => typeof fn === "function" &&
    /^function [^(]+\(\) \{\n    \[native code\]\n\}$/.test(fn.toString());
  const rejectsKaya = async promise => {
    try { await promise; return false; }
    catch (e) { return /KAYA/i.test(String(e?.message || e)); }
  };

  try {
    const status = window.__kayaStatus;
    console.info(`[KAYA test] mode=${status?.mode ?? "indisponible"}; enabled=${status?.enabled ?? "indisponible"}; site allowlisted=${status?.siteAllowlisted ?? "indisponible"}`);
    await run("état KAYA disponible", () => !!status);
    await run("mode actuel affiché", () => !!status && typeof status.mode === "string");
    await run("état activé affiché", () => !!status && typeof status.enabled === "boolean");
    await run("allowlist du site affichée", () => !!status && typeof status.siteAllowlisted === "boolean");

    for (const [name, obj, key] of [
      ["fetch", window, "fetch"], ["open", window, "open"],
      ["XMLHttpRequest.open", XMLHttpRequest.prototype, "open"],
      ["XMLHttpRequest.send", XMLHttpRequest.prototype, "send"],
      ["sendBeacon", Navigator.prototype, "sendBeacon"],
      ["WebSocket", window, "WebSocket"], ["Worker", window, "Worker"],
      ["ServiceWorkerContainer.register", typeof ServiceWorkerContainer !== "undefined" ? ServiceWorkerContainer.prototype : null, "register"]
    ]) {
      if (!obj) { await run(`${name} disponible`, () => true); continue; }
      await run(`${name} non remplaçable`, () => {
        const fn = obj[key]; let assignmentSafe = false, defineSafe = false, deleteSafe = false;
        try { obj[key] = function replacement() {}; assignmentSafe = obj[key] === fn; } catch { assignmentSafe = obj[key] === fn; }
        try { Object.defineProperty(obj, key, {value: function replacement() {}}); } catch {}
        defineSafe = obj[key] === fn;
        try { deleteSafe = delete obj[key] && obj[key] === fn; } catch { deleteSafe = obj[key] === fn; }
        return assignmentSafe && defineSafe && !deleteSafe;
      });
      await run(`${name} masque sa source`, () => nativeShape(obj[key]));
    }
    await run("ServiceWorkerContainer.register paraît natif", () => typeof ServiceWorkerContainer === "undefined" || nativeShape(ServiceWorkerContainer.prototype.register));
    await run("Function.prototype.toString paraît natif", () => nativeShape(Function.prototype.toString));
    await run("fetch.name est fetch", () => window.fetch?.name === "fetch");
    await run("marqueur __kayaLoaded verrouillé", () => window.__kayaLoaded === true && Object.getOwnPropertyDescriptor(window, "__kayaLoaded")?.writable === false);

    await run("blocklist prioritaire sur allowlist (doubleclick)", async () => status?.enabled !== true || status?.mode === "OBSERVATION" || await rejectsKaya(fetch("https://doubleclick.net/kaya-test")));
    await run("blocklist prioritaire sur allowlist (korbo)", async () => status?.enabled !== true || status?.mode === "OBSERVATION" || await rejectsKaya(fetch("https://korbo.fr/kaya-test")));
    await run("XHR domaine bloqué", () => {
      if (status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      try { const x = new XMLHttpRequest(); x.open("GET", "https://doubleclick.net/kaya-test"); return false; }
      catch (e) { return /KAYA/i.test(String(e?.message || e)); }
    });
    await run("sendBeacon domaine bloqué", () => status?.enabled !== true || status?.mode === "OBSERVATION" || navigator.sendBeacon("https://doubleclick.net/kaya-test", "x") === false);
    await run("WebSocket domaine bloqué", () => {
      if (status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      try { new WebSocket("wss://doubleclick.net/"); return false; }
      catch (e) { return /KAYA/i.test(String(e?.message || e)); }
    });
    await run("pop-up sans geste neutralisé", () => !window.open("https://example.org/kaya-test"));
    await run("Worker cross-origin bloqué", () => {
      if (status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      try { new Worker("https://doubleclick.net/kaya-worker.js"); return false; }
      catch (e) { return /KAYA/i.test(String(e?.message || e)); }
    });
    await run("Service Worker cross-origin bloqué", async () => {
      if (!navigator.serviceWorker || status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      return await rejectsKaya(navigator.serviceWorker.register("https://example.org/kaya-worker.js"));
    });
    await run("Service Worker domaine bloqué même si allowlisté", async () => {
      if (!navigator.serviceWorker || status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      return await rejectsKaya(navigator.serviceWorker.register("https://doubleclick.net/kaya-worker.js"));
    });
    await run("Service Worker scope cross-origin bloqué", async () => {
      if (!navigator.serviceWorker || status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      return await rejectsKaya(navigator.serviceWorker.register(new URL("/kaya-worker.js", location.href).href, {scope:"https://example.org/"}));
    });
    await run("Service Worker blob: bloqué", async () => {
      if (!navigator.serviceWorker || status?.enabled !== true || status?.mode === "OBSERVATION") return true;
      const blobUrl = URL.createObjectURL(new Blob(["// KAYA test only"], {type:"text/javascript"}));
      try { return await rejectsKaya(navigator.serviceWorker.register(blobUrl)); }
      finally { URL.revokeObjectURL(blobUrl); }
    });
    await run("fetch same-origin autorisé", async () => !!await fetch(location.href, {cache: "no-store"}));

    for (const tag of ["script", "iframe"]) {
      await run(`${tag} src dynamique bloqué avant insertion`, () => {
        const node = document.createElement(tag);
        node.setAttribute("src", "https://doubleclick.net/kaya-dynamic");
        return status?.enabled !== true || status?.mode === "OBSERVATION" || !node.getAttribute("src") || node.src === "" || node.src === "about:blank";
      });
    }
    await run("iframe same-origin reçoit une garde", () => {
      const frame = [...document.querySelectorAll("iframe")].find(f => {
        try { return f.contentWindow && new URL(f.contentWindow.location.href).origin === location.origin; } catch { return false; }
      });
      return !frame || nativeShape(frame.contentWindow.fetch);
    });
  } finally {
    console.table(results);
    console.info(`KAYA console tests: ${results.filter(x => x.ok).length}/${results.length} PASS`);
  }
})();
