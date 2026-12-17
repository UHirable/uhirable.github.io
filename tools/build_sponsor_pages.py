# Builds the static "by city / by province / by job" pages from the sponsor data in data/uk and data/ca.
# Run after tools/build_sponsor_data.py (GitHub Action "Sponsor data"), from the repo root.
# The two hub pages (uk-visa-sponsors.html, canada-lmia-employers.html) are used as the page shell,
# so the menu and footer always match the rest of the site.
# It writes only: uk-visa-sponsors-*.html, canada-lmia-employers-*.html, the "browse" block inside
# the two hub pages, and the matching lines in sitemap.xml.
import urllib.parse
import collections, glob, html, json, os, re, sys, unicodedata

YEAR = "2026"  # shown in page titles; bump each January
_SMALL = {"and", "of", "in", "for", "the", "or", "to"}
def tcase(s):
    return " ".join(w if (w.lower() in _SMALL and i) or w.isupper() else w[:1].upper() + w[1:] for i, w in enumerate(s.split()))

SITE = "https://uhirable.com/"
CSS_V = re.search(r"style\.css\?v=(\d+)", open("index.html", encoding="utf-8").read()).group(1)  # follow the live site version
esc = html.escape
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def nice_date(iso):
    p = (iso or "").split("-")
    return "%d %s %s" % (int(p[2]), MONTHS[int(p[1]) - 1], p[0]) if len(p) == 3 else iso


def nice_q(q):
    m = re.match(r"(\d{4})Q(\d)$", q or "")
    return "%s %s" % (["January to March", "April to June", "July to September", "October to December"][int(m.group(2)) - 1], m.group(1)) if m else q


def num(n):
    return "{:,}".format(int(n))


def fold(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower().strip()


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", fold(s)).strip("-")


# ---------------------------------------------------------------- page shell
def shell(hub):
    s = open(hub, encoding="utf-8").read()
    head_top = s[:s.index("<head>") + 6]
    rest = s[s.index("</head>"):]
    top = rest[:rest.index("<main>")]
    bottom = rest[rest.index("</main>"):]
    bottom = re.sub(r'\s*<script src="sponsors\.js[^"]*"></script>', "", bottom)
    return head_top, top, bottom


CTR_TEST = {"Manchester", "Birmingham", "Leeds", "Northampton"}


def render(sh, fname, title, desc, eyebrow, h1, sub, body, faq, crumbs, modified, published="2026-11-12"):
    head_top, top, bottom = sh
    url = SITE + fname
    graph = [
        {"@type": "Article", "headline": h1, "description": desc, "url": url, "datePublished": published, "dateModified": max(modified, published),
         "author": {"@type": "Person", "@id": SITE + "about#amel-moussa", "name": "Amel Moussa", "url": SITE + "about"},  # one owner for every page, see tools/entity_schema.py
         "publisher": {"@type": "Organization", "name": "U Hirable", "url": SITE, "logo": {"@type": "ImageObject", "url": SITE + "uhirable-logo.png"}},
         "mainEntityOfPage": url, "inLanguage": "en"},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(crumbs)]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
    ]
    head = f'''
  <meta charset="UTF-8">
  <link rel="canonical" href="{url}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(desc)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="U Hirable">
  <meta property="og:title" content="{esc(title)}">
  <meta property="og:description" content="{esc(desc)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="627">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="favicon.png" sizes="192x192" type="image/png">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <link rel="preload" href="fonts/plus-jakarta-sans.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="style.css?v={CSS_V}">
  <script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)}</script>
'''
    faq_html = "<h2>Common questions</h2>" + "".join(f"<h3>{esc(q)}</h3><p>{esc(a)}</p>" for q, a in faq)
    main = f'''<main>
    <section class="page-hero">
      <div class="shapes" aria-hidden="true"><div class="sphere gold s1"></div><div class="sphere s3"></div><div class="ring"></div></div>
      <div class="container">
        <span class="eyebrow"><span class="dot"></span> {esc(eyebrow)}</span>
        <h1>{esc(h1)}</h1>
        <p>{esc(sub)}</p>
      </div>
    </section>
    <section class="page-body">
      <div class="container">
{body.replace("{FAQ}", faq_html)}
      </div>
    </section>
  '''
    return head_top + head + top + main + bottom


def jobs_block(cc, q, loc, title, sub, page, qs=""):
    return (f'        <section id="cv-jobs" aria-label="Live jobs" data-cc="{cc}" data-q="{esc(q)}"' + (f' data-l="{esc(loc)}"' if loc else "") + (f' data-qs="{esc(qs)}"' if qs else "") +
            f' data-title="{esc(title)}" data-sub="{esc(sub)}" data-page="{page}"></section>\n')


GD = '        <div class="gd sp" style="max-width:1160px">\n'
GD_END = '        </div>\n'


def link_list(items):
    return '<p class="spc-links">' + "".join(f'<a href="{u}">{esc(n)}</a>' for n, u in items) + "</p>"


# ---------------------------------------------------------------- United Kingdom
UK_CITIES = ["London", "Birmingham", "Manchester", "Leicester", "Glasgow", "Bristol", "Edinburgh", "Leeds", "Nottingham", "Reading",
             "Coventry", "Slough", "Cambridge", "Milton Keynes", "Liverpool", "Bradford", "Luton", "Sheffield", "Oxford", "Cardiff",
             "Bolton", "Southampton", "Belfast", "Croydon", "Derby", "Northampton", "Aberdeen", "Wolverhampton", "Newcastle upon Tyne", "Brighton",
             "Preston", "Peterborough", "Norwich", "Oldham", "Walsall", "Bedford", "Swindon", "York",
             "Ilford", "Harrow", "Watford", "Hounslow", "Romford", "Southall", "Hayes", "Wembley", "Uxbridge", "High Wycombe",
             "Huddersfield", "Blackburn", "Barking", "Stockport", "Colchester", "Cheltenham", "Dagenham", "Rochdale", "Swansea", "Portsmouth",
             "Bournemouth", "Guildford", "Warrington", "Dartford", "Gloucester", "Salford", "Hull", "Solihull"]
UK_ALIAS = {"newcastle upon tyne": {"newcastle upon tyne", "newcastle-upon-tyne", "newcastle"}, "brighton": {"brighton", "brighton and hove", "brighton & hove"}, "hull": {"hull", "kingston upon hull", "kingston-upon-hull"}}
UK_GROUPS = [
    ("NHS, hospitals and health", r"\bnhs\b|hospital|health board|healthcare|\bhealth\b|medical|clinic|pharmac|dental"),
    ("Care homes and home care", r"\bcare\b|\bcaring\b|nursing home|homecare|care home|residential home"),
    ("Universities, colleges and schools", r"universit|college|school|academy|education"),
    ("Technology and software", r"software|technolog|digital|\bdata\b|systems|cyber|\bit\b|computing|\btech\b|\bai\b"),
    ("Hotels, restaurants and food", r"hotel|restaurant|kitchen|grill|pizza|takeaway|catering|cafe|\bfoods?\b|bakery"),
    ("Engineering and construction", r"engineer|construction|builders|building|contractors"),
    ("Law, finance and accounting", r"solicitor|\blaw\b|legal|accountan|financ|\bbank|capital|insurance"),
]
UK_SRC = "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers"
FULL_LIST_MAX = 3200


def uk_item(r, routes, sw):
    extra = []
    if r[2] == "B":
        extra.append("B rating")
    elif r[2] == "P":
        extra.append("Provisional")
    rs = [int(i) for i in r[3].split(",") if i != ""]
    if sw not in rs:
        extra.append(", ".join(routes[i] for i in rs[:2]))
    return "<li>" + esc(r[0]) + (f" <i>{esc('; '.join(extra))}</i>" if extra else "") + "</li>"


UK_SECTORS = [
    ("nhs-hospitals", "NHS trusts and hospitals", "NHS trusts, health boards and hospitals", r"\bnhs\b|health board|\bhospitals?\b", "nurse"),
    ("care-homes", "Care homes and home care", "care homes and home care providers", r"care home|nursing home|residential (care|home)|homecare|home care|domiciliary", "care assistant"),
    ("universities", "Universities", "universities", r"universit", "lecturer"),
    ("schools-colleges", "Schools and colleges", "schools, colleges and academies", r"\bschools?\b|college|\bacademy\b", "teacher"),
    ("technology", "Technology and software companies", "technology and software companies", r"software|technolog|\bdigital\b|cyber|\bdata\b|\bai\b|computing", "software engineer"),
    ("hotels", "Hotels", "hotels, inns and resorts", r"\bhotels?\b|\binn\b|resort", "hotel"),
    ("restaurants", "Restaurants and takeaways", "restaurants, takeaways and kitchens", r"restaurant|takeaway|\bgrill\b|pizza|kitchen|\bcafe\b|tandoori|kebab", "chef"),
    ("pharmacies", "Pharmacies", "pharmacies and pharmaceutical companies", r"pharmac|chemist", "pharmacist"),
    ("dental-practices", "Dental practices", "dental practices", r"dental|dentist", "dentist"),
    ("law-firms", "Law firms", "solicitors and law firms", r"solicitor|\blaw\b|legal", "solicitor"),
    ("accountants", "Accountancy firms", "accountancy, audit and tax firms", r"accountan|accounting|audit|\btax\b", "accountant"),
    ("engineering", "Engineering companies", "engineering companies", r"engineer", "engineer"),
    ("construction", "Construction companies", "construction and building companies", r"construction|builders|building|contractors|scaffold|roofing", "construction"),
    ("sports-clubs", "Football, cricket and rugby clubs", "football, cricket and rugby clubs", r"football|\bfc\b|cricket|rugby", "coach"),
]
AZ_PAGE = 2000
# Sector pages built from words in registered names (the register has no sector field; each page says so).
# Only the care-home group is kept (Dec 2026): it has real search demand. The other sector URLs redirect (worker).
UK_SECTORS_ON = {"care-homes"}


def uk_item_city(r, routes, sw):
    extra = [r[1]] if r[1] else []
    if r[2] == "B":
        extra.append("B rating")
    elif r[2] == "P":
        extra.append("Provisional")
    rs = [int(i) for i in r[3].split(",") if i != ""]
    if sw not in rs:
        extra.append(", ".join(routes[i] for i in rs[:2]))
    return "<li>" + esc(r[0]) + (f" <i>{esc(' · '.join(extra))}</i>" if extra else "") + "</li>"


UK_FOOT = (f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{UK_SRC}" target="_blank" rel="noopener">GOV.UK: Register of licensed sponsors: workers (Home Office)</a></li><li><a href="https://www.gov.uk/skilled-worker-visa" target="_blank" rel="noopener">GOV.UK: Skilled Worker visa</a></li></ul>\n'
           f'          <p class="gd-src">Contains public sector information licensed under the Open Government Licence v3.0. U Hirable is not connected to the Home Office. We refresh this page from the official file at the start of every month, so always confirm on GOV.UK before you rely on it.</p>\n')
UK_NOTE = '          <p class="gd-note"><b>A licence is not a job offer.</b> Being on the register means the employer is allowed to sponsor. It does not mean it is hiring now, or that a particular vacancy comes with sponsorship. Always check the job ad or ask the employer.</p>\n'


UK_CARE_RX = re.compile(r"\bcare\b|\bcaring\b|nursing home|homecare|care home|residential home|domiciliary", re.I)
UK_CARE_MIN = 3  # 5 -> 3 on Dec 11, 2026 (UK valid clicks come from these pages); 15 -> 10 on Dec 8, 2026, 10 -> 5 on Dec 9: city care pages bring ChatGPT visits
UK_COUNTY_SKIP = {"cambridgeshire", "cornwall", "devon", "east sussex", "hampshire", "hertfordshire", "norfolk", "shropshire", "somerset", "west sussex", "lancashire", "suffolk", "dorset", "wiltshire", "berkshire", "lincolnshire", "staffordshire", "derbyshire", "nottinghamshire", "leicestershire", "oxfordshire", "buckinghamshire", "bedfordshire", "northamptonshire", "warwickshire", "worcestershire", "gloucestershire", "cumbria", "county durham", "tyne and wear", "west yorkshire", "south yorkshire", "north yorkshire", "greater manchester", "west midlands", "merseyside", "cheshire", "isle of wight", "fife", "gwent", "powys"}
UK_CARE_QS = "care assistant|support worker|nurse"  # job-type chips; only types checked to return relevant jobs per town
UK_CARE_RULE = ('          <p class="gd-note"><b>Important if you are outside the UK.</b> Since 22 July 2025 the UK no longer accepts new applications from overseas for care worker and senior care worker jobs. '
                'People already in the UK can still switch into these jobs until 22 July 2028 if they have already worked for that employer for at least three months, and the government keeps this under review. '
                'Nurses and other eligible health roles can still be sponsored from abroad: see our <a href="uk-nurse-visa-sponsorship-jobs.html">UK nurse visa sponsorship guide</a>.</p>\n')


