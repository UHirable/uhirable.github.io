#!/usr/bin/env python3
"""One-off pass for the Experts launch (Dec 2026):
- adds the two Experts links to the "For Job Seekers" footer column on every page
- bumps script.js?v=87 -> v=88 (script.js now loads search-index.js?v=42)
- adds experts.html to sitemap.xml and sitemap-pages.xml
Safe to run twice: every change is skipped when it is already there."""
import re, glob, os

ROOT = os.path.join(os.path.dirname(__file__), "..")
LINKS = '<a href="experts.html">Immigration Experts</a><a href="experts.html#locals">Ask Someone Living There</a>'

footer_done = bump_done = skipped = 0
for p in glob.glob(os.path.join(ROOT, "*.html")):
    with open(p, encoding="utf-8") as f:
        s = f.read()
    orig = s
    if 'href="experts.html">Immigration Experts' not in s:
        s2 = s.replace('<a href="events.html">Events</a></nav>', '<a href="events.html">Events</a>' + LINKS + "</nav>", 1)
        if s2 == s:  # pages whose seeker column ends differently
            m = re.search(r'(<nav aria-label="For job seekers">.*?)</nav>', s, flags=re.S)
            if m:
                s2 = s[:m.end(1)] + LINKS + s[m.end(1):]
        if s2 != s:
            footer_done += 1
            s = s2
    if "script.js?v=87" in s:
        s = s.replace("script.js?v=87", "script.js?v=88")
        bump_done += 1
    if s != orig:
        with open(p, "w", encoding="utf-8") as f:
            f.write(s)
    else:
        skipped += 1

print(f"footer links added: {footer_done}, script.js bumped: {bump_done}, untouched: {skipped}")

# script.js: load the new search index
sj = os.path.join(ROOT, "script.js")
with open(sj, encoding="utf-8") as f:
    s = f.read()
if "search-index.js?v=41" in s:
    s = s.replace("search-index.js?v=41", "search-index.js?v=42")
    with open(sj, "w", encoding="utf-8") as f:
        f.write(s)
    print("script.js: search-index v42")

# search index entry
si = os.path.join(ROOT, "search-index.js")
with open(si, encoding="utf-8") as f:
    s = f.read()
ENTRY = '{"t": "Talk to an Expert: Immigration Consultants & Locals", "d": "Licensed consultants (license checked on the official register) and 1:1 calls with people living there", "u": "experts.html", "k": "Page"},'
if '"u": "experts.html"' not in s:
    s = s.replace("window.SEARCH_INDEX=[", "window.SEARCH_INDEX=[" + ENTRY, 1)
    with open(si, "w", encoding="utf-8") as f:
        f.write(s)
    print("search-index: experts entry added")

# sitemaps
for sm in ("sitemap.xml", "sitemap-pages.xml"):
    p = os.path.join(ROOT, sm)
    if not os.path.exists(p):
        continue
    with open(p, encoding="utf-8") as f:
        s = f.read()
    if "experts.html" in s:
        continue
    url = "<url><loc>https://uhirable.com/experts.html</loc><lastmod>2026-12-03</lastmod></url>"
    s = s.replace("</urlset>", url + "\n</urlset>", 1)
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)
    print(f"{sm}: experts.html added")
