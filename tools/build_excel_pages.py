#!/usr/bin/env python3
"""Builds the pages of the paid Excel lists:
  uk-visa-sponsors-excel.html, canada-lmia-employers-excel.html  -> "what you get", with the Pay and download button
  excel-thanks.html                                              -> where PayPal sends the buyer back; gives the download
The header and footer come from about.html, so run this again after a menu or footer change (python3 tools/build_excel_pages.py).
The payment itself is in worker/excel.js. The numbers below describe the two files that were uploaded on /excel-admin:
change them here when a new file is uploaded.
"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
SITE = "https://uhirable.com/"
shell = open("about.html", encoding="utf-8").read()
TOP = shell[shell.index("<body>"):shell.index("<main")]
FOOT = shell[shell.index("</main>") + len("</main>"):]
STYLE = re.search(r'<link rel="stylesheet" href="style\.css\?v=\d+">', shell).group(0)
esc = html.escape

CSS = """<style>
.xl{max-width:1040px;margin:0 auto;padding:0 20px 56px;color:#050b3f}
.xl-hero{background:linear-gradient(135deg,#0112ff 0%,#3b6bff 100%);color:#fff;border-radius:26px;padding:44px 40px;margin:26px 0 22px;display:grid;grid-template-columns:1.25fr .75fr;gap:28px;align-items:center}
.xl-tag{display:inline-block;background:#ffc93c;color:#3d2c00;font-weight:800;font-size:.78rem;letter-spacing:1.2px;padding:6px 12px;border-radius:30px}
.xl-hero h1{font-size:2.35rem;line-height:1.12;margin:14px 0 12px;color:#fff}
.xl-hero p{font-size:1.08rem;line-height:1.55;color:#e6ebff;margin:0;max-width:520px}
.xl-buy{background:#fff;border-radius:20px;padding:24px 22px;text-align:center;color:#050b3f;scroll-margin-top:90px}
.xl-price{font-size:3rem;font-weight:800;line-height:1;color:#0112ff}
.xl-price small{display:block;font-size:.9rem;font-weight:700;color:#3a416f;margin-top:8px}
.xl form{margin:0}
.xl-btn{display:block;width:100%;margin:18px 0 10px;background:#ffc93c;color:#050b3f;border:0;border-radius:12px;padding:15px 10px;font-family:inherit;font-weight:800;font-size:1.05rem;cursor:pointer;text-decoration:none;text-align:center}
.xl-btn[disabled]{opacity:.65;cursor:wait}
.xl-safe{font-size:.82rem;color:#5b6478;line-height:1.4}
.xl-note{margin:0 0 14px;padding:12px 14px;border-radius:12px;font-size:.92rem;line-height:1.45;font-weight:700;background:#fff3cf;color:#5a3f00;text-align:left}
.xl-nums{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:0 0 34px}
.xl-num{background:#fff;border:1.5px solid #dde1ff;border-radius:18px;padding:20px 14px;text-align:center}
.xl-num b{display:block;font-size:1.9rem;font-weight:800;color:#0112ff;line-height:1.1}
.xl-num span{display:block;margin-top:6px;font-size:.92rem;color:#3a416f;font-weight:600}
.xl h2{font-size:1.6rem;margin:0 0 6px;color:#050b3f}
.xl-sub{color:#3a416f;margin:0 0 18px;font-size:1rem}
.xl-cols{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:34px}
.xl-col{background:#fff;border:1.5px solid #dde1ff;border-radius:18px;padding:18px 18px 16px}
.xl-col i{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:#0112ff;color:#fff;font-style:normal;font-weight:800;font-size:.95rem}
.xl-col.g i{background:#ffc93c;color:#050b3f}
.xl-col h3{font-size:1.06rem;margin:12px 0 5px;color:#050b3f}
.xl-col p{margin:0;font-size:.94rem;line-height:1.5;color:#3a416f}
.xl-shot{background:#fff;border:1.5px solid #dde1ff;border-radius:18px;padding:14px;margin:0 0 34px}
.xl-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:8px}
.xl-shot img{display:block;width:100%;min-width:900px;height:auto}
.xl-shot figcaption{font-size:.88rem;color:#5b6478;margin-top:10px;text-align:center}
.xl-list{background:#fff8e1;border:1.5px solid #f0d27a;border-radius:18px;padding:20px 24px;margin-bottom:28px}
.xl-list ul{margin:8px 0 0;padding-left:20px;color:#3d2c00;line-height:1.7;font-size:.98rem}
.xl-end{background:#050b3f;border-radius:22px;padding:28px 30px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;color:#fff}
.xl-end b{font-size:1.3rem}.xl-end span{display:block;color:#c9d2ff;font-size:.95rem;margin-top:4px}
.xl-end .xl-btn{width:auto;margin:0;padding:15px 26px}
.xl-back{margin:22px 0 0;text-align:center;font-size:.95rem}.xl-back a{color:#0112ff;font-weight:700}
.xl-card{background:#fff;border:1.5px solid #dde1ff;border-radius:22px;padding:34px 30px;margin:34px auto 0;max-width:640px;text-align:center}
.xl-card h1{font-size:1.7rem;margin:0 0 10px;color:#050b3f}
.xl-card p{margin:0 0 12px;color:#3a416f;line-height:1.6}
.xl-card .xl-btn{max-width:360px;margin:20px auto 12px}
.xl-card .ok{color:#0b7a43}.xl-card .bad{color:#a11919;font-weight:700}
.xl-ord{font-size:.88rem;color:#5b6478}
@media (max-width:820px){.xl-hero{grid-template-columns:1fr;padding:30px 22px}.xl-hero h1{font-size:1.75rem}.xl-nums{grid-template-columns:1fr 1fr}.xl-cols{grid-template-columns:1fr}.xl-end .xl-btn{width:100%}.xl-num b{font-size:1.5rem}}
</style>"""

# Shown when the buy step sent the visitor back (?pay=...). Written by the small script at the end of the page.
PAY_JS = """<script>
(function () {
  var why = (location.search.match(/[?&]pay=([a-z]+)/) || [])[1]; if (!why) return;
  var text = { cancelled: "You left PayPal before paying, so you have not been charged. You can try again whenever you like.",
    soon: "The file is being prepared and payment opens very soon. Please come back in a little while.",
    busy: "Many people are paying right now. Please try again in a few minutes.",
    paypal: "PayPal did not answer. Please try again in a minute. You have not been charged." }[why];
  if (!text) return;
  var box = document.getElementById("buy"), p = document.createElement("p"); p.className = "xl-note"; p.textContent = text; box.insertBefore(p, box.firstChild);
})();
document.querySelectorAll(".xl form").forEach(function (f) { f.addEventListener("submit", function () { var b = f.querySelector("button"); b.disabled = true; b.textContent = "Opening PayPal…"; }); });
</script>"""

def head(path, title, desc, extra="", ld=None, robots=""):
    url = SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <link rel="canonical" href="{url}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(desc)}">{robots}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="U Hirable">
  <meta property="og:title" content="{esc(title.replace(' | U Hirable', ''))}">
  <meta property="og:description" content="{esc(desc)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="https://uhirable.com/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="627">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="favicon.png" sizes="192x192" type="image/png">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <link rel="preload" href="fonts/plus-jakarta-sans.woff2" as="font" type="font/woff2" crossorigin>
  {STYLE}
{('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>') if ld else ''}
{CSS}{extra}
</head>
"""

def buy(p, label="Pay and download"):
    return f'<form method="post" action="/api/excel/buy"><input type="hidden" name="p" value="{p}"><button class="xl-btn" type="submit">{label}</button></form>'

PAGES = {
    "uk": dict(
        path="uk-visa-sponsors-excel", price="5", crumb="UK visa sponsors in Excel", back=("/uk-visa-sponsors", "Back to the UK visa sponsors search"),
        title="UK Visa Sponsors List in Excel: 127,355 Companies | U Hirable",
        desc="The full UK register of licensed visa sponsors in one Excel file: 127,355 companies with town, rating, visa routes and a careers-page link. $5, one payment.",
        h1="Every UK visa sponsor, in one Excel file",
        lead="The full official register of companies licensed to sponsor workers in the UK. Filter it by city, rating and visa route, and keep it on your computer.",
        nums=[("127,355", "licensed sponsors"), ("12", "big cities, one sheet each"), ("6", "details for every company"), ("11 Dec 2026", "date of the official register")],
        cols_sub="Six columns, the same for all 127,355 companies.",
        cols=[("Company name", "Exactly as it is written on the official Home Office register.", ""),
              ("Town or city", "Where the company is registered. Filter to see only your city.", ""),
              ("Rating", "A rating, B rating or Provisional, in colour so you spot it at once.", ""),
              ("Visa routes", "Skilled Worker, Global Business Mobility, Scale-up and the other routes each company holds.", ""),
              ("Find its careers page", "One click opens a Google search for that company, so you reach its website and careers page fast.", " g"),
              ("Live jobs in its city", "One click opens the live jobs for that city on U Hirable.", " g")],
        shot=("excel-uk-list.png", 1065, 304, "The Excel file: company, town, rating, visa routes and two links for each row",
              'The "All UK" sheet. London, Birmingham, Manchester and 9 more cities also have a sheet of their own.'),
        know=["This is a list of companies that hold a sponsor licence. It is not a list of open jobs.",
              "A licence does not mean the company is hiring now. Always check the job advert.",
              "The file is an Excel workbook (.xlsx), about 10 MB. It opens in Excel, Google Sheets and Numbers.",
              "The data comes from the UK Home Office register as published on 11 December 2026.",
              "The register is free on GOV.UK as a raw spreadsheet. You pay for the cleaned, filtered file with city sheets and one-click links.",
              "Your download link works for 7 days after you pay."],
        end=("The full UK list: $5", "127,355 companies. One file. One payment."),
        product="UK visa sponsors list (Excel)", unit="company"),
    "ca": dict(
        path="canada-lmia-employers-excel", price="4", crumb="Canada LMIA employers in Excel", back=("/canada-lmia-employers", "Back to the Canada LMIA employers search"),
        title="Canada LMIA Employers List in Excel: 26,428 Employers | U Hirable",
        desc="Every employer in Canada with a positive LMIA in the last four published quarters, in one Excel file: 26,428 employers with city, province, positions and occupations. $4.",
        h1="Every Canada LMIA employer, in one Excel file",
        lead="All employers in Canada that received a positive LMIA in the last four published quarters. Filter by province, city and occupation, and keep it on your computer.",
        nums=[("26,428", "employers with a positive LMIA"), ("10", "provinces, one sheet each"), ("8", "details for every employer"), ("Jul 2025 to Jun 2026", "the period the list covers")],
        cols_sub="Eight columns, the same for all 26,428 employers.",
        cols=[("Employer name", "Exactly as it is written on the Government of Canada list.", ""),
              ("City", "Where the job is located. Filter to see only your city.", ""),
              ("Province", "Filter by province, or open the sheet of one province.", ""),
              ("Positions approved", "How many positions were approved for that employer.", ""),
              ("Occupations approved", "The kinds of jobs the approvals were for, such as cooks or truck drivers.", ""),
              ("Latest approval", "The most recent quarter in which the employer was approved.", ""),
              ("Find its careers page", "One click opens a Google search for that employer, so you reach its website fast.", " g"),
              ("Live jobs in its area", "One click opens the live jobs for that city or province on U Hirable.", " g")],
        shot=("excel-canada-list.png", 1051, 226, "The Excel file: employer, city, province, positions, occupations, latest approval and two links for each row",
              'The "All Canada" sheet. Ontario, Quebec, British Columbia, Alberta and 6 more provinces also have a sheet of their own.'),
        know=["This is a list of employers that received a positive LMIA. It is not a list of open jobs.",
              "A past approval does not mean the employer is hiring now. Always check the job advert.",
              "The file is an Excel workbook (.xlsx), about 4 MB. It opens in Excel, Google Sheets and Numbers.",
              "The data comes from the Government of Canada (ESDC) list for 2025 quarter 3 to 2026 quarter 2, published on 30 October 2026.",
              "The list is free on Open Canada as raw files. You pay for the cleaned, filtered file with province sheets and one-click links.",
              "Your download link works for 7 days after you pay."],
        end=("The full Canada list: $4", "26,428 employers. One file. One payment."),
        product="Canada LMIA employers list (Excel)"),
    "us": dict(
        path="us-h1b-sponsors-excel", price="5", crumb="US H-1B visa sponsors in Excel", back=("/us-h1b-sponsors", "Back to the US H-1B sponsors search"),
        title="H-1B Visa Sponsors List in Excel: 57,820 US Employers | U Hirable",
        desc="Every US employer with H-1B filings certified from October 2025 to September 2026, in one Excel file: 57,820 employers with state, filings, job types and median pay. $5.",
        h1="Every US H-1B sponsor, in one Excel file",
        lead="All employers whose H-1B filings were certified by the US Department of Labor in the last 12 published months. Filter by state, city and job type, sort by pay, and keep it on your computer.",
        nums=[("57,820", "employers with certified H-1B filings"), ("12", "biggest states, one sheet each"), ("9", "details for every employer"), ("Oct 2025 to Sep 2026", "the period the list covers")],
        cols_sub="Nine columns, the same for all 57,820 employers.",
        cols=[("Employer name", "As it is written on the Department of Labor filings.", ""),
              ("City and state", "Where the head office is. Filter to see only your state.", ""),
              ("H-1B filings certified", "How many H-1B applications were certified for that employer in the period.", ""),
              ("Main job types", "The kinds of jobs the filings were for, such as software developers or accountants.", ""),
              ("Median yearly pay offered", "The middle yearly wage on the employer's filings, shown when it has 3 or more.", ""),
              ("Where the jobs are", "The states where most of its H-1B jobs are, which can differ from the head office.", ""),
              ("Find its careers page", "One click opens a Google search for that employer, so you reach its website fast.", " g"),
              ("Same state on U Hirable", "One click opens the H-1B sponsors of that state on U Hirable.", " g")],
        shot=("excel-us-list.png", 1054, 190, "The Excel file: employer, city, state, H-1B filings, job types, median pay, work states and two links for each row",
              'The "All US" sheet. California, New York, Texas, New Jersey and 8 more states also have a sheet of their own.'),
        know=["This is a list of employers whose H-1B filings were certified. It is not a list of open jobs.",
              "A past filing does not mean the employer is hiring now, or that a job comes with sponsorship. Always check the job advert.",
              "The file is an Excel workbook (.xlsx), about 8 MB. It opens in Excel, Google Sheets and Numbers.",
              "The data comes from the US Department of Labor H-1B (LCA) disclosure data, certified filings from 1 October 2025 to 30 September 2026.",
              "The disclosure data is free on dol.gov as large raw files. You pay for the cleaned file with one row per employer, state sheets, median pay and one-click links.",
              "Your download link works for 7 days after you pay."],
        end=("The full US list: $5", "57,820 employers. One file. One payment."),
        product="US H-1B visa sponsors list (Excel)"),
    "au": dict(
        path="australia-labour-agreements-excel", price="3", crumb="Australia labour agreements in Excel", back=("/australia-labour-agreement-sponsors", "Back to the Australia labour agreements"),
        unit="agreement",
        title="Australia Labour Agreements List in Excel: 6,382 Agreements | U Hirable",
        desc="Every current labour agreement in Australia in one Excel file: 6,382 agreements held by 6,040 employers, with agreement type, start and end dates. $3.",
        h1="Every Australia labour agreement, in one Excel file",
        lead="All current labour agreements on the Department of Home Affairs list. Filter by industry or DAMA region, such as Aged Care, Dairy, Horticulture or Minister of Religion, and keep it on your computer.",
        nums=[("6,382", "current labour agreements"), ("6,040", "employers that hold them"), ("26", "agreement types, one sheet each"), ("30 Sep 2026", "date of the official list")],
        cols_sub="Six columns, the same for all 6,382 agreements.",
        cols=[("Employer name", "Exactly as it is written on the Department of Home Affairs list.", ""),
              ("Agreement type", "The industry or DAMA region, such as Aged Care, Dairy or Northern Territory DAMA. Filter to see only one.", ""),
              ("Agreement start", "The date the agreement started.", ""),
              ("Agreement end", "The date it ends, so you can sort and skip agreements that end soon.", ""),
              ("Find its careers page", "One click opens a Google search for that employer, so you reach its website fast.", " g"),
              ("Same agreement type on U Hirable", "One click opens that agreement type on U Hirable, with live jobs in Australia.", " g")],
        shot=("excel-australia-list.png", 1069, 278, "The Excel file: employer, agreement type, start date, end date and two links for each row",
              'The "All Australia" sheet. Aged Care, Dairy, Horticulture, Minister of Religion, every DAMA region and the other types also have a sheet of their own.'),
        know=["This is a list of labour agreements. It is not a list of open jobs, and not every employer that can sponsor a visa in Australia.",
              "An agreement does not mean the employer is hiring now. Always check the job advert.",
              "The file is an Excel workbook (.xlsx), under 1 MB. It opens in Excel, Google Sheets and Numbers.",
              "The data comes from the Department of Home Affairs list of current labour agreements, current as at 30 September 2026.",
              "The list is free on immi.homeaffairs.gov.au as one long web page. You pay for the cleaned file with one sheet per agreement type, real dates you can sort and one-click links.",
              "Your download link works for 7 days after you pay."],
        end=("The full Australia list: $3", "6,382 agreements. One file. One payment."),
        product="Australia labour agreements list (Excel)"),
}

def product_page(p, d):
    url = SITE + d["path"]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "name": d["title"].replace(" | U Hirable", ""), "description": d["desc"], "url": url, "isPartOf": {"@type": "WebSite", "name": "U Hirable", "url": SITE}},
        {"@type": "Product", "name": d["product"], "description": d["desc"], "image": SITE + d["shot"][0], "brand": {"@type": "Brand", "name": "U Hirable"},
         "offers": {"@type": "Offer", "price": d["price"] + ".00", "priceCurrency": "USD", "availability": "https://schema.org/InStock", "url": url,
                    "shippingDetails": {"@type": "OfferShippingDetails", "shippingRate": {"@type": "MonetaryAmount", "value": "0", "currency": "USD"},
                                        "shippingDestination": {"@type": "DefinedRegion", "addressCountry": ["US", "GB", "CA", "AU", "EG"]},
                                        "deliveryTime": {"@type": "ShippingDeliveryTime", "handlingTime": {"@type": "QuantitativeValue", "minValue": 0, "maxValue": 0, "unitCode": "DAY"},
                                                         "transitTime": {"@type": "QuantitativeValue", "minValue": 0, "maxValue": 0, "unitCode": "DAY"}}},
                    "hasMerchantReturnPolicy": {"@type": "MerchantReturnPolicy", "applicableCountry": ["US", "GB", "CA", "AU", "EG"], "returnPolicyCategory": "https://schema.org/MerchantReturnNotPermitted"}}},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Home", "item": SITE},
                                                        {"@type": "ListItem", "position": 2, "name": d["crumb"], "item": url}]}]}
    nums = "".join(f'<div class="xl-num"><b>{esc(a)}</b><span>{esc(b)}</span></div>' for a, b in d["nums"])
    cols = "".join(f'<div class="xl-col{g}"><i>{i}</i><h3>{esc(t)}</h3><p>{esc(x)}</p></div>' for i, (t, x, g) in enumerate(d["cols"], 1))
    know = "".join(f"<li>{esc(k)}</li>" for k in d["know"])
    img, w, h, alt, cap = d["shot"]
    body = f"""<body>{TOP[len('<body>'):]}<main>
<div class="xl">
  <section class="xl-hero">
    <div>
      <span class="xl-tag">FOR JOB SEEKERS</span>
      <h1>{esc(d['h1'])}</h1>
      <p>{esc(d['lead'])}</p>
    </div>
    <div class="xl-buy" id="buy">
      <div class="xl-price">${d['price']}<small>One payment. Yours to keep.</small></div>
      {buy(p)}
      <div class="xl-safe">Secure payment with PayPal.<br>The file downloads right after you pay.<br><b>Digital download. All sales are final, no refunds.</b></div>
    </div>
  </section>

  <section class="xl-nums" aria-label="The file in numbers">{nums}</section>

  <h2>What you get for every {d.get('unit', 'employer')}</h2>
  <p class="xl-sub">{esc(d['cols_sub'])}</p>
  <section class="xl-cols">{cols}</section>

  <h2>How the file looks</h2>
  <p class="xl-sub">Clean, in colour, with a filter arrow on every column.</p>
  <figure class="xl-shot"><div class="xl-scroll"><img src="/{img}" width="{w}" height="{h}" alt="{esc(alt)}" loading="lazy"></div><figcaption>{esc(cap)}</figcaption></figure>

  <section class="xl-list">
    <b>Good to know before you pay</b>
    <ul>{know}</ul>
  </section>

  <section class="xl-end">
    <div><b>{esc(d['end'][0])}</b><span>{esc(d['end'][1])}</span></div>
    {buy(p)}
  </section>
  <p class="xl-back"><a href="{d['back'][0]}">{esc(d['back'][1])}</a></p>
</div>
{PAY_JS}
</main>{FOOT}"""
    open(d["path"] + ".html", "w", encoding="utf-8").write(head(d["path"], d["title"], d["desc"], ld=ld) + body)

THANKS_JS = """<script>
(function () {
  var q = new URLSearchParams(location.search), order = q.get("token") || "", p = q.get("p") || "";
  var pages = { uk: "/uk-visa-sponsors-excel", ca: "/canada-lmia-employers-excel", us: "/us-h1b-sponsors-excel", au: "/australia-labour-agreements-excel" }, back = pages[p] || "/";
  var box = document.getElementById("xl-state");
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var count = function (path, title) { try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: path, title: title, event: true }); } catch (e) {} };
  var show = function (h) { box.innerHTML = h; };
  var help = '<p class="xl-ord">Need help? Email <a href="mailto:hello@uhirable.com">hello@uhirable.com</a> with your PayPal receipt.</p>';
  if (!order) return show('<h1>Nothing to download yet</h1><p>This page opens after a payment on PayPal.</p><a class="xl-btn" href="' + back + '">See the Excel list</a>');
  var tries = 0;
  var ask = function () {
    fetch("/api/excel/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order: order }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        if (d.ok && d.download) {
          show('<h1 class="ok">Thank you! Your file is ready</h1><p>' + esc(d.name) + '</p><a class="xl-btn" id="xl-dl" href="' + esc(d.download) + '">Download the Excel file</a>' +
            '<p>The link works for ' + d.days + ' days and up to ' + d.max + ' downloads. Save the file on your computer.</p><p class="xl-ord">Order ' + esc(d.order) + '. Keep this page address if you want to download again.</p>' + help);
          count("excel-paid/" + d.product, "Excel list: paid");
          var a = document.getElementById("xl-dl"); if (a) a.addEventListener("click", function () { count("excel-download/" + d.product, "Excel list: download"); });
        } else if (d.status === "pending") {
          show('<h1>PayPal is still checking your payment</h1><p>This can take from a few minutes to a day. Your download opens here as soon as PayPal confirms it.</p><p>Keep this page address and open it again later. You will not be charged twice.</p><p class="xl-ord">Order ' + esc(d.order || order) + '</p>' + help);
          if (++tries < 6) setTimeout(ask, 20000);
        } else {
          show('<h1>We could not confirm the payment</h1><p class="bad">' + esc(d.error || "Something went wrong.") + '</p><a class="xl-btn" href="' + back + '">Back to the Excel list</a>' + help);
        }
      })
      .catch(function () { show('<h1>We could not reach the server</h1><p>Check your connection and refresh this page. You will not be charged twice.</p>' + help); });
  };
  ask();
})();
</script>"""

def thanks_page():
    body = f"""<body>{TOP[len('<body>'):]}<main>
<div class="xl">
  <div class="xl-card" id="xl-state"><h1>Checking your payment…</h1><p>One moment. Please keep this page open.</p></div>
</div>
</main>{FOOT.replace('</body>', THANKS_JS + chr(10) + '</body>')}"""
    open("excel-thanks.html", "w", encoding="utf-8").write(
        head("excel-thanks", "Your Excel file | U Hirable", "Download the Excel list you paid for on U Hirable.", robots='\n  <meta name="robots" content="noindex, nofollow">') + body)

for p, d in PAGES.items():
    product_page(p, d)
thanks_page()
print("built", ", ".join(d["path"] + ".html" for d in PAGES.values()), "and excel-thanks.html")
