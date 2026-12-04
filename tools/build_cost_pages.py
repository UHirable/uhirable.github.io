"""Cost-of-living pages for newcomers, built from official figures only:
  cost-of-living-<city>-newcomers.html     -> rent (CMHC), transit pass (the city's transit agency), minimum wage (the province)
  cost-of-living-canada-newcomers.html     -> the same figures for all cities side by side
Every figure carries its source and date. Our own arithmetic (monthly pay, rent share) is labelled as a calculation.
Each page has the live jobs box for the country, so the "talk to someone who lives there" box appears under it.
To refresh: change the numbers in CITIES and CHECKED, then run from the repo root: python3 tools/build_cost_pages.py"""
import re, json, html

CHECKED = "December 2026"
DATE = "2026-12-04"
T = open("get-immigration-clients.html", encoding="utf-8").read()
e = html.escape

CMHC = ("CMHC Rental Market Report", "https://www.cmhc-schl.gc.ca/professionals/housing-markets-data-and-research/market-reports/rental-market-reports-major-centres")
RENT_DATE = "October 2025 survey, the latest published"

CITIES = [
 dict(slug="toronto", name="Toronto", area="the Greater Toronto Area", prov="Ontario",
      rent=2034, condo=2904, vac="3.0%",
      wage=17.95, wage_date="1 October 2026", wage_src=("Government of Ontario", "https://news.ontario.ca/en/release/1007239/ontario-raising-minimum-wage-to-protect-workers-and-support-a-competitive-economy"),
      transit_label="TTC monthly fare cap (adult)", transit=round(47 * 3.30, 2),
      transit_note="The TTC ended its adult monthly pass on 31 August 2026. Since 1 September 2026 an adult pays $3.30 a ride by PRESTO, debit or credit card, and rides are free after 47 paid rides in a calendar month. 47 x $3.30 = $155.10 is our calculation of the most you pay in a month.",
      transit_src=("TTC fares and passes", "https://www.ttc.ca/Fares-and-passes")),
 dict(slug="vancouver", name="Vancouver", area="Vancouver", prov="British Columbia",
      rent=2363, condo=2900, vac="3.7%",
      wage=18.25, wage_date="1 June 2026", wage_src=("Government of British Columbia", "https://www2.gov.bc.ca/gov/content/employment-business/employment-standards-advice/employment-standards/wages/minimum-wage"),
      transit_label="TransLink monthly pass (adult, 1 zone)", transit=117.20,
      transit_note="TransLink prices since 1 July 2026: $117.20 for 1 zone, $156.70 for 2 zones and $211.65 for 3 zones. Buses are a 1-zone fare all day; zones apply to SkyTrain and SeaBus.",
      transit_src=("TransLink pricing and fare zones", "https://www.translink.ca/transit-fares/pricing-and-fare-zones")),
 dict(slug="calgary", name="Calgary", area="Calgary", prov="Alberta",
      rent=1914, condo=2030, vac="5.0%",
      wage=15.00, wage_date="", wage_src=("Government of Alberta", "https://www.alberta.ca/minimum-wage"),
      transit_label="Calgary Transit monthly pass (adult)", transit=126.00,
      transit_note="Calgary Transit's 2026 fares: $126.00 for the adult monthly pass and $4.00 for a single adult ride.",
      transit_src=("Calgary Transit: fares for 2026", "https://transit-prd.calgary.ca/news/calgary-transit-fares-changing-for-2026.html")),
 dict(slug="montreal", name="Montreal", area="Montréal", prov="Quebec",
      rent=1346, condo=1826, vac="2.9%",
      wage=16.60, wage_date="1 May 2026", wage_src=("CNESST (Quebec)", "https://www.cnesst.gouv.qc.ca/en/working-conditions/wage-and-pay/wages"),
      transit_label="STM monthly pass (All Modes A)", transit=110.00,
      transit_note="The All Modes A monthly pass covers bus and metro on the island of Montreal (zone A). It has cost $110.00 since 1 July 2026.",
      transit_src=("STM fares", "https://www.stm.info/en/info/fares")),
]
for c in CITIES:
    c["pay"] = round(c["wage"] * 40 * 52 / 12)          # gross pay for a month of full-time work at minimum wage
    c["share"] = round(100 * c["rent"] / c["pay"])      # the average 2-bedroom rent as a share of that pay
    c["half"] = round(c["rent"] / 2)                    # half of the average 2-bedroom rent
m = lambda n: "${:,.0f}".format(n) if float(n).is_integer() else "${:,.2f}".format(n)
link = lambda s: f'<a href="{s[1]}" target="_blank" rel="noopener">{e(s[0])}</a>'

