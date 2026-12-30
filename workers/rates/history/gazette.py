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
    """Split the text at each stated period and return what each notice says."""
    text = clean(text)
    marks = []
    for m in re.finditer(r"שמיום", text):
        d = re.search(r"\b1\s*ב(ינואר|אפריל|יולי|אוקטובר)\s*[()\s,]*(\d{4})", text[m.end():m.end() + 90])
        if d:
            marks.append((m.start(), f"{d.group(2)}-{MONTHS[d.group(1)]:02d}-01"))
    notices = []
    for k, (at, start) in enumerate(marks):
        part = text[at:marks[k + 1][0] if k + 1 < len(marks) else at + 6000]
        n = {"period": start}
        for key, name in NAMES.items():
            n[key] = re.findall(r'"\s*' + name + r'\s*"\s*יעמוד?\s*על\s*(?:%\s*)?(\d{1,2}(?:\.\d{1,5})?)', part)
        if not any(n[key] for key in NAMES):
            continue  # another notice that happens to start on the same day
        n["problems"] = judge(n)
        notices.append(n)
    return notices


def judge(n):
    """Clean means one value of each kind, and before 2025 the arrears identity."""
    problems = [f"{k}-count" for k in ("linked", "shekel") if len(n[k]) != 1]
    if n["period"] < "2025-01-01":
        if len(n["arrears"]) != 1:
            problems.append("arrears-count")
        # 2003 regulations, regulation 5: arrears are 6.5 points above the linked rate.
        elif len(n["linked"]) == 1 and round(float(n["linked"][0]) + 6.5, 4) != float(n["arrears"][0]):
            problems.append("arrears-identity")
    elif n["arrears"]:
        problems.append("arrears-after-repeal")
    return problems


def texts(path):
    """Two readings of a two-column page: right column then left, and the default order."""
    run = lambda *a: subprocess.run(["pdftotext", *a, path, "-"], capture_output=True, timeout=120).stdout.decode("utf8", "replace")
    info = subprocess.run(["pdfinfo", path], capture_output=True, timeout=60).stdout.decode("utf8", "replace")
    pages = int(re.search(r"Pages:\s+(\d+)", info).group(1))
    w, h = (float(x) for x in re.search(r"Page size:\s+([\d.]+) x ([\d.]+)", info).groups())
    half, columns = int(w / 2), []
    for page in range(1, pages + 1):
        for x in (half, 0):
            columns.append(run("-f", str(page), "-l", str(page), "-x", str(x), "-y", "0", "-W", str(half), "-H", str(int(h))))
    return " ".join(columns), run()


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
                readings = [parse(t) for t in texts(f.name)]
            row["notices"] = min(readings, key=lambda r: (not r, sum(bool(n["problems"]) for n in r)))
        except (OSError, ValueError, subprocess.SubprocessError) as e:
            row["error"] = type(e).__name__
        print("NOTICE " + json.dumps(row, ensure_ascii=False), flush=True)
        time.sleep(0.4)


if __name__ == "__main__":
    main([a for a in sys.argv[1:] if not a.startswith("--")] or ["פסיקת ריבית"])
