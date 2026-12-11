"""Adds visajobs.js (visa sponsorship jobs box, "not job adverts" note, "Your next step" links) to every visa sponsor page.
Safe to run again after the sponsor pages are rebuilt: pages that already have it are only moved to the current version.
Run from the repo root: python3 tools/add_visajobs.py"""
import glob, re

VERSION = "10"
TAG = f'<script src="visajobs.js?v={VERSION}" defer></script>'
PREFIXES = ("uk-visa-sponsors", "care-homes-with-visa-sponsorship", "canada-lmia-employers", "us-h1b-sponsors",
            "australia-labour-agreement", "new-zealand-accredited-employers", "ireland-work-permit-companies",
            "netherlands-recognised-sponsors", "uae-visa-sponsorship")

added = updated = 0
for f in sorted(glob.glob("*.html")):
    if not f.startswith(PREFIXES):
        continue
    s = open(f, encoding="utf-8").read()
    if "visajobs.js" in s:
        n = re.sub(r'<script src="visajobs\.js\?v=\d+"( defer)?></script>', TAG, s)
        if n != s:
            open(f, "w", encoding="utf-8").write(n); updated += 1
        continue
    m = re.search(r'<script src="/track\.js', s)
    if not m or "wjfeed.js" not in s:
        print("skipped", f); continue
    s = s[:m.start()] + TAG + "\n  " + s[m.start():]
    open(f, "w", encoding="utf-8").write(s); added += 1
print(f"added to {added} pages, updated {updated}")
