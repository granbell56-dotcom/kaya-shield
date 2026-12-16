/* KAYA Shield background : paramètres persistants, journalisation groupée, DNR + webRequest (journal). */
"use strict";
const api = globalThis.browser;
const ADDED_BLOCK = [
  // Google Ads / AdSense / Ad Manager
  "doubleclick.com", "doubleclick.net", "googleadsserving.cn", "googleadapis.com", "googlesyndication.com", "googleadservices.com", "googletagmanager.com", "adservice.google.com", "pagead.l.google.com", "partnerad.l.google.com", "googletagservices.com", "2mdn.net", "www.googleadservices.com", "pagead2.googlesyndication.com", "connect.pagead2.googlesyndication.com", "ad.doubleclick.net", "ade.googlesyndication.com", "googleads.g.doubleclick.net", "stats.g.doubleclick.net", "fls.doubleclick.net", "www.google-analytics.com", "analytics.google.com", "merchant-center-analytics.goog", "cct.google",
  // Réseaux publicitaires et plateformes d'enchères connus
  "amazon-adsystem.com", "criteo.com", "criteo.net", "rubiconproject.com", 
  "pubmatic.com", "openx.net", "openx.com", "casalemedia.com",
  "advertising.com", "bidswitch.net", "smartadserver.com", "33across.com",
  "sharethrough.com", "yieldmo.com", "media.net", "serving-sys.com",
  "adsrvr.org", "adform.net", "adform.com", "undertone.com",
  "triplelift.com", "contextweb.com", "teads.tv", "gumgum.com",
  "sovrn.com", "conversantmedia.com", "indexww.com",
  "improvedigital.com", "adsymptotic.com", 

  // Réseaux publicitaires Xandr/AppNexus | Non exhaustif, mais couvre les domaines principaux utilisés par AppNexus/Xandr pour la publicité programmatique. ( Parent *.adnxs.com , appnexus.com , xandr.com )
  "adnxs.com", "adnxs.net", "adnxs-simple.com", "appnexus.com", "xandr.com", "a.adnxs.com", "b.adnxs.com", "c.adnxs.com", "d.adnxs.com", "ib.adnxs.com", "secure.adnxs.com", "cdn.adnxs.com", "go.adnxs.com", "acdn.adnxs.com", "adnxs-ssp.com", "nym1.adnxs.com", "nym2.adnxs.com", "nym3.adnxs.com", "nym4.adnxs.com", "nym5.adnxs.com", "nym6.adnxs.com", "nym7.adnxs.com", "nym8.adnxs.com", "nym9.adnxs.com", "nym10.adnxs.com", "nym1-ib.adnxs.com", "nym2-ib.adnxs.com", "nym3-ib.adnxs.com", "nym4-ib.adnxs.com", "nym5-ib.adnxs.com", "nym6-ib.adnxs.com", "nym7-ib.adnxs.com", "nym8-ib.adnxs.com", "nym9-ib.adnxs.com", "nym10-ib.adnxs.com", "secure-nym.adnxs.com", "secure-ams.adnxs.com", "ams1-ib.adnxs.com", "sin1-ib.adnxs.com",
  
  // Réseaux pop-under / push / natifs, courtiers de données et pisteurs publicitaires connus (ajout v3)
  "juicyads.com", "trafficstars.com", "admaven.com", "evadav.com", "plugrush.com", "quantserve.com", "adriver.ru", "smi2.net",
  "mytarget.ru", "inmobi.com", "chartboost.com", "clickadilla.com", "profitablegatecpm.com", "highperformanceformat.com", "effectivegatecpm.com", "displayvertising.com",
  "adsco.re", "ad-delivery.net", "adtrafficquality.google", "rlcdn.com", "bluekai.com", "krxd.net", "demdex.net", "everesttech.net",
  "mathtag.com", "rfihub.com", "turn.com", "bidr.io", "ml314.com", "agkn.com", "crwdcntrl.net", "exelator.com",
  "eyeota.net", "tapad.com", "liadm.com", "id5-sync.com", "3lift.com", "sitescout.com", "lkqd.net", "spotxchange.com",
  "spotx.tv", "springserve.com", "stickyadstv.com", "freewheel.tv", "zemanta.com", "nativo.com", "connatix.com", "primis.tech",
  "sekindo.com", "adcash.com", "clickadu.com", "hilltopads.net", "monetag.com", "a-ads.com", "bidvertiser.com", "revcontent.com",
  "mgid.com", "adskeeper.com", "zeropark.com", "ad-maven.com", "richads.com", "galaksion.com", "adspyglass.com", "ero-advertising.com",
  "realsrv.com", "exosrv.com", "exdynsrv.com", "scorecardresearch.com", "moatads.com", "adsafeprotected.com", "doubleverify.com",

  // Sites pornographiques connus (liste non exhaustive)
  
  "pornhub.com", "xvideos.com", "xnxx.com", "xhamster.com", "redtube.com", "youporn.com", "tube8.com", "spankbang.com", "chaturbate.com", "livejasmin.com", "stripchat.com", "onlyfans.com", "brazzers.com", "realitykings.com", "bangbros.com", "naughtyamerica.com", "myfreecams.com", "camsoda.com", "manyvids.com", "rule34.xxx", "eporner.com", "porntube.com", "sex.com", "xhamsterlive.com",

  // Autre ( peut desactiver certain lecteur anime-sama)

  "feafree.org", "cdn.staticmoly.me", "yandex.com", "mc.yandex.ru",

  // lecteurs externes, iframes, redirections publicitaires, tracking, affiliation, identifiants publicitaires, collecte d'informations navigateur, infrastructure commune, liens commerciaux, hébergement vidéo, chaîne de redirection ( un parmis d'autre )
  "linableincuse.qpon", "sr.linableincuse.qpon",
];

