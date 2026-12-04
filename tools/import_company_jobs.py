#!/usr/bin/env python3
"""Open jobs from companies' own public careers pages, as U Hirable pages with JobPosting data.

Runs every day in GitHub Actions (.github/workflows/company-jobs.yml). It reads the public job-board feeds that
Greenhouse, Lever and Ashby give every employer for showing their jobs on other sites, keeps at most MAX_JOBS jobs in
the countries U Hirable covers, and writes:

  careers-<company>-<title>-<id>.html   one page per job; the Apply button goes to the company's own page
  company-jobs.html                     the list of all of them, with a search box
  sitemap-company-jobs.xml              their sitemap
  data/company-jobs.json                what is live now (so a job keeps its page while it stays open)

A job that the company closed loses its page on the next run. Nothing here says a company sponsors visas, and
U Hirable never appears as the employer. The page shell (header, footer, styles) is taken from an existing job page,
so design changes on the site carry over without touching this file.
"""
import datetime
import html
import json
import os
import re
import sys
import urllib.request
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://uhirable.com/"
SHELL = "job-traba-product-engineer.html"
STATE = "data/company-jobs.json"
MAX_JOBS = 300
PER_COMPANY = 8
PER_COMPANY_US = 4
MIN_TEXT = 400
TODAY = datetime.date.today().isoformat()

# (name, feed, token, website)
COMPANIES = [
    ("Stripe", "greenhouse", "stripe", "https://stripe.com"),
    ("Airbnb", "greenhouse", "airbnb", "https://www.airbnb.com"),
    ("GitLab", "greenhouse", "gitlab", "https://about.gitlab.com"),
    ("Cloudflare", "greenhouse", "cloudflare", "https://www.cloudflare.com"),
    ("Datadog", "greenhouse", "datadog", "https://www.datadoghq.com"),
    ("Figma", "greenhouse", "figma", "https://www.figma.com"),
    ("Discord", "greenhouse", "discord", "https://discord.com"),
    ("Databricks", "greenhouse", "databricks", "https://www.databricks.com"),
    ("Coinbase", "greenhouse", "coinbase", "https://www.coinbase.com"),
    ("Robinhood", "greenhouse", "robinhood", "https://robinhood.com"),
    ("Instacart", "greenhouse", "instacart", "https://www.instacart.com"),
    ("Reddit", "greenhouse", "reddit", "https://www.redditinc.com"),
    ("Pinterest", "greenhouse", "pinterest", "https://www.pinterest.com"),
    ("Dropbox", "greenhouse", "dropbox", "https://www.dropbox.com"),
    ("Twilio", "greenhouse", "twilio", "https://www.twilio.com"),
    ("Asana", "greenhouse", "asana", "https://asana.com"),
    ("Elastic", "greenhouse", "elastic", "https://www.elastic.co"),
    ("MongoDB", "greenhouse", "mongodb", "https://www.mongodb.com"),
    ("Okta", "greenhouse", "okta", "https://www.okta.com"),
    ("Duolingo", "greenhouse", "duolingo", "https://www.duolingo.com"),
    ("Monzo", "greenhouse", "monzo", "https://monzo.com"),
    ("GoCardless", "greenhouse", "gocardless", "https://gocardless.com"),
    ("Intercom", "greenhouse", "intercom", "https://www.intercom.com"),
    ("N26", "greenhouse", "n26", "https://n26.com"),
    ("SumUp", "greenhouse", "sumup", "https://www.sumup.com"),
    ("Celonis", "greenhouse", "celonis", "https://www.celonis.com"),
    ("HelloFresh", "greenhouse", "hellofresh", "https://www.hellofresh.com"),
    ("GetYourGuide", "greenhouse", "getyourguide", "https://www.getyourguide.com"),
    ("Contentful", "greenhouse", "contentful", "https://www.contentful.com"),
    ("Adyen", "greenhouse", "adyen", "https://www.adyen.com"),
    ("Deliveroo", "greenhouse", "deliveroo", "https://deliveroo.co.uk"),
    ("Wayve", "greenhouse", "wayve", "https://wayve.ai"),
    ("Brex", "greenhouse", "brex", "https://www.brex.com"),
    ("Affirm", "greenhouse", "affirm", "https://www.affirm.com"),
    ("Gusto", "greenhouse", "gusto", "https://gusto.com"),
    ("Airtable", "greenhouse", "airtable", "https://www.airtable.com"),
    ("Webflow", "greenhouse", "webflow", "https://webflow.com"),
    ("Grammarly", "greenhouse", "grammarly", "https://www.grammarly.com"),
    ("Lyft", "greenhouse", "lyft", "https://www.lyft.com"),
    ("Samsara", "greenhouse", "samsara", "https://www.samsara.com"),
    ("Toast", "greenhouse", "toast", "https://pos.toasttab.com"),
    ("Squarespace", "greenhouse", "squarespace", "https://www.squarespace.com"),
    ("Flexport", "greenhouse", "flexport", "https://www.flexport.com"),
    ("Anthropic", "greenhouse", "anthropic", "https://www.anthropic.com"),
    ("Scale AI", "greenhouse", "scaleai", "https://scale.com"),
    ("Vercel", "greenhouse", "vercel", "https://vercel.com"),
    ("Canonical", "greenhouse", "canonical", "https://canonical.com"),
    ("Checkout.com", "greenhouse", "checkoutcom", "https://www.checkout.com"),
    ("Trade Republic", "greenhouse", "traderepublicbank", "https://traderepublic.com"),
    ("Personio", "greenhouse", "personio", "https://www.personio.com"),
    ("Palantir", "lever", "palantir", "https://www.palantir.com"),
    ("Spotify", "lever", "spotify", "https://www.spotify.com"),
    ("Mistral AI", "lever", "mistral", "https://mistral.ai"),
    ("Plaid", "lever", "plaid", "https://plaid.com"),
    ("Zoox", "lever", "zoox", "https://zoox.com"),
    ("OpenAI", "ashby", "openai", "https://openai.com"),
    ("Notion", "ashby", "notion", "https://www.notion.com"),
    ("Ramp", "ashby", "ramp", "https://ramp.com"),
    ("Linear", "ashby", "linear", "https://linear.app"),
    ("Deel", "ashby", "deel", "https://www.deel.com"),
    ("PostHog", "ashby", "posthog", "https://posthog.com"),
    ("Supabase", "ashby", "supabase", "https://supabase.com"),
    ("Cohere", "ashby", "cohere", "https://cohere.com"),
    ("Replit", "ashby", "replit", "https://replit.com"),
    ("Perplexity", "ashby", "perplexity", "https://www.perplexity.ai"),
    ("ElevenLabs", "ashby", "elevenlabs", "https://elevenlabs.io"),
    ("Synthesia", "ashby", "synthesia", "https://www.synthesia.io"),
    ("Harvey", "ashby", "harvey", "https://www.harvey.ai"),
    ("n8n", "ashby", "n8n", "https://n8n.io"),
    ("Lovable", "ashby", "lovable", "https://lovable.dev"),
]

