/* KAYA Shield background: persistent settings and best-effort network filtering. */
"use strict";
const api = globalThis.browser;
const BASE = {enabled:true,mode:"AUTO",modules:{network:true,ads:true,redirects:true,popups:true,iframes:true,scripts:true,workers:true,cache:true},allow:["anime-sama","googlevideo.com","youtube.com","ytimg.com","gstatic.com","googleapis.com","recaptcha.net","cloudflare.com"],block:["doubleclick.net","googlesyndication.com","googleadservices.com","adnxs.com","taboola.com","outbrain.com","popcash.net","popads.net","propellerads.com","onclicka.com","trafficjunky.net","exoclick.com","adsterra.com"],customRules:[],logs:[],stats:{analyzed:0,blocked:0,observed:0}};
let cfg={...BASE,modules:{...BASE.modules},stats:{...BASE.stats}};
const domain=u=>{try{return new URL(u).hostname.toLowerCase()}catch{return ""}};
const match=(h,r)=>{r=String(r||"").trim().toLowerCase().replace(/^\*\./,"");return !!r&&(h===r||h.endsWith("."+r))};
async function init(){const d=await api.storage.local.get(Object.keys(BASE));cfg={...BASE,...d,modules:{...BASE.modules,...d.modules},stats:{...BASE.stats,...d.stats},logs:Array.isArray(d.logs)?d.logs:[],allow:Array.isArray(d.allow)?d.allow:BASE.allow,block:Array.isArray(d.block)?d.block:BASE.block,customRules:Array.isArray(d.customRules)?d.customRules:[]};}
const ready=init();
async function persist(){await ready;await api.storage.local.set(cfg)}
function classify(url,type=""){const host=domain(url);if(!host||cfg.allow.some(r=>match(host,r)))return null;const custom=cfg.customRules.find(x=>match(host,x.domain));if(custom)return custom.action==="allow"?null:{level:"high",reason:"Règle personnelle",category:"domain"};if(cfg.block.some(r=>match(host,r)))return {level:"high",reason:"Domaine publicitaire référencé",category:"ad"};if(/\/(?:pagead|gampad|adserver|popunder|tracking|analytics|pixel|beacon)(?:\/|\.|$)/i.test(url))return {level:"high",reason:"Signature d’URL publicitaire ou de suivi",category:"signature"};if(cfg.mode==="STRICT"&&/^(script|sub_frame|xmlhttprequest|ping)$/.test(type)&&/(^|[.-])(ads?|adserver|tracker|tracking|analytics|metrics|pixel)([.-]|$)/i.test(host))return {level:"medium",reason:"Hôte suspect en mode strict",category:"heuristic"};return null;}
let saveTimer;
function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{void persist().catch(console.error)},150)}
async function emit(e){await ready;const row={id:crypto.randomUUID?.()||String(Date.now()+Math.random()),time:new Date().toISOString(),...e};cfg.logs.unshift(row);cfg.logs.length=Math.min(cfg.logs.length,1500);if(row.action==="blocked")cfg.stats.blocked++;else if(row.action==="observed")cfg.stats.observed++;queueSave();api.runtime.sendMessage({type:"EVENT_ADDED",event:row}).catch(()=>{});}
api.webRequest.onBeforeRequest.addListener(d=>{if(!cfg.enabled||!cfg.modules.network)return {};cfg.stats.analyzed++;const v=classify(d.url,d.type);if(!v){queueSave();return {};}const doBlock=cfg.mode!=="OBSERVATION"&&cfg.modules.ads&&(v.level==="high"||cfg.mode==="STRICT");void emit({module:"Network Guardian",category:v.category,type:d.type,url:d.url,domain:domain(d.url),reason:v.reason,action:doBlock?"blocked":"observed",result:doBlock?"requête annulée si Firefox autorise webRequestBlocking":"surveillance uniquement",tabId:d.tabId});return doBlock?{cancel:true}:{};},{urls:["<all_urls>"]});
api.permissions.onAdded.addListener(()=>{void registerFilter()});api.permissions.onRemoved.addListener(()=>{void registerFilter()});
async function registerFilter(){try{const has=await api.permissions.contains({origins:["<all_urls>"]});if(has&&!api.webRequest.onBeforeRequest.hasListener(filterListener)){/* listener already registered with broad URL pattern; host grant activates access */}}catch(e){console.warn("KAYA permission status",e)}}
function filterListener(d){return {};}
api.runtime.onMessage.addListener((m,s)=> (async()=>{await ready;
 if(m?.type==="KAYA_EVENT"){if(!cfg.enabled)return {block:false};const v=classify(m.url||"",m.resourceType||"");const enabled=cfg.modules[m.moduleKey||"redirects"]!==false;const block=enabled&&!!v&&cfg.mode!=="OBSERVATION"&&(v.level==="high"||cfg.mode==="STRICT");await emit({...m,module:m.module||"Page Guardian",domain:domain(m.url),reason:v?.reason||m.reason||"Événement observé",action:block?"blocked":"observed",result:block?"action de page prévenue":"détection seulement",tabId:s.tab?.id});return {block};}
 if(m?.type==="GET_STATE")return structuredClone(cfg);
 if(m?.type==="SITE_ACCESS_STATUS")return {granted:await api.permissions.contains({origins:["<all_urls>"]})};
 if(m?.type==="REQUEST_SITE_ACCESS"){const granted=await api.permissions.request({origins:["<all_urls>"]});return {granted};}
 if(m?.type==="REVOKE_SITE_ACCESS")return {removed:await api.permissions.remove({origins:["<all_urls>"]})};
 if(m?.type==="SETTINGS"){if(m.enabled!==undefined)cfg.enabled=!!m.enabled;if(["AUTO","STRICT","OBSERVATION","CUSTOM"].includes(m.mode))cfg.mode=m.mode;if(m.modules)cfg.modules={...cfg.modules,...m.modules};for(const k of ["allow","block","customRules"])if(Array.isArray(m[k]))cfg[k]=m[k];await persist();return {ok:true};}
 if(m?.type==="CLEAR_LOGS"){cfg.logs=[];await persist();return {ok:true};}
 if(m?.type==="INSPECT_PAGE"){try{return await api.tabs.sendMessage(s.tab.id,{type:"PAGE_REPORT"})}catch{return {error:"Inspection inaccessible dans cet onglet"}}}
 if(m?.type==="UNREGISTER_SW"){if(!m.confirmed)return {error:"Confirmation requise"};try{return await api.tabs.sendMessage(m.tabId,{type:"UNREGISTER_SW",scope:m.scope})}catch{return {error:"Page inaccessible"}}}
 if(m?.type==="CLEAR_SITE_CACHE"){if(!m.confirmed)return {error:"Confirmation requise"};const t=await api.tabs.get(m.tabId);if(!/^https?:/.test(t.url||""))return {error:"Origine inaccessible"};await api.browsingData.removeCache({origins:[new URL(t.url).origin]});return {ok:true};}
})());
api.runtime.onInstalled.addListener(()=>{void ready.then(persist)});
