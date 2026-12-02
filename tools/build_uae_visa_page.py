"""Builds uae-visa-sponsorship-jobs.html: live UAE job adverts that say the employer sponsors the visa (visajobs.js,
WhatJobs) plus the UAE rules that protect the worker. Same header, footer and styles as the UK care homes page.
Also adds the page to both sitemaps, site search and the visa sponsorship hub.
Run from the repo root: python3 tools/build_uae_visa_page.py"""
import re, json

SRC = "care-homes-with-visa-sponsorship-uk.html"
OUT = "uae-visa-sponsorship-jobs.html"
DATE = "2026-12-02"
TITLE = "Jobs with Visa Sponsorship in the UAE (2026): Live Adverts"
DESC = "Live jobs in the UAE that say the employer sponsors your visa, updated daily. Plus the UAE rules: the employer pays for your visa, and recruitment fees are illegal."
H1 = "Jobs with visa sponsorship in the UAE"
LEAD = "Live adverts in the United Arab Emirates that say the employer sponsors your visa, and the rules that protect you."

FAQ = [
 ("Who pays for my work visa in the UAE?",
  "The employer. The UAE government says the costs of recruitment and travel, and of getting your residency permit, are paid by the employer you agree to work for."),
 ("Can an employer or agency ask me to pay recruitment fees?",
  "No. Charging recruitment fees to people looking for work is illegal in the UAE. Do not pay, and report the request to the Ministry of Human Resources and Emiratisation (MoHRE)."),
 ("What happens before I travel?",
  "The employer sends you a job offer to sign. The signed offer is attached to the employer's application for your work permit. Once the work permit is approved you can enter the UAE, and then the work visa follows."),
 ("Does my contract have to match the job offer?",
  "Yes. The employment contract is based on the offer letter signed by both sides, and the employer cannot change it without your consent. Keep a copy of the offer you signed."),
]

BODY = f'''
          <p class="gd-note"><b>Last checked: December 2026.</b> This page is a general guide, not legal or immigration advice. Confirm the details on the official UAE government site: <a href="https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/labour-rights" target="_blank" rel="noopener">u.ae: Labour rights</a></p>
          <p class="gd-answer">Yes, many employers in the UAE hire people from abroad and sponsor their visa. Under UAE rules the employer pays for your recruitment, your travel and your residency permit, and charging a worker recruitment fees is illegal. Below are current adverts that say the employer sponsors the visa.</p>
          <p class="sp-switch"><a href="visa-sponsorship-jobs.html">Visa sponsorship in other countries</a><a href="check-uae-job-offer.html">Check a UAE job offer</a></p>

          <h2>What the employer must pay</h2>
          <div class="gd-tw"><table>
            <tr><th>Cost</th><th>Who pays</th></tr>
            <tr><td>Recruitment, including the agency's fee</td><td>The employer</td></tr>
            <tr><td>Your travel to the UAE</td><td>The employer</td></tr>
            <tr><td>Your work permit and residency permit</td><td>The employer</td></tr>
          </table></div>
          <p>If anyone asks you to pay for a job, a visa or a work permit, stop. The request is illegal in the UAE.</p>

          <h2>How hiring from abroad works</h2>
          <ul>
            <li>The employer sends you a job offer in Arabic and English. You can ask for it in a third language you understand.</li>
            <li>You sign the offer. The employer attaches it to its application to MoHRE for your work permit.</li>
            <li>When the work permit is approved you can enter the UAE. The work visa comes after the work permit.</li>
            <li>After you arrive, both sides sign, and MoHRE registers the offer as your employment contract. A contract is for a fixed term of up to three years and can be renewed.</li>
          </ul>

          <h2>Protect yourself</h2>
          <ul>
            <li>Keep a copy of the job offer you signed. Your contract must match it.</li>
            <li>Your employer is not allowed to keep your passport.</li>
            <li>If the job you agreed to is not given to you, or your salary is not paid in full and on time, contact MoHRE quickly: <a href="https://www.mohre.gov.ae/en/contact-us.aspx" target="_blank" rel="noopener">ways to contact MoHRE</a>.</li>
            <li>Before you accept, <a href="check-uae-job-offer.html">check the job offer</a> for the usual warning signs.</li>
          </ul>
        </div>
        <section id="cv-jobs" aria-label="Live jobs" data-cc="ae" data-q="" data-title="More live jobs in the UAE" data-sub="Type your job title to see current openings in the UAE. Read each advert for whether the employer sponsors a visa." data-page="ae-visa"></section>
        <div class="gd">
          <h2>Questions people ask</h2>''' + "".join(f"<h3>{q}</h3><p>{a}</p>" for q, a in FAQ) + '''
          <h2>More for the UAE</h2>
          <p><a href="driver-jobs-in-dubai.html">Driver jobs in Dubai</a> · <a href="cleaner-jobs-in-dubai.html">Cleaner jobs in Dubai</a> · <a href="chef-jobs-in-dubai.html">Chef jobs in Dubai</a> · <a href="fresh-graduate-jobs-uae.html">Fresh graduate jobs in the UAE</a> · <a href="check-uae-job-offer.html">Check a UAE job offer</a></p>
          <h2>Sources</h2><ul class="gd-src"><li><a href="https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/labour-rights" target="_blank" rel="noopener">u.ae: Labour rights (UAE government)</a></li><li><a href="https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/job-offers-and-the-employment-process" target="_blank" rel="noopener">u.ae: Job offers and the employment process</a></li><li><a href="https://www.mohre.gov.ae/en/contact-us.aspx" target="_blank" rel="noopener">Ministry of Human Resources and Emiratisation: Contact</a></li></ul>
          <p class="gd-src">Job adverts come from our job-search partner WhatJobs and are written by employers and recruiters, not by U Hirable. We show only adverts that mention visa sponsorship and leave out those that say they do not sponsor.</p>
        </div>
      </div>
    </section>
  </main>'''

