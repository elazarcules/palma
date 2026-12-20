import unittest
from unittest.mock import Mock
from processing import process_one, check_claim, Rejected
from test_compare import artifact


class ProcessingTests(unittest.TestCase):
    def fixture(self):
        data = b"synthetic fixture"
        a = artifact("הסכם מכר", source=data)
        ids = ["10000000-0000-0000-0000-%012d" % i for i in range(1, 6)]
        c = dict(zip(("job_id","lease_token","version_id","workspace_id","document_id"), ids))
        c.update(object_path="/".join([ids[3],ids[4],ids[2]]),mime=a["mime"],bytes=len(data))
        return c,data,a

    def test_no_job(self):
        call = Mock(return_value=None)
        self.assertFalse(process_one(call, Mock(side_effect=AssertionError), Mock(side_effect=AssertionError)))

    def test_path_is_not_caller_controlled(self):
        c,_,_ = self.fixture()
        c["object_path"] = "../../other"
        with self.assertRaises(Rejected):
            check_claim(c)

    def test_complete_only_after_verified_source(self):
        c,data,a = self.fixture()
        call = Mock(side_effect=[c,True])
        self.assertTrue(process_one(call, Mock(return_value=data),Mock(return_value=a)))
        name,payload = call.call_args.args
        self.assertEqual(name,"palma_finish_processing")
        self.assertEqual(payload["p_lease"],c["lease_token"])
        self.assertEqual(payload["p_payload"],a)

    def test_wrong_bytes(self):
        c,data,a = self.fixture()
        call = Mock(side_effect=[c,True])
        with self.assertRaises(Rejected):
            process_one(call,Mock(return_value=b"x"*len(data)),Mock(return_value=a))
        self.assertEqual(call.call_args.args[0],"palma_fail_processing")

    def test_extractor_failure_never_publishes(self):
        c,data,_ = self.fixture()
        call = Mock(side_effect=[c,True])
        with self.assertRaises(Rejected):
            process_one(call,Mock(return_value=data),Mock(side_effect=Rejected("failed scan")))
        self.assertEqual([x.args[0] for x in call.call_args_list],["palma_claim_processing","palma_fail_processing"])

    def test_commit_failure_not_reported_success(self):
        c,data,a = self.fixture()
        call = Mock(side_effect=[c,False,True])
        with self.assertRaises(Rejected):
            process_one(call,Mock(return_value=data),Mock(return_value=a))
        self.assertEqual(call.call_args.args[0],"palma_fail_processing")

    def test_wrong_mime_never_publishes(self):
        c,data,a = self.fixture()
        c["mime"]="application/pdf"
        call=Mock(side_effect=[c,True])
        with self.assertRaises(Rejected):
            process_one(call,Mock(return_value=data),Mock(return_value=a))
        self.assertEqual(call.call_args.args[0],"palma_fail_processing")


if __name__ == "__main__":
    unittest.main()
