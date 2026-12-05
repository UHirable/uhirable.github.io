#!/usr/bin/env python3
"""Builds experts.html: the one simple sign-up page for experts (white page, two halves, blue buttons), and turns
immigration-experts.html and ask-someone-living-there.html into small pages that send visitors to it.
  left half   licensed immigration consultants  (short form: name, email, country, licensing body, licence number)
  right half  people living abroad              (short form: name, email, country, city, LinkedIn, CV as a PDF, optional video link)
The rest of the profile (price, booking link, bio) is asked for after approval: experts.html?finish=<id>.
Clients looking for an expert use the country pages (tools/build_expert_country_pages.py).
The header, footer and head links are taken from the current experts.html. Run from the repo root."""
import re, json

src = open("experts.html", encoding="utf-8").read()
links = "\n".join(re.findall(r'^\s*<link rel="(?:icon|apple-touch-icon|preload|stylesheet)"[^>]*>', src, re.M))
top = src[src.index("<body"):src.index("<main")]
top = top[top.index(">") + 1:]
foot = src[src.index("</main>") + 7:src.index("<script src=\"script.js")]
foot = re.sub(r"<script>window\.OW_COUNTRIES=.*?</script>", "", foot, flags=re.S)
script_v = re.search(r"script\.js\?v=(\d+)", src).group(1)
track = re.search(r'<script src="/track\.js\?v=\d+" defer></script>', src).group(0)
countries = re.search(r"<script>window\.OW_COUNTRIES=.*?</script>", open("open-to-work.html", encoding="utf-8").read(), re.S).group(0)

