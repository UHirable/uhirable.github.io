#!/usr/bin/env python3
"""Builds experts.html: the sign-up page for licensed immigration consultants (white page, blue buttons), ONE form:
name, email, country (7 countries only), licensing (follows the country), licence number, price per session,
booking link (Cal.com or Calendly) and languages (search and pick several). No second step after approval:
the approval email link goes straight to PayPal. People living abroad are no longer listed (closed 5 Dec 2026).
ask-someone-living-there.html is a small page that sends visitors to the consultants directory.
Clients looking for a consultant use immigration-experts.html and the country pages (tools/build_expert_country_pages.py).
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
TITLE = "Join U Hirable as a Licensed Immigration Consultant"
DESC = "Licensed immigration consultants: get clients who are planning to move. One short form, your licence checked on the official register, clients book and pay you directly. First month free."
# Same order and wording as LICENSING / CNAME in worker/experts.js
COUNTRIES = [("ca", "Canada", "CICC (Canada)"), ("gb", "United Kingdom", "OISC/IAA (UK)"), ("au", "Australia", "MARA (Australia)"),
             ("nz", "New Zealand", "IAA (New Zealand)"), ("us", "United States", "US attorney / DOJ accredited"),
             ("de", "Germany", "Rechtsanwalt (Germany)"), ("ie", "Ireland", "Solicitor (Ireland)")]
LANGS = ["Abkhazian", "Afar", "Afrikaans", "Akan", "Albanian", "Amharic", "Arabic", "Aragonese", "Armenian", "Assamese", "Aymara", "Azerbaijani", "Bambara", "Bangla", "Bashkir", "Basque", "Belarusian", "Bislama", "Bosnian", "Breton", "Bulgarian", "Burmese", "Cantonese", "Catalan", "Chamorro", "Chechen", "Chinese", "Chuvash", "Cornish", "Corsican", "Cree", "Croatian", "Czech", "Danish", "Divehi", "Dutch", "Dzongkha", "English", "Esperanto", "Estonian", "Ewe", "Faroese", "Fijian", "Filipino", "Finnish", "French", "Fula", "Galician", "Ganda", "Georgian", "German", "Greek", "Guarani", "Gujarati", "Haitian Creole", "Hausa", "Hebrew", "Herero", "Hindi", "Hiri Motu", "Hokkien", "Hungarian", "Icelandic", "Igbo", "Indonesian", "Inuktitut", "Inupiaq", "Irish", "Italian", "Japanese", "Javanese", "Kalaallisut", "Kannada", "Kashmiri", "Kazakh", "Khmer", "Kikuyu", "Kinyarwanda", "Komi", "Kongo", "Korean", "Kuanyama", "Kurdish", "Kyrgyz", "Lao", "Latin", "Latvian", "Limburgish", "Lingala", "Lithuanian", "Luba-Katanga", "Luxembourgish", "Macedonian", "Malagasy", "Malay", "Malayalam", "Maltese", "Mandarin", "Manx", "Marathi", "Marshallese", "Mongolian", "Māori", "Nauru", "Navajo", "Ndonga", "Nepali", "North Ndebele", "Northern Sami", "Norwegian", "Norwegian Bokmål", "Norwegian Nynorsk", "Nyanja", "Occitan", "Odia", "Oromo", "Ossetic", "Pashto", "Persian", "Polish", "Portuguese", "Punjabi", "Quechua", "Romanian", "Romansh", "Rundi", "Russian", "Samoan", "Sango", "Sanskrit", "Sardinian", "Scottish Gaelic", "Serbian", "Serbo-Croatian", "Shona", "Sichuan Yi", "Sindhi", "Sinhala", "Slovak", "Slovenian", "Somali", "South Ndebele", "Southern Sotho", "Spanish", "Sundanese", "Swahili", "Swati", "Swedish", "Tagalog", "Tahitian", "Tajik", "Tamil", "Tatar", "Telugu", "Thai", "Tibetan", "Tigrinya", "Tongan", "Tsonga", "Tswana", "Turkish", "Turkmen", "Twi", "Ukrainian", "Urdu", "Uyghur", "Uzbek", "Venda", "Vietnamese", "Walloon", "Welsh", "Western Frisian", "Wolof", "Xhosa", "Yiddish", "Yoruba", "Zhuang", "Zulu"]
FAQ = [
    ("What does it cost?", "The first month is free. After that it is a flat monthly listing: $19 a month for the first 5 consultants who join (kept for as long as they stay), and $25 a month for everyone after. You pay by PayPal and can cancel any time."),
    ("Does U Hirable take a commission?", "No. Clients book and pay you on your own Cal.com or Calendly page. U Hirable is a directory and holds no money."),
    ("I don't have a booking page yet.", "Cal.com is free for individuals and lets clients pay you when they book. Make your page there, set your price, and paste the link in the form."),
    ("How is my licence checked?", "We look up your licence number on the official register of your regulator, usually within a day or two."),
    ("What happens after I sign up?", "Once your licence is checked, you get one email with one link. It takes you to PayPal to start your free month, and your profile goes live right after."),
    ("Can I charge for a job or a visa?", "Never. You sell your time and advice only. Only governments issue visas, and nobody genuine sells a job."),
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
.xs-red{background:#fdecec;border:1px solid #f3b6b6;color:#8f1414;border-radius:12px;padding:12px 14px;font-size:.88rem;line-height:1.55;margin:0 0 18px}
.xs-red b{color:#a11919}
.xs-steps{margin:6px 0 0;padding:0;list-style:none;counter-reset:s}.xs-steps li{counter-increment:s;position:relative;padding:0 0 12px 36px;font-size:.93rem;line-height:1.5;color:#3a4050}
.xs-steps li:before{content:counter(s);position:absolute;left:0;top:-1px;width:24px;height:24px;border-radius:50%;background:#0112ff;color:#fff;font-weight:800;font-size:.8rem;display:flex;align-items:center;justify-content:center}
.xs-steps b{color:#111318}
.xs form label,.xs form .xs-lab{display:block;font-size:.82rem;font-weight:600;color:#111318;margin:0 0 12px}
.xs form input[type=text],.xs form input[type=email],.xs form input[type=url],.xs form input[type=number],.xs form select{display:block;width:100%;box-sizing:border-box;height:44px;margin-top:5px;padding:0 12px;border:1.5px solid #cfd4e2;border-radius:10px;background:#fff;color:#111318;font:inherit;font-weight:500}
.xs form input:focus,.xs form select:focus{outline:none;border-color:#0112ff;box-shadow:0 0 0 3px rgba(1,18,255,.12)}
.xs-two{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}
.xs-pre{position:relative;display:block;margin-top:5px}.xs-pre>span{position:absolute;left:13px;top:0;height:44px;line-height:44px;color:#5b6172;font-weight:600}.xs form .xs-pre input{margin-top:0;padding-left:26px}
.xs [hidden]{display:none!important}
.xs-hint{display:block;margin-top:5px;font-weight:500;font-size:.76rem;color:#5b6172;line-height:1.4}.xs-hint a{color:#0112ff;font-weight:700}
.xs-lg{position:relative;margin-top:5px}
.xs-lg-box{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:44px;box-sizing:border-box;padding:6px 8px;border:1.5px solid #cfd4e2;border-radius:10px;background:#fff;cursor:text}
.xs-lg-box:focus-within{border-color:#0112ff;box-shadow:0 0 0 3px rgba(1,18,255,.12)}
.xs-lg-chip{display:inline-flex;align-items:center;gap:4px;background:#eef0ff;color:#0112ff;font-weight:700;font-size:.82rem;padding:4px 6px 4px 10px;border-radius:99px}
.xs-lg-chip button{border:0;background:none;color:#0112ff;font-size:1rem;line-height:1;cursor:pointer;padding:0 3px}
.xs-lg-box input{flex:1;min-width:120px;border:0!important;outline:none;height:30px!important;margin:0!important;padding:0 4px!important;box-shadow:none!important;font:inherit;font-weight:500}
.xs-lg-list{position:absolute;left:0;right:0;top:100%;z-index:20;margin:4px 0 0;padding:4px;list-style:none;max-height:220px;overflow:auto;background:#fff;border:1.5px solid #cfd4e2;border-radius:10px;box-shadow:0 12px 28px -12px rgba(5,11,63,.35)}
.xs-lg-list li{padding:8px 10px;border-radius:8px;cursor:pointer;font-weight:500;font-size:.92rem}.xs-lg-list li.on,.xs-lg-list li:hover{background:#eef0ff;color:#0112ff}
.xs-ok{display:flex!important;flex-direction:row!important;flex-wrap:nowrap;gap:9px;align-items:flex-start;font-weight:500!important;color:#4a5060!important;font-size:.8rem!important;line-height:1.5}
.xs form .xs-ok input[type=checkbox]{display:inline-block;width:16px;height:16px;min-width:16px;margin:3px 0 0;padding:0;flex:none}.xs-ok span{flex:1}
.xs-btn{display:block;width:100%;border:0;cursor:pointer;text-align:center;background:#0112ff;color:#fff!important;font:inherit;font-weight:700;font-size:1rem;border-radius:10px;padding:14px;margin-top:6px;text-decoration:none}
.xs-btn:hover{background:#000ed6}.xs-btn:disabled{opacity:.6}
.xs-hp{position:absolute;left:-9999px}.xs-ts{margin:0 0 8px}
.xs-msg{margin:12px 0 0;padding:11px 14px;border-radius:10px;font-size:.92rem;line-height:1.5}
.xs-msg.ok{background:#eaf7ef;color:#11663a}.xs-msg.bad{background:#fdecec;color:#a11919}
.xs-more{max-width:760px;margin:0 auto;padding:26px 24px 46px}
.xs-more details{border-top:1px solid #e4e7f0;padding:14px 0}.xs-more details:last-of-type{border-bottom:1px solid #e4e7f0}
.xs-more summary{cursor:pointer;font-weight:700;color:#0112ff;font-size:1rem}
.xs-more h3{font-size:1rem;margin:16px 0 4px;color:#111318}.xs-more p{color:#4a5060;line-height:1.6;font-size:.95rem}
.xs-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.xs-row input{flex:1;min-width:200px;height:44px;padding:0 12px;border:1.5px solid #cfd4e2;border-radius:10px;font:inherit}
.xs-row .xs-btn{width:auto;margin:0;padding:0 20px;height:44px;line-height:44px}
@media (max-width:820px){.xs-how{display:none}.xs-half.a{padding-bottom:8px!important}.xs-halves{grid-template-columns:1fr}.xs-half{padding:34px 20px 38px}.xs-half.a .xs-in{margin:0 auto}.xs-in{margin:0 auto}.xs h2{font-size:1.45rem}}
@media (max-width:420px){.xs-two{grid-template-columns:1fr}}
"""
CONSENT = '<label class="xs-ok"><input type="checkbox" name="consent" required><span>I agree that my profile is shown publicly after my licence is checked, and that the listing is a monthly subscription I can cancel any time. I will never charge anyone for a job or a visa.</span></label>'
SHORT = {"CICC (Canada)": "CICC", "OISC/IAA (UK)": "OISC/IAA", "MARA (Australia)": "MARA", "IAA (New Zealand)": "IAA",
         "US attorney / DOJ accredited": "US attorney / DOJ accredited", "Rechtsanwalt (Germany)": "Rechtsanwalt", "Solicitor (Ireland)": "Solicitor"}