def uk_care_cities(by_city, routes, sw, meta, sh, sitemap, city_pages):
    """One page per city for care homes and care companies on the register."""
    date = nice_date(meta["updated"])
    has = lambda r, i: str(i) in r[3].split(",")
    todo, used = [], set()
    for short, city_fname, _ in city_pages:
        full = next(c for c in UK_CITIES if c == short or c.startswith(short))
        lst = []
        for k in UK_ALIAS.get(full.lower(), {full.lower()}):
            used.add(k)
            lst += [r for r in by_city.get(k, []) if UK_CARE_RX.search(r[0])]
        if len(lst) >= UK_CARE_MIN:
            todo.append((short, city_fname, "uk-visa-sponsors-care-homes-%s.html" % slug(short), lst))
    # every other town or county on the register with enough care providers (no city page of its own)
    for k, rs in by_city.items():
        if not k or k in used:
            continue
        lst = [r for r in rs if UK_CARE_RX.search(r[0])]
        if k in UK_COUNTY_SKIP:  # a county written in the town field: the count would understate the county, so no page
            continue
        if len(lst) >= UK_CARE_MIN:
            short = collections.Counter(r[1] for r in lst).most_common(1)[0][0].replace("-On-", "-on-").replace(" Upon ", " upon ")
            fn = "uk-visa-sponsors-care-homes-%s.html" % slug(short)
            dup = next((t for t in todo if t[2] == fn), None)
            if dup:  # same town written two ways on the register (e.g. Stoke on Trent / Stoke-on-Trent)
                dup[3].extend(lst)
                continue
            todo.append((short, None, fn, lst))
    for t in todo:
        t[3].sort(key=lambda r: (not r[0][:1].isalpha(), r[0].lower()))
    todo.sort(key=lambda t: (-len(t[3]), t[0]))
    done = []
    for short, city_fname, fname, lst in todo:
        n = len(lst)
        n_sw = sum(1 for r in lst if has(r, sw))
        others = link_list([("All UK care homes and home care", "uk-visa-sponsors-care-homes.html")] + ([(f"All sponsors in {short}", city_fname)] if city_fname else []) +
                           [(f"Care homes in {s}", f) for s, _, f, _ in todo if f != fname])
        body = (GD +
                f'          <p class="gd-answer">{num(n)} care homes, home care agencies and other care providers in {esc(short)} hold a Home Office licence to sponsor work visas, and {num(n_sw)} of them are licensed for the Skilled Worker route, which includes the Health and Care Worker visa. This page lists them from the official register dated {date}.</p>\n'
                f'          <p class="sp-switch"><a href="care-home-sponsor-checker.html">Check a care home by name</a><a href="uk-visa-sponsors.html">Search all of the UK</a><a href="uk-visa-sponsors-care-homes.html">All UK care homes</a></p>\n' + UK_CARE_RULE +
                f'          <p>We pick care providers by words in their registered name, such as care, caring, nursing home and homecare. This is a practical list and not an official classification: a few names may match by coincidence, and providers that trade under a different name will be missing. The town is the one the organisation registered with, often its head office.</p>\n' + UK_NOTE + GD_END +
                jobs_block("uk", "care assistant", short, f"Live care jobs in {short}", "Current openings from our job-search partners. Check each advert for visa sponsorship before you apply.", "uk-sponsors-care-city", qs=UK_CARE_QS) + GD +
                f'          <h2>All {num(n)} care providers in {esc(short)} on the register, A to Z</h2>\n          <p>A note in italics shows a rating other than A, or a route other than Skilled Worker.</p>\n'
                f'          <ul class="spc-list">' + "".join(uk_item(r, routes, sw) for r in lst) + "</ul>\n"
                f'          <h2>How to use this list</h2>\n          <ol class="gd-steps">\n'
                f'            <li><b>Check where you are applying from.</b> New care worker and senior care worker applications from outside the UK closed on 22 July 2025.</li>\n'
                f'            <li><b>Go to the provider directly.</b> Look for vacancies on its own site and ask whether the role comes with sponsorship.</li>\n'
                f'            <li><b>Never pay for a job or a certificate of sponsorship.</b> The employer pays the sponsorship costs. A request for money is a warning sign.</li>\n'
                f'            <li><b>Confirm on GOV.UK.</b> The register changes often. Check the official file before you rely on a name here.</li>\n          </ol>\n'
                f'          {{FAQ}}\n          <h2>Care homes with sponsorship in other cities</h2>\n          {others}\n'
                f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{UK_SRC}" target="_blank" rel="noopener">GOV.UK: Register of licensed sponsors: workers (Home Office)</a></li><li><a href="https://www.gov.uk/health-care-worker-visa" target="_blank" rel="noopener">GOV.UK: Health and Care Worker visa</a></li></ul>\n'
                f'          <p class="gd-src">Contains public sector information licensed under the Open Government Licence v3.0. U Hirable is not connected to the Home Office. We refresh this page from the official file at the start of every month, so always confirm on GOV.UK before you rely on it.</p>\n' + GD_END)
        faq = [
            (f"Which care homes in {short} offer visa sponsorship?", f"{num(n)} care providers with {short} as their town or city are on the Home Office register of licensed sponsors dated {date}. {num(n_sw)} of them are licensed for the Skilled Worker route. The full list is on this page."),
            (f"Can I get a care worker job in {short} with sponsorship from outside the UK?", "Not as a new care worker or senior care worker. Since 22 July 2025 the UK does not accept new applications from overseas for those two jobs. Nurses and other eligible health roles can still be sponsored from abroad."),
            ("I am already in the UK. Can a care home sponsor me?", "Until 22 July 2028 people already in the UK can switch into care worker roles if they have already worked for that employer for at least three months. The government keeps this under review, so check GOV.UK."),
            (f"Can a care home in {short} sponsor a nurse from abroad?", "Yes. Registered nurses and other eligible health roles can still be sponsored from outside the UK through the Health and Care Worker visa, as long as the employer holds a Skilled Worker licence and the job meets the visa rules."),
            (f"How do I apply to a care home in {short} that offers sponsorship?", f"Pick a provider from the list on this page, open its careers page and apply to a vacancy that says it offers visa sponsorship. Check that the provider is licensed for the Skilled Worker route before you apply."),
            ("Does a place on this list mean there is a job for me?", "No. The register shows who is allowed to sponsor workers. It does not show vacancies, and a licensed employer can advertise jobs that do not come with sponsorship."),
        ]
        out = render(sh, fname, f"Care Homes With Visa Sponsorship in {short} ({YEAR}): List of {num(n)}",
                     f"See the {num(n)} care home{'' if n == 1 else 's'} in {short} licensed to sponsor UK work visas, who can still be sponsored in {YEAR}, and live care jobs in {short} to apply to.",
                     "Official Home Office register", f"Care homes with visa sponsorship in {short}", f"Care providers in {short} on the Home Office register, {date}.", body, faq,
                     [("Home", ""), ("UK visa sponsorship companies", "uk-visa-sponsors.html"), ("Care homes and home care", "uk-visa-sponsors-care-homes.html"), (short, fname)], meta["updated"])
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["updated"], "2026-11-17")
        done.append((short, fname, n))
    return done


def uk_sectors(rows, routes, sw, meta, sh, sitemap, city_pages, care_pages=()):
    date = nice_date(meta["updated"])
    has = lambda r, i: str(i) in r[3].split(",")
    on = [t for t in UK_SECTORS if t[0] in UK_SECTORS_ON]
    pages = [(lab, "uk-visa-sponsors-%s.html" % sl) for sl, lab, _, _, _ in on]
    city_file = {fold(c): f for c, f, _ in city_pages}
    done = []
    for sl, lab, phrase, pat, kw in on:
        fname = "uk-visa-sponsors-%s.html" % sl
        rx = re.compile(pat, re.I)
        lst = sorted((r for r in rows if rx.search(r[0])), key=lambda r: (not r[0][:1].isalpha(), r[0].lower()))
        n = len(lst)
        if n < 50:
            continue
        n_sw = sum(1 for r in lst if has(r, sw))
        cc = collections.Counter(r[1] for r in lst if r[1])
        city_rows = "".join(f"<tr><td>{('<a href=' + chr(34) + city_file[fold(c)] + chr(34) + '>' + esc(c) + '</a>') if fold(c) in city_file else esc(c)}</td><td>{num(v)}</td></tr>" for c, v in cc.most_common(12))
        top3 = [c for c, _ in cc.most_common(3)]
        others = link_list([("All UK sponsors (search)", "uk-visa-sponsors.html")] + [(l, f) for l, f in pages if f != fname])
        body = (GD +
                f'          <p class="gd-answer">{num(n)} {esc(phrase)} hold a Home Office licence to sponsor work visas, and {num(n_sw)} of them are licensed for the Skilled Worker route. This page lists them all, from the official register dated {date}.</p>\n'
                f'          <p class="sp-switch"><a href="uk-visa-sponsors.html">Search all of the UK</a><a href="canada-lmia-employers.html">Canada</a></p>\n'
                f'          <h2>Where they are</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>Town or city</th><th>Licensed sponsors</th></tr></thead><tbody>{city_rows}</tbody></table></div>\n'
                f'          <p>We group organisations by words in their registered name, so this is a practical list and not an official classification. A few names may match by coincidence, and organisations that trade under a different brand name will be missing.</p>\n' +
                ((f'          <h2>Care homes with visa sponsorship by city</h2>\n          ' + link_list([(f"{c} ({num(k)})", f) for c, f, k in care_pages]) + "\n" + UK_CARE_RULE) if sl == "care-homes" and care_pages else "") +
                UK_NOTE + GD_END +
                jobs_block("uk", kw, "", f"Live {kw} jobs in the UK", "Current openings from our job-search partners. Check each advert for visa sponsorship before you apply.", "uk-sponsors-sector") + GD +
                f'          <h2>All {num(n)} licensed sponsors, A to Z</h2>\n          <p>The town or city is shown in italics after each name, with a note when the rating is not A or the route is not Skilled Worker.</p>\n'
                f'          <ul class="spc-list">' + "".join(uk_item_city(r, routes, sw) for r in lst) + "</ul>\n"
                f'          {{FAQ}}\n          <h2>Sponsors in other sectors</h2>\n          {others}\n' + UK_FOOT + GD_END)
        faq = [
            (f"How many {phrase} can sponsor a UK work visa?", f"{num(n)} organisations in this group are on the Home Office register of licensed sponsors dated {date}. {num(n_sw)} are licensed for the Skilled Worker route."),
            ("Where are most of them?", f"The towns and cities with the most are {top3[0]}, {top3[1]} and {top3[2]}."),
            ("Does a place on this list mean there is a job for me?", "No. The register shows who is allowed to sponsor workers. It does not show vacancies, and a licensed employer can advertise jobs that do not come with sponsorship."),
        ]
        out = render(sh, fname, f"List of {tcase(lab)} That Offer UK Visa Sponsorship ({YEAR})", f"Full list of {num(n)} {phrase} licensed to sponsor UK Skilled Worker visas, with town and rating. Free, from the Home Office register updated {date}.",
                     "Official Home Office register", f"{lab} that sponsor UK work visas", f"Licensed sponsors on the Home Office register, {date}.", body, faq,
                     [("Home", ""), ("UK visa sponsorship companies", "uk-visa-sponsors.html"), (lab, fname)], meta["updated"])
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["updated"], "2026-11-12")
        done.append((lab, fname, n))
    return done