CSS = """.col-t{overflow-x:auto;margin:10px 0 6px}.col-t table{min-width:520px}.col-t th,.col-t td{padding:11px 12px;border-bottom:1px solid #e3e6fb;text-align:left;vertical-align:top}.col-t th{background:#f3f5ff;color:#0d1240}.col-t td b{white-space:nowrap}.col-t small{color:#4a5080;display:block;margin-top:3px;line-height:1.45}
.col-cta{background:#0112ff;color:#fff;border-radius:18px;padding:18px 20px;margin:22px 0}.col-cta h2{color:#fff;margin:0 0 8px}.col-cta p{margin:0 0 12px;color:#e9ecff}.col-cta a.btn{display:inline-block}
.col-src li{margin:4px 0}"""


def page(slug, title, desc, eyebrow, h1, lead, body, faq, crumb):
    url = f"https://uhirable.com/{slug}.html"
    p = T.replace("https://uhirable.com/get-immigration-clients.html", url)
    p = re.sub(r"<title>.*?</title>", f"<title>{e(title)}</title>", p, flags=re.S)
    for a in ('<meta name="description" content="', '<meta property="og:title" content="', '<meta property="og:description" content="'):
        p = re.sub(re.escape(a) + '.*?">', a + e(title if "og:title" in a else desc) + '">', p)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": title, "description": desc, "url": url, "dateModified": DATE, "publisher": {"@type": "Organization", "name": "U Hirable", "url": "https://uhirable.com/"}},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": "https://uhirable.com/" + h} for i, (n, h) in enumerate([("Home", "")] + crumb + [(h1, slug + ".html")])]}]}
    p = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda _: '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>", p, count=1, flags=re.S)
    p = p.replace("</head>", "<style>" + CSS + "</style>\n</head>", 1)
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
    p = re.sub(r"<main>.*?</main>", lambda _: main, p, count=1, flags=re.S)
    p = p.replace('<script src="script.js', '<script src="wjfeed.js?v=7"></script>\n  <script src="cvjobs.js?v=17"></script>\n  <script src="script.js', 1)
    open(slug + ".html", "w", encoding="utf-8").write(p)
    return slug + ".html"


CTA = '''          <div class="col-cta">
            <h2>What these figures cannot tell you</h2>
            <p>Which areas newcomers really live in, what a landlord asks from someone with no Canadian credit history, how long the job hunt takes in your field. Ask someone who lives there.</p>
            <a class="btn btn-gold" href="talk-to-someone-living-in-canada.html">Talk to someone living in Canada</a>
          </div>'''
HUB = "cost-of-living-canada-newcomers"
made = []

