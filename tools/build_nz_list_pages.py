# Builds the New Zealand accredited employer pages from data/nz/all.txt, the list of 24,202 employers
# accredited under the Accredited Employer Work Visa (AEWV), released by MBIE under the Official Information
# Act (as at 2 June 2025), with each employer's ANZSIC sector and subsector and its accreditation expiry date.
# Writes: new-zealand-accredited-employers.html (hub with the search box), one page per sector and chosen
# subsector, A to Z pages, and their lines in sitemap.xml. Run from the repo root.
import collections, datetime, json, os, re, sys

sys.argv = [sys.argv[0]]
_src = open(os.path.join(os.path.dirname(__file__), "build_sponsor_pages.py"), encoding="utf-8").read()
exec(_src[:_src.index("# ---------------------------------------------------------------- United Kingdom")])
_tail = _src[_src.index("def update_sitemap(pages):"):_src.index("failed, sm = 0, {}")]
exec(_tail)

HUB = "new-zealand-accredited-employers.html"
PRE = "new-zealand-accredited-employers-"
META = json.load(open("data/nz/meta.json", encoding="utf-8"))
AS_AT = META["as_at"]
DATE = nice_date(AS_AT)
TODAY = datetime.date.today().isoformat()
PUBLISHED = "2026-12-02"
TOOL = META["tool"]
OIA = META["source"]
ROWS = [l.split("\t") for l in open("data/nz/all.txt", encoding="utf-8").read().splitlines()]
AZ_PAGE = 2000

# Subsectors that get their own page (people search for these jobs by name). (ANZSIC subsector, page slug, plain name, job keyword)
SUBS = [
    ("Residential Care Services", "aged-care", "aged care and residential care", "caregiver"),
    ("Medical and Other Health Care Services", "healthcare", "medical and health care", "nurse"),
    ("Social Assistance Services", "social-assistance", "social assistance and support work", "support worker"),
    ("Construction Services", "construction-trades", "construction trades", "builder"),
    ("Building Construction", "building-construction", "building construction", "carpenter"),
    ("Heavy and Civil Engineering Construction", "civil-engineering", "civil engineering and infrastructure", "civil"),
    ("Agriculture", "farming", "farming and agriculture", "farm"),
    ("Agriculture, Forestry and Fishing Support Services", "farm-services", "farm, forestry and fishing services", "farm worker"),
    ("Food and Beverage Services", "hospitality", "restaurants, cafes and bars", "chef"),
    ("Accommodation", "hotels", "hotels and accommodation", "hotel"),
    ("Road Transport", "truck-driving", "road transport and truck driving", "truck driver"),
    ("Preschool and School Education", "schools", "preschools and schools", "teacher"),
    ("Computer System Design and Related Services", "it", "IT and software", "software"),
    ("Food Product Manufacturing", "food-manufacturing", "food manufacturing", "production"),
    ("Repair and Maintenance", "mechanics", "repair and maintenance", "mechanic"),
    ("Building Cleaning, Pest Control and Other Support Services", "cleaning", "cleaning and property services", "cleaner"),
    ("Food Retailing", "supermarkets", "supermarkets and food retail", "retail"),
    ("Machinery and Equipment Manufacturing", "engineering", "machinery and equipment manufacturing", "engineer"),
    ("Postal and Courier Pick-up and Delivery Services", "couriers", "courier and delivery services", "driver"),
    ("Fabricated Metal Product Manufacturing", "metal-fabrication", "metal fabrication and welding", "welder"),
]
SECTOR_KW = {"Accommodation and Food Services": "hospitality", "Construction": "construction", "Agriculture, Forestry and Fishing": "farm", "Retail Trade": "retail",
             "Manufacturing": "manufacturing", "Professional, Scientific and Technical Services": "engineer", "Other Services": "", "Health Care and Social Assistance": "nurse",
             "Transport, Postal and Warehousing": "driver", "Administrative and Support Services": "", "Education and Training": "teacher", "Wholesale Trade": "warehouse",
             "Rental, Hiring and Real Estate Services": "property", "Information Media and Telecommunications": "it", "Financial and Insurance Services": "finance",
             "Arts and Recreation Services": "", "Public Administration and Safety": "", "Electricity, Gas, Water and Waste Services": "electrician", "Mining": "mining"}