def uk_az(rows, routes, sw, meta, sh, sitemap):
    date = nice_date(meta["updated"])
    for old in glob.glob("uk-visa-sponsors-az-*.html"):
        os.remove(old)
    groups = collections.OrderedDict()
    key = lambda r: r[0][:1].upper() if (r[0][:1].isascii() and r[0][:1].isalpha()) else "0"
    for r in sorted(rows, key=lambda r: (key(r), r[0].lower())):
        groups.setdefault(key(r), []).append(r)
    plan = []
    for k in sorted(groups, key=lambda x: (x == "0", x)):
        lst = groups[k]
        parts = max(1, -(-len(lst) // AZ_PAGE))
        size = -(-len(lst) // parts)
        for i in range(parts):
            plan.append((k, i + 1, parts, lst[i * size:(i + 1) * size]))
    fn = lambda k, i: "uk-visa-sponsors-az-%s%s.html" % ("0-9" if k == "0" else k.lower(), "" if i == 1 else "-%d" % i)
    letters = []
    for k, i, parts, chunk in plan:
        if i == 1:
            letters.append(("0-9" if k == "0" else k, fn(k, 1)))
    nav = link_list(letters)
    for idx, (k, i, parts, chunk) in enumerate(plan):
        fname = fn(k, i)
        name = "numbers and symbols" if k == "0" else "the letter " + k
        short = "0-9" if k == "0" else k
        total = len(groups[k])
        part_txt = f" (page {i} of {parts})" if parts > 1 else ""
        pager = ""
        if parts > 1:
            pager = '<p class="spc-links">' + "".join((f'<a href="{fn(k, j)}">Page {j}</a>' if j != i else f'<a href="{fn(k, j)}" aria-current="page"><b>Page {j}</b></a>') for j in range(1, parts + 1)) + "</p>"
        first, last = chunk[0][0], chunk[-1][0]
        body = (GD +
                f'          <p class="gd-answer">{num(total)} organisations whose registered name starts with {esc(name)} hold a Home Office licence to sponsor UK work visas. This page shows {num(len(chunk))} of them{part_txt}, from the official register dated {date}.</p>\n'
                f'          <p class="sp-switch"><a href="uk-visa-sponsors.html">Search the register by name or city</a><a href="canada-lmia-employers.html">Canada</a></p>\n'
                f'          <h2>Browse the register A to Z</h2>\n          {nav}\n' + UK_NOTE +
                f'          <h2>Licensed sponsors: {esc(first[:28])} to {esc(last[:28])}</h2>\n          {pager}\n'
                f'          <p>Names are shown as the Home Office lists them, which is the legal name and not always the brand name. The town or city is in italics, with a note when the rating is not A or the route is not Skilled Worker.</p>\n'
                f'          <ul class="spc-list">' + "".join(uk_item_city(r, routes, sw) for r in chunk) + f"</ul>\n          {pager}\n"
                f'          {{FAQ}}\n' + UK_FOOT + GD_END)
        faq = [
            ("How do I check if a company can sponsor my UK visa?", "Find its legal name on this A to Z list or type it into the register search. If it is listed with the Skilled Worker route, it is licensed to sponsor that visa."),
            ("Why is a company I know missing?", "The register uses legal names, not brand names. Search for part of the name, or look up the company's registered name on Companies House first."),
            ("Does being on the list mean the company is hiring?", "No. It means the company is allowed to sponsor workers. Check its current vacancies and whether each one offers sponsorship."),
        ]
        out = render(sh, fname, f"UK Visa Sponsors Starting With {short} ({YEAR}): {num(len(chunk))} Licensed Companies" + (f", Page {i} of {parts}" if parts > 1 else ""), f"Official Home Office list dated {date}: {num(len(chunk))} companies from {first[:40]} to {last[:40]} licensed to sponsor UK work visas, with town and rating. Free, updated monthly.",
                     "Official Home Office register", f"UK visa sponsors starting with {short}{part_txt}", f"The register of licensed sponsors, A to Z.", body, faq,
                     [("Home", ""), ("UK visa sponsorship companies", "uk-visa-sponsors.html"), (f"Sponsors: {short}", fn(k, 1))], meta["updated"])
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["updated"], "2026-11-12")
    return letters, len(plan)



UK_NEW = "uk-visa-sponsors-new.html"


def uk_new(sh, sitemap, cities):
    """New on the register since the last refresh (data/uk/changes.json from tools/uk_changes.py)."""
    if not os.path.exists("data/uk/changes.json"):
        return ""
    ch = json.load(open("data/uk/changes.json", encoding="utf-8"))
    routes = ch["routes"]
    sw = routes.index("Skilled Worker")
    add, rem = ch["added"], ch["removed"]
    if not add:
        return ""
    d1, d2 = nice_date(ch["from"]), nice_date(ch["to"])
    mon = MONTHS[int(ch["to"][5:7]) - 1] + " " + ch["to"][:4]
    n_sw = sum(1 for r in add if str(sw) in r[3].split(","))
    towns = collections.Counter(tcase(r[1].lower()) for r in add if r[1].strip())
    top_t = [t for t, _ in towns.most_common(3)]
    where = (" Most are in " + ", ".join(top_t[:-1]) + " and " + top_t[-1] + ".") if len(top_t) > 2 else ""
    ul = lambda lst: '<ul class="spc-list">' + "".join(uk_item_city(r, routes, sw) for r in lst) + "</ul>"
    body = (GD +
            f'          <p class="gd-answer">{num(len(add))} organisations were added to the Home Office register of licensed sponsors between {d1} and {d2}, and {num(n_sw)} of them can sponsor the Skilled Worker visa.{esc(where)} A new licence often means the employer is planning to hire from abroad.</p>\n'
            f'          <p class="sp-switch"><a href="uk-visa-sponsors.html">Search all of the UK</a><a href="canada-lmia-employers.html">Canada</a></p>\n'
            f'          <p class="gd-note"><b>A licence is not a job offer.</b> Being on the register means the employer is allowed to sponsor. It does not mean it is hiring now, or that a particular vacancy comes with sponsorship. Always check the job ad or ask the employer.</p>\n'
            f'          <h2>New licensed sponsors, {esc(d1)} to {esc(d2)}</h2>\n'
            f'          <p>Names are shown as the Home Office lists them, with the town or city the organisation registered. A note in italics shows a rating other than A, or a route other than Skilled Worker.</p>\n'
            f'          {ul(add)}\n' +
            GD_END +
            jobs_block("uk", "visa sponsorship", "", "Live visa sponsorship jobs in the UK", "Check each advert for visa sponsorship before you apply.", "uk-sponsors-new") +
            GD +
            (f'          <h2>No longer on the register ({num(len(rem))})</h2>\n          <p>These names were on the register on {esc(d1)} and are not on it on {esc(d2)}. A licence can end because it was revoked, surrendered or expired, or the organisation changed its name. The register does not say which.</p>\n'
             f'          <details class="spc-all"><summary>Show or hide the list</summary>{ul(rem)}</details>\n' if rem else "") +
            f'          <h2>How to use this list</h2>\n          <ol class="gd-steps">\n'
            f'            <li><b>Look for vacancies on each employer\'s own careers page.</b> New sponsors are often hiring for the roles they got the licence for.</li>\n'
            f'            <li><b>Check the route.</b> For most long-term jobs you need an employer licensed for Skilled Worker.</li>\n'
            f'            <li><b>Confirm on GOV.UK.</b> The register changes every working day. Check the official file before you rely on a name here.</li>\n          </ol>\n'
            f'          {{FAQ}}\n'
            f'          <h2>Sponsors by UK city</h2>\n          {link_list(cities)}\n'
            f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{UK_SRC}" target="_blank" rel="noopener">GOV.UK: Register of licensed sponsors: workers (Home Office)</a></li></ul>\n'
            f'          <p class="gd-src">Contains public sector information licensed under the Open Government Licence v3.0. U Hirable is not connected to the Home Office. We compare the official file at the start of every month and update this page.</p>\n' +
            GD_END)
    faq = [
        (f"Which companies became UK visa sponsors in {mon}?", f"{num(len(add))} organisations joined the Home Office register of licensed sponsors between {d1} and {d2}. They are all listed on this page."),
        ("Does a new sponsor have jobs with sponsorship right now?", "Not necessarily. The register shows who is allowed to sponsor workers. It does not show vacancies, so check each employer's careers page and the job advert."),
        ("How often is this page updated?", "At the start of every month, from the official GOV.UK file. The Home Office itself updates the register every working day."),
    ]
    out = render(sh, UK_NEW, f"New UK Visa Sponsors ({mon}): {num(len(add))} Companies Added",
                 f"{num(len(add))} companies added to the UK register of licensed sponsors between {d1} and {d2}, with their town and visa route. Free, from the official Home Office file.",
                 "New on the official register", f"New UK visa sponsors: {mon}", f"Companies that got a UK sponsor licence between {d1} and {d2}.", body, faq,
                 [("Home", ""), ("UK visa sponsorship companies", "uk-visa-sponsors.html"), ("New sponsors", UK_NEW)], ch["to"], published="2026-11-26")
    open(UK_NEW, "w", encoding="utf-8", newline="\n").write(out)
    sitemap[UK_NEW] = ch["to"]
    print("UK: new sponsors page, %d added, %d removed" % (len(add), len(rem)))
    return (f'<h2>New sponsors this month</h2>\n          <p><a href="{UK_NEW}">{num(len(add))} organisations added to the register between {esc(d1)} and {esc(d2)}</a></p>\n          ')


def build_uk(sitemap):
    meta = json.load(open("data/uk/meta.json", encoding="utf-8"))
    routes = meta["routes"]
    sw = routes.index("Skilled Worker")
    rows = []
    for f in sorted(glob.glob("data/uk/c-*.txt")):
        for l in open(f, encoding="utf-8"):
            p = l.rstrip("\n").split("\t")
            if len(p) >= 4:
                rows.append(p)
    if len(rows) < 50000:
        raise RuntimeError("UK data looks too small: %d rows" % len(rows))
    by_city = collections.defaultdict(list)
    for r in rows:
        by_city[fold(r[1])].append(r)
    sh = shell("uk-visa-sponsors.html")
    date = nice_date(meta["updated"])
    pages = [(c, "uk-visa-sponsors-%s.html" % slug(c)) for c in UK_CITIES]
    done = []
    for city, fname in pages:
        short = "Newcastle" if city.startswith("Newcastle") else city
        lst = []
        for k in UK_ALIAS.get(city.lower(), {city.lower()}):
            lst += by_city.get(k, [])
        lst.sort(key=lambda r: (not r[0][:1].isalpha(), r[0].lower()))
        n = len(lst)
        if n < 100:
            print("UK: skipped %s (%d rows)" % (city, n))
            continue
        has = lambda r, i: str(i) in r[3].split(",")
        n_sw = sum(1 for r in lst if has(r, sw))
        n_a = sum(1 for r in lst if r[2] == "A")
        rc = collections.Counter()
        for r in lst:
            for i in r[3].split(","):
                if i != "":
                    rc[routes[int(i)]] += 1
        route_rows = "".join(f"<tr><td>{esc(k)}</td><td>{num(v)}</td></tr>" for k, v in rc.most_common(8))
        groups, group_counts = "", []
        cap = 60 if n > FULL_LIST_MAX else 40
        for label, pat in []:  # name-based groups removed: the register has no sector field
            rx = re.compile(pat, re.I)
            g = [r for r in lst if r[2] == "A" and has(r, sw) and r[0][:1].isalpha() and rx.search(r[0])]
            if len(g) < 5:
                continue
            group_counts.append((label, len(g)))
            groups += (f'          <h3>{esc(label)} ({num(len(g))})</h3>\n          <ul class="spc-list">' + "".join(uk_item(r, routes, sw) for r in g[:cap]) + "</ul>\n" +
                       (f'          <p class="spc-more">Showing the first {cap} of {num(len(g))}, A to Z. <a href="uk-visa-sponsors.html">Search the full register</a> for the rest.</p>\n' if len(g) > cap else ""))
        if n <= FULL_LIST_MAX:
            full = (f'          <h2>All {num(n)} licensed sponsors in {esc(short)}, A to Z</h2>\n          <p>Every organisation on the register with {esc(short)} as its town or city. Names are shown as the Home Office lists them, which is the legal name and not always the brand name. A note in italics shows a rating other than A, or a route other than Skilled Worker.</p>\n'
                    f'          <details class="spc-all"><summary>Show or hide the full list</summary><ul class="spc-list">' + "".join(uk_item(r, routes, sw) for r in lst) + "</ul></details>\n")
        else:
            full = (f'          <h2>The full list for {esc(short)}</h2>\n          <p>{esc(short)} has {num(n)} licensed sponsors, too many to show on one page. Use the <a href="uk-visa-sponsors.html">register search</a>, choose "Town or city" and type {esc(short)}, or type a company name to check it.</p>\n')
        others = link_list([("All UK sponsors (search)", "uk-visa-sponsors.html")] + [(c, f) for c, f in pages if c != city])
        top_group = max(group_counts, key=lambda x: x[1]) if group_counts else None
        body = (GD +
                f'          <p class="gd-answer">{num(n)} organisations in {esc(short)} hold a Home Office licence to sponsor work visas, and {num(n_sw)} of them are licensed for the Skilled Worker route. This page lists them from the official register dated {date}.</p>\n'
                f'          <p class="sp-switch"><a href="uk-visa-sponsors.html">Search all of the UK</a><a href="canada-lmia-employers.html">Canada</a></p>\n'
                f'          <h2>{esc(short)} sponsors in numbers</h2>\n'
                f'          <div class="gd-tw spc-tw"><table><thead><tr><th>Visa route</th><th>Licensed organisations in {esc(short)}</th></tr></thead><tbody>{route_rows}</tbody></table></div>\n'
                f'          <p>{num(n_a)} of the {num(n)} have an A rating, which is the full licence. An organisation can be licensed for more than one route, so the rows add up to more than the total.</p>\n'
                f'          <p class="gd-note"><b>A licence is not a job offer.</b> Being on the register means the employer is allowed to sponsor. It does not mean it is hiring now, or that a particular vacancy comes with sponsorship. Always check the job ad or ask the employer.</p>\n' +
                GD_END +
                jobs_block("uk", "", short, f"Live jobs in {short}", "Type your job title to see current openings. Check each advert for visa sponsorship before you apply.", "uk-sponsors-city") +
                GD +
                full +
                f'          <h2>How to use this list</h2>\n          <ol class="gd-steps">\n'
                f'            <li><b>Look for vacancies on each employer\'s own careers page.</b></li>\n'
                f'            <li><b>Check the route.</b> For most long-term jobs you need an employer licensed for Skilled Worker.</li>\n'
                f'            <li><b>Check the job too.</b> The job must be eligible and meet the salary rules for the visa, not only the employer.</li>\n'
                f'            <li><b>Confirm on GOV.UK.</b> The register changes often. Check the official file before you rely on a name here.</li>\n          </ol>\n'
                f'          {{FAQ}}\n'
                f'          <h2>Sponsors in other UK cities</h2>\n          {others}\n'
                f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{UK_SRC}" target="_blank" rel="noopener">GOV.UK: Register of licensed sponsors: workers (Home Office)</a></li><li><a href="https://www.gov.uk/skilled-worker-visa" target="_blank" rel="noopener">GOV.UK: Skilled Worker visa</a></li></ul>\n'
                f'          <p class="gd-src">Contains public sector information licensed under the Open Government Licence v3.0. U Hirable is not connected to the Home Office. We refresh this page from the official file at the start of every month, so always confirm on GOV.UK before you rely on it.</p>\n' +
                GD_END)
        faq = [
            (f"How many companies in {short} can sponsor a UK work visa?", f"{num(n)} organisations with {short} as their town or city are on the Home Office register of licensed sponsors dated {date}. {num(n_sw)} of them are licensed for the Skilled Worker route."),
            (f"Does a company on this list have jobs in {short} right now?", "Not necessarily. The register shows who is allowed to sponsor workers. It does not show vacancies, and a licensed employer can advertise jobs that do not come with sponsorship."),
            ("Why can I not find a company I know?", "The register uses legal names, not brand names, and the town is the one the organisation registered with, often its head office. Search the full register by name to check."),
        ]
        title = f"{num(n)} Visa Sponsorship Companies in {short} ({YEAR}): Official List"
        desc = f"Want a sponsored job in {short}? See all {num(n)} employers licensed to sponsor UK work visas ({num(n_sw)} for Skilled Worker), plus live {short} jobs. Home Office list, {date}."
        if short in CTR_TEST:  # 17 Dec 2026 title test: page-one cities with no clicks
            title = f"Visa Sponsorship Jobs {short}: {num(n)} Licensed Employers"
            desc = f"Official Home Office list of {num(n)} {short} employers that can sponsor a UK work visa, updated monthly. See the companies and live {short} jobs. Free."
        out = render(sh, fname, title, desc,
                     "Official Home Office register", f"Visa sponsorship companies in {short}", f"Employers in {short} licensed to sponsor a UK work visa.", body, faq,
                     [("Home", ""), ("UK visa sponsorship companies", "uk-visa-sponsors.html"), (short, fname)], meta["updated"])
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        done.append((short, fname, n))
        sitemap[fname] = max(meta["updated"], "2026-11-12")
    care = uk_care_cities(by_city, routes, sw, meta, sh, sitemap, done)
    sectors = uk_sectors(rows, routes, sw, meta, sh, sitemap, done, care)
    letters, n_az = uk_az(rows, routes, sw, meta, sh, sitemap)
    new_link = uk_new(sh, sitemap, [(c, f) for c, f, n in done])
    browse = (new_link + '<h2>Browse sponsors by city</h2>\n          <p>Full pages for the UK cities with the most licensed sponsors.</p>\n          ' +
              link_list([(f"{c} ({num(n)})", f) for c, f, n in done]) +
              '\n          <h2>Care homes with sponsorship by city</h2>\n          ' + link_list([("All UK care homes and home care", "uk-visa-sponsors-care-homes.html")] + [(f"{c} ({num(n)})", f) for c, f, n in care]) +
              '\n          <h2>The full register, A to Z</h2>\n          ' + link_list(letters))
    print("UK: %d sector pages, %d care-by-city pages, %d A to Z pages" % (len(sectors), len(care), n_az))
    set_browse("uk-visa-sponsors.html", browse, "<h2>How to use the register in your job search</h2>")
    print("UK: %d city pages" % len(done))


# ---------------------------------------------------------------- Canada
PROVS = [("ON", "Ontario"), ("QC", "Quebec"), ("BC", "British Columbia"), ("AB", "Alberta"), ("SK", "Saskatchewan"), ("MB", "Manitoba"),
         ("NS", "Nova Scotia"), ("NB", "New Brunswick"), ("PE", "Prince Edward Island"), ("NL", "Newfoundland and Labrador")]
CA_CITIES = [("Toronto", "ON", ["toronto"]), ("Calgary", "AB", ["calgary"]), ("Edmonton", "AB", ["edmonton"]), ("Mississauga", "ON", ["mississauga"]),
             ("Surrey", "BC", ["surrey"]), ("Vancouver", "BC", ["vancouver"]), ("Brampton", "ON", ["brampton"]), ("Montreal", "QC", ["montreal"]),
             ("Quebec City", "QC", ["quebec", "quebec city", "ville de quebec"]), ("Winnipeg", "MB", ["winnipeg"]), ("Ottawa", "ON", ["ottawa"]),
             ("Abbotsford", "BC", ["abbotsford"]), ("Saskatoon", "SK", ["saskatoon"]), ("Halifax", "NS", ["halifax"]),
             ("Burnaby", "BC", ["burnaby"]), ("Richmond", "BC", ["richmond"]), ("Victoria", "BC", ["victoria"]), ("Laval", "QC", ["laval"]),
             ("Kelowna", "BC", ["kelowna"]), ("Markham", "ON", ["markham"]), ("Oakville", "ON", ["oakville"]), ("London", "ON", ["london"]), ("Regina", "SK", ["regina"]),
             ("North York", "ON", ["north york"]), ("Scarborough", "ON", ["scarborough"]), ("Etobicoke", "ON", ["etobicoke"]), ("Hamilton", "ON", ["hamilton"]),
             ("Vaughan", "ON", ["vaughan"]), ("Burlington", "ON", ["burlington"]), ("Delta", "BC", ["delta"]), ("Langley", "BC", ["langley"]),
             ("Chilliwack", "BC", ["chilliwack"]), ("North Vancouver", "BC", ["north vancouver"]), ("Coquitlam", "BC", ["coquitlam"]),
             ("Lévis", "QC", ["levis"]), ("Sherbrooke", "QC", ["sherbrooke"]), ("Grande Prairie", "AB", ["grande prairie"])]
# (slug, plural label, job-search keyword, words matched in the official occupation title)
CA_JOBS = [
    ("cooks", "cooks and chefs", "cook", ["cooks", "chefs"]),
    ("truck-drivers", "truck drivers", "truck driver", ["transport truck drivers"]),
    ("farm-workers", "farm workers", "farm worker", ["harvesting labourers", "livestock labourers", "nursery and greenhouse labourers", "specialized livestock workers"]),
    ("food-service-supervisors", "food service supervisors", "food service supervisor", ["food service supervisors"]),
    ("caregivers", "caregivers and care aides", "caregiver", ["nurse aides", "home child care providers", "home support workers"]),
    ("carpenters", "carpenters", "carpenter", ["carpenters"]),
    ("welders", "welders", "welder", ["welders"]),
    ("construction-workers", "construction labourers", "construction labourer", ["construction trades helpers and labourers"]),
    ("mechanics", "mechanics", "mechanic", ["automotive service technicians", "heavy-duty equipment mechanics"]),
    ("software-developers", "software developers", "software developer", ["software developers and programmers", "software engineers and designers"]),
    ("administrative-assistants", "administrative assistants", "administrative assistant", ["administrative assistants"]),
    ("early-childhood-educators", "early childhood educators", "early childhood educator", ["early childhood educators"]),
    ("bakers", "bakers", "baker", ["bakers"]),
    ("cleaners", "cleaners", "cleaner", ["light duty cleaners"]),
    ("restaurant-managers", "restaurant and food service managers", "restaurant manager", ["restaurant and food service managers"]),
    ("retail-supervisors", "retail sales supervisors", "retail supervisor", ["retail sales supervisors"]),
    ("accounting-bookkeepers", "accounting technicians and bookkeepers", "bookkeeper", ["accounting technicians and bookkeepers"]),
    ("machinists", "machinists", "machinist", ["machinists and machining"]),
    ("marketing-professionals", "marketing and public relations professionals", "marketing", ["advertising, marketing and public relations"]),
    ("landscaping-workers", "landscaping labourers", "landscaper", ["landscaping and grounds maintenance labourers"]),
    ("drywall-installers", "drywall installers and plasterers", "drywall installer", ["drywall installers"]),
    ("painters", "painters and decorators", "painter", ["painters and decorators"]),
    ("it-specialists", "information systems specialists", "it specialist", ["information systems specialists"]),
    ("kitchen-helpers", "kitchen helpers and food counter attendants", "kitchen helper", ["kitchen helpers"]),
    ("food-processing-workers", "food processing workers", "food processing", ["labourers in food and beverage processing", "fish and seafood plant workers", "labourers in fish and seafood processing"]),
    ("farm-supervisors", "farm supervisors", "farm supervisor", ["agricultural service contractors and farm supervisors"]),
    ("butchers", "butchers and meat cutters", "butcher", ["butchers - retail", "industrial butchers", "meat cutters and fishmongers"]),
    ("retail-managers", "retail and wholesale trade managers", "retail manager", ["retail and wholesale trade managers"]),
    ("hairstylists", "hairstylists, barbers and estheticians", "hairstylist", ["hairstylists and barbers", "estheticians"]),
    ("electricians", "electricians", "electrician", ["electricians (except", "industrial electricians", "electrical mechanics"]),
    ("heavy-equipment-operators", "heavy equipment operators", "heavy equipment operator", ["heavy equipment operators"]),
    ("roofers", "roofers and shinglers", "roofer", ["roofers and shinglers"]),
    ("auto-body-technicians", "auto body technicians", "auto body technician", ["auto body collision"]),
    ("concrete-finishers", "concrete finishers", "concrete finisher", ["concrete finishers"]),
    ("family-doctors", "family doctors", "family physician", ["general practitioners and family physicians"]),
    ("millwrights", "millwrights and industrial mechanics", "millwright", ["construction millwrights and industrial mechanics"]),
    ("installers", "residential and commercial installers", "installer", ["residential and commercial installers"]),
    ("supply-chain-supervisors", "supply chain and logistics supervisors", "logistics supervisor", ["supervisors, supply chain"]),
    ("administrative-officers", "administrative officers", "administrative officer", ["administrative officers"]),
    ("cleaning-supervisors", "cleaning supervisors", "cleaning supervisor", ["cleaning supervisors"]),
]
# official titles whose first words make a poor search keyword
CA_OCC_KW = [("accommodation, travel", "hotel supervisor"), ("computer and information systems managers", "it manager"),
             ("contractors and supervisors, landscaping", "landscaping supervisor"), ("contractors and supervisors", "construction supervisor"),
             ("electrical and electronics engineers", "electrical engineer"), ("landscape and horticulture", "landscaper"),
             ("producers, directors", "producer"), ("specialists in clinical", "physician"), ("supervisors, motor transport", "transport supervisor")]
CA_COMBO_MIN = 80  # a job-in-province page is built only when at least this many employers match
CA_SRC = "https://open.canada.ca/data/en/dataset/90fed587-1364-4f33-a9ee-208181dc0b97"
CA_CAP = 150


def co_link(name):
    """Company name as a link to a web search for its careers page."""
    short = re.sub(r"[.,\s]+$", "", re.sub(r"\b(ltd|ltee|limited|inc|incorporated|corp|corporation|llp|llc)\.?$", "", name.strip(), flags=re.I)).strip() or name
    return (f'<a class="xs-co" href="https://www.google.com/search?q={urllib.parse.quote_plus(short + " careers")}" target="_blank" rel="noopener nofollow" '
            f'title="Look for this company\'s jobs">{esc(name)} <span aria-hidden="true">↗</span></a>')


def ca_table(rows, show_prov):
    body = "".join(f"<tr><td>{co_link(r[0])}</td><td>{esc(r[1] or '-')}{(', ' + esc(r[2])) if show_prov else ''}</td><td>{num(r[3])}</td><td>{esc(r[4])}</td></tr>" for r in rows)
    return ('<p style="margin:0 0 10px;font-size:.95rem"><b>Click a company name</b> to look for its current jobs.</p>\n          '
            '<div class="gd-tw spc-tw"><table class="spc-table"><thead><tr><th>Employer</th><th>' + ("City" if not show_prov else "City, province") +
            '</th><th>Positions approved</th><th>Main occupations approved</th></tr></thead><tbody>' + body + "</tbody></table></div>")


def ca_tail(what):
    return (f'          <p class="gd-note"><b>A past approval is not an open job.</b> This list shows employers that were approved to hire foreign workers in the period above. Some of those jobs are already filled, and an approval does not mean the employer is hiring now.</p>\n')


def ca_end(others_title, others):
    return (f'          <h2>How to use this list</h2>\n          <ol class="gd-steps">\n'
            f'            <li><b>Pick employers that hired for your job.</b> The last column shows the occupations each employer was approved for.</li>\n'
            f'            <li><b>Go to the employer directly.</b> Look for current vacancies on the employer\'s own site or on a job site, and apply there.</li>\n'
            f'            <li><b>Never pay for an LMIA.</b> The employer applies for it and pays the fee. A recruiter who asks you to pay for one is a warning sign.</li>\n          </ol>\n'
            f'          {{FAQ}}\n'
            f'          <h2>{others_title}</h2>\n          {others}\n'
            f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{CA_SRC}" target="_blank" rel="noopener">Open Canada: Temporary Foreign Worker Program, Positive LMIA Employers List (Employment and Social Development Canada)</a></li><li><a href="https://www.canada.ca/en/employment-social-development/services/foreign-workers.html" target="_blank" rel="noopener">Canada.ca: Hire a temporary foreign worker (LMIA)</a></li></ul>\n'
            f'          <p class="gd-src">Contains information licensed under the Open Government Licence – Canada. U Hirable is not connected to the Government of Canada. The official list leaves out employers whose business name is a personal name. We refresh this page from the official files at the start of every month.</p>\n')


CA_TECH = re.compile(r"canada-lmia-employers-(software-developers|it-specialists)")


def build_ca(sitemap):
    meta = json.load(open("data/ca/meta.json", encoding="utf-8"))
    rows = []
    for l in open("data/ca/all.txt", encoding="utf-8"):
        p = l.rstrip("\n").split("\t")
        if len(p) >= 6:
            p[3] = int(p[3])
            rows.append(p)
    if len(rows) < 5000:
        raise RuntimeError("Canada data looks too small: %d rows" % len(rows))
    rows.sort(key=lambda r: (-r[3], r[0].lower()))
    sh = shell("canada-lmia-employers.html")
    period = "%s to %s" % (nice_q(meta["quarters"][0]).split(" to ")[0] + " " + meta["quarters"][0][:4], nice_q(meta["quarters"][-1]).split(" to ")[1])
    pub = nice_date(meta["published"])
    pname = dict(PROVS)
    prov_pages = [(n, "canada-lmia-employers-%s.html" % slug(n), c) for c, n in PROVS]
    city_pages = [(n, "canada-lmia-employers-%s.html" % slug(n), p, keys) for n, p, keys in CA_CITIES]
    job_pages = [(lab, "canada-lmia-employers-%s.html" % s, kw, words) for s, lab, kw, words in CA_JOBS]
    all_links = (lambda skip: link_list([("All of Canada (search)", "canada-lmia-employers.html")] + [(n, f) for n, f, _ in prov_pages if f != skip] +
                                         [(n, f) for n, f, _, _ in city_pages if f != skip] + [(lab.capitalize(), f) for lab, f, _, _ in job_pages if f != skip]))
    switch = '          <p class="sp-switch"><a href="canada-lmia-employers.html">Search all of Canada</a><a href="uk-visa-sponsors.html">United Kingdom</a></p>\n'

    def top_occ(lst, k=10):
        c = collections.Counter()
        for r in lst:
            for o in r[4].split("; "):
                if o:
                    c[o] += 1
        return c.most_common(k)

    def occ_kw(o):
        """Plain job-search keyword for an official occupation title."""
        low = o.lower()
        for _s, _lab, kw, words in CA_JOBS:
            if any(w in low for w in words):
                return kw
        for key, kw in CA_OCC_KW:
            if low.startswith(key):
                return kw
        k = re.sub(r"\(.*?\)", "", o).split(",")[0].split(" and ")[0].strip()
        return re.sub(r"s$", "", k) if not k.lower().endswith("ss") else k

    def occ_link(o):
        # click fills the job title in the live-jobs block on the same page and scrolls to it;
        # the plain link to the search page is the fallback when that block is not there
        kw = occ_kw(o)
        js = ("var q=document.getElementById('cvj-q'),f=document.getElementById('cvj-form');if(q&&f){q.value=this.dataset.q;"
              "f.dispatchEvent(new Event('submit',{cancelable:true}));document.getElementById('cv-jobs').scrollIntoView({behavior:'smooth'});return false}")
        return (f'<a class="xs-co" href="jobs.html?country=Canada&amp;q={urllib.parse.quote_plus(kw)}" data-q="{esc(kw)}" onclick="{js}" title="See open {esc(kw)} jobs">'
                f'{esc(o)} <span aria-hidden="true">↓</span></a>')

    def occ_table(lst, where):
        return ('<div class="gd-tw spc-tw"><table><thead><tr><th>Occupation (click to see open jobs in ' + esc(where) + ')</th><th>Employers approved in ' + esc(where) + '</th></tr></thead><tbody>' +
                "".join(f"<tr><td>{occ_link(o)}</td><td>{num(v)}</td></tr>" for o, v in top_occ(lst)) + "</tbody></table></div>")

    def shown_note(lst):
        return (f'          <p class="spc-more">Showing the {CA_CAP} employers with the most approved positions, out of {num(len(lst))}. <a href="canada-lmia-employers.html">Search the full list</a> for the rest.</p>\n' if len(lst) > CA_CAP else "")

    def job_rows(words):
        lst = [r for r in rows if any(w in r[4].lower() for w in words)]
        pos_of = lambda r: next(i for i, o in enumerate(r[4].split("; ")) if any(w in o.lower() for w in words))
        lst.sort(key=lambda r: (min(pos_of(r), 1), -r[3], r[0].lower()))
        return lst

    combos = []  # (label, job file, keyword, province code, province name, combo file, rows)
    for lab, jf, kw, words in job_pages:
        jl = job_rows(words)
        if len(jl) < 50:
            continue
        for code, pn in PROVS:
            cl = [r for r in jl if r[2] == code]
            if len(cl) >= CA_COMBO_MIN:
                combos.append((lab, jf, kw, code, pn, jf[:-5] + "-" + slug(pn) + ".html", cl))
    combo_by_job, combo_by_prov = collections.defaultdict(list), collections.defaultdict(list)
    for c in combos:
        combo_by_job[c[1]].append(c)
        combo_by_prov[c[3]].append(c)

    n_prov = n_city = n_job = 0
    # provinces
    for name, fname, code in prov_pages:
        lst = [r for r in rows if r[2] == code]
        if len(lst) < 50:
            continue
        pos = sum(r[3] for r in lst)
        cc = collections.Counter(r[1] for r in lst if r[1])
        city_rows = "".join(f"<tr><td>{esc(c)}</td><td>{num(v)}</td></tr>" for c, v in cc.most_common(10))
        occ = top_occ(lst, 3)
        body = (GD +
                f'          <p class="gd-answer">{num(len(lst))} employers in {esc(name)} were approved to hire foreign workers with a positive LMIA from {period}, for {num(pos)} positions in total. This page lists them from the official Government of Canada list published on {pub}.</p>\n' + switch +
                f'          <h2>Jobs employers in {esc(name)} were approved for</h2>\n          {occ_table(lst, name)}\n          <p>The official list gives up to three main occupations for each employer on this page, so an employer can be counted in more than one row.</p>\n'
                f'          <h2>Cities in {esc(name)} with the most LMIA employers</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>City</th><th>Employers approved</th></tr></thead><tbody>{city_rows}</tbody></table></div>\n' +
                ((f'          <h2>LMIA employers in {esc(name)} by job</h2>\n          ' + link_list([(f"{c[0].capitalize()} ({num(len(c[6]))})", c[5]) for c in sorted(combo_by_prov[code], key=lambda c: -len(c[6]))]) + "\n") if combo_by_prov[code] else "") +
                ca_tail(name) + GD_END +
                jobs_block("ca", "", name, f"Live jobs in {name}", "Type your job title to see current openings. Check each advert for whether the employer hires from abroad.", "ca-lmia-prov") + GD +
                f'          <h2>LMIA employers in {esc(name)} with the most approved positions</h2>\n          {ca_table(lst[:CA_CAP], False)}\n' + shown_note(lst) +
                ca_end("LMIA employers in other places and jobs", all_links(fname)) + GD_END)
        faq = [
            (f"How many employers in {name} have a positive LMIA?", f"{num(len(lst))} employers in {name} appear on the official positive LMIA list for {period}, covering {num(pos)} approved positions."),
            (f"Which jobs get the most LMIA approvals in {name}?", "Counting employers, the most common occupations are " + ", ".join(o.lower() for o, _ in occ) + "."),
            ("Does this list show jobs that are open now?", "No. It is a record of past approvals in the last four published quarters. Always check the employer's current vacancies."),
            ("Who pays for the LMIA?", "The employer applies and pays the processing fee. You should not be asked to pay for an LMIA."),
        ]
        out = render(sh, fname, f"LMIA Approved Employers in {name} ({YEAR}): List of {num(len(lst))}",
                     f"List of {num(len(lst))} employers in {name} with a positive LMIA, approved to hire foreign workers. See their jobs and cities, from the official Government of Canada list. Free.",
                     "Official Government of Canada list", f"LMIA employers in {name}", f"Employers in {name} approved to hire foreign workers.", body, faq,
                     [("Home", ""), ("Canada LMIA employers", "canada-lmia-employers.html"), (name, fname)], meta["published"])
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["published"], "2026-11-12")
        n_prov += 1
    # cities
    for name, fname, code, keys in city_pages:
        tname = name + ", " + pname[code] if name in ("London", "Victoria", "Richmond") else name  # same name as a bigger place elsewhere
        lst = [r for r in rows if r[2] == code and fold(r[1]) in keys]
        if len(lst) < 50:
            continue
        pos = sum(r[3] for r in lst)
        occ = top_occ(lst, 3)
        prov_file = "canada-lmia-employers-%s.html" % slug(pname[code])
        body = (GD +
                f'          <p class="gd-answer">{num(len(lst))} employers in {esc(name)}, {esc(pname[code])} were approved to hire foreign workers with a positive LMIA from {period}, for {num(pos)} positions in total. This page lists them from the official Government of Canada list published on {pub}.</p>\n' + switch +
                f'          <h2>Jobs employers in {esc(name)} were approved for</h2>\n          {occ_table(lst, name)}\n          <p>The official list gives up to three main occupations for each employer on this page, so an employer can be counted in more than one row. Employers are listed under the city in their registered address. See also <a href="{prov_file}">all LMIA employers in {esc(pname[code])}</a>.</p>\n' + ca_tail(name) + GD_END +
                jobs_block("ca", "", name, f"Live jobs in {name}", "Type your job title to see current openings. Check each advert for whether the employer hires from abroad.", "ca-lmia-city") + GD +
                f'          <h2>LMIA employers in {esc(name)} with the most approved positions</h2>\n          {ca_table(lst[:CA_CAP], False)}\n' + shown_note(lst) +
                ca_end("LMIA employers in other places and jobs", all_links(fname)) + GD_END)
        faq = [
            (f"How many employers in {name} have a positive LMIA?", f"{num(len(lst))} employers with an address in {name} appear on the official positive LMIA list for {period}, covering {num(pos)} approved positions."),
            (f"Which jobs get the most LMIA approvals in {name}?", "Counting employers, the most common occupations are " + ", ".join(o.lower() for o, _ in occ) + "."),
            ("Does this list show jobs that are open now?", "No. It is a record of past approvals in the last four published quarters. Always check the employer's current vacancies."),
            ("Who pays for the LMIA?", "The employer applies and pays the processing fee. You should not be asked to pay for an LMIA."),
        ]
        out = render(sh, fname, f"LMIA Approved Employers in {tname} ({YEAR}): List of {num(len(lst))}",
                     f"List of {num(len(lst))} employers in {name} with a positive LMIA, approved to hire foreign workers. See their jobs and cities, from the official Government of Canada list. Free.",
                     "Official Government of Canada list", f"LMIA employers in {tname}", f"Employers in {name}, {pname[code]} approved to hire foreign workers.", body, faq,
                     [("Home", ""), ("Canada LMIA employers", "canada-lmia-employers.html"), (name, fname)], meta["published"])
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["published"], "2026-11-12")
        n_city += 1
    # jobs
    for lab, fname, kw, words in job_pages:
        # employers whose first (largest) occupation is this job come first, then by approved positions
        lst = job_rows(words)
        if len(lst) < 50:
            continue
        pc = collections.Counter(r[2] for r in lst)
        prov_rows = "".join(f"<tr><td>{esc(pname.get(c, c))}</td><td>{num(v)}</td></tr>" for c, v in pc.most_common(8))
        top_p = [pname.get(c, c) for c, _ in pc.most_common(3)]
        titles = sorted({o for r in lst for o in r[4].split("; ") if any(w in o.lower() for w in words)})
        body = (GD + vh_block(fname) +
                f'          <p class="gd-answer">{num(len(lst))} employers in Canada were approved to hire foreign {esc(lab)} with a positive LMIA from {period}. Most are in {esc(top_p[0])}, {esc(top_p[1])} and {esc(top_p[2])}. This page lists them from the official Government of Canada list published on {pub}.</p>\n' + switch +
                f'          <h2>Where employers hire foreign {esc(lab)}</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>Province</th><th>Employers approved</th></tr></thead><tbody>{prov_rows}</tbody></table></div>\n'
                f'          <p>An employer is counted here when one of its main approved occupations in the official list is: {esc("; ".join(titles))}.</p>\n' +
                ((f'          <h3>{esc(lab.capitalize())} by province</h3>\n          ' + link_list([(f"{c[4]} ({num(len(c[6]))})", c[5]) for c in combo_by_job[fname]]) + "\n") if combo_by_job[fname] else "") +
                ca_tail(lab) + GD_END +
                jobs_block("ca", kw, "", f"Live {kw} jobs in Canada", "Current openings from our job-search partners. Check each advert for whether the employer hires from abroad.", "ca-lmia-job") + GD +
                f'          <h2>LMIA employers that hired {esc(lab)}</h2>\n          <p>Employers whose main approved occupation is this job come first. The number is the total positions the employer had approved in the period, across all its jobs.</p>\n          {ca_table(lst[:CA_CAP], True)}\n' + shown_note(lst) +
                ca_end("LMIA employers in other jobs and places", all_links(fname)) + GD_END)
        faq = [
            (f"Which employers in Canada hire foreign {lab} with an LMIA?", f"{num(len(lst))} employers on the official positive LMIA list for {period} had {lab} among their main approved occupations. The table on this page shows those with the most approved positions."),
            (f"Which provinces approve the most LMIAs for {lab}?", f"Counting employers, {top_p[0]} comes first, followed by {top_p[1]} and {top_p[2]}."),
            ("Does this list show jobs that are open now?", "No. It is a record of past approvals in the last four published quarters. Always check the employer's current vacancies."),
            ("Who pays for the LMIA?", "The employer applies and pays the processing fee. You should not be asked to pay for an LMIA."),
        ]
        out = render(sh, fname, f"LMIA Jobs in Canada for {lab.title().replace(' And ', ' and ')} ({YEAR})",
                     f"{num(len(lst))} employers in Canada approved to hire foreign {lab} with a positive LMIA, listed by province. From the official Government of Canada list. Free, no sign-up.",
                     "Official Government of Canada list", f"LMIA employers hiring {lab} in Canada", f"Employers approved to hire foreign {lab}.", body, faq,
                     [("Home", ""), ("Canada LMIA employers", "canada-lmia-employers.html"), (lab.capitalize(), fname)], meta["published"])
        if CA_TECH.search(fname):  # tech jobs: the tech partner strip (techstrip.js) above the live jobs
            out = out.replace('<script src="cvjobs.js', '<script src="techstrip.js?v=2"></script>\n  <script src="cvjobs.js', 1)
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["published"], "2026-11-12")
        n_job += 1
    # job in province
    n_combo = 0
    for lab, jf, kw, code, pn, fname, lst in combos:
        cc = collections.Counter(r[1] for r in lst if r[1])
        top_c = [c for c, _ in cc.most_common(3)]
        city_rows = "".join(f"<tr><td>{esc(c)}</td><td>{num(v)}</td></tr>" for c, v in cc.most_common(10))
        pos = sum(r[3] for r in lst)
        prov_file = "canada-lmia-employers-%s.html" % slug(pn)
        where = (" Most are in " + (", ".join(top_c[:-1]) + " and " + top_c[-1] if len(top_c) > 1 else top_c[0]) + ".") if top_c else ""
        others = link_list([(f"All {lab} in Canada", jf), (f"All employers in {pn}", prov_file)] +
                           [(f"{lab.capitalize()} in {c[4]}", c[5]) for c in combo_by_job[jf] if c[5] != fname] +
                           [(f"{c[0].capitalize()} in {pn}", c[5]) for c in combo_by_prov[code] if c[5] != fname])
        body = (GD +
                f'          <p class="gd-answer">{num(len(lst))} employers in {esc(pn)} were approved to hire foreign {esc(lab)} with a positive LMIA from {period}.{esc(where)} This page lists them from the official Government of Canada list published on {pub}.</p>\n' + switch +
                f'          <h2>Cities in {esc(pn)} where employers hire foreign {esc(lab)}</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>City</th><th>Employers approved</th></tr></thead><tbody>{city_rows}</tbody></table></div>\n'
                f'          <p>An employer is counted when {esc(lab)} are among its main approved occupations in the official list. See also <a href="{jf}">{esc(lab)} in all of Canada</a> and <a href="{prov_file}">all LMIA employers in {esc(pn)}</a>.</p>\n' + ca_tail(lab) + GD_END +
                jobs_block("ca", kw, pn, f"Live {kw} jobs in {pn}", "Current openings from our job-search partners. Check each advert for whether the employer hires from abroad.", "ca-lmia-job-prov") + GD +
                f'          <h2>LMIA employers in {esc(pn)} that hired {esc(lab)}</h2>\n          <p>Employers whose main approved occupation is this job come first. The number is the total positions the employer had approved in the period, across all its jobs.</p>\n          {ca_table(lst[:CA_CAP], False)}\n' + shown_note(lst) +
                ca_end("Related LMIA lists", others) + GD_END)
        faq = [
            (f"Which employers in {pn} hire foreign {lab} with an LMIA?", f"{num(len(lst))} employers in {pn} on the official positive LMIA list for {period} had {lab} among their main approved occupations. The table on this page shows those with the most approved positions."),
            (f"Which cities in {pn} have the most LMIA employers for {lab}?", ("Counting employers, the top cities are " + ", ".join(top_c) + ".") if top_c else "The official list does not give a city for these employers."),
            ("Does this list show jobs that are open now?", "No. It is a record of past approvals in the last four published quarters. Always check the employer's current vacancies."),
            ("Who pays for the LMIA?", "The employer applies and pays the processing fee. You should not be asked to pay for an LMIA."),
        ]
        tl = lab.title().replace(" And ", " and ")
        out = render(sh, fname, f"LMIA Jobs for {tl} in {pn} ({YEAR}): {num(len(lst))} Employers",
                     f"List of {num(len(lst))} employers in {pn} approved to hire foreign {lab} with a positive LMIA, with their cities. From the official Government of Canada list. Free, no sign-up.",
                     "Official Government of Canada list", f"LMIA employers hiring {lab} in {pn}", f"Employers in {pn} approved to hire foreign {lab}.", body, faq,
                     [("Home", ""), ("Canada LMIA employers", "canada-lmia-employers.html"), (lab.capitalize(), jf), (pn, fname)], meta["published"])
        if CA_TECH.search(fname):  # tech jobs: the tech partner strip (techstrip.js) above the live jobs
            out = out.replace('<script src="cvjobs.js', '<script src="techstrip.js?v=2"></script>\n  <script src="cvjobs.js', 1)
        open(fname, "w", encoding="utf-8", newline="\n").write(out)
        sitemap[fname] = max(meta["published"], "2026-11-17")
        n_combo += 1
    ex = lambda f: os.path.exists(f)
    browse = ('<h2>Browse LMIA employers</h2>\n          <h3>By province</h3>\n          ' + link_list([(n, f) for n, f, _ in prov_pages if ex(f)]) +
              '\n          <h3>By city</h3>\n          ' + link_list([(n, f) for n, f, _, _ in city_pages if ex(f)]) +
              '\n          <h3>By job</h3>\n          ' + link_list([(lab.capitalize(), f) for lab, f, _, _ in job_pages if ex(f)]) +
              '\n          <h3>By job and province</h3>\n          ' + link_list([(f"{c[0].capitalize()} in {c[4]}", c[5]) for c in combos]))
    set_browse("canada-lmia-employers.html", browse, "<h2>How to use the list in your job search</h2>")
    print("Canada: %d province, %d city, %d job and %d job-in-province pages" % (n_prov, n_city, n_job, n_combo))


