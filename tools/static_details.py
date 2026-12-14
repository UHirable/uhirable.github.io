#!/usr/bin/env python3
"""Puts the job and the event into the page's own HTML, so a search engine reads them without running scripts.

Job posts (job-*.html) all had the same headline "Job details" and an empty body until jobs.js filled them in;
event pages (event-*.html) all had the events hub headline "Where the world meets to hire". Both are filled here
from the page's own JobPosting / Event data. The scripts still run and write the same content over it.
An event that ended more than 7 days ago is marked noindex and leaves the sitemap.
Run after the page builders (the workflows run it after seo_meta.py). Safe to run again.
"""
import datetime, glob, html, json, re

TODAY = datetime.date.today()
LD = re.compile(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', re.S)


def find_ld(s, kind):
    for m in LD.findall(s):
        try:
            j = json.loads(m)
        except ValueError:
            continue
        for x in (j.get("@graph", [j]) if isinstance(j, dict) else j):
            if isinstance(x, dict) and x.get("@type") == kind:
                return x
    return None


def text_html(d):
    d = re.sub(r"<script.*?</script>|<style.*?</style>", "", d or "", flags=re.S | re.I)
    if re.search(r"<(p|ul|ol|li|br|h\d)\b", d, re.I):
        return d
    return "".join("<p>%s</p>" % html.escape(p.strip()) for p in re.split(r"\n\s*\n|\n", d) if p.strip())


def place(j):
    loc = j.get("jobLocation")
    loc = loc[0] if isinstance(loc, list) and loc else loc
    if isinstance(loc, dict):
        a = loc.get("address", {})
        if isinstance(a, dict):
            c = a.get("addressCountry")
            c = c.get("name") if isinstance(c, dict) else c
            parts = [a.get("addressLocality"), a.get("addressRegion"), c]
            return ", ".join(dict.fromkeys(p for p in parts if p))
    if j.get("jobLocationType") == "TELECOMMUTE":
        r = j.get("applicantLocationRequirements")
        r = r[0] if isinstance(r, list) and r else r
        return "Remote" + (" · " + r["name"] if isinstance(r, dict) and r.get("name") else "")
    return ""


def jobs():
    n = 0
    for f in sorted(glob.glob("job-*.html")):
        s = open(f, encoding="utf-8").read()
        j = find_ld(s, "JobPosting")
        if not j or not j.get("title"):
            continue
        o = s
        org = j.get("hiringOrganization", {})
        org = org.get("name", "") if isinstance(org, dict) else ""
        meta = " · ".join(x for x in (org, place(j)) if x)
        s = re.sub(r'(<h1 id="job-title">).*?(</h1>)', lambda m: m.group(1) + html.escape(j["title"]) + m.group(2), s, count=1, flags=re.S)
        s = re.sub(r'(<p id="job-meta">).*?(</p>)', lambda m: m.group(1) + html.escape(meta) + m.group(2), s, count=1, flags=re.S)
        s = re.sub(r'(<div class="panel job-detail" id="job-content">).*?(</div>\s*<aside)', lambda m: m.group(1) + text_html(j.get("description", "")) + m.group(2), s, count=1, flags=re.S)
        if s != o:
            open(f, "w", encoding="utf-8", newline="\n").write(s)
            n += 1
    return n


def events():
    n, gone = 0, []
    for f in sorted(glob.glob("event-*.html")):
        s = open(f, encoding="utf-8").read()
        e = find_ld(s, "Event")
        if not e or not e.get("name"):
            continue
        o = s
        start, end = e.get("startDate", ""), e.get("endDate", "") or e.get("startDate", "")
        fmt = lambda d: datetime.date.fromisoformat(d[:10]).strftime("%-d %B %Y")
        when = fmt(start) if start[:10] == end[:10] else fmt(start) + " to " + fmt(end)
        loc = e.get("location", {})
        where = loc.get("name", "") if isinstance(loc, dict) and loc.get("@type") == "Place" else "Online"
        org = e.get("organizer", {})
        link = org.get("url", "") if isinstance(org, dict) else ""
        lead = "%s · %s. %s" % (when, where, e.get("description", ""))
        s = re.sub(r"<h1>.*?</h1>", lambda m: "<h1>" + html.escape(e["name"]) + "</h1>", s, count=1, flags=re.S)
        s = re.sub(r'(<p class="lead">).*?(</p>)', lambda m: m.group(1) + html.escape(lead) + m.group(2), s, count=1, flags=re.S)
        card = ('<article class="ev-card"><h2>%s</h2><p><b>%s</b> · %s</p><p>%s</p>%s</article>'
                % (html.escape(e["name"]), html.escape(when), html.escape(where), html.escape(e.get("description", "")),
                   '<p><a href="%s" target="_blank" rel="noopener nofollow">Official event page</a></p>' % html.escape(link, quote=True) if link else ""))
        s = re.sub(r'(<div class="ev-grid" id="grid">).*?(</div>\s*</section>)', lambda m: m.group(1) + card + m.group(2), s, count=1, flags=re.S)
        over = end[:10] and (TODAY - datetime.date.fromisoformat(end[:10])).days > 7
        if over and 'name="robots"' not in s:
            s = s.replace('<meta name="viewport"', '<meta name="robots" content="noindex, follow">\n  <meta name="viewport"', 1)
        if over:
            gone.append(f[:-5])
        if s != o:
            open(f, "w", encoding="utf-8", newline="\n").write(s)
            n += 1
    if gone:
        for sm in ("sitemap.xml", "sitemap-pages.xml"):
            try:
                x = open(sm, encoding="utf-8").read()
            except OSError:
                continue
            y = x
            for g in gone:
                y = re.sub(r"\s*<url><loc>https://uhirable\.com/%s(?:\.html)?</loc>.*?</url>" % re.escape(g), "", y, flags=re.S)
            if y != x:
                open(sm, "w", encoding="utf-8", newline="\n").write(y)
    return n, len(gone)


if __name__ == "__main__":
    j = jobs()
    e, g = events()
    print("static details: %d job pages, %d event pages, %d past events out of Google" % (j, e, g))
