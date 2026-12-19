#!/usr/bin/env python3
"""Deterministic comparison of Palma extraction v2 artifacts, not original files."""
import argparse
from collections import Counter
from difflib import SequenceMatcher
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import unicodedata

MAX_INPUT = 6 * 1024 * 1024
MAX_TEXT = 2 * 1024 * 1024
MAX_BLOCKS = 10000
MAX_TOKENS = 24000
MAX_WORK = 8_000_000
DIGEST_LENGTHS = {"sha-256": 64, "sha-512": 128, "sha3-512": 128}
TOKEN = re.compile(r"\s+|\w+|[^\w\s]")
BIDI = frozenset("\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069")
MIME_METHODS = {
    "application/pdf": ({"pdf_text", "ocr"}, "page"),
    "image/jpeg": ({"ocr"}, "page"),
    "image/png": ({"ocr"}, "page"),
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ({"docx_main_xml"}, "paragraph"),
}


class Rejected(Exception):
    pass


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def unique_object(pairs):
    obj = {}
    for k, v in pairs:
        if k in obj:
            raise Rejected("Duplicate JSON key")
        obj[k] = v
    return obj


def load(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as f:
        st = os.fstat(f.fileno())
        if not stat.S_ISREG(st.st_mode) or not 0 < st.st_size <= MAX_INPUT:
            raise Rejected("Invalid extraction file")
        data = f.read(MAX_INPUT + 1)
    if len(data) > MAX_INPUT:
        raise Rejected("Extraction too large")
    return json.loads(data.decode("utf-8"), object_pairs_hook=unique_object)


def validate(a):
    if not isinstance(a, dict) or a.get("schema") != "palma.extraction.v2":
        raise Rejected("Unsupported extraction schema")
    integrity = a.get("integrity")
    if not isinstance(integrity, dict) or integrity.get("policy") != "palma.integrity.v1":
        raise Rejected("Unsupported integrity policy")
    size = a.get("source_bytes")
    if type(size) is not int or not 1 <= size <= 25 * 1024 * 1024 or integrity.get("source_bytes") != size:
        raise Rejected("Invalid source length")
    digests = integrity.get("digests")
    if not isinstance(digests, dict) or set(digests) != set(DIGEST_LENGTHS):
        raise Rejected("Missing or unknown digest")
    for name, length in DIGEST_LENGTHS.items():
        if not isinstance(digests[name], str) or not re.fullmatch("[0-9a-f]{%d}" % length, digests[name]):
            raise Rejected("Invalid digest")
    if a.get("source_sha256") != digests["sha-256"]:
        raise Rejected("Inconsistent source digest")
    mime = a.get("mime")
    if not isinstance(mime, str) or mime not in MIME_METHODS or a.get("requires_review") is not True:
        raise Rejected("Unsupported source metadata")
    methods, locator = MIME_METHODS[mime]
    blocks = a.get("blocks")
    if not isinstance(blocks, list) or len(blocks) > MAX_BLOCKS:
        raise Rejected("Invalid blocks")
    size = 0
    last = 0
    for b in blocks:
        if not isinstance(b, dict) or set(b) != {locator, "method", "text"}:
            raise Rejected("Invalid block shape")
        if type(b[locator]) is not int or b[locator] <= last:
            raise Rejected("Nonmonotonic source locator")
        last = b[locator]
        if not isinstance(b["method"], str) or b["method"] not in methods or not isinstance(b["text"], str):
            raise Rejected("Invalid block")
        size += len(b["text"].encode("utf-8"))
        if size > MAX_TEXT:
            raise Rejected("Text exceeds limit")
    if mime.startswith("image/") and (len(blocks) != 1 or last != 1):
        raise Rejected("Invalid image locator")
    if mime == "application/pdf" and (not blocks or last != len(blocks) or last > 20):
        raise Rejected("Invalid PDF locators")
    return blocks


def tokens(blocks):
    keys, refs = [], []
    for i, b in enumerate(blocks):
        # Distinct boundary marker, including empty blocks. Never silently drop punctuation,
        # whitespace, combining marks, direction controls or normalize Unicode.
        keys.append(("boundary", ""))
        refs.append((i, 0, 0, True))
        for m in TOKEN.finditer(b["text"]):
            keys.append(("text", m.group()))
            refs.append((i, m.start(), m.end(), False))
            if len(keys) > MAX_TOKENS:
                raise Rejected("Token budget exceeded; compare smaller sections")
        if len(keys) > MAX_TOKENS:
            raise Rejected("Token budget exceeded; compare smaller sections")
    return keys, refs


def spans(blocks, refs, start, end):
    result = []
    for i, s, e, boundary in refs[start:end]:
        b = blocks[i]
        locator = {"page": b["page"]} if "page" in b else {"paragraph": b["paragraph"]}
        if (not boundary and result and not result[-1]["block_boundary"]
                and result[-1]["block_index"] == i and result[-1]["end"] == s):
            result[-1]["end"] = e
            result[-1]["text"] = b["text"][result[-1]["start"]:e]
        else:
            result.append({"block_index": i, "locator": locator, "method": b["method"],
                           "start": s, "end": e, "block_boundary": boundary,
                           "text": b["text"][s:e]})
    return result


def flags(old, new):
    def text(seq):
        return "".join("\n" if kind == "boundary" else value for kind, value in seq)
    a, b = text(old), text(new)
    result = []
    if re.findall(r"\d+", a) != re.findall(r"\d+", b):
        result.append("digit_sequences_changed")
    if [c for c in a if c in BIDI] != [c for c in b if c in BIDI]:
        result.append("bidi_controls_changed")
    if [c for c in a if unicodedata.category(c).startswith("P")] != [c for c in b if unicodedata.category(c).startswith("P")]:
        result.append("punctuation_changed")
    if all(k == "boundary" or v.isspace() for k, v in old + new):
        result.append("whitespace_or_block_boundary_only")
    return result


def opcodes(a, b):
    # Trim common edges before bounding quadratic work. No autojunk heuristic:
    # repeated legal wording, whitespace and punctuation remain eligible matches.
    prefix = 0
    while prefix < min(len(a), len(b)) and a[prefix] == b[prefix]:
        prefix += 1
    suffix = 0
    while suffix < min(len(a), len(b)) - prefix and a[len(a)-1-suffix] == b[len(b)-1-suffix]:
        suffix += 1
    x, y = a[prefix:len(a)-suffix], b[prefix:len(b)-suffix]
    if len(x) * len(y) > MAX_WORK:
        raise Rejected("Comparison work budget exceeded; compare smaller sections")
    if not x and not y:
        return []
    if not x:
        return [("insert", prefix, prefix, prefix, prefix+len(y))]
    if not y:
        return [("delete", prefix, prefix+len(x), prefix, prefix)]
    return [(tag, i+prefix, j+prefix, k+prefix, l+prefix)
            for tag, i, j, k, l in SequenceMatcher(None, x, y, autojunk=False).get_opcodes()
            if tag != "equal"]


def compare(old, new):
    a, b = validate(old), validate(new)
    ak, ar = tokens(a)
    bk, br = tokens(b)
    edits = []
    for tag, i, j, k, l in opcodes(ak, bk):
        edits.append({"id": len(edits)+1, "operation": tag,
                      "old_token_range": [i, j], "new_token_range": [k, l],
                      "before": spans(a, ar, i, j), "after": spans(b, br, k, l),
                      "flags": flags(ak[i:j], bk[k:l])})
    def source(artifact):
        return {"integrity": artifact["integrity"], "mime": artifact["mime"],
                "artifact_sha256": hashlib.sha256(canonical(artifact)).hexdigest()}
    return {"schema": "palma.comparison.v1", "algorithm": "exact-token-sequencematcher-v1",
            "old_source": source(old), "new_source": source(new),
            "source_authenticity_verified": False, "requires_review": True,
            "same_extracted_tokens": ak == bk,
            "old_token_count": len(ak), "new_token_count": len(bk),
            "summary": dict(Counter(e["operation"] for e in edits)),
            "edits": edits,
            "limitations": ["Extracted text only; not original layout or document equivalence",
                            "Source manifests are structurally validated, not authenticated",
                            "Alignment is deterministic, not a guaranteed minimal or semantic edit script",
                            "Flags are textual signals, not legal conclusions"]}


def main():
    p = argparse.ArgumentParser(description="Compare two local Palma extraction v2 artifacts")
    p.add_argument("old", type=Path)
    p.add_argument("new", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    try:
        result = compare(load(args.old), load(args.new))
        fd = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
    except (Rejected, OSError, ValueError, RecursionError):
        p.exit(2, "Comparison rejected or unavailable. No successful output.\n")


if __name__ == "__main__":
    main()
