#!/usr/bin/env python3
"""Builds the two expert pages (Dec 2026), each showing only its own service, with short copy:
  immigration-experts.html        kind=consultant  ($25/mo, founding $19)
  ask-someone-living-there.html   kind=local       ($10/mo, founding $7)
The shared styles, topbar and footer are lifted from experts.html, which then becomes a small chooser."""
import re, os

ROOT = os.path.join(os.path.dirname(__file__), "..")
src = open(os.path.join(ROOT, "experts.html"), encoding="utf-8").read()

style = re.search(r"<style>\n(.*?)</style>", src, re.S).group(1)
topbar = re.search(r'(<header class="topbar">.*?</header>)', src, re.S).group(1)
footer = re.search(r'(<footer class="footer f1">.*?</footer>)', src, re.S).group(1)
countries = re.search(r"(<script>window\.OW_COUNTRIES=.*?</script>)", src, re.S).group(1)

PAGES = {
  "consultant": dict(
    file="immigration-experts.html",
    title="Licensed Immigration Consultants: Book a 1:1 Session | U Hirable",
    desc="Book a paid 1:1 session with a licensed immigration consultant. Every license is checked on the official government register (CICC, OISC/IAA, MARA) before the profile appears. You pay for advice, never for a job or a visa.",
    h1='Licensed <span class="hl">immigration consultants</span>',
    points="""<li>Every license checked on the official government register before the profile appears.</li>
      <li>1:1 sessions on visa routes, eligibility and paperwork.</li>
      <li>You book their calendar and pay them directly. U Hirable holds no money.</li>""",
    red="<strong>You pay for advice, never for a job or a visa.</strong> Only governments issue visas — anyone selling one is a scam. U Hirable is a directory: sessions and payments are between you and the consultant.",
    empty='The first consultants are being verified on the official registers now. Check back soon — or <a href="#join">get listed</a>.',
    price="$25", fprice="$19",
    planline="License checked on the official register before you go live.",
    need="""<li>Your name and email</li><li>The countries you advise on</li><li>Your licensing body and license number — we check it on the official register</li><li>Years of experience, languages, and your price per session</li><li>Your booking link (Calendly / Cal.com) — clients book and pay you there</li><li>A short bio: who you help and what a session covers</li>""",
    form="""<label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email <small>Private — for your application status only.</small><input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Countries you advise on<input type="text" name="countries" maxlength="120" placeholder="Canada, UK" required></label>
        <label>Main country<select name="cc" id="xp-country" required></select></label>
        <label>Licensing body<select name="licenseBody" required><option value="">Choose…</option><option>CICC (Canada)</option><option>OISC/IAA (UK)</option><option>MARA (Australia)</option><option>IAA (New Zealand)</option><option>US attorney / DOJ accredited</option><option>Other official register</option></select></label>
        <label>License / registration number <small>Checked on the official register.</small><input type="text" name="licenseNo" maxlength="40" placeholder="R512345" required></label>
        <label>Years of experience<input type="number" name="years" min="0" max="60" inputmode="numeric" required></label>
        <label>Languages you speak<input type="text" name="languages" maxlength="120" placeholder="English, Arabic" required></label>
        <label>Price per session (USD)<input type="number" name="price" min="5" max="2000" inputmode="numeric" placeholder="100" required></label>
        <label>Your booking link<input type="url" name="booking" maxlength="300" placeholder="https://calendly.com/your-name/session" required></label>""",
    faq="""<details><summary>Am I paying for a job or a visa?</summary><p>No, never. You pay for the consultant's time and advice only. Only governments issue visas.</p></details>
      <details><summary>How are consultants verified?</summary><p>Each one gives a license number and U Hirable checks it on the official public register (CICC, OISC/IAA, MARA and others) before the profile appears. No match, no profile.</p></details>
      <details><summary>How do I book and pay?</summary><p>On the consultant's own booking link, directly. U Hirable holds no money and takes no commission from your session.</p></details>
      <details><summary>What if a session goes badly?</summary><p>Email hello@uhirable.com — every complaint is reviewed and a profile can be taken down.</p></details>""",
    other=("ask-someone-living-there.html", "Want life advice instead? Ask someone living there →"),
    ldfaq='[{"@type":"Question","name":"Am I paying for a job or a visa?","acceptedAnswer":{"@type":"Answer","text":"No, never. You pay for the consultant\\u2019s time and advice only. Only governments issue visas, and anyone selling one is a scam."}},{"@type":"Question","name":"How are consultants verified?","acceptedAnswer":{"@type":"Answer","text":"Each consultant gives a license number and U Hirable checks it on the official public register (CICC for Canada, OISC/IAA for the UK, MARA for Australia and others) before the profile appears."}},{"@type":"Question","name":"How do I book and pay?","acceptedAnswer":{"@type":"Answer","text":"On the consultant\\u2019s own booking link, directly. U Hirable never holds your money and takes no commission from your session."}}]'),
  "local": dict(
    file="ask-someone-living-there.html",
    title="Ask Someone Living There: 1:1 Calls About Life and Work Abroad | U Hirable",
    desc="Book a 1:1 call with a verified person already living and working in the country you are moving to. Real salaries, real rent, how they found their job. You pay for their time, never for a job or a visa.",
    h1='Ask someone <span class="hl">living there</span>',
    points="""<li>Verified people already living and working in your destination country.</li>
      <li>Real salaries, real rent, how they found their job, what they wish they knew.</li>
      <li>You book their calendar and pay them directly. U Hirable holds no money.</li>""",
    red="<strong>You pay for their time, never for a job or a visa.</strong> This is life advice from a real person, not legal advice. U Hirable is a directory: calls and payments are between you and them.",
    empty='The first locals are being verified now. Check back soon — or <a href="#join">get listed</a>.',
    price="$10", fprice="$7",
    planline="Verified through your LinkedIn history there + a short video call.",
    need="""<li>Your name and email</li><li>Your city and country, and what you do there</li><li>Your LinkedIn profile — it must show real work in that country</li><li>Years living there, languages, and your price per call</li><li>Your booking link (Calendly / Cal.com) — clients book and pay you there</li><li>A short bio: what you can help with</li>""",
    form="""<label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email <small>Private — for your application status only.</small><input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Your city and country<input type="text" name="countries" maxlength="120" placeholder="Toronto, Canada" required></label>
        <label>Country<select name="cc" id="xp-country" required></select></label>
        <label>What do you do there?<input type="text" name="role" maxlength="90" placeholder="Software Engineer" required></label>
        <label>LinkedIn profile link<input type="url" name="linkedin" maxlength="200" placeholder="https://www.linkedin.com/in/your-name" required></label>
        <label>Years living there<input type="number" name="years" min="0" max="60" inputmode="numeric" required></label>
        <label>Languages you speak<input type="text" name="languages" maxlength="120" placeholder="English, Arabic" required></label>
        <label>Price per call (USD)<input type="number" name="price" min="5" max="2000" inputmode="numeric" placeholder="25" required></label>
        <label>Your booking link<input type="url" name="booking" maxlength="300" placeholder="https://calendly.com/your-name/call" required></label>""",
    faq="""<details><summary>Is this legal or immigration advice?</summary><p>No — it's life advice from a real person living there. For visa rules, see our <a href="immigration-experts.html">licensed immigration consultants</a>.</p></details>
      <details><summary>How are people verified?</summary><p>Through their public LinkedIn history showing real work in that country, plus a short video call, before the profile appears.</p></details>
      <details><summary>How do I book and pay?</summary><p>On their own booking link, directly. U Hirable holds no money and takes no commission from your call.</p></details>
      <details><summary>What if a call goes badly?</summary><p>Email hello@uhirable.com — every complaint is reviewed and a profile can be taken down.</p></details>""",
    other=("immigration-experts.html", "Need visa rules instead? Talk to a licensed consultant →"),
    ldfaq='[{"@type":"Question","name":"Is this legal or immigration advice?","acceptedAnswer":{"@type":"Answer","text":"No. It is life advice from a verified person living in that country. For visa rules, U Hirable lists licensed immigration consultants separately."}},{"@type":"Question","name":"How are people verified?","acceptedAnswer":{"@type":"Answer","text":"Through their public LinkedIn history showing real work in that country, plus a short video call, before the profile appears."}},{"@type":"Question","name":"How do I book and pay?","acceptedAnswer":{"@type":"Answer","text":"On their own booking link, directly. U Hirable never holds your money and takes no commission."}}]'),
}

