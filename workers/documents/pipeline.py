"""Local trusted comparison worker adapter. No original-file download or scan attestation."""
import hashlib
import json
import os
import urllib.request

from compare import canonical, compare, validate, Rejected

BASE = "http://127.0.0.1:54321/rest/v1/rpc/"
MAX_RESPONSE = 16 * 1024 * 1024
RPCS = {"palma_claim_comparison", "palma_finish_comparison", "palma_publish_extraction", "palma_claim_processing", "palma_finish_processing", "palma_fail_processing", "palma_claim_inbox_filing", "palma_commit_inbox_filing", "palma_fail_inbox_filing", "palma_brand_worker_read", "palma_brand_worker_finish", "palma_sign_preview_source", "palma_sign_preview_publish"}


def rpc(name, payload):
    if name not in RPCS:
        raise Rejected("Unknown worker action")
    key = os.environ.get("PALMA_LOCAL_SERVICE_ROLE_KEY")
    if not key:
        raise Rejected("Local worker credential missing")
    request = urllib.request.Request(BASE + name, data=canonical(payload),
        headers={"apikey": key, "Authorization": "Bearer " + key,
                 "Content-Type": "application/json"}, method="POST")
    # Refuse redirects so credentials cannot be forwarded to another host.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    with opener.open(request, timeout=30) as response:
        data = response.read(MAX_RESPONSE + 1)
        if len(data) > MAX_RESPONSE:
            raise Rejected("Worker response exceeds limit")
        return json.loads(data)


def artifact_hash(artifact):
    validate(artifact)
    return hashlib.sha256(canonical(artifact)).hexdigest()


def publish_verified_extraction(version_id, artifact, call=rpc):
    # Call only from a trusted process after original-byte verification and scanning.
    # No CLI exposure; structural validation is not independent verification of bytes.
    return call("palma_publish_extraction", {"p_version": version_id, "p_payload": artifact,
        "p_artifact_sha256": artifact_hash(artifact)})


def process_one(call=rpc):
    claim = call("palma_claim_comparison", {})
    if claim is None:
        return False
    old, new = claim["old"], claim["new"]
    if artifact_hash(old) != claim["old_artifact_sha256"] or artifact_hash(new) != claim["new_artifact_sha256"]:
        raise Rejected("Artifact hash mismatch")
    result = compare(old, new)
    if call("palma_finish_comparison", {"p_job": claim["job_id"], "p_lease": claim["lease_token"],
        "p_result": result}) is not True:
        raise Rejected("Comparison not committed")
    return True


if __name__ == "__main__":
    try:
        print("Comparison committed" if process_one() else "No eligible comparison")
    except Exception:
        # No payloads, keys, URLs or source identifiers in worker logs.
        raise SystemExit("Comparison worker failed; inspect local protected telemetry.")
