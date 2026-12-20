# "<Role> jobs in <City>" pages for Australia and the United States (added 11 Dec 2026).
# Why: WhatJobs pays only for clicks from inside the job's country. The pages that bring valid clicks are pages for one
# kind of job in one place, read by people who live there (Aged Care in Australia, care homes in UK towns).
# Which (role, city) pairs get a page: measured against the live WhatJobs feed on 11 Dec 2026; a page is built only when
# the first page of results for that role and city had at least 10 adverts and at least 4 titles matching the role.
# The page shell (menu, footer, scripts) is copied from driver-jobs-in-cairo.html. Live jobs come from pagejobs.js
# (data-q / data-cc / data-l). Facts in the "Before you apply" box come from the official pages linked next to them.
import html, json, re, os, sys
esc = html.escape
SITE = "https://uhirable.com/"
PUBLISHED = "2026-12-11"
T = open("driver-jobs-in-cairo.html", encoding="utf-8").read()
PAIRS = json.load(open("tools/city_job_pairs.json", encoding="utf-8"))  # {"au|aged-care|Sydney": [count, matching, ...]}

COUNTRY = {"au": ("Australia", "Australia"), "us": ("United States", "the United States"), "ca": ("Canada", "Canada")}
STATE = {  # city -> state shown on the page
    "au": {"Sydney": "NSW", "Melbourne": "VIC", "Brisbane": "QLD", "Perth": "WA", "Adelaide": "SA", "Gold Coast": "QLD", "Canberra": "ACT",
           "Newcastle": "NSW", "Hobart": "TAS", "Darwin": "NT", "Geelong": "VIC", "Townsville": "QLD", "Wollongong": "NSW", "Sunshine Coast": "QLD",
           "Cairns": "QLD", "Toowoomba": "QLD", "Ballarat": "VIC", "Bendigo": "VIC",
           "Mildura": "VIC", "Swan Hill": "VIC", "Griffith": "NSW", "Orange": "NSW", "Wagga Wagga": "NSW", "Coffs Harbour": "NSW"},
    "ca": {"Toronto": "ON", "Mississauga": "ON", "Brampton": "ON", "Hamilton": "ON", "Ottawa": "ON", "Montreal": "QC", "Quebec City": "QC",
           "Vancouver": "BC", "Surrey": "BC", "Kelowna": "BC", "Calgary": "AB", "Edmonton": "AB", "Winnipeg": "MB", "Saskatoon": "SK",
           "Regina": "SK", "Halifax": "NS"},
    "us": {"Houston": "TX", "Dallas": "TX", "Chicago": "IL", "Phoenix": "AZ", "Atlanta": "GA", "Los Angeles": "CA", "New York": "NY",
           "Philadelphia": "PA", "San Antonio": "TX", "Charlotte": "NC", "Columbus": "OH", "Indianapolis": "IN", "Jacksonville": "FL",
           "Memphis": "TN", "Las Vegas": "NV", "Denver": "CO", "Nashville": "TN", "Orlando": "FL", "Fort Worth": "TX", "Austin": "TX"},
}
AU_AGED = ('Every aged care worker in Australia needs either a police certificate that is no more than 3 years old and does not record certain offences, '
           'or an NDIS Worker Screening Check. If you have the NDIS check, you do not also need a police certificate.',
           "https://www.health.gov.au/topics/aged-care-workforce/screening-requirements", "Department of Health: screening requirements for the aged care workforce")
AU_NDIS = ('Workers in risk-assessed roles at registered NDIS providers need an NDIS Worker Screening Check. You apply to the worker screening unit in your '
           'state or territory, and a clearance is valid for up to 5 years.',
           "https://www.ndiscommission.gov.au/workers/worker-screening", "NDIS Quality and Safeguards Commission: worker screening")
AU_RN = ('To work as a registered nurse in Australia you must be registered with the Nursing and Midwifery Board of Australia through Ahpra. '
         'Nurses trained overseas apply to Ahpra before they can work.',
         "https://www.nursingmidwiferyboard.gov.au/registration-and-endorsement.aspx", "Nursing and Midwifery Board of Australia: registration")
US_CDL = ('Driving a truck over 26,001 lbs needs a Commercial Driver\'s License (CDL). Since 7 February 2022, anyone getting a Class A or Class B CDL '
          'for the first time must first finish Entry-Level Driver Training with a provider on the FMCSA Training Provider Registry.',
          "https://www.fmcsa.dot.gov/registration/commercial-drivers-license/drivers", "FMCSA: Commercial Driver's License")
