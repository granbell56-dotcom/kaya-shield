/* Node regression: `node tests/regression-allowlist.js [path-to-background-core.js]`.
 * Reproduces the 0.7.8 allow-before-block defect and the dynamic DNR allow override. */
"use strict";
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const assert = require("node:assert/strict");

(async () => {
  const corePath = path.resolve(process.argv[2] || path.join(__dirname, "../background/core.js"));
  const root = path.dirname(path.dirname(corePath));
  const mainWorld = fs.readFileSync(path.join(root, "content/main-world.js"), "utf8");
  const pageGuard = fs.readFileSync(path.join(root, "content/page-guard.js"), "utf8");
  const dnrSection = fs.readFileSync(corePath, "utf8").split("async function syncDnr()")[1].split("function classify")[0];
  assert(mainWorld.includes("const siteAllowed = cfg.allow.some(r => match(location.hostname.toLowerCase(), r));") && mainWorld.includes("if (cfg.block.some(r => match(h, r))) return true;"), "MAIN guard must scope allowlisting to the current site and always honor blocklist");
  assert(pageGuard.includes("const siteAllowed = allow.some(r => m(location.hostname.toLowerCase(), r));") && pageGuard.includes("if (blocked.some(r => m(h, r))) return true;"), "isolated guard must scope allowlisting to the current site and always honor blocklist");
  assert(!/action:\s*\{\s*type:\s*["']allow/.test(dnrSection), "DNR must not create dynamic allow rules");
  const src = fs.readFileSync(corePath, "utf8") +
    "\nglobalThis.__test={getCfg:()=>cfg, classify, ready};\n";
  let dynamic = [];
  const api = {
    runtime: { id: "test", getURL: x => x, onMessage: { addListener() {} }, onInstalled: { addListener() {} }, sendMessage: async () => ({}) },
    storage: { local: { get: async () => ({allow: ["doubleclick.net", "korbo.fr", "anime-sama.tv"], block: ["doubleclick.net", "korbo.fr", "anime-sama.tv"], enabled: true, mode: "AUTO", modules: {network:true, ads:true}}), set: async () => {} } },
    declarativeNetRequest: { updateEnabledRulesets: async () => {}, getDynamicRules: async () => [], updateDynamicRules: async x => { dynamic = x.addRules; } },
    webRequest: { onBeforeRequest: { addListener() {} } },
    tabs: { onUpdated: {addListener(){}}, onRemoved: {addListener(){}}, sendMessage: async()=>({}) },
    action: { setBadgeText: async()=>{}, setBadgeBackgroundColor: async()=>{} }
  };
  const context = {browser:api, fetch:async()=>({json:async()=>[]}), URL, TextEncoder, crypto:require("node:crypto").webcrypto,
    console, setTimeout, clearTimeout, Date, Math, Promise, structuredClone, JSON};
  context.globalThis = context;
  vm.runInNewContext(src, context, {filename: corePath});
  await context.__test.ready;
  const cfg = context.__test.getCfg();
  for (const url of ["https://doubleclick.net/x", "https://korbo.fr/x", "https://anime-sama.tv/x"]) {
    assert.equal(context.__test.classify(url, "xmlhttprequest")?.level, "high", `must block ${url}, even when allowlisted`);
  }
  assert.equal(dynamic.some(r => r.action.type === "allow"), false, "dynamic DNR must not create allow overrides");
  assert(dynamic.some(r => r.action.type === "block" && r.condition.requestDomains.includes("doubleclick.net")), "dynamic block rule remains installed");
  assert.equal(cfg.mode, "AUTO");
  console.log("PASS allowlist/block precedence: doubleclick, korbo, overlapping site domain; no DNR allow override");
})().catch(e => { console.error(e); process.exitCode = 1; });
