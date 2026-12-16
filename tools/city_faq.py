"""Adds "Questions people ask" to the <role>-jobs-in-<city> pages (added 16 Dec 2026), for Google and AI search.

Each page gets two or three short questions with answers, shown on the page and in its FAQPage structured data:
- where to find the jobs (this page, live and updated daily);
- what you need before you apply, only on pages that already show a "Before you apply" note (the same text and its
  official source, nothing new);
- whether applying costs anything (no).
Everything comes from what the page already says. Running it twice changes nothing.
The pages are listed in tools/city_job_pages_built.json; tools/build_city_job_pages.py runs this script at its end.
Run from the repo root: python3 tools/city_faq.py
"""
import html
import json
import re

MARK = "<!-- city-faq -->"


def text(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def qa_for(p, name, city):
    plain = name.lower() if name.isupper() is False else name
    m = re.search(r'<p><b class="pj-count">…</b> live (.*?) openings in and around (.*?) right now', p)
    plain = text(m.group(1)) if m else name.lower()
    where = text(m.group(2)) if m else city
    out = [(f"Where can I find {plain} jobs in {city}?",
            f"This page lists live {plain} openings in and around {where}, collected from hundreds of job sites and updated every day. Each job card opens the original advert, where you apply directly to the employer or job site.")]
    n = re.search(r'<div class="gd-note"><b>Before you apply\.</b>\s*(.*?)\s*<a href="([^"]+)"[^>]*>(.*?)</a></div>', p, re.S)
    if n:
        need = text(n.group(1))
        out.append((f"What do I need before I apply for {plain} jobs in {city}?", f"{need} Source: {text(n.group(3))}."))
    out.append((f"Do I have to pay to apply for {plain} jobs in {city}?",
                "No. Searching and applying here is free and needs no sign-up. Never pay for a job offer, an interview or a registration fee: real employers do not charge applicants."))
    return out


def main():
    pages = json.load(open("tools/city_job_pages_built.json", encoding="utf-8"))
    done = 0
    for slug, (title, desc, cc, name, city) in pages.items():
        fname = slug + ".html"
        p = open(fname, encoding="utf-8").read()
        if MARK in p:
            continue
        qa = qa_for(p, name, city)
        block = MARK + "\n        <h2>Questions people ask</h2>\n" + "".join(
            f"        <h3>{html.escape(q)}</h3><p>{html.escape(a)}</p>\n" for q, a in qa)
        # Under the "How to apply ... safely" paragraph, before the links to other cities.
        m = re.search(r'(<article class="topic-faq pj-text">\s*<h2>How to apply.*?</h2>\s*<p>.*?</p>)', p, re.S)
        if not m:
            print("skipped (no article):", fname)
            continue
        p = p[:m.end()] + "\n        " + block + p[m.end():]
        # Structured data: add (or replace) the FAQPage in the page's @graph.
        def add_faq(mm):
            ld = json.loads(mm.group(1))
            graph = ld.get("@graph", [ld])
            graph = [g for g in graph if g.get("@type") != "FAQPage"]
            graph.append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qa]})
            ld = {"@context": "https://schema.org", "@graph": graph}
            return '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>"
        p = re.sub(r'<script type="application/ld\+json">(.*?)</script>', add_faq, p, count=1, flags=re.S)
        open(fname, "w", encoding="utf-8", newline="\n").write(p)
        done += 1
    print(done, "pages got questions")


if __name__ == "__main__":
    main()
