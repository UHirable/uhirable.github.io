"""Writes a short "Key findings" box near the top of the three big data pages (added 16 Dec 2026).

AI search engines quote the first part of a page most, and they quote numbers with a clear source. So each page
gets 3 or 4 facts worked out from the same official data its search uses:
- uk-visa-sponsors.html     from data/uk (Home Office register of licensed sponsors)
- canada-lmia-employers.html from data/ca (Government of Canada positive LMIA list)
- us-h1b-salaries.html      from data/us/pay-tech.json (US Department of Labor H-1B filings)
The box goes right after the page's first answer paragraph. The monthly data run
(.github/workflows/sponsor-data.yml) runs this after rebuilding the pages, so the numbers stay right.
Running it twice changes nothing.
"""
import collections
import glob
import json
import re
from datetime import date

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
PROV = {"AB": "Alberta", "BC": "British Columbia", "MB": "Manitoba", "NB": "New Brunswick", "NL": "Newfoundland and Labrador",
        "NS": "Nova Scotia", "NT": "Northwest Territories", "NU": "Nunavut", "ON": "Ontario", "PE": "Prince Edward Island",
        "QC": "Quebec", "SK": "Saskatchewan", "YT": "Yukon"}
STATE = {"CA": "California", "TX": "Texas", "WA": "Washington", "NY": "New York", "NJ": "New Jersey", "IL": "Illinois",
         "NC": "North Carolina", "GA": "Georgia", "MA": "Massachusetts", "VA": "Virginia", "PA": "Pennsylvania", "FL": "Florida"}


def num(n):
    return f"{n:,}"


def pct(a, b):
    return round(100 * a / b)


def nice(iso):
    d = date.fromisoformat(iso)
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def month(iso):
    d = date.fromisoformat(iso)
    return f"{MONTHS[d.month - 1]} {d.year}"


def uk():
    meta = json.load(open("data/uk/meta.json"))
    rows = []
    for f in glob.glob("data/uk/c-*.txt"):
        for line in open(f, encoding="utf-8"):
            p = line.rstrip("\n").split("\t")
            if len(p) >= 4:
                rows.append(p)
    n = len(rows)
    sw = sum(1 for p in rows if "0" in p[3].split(","))  # route 0 in meta.json is Skilled Worker
    b = sum(1 for p in rows if p[2] == "B")
    towns = collections.Counter(p[1].strip().title() for p in rows).most_common(3)
    return [
        f"{num(meta.get('orgs', n))} organisations hold a licence to sponsor UK work visas on the Home Office register dated {nice(meta['updated'])}.",
        f"{num(sw)} of them ({pct(sw, n)}%) are licensed for the Skilled Worker route, which includes the Health and Care Worker visa.",
        f"{towns[0][0]} has the most sponsors with {num(towns[0][1])} ({pct(towns[0][1], n)}%), followed by {towns[1][0]} ({num(towns[1][1])}) and {towns[2][0]} ({num(towns[2][1])}).",
        f"{num(b)} sponsors have a B rating, which means they cannot sponsor new workers until they are back to an A rating.",
    ]


def ca():
    meta = json.load(open("data/ca/meta.json"))
    rows = [l.rstrip("\n").split("\t") for l in open("data/ca/all.txt", encoding="utf-8") if l.strip()]
    pos = collections.Counter()
    occ = collections.Counter()
    for p in rows:
        pos[p[2]] += int(p[3])
        for o in p[4].split("; "):
            if o:
                occ[o] += 1
    total = sum(pos.values())
    (p1, n1), (p2, n2) = pos.most_common(2)
    q = meta["quarters"]
    y1, q1, y2, q2 = int(q[0][:4]), int(q[0][-1]), int(q[-1][:4]), int(q[-1][-1])
    span = f"{MONTHS[(q1 - 1) * 3]} {y1} to {MONTHS[q2 * 3 - 1]} {y2}"
    top = occ.most_common(3)
    return [
        f"{num(len(rows))} employers in Canada got a positive LMIA from {span}, for {num(total)} positions in total.",
        f"{PROV.get(p1, p1)} ({num(n1)} positions) and {PROV.get(p2, p2)} ({num(n2)}) together account for {pct(n1 + n2, total)}% of all approved positions.",
        f"The jobs employers asked for most were {top[0][0].lower()} ({num(top[0][1])} employers), {top[1][0].lower()} ({num(top[1][1])}) and {top[2][0].lower()} ({num(top[2][1])}).",
    ]


def us():
    d = json.load(open("data/us/pay-tech.json"))
    jobs = d["jobs"]
    total = sum(v["all"][0] for v in jobs.values())
    big = max(jobs.items(), key=lambda kv: kv[1]["all"][0])
    rich = max((kv for kv in jobs.items() if kv[1]["all"][0] >= 1000), key=lambda kv: kv[1]["all"][1])
    st = {s[0]: s for s in big[1].get("st", [])}
    emp = max(d["employers"], key=lambda e: e["n"])
    out = [
        f"{num(total)} H-1B filings for tech jobs were certified from {month(d['from'])} to {month(d['to'])}.",
        f"{big[0]} made up {num(big[1]['all'][0])} of them ({pct(big[1]['all'][0], total)}%), with a median base salary of ${num(big[1]['all'][1])}.",
        f"{rich[0]} had the highest median base salary, ${num(rich[1]['all'][1])}.",
    ]
    if "CA" in st and "TX" in st:
        out.append(f"For {big[0].lower()}, the median was ${num(st['CA'][2])} in California and ${num(st['TX'][2])} in Texas.")
    out.append(f"{emp['name']} filed the most, {num(emp['n'])} certified applications, at a median of ${num(emp['all'][1])}.")
    return out


def block(items):
    lis = "".join(f"<li>{i}</li>" for i in items)
    return ('<div class="uh-kf" style="margin:14px 0 18px;padding:16px 20px;border:2px solid #dfe3ff;border-radius:16px;background:#fff">'
            '<h2 style="margin:0 0 8px;font-size:1.15rem">Key findings</h2>'
            f'<ul style="margin:0;padding-left:20px;line-height:1.6">{lis}</ul></div>')


def main():
    for fname, items in (("uk-visa-sponsors.html", uk()), ("canada-lmia-employers.html", ca()), ("us-h1b-salaries.html", us())):
        s = open(fname, encoding="utf-8").read()
        before = s
        s = re.sub(r'\s*<div class="uh-kf".*?</ul></div>', "", s, count=1, flags=re.S)
        s = re.sub(r'(<p class="gd-answer">.*?</p>)', lambda m: m.group(1) + "\n          " + block(items), s, count=1, flags=re.S)
        if s != before:
            open(fname, "w", encoding="utf-8").write(s)
            print("updated", fname)
        else:
            print("no change", fname)


if __name__ == "__main__":
    main()
