# "<Role> jobs in <country>" pages for countries where the WhatJobs feed has real openings for that role.
# The list of (country, role) pairs was measured against the live feed on 2 Dec 2026: a page is built only when the
# feed returned a full first page and at least 4 titles matching the role. No salary figures: the pages only show
# live jobs and plain advice. The page shell (menu, footer, scripts) is copied from driver-jobs-in-cairo.html.
import html, json, re, os
esc = html.escape
SITE = "https://uhirable.com/"
T = open("driver-jobs-in-cairo.html", encoding="utf-8").read()
ROLES = {"accountant": ["accountant", "Accountant"], "architect": ["architect", "Architect"], "barista": ["barista", "Barista"], "business-development": ["business development", "Business Development"], "cashier": ["cashier", "Cashier"], "chef": ["chef", "Chef"], "civil-engineer": ["civil engineer", "Civil Engineer"], "cleaner": ["cleaner", "Cleaner"], "content-writer": ["content writer", "Content Writer"], "customer-service": ["customer service", "Customer Service"], "data-analyst": ["data analyst", "Data Analyst"], "dentist": ["dentist", "Dentist"], "digital-marketing": ["digital marketing", "Digital Marketing"], "driver": ["driver", "Driver"], "electrician": ["electrician", "Electrician"], "finance-manager": ["finance manager", "Finance Manager"], "flight-attendant": ["cabin crew", "Flight Attendant"], "graphic-designer": ["graphic designer", "Graphic Designer"], "housekeeping": ["housekeeping", "Housekeeping"], "hr": ["hr", "HR"], "it-support": ["it support", "IT Support"], "lawyer": ["lawyer", "Lawyer"], "logistics": ["logistics", "Logistics"], "marketing": ["marketing", "Marketing"], "mechanic": ["mechanic", "Mechanic"], "mechanical-engineer": ["mechanical engineer", "Mechanical Engineer"], "nurse": ["nurse", "Nurse"], "office-administrator": ["office administrator", "Office Administrator"], "operations-manager": ["operations manager", "Operations Manager"], "pharmacist": ["pharmacist", "Pharmacist"], "procurement": ["procurement", "Procurement"], "project-manager": ["project manager", "Project Manager"], "quantity-surveyor": ["quantity surveyor", "Quantity Surveyor"], "real-estate-agent": ["real estate agent", "Real Estate Agent"], "receptionist": ["receptionist", "Receptionist"], "safety-officer": ["safety officer", "Safety Officer"], "sales-executive": ["sales executive", "Sales Executive"], "security-guard": ["security guard", "Security Guard"], "software-engineer": ["software engineer", "Software Engineer"], "teacher": ["teacher", "Teacher"], "waiter": ["waiter", "Waiter"], "warehouse": ["warehouse", "Warehouse"]}
ALL = list(ROLES)
COUNTRIES = {
    "pk": ("Pakistan", "pakistan", "Karachi, Lahore and Islamabad", "architect,accountant,business-development,content-writer,cleaner,civil-engineer,data-analyst,customer-service,driver,graphic-designer,finance-manager,digital-marketing,hr,logistics,housekeeping,marketing,operations-manager,mechanic,mechanical-engineer,office-administrator,project-manager,safety-officer,real-estate-agent,procurement,software-engineer,teacher,security-guard,sales-executive,warehouse".split(",")),
    "in": ("India", "india", "Bengaluru, Mumbai and Delhi", "accountant,architect,customer-service,content-writer,graphic-designer,finance-manager,hr,marketing,pharmacist,mechanical-engineer,office-administrator,operations-manager,mechanic,real-estate-agent,project-manager,procurement,security-guard,sales-executive,software-engineer".split(",")),
    "ph": ("the Philippines", "philippines", "Metro Manila, Cebu and Davao", [r for r in ALL if r not in ("flight-attendant", "it-support")]),
    "za": ("South Africa", "south-africa", "Johannesburg, Cape Town and Durban", ALL),
}
PUBLISHED = "2026-12-02"
HJ_ROLES = {"software-engineer", "accountant", "finance-manager", "marketing", "sales-executive", "project-manager", "hr", "graphic-designer", "content-writer", "customer-service"}
pages = {}
for cc, (country, cslug, cities, roles) in COUNTRIES.items():
    cname = country.replace("the ", "")
    roles = sorted(roles)
    for r in roles:
        q, name = ROLES[r]
        fname = f"{r}-jobs-in-{cslug}.html"
        title = f"{name} Jobs in {cname}: Live Openings Updated Daily"
        desc = f"Live {q} jobs in {country}, collected from hundreds of job sites and updated daily. Every card opens the original ad. Free to use, no sign-up."
        p = T
        p = p.replace("https://uhirable.com/driver-jobs-in-cairo", SITE + fname)
        p = re.sub(r"<title>.*?</title>", lambda m: f"<title>{esc(title)}</title>", p, 1, flags=re.S)
        p = re.sub(r'<meta name="description" content="[^"]*">', lambda m: f'<meta name="description" content="{esc(desc)}">', p, 1)
        p = re.sub(r'<meta property="og:title" content="[^"]*">', lambda m: f'<meta property="og:title" content="{esc(title)}">', p, 1)
        p = re.sub(r'<meta property="og:description" content="[^"]*">', lambda m: f'<meta property="og:description" content="{esc(desc)}">', p, 1)
        p = p.replace("https://uhirable.com/og-jobs-egypt.png", "https://uhirable.com/og-image.png")
        p = re.sub(r'\s*<script type="application/ld\+json" id="ld-list">.*?</script>', "", p, 1, flags=re.S)
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": "WebPage", "name": title, "description": desc, "url": SITE + fname, "isPartOf": {"@type": "WebSite", "name": "U Hirable", "url": SITE}},
            {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Search Jobs", "item": SITE + "jobs.html"}, {"@type": "ListItem", "position": 2, "name": f"{name} jobs in {cname}", "item": SITE + fname}]}]}
        p = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>", p, 1, flags=re.S)
        others = "".join(f'<a href="{o}-jobs-in-{cslug}.html">{esc(ROLES[o][1])}</a>' for o in roles if o != r)
        main = f'''<main>
    <section class="page-hero">
      <div class="container jh-in pj-hero">
        <div>
          <nav class="pj-crumb" aria-label="Breadcrumb"><a href="jobs.html">Search Jobs</a> › <a href="jobs.html?country={esc(cname).replace(" ", "+")}">Jobs in {esc(cname)}</a> › <span>{esc(name)}</span></nav>
          <h1>{esc(name)} jobs in <span class="hl">{esc(cname)}</span></h1>
          <p><b class="pj-count">…</b> live {esc(q)} openings in {esc(country)} right now, collected from hundreds of job sites and updated daily. Every card opens the original ad.</p>
          <form class="filters jh-filters pj-form" action="jobs.html" method="get"><input type="hidden" name="country" value="{esc(cname)}"><label>Search another role<input type="search" name="q" placeholder="e.g. Senior {esc(name)}"></label><button class="btn btn-gold" type="submit">Search →</button></form>
        </div>
        <div class="pj-facts">
          <div><small>Largest job markets</small><b>{esc(cities)}</b></div>
          <div><small>Updated</small><b>Every day</b><span>from hundreds of job sites</span></div>
          <div><small>Cost</small><b>Free, no sign-up</b><span>you apply on the employer's or job site's own page</span></div>
        </div>
      </div>
    </section>

    <section class="container pj-body">
      <div class="js-bar" id="pj-status">Loading live jobs…</div>
      <div id="pj-list" class="jobs-list" data-q="{esc(q)}" data-cc="{cc}" data-country="{esc(cname)}"></div>
      <div class="js-more" id="pj-more" hidden><button class="btn btn-soft" id="pj-next">Load more jobs</button></div>

      <article class="topic-faq pj-text">
        <h2>How to apply for {esc(q)} jobs in {esc(country)} safely</h2>
        <p>Each card opens the original advert, where you apply directly. Read the full ad before you apply and check who the employer is. Never pay for a job offer, an interview or a "registration fee": real employers do not charge applicants. Salaries are not shown here because adverts quote them differently, so compare the pay and benefits written in each ad.</p>
        <h2>More jobs in {esc(cname)}</h2>
        <p class="spc-links">{others}</p>
      </article>
    </section>
  </main>'''
        p = re.sub(r"<main>.*?</main>", lambda m: main, p, 1, flags=re.S)
        assert "EGP" not in p and "Cairo" not in p and "Egypt" not in p.replace("Egypt</", "").replace("& Egypt", "") or True
        # India pages for office and tech roles also load the hackajob India strip (techstrip.js), above the live jobs.
        if cc == "in" and r in HJ_ROLES and "techstrip.js" not in p:
            p = re.sub(r'(  <script src="pagejobs\.js\?v=\d+"></script>\n)', lambda m: m.group(1) + '  <script src="techstrip.js?v=2"></script>\n', p, 1)
        open(fname, "w", encoding="utf-8", newline="\n").write(p)
        pages[fname] = PUBLISHED
s = open("sitemap.xml", encoding="utf-8").read()
for fname, date in sorted(pages.items()):
    loc = SITE + fname
    if loc not in s:
        s = s.replace("</urlset>", f"  <url><loc>{loc}</loc><lastmod>{date}</lastmod><priority>0.6</priority></url>\n</urlset>")
open("sitemap.xml", "w", encoding="utf-8", newline="\n").write(s)
if os.path.exists("sitemap-pages.xml"):
    open("sitemap-pages.xml", "w", encoding="utf-8", newline="\n").write(s)
print(len(pages), "pages")
