"""Local-only trusted raster normalization. No malware-scanner attestation."""
import base64
import hashlib
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import uuid
import warnings

MAX_BYTES = 524288
MAX_PIXELS = 4_194_304
MAX_EDGE = 4096
OUTPUT_EDGE = 1024

def normalize(data):
    from PIL import Image, ImageOps
    if not isinstance(data, bytes) or not 1 <= len(data) <= MAX_BYTES:
        raise ValueError("Image size")
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data), formats=["PNG", "JPEG"]) as source:
            if source.format not in ("PNG", "JPEG") or getattr(source, "n_frames", 1) != 1:
                raise ValueError("Unsupported image")
            w, h = source.size
            if not 1 <= w <= MAX_EDGE or not 1 <= h <= MAX_EDGE or w*h > MAX_PIXELS:
                raise ValueError("Image dimensions")
            source.load()
            image = ImageOps.exif_transpose(source).convert("RGBA")
            image.thumbnail((OUTPUT_EDGE, OUTPUT_EDGE), Image.Resampling.LANCZOS)
            # Fresh pixel-only image strips EXIF, ICC, text chunks and original trailing data.
            clean = Image.new("RGBA", image.size)
            clean.paste(image)
            while True:
                out = io.BytesIO()
                clean.save(out, format="PNG", compress_level=9)
                png = out.getvalue()
                if len(png) <= MAX_BYTES:
                    return png, *clean.size
                w, h = clean.size
                if max(w, h) <= 128:
                    raise ValueError("Output too large")
                clean.thumbnail((max(1, w*3//4), max(1, h*3//4)), Image.Resampling.LANCZOS)

def isolated(data):
    with tempfile.TemporaryDirectory(prefix="palma-brand-") as d:
        root = Path(d)
        source, output = root/"input", root/"output"
        source.write_bytes(data)
        run = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--decode", str(source), str(output)],
            cwd=root, env={"PATH":"/usr/bin:/bin","LANG":"C.UTF-8","HOME":d}, stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15, check=False)
        if run.returncode != 0:
            raise ValueError("Decode rejected")
        with output.open("rb") as f:
            png = f.read(MAX_BYTES+1)
        if not 24 <= len(png) <= MAX_BYTES or png[:8] != b"\x89PNG\r\n\x1a\n":
            raise ValueError("Invalid output")
        return png, int.from_bytes(png[16:20],"big"), int.from_bytes(png[20:24],"big")

def process(workspace, asset, call=None, decoder=isolated):
    if call is None:
        from pipeline import rpc
        call = rpc
    workspace, asset = str(uuid.UUID(workspace)), str(uuid.UUID(asset))
    scope = {"p_workspace":workspace,"p_asset":asset}
    job = call("palma_brand_worker_read", scope)
    if job is None:
        return False
    data = base64.b64decode(job["data"], validate=True)
    digest = hashlib.sha256(data).hexdigest()
    if not 1 <= len(data) <= MAX_BYTES or digest != job["sourceDigest"]:
        raise ValueError("Source mismatch")
    try:
        png, w, h = decoder(data)
        result = {"p_png":base64.b64encode(png).decode("ascii"),"p_width":w,"p_height":h}
    except (ValueError, OSError, subprocess.TimeoutExpired):
        result = {"p_png":None,"p_width":None,"p_height":None}
    if call("palma_brand_worker_finish", {**scope,"p_source_digest":digest,**result}) is not True:
        raise ValueError("Commit unavailable")
    return True

if __name__ == "__main__":
    try:
        if len(sys.argv)==4 and sys.argv[1]=="--decode":
            source=Path(sys.argv[2])
            with source.open("rb") as f:
                data=f.read(MAX_BYTES+1)
            png, _, _=normalize(data)
            Path(sys.argv[3]).write_bytes(png)
        elif len(sys.argv)==3:
            print("Brand asset processed" if process(*sys.argv[1:]) else "No eligible asset")
        else:
            raise ValueError("Usage")
    except Exception:
        raise SystemExit("Brand asset processing failed")
