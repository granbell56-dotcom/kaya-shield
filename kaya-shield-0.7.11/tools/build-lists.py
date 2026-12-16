#!/usr/bin/env python3
"""Régénère rules/ads.json (domaines publicitaires) et content/cosmetic.css (masquage visuel)
à partir de listes publiques. Usage : python3 tools/build-lists.py
Sources : AdAway (CC BY 3.0), EasyList (GPLv3 / CC BY-SA 3.0). Voir THIRD_PARTY.md."""
import json, re, subprocess, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = {
  "adaway": "https://raw.githubusercontent.com/StevenBlack/hosts/master/data/adaway.org/hosts",
  "adservers": "https://raw.githubusercontent.com/easylist/easylist/master/easylist/easylist_adservers.txt",
  "thirdparty": "https://raw.githubusercontent.com/easylist/easylist/master/easylist/easylist_thirdparty.txt",
  "hide": "https://raw.githubusercontent.com/easylist/easylist/master/easylist/easylist_general_hide.txt",
}
# Jamais bloqués : services dont le site légitime dépend (ils figurent aussi dans la liste d'autorisation par défaut).
SAFE = {"youtube.com", "googlevideo.com", "ytimg.com", "gstatic.com", "googleapis.com", "recaptcha.net", "cloudflare.com",
        "google.com", "github.com", "githubusercontent.com", "localhost", "local", "broadcasthost"}
BASE = ["doubleclick.net", "googlesyndication.com", "googleadservices.com", "adnxs.com", "taboola.com", "outbrain.com",
        "popcash.net", "popads.net", "propellerads.com", "onclicka.com", "trafficjunky.net", "exoclick.com", "adsterra.com", "korbo.fr"]
# Source unique : le tableau ADDED_BLOCK de background/core.js (liste de l'utilisateur, non filtrée par SAFE).
_core = (ROOT / "background/core.js").read_text(encoding="utf-8")
_m = re.search(r"const ADDED_BLOCK = \[(.*?)\n\];", _core, re.S)
USER = re.findall(r'"([^"]+)"', re.sub(r"//[^\n]*", "", _m.group(1))) if _m else []

def get(k):
    return subprocess.run(["curl", "-sSf", "-m", "90", SRC[k]], capture_output=True, text=True, check=True).stdout

DOM = re.compile(r"^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$")
def ok(d): return bool(DOM.match(d)) and not any(d == s or d.endswith("." + s) for s in SAFE)

domains = set(BASE) | set(USER)
for line in get("adaway").splitlines():
    p = line.split("#")[0].split()
    if len(p) >= 2 and p[0] in ("127.0.0.1", "0.0.0.0") and ok(p[1].lower()): domains.add(p[1].lower())
for k in ("adservers", "thirdparty"):
    for line in get(k).splitlines():
        m = re.match(r"^\|\|([a-z0-9.-]+)\^(\$third-party)?$", line.strip())
        if m and ok(m.group(1)): domains.add(m.group(1))
# On retire les sous-domaines déjà couverts par un domaine parent de la liste.
ds = sorted(domains, key=lambda d: d.count("."))
kept = set()
for d in ds:
    parts = d.split(".")
    if not any(".".join(parts[i:]) in kept for i in range(1, len(parts) - 1)): kept.add(d)
domains = sorted(kept)

types = ["script", "sub_frame", "image", "xmlhttprequest", "ping", "media", "other", "stylesheet"]
rules, rid = [], 1
for i in range(0, len(domains), 1500):  # plusieurs règles : tableaux plus petits
    rules.append({"id": rid, "priority": 1, "action": {"type": "block"}, "condition": {"requestDomains": domains[i:i + 1500], "resourceTypes": types}}); rid += 1
rules.append({"id": rid, "priority": 1, "action": {"type": "block"}, "condition": {"regexFilter": "/(pagead|gampad|adserver|popunder)/", "resourceTypes": ["script", "sub_frame", "xmlhttprequest", "ping"]}})
(ROOT / "rules/ads.json").write_text(json.dumps(rules, separators=(",", ":")), encoding="utf-8")

# --- Masquage visuel : uniquement des sélecteurs simples (id/classe/attribut), tous convertis en formes toujours valides.
sels = set()
for line in get("hide").splitlines():
    if not line.startswith("##") or line.startswith("###!") : continue
    s = line[2:].strip()
    if not s or ":" in s or " " in s or "," in s or ">" in s or "+" in s or "~=" in s and False: continue
    m = re.fullmatch(r"([a-z0-9]*)#([\w-]+)", s)
    if m: sels.add(f'{m.group(1)}[id="{m.group(2)}"]'); continue
    m = re.fullmatch(r"([a-z0-9]*)\.([\w-]+)", s)
    if m: sels.add(f'{m.group(1)}[class~="{m.group(2)}"]'); continue
    if re.fullmatch(r'[a-z0-9]*\[[\w-]+([~|^$*]?="[^"\\]*")?\]', s): sels.add(s)
extra = ['ins.adsbygoogle', '[id^="google_ads"]', '[id^="div-gpt-ad"]', '[class*="adsbox"]', '[id*="pop-under"]', '[class*="popunder"]',
         'iframe[src*="doubleclick"]', 'iframe[src*="googlesyndication"]', 'iframe[src*="adsterra"]', 'iframe[src*="exoclick"]',
         'iframe[src*="popads"]', 'iframe[src*="propellerads"]', 'iframe[src*="adnxs"]', 'iframe[src*="taboola"]', 'iframe[src*="outbrain"]',
         'a[href*="doubleclick.net"]', 'a[href*="adsterra"]', 'a[href*="exoclick"]']
allsel = sorted(sels | set(extra))
css = ["/* KAYA Shield : masquage des emplacements publicitaires. Fichier généré par tools/build-lists.py (EasyList, voir THIRD_PARTY.md). */"]
for i in range(0, len(allsel), 150):  # petits blocs : un sélecteur invalide n'en casse que 150
    css.append(",\n".join(allsel[i:i + 150]) + "{display:none!important;visibility:hidden!important}")
(ROOT / "content/cosmetic.css").write_text("\n".join(css) + "\n", encoding="utf-8")
print(f"{len(domains)} domaines, {len(allsel)} sélecteurs, {len(rules)} règles")