NOTE = ('          <p class="gd-note"><b>Accreditation is not a job offer.</b> It means Immigration New Zealand has approved the employer to hire workers from overseas on the Accredited Employer Work Visa. '
        'It does not mean the employer is hiring now, and every job still needs its own approved Job Check. Never pay anyone for a job offer or a visa.</p>\n')
EXPIRY = (f'          <p class="gd-note"><b>About the dates.</b> This list was released by the Ministry of Business, Innovation and Employment on {DATE} under the Official Information Act, with the expiry date of each accreditation at that time. '
          'Accreditation lasts 12 months the first time and 24 months after a renewal, and most employers renew, so a date that has passed does not mean the employer has lost its accreditation. '
          f'<a href="{TOOL}" target="_blank" rel="noopener">Check the employer on the official Immigration New Zealand search tool</a>, which is updated daily, before you rely on it.</p>\n')
FOOT = (f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{OIA}" target="_blank" rel="noopener">Ministry of Business, Innovation and Employment: list of accredited employers under the AEWV with ANZSIC sector and accreditation expiry, released under the Official Information Act (as at {DATE})</a></li>'
        f'<li><a href="{TOOL}" target="_blank" rel="noopener">Immigration New Zealand: Accredited employer list (official search tool, updated daily)</a></li>'
        '<li><a href="https://www.immigration.govt.nz/new-zealand-visas/visas/visa/accredited-employer-work-visa" target="_blank" rel="noopener">Immigration New Zealand: Accredited Employer Work Visa</a></li></ul>\n')
SWITCH = ('          <p class="sp-switch"><span class="on">New Zealand</span><a href="australia-labour-agreement-sponsors.html">Australia</a><a href="uk-visa-sponsors.html">United Kingdom</a><a href="canada-lmia-employers.html">Canada</a>'
          '<a href="us-h1b-sponsors.html">United States</a><a href="ireland-work-permit-companies.html">Ireland</a><a href="netherlands-recognised-sponsors.html">Netherlands</a></p>\n')


def status(exp):
    return "current" if exp >= TODAY else "passed"


def item(r):
    name, sector, sub, exp = r
    tag = f" <i>until {esc(nice_date(exp))}</i>" if exp >= TODAY else f" <i>listed until {esc(nice_date(exp))}, check if renewed</i>"
    return "<li>" + esc(name) + tag + "</li>"


def item_sector(r):
    name, sector, sub, exp = r
    where = sub if sub and sub != sector else sector
    tag = (f" <i>{esc(where)}</i>" if where else "") + (f" <i>until {esc(nice_date(exp))}</i>" if exp >= TODAY else f" <i>listed until {esc(nice_date(exp))}, check if renewed</i>")
    return "<li>" + esc(name) + tag + "</li>"


