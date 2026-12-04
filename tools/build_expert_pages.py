#!/usr/bin/env python3
"""Builds the two expert pages (Dec 2026), each showing only its own service, with short copy:
  immigration-experts.html        kind=consultant  ($25/mo, founding $19)
  ask-someone-living-there.html   kind=local       ($10/mo, founding $7)
The shared styles, topbar and footer are lifted from experts.html, which then becomes a small chooser."""
import re, os

ROOT = os.path.join(os.path.dirname(__file__), "..")
# experts.html is now a small chooser without the shared chrome, so the styles, topbar,
# footer and country list are lifted from the previously generated immigration-experts.html.
src = open(os.path.join(ROOT, "immigration-experts.html"), encoding="utf-8").read()

style = re.search(r"<style>\n(.*?)</style>", src, re.S).group(1)
topbar = re.search(r'(<header class="topbar">.*?</header>)', src, re.S).group(1)
footer = re.search(r'(<footer class="footer f1">.*?</footer>)', src, re.S).group(1)
countries = re.search(r"(<script>window\.OW_COUNTRIES=.*?</script>)", src, re.S).group(1)

EXTRA_CSS = """/*xp-v3*/
.xp-offer{background:#0d1240;color:#dfe4ff;border-radius:20px;padding:20px 22px;margin:0 0 22px}
.xp-offer h2{margin:0 0 4px;font-size:1.08rem;color:#fff}
.xp-offer ul{margin:8px 0 0;padding-left:20px;line-height:1.8;font-size:.95rem}
.xp-offer b{color:#ffc93c}
.xp-offer a{color:#ffc93c;font-weight:800;text-decoration:none}
.xp-card.ex{border:2px dashed #aab1e8;box-shadow:none;position:relative;margin-top:12px}
.xp-exlab{position:absolute;top:-12px;left:14px;background:#ffc93c;color:#0d1240;font-size:.7rem;font-weight:800;padding:3px 10px;border-radius:999px;letter-spacing:.4px;text-transform:uppercase}
.xp-card.ex .xp-book{pointer-events:none;opacity:.55}
.xp-disc{background:#f3f5ff;border:1px solid #dde1ff;border-radius:16px;padding:16px 18px;margin:28px 0 0;color:#4a5180;font-size:.88rem;line-height:1.65}
.xp-disc b{color:#0d1240}
.xp-form small a,.xp-plan a{color:#ffc93c;font-weight:800}
.xp-trial{margin:8px 0 0;font-weight:800;color:#6fe3a5;font-size:.92rem;line-height:1.5}
"""
if "/*xp-v3*/" not in style: style += EXTRA_CSS
EXTRA_CSS4 = """/*xp-v4*/
.xp-disc{background:#f3f5ff;border:1px solid #dde1ff;border-radius:16px;padding:16px 18px;margin:28px 0 0;color:#4a5180;font-size:.88rem;line-height:1.65}
.xp-disc b{color:#0d1240}
.xp-form small a{color:#2a40ff;font-weight:800}
.xp-plan a{color:#ffc93c;font-weight:800}
"""
if "/*xp-v4*/" not in style: style += EXTRA_CSS4

CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>'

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
    empty='The first consultants are being verified on the official registers now — below is an example of how a profile looks. Want yours here? <a href="#join">Get listed</a>.',
    price="$25", fprice="$19",
    planline="License checked on the official register before you go live.",
    offer="""<div class="xp-offer">
      <h2>Are you a licensed consultant? The whole deal, upfront:</h2>
      <ul>
        <li><b>First month is free</b> for every consultant — try it, cancel during the trial, pay nothing.</li>
        <li><b>The first 5 consultants to apply lock $19/month for good</b> (after the free month). From applicant no. 6 it's $25/month.</li>
        <li><b>No commission, ever.</b> Clients book your calendar and pay you directly — you keep 100% of what you charge.</li>
        <li><b>Cancel anytime</b> — one click in PayPal.</li>
      </ul>
      <p style="margin:10px 0 0"><a href="#join">Apply below &darr;</a></p>
    </div>""",
    example="""<article class="xp-card ex">
        <span class="xp-exlab">Example — your profile will look like this</span>
        <div class="xp-head"><div class="xp-av" aria-hidden="true">ST</div><div><p class="xp-name">Sarah Thompson</p><p class="xp-role">CICC &middot; R708421</p></div></div>
        <span class="xp-ver">{CHECK}License checked on the official register</span>
        <div class="xp-chips"><span class="xp-chip c">&#127464;&#127462; Canada</span><span class="xp-chip">8 years</span><span class="xp-chip">English, French</span></div>
        <p class="xp-bio">Express Entry, study permits and family sponsorship. In a session we review your eligibility, pick the right route and list exactly what to prepare.</p>
        <p class="xp-price">$120 <small>per session &middot; paid to them directly</small></p>
        <span class="xp-book">Book a session</span></article>""",
    need="""<li>Your name and email</li><li>The countries you advise on</li><li>Your licensing body and license number — we check it on the official register</li><li>Years of experience, languages, and your price per session</li><li>Your booking link (Calendly or <a href="https://refer.cal.com/amel-moussa-tqcyvi-laz2" target="_blank" rel="sponsored noopener">Cal.com (get 20% off)</a>) — clients book and pay you there</li><li>A short bio: who you help and what a session covers</li>""",
    form="""<label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email <small>Private — for your application status only.</small><input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Countries you advise on<input type="text" name="countries" maxlength="120" placeholder="Canada, UK" required></label>
        <label>Main country<select name="cc" id="xp-country" required></select></label>
        <label>Licensing body<select name="licenseBody" required><option value="">Choose…</option><option>CICC (Canada)</option><option>OISC/IAA (UK)</option><option>MARA (Australia)</option><option>IAA (New Zealand)</option><option>US attorney / DOJ accredited</option><option>Rechtsanwalt (Germany)</option><option>Solicitor (Ireland)</option><option>Other official register</option></select></label>
        <label>License / registration number <small>Checked on the official register.</small><input type="text" name="licenseNo" maxlength="40" placeholder="R512345" required></label>
        <label>Years of experience<input type="number" name="years" min="0" max="60" inputmode="numeric" required></label>
        <label>Languages you speak<input type="text" name="languages" maxlength="120" placeholder="English, Arabic" required></label>
        <label>Price per session (USD)<input type="number" name="price" min="5" max="2000" inputmode="numeric" placeholder="100" required></label>
        <label>Your booking link <small>From Calendly or <a href="https://refer.cal.com/amel-moussa-tqcyvi-laz2" target="_blank" rel="sponsored noopener">Cal.com (get 20% off)</a> — no booking page yet? Both have a free plan.</small><input type="url" name="booking" maxlength="300" placeholder="https://cal.com/your-name/session" required></label>""",
    faq="""<details><summary>Am I paying for a job or a visa?</summary><p>No, never. You pay for the consultant's time and advice only. Only governments issue visas.</p></details>
      <details><summary>How are consultants verified?</summary><p>Each one gives a license number and U Hirable checks it on the official public register (CICC, OISC/IAA, MARA and others) before the profile appears. No match, no profile.</p></details>
      <details><summary>How do I book and pay?</summary><p>On the consultant's own booking link, directly. U Hirable holds no money and takes no commission from your session.</p></details>
      <details><summary>What if a session goes badly?</summary><p>Email hello@uhirable.com — every complaint is reviewed and a profile can be taken down.</p></details>""",
    disc_check="Licenses are checked on the official register when a consultant joins and can change later.",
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
    empty='The first locals are being verified now — below is an example of how a profile looks. Want yours here? <a href="#join">Get listed</a>.',
    price="$10", fprice="$7",
    planline="Verified through your LinkedIn history there + a short video call.",
    offer="""<div class="xp-offer">
      <h2>Living and working abroad? Earn from your experience — the whole deal, upfront:</h2>
      <ul>
        <li><b>First month is free</b> for everyone — try it, cancel during the trial, pay nothing.</li>
        <li><b>The first 5 locals to apply lock $7/month for good</b> (after the free month). From applicant no. 6 it's $10/month.</li>
        <li><b>No commission, ever.</b> People book your calendar and pay you directly — you keep 100% of what you charge.</li>
        <li><b>Cancel anytime</b> — one click in PayPal.</li>
      </ul>
      <p style="margin:10px 0 0"><a href="#join">Apply below &darr;</a></p>
    </div>""",
    example="""<article class="xp-card loc ex">
        <span class="xp-exlab">Example — your profile will look like this</span>
        <div class="xp-head"><div class="xp-av" aria-hidden="true">AH</div><div><p class="xp-name">Ahmed Hassan</p><p class="xp-role">Software Engineer</p></div></div>
        <span class="xp-ver">{CHECK}Verified: lives and works there</span>
        <div class="xp-chips"><span class="xp-chip c">&#127464;&#127462; Toronto, Canada</span><span class="xp-chip">4 years there</span><span class="xp-chip">English, Arabic</span></div>
        <p class="xp-bio">Moved from Cairo in 2022. I can tell you what rent and groceries really cost, how I found my job, and what I wish I knew before the flight.</p>
        <p class="xp-price">$25 <small>per call &middot; paid to them directly</small></p>
        <span class="xp-book">Book a session</span></article>""",
    need="""<li>Your name and email</li><li>Your city and country, and what you do there</li><li>Your LinkedIn profile — it must show real work in that country</li><li>Years living there, languages, and your price per call</li><li>Your booking link (Calendly or <a href="https://refer.cal.com/amel-moussa-tqcyvi-laz2" target="_blank" rel="sponsored noopener">Cal.com (get 20% off)</a>) — clients book and pay you there</li><li>A short bio: what you can help with</li>""",
    form="""<label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email <small>Private — for your application status only.</small><input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Your city and country<input type="text" name="countries" maxlength="120" placeholder="Toronto, Canada" required></label>
        <label>Country<select name="cc" id="xp-country" required></select></label>
        <label>What do you do there?<input type="text" name="role" maxlength="90" placeholder="Software Engineer" required></label>
        <label>LinkedIn profile link<input type="url" name="linkedin" maxlength="200" placeholder="https://www.linkedin.com/in/your-name" required></label>
        <label>Years living there<input type="number" name="years" min="0" max="60" inputmode="numeric" required></label>
        <label>Languages you speak<input type="text" name="languages" maxlength="120" placeholder="English, Arabic" required></label>
        <label>Price per call (USD)<input type="number" name="price" min="5" max="2000" inputmode="numeric" placeholder="25" required></label>
        <label>Your booking link <small>From Calendly or <a href="https://refer.cal.com/amel-moussa-tqcyvi-laz2" target="_blank" rel="sponsored noopener">Cal.com (get 20% off)</a> — no booking page yet? Both have a free plan.</small><input type="url" name="booking" maxlength="300" placeholder="https://cal.com/your-name/call" required></label>""",
    faq="""<details><summary>Is this legal or immigration advice?</summary><p>No — it's life advice from a real person living there. For visa rules, see our <a href="immigration-experts.html">licensed immigration consultants</a>.</p></details>
      <details><summary>How are people verified?</summary><p>Through their public LinkedIn history showing real work in that country, plus a short video call, before the profile appears.</p></details>
      <details><summary>How do I book and pay?</summary><p>On their own booking link, directly. U Hirable holds no money and takes no commission from your call.</p></details>
      <details><summary>What if a call goes badly?</summary><p>Email hello@uhirable.com — every complaint is reviewed and a profile can be taken down.</p></details>""",
    disc_check="People are verified when they join; what they share is their own personal experience.",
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
  <link rel="stylesheet" href="style.css?v=105">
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

    {offer}

    <p class="xp-empty" id="xp-empty">{empty}</p>
    <div class="xp-list" id="xp-grid">{example}</div>

    {bycountry}<h2 class="xp-h2">How it works</h2>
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
        <div class="xp-plan"><h3>Monthly listing</h3><p class="pr">{price}<small> / month</small></p><p class="xp-trial">First month free to try — cancel during the trial and pay nothing.</p><p class="was">{planline}</p><span class="xp-found" id="xp-found" hidden></span></div>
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
    <section class="xp-disc" aria-label="Disclaimer">
      <b>Disclaimer.</b> U Hirable is a directory only. We are not a party to any session, agreement or payment between you and the person you book, and we are not responsible for the advice given, its outcome, refunds or disputes. Listed people are independent — they do not work for or speak for U Hirable. {disc_check} Always confirm details yourself before you pay. Nothing on this page is legal or immigration advice from U Hirable.
    </section>
  </section>
  </main>

  {footer}

  <script src="script.js?v=92"></script>
  {countries}
  <script src="experts.js?v=7"></script>
  <script data-goatcounter="https://uhirable.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<script src="/track.js?v=4" defer></script>