copts = "".join(f'<option value="{c}" data-lic="{l}">{n} ({SHORT[l]})</option>' for c, n, l in COUNTRIES)

MAIN = f"""<main class="xs">
  <h1 class="xs-h1">Join U Hirable as a licensed immigration consultant</h1>
  <div class="xs-halves" id="xs-halves">
    <section class="xs-half a"><div class="xs-in">
      <span class="xs-free">FIRST MONTH FREE</span>
      <p class="xs-k">For Licensed Immigration Consultants</p>
      <h2>Get clients who are planning to move</h2>
      <ul class="xs-pts"><li data-price="consultant">First month free. Then $19 a month for the first 5 consultants, $25 a month after</li><li>Clients book and pay you directly. No commission</li><li>Your licence is checked on the official register</li></ul>
      <div class="xs-how"><h3 style="font-size:1rem;margin:22px 0 10px;color:#111318">How it works</h3>
      <ol class="xs-steps">
        <li><b>Fill in the form.</b> It takes two minutes.</li>
        <li><b>We check your licence</b> on the official register, within a day or two.</li>
        <li><b>You get one link by email.</b> It starts your free month on PayPal.</li>
        <li><b>Your profile goes live.</b> Clients book and pay you on your own booking page.</li>
      </ol></div>
    </div></section>
    <section class="xs-half" id="consultant"><div class="xs-in">
      <p class="xs-red"><b>Bookings and payments happen on your own Cal.com or Calendly page</b>, directly between you and your client. U Hirable takes no commission and holds no money. Clients are told to pay only through your booking page, never outside it.</p>
      <form class="xp-form" data-kind="consultant" novalidate>
        <label>Full name<input type="text" name="name" maxlength="60" autocomplete="name" required></label>
        <label>Email<input type="email" name="email" maxlength="120" autocomplete="email" required></label>
        <label>Licensing<select name="cc" required><option value="">Choose the country and licensing…</option>{copts}</select></label>
        <label>Licence number<input type="text" name="licenseNo" maxlength="40" required></label>
        <label>Price per session (US dollars)<span class="xs-pre"><span>$</span><input type="number" name="price" min="0" max="2000" step="1" inputmode="numeric" placeholder="120" required></span><small class="xs-hint">Put 0 if your first session is free.</small></label>
        <label>Your booking link (Cal.com or Calendly)<input type="url" name="booking" maxlength="300" placeholder="https://cal.com/your-name" required><small class="xs-hint">Where clients pick a time and pay you. No booking page yet? <a href="https://cal.com/signup" target="_blank" rel="noopener">Cal.com</a> is free for individuals.</small></label>
        <div class="xs-lab">Languages you speak
          <div class="xs-lg" id="xs-lg"><div class="xs-lg-box"><input type="text" id="xs-lg-in" placeholder="Type to search, pick as many as you speak" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="xs-lg-list" aria-label="Languages you speak"></div><ul class="xs-lg-list" id="xs-lg-list" role="listbox" hidden></ul></div>
          <input type="hidden" name="languages">
        </div>
        <div class="xs-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
        {CONSENT}
        <div class="xs-ts"></div><button type="submit" class="xs-btn">Sign up</button><p class="xs-msg" hidden></p>
      </form>
    </div></section>
  </div>

  <div class="xs-more">
    <details id="status"><summary>Already signed up? Check your status</summary>
      <div class="xs-row"><input type="email" id="xs-st-email" placeholder="The email you signed up with" autocomplete="email" aria-label="Your email"><button type="button" class="xs-btn" id="xs-st-go">Check</button></div>
      <p class="xs-msg" id="xs-st-msg" hidden></p>
      <a class="xs-btn" id="xs-st-next" hidden style="margin-top:12px">Start my free month</a>
    </details>
    <details id="details"><summary>Questions: prices, booking page, licence check</summary>
      {"".join(f"<h3>{q}</h3><p>{a}</p>" for q, a in FAQ)}
    </details>
    <p style="text-align:center;color:#4a5060;margin:22px 0 0">Looking for a consultant? <a href="immigration-experts.html" style="color:#0112ff;font-weight:700">See the licensed immigration consultants</a></p>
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
  <script>if(location.hash==="#consultants"||location.hash==="#local"||location.hash==="#locals"||location.hash==="#finish")location.hash="#consultant";</script>
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
  <style>{CSS}</style>
</head>
<body>
{top.strip()}
{MAIN}
{foot.strip()}
  <script>window.XS_LANGS={json.dumps(LANGS, ensure_ascii=False)};</script>
  <script src="script.js?v={script_v}"></script>
  <script src="experts-signup.js?v=4"></script>
  <script data-goatcounter="https://uhirable.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
{track}
</body>
</html>
"""
open("experts.html", "w", encoding="utf-8").write(page)

# The old directory addresses: immigration-experts.html is now the consultants directory (tools/build_expert_country_pages.py);
# ask-someone-living-there.html sends visitors there.
open("ask-someone-living-there.html", "w", encoding="utf-8").write("""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Licensed immigration consultants | U Hirable</title>
  <meta name="robots" content="noindex">
  <link rel="canonical" href="https://uhirable.com/immigration-experts.html">
  <script>location.replace("immigration-experts.html");</script>
  <meta http-equiv="refresh" content="0;url=immigration-experts.html">
</head>
<body><p>This page has moved: <a href="immigration-experts.html">Licensed immigration consultants</a>.</p></body>
</html>
""")
print("ok", len(page))
