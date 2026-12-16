/* KAYA Shield : panneau flottant dynamique, isolé du site par un Shadow DOM. */
(() => {
  "use strict";
  if (window.top !== window) return;
  const api = globalThis.browser;
  if (!api?.runtime?.sendMessage) return;

  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;z-index:2147483647;right:12px;bottom:12px;";
  const root = host.attachShadow({ mode: "closed" });

  root.innerHTML = `
  <style>
    *{box-sizing:border-box;font-family:system-ui,sans-serif}
    .pill{background:#14161f;color:#fff;border:1px solid #6c5ce7;border-radius:999px;padding:6px 12px;font-size:12px;cursor:pointer;display:flex;gap:8px;align-items:center;box-shadow:0 4px 16px #0008}
    .dot{width:8px;height:8px;border-radius:50%;background:#2ecc71}
    .dot.off{background:#e67e22}
    .box{display:none;width:320px;max-height:380px;background:#14161f;color:#e8e8f0;border:1px solid #6c5ce7;border-radius:12px;padding:10px;box-shadow:0 8px 28px #000a;margin-bottom:8px}
    .box.open{display:block}
    h4{margin:0 0 8px;font-size:13px;display:flex;justify-content:space-between}
    .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px}
    .g div{background:#1e2130;border-radius:8px;padding:6px;text-align:center;font-size:10px;color:#9aa}
    .g b{display:block;font-size:16px;color:#fff}
    ul{list-style:none;margin:0;padding:0;max-height:170px;overflow:auto;font-size:10px}
    li{padding:3px 0;border-bottom:1px solid #262a3d;word-break:break-all}
    li.b{color:#ff7675}
    select,button{font-size:11px;background:#1e2130;color:#fff;border:1px solid #333;border-radius:6px;padding:3px 6px;cursor:pointer}
    .row{display:flex;gap:6px;margin-bottom:8px}
    .toasts{display:flex;flex-direction:column;gap:6px;align-items:flex-end;margin-bottom:8px;pointer-events:none}
    .toast{max-width:300px;background:#14161f;color:#fff;border:1px solid #2ecc71;border-left:4px solid #2ecc71;border-radius:10px;padding:8px 10px;font-size:12px;box-shadow:0 6px 20px #0009;animation:in .2s ease-out}
    .toast b{display:block;font-size:12px;color:#2ecc71;margin-bottom:2px}
    .toast span{display:block;font-size:11px;color:#c9c9d6;word-break:break-all}
    @keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
    @media (prefers-reduced-motion:reduce){.toast{animation:none}}
  </style>
  <div class="toasts" id="toasts" role="status" aria-live="polite"></div>
  <div class="box" id="box">
    <h4><span>KAYA SHIELD</span><span id="st"></span></h4>
    <div class="g"><div><b id="a">0</b>analysées</div><div><b id="b">0</b>bloquées</div><div><b id="o">0</b>détectées</div></div>
    <div class="row"><select id="mode"><option>AUTO</option><option>STRICT</option><option>OBSERVATION</option></select><button id="tg">On/Off</button><button id="opt">Réglages</button></div>
    <ul id="ev"></ul>
  </div>
  <div class="pill" id="pill"><span class="dot" id="dot"></span>KAYA <b id="pc">0</b></div>`;

  const $ = id => root.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  let state = null;

  async function refresh() {
    try {
      const next = await api.runtime.sendMessage({ type: "GET_STATE" });
      if (!next?.stats) return;
      state = next;
      $("a").textContent = state.stats.analyzed ?? 0;
      $("b").textContent = state.stats.blocked ?? 0;
      $("o").textContent = state.stats.observed ?? 0;
      $("mode").value = state.mode === "CUSTOM" ? "AUTO" : (state.mode || "AUTO");
      $("st").textContent = state.enabled ? "● ACTIF" : "● INACTIF";
      $("dot").className = "dot" + (state.enabled ? "" : " off");
      $("ev").innerHTML = (state.logs || []).slice(0, 25)
        .map(x => `<li class="${x.action === "blocked" ? "b" : ""}">${esc(x.time?.slice(11, 19))} · ${esc(x.action)} · ${esc(x.domain || x.url)}</li>`)
        .join("");
    } catch {}
  }

  // La pastille affiche les blocages de CETTE page (le total général est dans le panneau). Chargée dès l'ouverture de la page,
  // puis tenue à jour par chaque évènement, même quand le panneau est fermé.
  $("pill").title = "Éléments bloqués sur cette page";
  async function loadCount() {
    try {
      const r = await api.runtime.sendMessage({ type: "TAB_COUNT" });
      if (typeof r?.count === "number") $("pc").textContent = r.count;
    } catch {}
  }

  $("pill").onclick = () => {
    $("box").classList.toggle("open");
    if ($("box").classList.contains("open")) void refresh();
  };
  $("mode").onchange = async () => {
    try { await api.runtime.sendMessage({ type: "SETTINGS", mode: $("mode").value }); await refresh(); } catch {}
  };
  $("tg").onclick = async () => {
    try { await api.runtime.sendMessage({ type: "SETTINGS", enabled: !state?.enabled }); await refresh(); } catch {}
  };
  $("opt").onclick = () => { try { const p = api.runtime.sendMessage({ type: "OPEN_OPTIONS" }); if (p?.catch) p.catch(() => {}); } catch {} };

  let t = null;
  const soon = () => {
    if (!$("box").classList.contains("open")) return;
    if (!t) {
      t = setTimeout(() => {
        t = null;
        void refresh();
      }, 1500);
    }
  };

  const labels = {
    popup: "Pop-up bloqué",
    redirect: "Redirection bloquée",
    tracker: "Pisteur bloqué",
    resource: "Élément publicitaire retiré",
    iframe: "Cadre retiré",
    ad: "Publicité bloquée",
    signature: "Publicité bloquée",
    domain: "Domaine bloqué",
    cache: "Écriture en cache refusée"
  };

  const recent = new Map();
  function toast(ev) {
    const key = (ev.category || "") + (ev.domain || ev.url || "");
    const now = Date.now();
    if (now - (recent.get(key) || 0) < 3000) return;
    recent.set(key, now);
    const box = $("toasts");
    while (box.children.length >= 3) box.firstChild.remove();
    const d = document.createElement("div");
    d.className = "toast";
    const b = document.createElement("b");
    b.textContent = "🛡 " + (labels[ev.category] || "Parasite bloqué");
    const sp = document.createElement("span");
    sp.textContent = ev.domain || String(ev.url || "").slice(0, 80);
    d.append(b, sp);
    box.appendChild(d);
    setTimeout(() => d.remove(), 4500);
  }

  api.runtime.onMessage.addListener(msg => {
    if (msg?.type === "EVENT_ADDED") {
      if (msg.event?.action === "blocked" && state?.enabled !== false) toast(msg.event);
      if (typeof msg.blockedCount === "number") $("pc").textContent = msg.blockedCount;
      soon();
    }
  });

  const poll = setInterval(() => {
    if ($("box").classList.contains("open")) void refresh();
  }, 5000);

  void loadCount();
  addEventListener("load", () => void loadCount(), { once: true });

  const mount = () => {
    if (document.documentElement && !host.isConnected) {
      document.documentElement.appendChild(host);
    }
  };
  mount();
  document.addEventListener("DOMContentLoaded", mount, { once: true });
  addEventListener("pagehide", () => {
    clearInterval(poll);
    if (t) clearTimeout(t);
  }, { once: true });
})();