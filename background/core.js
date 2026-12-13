/* KAYA Shield Core — Firefox MV3. All data stays local. */
const DEFAULTS = {
  enabled: true, mode: "AUTO",
  modules: { network: true, ads: true, redirects: true, popups: true, iframes: true, scripts: true, workers: true, cache: true },
  allow: ["anime-sama", "googlevideo.com", "youtube.com", "ytimg.com", "gstatic.com", "googleapis.com", "recaptcha.net", "cloudflare.com"],
  block: ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com", "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com", "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com"],
  logs: [], stats: { analyzed: 0, blocked: 0 }
};
const api = globalThis.browser;
const state = { ...DEFAULTS };
const now = () => new Date().toISOString();
async function load() { Object.assign(state, await api.storage.local.get(DEFAULTS)); }
async function save() { await api.storage.local.set(state); }
function domain(url) { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } }
function classify(url) {
  const host = domain(url);
  if (!host || state.allow.some(x => host.includes(x))) return null;
  if (state.block.some(x => host === x || host.endsWith(`.${x}`))) return { level: "high", reason: "Domaine publicitaire connu" };
  if (/\/(pagead|gampad|adserver|popunder|tracking|analytics|pixel|beacon)(\/|\.|$)/i.test(url)) return { level: "high", reason: "Signature URL publicitaire / tracking" };
  return null;
}
async function log(event) {
  state.logs.unshift({ time: now(), ...event });
  state.logs.length = Math.min(state.logs.length, 1500);
  if (event.action === "blocked") state.stats.blocked++;
  await save();
}
api.webRequest.onBeforeRequest.addListener(details => {
  if (!state.enabled || !state.modules.network) return {};
  state.stats.analyzed++;
  const verdict = classify(details.url);
  if (!verdict) { void save(); return {}; }
  const block = state.mode !== "OBSERVATION" && verdict.level === "high";
  void log({ module: "Network Guardian", type: details.type, url: details.url, domain: domain(details.url), reason: verdict.reason, action: block ? "blocked" : "observed", result: block ? "bloqué avant téléchargement" : "surveillé", tabId: details.tabId });
  return block ? { cancel: true } : {};
}, { urls: ["*://*/*"] });
api.runtime.onMessage.addListener(async (message, sender) => {
  if (message?.type === "KAYA_EVENT") {
    if (!state.enabled) return;
    const verdict = classify(message.url || "");
    const block = !!verdict && state.mode !== "OBSERVATION" && verdict.level === "high";
    await log({ ...message, module: message.module || "Page Guardian", domain: domain(message.url), reason: verdict?.reason || message.reason || "Surveillance comportementale", action: block ? "blocked" : "observed", result: block ? "neutralisé par le garde-page" : "détecté uniquement", tabId: sender.tab?.id });
    return { block };
  }
  if (message?.type === "GET_STATE") return { enabled: state.enabled, mode: state.mode, modules: state.modules, stats: state.stats, logs: state.logs.slice(0, 300) };
  if (message?.type === "SETTINGS") {
    if (message.enabled !== undefined) state.enabled = !!message.enabled;
    if (["AUTO", "STRICT", "OBSERVATION", "CUSTOM"].includes(message.mode)) state.mode = message.mode;
    if (message.modules) state.modules = { ...state.modules, ...message.modules };
    await save(); return { ok: true };
  }
  if (message?.type === "CLEAR_LOGS") { state.logs = []; await save(); return { ok: true }; }
});
api.runtime.onInstalled.addListener(() => void load());
void load();
