/* Isolated-world observer. It does not claim access to cross-origin iframe documents. */
(() => {
  const send = (type, url, detail = "") => browser.runtime.sendMessage({ type: "KAYA_EVENT", module: "Page Guardian", category: type, url: String(url || location.href), detail }).catch(() => {});
  const suspicious = url => /doubleclick\.net|googlesyndication\.com|googleadservices\.com|adnxs\.com|taboola\.com|outbrain\.com|popcash\.net|popads\.net|exoclick\.com|adsterra\.com|\/(pagead|gampad|adserver|popunder|tracking|analytics|pixel|beacon)(\/|\.|$)/i.test(String(url));
  const scan = root => {
    for (const el of root.querySelectorAll?.('script[src],iframe[src],img[src],a[href],meta[http-equiv="refresh" i]') || []) {
      const url = el.src || el.href || el.content;
      if (url && suspicious(url)) send(el.tagName === "IFRAME" ? "iframe" : el.tagName === "SCRIPT" ? "script" : "resource", url, "Ressource correspondant à une signature connue");
      if (el.tagName === "IFRAME") {
        const r = el.getBoundingClientRect();
        send("iframe", el.src || "about:blank", JSON.stringify({ width: r.width, height: r.height, visible: !!(r.width && r.height) }));
      }
    }
  };
  const onClick = event => {
    const a = event.composedPath().find(x => x?.tagName === "A" && x.href);
    if (!a || !suspicious(a.href)) return;
    event.preventDefault(); event.stopImmediatePropagation(); send("redirect", a.href, "Lien neutralisé avant navigation");
  };
  document.addEventListener("click", onClick, true);
  const observer = new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1) { scan(n); if (n.matches?.("iframe")) scan(n.parentNode || document); } })));
  observer.observe(document, { childList: true, subtree: true });
  scan(document);
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();
