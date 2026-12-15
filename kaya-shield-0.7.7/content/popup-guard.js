/* Independent document_start observer; reports are validated and never delete site data. */
(()=>{try{const base=window.open;if(!base)return;window.open=function(url,...args){globalThis.__kayaReport && globalThis.__kayaReport("popup",String(url||""),"medium");return base.call(this,url,...args)}}catch(e){console.warn("KAYA popup guard",e)}})();