# Countries U Hirable covers: ISO code -> (name, code of the jobs box on the site)
COUNTRIES = {
    "US": ("United States", "us"), "GB": ("United Kingdom", "uk"), "CA": ("Canada", "ca"),
    "AU": ("Australia", "au"), "DE": ("Germany", "de"), "NL": ("Netherlands", "nl"),
    "IE": ("Ireland", "ie"), "AE": ("United Arab Emirates", "ae"), "NZ": ("New Zealand", "nz"),
}
US_STATES = set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split())
PLACES = [  # checked in this order; the first hit decides
    ("GB", r"united kingdom|\buk\b|\bu\.k\.|england|scotland|wales|northern ireland|london|manchester|edinburgh|bristol|cambridge|glasgow|belfast|leeds|birmingham, (uk|england)"),
    ("IE", r"\bireland\b|dublin|\bcork\b|galway"),
    ("NZ", r"new zealand|auckland|wellington|christchurch"),
    ("AU", r"australia|sydney|melbourne|brisbane|\bperth\b|adelaide|canberra"),
    ("CA", r"\bcanada\b|toronto|vancouver|montr[eé]al|ottawa|calgary|edmonton|waterloo, on|ontario|british columbia|qu[eé]bec|alberta"),
    ("DE", r"germany|deutschland|berlin|munich|m[uü]nchen|hamburg|frankfurt|cologne|k[oö]ln|stuttgart|d[uü]sseldorf"),
    ("NL", r"netherlands|amsterdam|rotterdam|utrecht|the hague|eindhoven"),
    ("AE", r"united arab emirates|\buae\b|dubai|abu dhabi"),
    ("US", r"united states|\busa\b|\bu\.s\.a?\b|\bus\b|new york|san francisco|seattle|austin|boston|chicago|los angeles|denver|atlanta|washington,? d\.?c|bay area|silicon valley|mountain view|palo alto|san jose|san diego|miami|dallas|houston|philadelphia|portland, or|nyc|\bsf\b"),
]
NAME_TO_ISO = {v[0].lower(): k for k, v in COUNTRIES.items()}
NAME_TO_ISO.update({"uk": "GB", "usa": "US", "us": "US", "united states of america": "US", "uae": "AE", "the netherlands": "NL"})


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "UHirable-jobs/1.0 (+https://uhirable.com/company-jobs.html)", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def e(s):
    return html.escape(str(s or ""), quote=True)