ROLES = {
    "au": {"aged-care": ("aged care", "Aged Care", "aged care", AU_AGED),
           "disability-support-worker": ("disability support worker", "Disability Support Worker", "disability support", AU_NDIS),
           "registered-nurse": ("registered nurse", "Registered Nurse", "registered nurse", AU_RN),
           "assistant-in-nursing": ("assistant in nursing", "Assistant in Nursing", "assistant in nursing", AU_AGED),
           "support-worker": ("support worker", "Support Worker", "support worker", AU_NDIS),
           # 20 Dec 2026: farm and harvest work, for visitors of the horticulture labour agreement page.
           "farm-harvest": ("harvest", "Farm and Harvest", "farm and harvest", None)},
    # 20 Dec 2026: Canada, the occupations most read on the LMIA pages (caregivers, truck drivers, hairstylists).
    "ca": {"caregiver": ("caregiver", "Caregiver", "caregiver", None),
           "truck-driver": ("truck driver", "Truck Driver", "truck driver", None),
           "hairstylist": ("hairstylist", "Hairstylist", "hairstylist", None)},
    "us": {"cdl-truck-driver": ("CDL truck driver", "CDL Truck Driver", "CDL truck driver", US_CDL),
           "warehouse": ("warehouse", "Warehouse", "warehouse", None),
           "delivery-driver": ("delivery driver", "Delivery Driver", "delivery driver", None),
           "forklift-operator": ("forklift", "Forklift Operator", "forklift operator", None),
           "cna": ("CNA", "CNA", "CNA (certified nursing assistant)", None),
           "home-health-aide": ("home health aide", "Home Health Aide", "home health aide", None),
           "caregiver": ("caregiver", "Caregiver", "caregiver", None),
           "registered-nurse": ("registered nurse", "Registered Nurse", "registered nurse", None),
           "medical-assistant": ("medical assistant", "Medical Assistant", "medical assistant", None),
           "customer-service": ("customer service", "Customer Service", "customer service", None)},
}
SPONSOR = {  # (country, role) -> the official sponsor list for the same job (20 Dec 2026)
    ("ca", "caregiver"): ("canada-lmia-employers-caregivers", "Employers in Canada with a positive LMIA for caregivers"),
    ("ca", "truck-driver"): ("canada-lmia-employers-truck-drivers", "Employers in Canada with a positive LMIA for truck drivers"),
    ("ca", "hairstylist"): ("canada-lmia-employers-hairstylists", "Employers in Canada with a positive LMIA for hairstylists"),
    ("au", "farm-harvest"): ("australia-labour-agreements-horticulture", "Australian employers with a horticulture labour agreement"),
}
slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

built = {}
for key, v in PAIRS.items():
    cc, role, city = key.split("|")
    if not (isinstance(v, list) and v[0] >= 10 and v[1] >= 4):
        continue
    built.setdefault((cc, role), []).append(city)