# ---------------------------------------------------------------- United States (H-1B)
US_DIR = os.environ.get("US_DIR", "data/us")
US_SRC = "https://www.dol.gov/agencies/eta/foreign-labor/performance"
US_CAP = 150
US_NOTE = ('          <p class="gd-note"><b>A certified LCA is not a visa and not an open job.</b> It is the first step an employer takes before filing an H-1B petition, and it also covers extensions and transfers for people already in the US. '
           'Use the list to find employers that sponsor regularly, then check their current vacancies.</p>\n')
US_FOOT = (f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{US_SRC}" target="_blank" rel="noopener">US Department of Labor, Office of Foreign Labor Certification: LCA disclosure data (H-1B)</a></li><li><a href="https://www.uscis.gov/working-in-the-united-states/h-1b-specialty-occupations" target="_blank" rel="noopener">USCIS: H-1B specialty occupations</a></li></ul>\n'
           f'          <p class="gd-src">Built from public US government data. U Hirable is not connected to the Department of Labor or USCIS. Employer names are grouped as they were filed, so one company can appear under more than one legal name. We refresh this page at the start of every month.</p>\n')


def us_money(v):
    return "$" + num(v) if v else "-"


def us_table(rows, first_col="Employer"):
    body = "".join(f"<tr><td>{esc(r[0])}</td><td>{esc(r[1]) + ', ' + esc(r[2]) if r[1] else '-'}</td><td>{num(r[3])}</td><td>{esc(r[4])}</td><td>{us_money(r[5])}</td></tr>" for r in rows)
    return ('<div class="gd-tw spc-tw"><table class="spc-table"><thead><tr><th>' + first_col + '</th><th>Head office</th><th>Applications certified</th><th>Main job categories</th><th>Median salary offered</th></tr></thead><tbody>' + body + "</tbody></table></div>")


