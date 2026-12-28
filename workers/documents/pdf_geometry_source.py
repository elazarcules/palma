"""Bounded offline QPDF geometry source reference, never a signing attestation."""
import json
from decimal import Decimal
from pathlib import Path
import re
import tempfile

from extract import MAX_PAGES, Rejected, identify, scan, snapshot, tool
from integrity import verify
from pdf_preview import geometry, page_count

REF = re.compile(r"[1-9][0-9]* [0-9]+ R")


def reject():
    raise Rejected("Unsupported exact geometry source")


def unique(pairs):
    d = {}
    for k, v in pairs:
        if k in d:
            reject()
        d[k] = v
    return d


def number(v):
    if type(v) not in (int, Decimal):
        reject()
    d = Decimal(v)
    if not d.is_finite() or abs(d) >= 10000000 or d.as_tuple().exponent < -6:
        reject()
    return d


def box(v):
    if not isinstance(v, list) or len(v) != 4:
        reject()
    a = [number(x) for x in v]
    if not 1 <= a[2]-a[0] <= 14400 or not 1 <= a[3]-a[1] <= 14400:
        reject()
    return a


def text(v):
    return format(v, "f") if v else "0"


def extract_geometry(raw, diagnostic, version, sha):
    """Convert restricted QPDF JSON v2 into inputs of the JS rational mapper."""
    if not re.fullmatch(r"[A-Za-z0-9_:.@-]{1,128}", version) or not re.fullmatch(r"[a-f0-9]{64}", sha):
        reject()
    try:
        j = json.loads(raw, parse_float=Decimal, object_pairs_hook=unique)
        if j["version"] != 2 or j["qpdf"][0]["jsonversion"] != 2 or len(j["qpdf"]) != 2:
            reject()
        objects = j["qpdf"][1]
        if "/Encrypt" in objects["trailer"]["value"]:
            reject()
        pages = j["pages"]
        if not 1 <= len(pages) <= MAX_PAGES or len(pages) != len(diagnostic):
            reject()

        def resolve(v):
            seen = set()
            while isinstance(v, str) and REF.fullmatch(v):
                if v in seen or len(seen) >= 32:
                    reject()
                seen.add(v)
                v = objects["obj:" + v]["value"]
            return v

        result = []
        page_refs = set()
        for i, page in enumerate(pages, 1):
            ref = page["object"]
            if not isinstance(ref, str) or not REF.fullmatch(ref) or ref in page_refs:
                reject()
            page_refs.add(ref)
            node = resolve(ref)
            if node["/Type"] != "/Page":
                reject()
            # MediaBox, CropBox, Rotate are inheritable; UserUnit is not.
            # Reject non-unit UserUnit even on ancestors (conservative).
            values = {}
            seen = set()
            while True:
                if ref in seen or len(seen) >= 32 or not isinstance(node, dict):
                    reject()
                seen.add(ref)
                if number(resolve(node.get("/UserUnit", 1))) != 1:
                    reject()
                for key in ("/MediaBox", "/CropBox", "/Rotate"):
                    if key in node and key not in values:
                        values[key] = resolve(node[key])
                if "/Parent" not in node:
                    if node.get("/Type") != "/Pages":
                        reject()
                    break
                ref = node["/Parent"]
                if not isinstance(ref, str) or not REF.fullmatch(ref):
                    reject()
                node = resolve(ref)
                if node.get("/Type") != "/Pages":
                    reject()
            m = box(values["/MediaBox"])
            c = box(values.get("/CropBox", values["/MediaBox"]))
            rot = values.get("/Rotate", 0)
            if type(rot) is not int or rot not in (0, 90, 180, 270):
                reject()
            if not (m[0] <= c[0] < c[2] <= m[2] and m[1] <= c[1] < c[3] <= m[3]):
                reject()
            # Independent Poppler diagnostics must agree within one hundredth
            # of a PDF unit. This is a consistency check, not pixel parity.
            d = diagnostic[i-1]
            if d["page"] != i or d["rotation"] != rot:
                reject()
            for actual, approx in ((m, d["mediaBoxApprox"]), (c, d["cropBoxApprox"])):
                if len(approx) != 4 or any(abs(x*100-y)>1 for x,y in zip(actual,approx)):
                    reject()
            result.append({"page": i, "mediaBox": list(map(text,m)),
                           "cropBox": list(map(text,c)), "rotation": rot, "userUnit": "1"})
        return {"versionId": version, "documentSha256": sha, "pages": result}
    except (KeyError, TypeError, ValueError, IndexError, ArithmeticError, RecursionError):
        reject()


def read_verified_geometry(source, expected, version):
    """No raw JSON output, no network, no browser input or signing side effect."""
    with tempfile.TemporaryDirectory(prefix="palma-exact-geometry-") as directory:
        work = Path(directory)
        path = work / "input.pdf"
        data = snapshot(source, path)
        if identify(data) != "application/pdf" or not verify(data, expected):
            reject()
        scan(path, work)
        _, info = tool(["pdfinfo", str(path)], work)
        count = page_count(info)
        _, info = tool(["pdfinfo", "-f", "1", "-l", str(count), "-box", str(path)], work)
        diagnostic = geometry(info, count)
        # qpdf warning exit 3 is rejected by existing tool() boundary.
        tool(["qpdf", "--check", str(path)], work)
        _, raw = tool(["qpdf", "--json=2", "--json-key=pages", "--json-key=qpdf",
                       "--json-stream-data=none", str(path)], work)
        return {"geometryInput": extract_geometry(raw, diagnostic, version, expected["digests"]["sha-256"]),
                "sourceIntegrity": expected, "signable": False}
