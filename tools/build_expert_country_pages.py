"""Pages for clients looking for a licensed immigration consultant, built from one template (get-immigration-clients.html):
  immigration-experts.html                   -> the directory: every live consultant, with a filter by country
  immigration-consultants-<country>.html     -> licensed consultants for that country and the official register to check them
  talk-to-someone-living-in-<country>.html   -> since 5 Dec 2026 only a small page that sends visitors to the consultants
                                                for that country (people living abroad are no longer listed)
Each page lists the live consultants by itself (xpcountry.js) and is added to the sitemap and the site search.
Run from the repo root: python3 tools/build_expert_country_pages.py"""
# NOTE (16 Dec 2026): the built pages were edited by hand after this script last ran (free listing on 16 Dec; the
# Australia page title, description and the lawyer step for "registered migration agent" searches). Running this
# script again would undo those edits: copy them into it first.
import re, json, html

DATE = "2026-12-04"
T = open("get-immigration-clients.html", encoding="utf-8").read()
XP_CSS = re.search(r"<style>(.*?)</style>", "<style>" + open("tools/xp_cards.css", encoding="utf-8").read() + "</style>", re.S).group(1)
XP_CSS = "\n".join(l for l in XP_CSS.split("\n") if l.startswith((".xp-list", ".xp-card", ".xp-head", ".xp-av", ".xp-name", ".xp-firm", ".xp-role", ".xp-ver", ".xp-chip", ".xp-bio", ".xp-price", ".xp-book", "@media")))