def us_read(name, keyed):
    out = collections.OrderedDict() if keyed else []
    path = os.path.join(US_DIR, name)
    for l in open(path, encoding="utf-8"):
        p = l.rstrip("\n").split("\t")
        if keyed:
            k, p = p[0], p[1:]
        if len(p) < 7:
            continue
        p[3] = int(p[3])
        p[5] = int(p[5]) if p[5] else 0
        if keyed:
            out.setdefault(k, []).append(p)
        else:
            out.append(p)
    return out


def build_us(sitemap):
    meta = json.load(open(os.path.join(US_DIR, "meta.json"), encoding="utf-8"))
    if meta["employers"] < 5000:
        raise RuntimeError("US data looks too small: %d employers" % meta["employers"])
    names = meta["state_names"]
    top, by_state, by_city, by_job = us_read("all-top.txt", False), us_read("by-state.txt", True), us_read("by-city.txt", True), us_read("by-job.txt", True)
    for old in glob.glob("us-h1b-sponsors*.html"):  # cities and jobs in the top lists change, so start clean
        os.remove(old)
    sh = shell("uk-visa-sponsors.html")
    my = lambda iso: "%s %s" % (MONTHS[int(iso[5:7]) - 1], iso[:4])
    period = "%s to %s" % (my(meta["from"]), my(meta["to"]))
    mod = max(meta["built"], "2026-11-12")
    HUB = "us-h1b-sponsors.html"
    state_pages = [(names[s], "us-h1b-sponsors-%s.html" % slug(names[s]), s) for s in sorted(meta["states"], key=lambda s: -meta["states"][s][0]) if s in by_state and meta["states"][s][1] >= 20]
    state_file = {s: f for _, f, s in state_pages}
    city_pages = [(c, st, "us-h1b-sponsors-%s-%s.html" % (slug(c), st.lower()), pos, n) for c, st, pos, n in meta["cities"][:49] if "%s|%s" % (c, st) in by_city and "us-h1b-sponsors-%s-%s.html" % (slug(c), st.lower()) not in state_file.values()]
    job_pages = [(j, "us-h1b-sponsors-%s.html" % slug(j), pos, n, sts) for j, pos, n, sts in meta["jobs"][:34] if j in by_job and slug(j) not in {slug(v) for v in names.values()}]
    pay_link = '<a href="us-h1b-salaries.html">H-1B tech salaries</a>' if os.path.exists(os.path.join(US_DIR, "pay-tech.json")) else ""  # the salary pages, when they are built
    switch = '          <p class="sp-switch"><a href="us-h1b-sponsors.html">Search all US sponsors</a>' + pay_link + '<a href="uk-visa-sponsors.html">United Kingdom</a><a href="canada-lmia-employers.html">Canada</a></p>\n'
    links = lambda skip: (link_list([("All US sponsors (search)", HUB)] + [(n, f) for n, f, _ in state_pages[:20] if f != skip]) +
                          "\n          " + link_list([("%s, %s" % (c, st), f) for c, st, f, _, _ in city_pages[:16] if f != skip]) +
                          "\n          " + link_list([(j, f) for j, f, _, _, _ in job_pages[:14] if f != skip]))
    steps = ('          <h2>How to use this list</h2>\n          <ol class="gd-steps">\n'
             '            <li><b>Target employers that sponsor often.</b> A high number of certified applications means the employer files for foreign workers every year.</li>\n'
             '            <li><b>Match the job category.</b> The table shows the kinds of jobs each employer filed for. Apply where your occupation is on the list.</li>\n'
             '            <li><b>Compare the pay.</b> The median salary is what the employer wrote on its filings. Use it when you negotiate.</li>\n'
             '            <li><b>Apply on the employer\'s careers page</b> and say clearly whether you need H-1B sponsorship or a transfer.</li>\n          </ol>\n'
             '')
    common_faq = [
        ("What is an LCA and how is it linked to the H-1B visa?", "A Labor Condition Application is filed by the employer with the Department of Labor before it can file an H-1B petition. It states the job, the place of work and the pay. A certified LCA does not guarantee a visa."),
        ("Does a company on this list have open jobs now?", "Not necessarily. The data shows past filings, including extensions and transfers for current employees. Check the employer's careers page for current vacancies."),
    ]
    n_pages = 0
    # states
    for name, fname, st in state_pages:
        rows = by_state[st]
        pos, n_emp = meta["states"][st]
        cities = [(c, f, p) for c, s2, f, p, _ in city_pages if s2 == st]
        city_txt = (" The cities with the most filings are " + ", ".join(f'<a href="{f}">{esc(c)}</a>' for c, f, _ in cities[:4]) + ".") if cities else ""
        body = (GD + f'          <p class="gd-answer">{num(n_emp)} employers had Labor Condition Applications certified for H-1B jobs in {esc(name)} from {period}, with {num(pos)} certified applications in total. This page ranks them, from US Department of Labor data.</p>\n' + switch +
                f'          <p>The numbers count certified applications where the place of work is in {esc(name)}, whatever state the employer is based in.{city_txt}</p>\n' + US_NOTE + GD_END +
                jobs_block("us", "", "", "Live jobs in the United States", "Type your job title to see current openings. Check each advert for visa sponsorship before you apply.", "us-h1b-state") + GD +
                f'          <h2>Top H-1B sponsors in {esc(name)}</h2>\n          {us_table(rows[:US_CAP])}\n' +
                (f'          <p class="spc-more">Showing the {US_CAP} employers with the most certified applications in {esc(name)}, out of {num(n_emp)}. <a href="{HUB}">Search all sponsors</a> for the rest.</p>\n' if n_emp > US_CAP else "") +
                steps + '          {FAQ}\n' + f'          <h2>H-1B sponsors in other states, cities and jobs</h2>\n          {links(fname)}\n' + US_FOOT + GD_END)
        faq = [(f"Which companies sponsor H-1B visas in {name}?", f"By certified applications from {period}, the largest are {rows[0][0]}, {rows[1][0]} and {rows[2][0]}. {num(n_emp)} employers filed for jobs in {name} in total.")] + common_faq
        out = render(sh, fname, f"H-1B Visa Sponsors in {name}: Top {min(US_CAP, n_emp)} Employers", f"{num(n_emp)} employers filed for H-1B workers in {name}. See the top sponsors, their job categories and median salaries, from US Department of Labor data.",
                     "US Department of Labor data", f"H-1B visa sponsors in {name}", f"Employers with certified H-1B filings for jobs in {name}, {period}.", body, faq,
                     [("Home", ""), ("US H-1B sponsors", HUB), (name, fname)], mod)
        open(fname, "w", encoding="utf-8", newline="\n").write(out); sitemap[fname] = mod; n_pages += 1
    # cities
    for c, st, fname, pos, n_emp in city_pages:
        rows = by_city["%s|%s" % (c, st)]
        sname = names[st]
        body = (GD + f'          <p class="gd-answer">{num(n_emp)} employers had Labor Condition Applications certified for H-1B jobs in {esc(c)}, {esc(sname)} from {period}, with {num(pos)} certified applications in total. This page ranks them, from US Department of Labor data.</p>\n' + switch +
                f'          <p>The numbers count certified applications where the place of work is {esc(c)}. See also ' + (f'<a href="{state_file[st]}">all H-1B sponsors in {esc(sname)}</a>.' if st in state_file else "the full search.") + '</p>\n' + US_NOTE + GD_END +
                jobs_block("us", "", c, f"Live jobs in {c}", "Type your job title to see current openings. Check each advert for visa sponsorship before you apply.", "us-h1b-city") + GD +
                f'          <h2>Top H-1B sponsors in {esc(c)}</h2>\n          {us_table(rows[:US_CAP])}\n' +
                (f'          <p class="spc-more">Showing the {US_CAP} employers with the most certified applications in {esc(c)}, out of {num(n_emp)}. <a href="{HUB}">Search all sponsors</a> for the rest.</p>\n' if n_emp > US_CAP else "") +
                steps + '          {FAQ}\n' + f'          <h2>H-1B sponsors in other states, cities and jobs</h2>\n          {links(fname)}\n' + US_FOOT + GD_END)
        faq = [(f"Which companies sponsor H-1B visas in {c}?", f"By certified applications from {period}, the largest are {rows[0][0]}, {rows[1][0]} and {rows[2][0]}. {num(n_emp)} employers filed for jobs in {c} in total.")] + common_faq
        out = render(sh, fname, f"H-1B Visa Sponsors in {c}, {st}: Top {min(US_CAP, n_emp)} Employers", f"{num(n_emp)} employers filed for H-1B workers in {c}, {sname}. See the top sponsors, their job categories and median salaries, from US Department of Labor data.",
                     "US Department of Labor data", f"H-1B visa sponsors in {c}, {sname}", f"Employers with certified H-1B filings for jobs in {c}, {period}.", body, faq,
                     [("Home", ""), ("US H-1B sponsors", HUB), ("%s, %s" % (c, st), fname)], mod)
        open(fname, "w", encoding="utf-8", newline="\n").write(out); sitemap[fname] = mod; n_pages += 1
    # jobs
    US_TECH = re.compile(r"Software|^Computer|Data Scientist|Database|Network and Computer|Information Security|Information Technology")
    for j, fname, pos, n_emp, sts in job_pages:
        rows = by_job[j]
        low = j[0].lower() + j[1:]
        st_rows = "".join(f"<tr><td>{('<a href=' + chr(34) + state_file[s] + chr(34) + '>' + esc(names[s]) + '</a>') if s in state_file else esc(names.get(s, s))}</td><td>{num(n)}</td></tr>" for s, n in sts)
        kw = re.split(r",| and |\(", j)[0].strip().lower()
        kw = kw[:-1] if kw.endswith("s") and not kw.endswith("ss") else kw
        body = (GD + f'          <p class="gd-answer">{num(n_emp)} employers had Labor Condition Applications certified for H-1B workers in the job category "{esc(j)}" from {period}, with {num(pos)} certified applications in total. This page ranks them, from US Department of Labor data.</p>\n' + switch +
                f'          <h2>Where the jobs are</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>State</th><th>Applications certified</th></tr></thead><tbody>{st_rows}</tbody></table></div>\n'
                f'          <p>"{esc(j)}" is the official occupation category (SOC title) the employers chose on their filings. Job titles inside it vary.</p>\n' + US_NOTE + GD_END +
                jobs_block("us", kw, "", f"Live {kw} jobs in the United States", "Current openings from our job-search partners. Check each advert for visa sponsorship before you apply.", "us-h1b-job") + GD +
                f'          <h2>Top H-1B sponsors for {esc(low)}</h2>\n          <p>The number is applications certified in this job category. The salary is the employer\'s median across all its H-1B filings.</p>\n          {us_table(rows[:US_CAP])}\n' +
                (f'          <p class="spc-more">Showing the {US_CAP} employers with the most certified applications in this category, out of {num(n_emp)}. <a href="{HUB}">Search all sponsors</a> for the rest.</p>\n' if n_emp > US_CAP else "") +
                steps + '          {FAQ}\n' + f'          <h2>H-1B sponsors in other jobs, states and cities</h2>\n          {links(fname)}\n' + US_FOOT + GD_END)
        faq = [(f"Which companies sponsor H-1B visas for {low}?", f"By certified applications from {period}, the largest are {rows[0][0]}, {rows[1][0]} and {rows[2][0]}. {num(n_emp)} employers filed in this category in total."),
               (f"Which states have the most H-1B jobs for {low}?", "By certified applications, " + ", ".join(names.get(s, s) for s, _ in sts[:3]) + " come first.")] + common_faq
        out = render(sh, fname, f"H-1B Sponsors for {j}: Top {min(US_CAP, n_emp)} Employers", f"{num(n_emp)} employers filed for H-1B {low}. See the top sponsors, where the jobs are and median salaries, from US Department of Labor data.",
                     "US Department of Labor data", f"H-1B sponsors for {low}", f"Employers with certified H-1B filings in this job category, {period}.", body, faq,
                     [("Home", ""), ("US H-1B sponsors", HUB), (j, fname)], mod)
        if US_TECH.search(j):  # tech occupations: the tech partner strip (techstrip.js) above the live jobs
            out = out.replace('<script src="cvjobs.js', '<script src="techstrip.js?v=2"></script>\n  <script src="cvjobs.js', 1)
        open(fname, "w", encoding="utf-8", newline="\n").write(out); sitemap[fname] = mod; n_pages += 1
    # hub with the search
    opts = "".join(f'<option value="{s}">{esc(names[s])}</option>' for s in sorted(names, key=lambda s: names[s]))
    body = (GD + f'          <p class="gd-answer">{num(meta["employers"])} US employers had Labor Condition Applications certified for H-1B workers from {period}, with {num(meta["positions"])} certified applications in total. Search them by company name to see how often an employer sponsors, for which jobs and at what pay.</p>\n'
            '          <p class="sp-switch"><a href="uk-visa-sponsors.html">United Kingdom</a><a href="canada-lmia-employers.html">Canada</a><span class="on">United States</span><a href="ireland-work-permit-companies.html">Ireland</a><a href="netherlands-recognised-sponsors.html">Netherlands</a><a href="denmark-fast-track-certified-companies.html">Denmark</a><a href="australia-labour-agreement-sponsors.html">Australia</a><a href="finland-certified-employers.html">Finland</a></p>\n'
            '          <div class="sp-app" id="sp-app" data-set="us">\n            <div class="sp-bar">\n'
            '              <label class="sp-main"><span>Search employers</span><input id="sp-q" type="search" placeholder="e.g. Google, Deloitte, university" autocomplete="off" disabled></label>\n'
            f'              <label><span>Head office state</span><select id="sp-f"><option value="">All states</option>{opts}</select></label>\n            </div>\n'
            '            <div class="sp-chips" id="sp-chips"></div>\n            <p class="sp-status" id="sp-status" aria-live="polite">Loading the list…</p>\n            <div class="sp-grid" id="sp-list"></div>\n'
            '            <p class="sp-morewrap"><button type="button" class="btn btn-soft" id="sp-more" hidden>Show more</button></p>\n          </div>\n'
            '          <ul class="wi-key">\n            <li><span class="chip gold">Applications certified</span> The employer\'s certified H-1B Labor Condition Applications in the period. It includes extensions and transfers, so it is higher than the number of new hires.</li>\n'
            '            <li><span class="chip">Median salary</span> The middle yearly salary the employer wrote on its filings.</li>\n'
            '            <li><span class="chip pc">Works in</span> The states where most of the employer\'s H-1B jobs are located.</li>\n          </ul>\n' + US_NOTE + GD_END +
            GD +
            '          <!--sp-browse--><h2>Browse H-1B sponsors by state</h2>\n          ' + link_list([(f"{n} ({num(meta['states'][s][1])})", f) for n, f, s in state_pages]) +
            '\n          <h2>Browse by city</h2>\n          ' + link_list([("%s, %s" % (c, st), f) for c, st, f, _, _ in city_pages]) +
            '\n          <h2>Browse by job</h2>\n          ' + link_list([(j, f) for j, f, _, _, _ in job_pages]) +
            ('\n          <h2>H-1B salaries for tech jobs</h2>\n          ' + link_list([("H-1B tech salaries by company, job and level", "us-h1b-salaries.html")]) if pay_link else "") + '<!--/sp-browse-->\n'
            f'          <h2>The 50 largest H-1B sponsors in the US</h2>\n          {us_table(top[:50])}\n' + steps +
            '          {FAQ}\n' + US_FOOT + GD_END +
            jobs_block("us", "", "", "Live jobs in the United States", "Type your job title to see current US openings. Check each advert for visa sponsorship before you apply.", "us-h1b"))
    faq = [("Which companies sponsor the most H-1B visas?", f"By certified Labor Condition Applications from {period}, the largest are {top[0][0]}, {top[1][0]} and {top[2][0]}."),
           ("How do I check if a company sponsors H-1B visas?", "Type the company name into the search on this page. If it appears, it had H-1B applications certified in the last 12 months, and you can see how many and for which job categories.")] + common_faq
    out = render(sh, HUB, f"H-1B Visa Sponsors List: Search {num(meta['employers'])} US Employers", f"Search {num(meta['employers'])} US employers that filed for H-1B workers in the last 12 months. See filings, job categories and median salaries, from Department of Labor data.",
                 "US Department of Labor data", "H-1B visa sponsors list", "US employers that file for H-1B workers, and how often.", body, faq, [("Home", ""), ("US H-1B sponsors", HUB)], mod)
    out = out.replace('<script src="cvjobs.js', '<script src="sponsors.js?v=11"></script>\n  <script src="cvjobs.js', 1)
    open(HUB, "w", encoding="utf-8", newline="\n").write(out); sitemap[HUB] = mod
    print("US: hub + %d state, %d city and %d job pages" % (len(state_pages), len(city_pages), len(job_pages)))