TPL = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="canonical" href="https://uhirable.com/{file}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="U Hirable">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="https://uhirable.com/{file}">
  <meta property="og:image" content="https://uhirable.com/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="627">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="favicon.png" sizes="192x192" type="image/png">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <link rel="preload" href="fonts/plus-jakarta-sans.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="style.css?v=104">
<script type="application/ld+json">{{"@context": "https://schema.org", "@type": "WebPage", "name": "{title}", "description": "{desc}", "url": "https://uhirable.com/{file}", "isPartOf": {{"@type": "WebSite", "name": "U Hirable", "url": "https://uhirable.com/"}}}}</script>
<script type="application/ld+json">{{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": {ldfaq}}}</script>
<style>
{style}</style>
</head>
<body data-xp="{kind}">
  {topbar}

  <main>
  <section class="page-hero"><div class="container">
    <span class="eyebrow"><span class="dot"></span> U Hirable Experts</span>
    <h1>{h1}</h1>
    <ul class="xp-points">
      {points}
    </ul>
  </div></section>

  <section class="container xp-wrap">
    <p class="xp-red"><b>!</b>{red}</p>

    <p class="xp-empty" id="xp-empty">{empty}</p>
    <div class="xp-list" id="xp-grid"></div>

    <h2 class="xp-h2">How it works</h2>
    <div class="xp-how">
      <div><b>1</b><h3>Pick a verified person</h3><p>Every profile shows who they are and what they charge.</p></div>
      <div><b>2</b><h3>Book their calendar</h3><p>The booking link is theirs — pick a time that works.</p></div>
      <div><b>3</b><h3>Pay them directly</h3><p>Not U Hirable. We take no commission from your session.</p></div>
    </div>
    <p class="xp-sub" style="margin-top:14px"><a href="{other_href}"><b>{other_text}</b></a></p>

    <section class="xp-join" id="join" aria-label="Get listed">
      <h2>Get listed</h2>
      <p>One flat subscription. No commission — clients book your calendar and pay you directly, and you keep 100% of what you charge. Cancel anytime.</p>
      <div class="xp-plans">
        <div class="xp-plan"><h3>Monthly listing</h3><p class="pr">{price}<small> / month</small></p><p class="was">{planline}</p><span class="xp-found" id="xp-found" hidden></span></div>
        <div class="xp-plan"><h3>What we need from you</h3><ul style="margin:8px 0 0;padding-left:18px;color:#dfe4ff;line-height:1.7;font-size:.92rem">{need}</ul></div>
      </div>
      <form class="xp-form" id="xp-form" novalidate>
        {form}
        <label class="xp-full">About your sessions <small>Who you help and what a session covers. No links. <span id="xp-count">0 / 700</span></small><textarea name="bio" minlength="80" maxlength="700" id="xp-bio" required></textarea></label>
        <div class="xp-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
        <label class="xp-full xp-consent"><input type="checkbox" name="consent" required><span>I agree that the details above (except my email) will be shown publicly on U Hirable, that my application is verified before my profile appears, and that listing costs a monthly subscription I can cancel anytime. U Hirable is a directory only: sessions and payments are between me and my clients, and I will never charge anyone for a job or a visa. I can ask for removal anytime at hello@uhirable.com.</span></label>
        <div class="xp-full" id="xp-ts"></div>
        <div class="xp-full"><button type="submit" class="btn btn-gold" id="xp-send">Apply to get listed</button></div>
      </form>
      <p class="xp-msg" id="xp-msg" hidden role="status"></p>
      <div class="xp-status" id="status">
        <h3>Already applied? Check your status</h3>
        <div class="srow"><input type="email" id="xp-st-email" placeholder="The email you applied with" aria-label="The email you applied with"><button type="button" class="btn btn-primary" id="xp-st-go">Check</button></div>
        <p class="xp-msg" id="xp-st-msg" hidden role="status"></p>
        <a class="xp-go" id="xp-st-sub" hidden target="_blank" rel="noopener">Start my subscription</a>
      </div>
    </section>

    <section class="xp-faq" aria-label="Questions and answers">
      <h2>Questions and answers</h2>
      {faq}
    </section>
  </section>
  </main>

  {footer}

  <script src="script.js?v=88"></script>
  {countries}
  <script src="experts.js?v=2"></script>
  <script data-goatcounter="https://uhirable.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<script src="/track.js?v=3" defer></script>
</body>
</html>
"""

for kind, p in PAGES.items():
    html = TPL.format(kind=kind, style=style, topbar=topbar, footer=footer, countries=countries,
                      other_href=p["other"][0], other_text=p["other"][1], **{k: v for k, v in p.items() if k != "other"})
    open(os.path.join(ROOT, p["file"]), "w", encoding="utf-8").write(html)
    print("wrote", p["file"], len(html))
