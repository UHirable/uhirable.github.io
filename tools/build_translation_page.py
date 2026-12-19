#!/usr/bin/env python3
"""Build /certified-translation-for-visa (19 Dec 2026, Amel's go).

A guide to certified translations for visa applications (UK, US, Canada, Australia), built from the official rules,
with one partner card (Translayte, 10% per order). It uses the UK nurse guide as the page shell (header, footer, styles),
so the header and footer stay the same as on every other guide.

Run: python3 tools/build_translation_page.py
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SLUG = "certified-translation-for-visa"
URL = "https://uhirable.com/" + SLUG
TITLE = "Certified Translation for a Visa: UK, US, Canada and Australia Rules"
H1 = "Certified translations for your visa application"
DESC = ("Which documents need a certified English translation for a work visa, what the UK Home Office, USCIS, IRCC and "
        "Australia ask a translation to include, and how to order one.")
LEAD = "What a visa office expects from a translated document, country by country, and how to get one right the first time."
TODAY = "2026-12-19"
PARTNER = "https://translayte.com/certified-translations?ref=293028"

FAQ = [
    ("Do I need a certified translation for a work visa?",
     "Yes, for any supporting document that is not in English (or English or French for Canada). The UK, the US, Canada and "
     "Australia all ask for a full translation with a signed statement from the translator, sent together with the original "
     "document or a certified copy."),
    ("Can I translate my own documents for a visa?",
     "No. Canada does not accept translations by the applicant, their family or their consultant, and UK universities advise "
     "their students not to translate their own documents. Use a professional translator."),
    ("What does a UK certified translation have to say?",
     "GOV.UK asks the translator to confirm in writing on the translation that it is a true and accurate translation of the "
     "original document, the date it was done, and the translator's name and contact details."),
    ("Does USCIS need a notarised translation?",
     "No. USCIS asks for a full English translation and a certification from the translator that the translation is complete "
     "and accurate and that they are competent to translate from the foreign language into English."),
]

SOURCES = [
    ("GOV.UK: Certifying a document (translations)", "https://www.gov.uk/certifying-a-document"),
    ("Electronic Code of Federal Regulations: 8 CFR 103.2(b)(3), translations for USCIS",
     "https://www.ecfr.gov/current/title-8/chapter-I/subchapter-B/part-103/section-103.2"),
    ("Government of Canada (IRCC): Translation of supporting documents for applications",
     "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/translation.html"),
    ("Australian Embassy, Washington: Translation of documents not in English", "https://usa.embassy.gov.au/translation-documents-not-english"),
    ("NAATI: find a certified translator in Australia", "https://www.naati.com.au/"),
]


def body():
    a = lambda h, t: f'<a href="{h}" target="_blank" rel="noopener">{t}</a>'
    faq = "".join(f"<h3>{html.escape(q)}</h3><p>{html.escape(t)}</p>" for q, t in FAQ)
    src = "".join(f'<li>{a(u, html.escape(t))}</li>' for t, u in SOURCES)
    return f"""
          <p class="gd-note"><b>Last checked: December 2026.</b> Rules can change, and each visa has its own document list. This page is a general guide, not legal or immigration advice. Always follow the instructions for your own application.</p>
          <p class="gd-answer">If a document for your visa is not in English, you send it with a full English translation and a signed statement from the translator saying the translation is accurate. The UK, the US, Canada and Australia each say what that statement must contain, and a translation that leaves something out can delay your application or have it returned.</p>

          <h2>Documents that usually need a translation</h2>
          <ul class="gd-list">
            <li>Degree certificates, diplomas and academic transcripts</li>
            <li>Birth, marriage and divorce certificates</li>
            <li>Police certificates (criminal record checks)</li>
            <li>Employment references and experience letters</li>
            <li>Bank statements and other proof of money</li>
            <li>Professional licences and registration letters (for nurses, doctors, engineers)</li>
          </ul>

          <h2>What each country asks a translation to include</h2>
          <div class="gd-tw"><table>
            <thead><tr><th>Country</th><th>What the translation needs</th></tr></thead>
            <tbody>
              <tr><td><b>United Kingdom</b><br><small>Home Office</small></td><td>A full translation. The translator confirms in writing on it that it is a "true and accurate translation of the original document", the date it was done, and their name and contact details.</td></tr>
              <tr><td><b>United States</b><br><small>USCIS</small></td><td>A full English translation, with the translator's certification that it is complete and accurate and that they are competent to translate from the language into English. No notary is needed.</td></tr>
              <tr><td><b>Canada</b><br><small>IRCC</small></td><td>An English or French translation by a certified translator: in Canada, a member in good standing of a provincial or territorial association; outside Canada, a translator accredited in the country where the translation is done. If no certified translator can do it, the translator swears an affidavit. The applicant, their family and their consultant cannot translate.</td></tr>
              <tr><td><b>Australia</b><br><small>Home Affairs</small></td><td>Translations done in Australia must be by a NAATI certified translator. For a translation done abroad, check the instructions for your visa; the translator's details and qualifications should be on it.</td></tr>
            </tbody>
          </table></div>

          <h2>The steps, in the usual order</h2>
          <ol class="gd-steps">
            <li><b>Check the document list for your visa.</b> Only translate what your application asks for.</li>
            <li><b>Scan clear copies</b> of every page, front and back, including stamps and seals.</li>
            <li><b>Order a full translation with a signed certificate.</b> Not a summary or an extract: stamps, seals and handwritten notes are translated too.</li>
            <li><b>Check names and dates</b> against your passport before you submit. Spelling differences cause most questions.</li>
            <li><b>Send the translation with the original</b> document or a certified copy, as your visa instructions say.</li>
          </ol>

          <div class="tr-card">
            <small>Order online</small>
            <h3>Get a certified translation for your visa</h3>
            <p>Translayte translates documents for visa and immigration applications. Each translation comes with a signed statement of accuracy, delivered by email. Upload your document to see the price.</p>
            <a class="tr-btn" href="{PARTNER}" target="_blank" rel="sponsored noopener">Order a certified translation &rarr;</a>
            <span>For Canada, ask whether the translator is accredited where the translation is done; if not, an affidavit is needed.</span>
          </div>

          <h2>Protect yourself</h2>
          <p class="gd-warn"><b>Never translate your own documents, or ask a relative to.</b> Canada does not accept it, and other countries treat it as a reason to doubt the document. For Gulf countries (UAE, Saudi Arabia, Kuwait, Qatar, Bahrain, Oman), documents usually need attestation and a legal translation under that country's own rules: ask the embassy or your employer before you pay for anything.</p>

          <h2>Questions people ask</h2>{faq}

          <h2>More for your move</h2>
          <p><a href="/visa-sponsorship-jobs">Jobs that offer visa sponsorship</a> · <a href="/uk-visa-sponsors">UK visa sponsors</a> · <a href="/canada-lmia-employers">Canada LMIA employers</a> · <a href="/guides">All career guides</a></p>
          <h2>Sources</h2><ul class="gd-src">{src}</ul>
