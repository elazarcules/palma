"""Trusted local inbox copy worker. Synthetic inputs only; no parser or scan bypass."""
import os
import urllib.error
import urllib.request
from compare import Rejected
from integrity import manifest, verify
from pipeline import rpc
from processing import UUID, MIMES, MAX_BYTES

BASE = "http://127.0.0.1:54321/storage/v1/object/"

def validate_claim(c):
    if not isinstance(c, dict):
        raise Rejected("Invalid filing claim")
    for k in ("filing", "lease", "item", "actor", "workspace", "document", "version"):
        if not isinstance(c.get(k), str) or not UUID.fullmatch(c[k]):
            raise Rejected("Invalid filing identifier")
    if c.get("source_path") != "/".join(c[k] for k in ("workspace", "actor", "item")):
        raise Rejected("Invalid source path")
    if c.get("destination_path") != "/".join(c[k] for k in ("workspace", "document", "version")):
        raise Rejected("Invalid destination path")
    if c.get("mime") not in MIMES or type(c.get("bytes")) is not int or not 1 <= c["bytes"] <= MAX_BYTES:
        raise Rejected("Invalid metadata")

def transport(path, data=None, mime=None, limit=None):
    key = os.environ.get("PALMA_LOCAL_SERVICE_ROLE_KEY")
    if not key:
        raise Rejected("Local worker credential missing")
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    headers = {"apikey": key, "Authorization": "Bearer " + key}
    if data is not None:
        headers.update({"Content-Type": mime, "x-upsert": "false"})
    req = urllib.request.Request(BASE + path, data=data, headers=headers,
                                 method="POST" if data is not None else "GET")
    with opener.open(req, timeout=30) as response:
        if data is not None:
            return None
        result = response.read(limit + 1)
        if len(result) != limit:
            raise Rejected("Copy size mismatch")
        return result

def copy_verified(c, request=transport):
    validate_claim(c)
    source = request("authenticated/palma-inbox/" + c["source_path"], limit=c["bytes"])
    if type(source) is not bytes or len(source) != c["bytes"]:
        raise Rejected("Source size mismatch")
    expected = manifest(source)
    try:
        request("palma-documents/" + c["destination_path"], data=source, mime=c["mime"])
    except urllib.error.HTTPError as e:
        # A previous attempt may already have copied this immutable destination.
        # Never overwrite; read back and verify all original bytes before commitment.
        if e.code not in (400, 409):
            raise
        e.close()
    copied = request("authenticated/palma-documents/" + c["destination_path"], limit=c["bytes"])
    if type(copied) is not bytes or not verify(copied, expected):
        raise Rejected("Copy integrity mismatch")
    return expected

def process_one(call=rpc, copy=copy_verified):
    c = call("palma_claim_inbox_filing", {})
    if c is None:
        return False
    validate_claim(c)
    lease = {"p_filing": c["filing"], "p_lease": c["lease"]}
    try:
        result = copy(c)
        if call("palma_commit_inbox_filing", {**lease, "p_manifest": result}) is not True:
            raise Rejected("Filing not committed")
        return True
    except Exception:
        try:
            call("palma_fail_inbox_filing", lease)
        except Exception:
            pass
        raise

if __name__ == "__main__":
    try:
        print("Filing quarantined" if process_one() else "No eligible filing")
    except Exception:
        raise SystemExit("Local filing failed; inspect protected operator state.")
