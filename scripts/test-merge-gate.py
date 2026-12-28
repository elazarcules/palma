"""Exercise the identical command executed by the real aggregate job."""
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest

SCRIPT = Path(__file__).resolve().with_name("merge-gate.py")
EXPECTED = ("rls", "gate-passkey", "gate-policy", "gate-intent",
            "gate-extraction", "gate-browser", "gate-sign")


def good():
    return {name: {"result": "success", "outputs": {}} for name in EXPECTED}


class GateTests(unittest.TestCase):
    def run_gate(self, raw):
        env = dict(os.environ)
        env["RESULTS"] = raw
        return subprocess.run([sys.executable, str(SCRIPT)], env=env,
                              capture_output=True, text=True, timeout=10)

    def assert_denied(self, raw):
        result = self.run_gate(raw)
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("Merge gate denied", result.stderr)
        self.assertNotIn("All seven mandatory suites passed", result.stdout)

    def test_all_success(self):
        result = self.run_gate(json.dumps(good()))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("All seven mandatory suites passed", result.stdout)

    def test_every_suite_is_mandatory(self):
        for name in EXPECTED:
            with self.subTest(name=name):
                values = good()
                del values[name]
                self.assert_denied(json.dumps(values))

    def test_failure_cancelled_skipped_or_unknown(self):
        for name in EXPECTED:
            for status in ("failure", "cancelled", "skipped", "neutral", "queued", None):
                with self.subTest(name=name, status=status):
                    values = good()
                    values[name]["result"] = status
                    self.assert_denied(json.dumps(values))

    def test_wrong_shapes(self):
        for raw in ("", "{", "null", "[]", "true", "1"):
            with self.subTest(raw=raw):
                self.assert_denied(raw)
        for wrong in (None, [], "success", {}, {"result": True}):
            values = good()
            values["rls"] = wrong
            self.assert_denied(json.dumps(values))

    def test_unexpected_and_duplicate_dependency(self):
        values = good()
        values["unknown"] = {"result": "success"}
        self.assert_denied(json.dumps(values))
        raw = json.dumps(good())
        self.assert_denied(raw[:-1] + ', "rls": {"result":"success"}}')


if __name__ == "__main__":
    unittest.main()