# ---------------------------------------------------------------- US H-1B salary pages for tech jobs (data/us/pay-tech.json)
# One hub, one page per tech job category and one per employer with enough tech filings. Salaries are the yearly base pay
# employers wrote on certified Labor Condition Applications (US Department of Labor). Built only when the data file is there.
PAY_HUB = "us-h1b-salaries.html"
PAY_LV = [("I", "Level I (entry)"), ("II", "Level II (qualified)"), ("III", "Level III (experienced)"), ("IV", "Level IV (fully competent)")]
PAY_NOTE = ('          <p class="gd-note"><b>These are base salaries from official filings, not job offers.</b> Each figure is the yearly pay an employer wrote on a certified '
            'Labor Condition Application for an H-1B worker. Bonuses, stock and benefits are not included, so total pay at large tech companies is often higher.</p>\n')
PAY_LEVELS = ('          <h2>What the wage levels mean</h2>\n          <p>On each filing the employer picks one of four wage levels set by the Department of Labor. '
              'Level I is for entry roles, Level II for qualified workers, Level III for experienced workers and Level IV for fully competent, senior workers. '
              'Some filings use another wage source and carry no level, so the level counts add up to less than the total.</p>\n')


def pay_range(a):
    return f"{us_money(a[2])} to {us_money(a[3])}" if len(a) > 3 and a[2] and a[3] else "-"


