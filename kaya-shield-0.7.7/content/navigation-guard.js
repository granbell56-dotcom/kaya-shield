/* Observateur de navigation externe et soumissions de formulaires. */
(() => {
  "use strict";
  try {
    const report = (cat, url, risk) => {
      try { globalThis.__kayaReport?.(cat, url, risk); } catch {}
    };
    document.addEventListener("click", e => {
      const a = e.composedPath?.().find(x => x?.tagName === "A" && x.href);
      if (a && a.origin !== location.origin) report("navigation", a.href, "low");
    }, true);
    document.addEventListener("submit", e => {
      const form = e.target;
      if (form?.tagName === "FORM" && form.action) report("form-navigation", form.action, "low");
    }, true);
  } catch (e) {
    console.warn("KAYA navigation guard", e);
  }
})();