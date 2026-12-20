import unittest
from unittest.mock import Mock
import pipeline as p
from test_compare import artifact


class PipelineTests(unittest.TestCase):
    def claim(self):
        old, new = artifact("30 ימים"), artifact("14 ימים")
        return {"job_id": "job", "lease_token": "lease", "old": old, "new": new,
                "old_artifact_sha256": p.artifact_hash(old), "new_artifact_sha256": p.artifact_hash(new)}

    def test_publish_shape(self):
        a = artifact("בדיקה")
        call = Mock(return_value=True)
        self.assertTrue(p.publish_verified_extraction("version", a, call))
        call.assert_called_once_with("palma_publish_extraction", {"p_version": "version",
            "p_payload": a, "p_artifact_sha256": p.artifact_hash(a)})

    def test_no_job(self):
        call = Mock(return_value=None)
        self.assertFalse(p.process_one(call))
        call.assert_called_once_with("palma_claim_comparison", {})

    def test_claim_and_finish(self):
        call = Mock(side_effect=[self.claim(), True])
        self.assertTrue(p.process_one(call))
        name, body = call.call_args.args
        self.assertEqual(name, "palma_finish_comparison")
        self.assertEqual(body["p_lease"], "lease")
        self.assertEqual(body["p_result"]["edits"][0]["before"][0]["text"], "30")

    def test_modified_artifact_rejected(self):
        claim = self.claim()
        claim["old"]["blocks"][0]["text"] = "60 ימים"
        call = Mock(return_value=claim)
        with self.assertRaises(p.Rejected):
            p.process_one(call)
        self.assertEqual(call.call_count, 1)

    def test_failed_commit_not_success(self):
        call = Mock(side_effect=[self.claim(), False])
        with self.assertRaises(p.Rejected):
            p.process_one(call)


if __name__ == "__main__":
    unittest.main()
