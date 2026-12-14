/* KAYA Shield background : paramètres persistants, journalisation groupée, DNR + webRequest (journal). */
"use strict";
const api = globalThis.browser;
const BASE = {enabled: true, mode: "AUTO", modules: {network: true, ads: true, redirects: true, popups: true, iframes: true, scripts: true, workers: true, cache: true}, allow: ["anime-sama", "googlevideo.com", "youtube.com", "ytimg.com", "gstatic.com", "googleapis.com", "recaptcha.net", "cloudflare.com"], block: ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com", "taboola.com", "outbrain.com", "popcash.net", "popads.net", "propellerads.com", "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com", "korbo.fr"], customRules: [], logs: [], stats: {analyzed: 0, blocked: 0, observed: 0}};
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
    block: Array.isArray(d.block) ? d.block : BASE.block, customRules: Array.isArray(d.customRules) ? d.customRules : []};
  await api.storage.local.set({block: cfg.block, allow: cfg.allow, enabled: cfg.enabled, mode: cfg.mode});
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
    // Les domaines autorisés par l'utilisateur sont exemptés via des règles dynamiques.
    const old = await api.declarativeNetRequest.getDynamicRules();
    // "allow" = ne jamais bloquer les requêtes VERS ce domaine (la page se charge), mais les requêtes de cette page vers des pubs restent filtrées.
    const allowRules = cfg.allow.filter(d => d.includes(".")).slice(0, 200).map((d, i) => ({id: 1000 + i, priority: 10, action: {type: "allow"}, condition: {requestDomains: [d.replace(/^\*\./, "")]}}));
    const extraBlock = cfg.block.filter(d => !BASE.block.includes(d) && d.includes(".")).slice(0, 500).map((d, i) => ({id: 5000 + i, priority: 1, action: {type: "block"}, condition: {requestDomains: [d.replace(/^\*\./, "")]}}));
    // Domaines de la liste intégrée retirés par l'utilisateur : le jeu statique les bloquerait encore, on les ré-autorise.
    const unblock = BASE.block.filter(d => !cfg.block.includes(d)).map((d, i) => ({id: 3000 + i, priority: 2, action: {type: "allow"}, condition: {requestDomains: [d]}}));
    await api.declarativeNetRequest.updateDynamicRules({removeRuleIds: old.map(r => r.id), addRules: on ? [...allowRules, ...unblock, ...extraBlock] : []});
  } catch (e) { console.error("KAYA Shield: DNR indisponible", e); }
}

function classify(url, type = "") {
  const host = domain(url);
  if (!host || cfg.allow.some(r => match(host, r))) return null;
  const c = cfg.customRules.find(x => match(host, x.domain));
  if (c) return c.action === "allow" ? null : {level: "high", reason: "Règle personnelle", category: "domain"};
  if (cfg.block.some(r => match(host, r))) return {level: "high", reason: "Domaine publicitaire référencé", category: "ad"};
  // Liste intégrée, sauf si l'utilisateur a retiré ce domaine de sa liste de base.
  if (inBundled(host) && !BASE.block.some(r => match(host, r) && !cfg.block.includes(r))) return {level: "high", reason: "Domaine publicitaire (liste intégrée)", category: "ad"};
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
  api.runtime.sendMessage({type: "EVENT_ADDED", event: row}).catch(() => {});
  if (e.tabId >= 0) {
    if (row.action === "blocked") { tabCount.set(e.tabId, (tabCount.get(e.tabId) || 0) + 1); badge(e.tabId); }
    api.tabs.sendMessage(e.tabId, {type: "EVENT_ADDED", event: row}).catch(() => {});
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

api.runtime.onMessage.addListener((m, s) => (async () => {
  await ready;
  if (m?.type === "KAYA_EVENT") {
    if (!cfg.enabled) return {block: false};
    const action = m.forcedAction === "blocked" ? "blocked" : "observed";
    await emit({...m, module: m.module || "Page Guardian", domain: domain(m.url), reason: m.detail || "Événement de page", action, result: action === "blocked" ? "Action neutralisée dans la page" : "Détection seulement", tabId: s.tab?.id});
    return {block: action === "blocked"};
  }
  if (m?.type === "GET_STATE") return structuredClone(cfg);
  if (m?.type === "OPEN_OPTIONS") { api.runtime.openOptionsPage(); return {ok: true}; }
  if (m?.type === "SITE_ACCESS_STATUS") return {granted: await api.permissions.contains({origins: ["<all_urls>"]})};
  if (m?.type === "REQUEST_SITE_ACCESS") return {granted: await api.permissions.request({origins: ["<all_urls>"]})};
  if (m?.type === "REVOKE_SITE_ACCESS") return {removed: await api.permissions.remove({origins: ["<all_urls>"]})};
  if (m?.type === "SETTINGS") {
    if (m.enabled !== undefined) cfg.enabled = !!m.enabled;
    if (["AUTO", "STRICT", "OBSERVATION", "CUSTOM"].includes(m.mode)) cfg.mode = m.mode;
    if (m.modules) cfg.modules = {...cfg.modules, ...m.modules};
    for (const k of ["allow", "block", "customRules"]) if (Array.isArray(m[k])) cfg[k] = m[k];
    await persist(true);
    await api.storage.local.set({block: cfg.block, allow: cfg.allow, enabled: cfg.enabled, mode: cfg.mode});
    await syncDnr();
    return {ok: true};
  }
  if (m?.type === "CLEAR_LOGS") { cfg.logs = []; await persist(true); return {ok: true}; }
  if (m?.type === "PAGE_REPORT_REQUEST") { try { return await api.tabs.sendMessage(m.tabId, {type: "PAGE_REPORT"}, {frameId: 0}); } catch { return {error: "Inspection indisponible dans cet onglet"}; } }
  if (m?.type === "UNREGISTER_SW") { if (!m.confirmed) return {error: "Confirmation requise"}; try { return await api.tabs.sendMessage(m.tabId, {type: "UNREGISTER_SW", scope: m.scope}, {frameId: 0}); } catch { return {error: "Page inaccessible"}; } }
  if (m?.type === "CLEAR_SITE_CACHE") { if (!m.confirmed) return {error: "Confirmation requise"}; const t = await api.tabs.get(m.tabId); if (!/^https?:/.test(t.url || "")) return {error: "Origine inaccessible"}; await api.browsingData.removeCache({origins: [new URL(t.url).origin]}); return {ok: true}; }
})());

api.runtime.onInstalled.addListener(() => { void ready.then(() => persist(true)); });