def pay_job_name(soc):
    """Short singular name of a job category for titles and sentences. Every category must get its own name:
    "Computer and Information Research Scientists" keeps its whole name (cutting at "and" left just "computer",
    the same as another category), and the R&D / Non R&D versions of one job say so in front."""
    base, _, tail = soc.partition(",")
    variant = {"r&d": "R&D ", "non r&d": "non-R&D "}.get(tail.strip().lower(), "")
    n = base.split("/")[0].strip()
    head, sep, _ = n.partition(" and ")
    if sep and len(head.split()) > 1:  # "Software Quality Assurance Analysts and Testers" -> the first role
        n = head
    n = n[:-1] if n.endswith("s") and not n.endswith("ss") else n
    n = n[0].lower() + n[1:] if not n.startswith(("Information", "Computer", "Software", "Data", "Network")) else n.lower()
    return variant + n


def build_us_pay(sitemap):
    d = json.load(open(os.path.join(US_DIR, "pay-tech.json"), encoding="utf-8"))
    jobs, emps = d["jobs"], d["employers"]
    if len(jobs) < 3 or len(emps) < 20:
        raise RuntimeError("US salary data looks too small: %d jobs, %d employers" % (len(jobs), len(emps)))
    for old in glob.glob("us-h1b-salaries*.html"):
        os.remove(old)
    sh = shell("uk-visa-sponsors.html")
    my = lambda iso: "%s %s" % (MONTHS[int(iso[5:7]) - 1], iso[:4])
    period = "%s to %s" % (my(d["from"]), my(d["to"]))
    mod = max(d["built"], "2026-12-13")
    names = json.load(open(os.path.join(US_DIR, "meta.json"), encoding="utf-8"))["state_names"]
    job_order = sorted(jobs, key=lambda j: -jobs[j]["all"][0])
    job_file = {j: "us-h1b-salaries-%s.html" % slug(j) for j in job_order}
    emp_file, used = {}, set(job_file.values()) | {PAY_HUB}
    for e in emps:
        base = slug(re.sub(r"\b(inc|incorporated|llc|llp|lp|corp|corporation|co|company|ltd|limited|pllc|pc)\b\.?", "", e["name"], flags=re.I)) or slug(e["name"])
        f, i = "us-h1b-salaries-at-%s.html" % base, 2
        while f in used:
            f, i = "us-h1b-salaries-at-%s-%d.html" % (base, i), i + 1
        used.add(f); emp_file[e["name"]] = f
    sponsors_page = lambda j: "us-h1b-sponsors-%s.html" % slug(j)
    TS = '<script src="techstrip.js?v=2"></script>\n  <script src="cvjobs.js'
    # the tech strip goes in; the sponsor-list note and visa-jobs box (visajobs.js) do not belong on salary pages
    finish = lambda o: re.sub(r'\s*<script src="visajobs\.js[^"]*"[^>]*></script>', "", o.replace('<script src="cvjobs.js', TS, 1))
    switch = (f'          <p class="sp-switch"><a href="{PAY_HUB}">All H-1B tech salaries</a><a href="us-h1b-sponsors.html">Search H-1B sponsors</a></p>\n')
    lv_cells = lambda lv: "".join(f"<td>{us_money(lv[k][1]) if k in lv else '-'}</td>" for k, _ in PAY_LV)
    lv_head = "".join(f"<th>{esc(n)}</th>" for _, n in PAY_LV)
    foot = (f'          <h2>Sources</h2><ul class="gd-src"><li><a href="{US_SRC}" target="_blank" rel="noopener">US Department of Labor, Office of Foreign Labor Certification: LCA disclosure data</a>, certified H-1B applications decided {period}.</li></ul>\n'
            f'          <p class="gd-src">Rebuilt from the official files every month. Last built {nice_date(d["built"])}.</p>\n')
    common_faq = [
        ("Where do these salaries come from?", "From Labor Condition Applications that employers file with the US Department of Labor before they sponsor an H-1B worker. The employer must state the yearly pay for the job. The department publishes these filings."),
        ("Do the figures include bonus and stock?", "No. They are base salaries only. Bonuses, stock and benefits are not part of the filing, so total pay can be higher."),
    ]
    top_emp_links = link_list([(e["name"], emp_file[e["name"]]) for e in emps[:24]])
    job_links = link_list([(j, job_file[j]) for j in job_order])
    n_pages = 0
    # one page per job category
    for j in job_order:
        a, fname, low = jobs[j], job_file[j], pay_job_name(j)
        al = a["all"]
        lv_rows = "".join(f"<tr><td>{esc(n)}</td><td>{num(a['lv'][k][0])}</td><td>{us_money(a['lv'][k][1])}</td><td>{pay_range(a['lv'][k])}</td></tr>" for k, n in PAY_LV if k in a["lv"])
        st_rows = "".join(f"<tr><td>{esc(names.get(st, st))}</td><td>{num(n)}</td><td>{us_money(m)}</td></tr>" for st, n, m in a["st"])
        em_rows = "".join(f"<tr><td>{('<a href=' + chr(34) + emp_file[r[0]] + chr(34) + '>' + esc(r[0]) + '</a>') if r[0] in emp_file else esc(r[0])}</td><td>{num(r[1])}</td><td>{us_money(r[2])}</td><td>{pay_range(r[1:5])}</td>{lv_cells(r[5])}</tr>" for r in a["emp"])
        best = max((r for r in a["emp"] if r[1] >= 20), key=lambda r: r[2], default=a["emp"][0])
        body = (GD + f'          <p class="gd-answer">The median base salary on certified H-1B filings for {esc(low)}s is {us_money(al[1])} a year. The middle half of filings pay {pay_range(al)}. '
                f'This comes from {num(al[0])} filings decided {period}, from US Department of Labor data.</p>\n' + switch +
                f'          <h2>{esc(tcase(low))} salary by wage level</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>Wage level</th><th>Filings</th><th>Median salary</th><th>Middle half</th></tr></thead><tbody>{lv_rows}</tbody></table></div>\n' +
                PAY_NOTE + GD_END +
                jobs_block("us", low, "", f"Live {low} jobs in the United States", "Current openings from our job-search partners. Check each advert for visa sponsorship before you apply.", "us-h1b-pay-job") + GD +
                f'          <h2>{esc(tcase(low))} salary by company</h2>\n          <p>The {len(a["emp"])} employers with the most filings in this category. Open a company to see all its tech salaries.</p>\n'
                f'          <div class="gd-tw spc-tw"><table class="spc-table"><thead><tr><th>Employer</th><th>Filings</th><th>Median salary</th><th>Middle half</th>{lv_head}</tr></thead><tbody>{em_rows}</tbody></table></div>\n'
                f'          <h2>{esc(tcase(low))} salary by state</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>State</th><th>Filings</th><th>Median salary</th></tr></thead><tbody>{st_rows}</tbody></table></div>\n' +
                PAY_LEVELS + '          {FAQ}\n' +
                (f'          <p>See also: <a href="{sponsors_page(j)}">companies that sponsor H-1B visas for {esc(low)}s</a>.</p>\n' if os.path.exists(sponsors_page(j)) else "") +
                f'          <h2>H-1B salaries for other tech jobs</h2>\n          {link_list([(x, job_file[x]) for x in job_order if x != j])}\n'
                f'          <h2>H-1B salaries by company</h2>\n          {top_emp_links}\n' + foot + GD_END)
        faq = [(f"What is the H-1B salary for a {low}?", f"The median base salary on certified filings is {us_money(al[1])} a year, and the middle half of filings pay {pay_range(al)}, based on {num(al[0])} filings from {period}."),
               (f"Which company pays {low}s the most on H-1B filings?", f"Among employers with at least 20 filings in this category, {best[0]} has the highest median at {us_money(best[2])} a year.")] + common_faq
        out = render(sh, fname, f"H-1B {tcase(low)} Salary ({YEAR}): By Company, Level and State", f"Median H-1B base salary for {low}s: {us_money(al[1])} a year. See pay by company, wage level and state, from {num(al[0])} US Department of Labor filings.",
                     "US Department of Labor data", f"H-1B {low} salaries", f"Base pay on certified H-1B filings, {period}.", body, faq,
                     [("Home", ""), ("H-1B tech salaries", PAY_HUB), (j, fname)], mod, published="2026-12-13")
        out = finish(out)
        open(fname, "w", encoding="utf-8", newline="\n").write(out); sitemap[fname] = mod; n_pages += 1
    # one page per employer
    for e in emps:
        fname, al, nm = emp_file[e["name"]], e["all"], e["name"]
        soc_rows = "".join(f"<tr><td>{('<a href=' + chr(34) + job_file[r[0]] + chr(34) + '>' + esc(r[0]) + '</a>') if r[0] in job_file else esc(r[0])}</td><td>{num(r[1])}</td><td>{us_money(r[2])}</td><td>{pay_range(r[1:5])}</td>{lv_cells(r[5])}</tr>" for r in e["soc"])
        ti_rows = "".join(f"<tr><td>{esc(t)}</td><td>{num(n)}</td><td>{us_money(m)}</td></tr>" for t, n, m in e["ti"])
        st_rows = "".join(f"<tr><td>{esc(names.get(st, st))}</td><td>{num(n)}</td><td>{us_money(m)}</td></tr>" for st, n, m in e["st"])
        main_soc = e["soc"][0] if e["soc"] else None
        kw = pay_job_name(main_soc[0]) if main_soc else "software developer"
        hq = f" (head office: {esc(e['city'])}, {esc(e['state'])})" if e["city"] else ""
        body = (GD + f'          <p class="gd-answer">{esc(nm)}{hq} had {num(e["n"])} H-1B filings certified for tech jobs from {period}. The median base salary on them is {us_money(al[1])} a year, '
                f'and the middle half pay {pay_range(al)}. Figures are from US Department of Labor data.</p>\n' + switch +
                f'          <h2>{esc(nm)} H-1B salaries by job category</h2>\n'
                f'          <div class="gd-tw spc-tw"><table class="spc-table"><thead><tr><th>Job category</th><th>Filings</th><th>Median salary</th><th>Middle half</th>{lv_head}</tr></thead><tbody>{soc_rows}</tbody></table></div>\n' +
                (f'          <h2>Most common job titles at {esc(nm)}</h2>\n          <p>Titles exactly as the employer wrote them on its filings.</p>\n'
                 f'          <div class="gd-tw spc-tw"><table><thead><tr><th>Job title</th><th>Filings</th><th>Median salary</th></tr></thead><tbody>{ti_rows}</tbody></table></div>\n' if ti_rows else "") +
                PAY_NOTE + GD_END +
                jobs_block("us", kw, "", f"Live {kw} jobs in the United States", "Current openings from our job-search partners. Check each advert for visa sponsorship before you apply.", "us-h1b-pay-emp") + GD +
                (f'          <h2>Where {esc(nm)} files for tech workers</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>State</th><th>Filings</th><th>Median salary</th></tr></thead><tbody>{st_rows}</tbody></table></div>\n' if st_rows else "") +
                PAY_LEVELS + '          {FAQ}\n' +
                f'          <h2>H-1B salaries at other companies</h2>\n          {link_list([(x["name"], emp_file[x["name"]]) for x in emps[:25] if x["name"] != nm][:24])}\n'
                f'          <h2>H-1B salaries by tech job</h2>\n          {job_links}\n' + foot + GD_END)
        faq = [(f"How much does {nm} pay H-1B workers in tech jobs?", f"The median base salary on its certified filings is {us_money(al[1])} a year, and the middle half pay {pay_range(al)}, based on {num(e['n'])} filings from {period}.")]
        if main_soc:
            faq.append((f"What is the {pay_job_name(main_soc[0])} salary at {nm}?", f"For the category {main_soc[0]}, the median base salary on its filings is {us_money(main_soc[2])} a year, from {num(main_soc[1])} filings."))
        faq += [(f"Does {nm} sponsor H-1B visas?", f"It had {num(e['n'])} Labor Condition Applications certified for tech jobs in this period. A certified application is a step before an H-1B petition and does not mean a job is open now.")] + common_faq
        out = render(sh, fname, f"{nm} H-1B Salaries ({YEAR}): Tech Pay by Job and Level", f"{nm} H-1B base salaries: median {us_money(al[1])} a year across {num(e['n'])} tech filings. See pay by job category, level, title and state, from Department of Labor data.",
                     "US Department of Labor data", f"H-1B salaries at {nm}", f"Base pay on certified H-1B filings for tech jobs, {period}.", body, faq,
                     [("Home", ""), ("H-1B tech salaries", PAY_HUB), (nm, fname)], mod, published="2026-12-13")
        out = finish(out)
        open(fname, "w", encoding="utf-8", newline="\n").write(out); sitemap[fname] = mod; n_pages += 1
    # hub
    jr = "".join(f"<tr><td><a href=\"{job_file[j]}\">{esc(j)}</a></td><td>{num(jobs[j]['all'][0])}</td><td>{us_money(jobs[j]['all'][1])}</td><td>{pay_range(jobs[j]['all'])}</td></tr>" for j in job_order)
    er = "".join(f"<tr><td><a href=\"{emp_file[e['name']]}\">{esc(e['name'])}</a></td><td>{esc(e['city']) + ', ' + esc(e['state']) if e['city'] else '-'}</td><td>{num(e['n'])}</td><td>{us_money(e['all'][1])}</td><td>{pay_range(e['all'])}</td></tr>" for e in emps)
    body = (GD + f'          <p class="gd-answer">Real base salaries for tech jobs from {num(sum(jobs[j]["all"][0] for j in jobs))} certified H-1B filings, {period}. Pick a job or a company to see pay by wage level, job title and state.</p>\n'
            '          <p class="sp-switch"><a href="us-h1b-sponsors.html">Search H-1B sponsors</a></p>\n'
            f'          <h2>H-1B salaries by tech job</h2>\n          <div class="gd-tw spc-tw"><table><thead><tr><th>Job category</th><th>Filings</th><th>Median salary</th><th>Middle half</th></tr></thead><tbody>{jr}</tbody></table></div>\n' +
            PAY_NOTE + GD_END +
            jobs_block("us", "software developer", "", "Live software developer jobs in the United States", "Current openings from our job-search partners. Check each advert for visa sponsorship before you apply.", "us-h1b-pay") + GD +
            f'          <h2>H-1B salaries by company</h2>\n          <p>The {len(emps)} employers with the most tech filings.</p>\n'
            f'          <div class="gd-tw spc-tw"><table class="spc-table"><thead><tr><th>Employer</th><th>Head office</th><th>Tech filings</th><th>Median salary</th><th>Middle half</th></tr></thead><tbody>{er}</tbody></table></div>\n' +
            PAY_LEVELS + '          {FAQ}\n' + foot + GD_END)
    out = render(sh, PAY_HUB, f"H-1B Tech Salaries ({YEAR}): By Company, Job and Level", f"Base salaries for software and data jobs from certified H-1B filings. Compare {len(emps)} companies and {len(jobs)} tech jobs by wage level, from US Department of Labor data.",
                 "US Department of Labor data", "H-1B tech salaries", f"What US employers wrote as base pay on certified H-1B filings, {period}.", body, common_faq,
                 [("Home", ""), ("H-1B tech salaries", PAY_HUB)], mod, published="2026-12-13")
    out = finish(out)
    open(PAY_HUB, "w", encoding="utf-8", newline="\n").write(out); sitemap[PAY_HUB] = mod
    print("US salaries: hub + %d job and employer pages" % n_pages)


