/* Content observer. Page content cannot reliably prevent arbitrary top-level location changes. */
(()=>{
 "use strict";
 const sig=/doubleclick\.net|googlesyndication\.com|googleadservices\.com|adnxs\.com|taboola\.com|outbrain\.com|popcash\.net|popads\.net|exoclick\.com|adsterra\.com|\/(pagead|gampad|adserver|popunder|tracking|analytics|pixel|beacon)(\/|\.|$)/i;
 const send=(category,url,detail="",key="scripts",type="")=>browser.runtime.sendMessage({type:"KAYA_EVENT",module:"Page Guardian",moduleKey:key,category,url:String(url||location.href),detail,resourceType:type}).catch(()=>({block:false}));
 const signature=url=>sig.test(String(url||""));
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {width:Math.round(r.width),height:Math.round(r.height),visible:!!(r.width&&r.height&&s.display!=="none"&&s.visibility!=="hidden")}};
 function scan(root){for(const el of root.querySelectorAll?.('script[src],iframe[src],img[src],a[href],meta[http-equiv="refresh" i]')||[]){const u=el.src||el.href||el.content;if(u&&signature(u))void send("resource",u,"Signature connue","scripts",el.tagName==="IFRAME"?"sub_frame":"script");if(el.tagName==="IFRAME")void send("iframe",u||"about:blank",JSON.stringify(visible(el)),"iframes","sub_frame");}}
 document.addEventListener("click",ev=>{const a=ev.composedPath().find(x=>x?.tagName==="A"&&x.href);if(a&&signature(a.href)){ev.preventDefault();ev.stopImmediatePropagation();void send("redirect",a.href,"Lien vers signature connue","redirects");}},true);
 document.addEventListener("submit",ev=>{const f=ev.target;if(f?.action&&signature(f.action)){ev.preventDefault();ev.stopImmediatePropagation();void send("redirect",f.action,"Formulaire vers signature connue","redirects");}},true);
 document.addEventListener("click",ev=>{const a=ev.composedPath().find(x=>x?.tagName==="A"&&x.href);if(a?.target==="_blank"&&signature(a.href)){ev.preventDefault();ev.stopImmediatePropagation();void send("popup",a.href,"Lien publicitaire target blank","popups");}},true);
 const observer=new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1){scan(n);if(n.matches?.("iframe[src]"))void send("iframe",n.src,JSON.stringify(visible(n)),"iframes","sub_frame");}})));
 observer.observe(document,{childList:true,subtree:true});scan(document);
 browser.runtime.onMessage.addListener(async m=>{if(m?.type!=="PAGE_REPORT"&&m?.type!=="ORIGIN_REPORT"&&m?.type!=="UNREGISTER_SW")return;
  if(m.type==="UNREGISTER_SW"){try{if(!m.scope||new URL(m.scope).origin!==location.origin)return {error:"Portée invalide"};const regs=await navigator.serviceWorker.getRegistrations();const r=regs.find(x=>x.scope===m.scope);return r?{ok:await r.unregister()}:{error:"Introuvable"}}catch(e){return {error:String(e)}}}
  const frames=[...document.querySelectorAll("iframe")].map(f=>({url:f.src||"about:blank",...visible(f)}));const scripts=[...document.scripts].map(x=>({url:x.src||"inline"}));let workers=[],resources=[];try{if(navigator.serviceWorker)workers=(await navigator.serviceWorker.getRegistrations()).map(r=>({scope:r.scope,active:r.active?.scriptURL||"",state:r.active?.state||"unknown"}));if(window.caches)for(const name of await caches.keys()){const c=await caches.open(name);for(const q of await c.keys())resources.push({name,url:q.url})}}catch{}return {url:location.href,frames,scripts,workers,cacheResources:resources,limits:"Origine courante uniquement; iframes externes inaccessibles."};
 });
 addEventListener("pagehide",()=>observer.disconnect(),{once:true});
})();