const BASE = {enabled: true, mode: "AUTO", modules: {network: true, ads: true, redirects: true, popups: true, iframes: true, scripts: true, workers: true, cache: true}, allow: ["anime-sama", "googlevideo.com", "youtube.com", "ytimg.com", "gstatic.com", "googleapis.com", "recaptcha.net", "cloudflare.com"], block: ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com", "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com", "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com", "korbo.fr", ...ADDED_BLOCK], blockListVersion: 4, customRules: [], logs: [], stats: {analyzed: 0, blocked: 0, observed: 0}};
let cfg = {...BASE, modules: {...BASE.modules}, stats: {...BASE.stats}};
const domain = u => { try { return new URL(u).hostname.toLowerCase(); } catch { return ""; } };
// Une règle sans point (ex. "anime-sama") est comparée à chaque libellé du nom d'hôte.
const match = (h, r) => { r = String(r || "").trim().toLowerCase().replace(/^\*\./, ""); if (!r) return false; return r.includes(".") ? (h === r || h.endsWith("." + r)) : h.split(".").includes(r); };

// Liste intégrée (rules/ads.json, générée par tools/build-lists.py) : sert à classer/journaliser les requêtes.
const bundled = new Set();
async function loadBundled() {
  try {
    const rules = await (await fetch(api.runtime.getURL("rules/ads.json"))).json();
    for (const r of rules) for (const d of r.condition?.requestDomains || []) bundled.add(d);
  } catch (e) { console.error("KAYA Shield: liste intégrée illisible", e); }
}
const inBundled = h => { const p = h.split("."); for (let i = 0; i < p.length - 1; i++) if (bundled.has(p.slice(i).join("."))) return true; return false; };

async function init() {
  await loadBundled();
  const d = await api.storage.local.get(Object.keys(BASE));
  cfg = {...BASE, ...d, modules: {...BASE.modules, ...d.modules}, stats: {...BASE.stats, ...d.stats},
    logs: Array.isArray(d.logs) ? d.logs : [], allow: Array.isArray(d.allow) ? d.allow : BASE.allow,
    block: Array.isArray(d.block) ? d.block : BASE.block, customRules: Array.isArray(d.customRules) ? d.customRules : [],
    blockListVersion: Number(d.blockListVersion) || 0};
  if (cfg.blockListVersion < BASE.blockListVersion) {
    cfg.block = [...new Set([...cfg.block, ...ADDED_BLOCK])];
    cfg.blockListVersion = BASE.blockListVersion;
  }
  await api.storage.local.set({block: cfg.block, allow: cfg.allow, enabled: cfg.enabled, mode: cfg.mode, blockListVersion: cfg.blockListVersion});
  await syncDnr();
}
const ready = init();

// Sauvegarde groupée : au plus une écriture toutes les 2 secondes.
let timer = null;
function persist(now = false) {
  if (now) { clearTimeout(timer); timer = null; return api.storage.local.set(cfg); }
  if (!timer) timer = setTimeout(() => { timer = null; api.storage.local.set(cfg).catch(() => {}); }, 2000);
  return Promise.resolve();
}

// Active ou coupe les règles DNR selon l'état et le mode.
async function syncDnr() {
  try {
    const on = cfg.enabled && cfg.mode !== "OBSERVATION" && cfg.modules.ads !== false;
    await api.declarativeNetRequest.updateEnabledRulesets(on ? {enableRulesetIds: ["ads"]} : {disableRulesetIds: ["ads"]});
    // L’allowlist de site protège la fonctionnalité/cosmétique du site, jamais une requête vers un domaine bloqué.
    // Aucune règle DNR allow n’est ajoutée: elle aurait la priorité sur les listes statiques.
    const old = await api.declarativeNetRequest.getDynamicRules();
    const configuredBlock = [...new Set(cfg.block)]
      .filter(d => typeof d === "string" && d.includes("."))
      .slice(0, 500)
      .map((d, i) => ({id: 5000 + i, priority: 5, action: {type: "block"}, condition: {requestDomains: [d.trim().toLowerCase().replace(/^\*\./, "")]}}));
    await api.declarativeNetRequest.updateDynamicRules({removeRuleIds: old.map(r => r.id), addRules: on ? configuredBlock : []});
  } catch (e) { console.error("KAYA Shield: DNR indisponible", e); }
}

function classify(url, type = "") {
  const host = domain(url);
  if (!host) return null;
  if (cfg.block.some(r => match(host, r))) return {level: "high", reason: "Domaine publicitaire référencé", category: "ad"};
  // Liste intégrée, sauf si l'utilisateur a retiré ce domaine de sa liste de base.
  if (inBundled(host) && !BASE.block.some(r => match(host, r) && !cfg.block.includes(r))) return {level: "high", reason: "Domaine publicitaire (liste intégrée)", category: "ad"};
  const c = cfg.customRules.find(x => match(host, x.domain));
  if (c) return c.action === "allow" ? null : {level: "high", reason: "Règle personnelle", category: "domain"};
  if (/\/(?:pagead|gampad|adserver|popunder)(?:\/|\.|$)/i.test(url)) return {level: "high", reason: "Signature d’URL publicitaire", category: "signature"};
  if (cfg.mode === "STRICT" && /^(script|sub_frame|xmlhttprequest|ping)$/.test(type) && /(^|[.-])(ads?|adserver|tracker|tracking|analytics|metrics|pixel)([.-]|$)/i.test(host)) return {level: "medium", reason: "Hôte suspect en mode strict", category: "heuristic"};
  return null;
}

// Pastille sur l'icône : nombre d'éléments bloqués dans l'onglet courant (remis à zéro à chaque nouvelle page).
const tabCount = new Map();
function badge(tabId) {
  const n = tabCount.get(tabId) || 0;
  try {
    api.action.setBadgeText({tabId, text: n ? String(n) : ""}).catch(() => {});
    api.action.setBadgeBackgroundColor({tabId, color: "#6c5ce7"}).catch(() => {});
  } catch {}
}
try {
  api.tabs.onUpdated.addListener((id, ch) => { if (ch.status === "loading" && ch.url) { tabCount.delete(id); badge(id); } });
  api.tabs.onRemoved.addListener(id => tabCount.delete(id));
} catch {}

async function emit(e) {
  await ready;
  const row = {id: crypto.randomUUID?.() || String(Date.now() + Math.random()), time: new Date().toISOString(), ...e};
  cfg.logs.unshift(row); cfg.logs.length = Math.min(cfg.logs.length, 1500);
  if (row.action === "blocked") cfg.stats.blocked++; else if (row.action === "observed") cfg.stats.observed++;
  persist();
  try { const p = api.runtime.sendMessage({type: "EVENT_ADDED", event: row}); if (p?.catch) p.catch(() => {}); } catch {}
  if (e.tabId >= 0) {
    if (row.action === "blocked") { tabCount.set(e.tabId, (tabCount.get(e.tabId) || 0) + 1); badge(e.tabId); }
    // blockedCount : nombre de blocages de cet onglet, pour que la pastille du panneau reste à jour même fermé.
    try { const p = api.tabs.sendMessage(e.tabId, {type: "EVENT_ADDED", event: row, blockedCount: tabCount.get(e.tabId) || 0}); if (p?.catch) p.catch(() => {}); } catch {}
  }
}

// webRequest ne sert qu'à observer/journaliser (le blocage réel est assuré par DNR).
async function networkListener(d) {
  await ready; // évite de classer avec la config par défaut avant le chargement du stockage
  if (!cfg.enabled || !cfg.modules.network) return;
  cfg.stats.analyzed++; persist();
  const v = classify(d.url, d.type);
  if (!v) return;
  const willBlock = cfg.mode !== "OBSERVATION" && cfg.modules.ads && (v.level === "high");
  void emit({module: "Network Guardian", category: v.category, type: d.type, url: d.url, domain: domain(d.url), reason: v.reason, action: willBlock ? "blocked" : "observed", result: willBlock ? "requête annulée par declarativeNetRequest" : "surveillance uniquement", tabId: d.tabId});
}
try { api.webRequest.onBeforeRequest.addListener(networkListener, {urls: ["<all_urls>"]}); } catch (e) { console.error("KAYA Shield: webRequest indisponible", e); }

function validRuntimeMessage(m, s) {
  if (!s || s.id !== api.runtime.id || !m || typeof m !== "object" || Array.isArray(m)) return false;
  let bytes; try { bytes = new TextEncoder().encode(JSON.stringify(m)).length; } catch { return false; }
  if (bytes > 16384 || typeof m.type !== "string" || m.type.length > 64) return false;
  const str=(v,n)=>typeof v === "string" && v.length <= n;
  const only=(keys)=>Object.keys(m).every(k=>keys.includes(k));
  if (m.type === "KAYA_EVENT") return only(["type","module","moduleKey","category","url","detail","resourceType","forcedAction"]) && str(m.module,100) && str(m.category,100) && str(m.url,4096) && str(m.detail||"",1000) && str(m.moduleKey||"",80) && (!m.resourceType||str(m.resourceType,80)) && (!m.forcedAction||["observed","blocked"].includes(m.forcedAction));
  if (m.type === "KAYA_BRIDGE_EVENT") { if(!only(["type","event"])) return false; const e=m.event; return !!e && typeof e==="object" && !Array.isArray(e) && str(e.type,48) && str(e.origin,256) && str(e.url,2048) && Number.isSafeInteger(e.time) && e.time>0 && str(e.module,48) && ["low","medium","high"].includes(e.risk) && (!e.detail||str(e.detail,400)); }
  if (["GET_STATE","TAB_COUNT","OPEN_OPTIONS","SITE_ACCESS_STATUS","REQUEST_SITE_ACCESS","REVOKE_SITE_ACCESS","CLEAR_LOGS"].includes(m.type)) return Object.keys(m).length===1;
  if (m.type === "SETTINGS") return only(["type","enabled","mode","modules","allow","block","customRules"]) && (!m.mode||["AUTO","STRICT","OBSERVATION","CUSTOM"].includes(m.mode)) && (m.modules===undefined || (m.modules&&typeof m.modules==="object"&&!Array.isArray(m.modules)&&Object.keys(m.modules).length<=64)) && ["allow","block","customRules"].every(k=>m[k]===undefined||(Array.isArray(m[k])&&m[k].length<=5000&&m[k].every(x=>str(x,255))));
  if (m.type === "PAGE_REPORT_REQUEST") return only(["type","tabId"])&&Number.isInteger(m.tabId)&&m.tabId>=0;
  if (m.type === "UNREGISTER_SW") return only(["type","tabId","scope","confirmed"])&&Number.isInteger(m.tabId)&&m.tabId>=0&&str(m.scope,2048)&&typeof m.confirmed==="boolean";
  if (m.type === "CLEAR_SITE_CACHE") return only(["type","tabId","confirmed"])&&Number.isInteger(m.tabId)&&m.tabId>=0&&typeof m.confirmed==="boolean";
  return false;
}
api.runtime.onMessage.addListener((m, s) => {
  if (!validRuntimeMessage(m,s)) { console.warn("KAYA Shield: rejected invalid/oversized runtime message"); return undefined; }
  return (async () => {
  await ready;
  if (m?.type === "KAYA_BRIDGE_EVENT") {
    if (!cfg.enabled) return {accepted:false};
    const e=m.event;
    let safeUrl=""; try { const u=new URL(e.url); if (u.origin!==e.origin || !["http:","https:"].includes(u.protocol)) return {accepted:false}; safeUrl=u.href; } catch { return {accepted:false}; }
    await emit({module:`Observer: ${e.module}`,moduleKey:e.module,category:e.type,url:safeUrl,domain:domain(safeUrl),reason:e.detail||`Risk ${e.risk}`,action:e.risk==="high"?"blocked":"observed",result:"Événement validé (sans suppression de données)",tabId:s.tab?.id});
    return {accepted:true};
  }
  if (m?.type === "KAYA_EVENT") {
    if (!cfg.enabled) return {block: false};
    const action = m.forcedAction === "blocked" ? "blocked" : "observed";
    await emit({...m, module: m.module || "Page Guardian", domain: domain(m.url), reason: m.detail || "Événement de page", action, result: action === "blocked" ? "Action neutralisée dans la page" : "Détection seulement", tabId: s.tab?.id});
    return {block: action === "blocked"};
  }
  if (m?.type === "GET_STATE") return structuredClone(cfg);
  if (m?.type === "TAB_COUNT") return {count: tabCount.get(s.tab?.id) || 0};
  if (m?.type === "OPEN_OPTIONS") { api.runtime.openOptionsPage(); return {ok: true}; }
  if (m?.type === "SITE_ACCESS_STATUS") return {granted: await api.permissions.contains({origins: ["<all_urls>"]})};
  if (m?.type === "REQUEST_SITE_ACCESS") return {granted: await api.permissions.request({origins: ["<all_urls>"]})};
  if (m?.type === "REVOKE_SITE_ACCESS") return {removed: await api.permissions.remove({origins: ["<all_urls>"]})};
  if (m?.type === "SETTINGS") {
    if (m.enabled !== undefined) cfg.enabled = !!m.enabled;
    if (["AUTO", "STRICT", "OBSERVATION", "CUSTOM"].includes(m.mode)) cfg.mode = m.mode;
    if (m.modules) cfg.modules = {...cfg.modules, ...m.modules};
    for (const k of ["allow", "block", "customRules"]) if (Array.isArray(m[k])) cfg[k] = k === "block" ? [...new Set([...BASE.block, ...m[k]])] : m[k];
    await persist(true);
    await api.storage.local.set({block: cfg.block, allow: cfg.allow, enabled: cfg.enabled, mode: cfg.mode});
    await syncDnr();
    return {ok: true};
  }
  if (m?.type === "CLEAR_LOGS") { cfg.logs = []; await persist(true); return {ok: true}; }
  if (m?.type === "PAGE_REPORT_REQUEST") { try { return await api.tabs.sendMessage(m.tabId, {type: "PAGE_REPORT"}, {frameId: 0}); } catch { return {error: "Inspection indisponible dans cet onglet"}; } }
  if (m?.type === "UNREGISTER_SW") { if (!m.confirmed) return {error: "Confirmation requise"}; try { return await api.tabs.sendMessage(m.tabId, {type: "UNREGISTER_SW", scope: m.scope}, {frameId: 0}); } catch { return {error: "Page inaccessible"}; } }
  if (m?.type === "CLEAR_SITE_CACHE") { if (!m.confirmed) return {error: "Confirmation requise"}; const t = await api.tabs.get(m.tabId); if (!/^https?:/.test(t.url || "")) return {error: "Origine inaccessible"}; await api.browsingData.removeCache({origins: [new URL(t.url).origin]}); return {ok: true}; }
})();
});

api.runtime.onInstalled.addListener(() => { void ready.then(() => persist(true)); });