# cc = the code used by the job search on this site; xcc = the code experts pick in the join form
LOCAL = [
 dict(slug="canada", cc="ca", xcc="ca", name="Canada", the="Canada", cities="Toronto, Vancouver, Calgary or Montreal",
      links=[("cost-of-living-canada-newcomers.html", "Cost of living in Canada for newcomers"), ("jobs-for-international-students-canada.html", "Jobs for international students in Canada"), ("pgwp-jobs-canada.html", "PGWP jobs in Canada"), ("canada-lmia-employers.html", "Canada LMIA employers list")]),
 dict(slug="uk", cc="uk", xcc="gb", name="the UK", the="the United Kingdom", cities="London, Manchester, Birmingham or Edinburgh",
      links=[("jobs-for-international-students-uk.html", "Jobs for international students in the UK"), ("graduate-visa-jobs-uk.html", "Graduate visa jobs in the UK"), ("uk-visa-sponsors.html", "UK visa sponsorship companies")]),
 dict(slug="usa", cc="us", xcc="us", name="the USA", the="the United States", cities="New York, Houston, Chicago or the Bay Area",
      links=[("jobs-for-international-students-usa.html", "Jobs for international students in the USA"), ("us-h1b-sponsors.html", "US H-1B sponsors")]),
 dict(slug="australia", cc="au", xcc="au", name="Australia", the="Australia", cities="Sydney, Melbourne, Brisbane or Perth",
      links=[("jobs-for-international-students-australia.html", "Jobs for international students in Australia"), ("working-holiday-visa-jobs-australia.html", "Working holiday visa jobs in Australia"), ("australia-labour-agreement-sponsors.html", "Australia labour agreement sponsors")]),
 dict(slug="germany", cc="de", xcc="de", name="Germany", the="Germany", cities="Berlin, Munich, Frankfurt or Hamburg",
      links=[("jobs-for-international-students-germany.html", "Jobs for international students in Germany"), ("germany-opportunity-card.html", "Germany Opportunity Card"), ("germany-shortage-occupations.html", "Germany shortage occupations")]),
 dict(slug="uae", cc="ae", xcc="ae", name="the UAE", the="the United Arab Emirates", cities="Dubai, Abu Dhabi or Sharjah",
      links=[("uae-jobseeker-visa-jobs.html", "UAE jobseeker visa jobs"), ("uae.html", "Jobs in the UAE")]),
 dict(slug="new-zealand", cc="nz", xcc="nz", name="New Zealand", the="New Zealand", cities="Auckland, Wellington or Christchurch",
      links=[("new-zealand-accredited-employers.html", "New Zealand accredited employers")]),
 dict(slug="netherlands", cc="nl", xcc="nl", name="the Netherlands", the="the Netherlands", cities="Amsterdam, Rotterdam, The Hague or Eindhoven",
      links=[("netherlands-recognised-sponsors.html", "Netherlands recognised sponsors")]),
]
CONS = [
 dict(slug="canada", cc="ca", xcc="ca", name="Canada", h1="Licensed immigration consultants for Canada (RCIC)",
      who="In Canada, paid immigration advice may only come from a licensed consultant (an RCIC, licensed by the College of Immigration and Citizenship Consultants, CICC), a lawyer or a Quebec notary.",
      reg=("CICC public register", "https://register.college-ic.ca/Public-Register-EN/RCIC_Search.aspx"), lic="College ID (for example R123456)"),
 dict(slug="uk", cc="uk", xcc="gb", name="the UK", h1="Regulated immigration advisers for the UK (IAA, formerly OISC)",
      who="In the UK, immigration advisers must be registered with the Immigration Advice Authority (IAA), which was called the OISC until January 2025, unless they are a solicitor, barrister or other regulated legal professional.",
      reg=("GOV.UK: find an immigration adviser", "https://www.gov.uk/find-an-immigration-adviser"), lic="IAA registration number"),
 dict(slug="australia", cc="au", xcc="au", name="Australia", h1="Registered migration agents for Australia (MARA)",
      who="In Australia, paid immigration assistance may only come from a registered migration agent (registered with the Office of the Migration Agents Registration Authority, OMARA) or a legal practitioner.",
      reg=("OMARA register of migration agents", "https://portal.mara.gov.au/search-the-register-of-migration-agents/"), lic="MARN (Migration Agents Registration Number)"),
 dict(slug="new-zealand", cc="nz", xcc="nz", name="New Zealand", h1="Licensed immigration advisers for New Zealand (IAA)",
      who="In New Zealand, immigration advice must come from an adviser licensed by the Immigration Advisers Authority (IAA), unless the person is exempt, such as a New Zealand lawyer.",
      reg=("Immigration Advisers Authority", "https://www.iaa.govt.nz/"), lic="IAA licence number"),
 dict(slug="usa", cc="us", xcc="us", name="the USA", h1="US immigration attorneys and DOJ accredited representatives",
      who="In the United States, only a licensed attorney or a Department of Justice accredited representative working for a recognized organization may give immigration legal advice. An \"immigration consultant\" or \"notario\" may not.",
      reg=("US Department of Justice, EOIR", "https://www.justice.gov/eoir"), lic="state bar number or DOJ accreditation"),
 dict(slug="germany", file="immigration-lawyers-germany", cc="de", xcc="de", name="Germany", h1="Immigration lawyers for Germany (Rechtsanwalt)", n="lawyers", s="lawyer",
      who="In Germany, paid legal advice on immigration is reserved for admitted lawyers (Rechtsanwalt or Rechtsanwältin) under the Legal Services Act (RDG). Every admitted lawyer appears in the official nationwide directory kept by the German Federal Bar (BRAK).",
      reg=("Official German lawyer directory (BRAK)", "https://bravsearch.bea-brak.de/bravsearch/"), lic="full name and bar association (Rechtsanwaltskammer)"),
 dict(slug="ireland", file="immigration-solicitors-ireland", cc="ie", xcc="ie", name="Ireland", h1="Immigration solicitors for Ireland", n="solicitors", s="solicitor",
      who="Ireland has no separate register of immigration consultants. Legal advice on immigration comes from solicitors, who must hold a current practising certificate from the Law Society of Ireland.",
      reg=("Law Society of Ireland: Find a Solicitor", "https://www.lawsociety.ie/find-a-solicitor"), lic="full name and firm, as shown on the Law Society register"),
]
CONS_BY = {c["slug"]: c for c in CONS}
LOCAL_BY = {c["slug"]: c for c in LOCAL}
e = html.escape