s = open(SRC, encoding="utf-8").read()
esc = lambda t: t.replace("&", "&amp;")
old_title = re.search(r"<title>(.*?)</title>", s).group(1)
old_desc = re.search(r'<meta name="description" content="(.*?)">', s).group(1)
s = s.replace(old_title, esc(TITLE)).replace(old_desc, DESC).replace(SRC, OUT)
m = re.search(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)
ld = json.loads(m.group(1))
for n in ld["@graph"]:
    if n["@type"] == "Article":
        n.update(headline=H1, description=DESC, datePublished=DATE, dateModified=DATE)
    if n["@type"] == "BreadcrumbList":
        n["itemListElement"][-1]["name"] = H1
ld["@graph"] = [n for n in ld["@graph"] if n["@type"] != "FAQPage"]
ld["@graph"].append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]})
s = s[:m.start(1)] + json.dumps(ld, ensure_ascii=False) + s[m.end(1):]
s = re.sub(r'<span class="eyebrow">.*?</span>\s*<h1>.*?</h1>\s*<p class="lead">.*?</p>',
           f'<span class="eyebrow"><span class="dot"></span> Live jobs · United Arab Emirates</span>\n        <h1>{H1}</h1>\n        <p class="lead">{LEAD}</p>', s, count=1, flags=re.S)
a = s.index('<div class="gd">') + len('<div class="gd">'); b = s.index("</main>") + len("</main>")
s = s[:a] + BODY + s[b:]
if "visajobs.js" not in s:
    k = s.index('<script src="/track.js')
    s = s[:k] + '<script src="visajobs.js?v=5" defer></script>\n  ' + s[k:]
open(OUT, "w", encoding="utf-8").write(s)

line = f'  <url><loc>https://uhirable.com/{OUT}</loc><lastmod>{DATE}</lastmod><priority>0.9</priority></url>\n'
for f in ("sitemap.xml", "sitemap-pages.xml"):
    x = open(f, encoding="utf-8").read()
    if OUT not in x:
        k = x.index(f"  <url><loc>https://uhirable.com/{SRC}")
        x = x[:k] + line + x[k:]; open(f, "w", encoding="utf-8").write(x)
x = open("search-index.js", encoding="utf-8").read()
if OUT not in x:
    e = json.dumps({"t": "Jobs with Visa Sponsorship in the UAE", "d": "Live adverts that say the employer sponsors your visa · Dubai, Abu Dhabi", "u": OUT, "k": "Page"}, ensure_ascii=False)
    x = x.replace("window.SEARCH_INDEX=[", "window.SEARCH_INDEX=[" + e + ",", 1); open("search-index.js", "w", encoding="utf-8").write(x)
print("ok")
