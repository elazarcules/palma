"""Versioned document integrity policy; standard-library cryptographic implementations."""
import hashlib
import hmac

POLICY = "palma.integrity.v1"
ALGORITHMS = {"sha-256": hashlib.sha256, "sha-512": hashlib.sha512,
              "sha3-512": hashlib.sha3_512}


def manifest(data):
    return {"policy": POLICY, "source_bytes": len(data),
            "digests": {name: fn(data).hexdigest() for name, fn in ALGORITHMS.items()}}


def verify(data, expected):
    # All three must match. No caller-selected algorithm or downgrade.
    if not isinstance(expected, dict) or expected.get("policy") != POLICY:
        return False
    actual = manifest(data)
    if expected.get("source_bytes") != actual["source_bytes"]:
        return False
    digests = expected.get("digests")
    if not isinstance(digests, dict) or set(digests) != set(ALGORITHMS):
        return False
    return all(isinstance(digests[k], str) and digests[k].isascii()
               and hmac.compare_digest(actual["digests"][k], digests[k])
               for k in ALGORITHMS)