pages = {}
for (cc, role), cities in sorted(built.items()):
    q, name, plain, fact = ROLES[cc][role]
    cname, cthe = COUNTRY[cc]
    for city in cities:
        st = STATE[cc][city]
        fname = f"{role}-jobs-in-{slug(city)}.html"
        title = f"{name} Jobs in {city}, {st}: Live Openings Updated Daily"
        desc = f"Live {plain} jobs in {city}, {st}, collected from hundreds of job sites and updated daily. Every card opens the original ad. Free, no sign-up."
        p = T.replace("https://uhirable.com/driver-jobs-in-cairo", SITE + fname[:-5])
        p = re.sub(r"<title>.*?</title>", lambda m: f"<title>{esc(title)}</title>", p, 1, flags=re.S)
        p = re.sub(r'<meta name="description" content="[^"]*">', lambda m: f'<meta name="description" content="{esc(desc)}">', p, 1)
        p = re.sub(r'<meta property="og:title" content="[^"]*">', lambda m: f'<meta property="og:title" content="{esc(title)}">', p, 1)
        p = re.sub(r'<meta property="og:description" content="[^"]*">', lambda m: f'<meta property="og:description" content="{esc(desc)}">', p, 1)
        p = p.replace("https://uhirable.com/og-jobs-egypt.png", "https://uhirable.com/og-image.png")
        if (cc, role) in SPONSOR:  # 20 Dec 2026 (Amel): hidden from Google only; Bing and ChatGPT still read them
            p = p.replace('<meta name="description"', '<meta name="googlebot" content="noindex, follow">\n  <meta name="description"', 1)
        p = re.sub(r'\s*<script type="application/ld\+json" id="ld-list">.*?</script>', "", p, 1, flags=re.S)
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": "WebPage", "name": title, "description": desc, "url": SITE + fname[:-5], "datePublished": PUBLISHED, "isPartOf": {"@type": "WebSite", "name": "U Hirable", "url": SITE}},
            {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Search Jobs", "item": SITE + "jobs"},
                                                             {"@type": "ListItem", "position": 2, "name": f"Jobs in {cname}", "item": SITE + "jobs?country=" + cname.replace(" ", "+")},
                                                             {"@type": "ListItem", "position": 3, "name": f"{name} jobs in {city}", "item": SITE + fname[:-5]}]}]}
        p = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>", p, 1, flags=re.S)
        same_role = "".join(f'<a href="/{role}-jobs-in-{slug(c)}">{esc(c)}</a>' for c in cities if c != city)
        same_city = "".join(f'<a href="/{r}-jobs-in-{slug(city)}">{esc(ROLES[cc][r][1])}</a>' for (c2, r), cs in sorted(built.items()) if c2 == cc and r != role and city in cs)
        fact_html = (f'<div class="gd-note"><b>Before you apply.</b> {esc(fact[0])} <a href="{fact[1]}" target="_blank" rel="noopener">{esc(fact[2])}</a></div>' if fact else "")
        if (cc, role) in SPONSOR:
            fact_html += f'<div class="gd-note"><b>Looking for visa sponsorship?</b> <a href="/{SPONSOR[(cc, role)][0]}">{esc(SPONSOR[(cc, role)][1])}</a></div>'
        if os.path.exists(fname) and not os.environ.get("REBUILD"):
            pages[fname[:-5]] = (title, desc, cc, name, city)
            continue  # 20 Dec 2026: pages already on the site keep their later edits; REBUILD=1 rewrites them
        main = f'''<main>
    <section class="page-hero">
      <div class="container jh-in pj-hero">
        <div>
          <nav class="pj-crumb" aria-label="Breadcrumb"><a href="/jobs">Search Jobs</a> › <a href="/jobs?country={esc(cname).replace(" ", "+")}">Jobs in {esc(cname)}</a> › <span>{esc(name)} in {esc(city)}</span></nav>
          <h1>{esc(name)} jobs in <span class="hl">{esc(city)}</span></h1>
          <p><b class="pj-count">…</b> live {esc(plain)} openings in and around {esc(city)}, {esc(st)} right now, collected from hundreds of job sites and updated daily. Every card opens the original ad.</p>
          <form class="filters jh-filters pj-form" action="/jobs" method="get"><input type="hidden" name="country" value="{esc(cname)}"><label>Search another role in {esc(city)}<input type="search" name="q" placeholder="e.g. {esc(name)}"></label><button class="btn btn-gold" type="submit">Search →</button></form>
        </div>
        <div class="pj-facts">
          <div><small>Where</small><b>{esc(city)}, {esc(st)}</b><span>{esc(cname)}</span></div>
          <div><small>Updated</small><b>Every day</b><span>from hundreds of job sites</span></div>
          <div><small>Cost</small><b>Free, no sign-up</b><span>you apply on the employer's or job site's own page</span></div>
        </div>
      </div>
    </section>

    <section class="container pj-body">
      {fact_html}
      <div class="js-bar" id="pj-status">Loading live jobs…</div>
      <div id="pj-list" class="jobs-list" data-q="{esc(q)}" data-cc="{cc}" data-l="{esc(city)}" data-country="{esc(city)}"></div>
      <div class="js-more" id="pj-more" hidden><button class="btn btn-soft" id="pj-next">Load more jobs</button></div>

      <article class="topic-faq pj-text">
        <h2>How to apply for {esc(plain)} jobs in {esc(city)} safely</h2>
        <p>Each card opens the original advert, where you apply directly. Read the full ad before you apply and check who the employer is. Never pay for a job offer, an interview or a "registration fee": real employers do not charge applicants. Pay is not compared here because adverts quote it differently, so check the pay and hours written in each ad.</p>
        {f'<h2>{esc(name)} jobs in other cities</h2><p class="spc-links">{same_role}</p>' if same_role else ''}
        {f'<h2>More jobs in {esc(city)}</h2><p class="spc-links">{same_city}</p>' if same_city else ''}
      </article>
    </section>
  </main>'''
        p = re.sub(r"<main>.*?</main>", lambda m: main, p, 1, flags=re.S)
        open(fname, "w", encoding="utf-8", newline="\n").write(p)
        pages[fname[:-5]] = (title, desc, cc, name, city)

s = open("sitemap.xml", encoding="utf-8").read()
for u in sorted(pages):
    loc = SITE + u
    if loc not in s:
        s = s.replace("</urlset>", f"  <url><loc>{loc}</loc><lastmod>{PUBLISHED}</lastmod><priority>0.7</priority></url>\n</urlset>")
open("sitemap.xml", "w", encoding="utf-8", newline="\n").write(s)
json.dump({u: list(v) for u, v in pages.items()}, open("tools/city_job_pages_built.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(pages), "pages")

# "Questions people ask" on every page (added 16 Dec 2026).
import subprocess
subprocess.run(["python3", "tools/city_faq.py"], check=False)
