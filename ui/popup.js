const $ = id => document.getElementById(id);
async function refresh() {
  const s = await browser.runtime.sendMessage({ type: "GET_STATE" });
  $("blocked").textContent = s.stats.blocked.toLocaleString("fr-FR"); $("analyzed").textContent = s.stats.analyzed.toLocaleString("fr-FR"); $("events").textContent = s.logs.length.toLocaleString("fr-FR");
  $("mode").value = s.mode; $("modeLabel").textContent = s.mode; $("status").textContent = s.enabled ? "● ACTIF" : "● INACTIF"; $("status").style.color = s.enabled ? "#63d5a1" : "#ffbf78"; $("toggle").textContent = s.enabled ? "Désactiver" : "Activer";
  $("logs").innerHTML = s.logs.slice(0, 35).map(x => `<li><span>${esc(x.time?.slice(11,19) || "") } · ${esc(x.module || "") } · ${esc(x.action || "observed")}</span><br>${esc(x.url || "")}</li>`).join("");
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
$("mode").onchange = () => browser.runtime.sendMessage({ type:"SETTINGS", mode:$("mode").value }).then(refresh);
$("toggle").onclick = async () => { const s=await browser.runtime.sendMessage({type:"GET_STATE"}); await browser.runtime.sendMessage({type:"SETTINGS",enabled:!s.enabled}); refresh(); };
$("export").onclick = async () => { const s=await browser.runtime.sendMessage({type:"GET_STATE"}); const u=URL.createObjectURL(new Blob([JSON.stringify(s.logs,null,2)],{type:"application/json"})); const a=document.createElement("a"); a.href=u;a.download="kaya-shield-logs.json";a.click();URL.revokeObjectURL(u); };
refresh();