URL = "https://uhirable.com/experts.html"
TITLE = "Join U Hirable as an Expert: Immigration Consultants and People Living Abroad"
DESC = "Sign up in a minute. Licensed immigration consultants get clients who are planning to move; people living abroad get paid for short calls about life in their city. First month free."
BODIES = ["CICC (Canada)", "OISC/IAA (UK)", "MARA (Australia)", "IAA (New Zealand)", "US attorney / DOJ accredited", "Rechtsanwalt (Germany)", "Solicitor (Ireland)", "Other official register"]
FAQ = [
    ("What does it cost?", "The first month is free. After that it is a flat monthly listing: $19 for the first 5 consultants and $7 for the first 5 locals (kept for as long as they stay), then $25 and $10. You pay by PayPal and can cancel any time."),
    ("Does U Hirable take a commission?", "No. Clients book on your own calendar and pay you directly. U Hirable is a directory and holds no money."),
    ("How are experts checked?", "A consultant's licence is checked on the official register of their regulator. For someone living abroad, we review their LinkedIn profile and their CV ourselves. If needed, we may ask for a short video call. The CV goes to our review team by email and is not kept on the site or shown publicly."),
    ("What happens after I sign up?", "We check your application within a day or two and email you one link. There you add your price, your booking link and a few lines about your sessions, then start your free month. Your profile goes live right after."),
    ("Can I charge for a job or a visa?", "Never. Experts sell their time and advice only. Only governments issue visas, and nobody genuine sells a job."),
]
ld = {"@context": "https://schema.org", "@graph": [
    {"@type": "WebPage", "name": TITLE, "description": DESC, "url": URL, "isPartOf": {"@type": "WebSite", "name": "U Hirable", "url": "https://uhirable.com/"}},
    {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]}

CSS = """
.xs{background:#fff;color:#111318}
.xs-h1{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.xs-halves{display:grid;grid-template-columns:1fr 1fr}
.xs-half{padding:46px 56px 54px}.xs-half.a{background:#f4f6ff}
.xs-in{max-width:460px}.xs-half.a .xs-in{margin-left:auto}
.xs-free{display:inline-block;background:#ffc93c;color:#3d2c00;font-weight:800;font-size:.72rem;letter-spacing:.4px;padding:5px 11px;border-radius:99px;margin:0 0 16px}
.xs-k{font-size:.82rem;font-weight:700;color:#0112ff;margin:0 0 8px}
.xs h2{font-size:1.7rem;line-height:1.22;margin:0 0 16px;color:#111318;letter-spacing:-.3px}
.xs-pts{list-style:none;margin:0 0 22px;padding:0}.xs-pts li{position:relative;padding:0 0 9px 24px;font-size:.98rem;line-height:1.45;color:#111318}
.xs-pts li:before{content:"";position:absolute;left:2px;top:.5em;width:9px;height:9px;border-radius:50%;background:#0112ff}
.xs form label{display:block;font-size:.82rem;font-weight:600;color:#111318;margin:0 0 12px}
.xs form input[type=text],.xs form input[type=email],.xs form input[type=url],.xs form input[type=number],.xs form select,.xs form textarea{display:block;width:100%;box-sizing:border-box;height:44px;margin-top:5px;padding:0 12px;border:1.5px solid #cfd4e2;border-radius:10px;background:#fff;color:#111318;font:inherit;font-weight:500}
.xs form textarea{height:120px;padding:10px 12px;resize:vertical}
.xs form input:focus,.xs form select:focus,.xs form textarea:focus{outline:none;border-color:#0112ff;box-shadow:0 0 0 3px rgba(1,18,255,.12)}
.xs [hidden]{display:none!important}
.xs-ok{display:flex!important;flex-direction:row!important;flex-wrap:nowrap;gap:9px;align-items:flex-start;font-weight:500!important;color:#4a5060!important;font-size:.8rem!important;line-height:1.5}
.xs form .xs-ok input[type=checkbox]{display:inline-block;width:16px;height:16px;min-width:16px;margin:3px 0 0;padding:0;flex:none}.xs-ok span{flex:1}
.xs-btn{display:block;width:100%;border:0;cursor:pointer;text-align:center;background:#0112ff;color:#fff!important;font:inherit;font-weight:700;font-size:1rem;border-radius:10px;padding:14px;margin-top:6px;text-decoration:none}
.xs-btn:hover{background:#000ed6}.xs-btn:disabled{opacity:.6}
.xs form input[type=file]{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:9px 10px;border:1.5px dashed #b9c0d6;border-radius:10px;background:#fff;color:#111318;font:inherit;font-weight:500;font-size:.88rem}.xs form input[type=file]::file-selector-button{margin-right:10px;border:0;border-radius:8px;background:#0112ff;color:#fff;font:inherit;font-weight:700;font-size:.82rem;padding:7px 12px;cursor:pointer}
.xs-hint{display:block;margin-top:5px;font-weight:500;font-size:.76rem;color:#5b6172;line-height:1.4}
.xs-vid{display:inline-flex;align-items:center;gap:8px;margin:0 0 12px;padding:9px 14px;border:1.5px solid #cfd4e2;border-radius:10px;background:#fff;color:#0112ff;font:inherit;font-weight:700;font-size:.86rem;cursor:pointer}.xs-vid:hover{border-color:#0112ff}
.xs-rev{margin:12px 0 0;font-size:.82rem;color:#4a5060;line-height:1.5;text-align:center}
.xs-hp{position:absolute;left:-9999px}.xs-ts{margin:0 0 8px}
.xs-msg{margin:12px 0 0;padding:11px 14px;border-radius:10px;font-size:.92rem;line-height:1.5}
.xs-msg.ok{background:#eaf7ef;color:#11663a}.xs-msg.bad{background:#fdecec;color:#a11919}
.xs-more{max-width:760px;margin:0 auto;padding:26px 24px 46px}
.xs-more details{border-top:1px solid #e4e7f0;padding:14px 0}.xs-more details:last-of-type{border-bottom:1px solid #e4e7f0}
.xs-more summary{cursor:pointer;font-weight:700;color:#0112ff;font-size:1rem}
.xs-more h3{font-size:1rem;margin:16px 0 4px;color:#111318}.xs-more p,.xs-more li{color:#4a5060;line-height:1.6;font-size:.95rem}.xs-more ol{padding-left:20px}
.xs-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.xs-row input{flex:1;min-width:200px;height:44px;padding:0 12px;border:1.5px solid #cfd4e2;border-radius:10px;font:inherit}
.xs-row .xs-btn{width:auto;margin:0;padding:0 20px;height:44px;line-height:44px}
.xs-find{text-align:center;color:#4a5060;font-size:.95rem;margin:22px 0 0}.xs-find a{color:#0112ff;font-weight:700}
.xs-fin{max-width:520px;margin:0 auto;padding:44px 24px 20px}.xs-fin p{color:#4a5060;line-height:1.6}
@media (max-width:820px){.xs-halves{grid-template-columns:1fr}.xs-half{padding:34px 20px 38px}.xs-half.a .xs-in{margin:0 auto}.xs-in{margin:0 auto}.xs h2{font-size:1.45rem}}
"""
CONSENT = '<label class="xs-ok"><input type="checkbox" name="consent" required><span>I agree that my profile is shown publicly after it is checked, and that the listing is a monthly subscription I can cancel any time. I will never charge anyone for a job or a visa.</span></label>'
TAIL = '<div class="xs-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' + CONSENT + '<div class="xs-ts"></div><button type="submit" class="xs-btn">Sign up</button><p class="xs-msg" hidden></p>'
opts = "".join(f"<option>{b}</option>" for b in BODIES)

MAIN = f"""<main class="xs">
  <h1 class="xs-h1">Join U Hirable as an expert</h1>
  <div class="xs-halves" id="xs-halves">
    <section class="xs-half a" id="consultant"><div class="xs-in">
      <span class="xs-free">FIRST MONTH FREE</span>
      <p class="xs-k">For licensed immigration consultants</p>
      <h2>Get clients who are planning to move</h2>
      <ul class="xs-pts"><li data-price="consultant">First month free, then $19 a month</li><li>Clients pay you directly. No commission</li><li>Your licence is checked on the official register</li></ul>
      <form class="xp-form" data-kind="consultant" novalidate>
        <label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email<input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Country you advise on<select name="cc" required></select></label>
        <label>Licensing body<select name="licenseBody" required><option value="">Choose…</option>{opts}</select></label>
        <label>Licence number<input type="text" name="licenseNo" maxlength="40" required></label>
        {TAIL}
      </form>
    </div></section>
    <section class="xs-half" id="local"><div class="xs-in">
      <span class="xs-free">FIRST MONTH FREE</span>
      <p class="xs-k">For people living abroad</p>
      <h2>Get paid for short calls about life in your city</h2>
      <ul class="xs-pts"><li data-price="local">First month free, then $7 a month</li><li>You set your own price and hours</li><li>We review your LinkedIn profile and CV</li></ul>
      <form class="xp-form" data-kind="local" novalidate>
        <label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email<input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Country you live in<select name="cc" required></select></label>
        <label>City<input type="text" name="city" maxlength="60" required></label>
        <label>LinkedIn profile link<input type="url" name="linkedin" maxlength="200" placeholder="https://www.linkedin.com/in/your-name" required></label>
        <label>Your CV (PDF, up to 3 MB)<input type="file" name="cv" accept="application/pdf,.pdf" required><small class="xs-hint">Sent to our review team only. Not kept on the site and never shown publicly.</small></label>
        <button type="button" class="xs-vid" aria-expanded="false" aria-controls="xs-vidf"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3.5v10l-6-3.5z"/></svg>Add a short intro video (optional)</button>
        <label id="xs-vidf" hidden>Link to your video (Loom, YouTube or Google Drive)<input type="url" name="video" maxlength="300" placeholder="https://"></label>
        {TAIL}
        <p class="xs-rev">We review every application. If needed, we may ask for a short video call.</p>
      </form>
    </div></section>
  </div>

  <section class="xs-fin" id="finish" hidden>
    <span class="xs-free">FIRST MONTH FREE</span>
    <h2 id="xs-fin-h">One last step</h2>
    <p>This is what clients see on your profile. After you save, you go to PayPal to start your free month.</p>
    <form id="xs-fin-form" novalidate>
      <label id="xs-fin-role" hidden>What you do there (your job or role)<input type="text" name="role" maxlength="90"></label>
      <label>Price per session (US dollars)<input type="number" name="price" min="5" max="2000" inputmode="numeric" required></label>
      <label>Your booking link (Calendly, Cal.com or similar)<input type="url" name="booking" maxlength="300" placeholder="https://" required></label>
      <label>Languages you speak<input type="text" name="languages" maxlength="120" required></label>
      <label>Years of experience<input type="number" name="years" min="0" max="60" inputmode="numeric" required></label>
      <label>About your sessions: who you help and what a session covers (no links) <span id="xs-fin-count">0 / 700</span><textarea name="bio" minlength="80" maxlength="700" required></textarea></label>
      <button type="submit" class="xs-btn">Save and continue</button>
    </form>
    <p class="xs-msg" id="xs-fin-msg" hidden></p>
  </section>

  <div class="xs-more">
    <details id="status"><summary>Already signed up? Check your status</summary>
      <div class="xs-row"><input type="email" id="xs-st-email" placeholder="The email you signed up with" autocomplete="email" aria-label="Your email"><button type="button" class="xs-btn" id="xs-st-go">Check</button></div>
      <p class="xs-msg" id="xs-st-msg" hidden></p>
      <a class="xs-btn" id="xs-st-next" hidden style="margin-top:12px">Finish and start my free month</a>
    </details>
    <details id="details"><summary>More details: how it works, prices and questions</summary>
      <h3>How it works</h3>
      <ol><li>Sign up above. It takes a minute.</li><li>We review your licence, or your LinkedIn profile and CV, within a day or two.</li><li>You get one link by email: add your price and booking link, then start your free month.</li><li>Your profile goes live. Clients book your calendar and pay you directly.</li></ol>
      {"".join(f"<h3>{q}</h3><p>{a}</p>" for q, a in FAQ)}
    </details>
  </div>
</main>"""

page = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="canonical" href="{URL}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{TITLE} | U Hirable</title>
  <meta name="description" content="{DESC}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="U Hirable">
  <meta property="og:title" content="{TITLE}">
  <meta property="og:description" content="{DESC}">
  <meta property="og:url" content="{URL}">
  <meta property="og:image" content="https://uhirable.com/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
{links}
  <script>if(location.hash==="#consultants")location.hash="#consultant";else if(location.hash==="#locals")location.hash="#local";</script>
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
  <style>{CSS}</style>
</head>
<body>
{top.strip()}
{MAIN}
{foot.strip()}
{countries}
  <script src="script.js?v={script_v}"></script>
  <script src="experts-signup.js?v=3"></script>
  <script data-goatcounter="https://uhirable.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
{track}
</body>
</html>
"""
open("experts.html", "w", encoding="utf-8").write(page)

def stub(name, anchor, label):
    to = "experts.html#" + anchor
    open(name, "w", encoding="utf-8").write(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{label} | U Hirable</title>
  <meta name="robots" content="noindex">
  <link rel="canonical" href="{URL}">
  <script>location.replace("experts.html" + location.search + (location.hash === "#status" ? "#status" : "#{anchor}"));</script>
  <meta http-equiv="refresh" content="0;url={to}">
</head>
<body><p>This page has moved: <a href="{to}">{label}</a>.</p></body>
</html>
""")
stub("immigration-experts.html", "consultant", "Join U Hirable as an immigration consultant")
stub("ask-someone-living-there.html", "local", "Join U Hirable as a local expert")
print("ok", len(page))
