# Builds data/us from the US Department of Labor's public LCA disclosure files (H-1B).
# Source page: https://www.dol.gov/agencies/eta/foreign-labor/performance (US government work, public domain).
# Run by the GitHub Action "Sponsor data". It writes only files under data/us.
# Only employer name, city, state, job category, pay and counts are kept. Contact names, e-mails,
# phone numbers and street addresses in the source files are never read into the output.
import collections, datetime, io, json, os, re, statistics, sys, tempfile, urllib.request

PAGE = "https://www.dol.gov/agencies/eta/foreign-labor/performance"
OUT = "data/us"
TODAY = datetime.date.today().isoformat()
STATES = {"AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware",
          "DC": "Washington DC", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa", "KS": "Kansas",
          "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi",
          "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
          "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island",
          "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia", "WA": "Washington",
          "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming"}
STOP = {"the", "of", "and", "inc", "llc", "ltd", "corp", "co", "company", "corporation", "limited", "lp", "llp", "pllc", "pc", "us", "usa", "a", "for", "at"}
NEED = ["CASE_NUMBER", "CASE_STATUS", "DECISION_DATE", "VISA_CLASS", "SOC_TITLE", "TOTAL_WORKER_POSITIONS", "EMPLOYER_NAME", "EMPLOYER_CITY",
        "EMPLOYER_STATE", "WORKSITE_CITY", "WORKSITE_STATE", "WAGE_RATE_OF_PAY_FROM", "WAGE_UNIT_OF_PAY"]
# Read when the file has them (used only for the tech salary pages, pay-tech.json). A file without them still builds everything else.
OPT = ["JOB_TITLE", "PW_WAGE_LEVEL"]
TECH = re.compile(r"Software|^Computer|Data Scientist|Database|Network and Computer|Information Security|Information Technology")
PAY_EMPLOYERS = 200   # employers that get their own salary page
PAY_MIN = 30          # ... when they have at least this many tech filings with a yearly salary


