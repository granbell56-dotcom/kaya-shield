/* Observateur DOM indépendant ; signale les éléments suspects sans supprimer de données du site. */
(() => {
  "use strict";
  try {
    const report = (cat, url, risk) => {
      try { globalThis.__kayaReport?.(cat, url, risk); } catch {}
    };
    const inspect = e => {
      if (!e || e.nodeType !== 1) return;
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const hidden = s.display === "none" || s.visibility === "hidden" || r.width === 0 || r.height === 0;
      if (e.tagName === "IFRAME" && hidden) report("hidden-iframe", e.src || "about:blank", "low");
      if (e.tagName === "FORM") report("dynamic-form", e.action || location.href, "low");
      if (e.tagName === "A" && hidden) report("hidden-link", e.href, "low");
      if (hidden && (+s.zIndex > 100 || /fixed|absolute/.test(s.position)) && r.width > 120 && r.height > 80) {
        report("overlay", location.href, "medium");
      }
    };

    const batch = new Set();
    let queued = false;
    const flush = () => {
      queued = false;
      for (const e of batch) inspect(e);
      batch.clear();
    };

    const obs = new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === "attributes") batch.add(m.target);
        m.addedNodes.forEach(n => {
          if (n.nodeType === 1) {
            batch.add(n);
            n.querySelectorAll?.("iframe,form,a").forEach(x => batch.add(x));
          }
        });
      }
      if (!queued) {
        queued = true;
        requestAnimationFrame(flush);
      }
    });

    const start = () => {
      if (document.documentElement) {
        obs.observe(document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "hidden", "href", "action"]
        });
      }
    };
    start();
  } catch (e) {
    console.warn("KAYA DOM monitor", e);
  }
})();