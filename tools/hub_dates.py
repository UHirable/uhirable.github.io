"""Shows when the three sponsor search pages were last updated, and from which official data (added 16 Dec 2026).

Google and AI search engines prefer pages that say clearly how fresh they are. For each search page this script:
- sets "dateModified" in the page's structured data to the date the data files were last built;
- writes one short line under the page heading: "Updated <date> · <official source and its date>".
It reads the dates from data/uk/meta.json, data/ca/meta.json and data/us/meta.json, so the monthly data run
(.github/workflows/sponsor-data.yml) keeps them right. Running it twice changes nothing.
"""
import json
import re
from datetime import date

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def nice(iso):
    d = date.fromisoformat(iso)
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def month(iso):
    d = date.fromisoformat(iso)
    return f"{MONTHS[d.month - 1][:3]} {d.year}"


def quarter_span(qs):
    # "2025Q3" .. "2026Q2" -> "July 2025 to June 2026"
    first, last = qs[0], qs[-1]
    y1, q1 = int(first[:4]), int(first[-1])
    y2, q2 = int(last[:4]), int(last[-1])
    return f"{MONTHS[(q1 - 1) * 3]} {y1} to {MONTHS[q2 * 3 - 1]} {y2}"


def pages():
    uk = json.load(open("data/uk/meta.json"))
    ca = json.load(open("data/ca/meta.json"))
    us = json.load(open("data/us/meta.json"))
    return [
        ("uk-visa-sponsors.html", max(uk["built"], uk["updated"]), f"Home Office register of licensed sponsors dated {nice(uk['updated'])}"),
        ("canada-lmia-employers.html", ca["built"], f"Government of Canada positive LMIA data, {quarter_span(ca['quarters'])}"),
        ("us-h1b-sponsors.html", us["built"], f"US Department of Labor H-1B data, {month(us['from'])} to {month(us['to'])}"),
    ]


def main():
    for fname, built, source in pages():
        s = open(fname, encoding="utf-8").read()
        before = s
        s = re.sub(r'"dateModified": "\d{4}-\d{2}-\d{2}"', f'"dateModified": "{built}"', s, count=1)
        line = f'<p class="uh-upd" style="margin:8px 0 0;font-size:.9rem;font-weight:700;opacity:.9">Updated {nice(built)} · {source}</p>'
        if 'class="uh-upd"' in s:
            s = re.sub(r'<p class="uh-upd"[^>]*>.*?</p>', line, s, count=1)
        else:
            s = re.sub(r"(<h1>[^<]*</h1>\s*<p>[^<]*</p>)", r"\1\n        " + line, s, count=1)
        if s != before:
            open(fname, "w", encoding="utf-8").write(s)
            print("updated", fname, built)
        else:
            print("no change", fname)


if __name__ == "__main__":
    main()
