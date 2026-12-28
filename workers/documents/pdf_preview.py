"""Offline, bounded PDF preview reference. No RPC, signing, or production sandbox."""
from decimal import Decimal
import hashlib
import io
from pathlib import Path
import re
import tempfile

from PIL import Image
from extract import MAX_PAGES, Rejected, identify, scan, snapshot, tool
from integrity import verify
from compare import canonical

SCALE = 1600
MAX_PNG = 8 * 1024 * 1024
NUMBER = r"-?\d{1,7}\.\d{2}"
BOX = re.compile(r"^Page\s+(\d+)\s+(MediaBox|CropBox):\s+(" + NUMBER + r")\s+(" + NUMBER + r")\s+(" + NUMBER + r")\s+(" + NUMBER + r")\s*$", re.M)
ROTATION = re.compile(r"^Page\s+(\d+)\s+rot:\s+(\d+)\s*$", re.M)


def page_count(info):
    counts = re.findall(r"^Pages:\s+(\d+)\s*$", info, re.M)
    encrypted = re.findall(r"^Encrypted:\s+([^\r\n]+)", info, re.M)
    if len(counts) != 1 or encrypted != ["no"]:
        raise Rejected("Unsupported or encrypted PDF")
    if len(counts[0]) > 4 or not 1 <= int(counts[0]) <= MAX_PAGES:
        raise Rejected("PDF page count unsupported")
    return int(counts[0])


def geometry(info, count):
    if page_count(info) != count:
        raise Rejected("Page count changed")
    pages = {n: {} for n in range(1, count + 1)}
    for match in BOX.finditer(info):
        n, key = int(match[1]), match[2]
        if n not in pages or key in pages[n]:
            raise Rejected("Ambiguous PDF box")
        values = [int(Decimal(match[i]) * 100) for i in range(3, 7)]
        x0, y0, x1, y1 = values
        if not 100 <= x1-x0 <= 1440000 or not 100 <= y1-y0 <= 1440000:
            raise Rejected("Unsupported PDF dimensions")
        pages[n][key] = values
    for match in ROTATION.finditer(info):
        n, angle = int(match[1]), int(match[2])
        if n not in pages or "rotation" in pages[n] or angle not in (0, 90, 180, 270):
            raise Rejected("Unsupported PDF rotation")
        pages[n]["rotation"] = angle
    result = []
    for n, p in pages.items():
        if set(p) != {"MediaBox", "CropBox", "rotation"}:
            raise Rejected("Missing PDF geometry")
        m, c = p["MediaBox"], p["CropBox"]
        if not (m[0] <= c[0] < c[2] <= m[2] and m[1] <= c[1] < c[3] <= m[3]):
            raise Rejected("Crop outside media")
        w, h = c[2]-c[0], c[3]-c[1]
        if p["rotation"] in (90, 270):
            w, h = h, w
        result.append({"page": n, "mediaBoxApprox": m, "cropBoxApprox": c,
                       "rotation": p["rotation"], "displayRatioUnits": [w, h]})
    return result


def raster(path, work, page, dimensions):
    prefix = work / "preview"
    tool(["pdftoppm", "-f", str(page), "-l", str(page), "-cropbox",
          "-scale-to", str(SCALE), "-singlefile", "-png", str(path), str(prefix)], work)
    image = prefix.with_suffix(".png")
    if not image.is_file() or not 0 < image.stat().st_size <= MAX_PNG:
        raise Rejected("Raster unavailable")
    try:
        with Image.open(image) as im:
            w, h = im.size
            if im.format != "PNG" or not (1 <= w <= SCALE and 1 <= h <= SCALE):
                raise Rejected("Raster dimensions invalid")
            rw, rh = dimensions
            # Allow at most two pixels for Poppler raster and info rounding.
            if abs(w * rh - h * rw) > 2 * max(rw, rh):
                raise Rejected("Raster geometry mismatch")
            clean = im.convert("RGB")
            output = io.BytesIO()
            clean.save(output, format="PNG")
            raw = output.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        raise Rejected("Raster rejected") from None
    if not 0 < len(raw) <= MAX_PNG:
        raise Rejected("Raster size invalid")
    return raw, w, h


def render_verified_page(source, expected, page):
    """Return metadata and normalized PNG bytes only after matching all source digests.

    expected must be obtained from authorized server state, never from a browser.
    The caller must isolate this process and restrict delivery to current source ACLs.
    """
    if type(page) is not int or not 1 <= page <= MAX_PAGES:
        raise Rejected("Invalid page")
    with tempfile.TemporaryDirectory(prefix="palma-pdf-preview-") as d:
        work = Path(d)
        path = work / "input"
        data = snapshot(source, path)
        if identify(data) != "application/pdf" or not verify(data, expected):
            raise Rejected("Source integrity mismatch")
        scan(path, work)
        _, info = tool(["pdfinfo", str(path)], work)
        count = page_count(info)
        if page > count:
            raise Rejected("Page unavailable")
        _, info = tool(["pdfinfo", "-f", "1", "-l", str(count), "-box", str(path)], work)
        pages = geometry(info, count)
        raw, w, h = raster(path, work, page, pages[page-1]["displayRatioUnits"])
        metadata = {"schema": "palma.pdf.preview.v1", "sourceIntegrity": expected,
                    "pageCount": count, "pages": pages, "renderedPage": page,
                    "raster": {"mime": "image/png", "width": w, "height": h,
                               "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()},
                    "coordinateSpace": "display-crop-top-left-normalized",
                    "geometryUnits": "poppler-rounded-hundredths-not-user-space-attestation",
                    "signable": False}
        metadata["previewSha256"] = hashlib.sha256(canonical(metadata)).hexdigest()
        return metadata, raw