def page(slug, title, desc, eyebrow, h1, lead, body, faq, crumb_parent, cc):
    url = f"https://uhirable.com/{slug}.html"
    p = T.replace("https://uhirable.com/get-immigration-clients", url)
    p = re.sub(r"<title>.*?</title>", f"<title>{e(title)}</title>", p, flags=re.S)
    for a in ('<meta name="description" content="', '<meta property="og:title" content="', '<meta property="og:description" content="'):
        v = title if "og:title" in a else desc
        p = re.sub(re.escape(a) + '.*?">', a + e(v) + '">', p)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": title, "description": desc, "url": url},
        {"@type": "Service", "name": h1, "serviceType": eyebrow, "provider": {"@type": "Organization", "name": "U Hirable", "url": "https://uhirable.com/"}, "areaServed": cc.upper() if cc != "uk" else "GB", "url": url, "description": desc},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Home", "item": "https://uhirable.com/"},
            {"@type": "ListItem", "position": 2, "name": crumb_parent[0], "item": "https://uhirable.com/" + crumb_parent[1]}, {"@type": "ListItem", "position": 3, "name": h1, "item": url}]}]}
    p = re.sub(r'<script type="application/ld\+json">.*?</script>', '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>", p, count=1, flags=re.S)
    p = p.replace("</head>", "<style>" + XP_CSS + "\n.xpc-empty{background:#f3f5ff;border:1px solid #dde1ff;border-radius:16px;padding:16px 18px;color:#3a4270;line-height:1.6}.xpc-empty a{font-weight:800;color:#0112ff}.gd a.xp-book,.gd a.xp-book:hover{color:#fff!important;text-decoration:none!important}.xpc-dem{margin:14px 0 0;padding:12px 16px;border-radius:14px;background:#fff8e1;border:1px solid #f0d27a;color:#5a4500;font-weight:600}@media(max-width:760px){.xp-list{grid-template-columns:1fr}}</style>\n</head>", 1)
    main = f'''<main>
    <section class="page-hero">
      <div class="shapes" aria-hidden="true"><div class="sphere gold s1"></div><div class="sphere s3"></div><div class="ring"></div></div>
      <div class="container">
        <span class="eyebrow"><span class="dot"></span> {e(eyebrow)}</span>
        <h1>{e(h1)}</h1>
        <p class="lead">{e(lead)}</p>
      </div>
    </section>
    <section class="page-body">
      <div class="container">
{body}
      </div>
    </section>
  </main>'''
    p = re.sub(r"<main>.*?</main>", lambda m: main, p, count=1, flags=re.S)
    p = p.replace('<script src="script.js', '<script src="wjfeed.js?v=7"></script>\n  <script src="cvjobs.js?v=18"></script>\n  <script src="xpcountry.js?v=8"></script>\n  <script src="script.js', 1)
    open(slug + ".html", "w", encoding="utf-8").write(p)
    return slug + ".html"

made = []
gone = []
# People living abroad are no longer listed: their country pages send visitors to the consultants for that country.
for c in LOCAL:
    slug = "talk-to-someone-living-in-" + c["slug"]
    cons = CONS_BY.get(c["slug"])
    to = ((cons.get("file") or "immigration-consultants-" + c["slug"]) if cons else "immigration-experts") + ".html"
    open(slug + ".html", "w", encoding="utf-8").write(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Licensed immigration consultants | U Hirable</title>
  <meta name="robots" content="noindex">
  <link rel="canonical" href="https://uhirable.com/{to}">
  <script>location.replace("{to}");</script>
  <meta http-equiv="refresh" content="0;url={to}">
</head>
<body><p>This page has moved: <a href="{to}">Licensed immigration consultants</a>.</p></body>
</html>
""")
    gone.append(slug + ".html")

for c in CONS:
    slug = c.get("file") or "immigration-consultants-" + c["slug"]
    N, S = c.get("n", "consultants"), c.get("s", "consultant")
    loc = LOCAL_BY.get(c["slug"])
    faq = [(f"How do I know the {S} is really licensed?", f"Every profile on U Hirable shows the license details, and they are checked on the official register before the profile appears. You can check it yourself too: {c['reg'][0]} ({c['reg'][1]})."),
           ("Am I paying for a job or a visa?", f"No, never. You pay for the {S}'s time and advice only. Only governments issue visas. Anyone who sells a visa or a job offer is running a scam."),
           ("How do I book and pay?", f"Each profile has the {S}'s own booking link and price. You book their calendar and pay them directly. U Hirable takes no commission and holds no money."),
           (f"I am a licensed {S}. How do I get listed?", "Apply on the page for immigration consultants. Your license is checked on the official register, your first month is free, and clients book and pay you directly.")]
    rel = "".join(f'<li><a href="{h}">{e(t)}</a></li>' for h, t in (loc["links"] if loc else []))
    body = f'''        <div class="gd">
          <p class="gd-note"><b>Last checked: December 2026.</b> This page is general information, not legal or immigration advice. Confirm who may advise you on the official site: <a href="{c["reg"][1]}" target="_blank" rel="noopener">{e(c["reg"][0])}</a></p>
          <p class="gd-answer">{e(c["who"])} On U Hirable, every {S}'s license is checked on the official register before the profile appears, and you can book a 1:1 session and pay them directly.</p>
          <h2>{N.capitalize()} for {e(c["name"])} you can book</h2>
          <div id="xpc" data-kind="consultant" data-cc="{c["cc"]}" data-xcc="{c["xcc"]}" data-name="{e(c["name"])}">
            <div class="xp-list" id="xpc-list"></div>
            <p class="xpc-empty" id="xpc-empty">The first {N} for {e(c["name"])} are being verified on the official register now. Licensed yourself? <a href="experts.html#consultant">Get listed</a>, first month free.</p>
          </div>
          <h2>Check any {S} yourself</h2>
          <ol class="gd-steps">
            <li><b>Ask for the details.</b> A real professional gives you their {e(c["lic"])} without hesitation.</li>
            <li><b>Search the official register.</b> <a href="{c["reg"][1]}" target="_blank" rel="noopener">{e(c["reg"][0])}</a>. The name and the status must match.</li>
            <li><b>Never pay for a visa or a job offer.</b> You pay for advice and for preparing your application. Only the government decides and issues the visa.</li>
          </ol>
          <h2>What a session can cover</h2>
          <ul>
            <li>Which visa or permit route fits your situation</li>
            <li>Whether you meet the eligibility rules, and what is missing</li>
            <li>Which documents to prepare, and in what order</li>
            <li>What the process and the government fees look like</li>
          </ul>
          <p class="gd-warn"><b>Only governments issue visas.</b> U Hirable is a directory: sessions and payments are between you and the {S}, and listed {N} agree never to charge anyone for a job or a visa.</p>
        </div>
        <section id="cv-jobs" aria-label="Live jobs" data-cc="{c["cc"]}" data-q="" data-title="Live jobs in {e(c["name"])}" data-sub="Current openings from our job-search partners. Type your job title to narrow the list." data-page="{slug}"></section>
        <div class="gd">
          <h2>More for {e(c["name"])}</h2>
          <ul>{rel}<li><a href="immigration-experts.html">Licensed immigration consultants for all countries</a></li><li><a href="guides.html">All countries and guides</a></li></ul>
          <h2>Questions people ask</h2>
          {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
        </div>'''
    nm = c["name"][4:] if c["name"].startswith("the ") else c["name"]
    f = page(slug, f"{c['h1']}: Book a 1:1 Session | U Hirable",
             f"Book a 1:1 session with a licensed immigration professional for {c['name']}. Every license is checked on the official register. You pay the {S} directly.",
             f"Immigration experts · {nm}", c["h1"],
             f"Every license is checked on the official register before the profile appears. Book a 1:1 session on visa routes, eligibility and paperwork, and pay the {S} directly.",
             body, faq, ("Career Guides", "guides.html"), c["cc"])
    made.append((f, c["h1"], "Book a 1:1 session; every license checked on the official register", c["name"]))

# The directory: every live consultant, with a filter by country.
chips = "".join(f'<span class="xpd-chip">{e(c["name"][4:] if c["name"].startswith("the ") else c["name"])}</span>' for c in CONS)
pages = "".join(f'<li><a href="{c.get("file") or "immigration-consultants-" + c["slug"]}.html">{e(c["h1"])}</a></li>' for c in CONS)
faq = [("What is U Hirable's role between me and the consultant?", "U Hirable only connects you with the consultant. We check every licence on the official register before a profile appears. We are not part of the session or the payment: the time, the price and the advice are between you and the consultant."),
       ("Is every consultant on U Hirable licensed?", "Yes. Every licence is checked on the official register of the country's regulator before the profile appears, and the licence details are shown on the profile so you can check it yourself too."),
       ("How do I book and pay?", "Each consultant has their own booking page (Cal.com or Calendly) with their price. You book a time and pay them there, directly. U Hirable takes no commission and holds no money."),
       ("Is it safe to pay?", "Pay only through the consultant's booking page. Never send money any other way, and never pay anyone for a job offer or a visa: only governments issue visas."),
       ("Something went wrong with a consultant. What do I do?", "Email hello@uhirable.com with the consultant's name and what happened. A consultant who breaks the rules is removed from U Hirable.")]
body = f'''        <div class="gd">
          <p class="xpd-red"><b>Pay only through the consultant's booking page. Never send money outside it.</b> Bookings and payments are between you and the consultant. U Hirable takes no commission, and never sells jobs or visas.</p>
          <div class="xpd-chips" aria-label="Countries covered">{chips}</div>
          <div id="xpc" data-kind="consultant" data-cc="" data-name="">
            <div class="xp-list" id="xpc-list"></div>
            <div id="xpc-empty">
              <p class="xpc-soon">We are working with licensed consultants to list them here very soon. This is how a profile will look:</p>
              <div class="xp-list"><article class="xp-card ex" aria-label="Example profile">
                <span class="xp-extag">Example</span>
                <div class="xp-head"><div class="xp-av" aria-hidden="true">SC</div><div><p class="xp-name">Sample Consultant</p><p class="xp-role">CICC licence R000000</p></div></div>
                <span class="xp-ver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>Licence Checked</span>
                <div class="xp-chips"><span class="xp-chip c">Canada</span><span class="xp-chip">English, French</span></div>
                <p class="xp-stars">★★★★★ <small>5 · 12 reviews</small></p>
                <p class="xp-price">$60 <small>per session · paid to them on their booking page</small></p>
                <span class="xp-book">Book a session</span>
              </article></div>
            </div>
          </div>
          <h2>How it works</h2>
          <ol class="gd-steps">
            <li><b>Pick a licensed consultant.</b> Every profile shows the licence, the languages and the price.</li>
            <li><b>Book on their page.</b> The booking page is theirs: pick a time and pay there.</li>
            <li><b>Meet online.</b> Ask about visa routes, eligibility and your documents.</li>
          </ol>
          <h2>Questions people ask</h2>
          {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
          <h2>Consultants by country</h2>
          <ul>{pages}</ul>
          <p class="gd-note">Are you a licensed immigration consultant? <a href="experts.html">Get listed on U Hirable</a>, first month free.</p>
        </div>'''
f = page("immigration-experts", "Licensed Immigration Consultants: Book a 1:1 Session | U Hirable",
         "Book a 1:1 session with a licensed immigration consultant for Canada, the UK, Australia, New Zealand, the USA, Germany or Ireland. Every licence is checked on the official register. You pay the consultant directly.",
         "Immigration experts", "Licensed Immigration Consultants",
         "Every licence is checked on the official register before the profile appears. Book a 1:1 session and pay the consultant directly.",
         body, faq, ("Career Guides", "guides.html"), "ca")
x = open(f, encoding="utf-8").read()
x = x.replace('"areaServed": "CA", ', "")
x = x.replace("</head>", "<style>.xpd-red{background:#fdecec;border:1px solid #f3b6b6;color:#8f1414;border-radius:14px;padding:13px 16px;line-height:1.6;margin:0 0 18px}.xpd-red b{color:#a11919}.xpd-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.xpd-chip{background:#0112ff;color:#fff;font-weight:700;font-size:.9rem;padding:8px 14px;border-radius:99px}.xpc-soon{background:#fff8e1;border:1px solid #f0d27a;color:#5a4500;font-weight:600;border-radius:14px;padding:12px 16px;line-height:1.6;margin:0 0 6px}.xp-card.ex{border:2px dashed #aab1e8;box-shadow:none;position:relative;margin-top:12px}.xp-card.ex .xp-book{pointer-events:none;opacity:.55}.xp-extag{position:absolute;top:-12px;right:14px;background:#0d1240;color:#ffc93c;font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:4px 10px;border-radius:99px}.xp-stars{color:#f5a400;margin:0 0 8px}.xp-stars small{color:#5b6290}</style>\n</head>", 1)
x = re.sub(r'\s*<section id="cv-jobs"[^>]*></section>', "", x)
open(f, "w", encoding="utf-8").write(x)
made.append((f, "Licensed immigration consultants", "Book a 1:1 session; every licence checked on the official register", "All countries"))

# sitemap + site search
for fn in ("sitemap.xml", "sitemap-pages.xml"):
    x = open(fn, encoding="utf-8").read()
    for g in gone + ["ask-someone-living-there.html"]: x = re.sub(r"\s*<url><loc>https://uhirable\.com/" + re.escape(g[:-5] if g.endswith(".html") else g) + r"(?:\.html)?</loc>.*?</url>", "", x)
    add = "".join(f"\n<url><loc>https://uhirable.com/{f[:-5]}</loc><lastmod>{DATE}</lastmod></url>" for f, *_ in made if f"/{f[:-5]}<" not in x and f"/{f}<" not in x)
    a = "<url><loc>https://uhirable.com/get-immigration-clients</loc>"
    k = x.index("</url>", x.index(a)) + 6
    open(fn, "w", encoding="utf-8").write(x[:k] + add + x[k:])
x = open("search-index.js", encoding="utf-8").read()
for g in gone + ["ask-someone-living-there.html"]: x = re.sub(r'\{[^{}]*"u": "' + re.escape(g) + r'"[^{}]*\},?', "", x)
add = "".join(json.dumps({"t": t[0].upper() + t[1:], "d": d, "u": f, "k": "Page"}, ensure_ascii=False) + "," for f, t, d, _ in made if f'"{f}"' not in x)
open("search-index.js", "w", encoding="utf-8").write(x.replace("window.SEARCH_INDEX=[", "window.SEARCH_INDEX=[" + add, 1))
json.dump([{"file": f, "title": t, "country": n} for f, t, _, n in made], open("/tmp/xp_country_pages.json", "w"))
print("ok", len(made))