def pages_for(lst, fn, total_name, what, kw, crumbs_name, h1, eyebrow, desc_what, faq, sitemap, intro_extra=""):
    """Writes one or more pages (AZ_PAGE employers each) for the list `lst`. fn(i) gives the file name of page i (1-based)."""
    parts = max(1, -(-len(lst) // AZ_PAGE))
    size = -(-len(lst) // parts)
    files = []
    for i in range(1, parts + 1):
        chunk = lst[(i - 1) * size:i * size]
        fname = fn(i)
        files.append(fname)
        part_txt = f" (page {i} of {parts})" if parts > 1 else ""
        pager = ""
        if parts > 1:
            pager = '<p class="spc-links">' + "".join((f'<a href="{fn(j)}">Page {j}</a>' if j != i else f'<a href="{fn(j)}" aria-current="page"><b>Page {j}</b></a>') for j in range(1, parts + 1)) + "</p>"
        cur = sum(1 for r in lst if r[3] >= TODAY)
        first, last = chunk[0][0], chunk[-1][0]
        body = (GD +
                f'          <p class="gd-answer">{num(len(lst))} {total_name} are on Immigration New Zealand\'s list of employers accredited to hire workers from overseas on the Accredited Employer Work Visa (as at {DATE}). '
                f'{num(cur)} of them had an accreditation that runs past today\'s date on that list. This page shows {num(len(chunk))}{part_txt}, A to Z.</p>\n'
                + SWITCH + intro_extra + NOTE +
                f'          <h2>{esc(what)}: {esc(first[:28])} to {esc(last[:28])}</h2>\n          {pager}\n'
                f'          <p>Names are shown as Immigration New Zealand lists them, which is usually the legal name rather than the brand. Click a name to look for its jobs. The date is the accreditation expiry on the {DATE} list.</p>\n'
                f'          <ul class="spc-list">' + "".join(item_sector(r) for r in chunk) + f"</ul>\n          {pager}\n" + EXPIRY +
                '        </div>\n' + jobs_block("nz", kw, "", f"Live jobs in New Zealand" + (f": {kw}" if kw else ""), "Current openings from our job-search partner. Check each advert for whether the employer is accredited and can hire from overseas.", "nz-" + fname.replace(PRE, "").replace(".html", "")) +
                GD + '          {FAQ}\n' + FOOT + GD_END)
        title = h1 + (f", Page {i} of {parts}" if parts > 1 else "")
        out = render((HEAD_TOP, TOP, BOTTOM), fname, f"{title} ({YEAR}): {num(len(chunk))} Employers", f"Official Immigration New Zealand list (as at {DATE}): {num(len(chunk))} {desc_what} accredited to hire from overseas on the AEWV, from {first[:36]} to {last[:36]}, with each accreditation's expiry date.",
                     eyebrow, title, "Employers accredited by Immigration New Zealand to hire workers from overseas.", body, faq,
                     [("Home", ""), ("New Zealand accredited employers", HUB), (crumbs_name, fn(1))], AS_AT, PUBLISHED)
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = PUBLISHED
    return files


def build(sitemap):
    global HEAD_TOP, TOP, BOTTOM
    HEAD_TOP, TOP, BOTTOM = shell(HUB)
    for old in glob.glob(PRE + "*.html"):
        os.remove(old)
    rows = sorted(ROWS, key=lambda r: r[0].lower())
    by_sector = collections.defaultdict(list)
    by_sub = collections.defaultdict(list)
    for r in rows:
        if r[1]:
            by_sector[r[1]].append(r)
        if r[2]:
            by_sub[r[2]].append(r)

    faq_s = lambda what: [
        (f"How do I know if a {what} employer can sponsor my New Zealand work visa?", "Find it on this list, then check it on the official Immigration New Zealand accredited employer search tool, which is updated daily. If it is accredited, it can hire you on an Accredited Employer Work Visa once the specific job has an approved Job Check."),
        ("Does being accredited mean the employer is hiring from overseas now?", "No. Accreditation means the employer is approved to hire migrants. It still has to advertise the job in New Zealand, get a Job Check approved, and then offer you the job."),
        ("Why has the expiry date of an employer passed?", f"The list is from {DATE}. Accreditation lasts 12 months at first and 24 months after a renewal, and most employers renew. A passed date means you should check the employer on the official search tool before relying on it."),
    ]

    # sector pages
    sector_links = []
    for sector, lst in sorted(by_sector.items(), key=lambda kv: -len(kv[1])):
        if len(lst) < 20:
            continue
        sl = slug(sector.replace(" and ", " ").replace(",", ""))
        fn = lambda i, sl=sl: PRE + sl + ("" if i == 1 else f"-{i}") + ".html"
        kw = SECTOR_KW.get(sector, "")
        subs_here = collections.Counter(r[2] for r in lst if r[2]).most_common(8)
        extra = ("          <h2>Within this sector</h2>\n          " + link_list([(f"{s} ({num(n)})", PRE + dict((a, b) for a, b, _, _ in SUBS)[s] + ".html") for s, n in subs_here if s in dict((a, b) for a, b, _, _ in SUBS)]) + "\n") if any(s in dict((a, b) for a, b, _, _ in SUBS) for s, _ in subs_here) else ""
        pages_for(lst, fn, f"{sector.lower()} employers", f"Accredited employers in {sector.lower()}", kw, sector,
                  f"New Zealand Accredited Employers in {tcase(sector)}", "Official Immigration New Zealand list", f"{sector.lower()} employers", faq_s(sector.lower()), sitemap, extra)
        sector_links.append((f"{sector} ({num(len(lst))})", fn(1)))

    # subsector pages
    sub_links = []
    for sub, sl, plain, kw in SUBS:
        lst = by_sub.get(sub, [])
        if len(lst) < 50:
            continue
        fn = lambda i, sl=sl: PRE + sl + ("" if i == 1 else f"-{i}") + ".html"
        pages_for(lst, fn, f"{plain} employers", f"Accredited employers in {plain}", kw, tcase(plain),
                  f"New Zealand Accredited Employers: {tcase(plain)}", "Official Immigration New Zealand list", f"{plain} employers", faq_s(plain), sitemap)
        sub_links.append((f"{tcase(plain)} ({num(len(lst))})", fn(1)))

    # A to Z pages
    groups = collections.OrderedDict()
    key = lambda r: r[0][:1].upper() if (r[0][:1].isascii() and r[0][:1].isalpha()) else "0"
    for r in rows:
        groups.setdefault(key(r), []).append(r)
    letters = []
    for k in sorted(groups, key=lambda x: (x == "0", x)):
        short = "0-9" if k == "0" else k
        fn = lambda i, k=k: PRE + "az-" + ("0-9" if k == "0" else k.lower()) + ("" if i == 1 else f"-{i}") + ".html"
        name = "numbers and symbols" if k == "0" else "the letter " + k
        pages_for(groups[k], fn, f"employers whose name starts with {name}", f"Accredited employers starting with {short}", "", f"Employers: {short}",
                  f"New Zealand Accredited Employers Starting With {short}", "Official Immigration New Zealand list", f"employers whose name starts with {short}", faq_s("New Zealand"), sitemap)
        letters.append((short, fn(1)))

    # hub page
    cur = sum(1 for r in rows if r[3] >= TODAY)
    body = (GD +
            f'          <p class="gd-answer">{num(len(rows))} employers are accredited by Immigration New Zealand to hire workers from overseas on the Accredited Employer Work Visa (AEWV), on the official list released {DATE}. Search them by name or sector below, or browse by sector and A to Z.</p>\n'
            + SWITCH +
            '''          <div class="sp-app" id="sp-app" data-set="nz">
            <div class="sp-bar">
              <label class="sp-main"><span>Search the list</span><input id="sp-q" type="search" placeholder="e.g. Fonterra, aged care, construction" autocomplete="off" disabled></label>
            </div>
            <div class="sp-chips" id="sp-chips"></div>
            <p class="sp-status" id="sp-status" aria-live="polite">Loading the official list…</p>
            <div class="sp-grid" id="sp-list"></div>
            <p class="sp-morewrap"><button type="button" class="btn btn-soft" id="sp-more" hidden>Show more</button></p>
          </div>
          <ul class="wi-key">
            <li><span class="chip gold">Accredited until</span> The accreditation expiry date on the official list. Employers renew, so check the official tool for the current status.</li>
            <li><span class="chip sp-b">Check if renewed</span> The date on the list has passed. The employer may well have renewed.</li>
            <li><span class="chip">Sector</span> The industry recorded for the employer (ANZSIC), as released by MBIE.</li>
          </ul>
''' + NOTE + EXPIRY +
            f'          <p><a class="btn btn-gold" style="white-space:normal;text-align:center;max-width:100%;box-sizing:border-box" href="{TOOL}" target="_blank" rel="noopener">Open the official Immigration New Zealand search tool</a></p>\n'
            '        </div>\n' + jobs_block("nz", "", "", "Live jobs in New Zealand", "Type your job title to see current openings in New Zealand. Check each advert for whether the employer is accredited and can hire from overseas.", "nz-accredited") +
            GD + '          <h2>Browse accredited employers by sector</h2>\n          ' + link_list(sector_links) +
            '\n          <h2>Popular types of employer</h2>\n          ' + link_list(sub_links) +
            '\n          <h2>Browse the list A to Z</h2>\n          ' + link_list(letters) +
            '''
          <h2>The Accredited Employer Work Visa at a glance</h2>
          <div class="gd-tw spc-tw"><table><thead><tr><th></th><th>What Immigration New Zealand says</th></tr></thead><tbody><tr><td>Length of stay</td><td>Up to 5 years, based on the job offered</td></tr><tr><td>Job offer</td><td>Full-time, at least 30 hours a week, from an accredited employer with an approved Job Check</td></tr><tr><td>Skills</td><td>Relevant work experience or a qualification, depending on the job's skill level</td></tr><tr><td>Residence</td><td>Can lead to a resident visa</td></tr></tbody></table></div>
          <p>Costs, processing times and skill rules change. Check the current figures on immigration.govt.nz before you apply.</p>
          <h2>The three steps of the scheme</h2>
          <ol class="gd-steps"><li><b>Employer accreditation.</b> The employer gets approved by Immigration New Zealand.</li><li><b>Job check.</b> The employer advertises the job in New Zealand and gets the specific job approved.</li><li><b>Your visa application.</b> You apply for the Accredited Employer Work Visa with that job offer.</li></ol>
          {FAQ}
''' + FOOT + GD_END)
    faq = [
        ("How many accredited employers are there in New Zealand?", f"The list released by MBIE on {DATE} has {num(len(rows))} accredited employers. Immigration New Zealand says the number changes daily as employers join or renew."),
        ("Is this the official list?", "The names, sectors and expiry dates come from the Ministry of Business, Innovation and Employment, released under the Official Information Act. The official day-to-day source is Immigration New Zealand's accredited employer search tool, linked on this page."),
        ("Does accreditation mean the employer is hiring from overseas?", "No. It means the employer is approved to hire migrants. Each job still needs an approved Job Check, and the employer must offer you the job."),
        ("Which sectors have the most accredited employers?", "Accommodation and food services, construction, agriculture, retail and manufacturing have the most. Health care and social assistance, which covers aged care, has about 1,400."),
    ]
    out = render((HEAD_TOP, TOP, BOTTOM), HUB, f"New Zealand Accredited Employers List ({YEAR}): Search {num(len(rows))} AEWV Employers", f"Search the official Immigration New Zealand list of {num(len(rows))} employers accredited to hire from overseas on the Accredited Employer Work Visa, by name or sector, with each accreditation's expiry date. Free.",
                 "Official Immigration New Zealand list", "New Zealand accredited employers", "Search the official list of employers approved to hire workers from overseas on the Accredited Employer Work Visa.", body, faq,
                 [("Home", ""), ("New Zealand accredited employers", HUB)], AS_AT, "2026-11-20")
    out = out.replace("</main>", '</main>\n  <script src="sponsors.js?v=11"></script>', 1) if "sponsors.js" not in out else out
    open(HUB, "w", encoding="utf-8", newline="\n").write(out)
    sitemap[HUB] = PUBLISHED
    print("sectors", len(sector_links), "subsectors", len(sub_links), "az", len(letters), "files", len(glob.glob(PRE + "*.html")))


sm = {}
build(sm)
update_sitemap(sm)
