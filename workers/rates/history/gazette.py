"""Collect the official quarterly rate notices from Yalkut HaPirsumim (Ministry of Justice).

Prints what each notice says. It never corrects a notice and never writes to a database.
Requires pdftotext (Poppler). Run by hand; the archive does not change daily.
"""
import hashlib, json, re, subprocess, sys, tempfile, time, unicodedata, urllib.request

API = "https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi"
HEADERS = {"User-Agent": "palma-rates", "Content-Type": "application/json"}
MONTHS = {"ינואר": 1, "אפריל": 4, "יולי": 7, "אוקטובר": 10}
NAMES = {"linked": "ריבית צמודה", "shekel": "ריבית שקלית", "arrears": "ריבית פיגורים"}


def clean(text):
    text = "".join(c for c in text if unicodedata.category(c) != "Cf")
    return re.sub(r"\s+", " ", text.replace("״", '"').replace("”", '"').replace("“", '"').replace("„", '"').replace("''", '"'))


def parse(text):
    """Return every period and value found, in reading order, without deciding anything."""
    text = clean(text)
    starts = []
    for m in re.finditer(r"לתקופה\s*,?\s*שמיום", text):
        d = re.search(r"\b1\s*ב(ינואר|אפריל|יולי|אוקטובר)\s*[()\s,]*(\d{4})", text[m.end():m.end() + 90])
        if d:
            starts.append(f"{d.group(2)}-{MONTHS[d.group(1)]:02d}-01")
    values = {}
    for key, name in NAMES.items():
        found = re.findall(r'"\s*' + name + r'\s*"\s*יעמוד\s*על\s*(?:%\s*)?(\d{1,2}(?:\.\d{1,5})?)', text)
        values[key] = found
    return {"periods": starts, **values}


def judge(p, published):
    """A notice is clean only when it has one period, one value of each kind and the arrears identity."""
    problems = []
    if len(p["periods"]) != 1: problems.append("periods-" + str(len(p["periods"])))
    if len(p["linked"]) != 1 or len(p["shekel"]) != 1: problems.append("values")
    if p["periods"] and len(p["periods"]) == 1:
        start = p["periods"][0]
        if start < "2025-01-01":
            if len(p["arrears"]) != 1: problems.append("arrears-count")
            # 2003 regulations, regulation 5: arrears are 6.5 points above the linked rate.
            elif len(p["linked"]) == 1 and round(float(p["linked"][0]) + 6.5, 4) != float(p["arrears"][0]): problems.append("arrears-identity")
        elif p["arrears"]: problems.append("arrears-after-repeal")
    return problems


def call(url, body=None):
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=HEADERS), timeout=120) as r:
                return r.read(60_000_000)
        except OSError:
            if n == 3: raise
            time.sleep(4 * (n + 1))


def search(text):
    skip = 0
    while True:
        r = json.loads(call(API + "/Reshumot/Search", json.dumps({"FolderType": "2", "skip": skip, "limit": "50", "SearchText": text}).encode()))
        for x in r["Results"]: yield x["Data"]
        skip += len(r["Results"])
        if not r["Results"] or skip >= r["TotalResults"]: return
        time.sleep(0.5)


def main(queries):
    seen = {}
    for q in queries:
        for d in search(q): seen.setdefault((d["BookletNum"], d["PublishDate"][:10]), d)
    for (number, published), d in sorted(seen.items(), key=lambda t: t[0][1]):
        summary = clean(re.sub(r"<[^>]+>", " ", (d.get("DocSummary") or {}).get("DescriptionHtmlString") or ""))
        if not re.search(r"פסיקת\s*ריבית", summary) and "--all" not in sys.argv: continue
        row = {"booklet": number, "published": published, "url": d["Document"][0]["FileName"]}
        try:
            pdf = call(row["url"])
            if not pdf.startswith(b"%PDF"): raise ValueError("not a PDF")
            row["sha256"] = hashlib.sha256(pdf).hexdigest()
            with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
                f.write(pdf); f.flush()
                best = None
                for mode in ([], ["-layout"], ["-raw"]):
                    p = parse(subprocess.run(["pdftotext", *mode, f.name, "-"], capture_output=True, timeout=120).stdout.decode("utf8", "replace"))
                    problems = judge(p, published)
                    if best is None or len(problems) < len(best[1]): best = (p, problems)
                    if not problems: break
            row.update(best[0]); row["problems"] = best[1]
        except (OSError, ValueError, subprocess.SubprocessError) as e:
            row["problems"] = ["unreadable-" + type(e).__name__]
        print("NOTICE " + json.dumps(row, ensure_ascii=False), flush=True)
        time.sleep(0.4)


if __name__ == "__main__":
    main([a for a in sys.argv[1:] if not a.startswith("--")] or ["פסיקת ריבית"])
