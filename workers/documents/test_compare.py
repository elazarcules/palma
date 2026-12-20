import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import compare as c
from integrity import manifest


def artifact(*texts, source=b"synthetic fixture"):
    m = manifest(source)
    return {"schema": "palma.extraction.v2", "integrity": m,
            "source_sha256": m["digests"]["sha-256"], "source_bytes": len(source),
            "mime": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "languages": ["he", "en"], "requires_review": True,
            "blocks": [{"paragraph": i+1, "method": "docx_main_xml", "text": t}
                       for i, t in enumerate(texts)]}


class ComparisonTests(unittest.TestCase):
    def test_same_extracted_text_not_same_original(self):
        r = c.compare(artifact("הסכם"), artifact("הסכם", source=b"other source"))
        self.assertTrue(r["same_extracted_tokens"])
        self.assertNotEqual(r["old_source"], r["new_source"])
        self.assertFalse(r["source_authenticity_verified"])
        self.assertEqual(r["edits"], [])

    def test_hebrew_payment_days(self):
        r = c.compare(artifact("התשלום בתוך 30 ימים."), artifact("התשלום בתוך 14 ימים."))
        e, = r["edits"]
        self.assertEqual(e["operation"], "replace")
        self.assertEqual(e["before"][0]["text"], "30")
        self.assertEqual(e["after"][0]["text"], "14")
        self.assertEqual(e["before"][0]["locator"], {"paragraph": 1})
        self.assertIn("digit_sequences_changed", e["flags"])

    def test_source_offsets_unicode(self):
        a = artifact("😀 סעיף 4.2: שָׁלוֹם")
        b = artifact("😀 סעיף 4.3: שלום")
        r = c.compare(a, b)
        for e in r["edits"]:
            for side, src in (("before", a), ("after", b)):
                for s in e[side]:
                    self.assertEqual(s["text"], src["blocks"][s["block_index"]]["text"][s["start"]:s["end"]])
        self.assertFalse(r["same_extracted_tokens"])

    def test_whitespace_and_punctuation(self):
        r = c.compare(artifact("א, ב"), artifact("א.  ב"))
        self.assertFalse(r["same_extracted_tokens"])
        self.assertTrue(any("punctuation_changed" in e["flags"] for e in r["edits"]))
        r = c.compare(artifact("א ב"), artifact("א  ב"))
        self.assertIn("whitespace_or_block_boundary_only", r["edits"][0]["flags"])

    def test_bidi_control(self):
        r = c.compare(artifact("ABC123"), artifact("ABC\u202e123"))
        self.assertTrue(any("bidi_controls_changed" in e["flags"] for e in r["edits"]))

    def test_boundary_empty_paragraph(self):
        r = c.compare(artifact("א", "ב"), artifact("א", "", "ב"))
        self.assertFalse(r["same_extracted_tokens"])
        self.assertTrue(any(s["block_boundary"] for e in r["edits"] for s in e["after"]))

    def test_exact_reconstruction(self):
        for old, new in [
            (artifact("א א א", "סוף"), artifact("א ב א", "סוף", "תוספת")),
            (artifact("סעיף 1", "סעיף 2"), artifact("סעיף 2", "סעיף 1")),
            (artifact("א"), artifact()), (artifact(), artifact("א")),
            (artifact("הסכם"), artifact("הסכם")),
        ]:
            a, _ = c.tokens(c.validate(old))
            b, _ = c.tokens(c.validate(new))
            r = c.compare(old, new)
            result, cursor = [], 0
            for e in r["edits"]:
                i, j = e["old_token_range"]
                k, l = e["new_token_range"]
                self.assertGreaterEqual(i, cursor)
                result.extend(a[cursor:i])
                result.extend(b[k:l])
                cursor = j
            result.extend(a[cursor:])
            self.assertEqual(result, b)
            self.assertEqual(r, c.compare(old, new))

    def test_bad_manifest_and_schema(self):
        for bad in ("digest", "schema", "length", "legacy"):
            a = artifact("א")
            if bad == "digest":
                a["integrity"]["digests"].pop("sha3-512")
            elif bad == "schema":
                a["schema"] = "unknown"
            elif bad == "length":
                a["source_bytes"] += 1
            else:
                a["schema"] = "palma.extraction.v1"
            with self.assertRaises(c.Rejected):
                c.compare(a, artifact("ב"))

    def test_bad_locator(self):
        a = artifact("א", "ב")
        a["blocks"][1]["paragraph"] = 1
        with self.assertRaises(c.Rejected):
            c.compare(a, artifact("ב"))

    def test_work_and_token_limits(self):
        with patch.object(c, "MAX_WORK", 2):
            with self.assertRaises(c.Rejected):
                c.compare(artifact("א א"), artifact("ב ב"))
        with patch.object(c, "MAX_TOKENS", 2):
            with self.assertRaises(c.Rejected):
                c.compare(artifact("א א"), artifact("ב"))

    def test_long_identical_prefix(self):
        with patch.object(c, "MAX_WORK", 2):
            r = c.compare(artifact("א "*100+"30"), artifact("א "*100+"14"))
        self.assertEqual(len(r["edits"]), 1)

    def test_duplicate_json_keys(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)/"a.json"
            p.write_text('{"schema":1,"schema":2}')
            with self.assertRaises(c.Rejected):
                c.load(p)

    def test_cli_exclusive_private_output(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            a, b, out = root/"a.json", root/"b.json", root/"result.json"
            a.write_text(json.dumps(artifact("א")), encoding="utf-8")
            b.write_text(json.dumps(artifact("ב")), encoding="utf-8")
            args = [sys.executable, str(Path(c.__file__).resolve()), str(a), str(b), str(out)]
            self.assertEqual(subprocess.run(args, capture_output=True).returncode, 0)
            self.assertEqual(out.stat().st_mode & 0o777, 0o600)
            saved = out.read_bytes()
            self.assertEqual(subprocess.run(args, capture_output=True).returncode, 2)
            self.assertEqual(out.read_bytes(), saved)


if __name__ == "__main__":
    unittest.main()