def slug(s, n=60):
    s = re.sub(r"[^a-z0-9]+", "-", str(s or "").lower()).strip("-")
    return s[:n].strip("-")


# ---------- description: keep the structure, drop everything else ----------
KEEP = {"p": "p", "ul": "ul", "ol": "ol", "li": "li", "strong": "strong", "b": "strong", "em": "em", "i": "em",
        "h1": "h3", "h2": "h3", "h3": "h3", "h4": "h3", "h5": "h3", "h6": "h3"}
BREAK = {"div", "section", "article", "table", "tr", "blockquote"}  # only split the text; loose text becomes a paragraph
DROP = {"script", "style", "iframe", "form", "svg", "noscript", "video", "button", "select", "textarea"}


class Clean(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in DROP:
            self.skip += 1
        elif self.skip:
            return
        elif tag == "br":
            self.out.append("<br>")
        elif tag in KEEP:
            self.out.append("<%s>" % KEEP[tag])
        elif tag in BREAK:
            self.out.append("\x01")

    def handle_endtag(self, tag):
        if tag in DROP:
            self.skip = max(0, self.skip - 1)
        elif not self.skip and tag in KEEP:
            self.out.append("</%s>" % KEEP[tag])
        elif not self.skip and tag in BREAK:
            self.out.append("\x01")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(html.escape(data, quote=False))


def clean(raw):
    p = Clean()
    try:
        p.feed(str(raw or ""))
        p.close()
    except Exception:
        return ""
    s = re.sub(r"[ \t\r\n\xa0]+", " ", "".join(p.out).replace("\x01", "\x01 "))
    parts = []
    for seg in s.split("\x01"):
        seg = seg.strip()
        if seg and not re.search(r"</?(?:p|ul|ol|li|h3)>", seg):
            seg = "<p>%s</p>" % seg
        parts.append(seg)
    s = "".join(parts)
    for _ in range(6):  # a paragraph never wraps another block, and empty blocks go
        s = re.sub(r"<p>\s*(<(?:p|ul|ol|h3)>)", r"\1", s)
        s = re.sub(r"(</(?:p|ul|ol|h3)>)\s*</p>", r"\1", s)
        s = re.sub(r"<(p|h3|li|strong|em|ul|ol)>\s*(?:<br>\s*)*</\1>", "", s)
        s = re.sub(r"(?:<br>\s*){3,}", "<br><br>", s)
    s = re.sub(r"<p>\s*(?:<br>\s*)+", "<p>", s)
    s = re.sub(r"(?:\s*<br>)+\s*</p>", "</p>", s)
    # balance what a cut-off feed left open
    for t in ("p", "ul", "ol", "li", "h3", "strong", "em"):
        d = len(re.findall("<%s>" % t, s)) - len(re.findall("</%s>" % t, s))
        if d > 0:
            s += ("</%s>" % t) * d
        elif d < 0:
            s = ("<%s>" % t) * (-d) + s
    return s.strip()


def text_of(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()


# ---------- place ----------
def place(loc, iso_hint=""):
    """(iso, city, remote) for the first place a job names, or None when it is not a country we cover."""
    loc = re.sub(r"\s+", " ", str(loc or "")).strip()
    first = re.split(r"\s*(?:;|\||/| or | & |\band\b|•)\s*", loc)[0].strip() if loc else ""
    low = first.lower()
    remote = bool(re.search(r"\bremote\b|work from home|distributed", loc.lower()))
    iso = ""
    hint = str(iso_hint or "").strip()
    if hint:
        iso = hint.upper() if len(hint) == 2 else NAME_TO_ISO.get(hint.lower(), "")
        if iso == "UK":
            iso = "GB"
        if iso not in COUNTRIES:
            return None  # the feed names a country, and it is not one of ours
    if not iso:
        best = None
        for code, rx in PLACES:
            m = re.search(rx, low)
            if m and (best is None or m.start() < best[0]):
                best = (m.start(), code)
        m = re.search(r",\s*([A-Z]{2})\b", first)
        named = re.search(r"united kingdom|\buk\b|england|scotland|\bcanada\b|australia|germany|netherlands|\bireland\b|emirates|new zealand", low)
        if m and m.group(1) in US_STATES and not named:
            best = (0, "US")  # "Cambridge, MA" is the US, whatever the city is called
        if not best:
            return None
        iso = best[1]
    city = re.sub(r"(?i)\b(remote|hybrid|on-?site|in office)\b[\s:,\-–(]*", "", first).strip(" -–,()")
    city = city.split(",")[0].strip()
    if city.lower() in NAME_TO_ISO or city.lower() in ("", "anywhere", "emea", "americas", "apac", "north america", "europe"):
        city = ""
    return iso, city[:60], remote


def etype(s):
    s = str(s or "").lower().replace("-", "").replace("_", "").replace(" ", "")
    return {"fulltime": "FULL_TIME", "parttime": "PART_TIME", "contract": "CONTRACTOR", "contractor": "CONTRACTOR",
            "intern": "INTERN", "internship": "INTERN", "temporary": "TEMPORARY"}.get(s, "")


def day(v):
    if isinstance(v, (int, float)):
        return datetime.datetime.utcfromtimestamp(v / 1000).date().isoformat()
    m = re.match(r"\d{4}-\d{2}-\d{2}", str(v or ""))
    return m.group(0) if m else ""


# ---------- the three feeds ----------
def greenhouse(token):
    d = get("https://boards-api.greenhouse.io/v1/boards/%s/jobs?content=true" % token)
    for j in d.get("jobs", []):
        yield {"id": str(j.get("id")), "title": j.get("title"), "loc": (j.get("location") or {}).get("name"), "hint": "",
               "desc": html.unescape(j.get("content") or ""), "url": j.get("absolute_url"),
               "date": day(j.get("first_published") or j.get("updated_at")), "type": "", "remote": None}


def lever(token):
    for j in get("https://api.lever.co/v0/postings/%s?mode=json" % token):
        c = j.get("categories") or {}
        body = (j.get("description") or "") + "".join("<h3>%s</h3><ul>%s</ul>" % (html.escape(x.get("text") or ""), x.get("content") or "") for x in (j.get("lists") or [])) + (j.get("additional") or "")
        yield {"id": str(j.get("id")), "title": j.get("text"), "loc": c.get("location"), "hint": j.get("country") or "",
               "desc": body, "url": j.get("hostedUrl"), "date": day(j.get("createdAt")), "type": etype(c.get("commitment")),
               "remote": True if j.get("workplaceType") == "remote" else None}


def ashby(token):
    d = get("https://api.ashbyhq.com/posting-api/job-board/%s" % token)
    for j in d.get("jobs", []):
        if j.get("isListed") is False:
            continue
        a = ((j.get("address") or {}).get("postalAddress") or {})
        yield {"id": str(j.get("id")), "title": j.get("title"), "loc": j.get("location") or a.get("addressLocality"),
               "hint": a.get("addressCountry") or "", "desc": j.get("descriptionHtml") or "", "url": j.get("jobUrl"),
               "date": day(j.get("publishedAt")), "type": etype(j.get("employmentType")), "remote": True if j.get("isRemote") else None}


FEEDS = {"greenhouse": greenhouse, "lever": lever, "ashby": ashby}


def collect():
    jobs, report = [], []
    for name, feed, token, site in COMPANIES:
        try:
            raw = list(FEEDS[feed](token))
        except Exception as x:
            report.append("%-16s %-10s FAILED %s" % (name, feed, str(x)[:70]))
            continue
        ok = []
        for r in raw:
            if not r["title"] or not r["url"] or not str(r["url"]).startswith("https://"):
                continue
            pl = place(r["loc"], r["hint"])
            if not pl:
                continue
            desc = clean(r["desc"])[:14000]
            desc = clean(desc)  # re-balance after the cut
            if len(text_of(desc)) < MIN_TEXT:
                continue
            iso, city, remote = pl
            ok.append({"key": "%s:%s:%s" % (feed, token, r["id"]), "company": name, "site": site, "title": re.sub(r"\s+", " ", r["title"]).strip()[:120],
                       "iso": iso, "city": city, "remote": bool(r["remote"] or remote), "desc": desc, "url": r["url"],
                       "date": r["date"] or TODAY, "type": r["type"], "id": r["id"]})
        report.append("%-16s %-10s %4d open, %4d in our countries" % (name, feed, len(raw), len(ok)))
        jobs += ok
    return jobs, report


def choose(jobs, state):
    """Jobs that already have a page stay while they are open; the rest is filled company by company, newest first."""
    by = {}
    for j in jobs:
        by.setdefault(j["company"], []).append(j)
    picked, count, us = [], {}, {}

    def take(j):
        c = j["company"]
        if count.get(c, 0) >= PER_COMPANY or (j["iso"] == "US" and us.get(c, 0) >= PER_COMPANY_US):
            return False
        count[c] = count.get(c, 0) + 1
        if j["iso"] == "US":
            us[c] = us.get(c, 0) + 1
        picked.append(j)
        return True

    for j in jobs:
        if j["key"] in state and len(picked) < MAX_JOBS:
            take(j)
    have = {j["key"] for j in picked}
    for c in by:
        by[c] = [j for j in by[c] if j["key"] not in have]
        by[c].sort(key=lambda j: j["date"], reverse=True)
        by[c].sort(key=lambda j: j["iso"] == "US")  # other countries first: the US fills quickly on its own
    more = True
    while more and len(picked) < MAX_JOBS:
        more = False
        for c in sorted(by):
            if len(picked) >= MAX_JOBS:
                break
            while by[c]:
                j = by[c].pop(0)
                if take(j):
                    more = True
                    break
    return picked


# ---------- pages ----------
def shell():
    s = open(os.path.join(ROOT, SHELL), encoding="utf-8").read()
    head_links = "\n".join(re.findall(r'^\s*<link rel="(?:icon|apple-touch-icon|preload|stylesheet)"[^>]*>', s, re.M))
    top = s[s.index("<body>"):s.index("<main>")]
    foot = s[s.index("</main>") + len("</main>"):]
    foot = foot[:foot.index("<script>window.JOB_ID")]
    ver = lambda f, d: (re.search(re.escape(f) + r"\?v=(\d+)", s) or [0, d])[1]
    return head_links, top, foot, ver("script.js", "92")


def versions():
    v = {}
    src = open(os.path.join(ROOT, "talk-to-someone-living-in-canada.html"), encoding="utf-8").read() if os.path.exists(os.path.join(ROOT, "talk-to-someone-living-in-canada.html")) else ""
    for f, d in (("next-step.js", "10"), ("wjfeed.js", "7"), ("cvjobs.js", "17")):
        m = re.search(re.escape(f) + r"\?v=(\d+)", src)
        v[f] = m.group(1) if m else d
    return v


def where(j):
    name = COUNTRIES[j["iso"]][0]
    if j["remote"]:
        return "Remote, " + name
    return (j["city"] + ", " if j["city"] else "") + name


def posting(j, url):
    ld = {"@context": "https://schema.org/", "@type": "JobPosting", "title": j["title"], "description": j["desc"],
          "datePosted": j["date"], "identifier": {"@type": "PropertyValue", "name": j["company"], "value": j["id"]},
          "hiringOrganization": {"@type": "Organization", "name": j["company"], "sameAs": j["site"]},
          "directApply": False, "url": url}
    if j["type"]:
        ld["employmentType"] = j["type"]
    if j["remote"]:
        ld["jobLocationType"] = "TELECOMMUTE"
        ld["applicantLocationRequirements"] = {"@type": "Country", "name": COUNTRIES[j["iso"]][0]}
    else:
        addr = {"@type": "PostalAddress", "addressCountry": j["iso"]}
        if j["city"]:
            addr["addressLocality"] = j["city"]
        ld["jobLocation"] = {"@type": "Place", "address": addr}
    return ld


def job_page(j, sh, v):
    head_links, top, foot, sv = sh
    url = SITE + j["file"]
    loc = where(j)
    title = "%s at %s – %s" % (j["title"], j["company"], loc)
    text = text_of(j["desc"])
    desc = (text[:150].rsplit(" ", 1)[0] + "…") if len(text) > 150 else text
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE},
        {"@type": "ListItem", "position": 2, "name": "Jobs on company careers pages", "item": SITE + "company-jobs.html"},
        {"@type": "ListItem", "position": 3, "name": "%s at %s" % (j["title"], j["company"]), "item": url}]}
    dump = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")
    chips = '<span class="chip gold">📍 %s</span>' % e(loc) + ('<span class="chip">Remote</span>' if j["remote"] else "") + \
            ('<span class="chip">%s</span>' % e(j["type"].replace("_", " ").capitalize()) if j["type"] else "")
    kw = " ".join(re.sub(r"\([^)]*\)", " ", re.split(r"\s[–—|-]\s|,\s|\s/\s", j["title"])[0]).split()[:3])
    cc = COUNTRIES[j["iso"]][1]
    share = "https://www.linkedin.com/sharing/share-offsite/?url=" + urllib.request.quote(url, safe="")
    wa = "https://wa.me/?text=" + urllib.request.quote("%s at %s: %s" % (j["title"], j["company"], url), safe="")
    return """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="canonical" href="%(url)s">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>%(title)s</title>
  <meta name="description" content="%(desc)s">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="U Hirable">
  <meta property="og:title" content="%(title)s">
  <meta property="og:description" content="%(desc)s">
  <meta property="og:url" content="%(url)s">
  <meta property="og:image" content="https://uhirable.com/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
%(links)s
  <style>.cj-src{background:#fff8e1;border:1.5px solid #ffc93c;border-radius:14px;padding:12px 14px;margin:0 0 18px;color:#0b1170;font-weight:600;line-height:1.5;font-size:.95rem}.job-detail h3{margin:18px 0 8px}</style>
  <script type="application/ld+json" id="ld-schema">%(ld)s</script>
  <script type="application/ld+json" id="ld-crumbs">%(crumbs)s</script>
</head>
%(top)s<main>
    <section class="page-hero job-hero">
      <div class="shapes" aria-hidden="true"><div class="sphere gold s1"></div><div class="sphere s3"></div><div class="ring"></div></div>
      <div class="container">
        <a href="company-jobs.html" class="back-link">← All jobs on company careers pages</a>
        <h1 id="job-title">%(h1)s</h1>
        <p id="job-meta">%(company)s</p>
        <div class="chips" id="job-chips">%(chips)s</div>
      </div>
    </section>

    <section class="page-body">
      <div class="container form-layout" id="job-body">
        <div class="panel job-detail">
          <p class="cj-src">This job is listed on %(company)s's own careers page, and you apply there. U Hirable is not the employer and takes no part in the hiring. Never pay any fee to apply for a job.</p>
          %(body)s
          <div class="detail-apply"><a class="btn btn-primary apply-btn" href="%(apply)s" target="_blank" rel="noopener nofollow">Apply on %(company)s's site →</a></div>
        </div>
        <aside class="side-card apply-card">
          <h3>Interested in this role?</h3>
          <p>You apply on %(company)s's own careers page.</p>
          <a class="btn btn-gold btn-full apply-btn" href="%(apply)s" target="_blank" rel="noopener nofollow">Apply on %(company)s's site →</a>
          <div class="share">
            <span>Share this job</span>
            <div class="share-btns">
              <a class="share-btn li" href="%(share)s" target="_blank" rel="noopener" aria-label="Share on LinkedIn" title="Share on LinkedIn"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45z"/></svg></a>
              <a class="share-btn wa" href="%(wa)s" target="_blank" rel="noopener" aria-label="Share on WhatsApp" title="Share on WhatsApp"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .78.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg></a>
            </div>
          </div>
        </aside>
      </div>
    </section>
    <section class="page-body" style="padding-top:0"><div class="container"><section id="cv-jobs" aria-label="Similar jobs" data-page="job" data-title="Similar jobs" data-sub="" data-cc="%(cc)s" data-q="%(kw)s"></section></div></section>
  </main>
%(foot)s  <script src="next-step.js?v=%(vn)s"></script>
  <script src="wjfeed.js?v=%(vw)s"></script>
  <script src="cvjobs.js?v=%(vc)s"></script>
  <script src="script.js?v=%(sv)s"></script>
  <script data-goatcounter="https://uhirable.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<script src="/track.js?v=3" defer></script>
</body>
</html>
""" % {"url": url, "title": e(title), "desc": e(desc), "links": head_links, "ld": dump(posting(j, url)), "crumbs": dump(crumbs),
       "top": top, "h1": e(j["title"]), "company": e(j["company"]), "chips": chips, "body": j["desc"], "apply": e(j["url"]),
       "share": e(share), "wa": e(wa), "cc": cc, "kw": e(kw), "foot": foot, "vn": v["next-step.js"], "vw": v["wjfeed.js"],
       "vc": v["cvjobs.js"], "sv": sv}


