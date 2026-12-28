"""Fail closed on the exact GitHub Actions needs result map."""
import json
import os
import sys

REQUIRED = frozenset(("rls", "gate-passkey", "gate-policy", "gate-intent",
                      "gate-extraction", "gate-browser", "gate-sign"))


def reject_duplicates(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate key")
        result[key] = value
    return result


def validate(raw):
    results = json.loads(raw, object_pairs_hook=reject_duplicates)
    if not isinstance(results, dict) or set(results) != REQUIRED:
        raise ValueError("Missing or unexpected gate dependency")
    rejected = sorted(name for name, item in results.items()
                      if not isinstance(item, dict) or item.get("result") != "success")
    if rejected:
        raise ValueError("Unsuccessful mandatory suite: " + ", ".join(rejected))


def main():
    try:
        validate(os.environ.get("RESULTS", ""))
    except (ValueError, TypeError, RecursionError):
        print("Merge gate denied: invalid or unsuccessful dependency results", file=sys.stderr)
        return 1
    print("All seven mandatory suites passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