for c in CITIES:
    slug = f"cost-of-living-{c['slug']}-newcomers"
    others = [o for o in CITIES if o is not c]
    wage_when = f", since {c['wage_date']}" if c["wage_date"] else ""
    faq = [
        (f"What is the average rent in {c['name']}?", f"CMHC's {RENT_DATE.split(',')[0]} puts the average rent for a 2-bedroom purpose-built apartment in {c['area']} at {m(c['rent'])} a month, and {m(c['condo'])} for a rented 2-bedroom condominium. The average covers every tenant, including people who have rented the same home for years, so a newly listed apartment usually costs more."),
        (f"What is the minimum wage in {c['name']}?", f"{c['name']} follows the {c['prov']} general minimum wage: {m(c['wage'])} an hour{wage_when}. Full-time work at that rate (40 hours a week) comes to about {m(c['pay'])} a month before tax, by our calculation."),
        (f"How much is public transit in {c['name']}?", c["transit_note"]),
        (f"Can I live in {c['name']} on minimum wage?", f"The average 2-bedroom rent equals about {c['share']}% of a full-time minimum wage pay before tax, by our calculation, so most people on that wage share a home. Half of the average 2-bedroom rent is about {m(c['half'])} a month."),
    ]
    rows = [
        ("Average rent, 2-bedroom apartment", m(c["rent"]) + " a month", f"Purpose-built rental apartments in {e(c['area'])}. {link(CMHC)}, {RENT_DATE}."),
        ("Average rent, 2-bedroom rented condominium", m(c["condo"]) + " a month", f"{link(CMHC)}, {RENT_DATE}."),
        ("Vacancy rate, purpose-built rentals", c["vac"], f"The share of rental apartments standing empty. {link(CMHC)}, {RENT_DATE}."),
        (c["transit_label"], m(c["transit"]) + " a month", f"{e(c['transit_note'])} {link(c['transit_src'])}."),
        (f"General minimum wage ({c['prov']})", m(c["wage"]) + " an hour", f"{'In effect since ' + c['wage_date'] + '. ' if c['wage_date'] else ''}{link(c['wage_src'])}."),
    ]
    table = "".join(f"<tr><td>{a}</td><td><b>{b}</b></td><td><small>{s}</small></td></tr>" for a, b, s in rows)
    body = f'''        <div class="gd">
          <p class="gd-answer">In {e(c["area"])}, the average 2-bedroom apartment rents for {m(c["rent"])} a month, a month of public transit costs up to {m(c["transit"])}, and the minimum wage is {m(c["wage"])} an hour. All three figures come from official sources, listed below with their dates.</p>
          <p class="gd-note"><b>Last checked: {CHECKED}.</b> Figures are averages from official sources and change over time. Check the linked source before you sign a lease or accept an offer.</p>
          <h2>The official figures for {e(c["name"])}</h2>
          <div class="col-t"><table><thead><tr><th>What</th><th>Figure</th><th>Source and date</th></tr></thead><tbody>{table}</tbody></table></div>
          <h2>What this means if you are new to {e(c["name"])}</h2>
          <ul>
            <li><b>Expect to pay more than the average for a new lease.</b> CMHC's average covers every tenant, including people who have rented the same home for years. Apartments that have just come on the market usually cost more.</li>
            <li><b>A rented condominium costs more than a purpose-built rental:</b> {m(c["condo"])} against {m(c["rent"])} for 2 bedrooms.</li>
            <li><b>On minimum wage, most people share.</b> Full-time work at {m(c["wage"])} an hour is about {m(c["pay"])} a month before tax (40 hours a week, our calculation). The average 2-bedroom rent is about {c["share"]}% of that. Half of it, if you share with one person, is about {m(c["half"])}.</li>
            <li><b>Transit:</b> {e(c["transit_note"])}</li>
          </ul>
{CTA}
        </div>
        <section id="cv-jobs" aria-label="Live jobs" data-cc="ca" data-q="" data-title="Live jobs in Canada" data-sub="Current openings from our job-search partners. Type your job title to narrow the list." data-page="{slug}"></section>
        <div class="gd">
          <h2>Compare with other Canadian cities</h2>
          <ul>{"".join(f'<li><a href="cost-of-living-{o["slug"]}-newcomers.html">Cost of living in {e(o["name"])}</a>: 2-bedroom {m(o["rent"])}, minimum wage {m(o["wage"])}</li>' for o in others)}<li><a href="{HUB}.html">All four cities side by side</a></li></ul>
          <h2>More for Canada</h2>
          <ul><li><a href="talk-to-someone-living-in-canada.html">Talk to someone living in Canada</a></li><li><a href="immigration-consultants-canada.html">Licensed immigration consultants for Canada (RCIC)</a></li><li><a href="canada-lmia-employers.html">Canada LMIA employers list</a></li><li><a href="jobs-for-international-students-canada.html">Jobs for international students in Canada</a></li></ul>
          <h2>Questions people ask</h2>
          {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
          <h2>Sources</h2>
          <ul class="col-src"><li>{link(CMHC)} ({RENT_DATE})</li><li>{link(c["transit_src"])}</li><li>{link(c["wage_src"])}</li></ul>
        </div>'''
    f = page(slug, f"Cost of Living in {c['name']} for Newcomers: Rent, Transit, Minimum Wage | U Hirable",
             f"Official figures for {c['name']}: average 2-bedroom rent {m(c['rent'])}, transit up to {m(c['transit'])} a month, minimum wage {m(c['wage'])} an hour. Sources and dates included.",
             f"Moving to Canada · {c['name']}", f"Cost of living in {c['name']} for newcomers",
             f"Rent, public transit and minimum wage in {c['name']}, from official sources, with what they mean for someone who has just arrived.",
             body, faq, [("Cost of living in Canada", HUB + ".html")])
    made.append((f, f"Cost of living in {c['name']} for newcomers", f"Official rent, transit and minimum wage figures for {c['name']}"))

