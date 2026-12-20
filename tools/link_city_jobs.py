"""Links each sponsor list to the live job pages for the same job, by city (added 20 Dec 2026).

The Canada LMIA pages for caregivers, truck drivers and hairstylists (with their province pages) and the Australian
horticulture labour agreement page get one line, above the live jobs box: "Live <job> jobs by city: ...".
The cities are the <role>-jobs-in-<city> pages built by tools/build_city_job_pages.py (tools/city_job_pages_built.json).
Running it twice changes nothing (the line is replaced). Run from the repo root: python3 tools/link_city_jobs.py
"""
import glob
import html
import json
import re

MARK_RE = re.compile(r'\s*<p class="gd-note" data-cityjobs>.*?</p>', re.S)
GROUPS = [  # (sponsor page files, country, role, words for the line)
    ("canada-lmia-employers-caregivers*.html", "ca", "Caregiver", "caregiver"),
    ("canada-lmia-employers-truck-drivers*.html", "ca", "Truck Driver", "truck driver"),
    ("canada-lmia-employers-hairstylists*.html", "ca", "Hairstylist", "hairstylist"),
    ("australia-labour-agreements-horticulture.html", "au", "Farm and Harvest", "farm and harvest"),
]

built = json.load(open("tools/city_job_pages_built.json", encoding="utf-8"))
done = 0
for pattern, cc, name, words in GROUPS:
    pages = sorted(((v[4], u) for u, v in built.items() if v[2] == cc and v[3] == name), key=lambda x: x[0])
    if not pages:
        continue
    links = " · ".join(f'<a href="/{u}">{html.escape(city)}</a>' for city, u in pages)
    line = f'\n          <p class="gd-note" data-cityjobs><b>Live {words} jobs by city:</b> {links}</p>'
    for f in glob.glob(pattern):
        if f.endswith(".html") and "excel" in f:
            continue
        p = open(f, encoding="utf-8").read()
        p = MARK_RE.sub("", p)
        m = re.search(r'\n        </div>\n        <section id="cv-jobs"', p)
        if not m:
            print("skipped:", f)
            continue
        p = p[:m.start()] + line + p[m.start():]
        open(f, "w", encoding="utf-8", newline="\n").write(p)
        done += 1
print(done, "sponsor pages linked")
