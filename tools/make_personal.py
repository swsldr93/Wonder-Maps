"""Build the experimental personal copy of Wonder Maps into dist/personal.

Same extension as the store version, plus the embedded-map hook on the sites listed below.
Load it with chrome://extensions > Developer mode > Load unpacked. Not for the store.
"""
import json, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "dist", "personal")
SITES = ["https://www.domain.com.au/*"]

if os.path.exists(OUT):
    shutil.rmtree(OUT)
skip = shutil.ignore_patterns(".git", ".gitignore", "dist", "tools", "docs", "*.md")
shutil.copytree(ROOT, OUT, ignore=skip)

m = json.load(open(os.path.join(ROOT, "manifest.json")))
m["name"] = "Wonder Maps (personal)"
m["description"] = m["description"][:100] + " Experimental embedded-map hook."
base_js = m["content_scripts"][0]["js"]
m["content_scripts"] += [
    {"matches": SITES, "js": ["embed-hook.js"], "run_at": "document_start", "world": "MAIN"},
    {"matches": SITES, "js": base_js, "run_at": "document_idle"},
]
for w in m.get("web_accessible_resources", []):
    w["matches"] = list(dict.fromkeys(w.get("matches", []) + SITES))
json.dump(m, open(os.path.join(OUT, "manifest.json"), "w"), indent=2, ensure_ascii=False)
sp = os.path.join(OUT, "shared.js"); src = open(sp).read()
assert "var WM_PERSONAL = false;" in src
open(sp, "w").write(src.replace("var WM_PERSONAL = false;", "var WM_PERSONAL = true;"))
print("built", OUT)