# the four cities side by side
cheap = min(CITIES, key=lambda c: c["rent"]); dear = max(CITIES, key=lambda c: c["rent"])
rows = "".join(f'<tr><td><a href="cost-of-living-{c["slug"]}-newcomers.html"><b>{e(c["name"])}</b></a></td><td>{m(c["rent"])}</td><td>{m(c["condo"])}</td><td>{m(c["transit"])}</td><td>{m(c["wage"])}</td><td>{m(c["pay"])}</td><td>{c["share"]}%</td></tr>' for c in CITIES)
faq = [
    ("Which large Canadian city has the lowest rent?", f"Of Toronto, Vancouver, Calgary and Montreal, {cheap['name']} has the lowest average 2-bedroom rent: {m(cheap['rent'])} a month in CMHC's {RENT_DATE.split(',')[0]}. {dear['name']} is the highest at {m(dear['rent'])}."),
    ("Where does the minimum wage go furthest against rent?", "Compare the last column of the table: the average 2-bedroom rent as a share of a month of full-time minimum wage pay before tax. " + ", ".join(f"{c['name']} {c['share']}%" for c in sorted(CITIES, key=lambda c: c["share"])) + ". These shares are our calculation from the official figures."),
    ("Are these asking rents for new tenants?", "No. CMHC's average covers every tenant, including people who have rented the same home for years. A newly listed apartment usually costs more than the average."),
    ("How often do these figures change?", "CMHC publishes its Rental Market Report once a year. Provinces usually change the minimum wage once a year, and transit agencies usually change fares once a year. Each figure on this page shows its date."),
]
body = f'''        <div class="gd">
          <p class="gd-answer">Among Canada's four largest job markets, the average 2-bedroom rent runs from {m(cheap["rent"])} a month in {e(cheap["name"])} to {m(dear["rent"])} in {e(dear["name"])}, and the minimum wage from {m(min(c["wage"] for c in CITIES))} to {m(max(c["wage"] for c in CITIES))} an hour. Every figure below comes from an official source.</p>
          <p class="gd-note"><b>Last checked: {CHECKED}.</b> Figures are averages from official sources and change over time. Check the source on each city page before you sign a lease or accept an offer.</p>
          <h2>Toronto, Vancouver, Calgary and Montreal side by side</h2>
          <div class="col-t"><table><thead><tr><th>City</th><th>2-bedroom rent</th><th>2-bedroom condo rent</th><th>Transit, a month</th><th>Minimum wage, an hour</th><th>Full-time minimum wage pay, a month*</th><th>Rent as a share of that pay*</th></tr></thead><tbody>{rows}</tbody></table></div>
          <p><small>Rent: {link(CMHC)}, {RENT_DATE}, average for all tenants. Transit: the adult monthly pass, or for Toronto the most an adult pays in a month under the TTC fare cap. Minimum wage: the province's general rate. *Our calculation: 40 hours a week, before tax.</small></p>
          <h2>How to read the table</h2>
          <ul>
            <li><b>New leases cost more than the average.</b> The rent figures cover every tenant, including long-standing ones.</li>
            <li><b>The last column shows the squeeze.</b> Where the share is high, people on entry-level pay share a home or live further out.</li>
            <li><b>Your own salary matters more than the minimum wage.</b> Use the minimum wage as the floor, then compare the rent with the offer you actually have.</li>
          </ul>
{CTA}
        </div>
        <section id="cv-jobs" aria-label="Live jobs" data-cc="ca" data-q="" data-title="Live jobs in Canada" data-sub="Current openings from our job-search partners. Type your job title to narrow the list." data-page="{HUB}"></section>
        <div class="gd">
          <h2>City by city</h2>
          <ul>{"".join(f'<li><a href="cost-of-living-{c["slug"]}-newcomers.html">Cost of living in {e(c["name"])} for newcomers</a></li>' for c in CITIES)}</ul>
          <h2>More for Canada</h2>
          <ul><li><a href="talk-to-someone-living-in-canada.html">Talk to someone living in Canada</a></li><li><a href="immigration-consultants-canada.html">Licensed immigration consultants for Canada (RCIC)</a></li><li><a href="canada-lmia-employers.html">Canada LMIA employers list</a></li></ul>
          <h2>Questions people ask</h2>
          {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
        </div>'''
f = page(HUB, "Cost of Living in Canada for Newcomers: Toronto, Vancouver, Calgary, Montreal | U Hirable",
         "Rent, transit and minimum wage in Toronto, Vancouver, Calgary and Montreal side by side, from official sources with dates.",
         "Moving to Canada", "Cost of living in Canada for newcomers",
         "Rent, public transit and minimum wage in four cities, from official sources, side by side.", body, faq, [])
made.insert(0, (f, "Cost of living in Canada for newcomers", "Toronto, Vancouver, Calgary and Montreal side by side, from official figures"))

for fn in ("sitemap.xml", "sitemap-pages.xml"):
    x = open(fn, encoding="utf-8").read()
    add = "".join(f"  <url><loc>https://uhirable.com/{f}</loc><lastmod>{DATE}</lastmod></url>\n" for f, *_ in made if f"/{f}<" not in x)
    open(fn, "w", encoding="utf-8").write(x.replace("</urlset>", add + "</urlset>"))
x = open("search-index.js", encoding="utf-8").read()
add = "".join(json.dumps({"t": t, "d": d, "u": f, "k": "Guide"}, ensure_ascii=False) + "," for f, t, d in made if f'"{f}"' not in x)
open("search-index.js", "w", encoding="utf-8").write(x.replace("window.SEARCH_INDEX=[", "window.SEARCH_INDEX=[" + add, 1))
json.dump([{"file": f, "title": t, "desc": d} for f, t, d in made], open("/tmp/cost_pages.json", "w"))
print("ok", len(made), [(c["name"], c["pay"], c["share"], c["half"], c["transit"]) for c in CITIES])