# ---------------------------------------------------------------- VanHack referral card (tech job pages only)
LEAF='m-90 2030 45-863a95 95 0 0 0-111-98l-859 151 116-320a65 65 0 0 0-20-73l-941-762 212-99a65 65 0 0 0 34-79l-186-572 542 115a65 65 0 0 0 73-38l105-247 423 454a65 65 0 0 0 111-57l-204-1052 327 189a65 65 0 0 0 91-27l332-652 332 652a65 65 0 0 0 91 27l327-189-204 1052a65 65 0 0 0 111 57l423-454 105 247a65 65 0 0 0 73 38l542-115-186 572a65 65 0 0 0 34 79l212 99-941 762a65 65 0 0 0-20 73l116 320-859-151a95 95 0 0 0-111 98l45 863z'
PLANE='M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z'
LINK='https://app.vanhack.com/referral/welcome/552580a4-1aff-4545-9a70-f7bbd4ccca4b'
def _vh_card(title, extra=''):
    art=('<svg viewBox="0 0 150 100" width="150" height="100" aria-hidden="true" style="position:relative;flex:none">'
         '<path d="M10 92 C40 88 70 70 92 42" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="2 8" stroke-linecap="round"/>'
         f'<g transform="translate(78 30) rotate(40) scale(1.55)"><path fill="#fff" d="{PLANE}"/></g>'
         '<g transform="translate(96 8)"><rect x="-2" y="-2" width="54" height="31" rx="5" fill="#fff"/><rect width="50" height="27" rx="3" fill="#fff"/>'
         '<rect width="12.5" height="27" fill="#d52b1e"/><rect x="37.5" width="12.5" height="27" fill="#d52b1e"/>'
         f'<svg x="16" y="4.5" width="18" height="18" viewBox="-2015 -2000 4030 4030"><path fill="#d52b1e" d="{LEAF}"/></svg>'
         '<rect x="-1" y="27" width="2.5" height="62" rx="1" fill="#fff"/></g></svg>')
    bg=(f'<svg aria-hidden="true" viewBox="-2015 -2000 4030 4030" style="position:absolute;right:-40px;top:50%;transform:translateY(-50%);width:300px;height:300px;opacity:.12;pointer-events:none"><path fill="#fff" d="{LEAF}"/></svg>')
    return (f'<div class="vh-card" style="position:relative;overflow:hidden;{extra}display:flex;align-items:center;gap:20px;flex-wrap:wrap;'
            'background:linear-gradient(120deg,#e63426,#b3161b);border:3px solid #ffc93c;border-radius:20px;padding:20px 24px">'
            f'{bg}{art}<div style="position:relative;flex:1;min-width:230px">'
            f'<p style="margin:0 0 8px;font-weight:800;font-size:1.25rem;color:#fff">{title}</p>'
            '<p style="margin:0;color:#fff;font-size:1rem;line-height:1.55;font-weight:700">VanHack matches tech professionals with Canadian companies that sponsor work permits, and handles the visa process. Free for job seekers.</p></div>'
            f'<a href="{LINK}" target="_blank" rel="noopener sponsored" style="position:relative;white-space:nowrap;background:#ffc93c;color:#0b0b14;font-weight:800;text-decoration:none;padding:13px 22px;border-radius:14px;box-shadow:0 5px 0 #c99a14">Join VanHack</a></div>')

VH_PAGES = {}  # VanHack card removed from LMIA pages (Nov 2026): no relocation jobs on VanHack
def vh_block(fname):
    return ("          " + _vh_card(VH_PAGES[fname], "margin:0 0 26px;") + "\n") if fname in VH_PAGES else ""

# ---------------------------------------------------------------- hub block + sitemap
def set_browse(hub, block, before):
    s = open(hub, encoding="utf-8").read()
    new = "<!--sp-browse-->" + block + "<!--/sp-browse-->"
    if "<!--sp-browse-->" in s:
        s = re.sub(r"<!--sp-browse-->.*?<!--/sp-browse-->", lambda m: new, s, flags=re.S)
    elif before in s:
        s = s.replace(before, new + "\n          " + before, 1)
    else:
        print("hub %s: place for the browse block not found" % hub)
        return
    open(hub, "w", encoding="utf-8", newline="\n").write(s)


def update_sitemap(pages):
    s = open("sitemap.xml", encoding="utf-8").read()
    s = "".join(l for l in s.splitlines(True) if not (m := re.search(r"<loc>" + re.escape(SITE) + r"((?:uk-visa-sponsors-az-|us-h1b-sponsors|us-h1b-salaries)[^<]+)</loc>", l)) or os.path.exists(m.group(1)))
    for fname, date in sorted(pages.items()):
        loc = SITE + fname
        line = f"  <url><loc>{loc}</loc><lastmod>{date}</lastmod><priority>0.7</priority></url>"
        rx = re.compile(r"  <url><loc>" + re.escape(loc) + r"</loc>.*?</url>")
        if rx.search(s):
            s = rx.sub(lambda m: line, s)
        else:
            s = s.replace("</urlset>", line + "\n</urlset>")
    open("sitemap.xml", "w", encoding="utf-8", newline="\n").write(s)
    if os.path.exists("sitemap-pages.xml"):  # same list under a second name (Search Console could not read the first)
        open("sitemap-pages.xml", "w", encoding="utf-8", newline="\n").write(s)


failed, sm = 0, {}
builders = (build_uk, build_ca) + ((build_us,) if os.path.exists(os.path.join(US_DIR, "meta.json")) else ())
builders += (build_us_pay,) if os.path.exists(os.path.join(US_DIR, "pay-tech.json")) else ()
for fn in builders:
    try:
        fn(sm)
    except Exception as e:  # keep the other country's pages
        failed += 1
        print("SKIPPED %s: %r" % (fn.__name__, e))
if sm:
    update_sitemap(sm)
sys.exit(1 if failed == len(builders) else 0)
