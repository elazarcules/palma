#!/usr/bin/env python3
"""Local, offline extraction reference. Requires isolated execution for untrusted inputs."""
import argparse
from integrity import manifest
import json
import os
from pathlib import Path
import re
import resource
import stat
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

MAX_BYTES = 25 * 1024 * 1024
MAX_OUTPUT = 2 * 1024 * 1024
MAX_PAGES = 20
MAX_ZIP_TOTAL = 100 * 1024 * 1024
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class Rejected(Exception):
    """Safe error message; no input contents or external tool output."""


def limits():
    resource.setrlimit(resource.RLIMIT_FSIZE, (32 * 1024 * 1024,) * 2)
    resource.setrlimit(resource.RLIMIT_CPU, (45, 45))
    resource.setrlimit(resource.RLIMIT_AS, (1536 * 1024 * 1024,) * 2)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def tool(args, work, accepted=(0,), seconds=50):
    # No shell; output is bounded via file size and explicit read limit.
    try:
        with tempfile.TemporaryFile(dir=work) as out:
            p = subprocess.run(args, stdin=subprocess.DEVNULL, stdout=out,
                               stderr=subprocess.DEVNULL, cwd=work,
                               env={"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8",
                                    "HOME": str(work), "OMP_THREAD_LIMIT": "1"},
                               timeout=seconds, preexec_fn=limits, check=False)
            if p.returncode not in accepted:
                raise Rejected("Required tool failed: " + args[0])
            out.seek(0)
            raw = out.read(MAX_OUTPUT + 1)
            if len(raw) > MAX_OUTPUT:
                raise Rejected("Tool output exceeds limit")
            return p.returncode, raw.decode("utf-8", errors="replace")
    except (OSError, subprocess.TimeoutExpired):
        raise Rejected("Required tool unavailable or timed out: " + args[0]) from None


def snapshot(source, target):
    # Copy once to a private generated path; scan and parse these same bytes.
    try:
        fd = os.open(source, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, "rb") as f:
            st = os.fstat(f.fileno())
            if not stat.S_ISREG(st.st_mode) or not 0 < st.st_size <= MAX_BYTES:
                raise Rejected("Invalid input size or file type")
            data = f.read(MAX_BYTES + 1)
    except OSError:
        raise Rejected("Cannot open input") from None
    if not 0 < len(data) <= MAX_BYTES:
        raise Rejected("Invalid input size")
    target.write_bytes(data)
    return data


def identify(data):
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"PK\x03\x04"):
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    raise Rejected("Unsupported file signature")


def scan(path, work):
    rc, _ = tool(["clamscan", "--no-summary", "--infected", str(path)], work,
                 accepted=(0, 1), seconds=90)
    if rc == 1:
        raise Rejected("Malware scan rejected input")
    # Exit code 0 alone is not a production attestation: signature freshness,
    # scanner limits and sandbox policy must be validated by deployment.


def ocr(path, work):
    _, text = tool(["tesseract", str(path), "stdout", "-l", "heb+eng", "--psm", "6"], work)
    return text.strip()


def pdf_blocks(path, work):
    _, info = tool(["pdfinfo", str(path)], work)
    pages = re.search(r"^Pages:\s+(\d+)\s*$", info, re.M)
    if not pages or not 1 <= int(pages[1]) <= MAX_PAGES:
        raise Rejected("PDF page count unsupported")
    result = []
    for page in range(1, int(pages[1]) + 1):
        _, text = tool(["pdftotext", "-f", str(page), "-l", str(page),
                        "-enc", "UTF-8", str(path), "-"], work)
        text = text.strip()
        method = "pdf_text"
        if not any(c.isalnum() for c in text):
            prefix = work / "page"
            image = prefix.with_suffix(".png")
            image.unlink(missing_ok=True)
            tool(["pdftoppm", "-f", str(page), "-l", str(page), "-scale-to", "2000",
                  "-singlefile", "-png", str(path), str(prefix)], work)
            if not image.is_file():
                raise Rejected("PDF rasterization failed")
            text, method = ocr(image, work), "ocr"
            image.unlink()
        result.append({"page": page, "method": method, "text": text})
        if sum(len(b["text"].encode("utf-8")) for b in result) > MAX_OUTPUT:
            raise Rejected("Extracted text exceeds limit")
    return result


def docx_blocks(path):
    try:
        with zipfile.ZipFile(path) as z:
            entries = z.infolist()
            names = [i.filename for i in entries]
            if (len(entries) > 1000 or len(names) != len(set(names))
                or sum(i.file_size for i in entries) > MAX_ZIP_TOTAL
                or "[Content_Types].xml" not in names or "word/document.xml" not in names
                or any(i.flag_bits & 1 for i in entries)
                or any(n.lower().endswith("vbaproject.bin") for n in names)):
                raise Rejected("Unsupported or oversized DOCX container")
            for name in ("[Content_Types].xml", "word/document.xml"):
                if z.getinfo(name).file_size > 8 * 1024 * 1024:
                    raise Rejected("DOCX XML exceeds limit")
            types = z.read("[Content_Types].xml")
            raw = z.read("word/document.xml")
        # Limit to UTF-8 XML; refuse DTD/entity declarations before parsing.
        for xml in (types, raw):
            try:
                decoded = xml.decode("utf-8-sig")
            except UnicodeDecodeError:
                raise Rejected("Unsupported XML encoding") from None
            if "\x00" in decoded or re.search(r"<!\s*(DOCTYPE|ENTITY)", decoded, re.I):
                raise Rejected("Unsafe XML declaration")
        if b"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml" not in types:
            raise Rejected("Unsupported DOCX content type")
        root = ET.fromstring(raw)
        if root.tag != W + "document":
            raise Rejected("Invalid Word document root")
        result = []
        for index, paragraph in enumerate(root.iter(W + "p"), 1):
            text = "".join(t.text or "" for t in paragraph.iter(W + "t"))
            if text.strip():
                result.append({"paragraph": index, "method": "docx_main_xml", "text": text})
        return result
    except (zipfile.BadZipFile, ET.ParseError, RuntimeError, OSError, KeyError):
        raise Rejected("Invalid DOCX container") from None


def extract(source):
    with tempfile.TemporaryDirectory(prefix="palma-doc-") as directory:
        work = Path(directory)
        path = work / "input"
        data = snapshot(source, path)
        mime = identify(data)
        scan(path, work)  # Mandatory. No bypass option in the CLI.
        if mime == "application/pdf":
            blocks = pdf_blocks(path, work)
        elif mime.startswith("image/"):
            blocks = [{"page": 1, "method": "ocr", "text": ocr(path, work)}]
        else:
            blocks = docx_blocks(path)
        if sum(len(b["text"].encode("utf-8")) for b in blocks) > MAX_OUTPUT:
            raise Rejected("Extracted text exceeds limit")
        integrity = manifest(data)
        return {"schema": "palma.extraction.v2", "integrity": integrity,
                "source_sha256": integrity["digests"]["sha-256"],
                "source_bytes": len(data), "mime": mime, "languages": ["he", "en"],
                "requires_review": True, "blocks": blocks}


def main():
    parser = argparse.ArgumentParser(description="Offline document extraction reference")
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path, help="New private JSON output file")
    args = parser.parse_args()
    try:
        result = extract(args.source)
        fd = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
    except (Rejected, OSError):
        # Do not log document paths, extracted text or parser diagnostics.
        parser.exit(2, "Document rejected or extraction unavailable. No successful output.\n")


if __name__ == "__main__":
    main()