def list_page(jobs, sh):
    head_links, top, foot, sv = sh
    url = SITE + "company-jobs.html"
    n = len(jobs)
    companies = sorted({j["company"] for j in jobs})
    desc = "Open jobs taken from the careers pages of %d companies, in the US, UK, Canada, Australia, Germany, the Netherlands, Ireland, the UAE and New Zealand. You apply on the company's own site." % len(companies)
    rows = []
    for iso in COUNTRIES:
        part = sorted([j for j in jobs if j["iso"] == iso], key=lambda j: (j["company"].lower(), j["title"].lower()))
        if not part:
            continue
        rows.append('<h2 class="cj-h" id="%s">%s <small>%d</small></h2><ul class="cj-l">' % (COUNTRIES[iso][1], e(COUNTRIES[iso][0]), len(part)))
        for j in part:
            rows.append('<li data-t="%s"><a href="%s"><b>%s</b><span>%s · %s</span></a></li>' % (
                e(("%s %s %s" % (j["title"], j["company"], where(j))).lower()), j["file"], e(j["title"]), e(j["company"]), e(where(j))))
        rows.append("</ul>")
    nav = " ".join('<a href="#%s">%s</a>' % (COUNTRIES[i][1], e(COUNTRIES[i][0])) for i in COUNTRIES if any(j["iso"] == i for j in jobs))
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Jobs on company careers pages", "url": url, "description": desc,
          "dateModified": TODAY, "isPartOf": {"@type": "WebSite", "name": "U Hirable", "url": SITE}}
    return """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Jobs on Company Careers Pages: %(n)d Open Roles | U Hirable</title>
  <meta name="description" content="%(desc)s">
  <link rel="canonical" href="%(url)s">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="U Hirable">
  <meta property="og:title" content="Jobs on company careers pages">
  <meta property="og:description" content="%(desc)s">
  <meta property="og:url" content="%(url)s">
  <meta property="og:image" content="https://uhirable.com/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
%(links)s
  <style>.cj-wrap{max-width:980px;margin:0 auto}.cj-src{background:#fff8e1;border:1.5px solid #ffc93c;border-radius:14px;padding:12px 14px;margin:0 0 16px;color:#0b1170;font-weight:600;line-height:1.5}
.cj-q{width:100%%;box-sizing:border-box;padding:13px 16px;border:1.5px solid #cfd5f5;border-radius:14px;font:inherit;margin:0 0 12px}
.cj-nav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}.cj-nav a{background:#eef0ff;color:#0b1170;font-weight:700;padding:7px 12px;border-radius:999px;text-decoration:none;font-size:.9rem}
.cj-h{margin:26px 0 10px;color:#0d1240}.cj-h small{font-size:.8rem;background:#ffc93c;color:#0d1240;border-radius:999px;padding:2px 9px;vertical-align:middle}
.cj-l{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px}
.cj-l a{display:block;background:#fff;border:1.5px solid #e3e6fb;border-radius:14px;padding:12px 14px;text-decoration:none;color:#0d1240;height:100%%;box-sizing:border-box}
.cj-l a:hover{border-color:#0a16e6}.cj-l b{display:block;line-height:1.35}.cj-l span{display:block;color:#4a5080;font-size:.88rem;margin-top:4px}.cj-none{color:#4a5080}</style>
  <script type="application/ld+json">%(ld)s</script>
</head>
%(top)s<main>
    <section class="page-hero">
      <div class="shapes" aria-hidden="true"><div class="sphere gold s1"></div><div class="sphere s3"></div><div class="ring"></div></div>
      <div class="container">
        <span class="eyebrow"><span class="dot"></span> For Job Seekers</span>
        <h1>Jobs on company careers pages</h1>
        <p class="lead">%(n)d open roles at %(nc)d companies. You apply on the company's own site.</p>
      </div>
    </section>
    <section class="page-body">
      <div class="container"><div class="cj-wrap">
        <p class="cj-src">These jobs come from each company's public careers page and are refreshed every day (last refresh: %(today)s). U Hirable is not the employer and takes no part in the hiring. Never pay any fee to apply for a job.</p>
        <input class="cj-q" id="cj-q" type="search" placeholder="Search job title, company or city" aria-label="Search jobs" autocomplete="off">
        <div class="cj-nav">%(nav)s</div>
        <p class="cj-none" id="cj-none" hidden>No job matches that search.</p>
        %(rows)s
      </div></div>
    </section>
  </main>
%(foot)s  <script>(function(){var q=document.getElementById("cj-q"),li=[].slice.call(document.querySelectorAll(".cj-l li")),none=document.getElementById("cj-none");q.addEventListener("input",function(){var t=q.value.trim().toLowerCase(),n=0;li.forEach(function(x){var ok=!t||x.getAttribute("data-t").indexOf(t)>-1;x.hidden=!ok;if(ok)n++});[].forEach.call(document.querySelectorAll(".cj-l"),function(u){var any=u.querySelector("li:not([hidden])");u.hidden=!any;u.previousElementSibling.hidden=!any});none.hidden=n>0})})();</script>
  <script src="script.js?v=%(sv)s"></script>
  <script data-goatcounter="https://uhirable.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<script src="/track.js?v=3" defer></script>
</body>
</html>
""" % {"n": n, "nc": len(companies), "desc": e(desc), "url": url, "links": head_links, "ld": json.dumps(ld), "top": top,
       "today": TODAY, "nav": nav, "rows": "\n        ".join(rows), "foot": foot, "sv": sv}