</body>
</html>
"""

for kind, p in PAGES.items():
    BYCOUNTRY = {"local": '<h2 class="xp-h2">Browse by country</h2><p><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-canada.html">Canada</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-uk.html">UK</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-usa.html">USA</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-australia.html">Australia</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-germany.html">Germany</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-uae.html">UAE</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-new-zealand.html">New Zealand</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="talk-to-someone-living-in-netherlands.html">Netherlands</a></p>\n\n    ', "consultant": '<h2 class="xp-h2">Browse by country</h2><p><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-consultants-canada.html">Canada (RCIC)</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-consultants-uk.html">UK (IAA / OISC)</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-consultants-australia.html">Australia (MARA)</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-consultants-new-zealand.html">New Zealand (IAA)</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-consultants-usa.html">USA (attorneys)</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-lawyers-germany.html">Germany (lawyers)</a><a style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border-radius:999px;background:#eef0ff;color:#0112ff;font-weight:700;text-decoration:none;font-size:.92rem" href="immigration-solicitors-ireland.html">Ireland (solicitors)</a></p>\n\n    '}  # country pages: tools/build_expert_country_pages.py
    html = TPL.format(bycountry=BYCOUNTRY.get(kind, ""), kind=kind, style=style, topbar=topbar, footer=footer, countries=countries,
                      other_href=p["other"][0], other_text=p["other"][1],
                      **{k: (v.replace("{CHECK}", CHECK) if k == "example" else v) for k, v in p.items() if k != "other"})
    open(os.path.join(ROOT, p["file"]), "w", encoding="utf-8").write(html)
    print("wrote", p["file"], len(html))
