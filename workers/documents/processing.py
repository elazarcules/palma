"""Trusted local processing bridge. Only synthetic inputs; never production."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import urllib.request

from compare import Rejected, validate
from integrity import verify
from pipeline import artifact_hash, rpc

MAX_BYTES = 25 * 1024 * 1024
MAX_ARTIFACT = 6 * 1024 * 1024
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
MIMES = {"application/pdf", "image/png", "image/jpeg",
         "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}


def check_claim(c):
    if not isinstance(c, dict):
        raise Rejected("Invalid claim")
    for k in ("job_id", "lease_token", "version_id", "workspace_id", "document_id"):
        if not isinstance(c.get(k), str) or not UUID.fullmatch(c[k]):
            raise Rejected("Invalid claim identifier")
    if c.get("object_path") != "/".join(c[k] for k in ("workspace_id", "document_id", "version_id")):
        raise Rejected("Invalid object path")
    if c.get("mime") not in MIMES or type(c.get("bytes")) is not int or not 1 <= c["bytes"] <= MAX_BYTES:
        raise Rejected("Invalid source metadata")


def download(c):
    check_claim(c)
    key = os.environ.get("PALMA_LOCAL_SERVICE_ROLE_KEY")
    if not key:
        raise Rejected("Local worker credential missing")
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    url = "http://127.0.0.1:54321/storage/v1/object/authenticated/palma-documents/" + c["object_path"]
    req = urllib.request.Request(url, headers={"apikey": key, "Authorization": "Bearer " + key})
    with opener.open(req, timeout=30) as res:
        data = res.read(c["bytes"] + 1)
    if len(data) != c["bytes"]:
        raise Rejected("Source length mismatch")
    return data


def extract_bytes(data):
    # Separate subprocess, no service key in its environment; not an OS sandbox.
    with tempfile.TemporaryDirectory(prefix="palma-process-") as d:
        root = Path(d)
        src, out = root / "source", root / "artifact.json"
        src.write_bytes(data)
        script = Path(__file__).resolve().with_name("extract.py")
        p = subprocess.run([sys.executable, str(script), str(src), str(out)],
            cwd=root, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL, timeout=240, check=False,
            env={"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "HOME": str(root), "OMP_THREAD_LIMIT": "1"})
        if p.returncode != 0:
            raise Rejected("Scan or extraction failed")
        with out.open("rb") as f:
            raw = f.read(MAX_ARTIFACT + 1)
        if len(raw) > MAX_ARTIFACT:
            raise Rejected("Artifact too large")
        artifact = json.loads(raw)
        validate(artifact)
        return artifact


def process_one(call=rpc, fetch=download, extract=extract_bytes):
    c = call("palma_claim_processing", {})
    if c is None:
        return False
    check_claim(c)
    lease = {"p_job": c["job_id"], "p_lease": c["lease_token"]}
    try:
        data = fetch(c)
        if not isinstance(data, bytes) or len(data) != c["bytes"]:
            raise Rejected("Source length mismatch")
        a = extract(data)
        h = artifact_hash(a)
        if a["mime"] != c["mime"] or a["source_bytes"] != c["bytes"] or not verify(data, a["integrity"]):
            raise Rejected("Artifact does not match source")
        if call("palma_finish_processing", {**lease, "p_payload": a, "p_artifact_sha256": h}) is not True:
            raise Rejected("Processing not committed")
        return True
    except Exception:
        # A commit with a lost response may already be complete. Never overwrite.
        # The failure call is lease-bound and cannot undo successful publication.
        try:
            call("palma_fail_processing", lease)
        except Exception:
            pass
        raise


if __name__ == "__main__":
    try:
        print("Processing committed" if process_one() else "No eligible document")
    except Exception:
        raise SystemExit("Local document processing failed. Inspect protected operator state.")