def main():
    os.chdir(ROOT)
    state = json.load(open(STATE)) if os.path.exists(STATE) else {}
    jobs, report = collect()
    print("\n".join(report))
    if len(jobs) < 40:
        print("Too few jobs came back (%d): keeping the pages as they are." % len(jobs))
        return 0
    picked = choose(jobs, state)
    used = set()
    for j in picked:
        f = state.get(j["key"], {}).get("file")
        if not f:
            f = "careers-%s-%s-%s.html" % (slug(j["company"], 30), slug(j["title"]), slug(j["id"], 40)[-12:].strip("-"))
        while f in used:
            f = f[:-5] + "-2.html"
        used.add(f)
        j["file"] = f
        j["date"] = state.get(j["key"], {}).get("date") or j["date"]
    sh, v = shell(), versions()
    for j in picked:
        open(j["file"], "w", encoding="utf-8").write(job_page(j, sh, v))
    gone = 0
    for f in os.listdir("."):
        if f.startswith("careers-") and f.endswith(".html") and f not in used:
            os.remove(f)
            gone += 1
    open("company-jobs.html", "w", encoding="utf-8").write(list_page(picked, sh))
    with open("sitemap-company-jobs.xml", "w", encoding="utf-8") as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        fh.write("  <url><loc>%scompany-jobs.html</loc><lastmod>%s</lastmod></url>\n" % (SITE, TODAY))
        for j in picked:
            fh.write("  <url><loc>%s%s</loc><lastmod>%s</lastmod></url>\n" % (SITE, j["file"], j["date"]))
        fh.write("</urlset>\n")
    os.makedirs("data", exist_ok=True)
    new = {j["key"]: {"file": j["file"], "date": j["date"], "title": j["title"], "company": j["company"], "country": j["iso"]} for j in picked}
    json.dump(new, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    added = [k for k in new if k not in state]
    by = {}
    for j in picked:
        by[j["iso"]] = by.get(j["iso"], 0) + 1
    print("\n%d pages live (%d new, %d closed and removed). By country: %s" % (len(picked), len(added), gone, ", ".join("%s %d" % kv for kv in sorted(by.items()))))
    return 0


if __name__ == "__main__":
    sys.exit(main())