def fetch(url, to=None):
    req = urllib.request.Request(url, headers={"User-Agent": "curl/8.5.0", "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=600) as r:
        if to is None:
            return r.read()
        with open(to, "wb") as f:
            while True:
                chunk = r.read(1 << 20)
                if not chunk:
                    break
                f.write(chunk)


def clean(v):
    return re.sub(r"\s+", " ", str(v)).strip() if v is not None else ""


def nice_place(s):
    s = clean(s)
    return " ".join(w.capitalize() if not re.match(r"^(Mc|O')", w) else w for w in s.lower().split()) if s.isupper() or s.islower() else s


def nice_name(s):
    s = clean(s)
    if not s.isupper():
        return s
    keep = {"LLC", "LLP", "LP", "PLLC", "PC", "USA", "US", "IBM", "HCL", "TCS", "UST", "NTT", "KPMG", "PWC", "EY", "LTI", "IT", "AI", "II", "III", "IV", "NA", "N.A.", "L.P.", "L.L.C.", "P.C.", "DBA"}
    return " ".join(w if w in keep or re.search(r"\d", w) else w.capitalize() for w in s.split())


def key_of(name):
    k = re.sub(r"[^A-Z0-9 ]", "", name.upper())
    k = re.sub(r"\b(INC|INCORPORATED|LLC|LLP|LP|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|PLLC|PC)\b", "", k)
    return re.sub(r"\s+", " ", k).strip() or name.upper()


def files_on_page(html):
    found = {}
    for m in re.finditer(r'href="([^"]*LCA_Disclosure_Data_FY(\d{4})_Q([1-4])\.xlsx)"', html):
        url = m.group(1)
        if url.startswith("/"):
            url = "https://www.dol.gov" + url
        found[(int(m.group(2)), int(m.group(3)))] = url
    return found


def read_rows(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True)
    it = wb.worksheets[0].iter_rows(values_only=True)
    head = [clean(h).upper() for h in next(it)]
    missing = [c for c in NEED if c not in head]
    if missing:
        raise RuntimeError("columns missing: %r" % missing)
    ix = [head.index(c) for c in NEED]
    ox = [head.index(c) if c in head else None for c in OPT]
    for r in it:
        if r and len(r) > max(ix):
            yield [r[i] for i in ix] + [r[i] if i is not None and i < len(r) else None for i in ox]


def pay_stats(v):
    """[count, median, 25th, 75th] rounded to the nearest 100; the quartiles only from 5 salaries up."""
    v = sorted(v)
    if len(v) < 3:
        return [len(v), 0, 0, 0]
    r = lambda x: int(round(x, -2))
    if len(v) < 5:
        return [len(v), r(statistics.median(v)), 0, 0]
    q = statistics.quantiles(v, n=4, method="inclusive")
    return [len(v), r(q[1]), r(q[0]), r(q[2])]


def nice_title(t):
    t = clean(t)
    t = re.sub(r"\s*[-–(]\s*(JR|JOB\s*ID|REQ)\b.*$", "", t, flags=re.I).strip(" -–,")
    keep = {"I", "II", "III", "IV", "V", "IT", "AI", "ML", "QA", "UI", "UX", "SAP", "SRE", "SDE", "SDET", "ERP", "CRM", "AWS", "BI", "ETL", "VP", "R&D", "HR"}
    small = {"AND", "OF", "FOR", "THE", "IN", "TO"}
    return " ".join(w if w in keep else w.lower() if w in small and i else w.capitalize() for i, w in enumerate(t.upper().split())) if t.isupper() or t.islower() else t


def main(paths=None):
    if paths is None:
        found = files_on_page(fetch(PAGE).decode("utf-8", "replace"))
        if not found:
            raise RuntimeError("no LCA disclosure files found on the DOL page")
        newest_fy = max(found)[0]
        picked = sorted(k for k in found if k[0] >= newest_fy - 1)[-6:]
        tmp = tempfile.mkdtemp()
        paths = []
        for k in picked:
            p = os.path.join(tmp, "lca_%d_q%d.xlsx" % k)
            try:
                fetch(found[k], p)
                paths.append(p)
                print("downloaded FY%d Q%d (%d MB)" % (k[0], k[1], os.path.getsize(p) >> 20))
            except Exception as e:
                print("could not download FY%d Q%d: %r" % (k[0], k[1], e))
        if not paths:
            raise RuntimeError("no file could be downloaded")
    # pass 1: keep certified H-1B cases, one row per case number
    cases = {}
    for p in paths:
        n = 0
        for num, status, dec, visa, soc, pos, name, ecity, estate, wcity, wstate, wage, unit, jtitle, level in read_rows(p):
            n += 1
            if clean(status) != "Certified" or clean(visa) != "H-1B" or not clean(name):
                continue
            d = dec.date() if isinstance(dec, datetime.datetime) else dec if isinstance(dec, datetime.date) else None
            if d is None:
                continue
            pos = 1  # count certified applications, one per case. The 'worker positions' field is unreliable (a few filings claim thousands)
            pay = None
            if clean(unit).lower() == "year":
                try:
                    pay = float(wage)
                except (TypeError, ValueError):
                    pay = None
                if pay is not None and not (15000 <= pay <= 2000000):
                    pay = None
            cases[clean(num)] = (d, clean(name), nice_place(ecity), clean(estate).upper(), nice_place(wcity), clean(wstate).upper(), re.sub(r"\s+", " ", clean(soc)), pos, pay,
                                 nice_title(jtitle)[:80], clean(level).upper() if clean(level).upper() in ("I", "II", "III", "IV") else "")
        print("read %s: %d rows" % (os.path.basename(p), n))
    if len(cases) < 50000:
        raise RuntimeError("only %d certified H-1B cases, expected far more" % len(cases))
    last = max(c[0] for c in cases.values())
    start = (last.replace(day=1) - datetime.timedelta(days=335)).replace(day=1)  # the latest 12 calendar months
    rows = [c for c in cases.values() if c[0] >= start]
    first = min(c[0] for c in rows)
    emp = {}
    by_state, by_city, by_job = collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
    job_state = collections.defaultdict(collections.Counter)
    state_tot, city_tot, job_tot = collections.Counter(), collections.Counter(), collections.Counter()
    # tech salaries: yearly pay per job category, employer, wage level, state and job title
    tj = collections.defaultdict(lambda: {"pay": [], "lv": collections.defaultdict(list), "st": collections.defaultdict(list), "emp": collections.defaultdict(list)})
    te = collections.defaultdict(lambda: {"soc": collections.defaultdict(list), "ti": collections.defaultdict(list), "tn": collections.Counter(), "st": collections.defaultdict(list), "n": 0})
    for d, name, ecity, estate, wcity, wstate, soc, pos, pay, jtitle, level in rows:
        k = key_of(name)
        if pay and soc and TECH.search(soc):
            a = tj[soc]
            a["pay"].append(pay); a["emp"][k].append((pay, level))
            if level:
                a["lv"][level].append(pay)
            if wstate in STATES:
                a["st"][wstate].append(pay)
            b = te[k]
            b["n"] += 1; b["soc"][soc].append((pay, level))
            if wstate in STATES:
                b["st"][wstate].append(pay)
            if jtitle:
                b["ti"][jtitle.lower()].append(pay); b["tn"][jtitle] += 1
        e = emp.setdefault(k, {"names": collections.Counter(), "hq": collections.Counter(), "n": 0, "soc": collections.Counter(), "pay": [], "ws": collections.Counter()})
        e["names"][name] += 1
        if ecity and estate in STATES:
            e["hq"][(ecity, estate)] += 1
        e["n"] += pos
        if soc:
            e["soc"][soc] += pos
            by_job[soc][k] += pos
            job_tot[soc] += pos
            if wstate in STATES:
                job_state[soc][wstate] += pos
        if pay:
            e["pay"].append(pay)
        if wstate in STATES:
            e["ws"][wstate] += pos
            by_state[wstate][k] += pos
            state_tot[wstate] += pos
            if wcity:
                by_city[(wcity, wstate)][k] += pos
                city_tot[(wcity, wstate)] += pos

    def line(k, n=None):
        e = emp[k]
        nm = nice_name(e["names"].most_common(1)[0][0])
        hq = e["hq"].most_common(1)[0][0] if e["hq"] else ("", "")
        med = str(int(round(statistics.median(e["pay"]), -2))) if len(e["pay"]) >= 3 else ""
        return "\t".join([nm, hq[0], hq[1], str(n if n is not None else e["n"]), "; ".join(s for s, _ in e["soc"].most_common(3)), med, ",".join(s for s, _ in e["ws"].most_common(3))])

    order = sorted(emp, key=lambda k: (-emp[k]["n"], k))
    shards = collections.defaultdict(list)
    for k in sorted(emp, key=lambda k: nice_name(emp[k]["names"].most_common(1)[0][0]).lower()):
        l = line(k)
        words = [w for w in re.findall(r"[a-z0-9][a-z0-9'&/.-]*", l.split("\t")[0].lower()) if w not in STOP][:4]
        for ch in {(w[0] if "a" <= w[0] <= "z" else "0") for w in words} or {"0"}:
            shards[ch].append(l)
    files = {"n-%s.txt" % ch: "\n".join(v) + "\n" for ch, v in shards.items()}
    files["top.txt"] = "\n".join(line(k) for k in order[:30]) + "\n"
    files["all-top.txt"] = "\n".join(line(k) for k in order[:300]) + "\n"
    files["by-state.txt"] = "".join("%s\t%s\n" % (st, line(k, n)) for st in sorted(by_state) for k, n in by_state[st].most_common(250))
    top_cities = [c for c, _ in city_tot.most_common(60)]
    files["by-city.txt"] = "".join("%s|%s\t%s\n" % (c[0], c[1], line(k, n)) for c in top_cities for k, n in by_city[c].most_common(200))
    top_jobs = [j for j, _ in job_tot.most_common(40)]
    files["by-job.txt"] = "".join("%s\t%s\n" % (j, line(k, n)) for j in top_jobs for k, n in by_job[j].most_common(200))
    meta = {
        "built": TODAY, "source": PAGE, "from": first.isoformat(), "to": last.isoformat(), "employers": len(emp), "positions": sum(e["n"] for e in emp.values()),
        "states": {s: [state_tot[s], len(by_state[s])] for s in sorted(state_tot)},
        "cities": [[c[0], c[1], city_tot[c], len(by_city[c])] for c in top_cities],
        "jobs": [[j, job_tot[j], len(by_job[j]), [[s, n] for s, n in job_state[j].most_common(8)]] for j in top_jobs],
        "state_names": STATES,
    }
    files["meta.json"] = json.dumps(meta, ensure_ascii=False, indent=1)

    def by_level(pairs):
        lv = collections.defaultdict(list)
        for p_, l_ in pairs:
            if l_:
                lv[l_].append(p_)
        return {l_: pay_stats(v)[:2] for l_, v in lv.items() if len(v) >= 3}

    def emp_name(k):
        return nice_name(emp[k]["names"].most_common(1)[0][0])

    pay_emp = [k for k in sorted(te, key=lambda k: (-te[k]["n"], k)) if te[k]["n"] >= PAY_MIN][:PAY_EMPLOYERS]
    if tj and pay_emp:
        jobs_out = {}
        for soc, a in tj.items():
            if len(a["pay"]) < 50:
                continue
            jobs_out[soc] = {
                "all": pay_stats(a["pay"]),
                "lv": {l_: pay_stats(v) for l_, v in a["lv"].items() if len(v) >= 3},
                "st": [[st] + pay_stats(v)[:2] for st, v in sorted(a["st"].items(), key=lambda x: -len(x[1]))[:12] if len(v) >= 5],
                "emp": [[emp_name(k)] + pay_stats([p_ for p_, _ in v]) + [by_level(v)] for k, v in sorted(a["emp"].items(), key=lambda x: (-len(x[1]), x[0]))[:150] if len(v) >= 3],
            }
        emp_out = []
        for k in pay_emp:
            b, e = te[k], emp[k]
            shown = {}
            for t, c in b["tn"].most_common():  # one display spelling per title
                shown.setdefault(t.lower(), t)
            hq = e["hq"].most_common(1)[0][0] if e["hq"] else ("", "")
            emp_out.append({
                "name": emp_name(k), "city": hq[0], "state": hq[1], "n": b["n"],
                "all": pay_stats([p_ for v in b["soc"].values() for p_, _ in v]),
                "soc": [[s] + pay_stats([p_ for p_, _ in v]) + [by_level(v)] for s, v in sorted(b["soc"].items(), key=lambda x: -len(x[1])) if len(v) >= 3],
                "ti": [[shown[t]] + pay_stats(v)[:2] for t, v in sorted(b["ti"].items(), key=lambda x: -len(x[1]))[:10] if len(v) >= 5],
                "st": [[st] + pay_stats(v)[:2] for st, v in sorted(b["st"].items(), key=lambda x: -len(x[1]))[:6] if len(v) >= 5],
            })
        files["pay-tech.json"] = json.dumps({"built": TODAY, "from": first.isoformat(), "to": last.isoformat(), "jobs": jobs_out, "employers": emp_out}, ensure_ascii=False, separators=(",", ":"))
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old not in files:
            os.remove(os.path.join(OUT, old))
    for name, text in files.items():
        with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
    print("US: %d employers, %d positions, %s to %s, %d files" % (len(emp), meta["positions"], first, last, len(files)))


if __name__ == "__main__":
    try:
        main(sys.argv[1:] or None)
    except Exception as e:  # keep last month's data if anything looks wrong
        print("US data skipped: %r" % (e,))
        sys.exit(0)