"""


CSS = """<style>.tr-card{margin:26px 0;padding:22px 22px 18px;border-radius:20px;background:linear-gradient(135deg,#eef2ff,#dfe6ff);border:1.5px solid #c9d3ff;display:flex;flex-direction:column;gap:8px}
.tr-card small{font-weight:800;font-size:.74rem;letter-spacing:.13em;text-transform:uppercase;color:#0112ff}.tr-card h3{margin:0;font-size:1.3rem;color:#050b3f}
.tr-card p{margin:0;line-height:1.55}.tr-card span{font-size:.82rem;opacity:.8}
.tr-btn{align-self:flex-start;background:#ffcc33;color:#050b3f!important;font-weight:800;border-radius:999px;padding:12px 20px;text-decoration:none;margin-top:4px}
@media (max-width:560px){.tr-btn{align-self:stretch;text-align:center}}</style>"""


def main():
    shell = (ROOT / "uk-nurse-visa-sponsorship-jobs.html").read_text()
    head, rest = shell.split("</head>", 1)
    # Head: canonical, titles, descriptions, structured data.
    head = head.replace("https://uhirable.com/uk-nurse-visa-sponsorship-jobs", URL)
    head = re.sub(r"<title>.*?</title>", f"<title>{html.escape(TITLE)}</title>", head)
    for prop in ('name="description"', 'property="og:description"'):
        head = re.sub(rf'<meta {prop} content="[^"]*">', f'<meta {prop} content="{html.escape(DESC)}">', head)
    head = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{html.escape(TITLE)}">', head)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": H1, "description": DESC, "url": URL, "datePublished": TODAY, "dateModified": TODAY,
         "author": {"@type": "Person", "@id": "https://uhirable.com/about#amel-moussa", "name": "Amel Moussa", "url": "https://uhirable.com/about"},
         "publisher": {"@type": "Organization", "name": "U Hirable", "url": "https://uhirable.com/",
                       "logo": {"@type": "ImageObject", "url": "https://uhirable.com/uhirable-logo.png"}},
         "mainEntityOfPage": URL, "inLanguage": "en"},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://uhirable.com/"},
            {"@type": "ListItem", "position": 2, "name": "Career Guides", "item": "https://uhirable.com/guides"},
            {"@type": "ListItem", "position": 3, "name": H1, "item": URL}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": t}} for q, t in FAQ]}]}
    head = re.sub(r'<script type="application/ld\+json">.*?</script>',
                  lambda m: '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>", head, flags=re.S)
    head += CSS + "\n"
    # Hero.
    rest = re.sub(r'<span class="eyebrow">.*?</span>\s*</span>|<span class="eyebrow">.*?</span>',
                  '<span class="eyebrow"><span class="dot"></span> Career guide · Visa documents</span>', rest, count=1, flags=re.S)
    rest = re.sub(r"<h1>.*?</h1>", f"<h1>{H1}</h1>", rest, count=1, flags=re.S)
    rest = re.sub(r'<p class="lead">.*?</p>', f'<p class="lead">{LEAD}</p>', rest, count=1, flags=re.S)
    # Guide body: everything inside <div class="gd"> up to its closing div before </section>.
    start = rest.index('<div class="gd">') + len('<div class="gd">')
    end = rest.index("</div>\n      </div>\n    </section>", start)
    rest = rest[:start] + body() + "        " + rest[end:]
    # No live job boxes on this page.
    rest = re.sub(r'\s*<script src="wjfeed\.js\?v=\d+"></script>', "", rest)
    rest = re.sub(r'\s*<script src="cvjobs\.js\?v=\d+"></script>', "", rest)
    out = head + "</head>" + rest
    (ROOT / (SLUG + ".html")).write_text(out)
    print("wrote", SLUG + ".html", len(out))


if __name__ == "__main__":
    main()
