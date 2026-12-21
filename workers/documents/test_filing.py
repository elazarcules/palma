import unittest
import urllib.error
from unittest.mock import Mock
from filing import copy_verified, process_one, validate_claim, Rejected
from integrity import manifest

def claim():
    ids = ["10000000-0000-0000-0000-%012d" % i for i in range(1, 8)]
    c = dict(zip(("filing","lease","item","actor","workspace","document","version"), ids))
    c.update(source_path="/".join([ids[4],ids[3],ids[2]]),
             destination_path="/".join([ids[4],ids[5],ids[6]]),mime="application/pdf",bytes=4)
    return c

class FilingTests(unittest.TestCase):
    def test_verified_copy(self):
        c=claim()
        request=Mock(side_effect=[b"test",None,b"test"])
        self.assertEqual(copy_verified(c,request),manifest(b"test"))
        self.assertEqual(request.call_args_list[1].kwargs["data"],b"test")
    def test_retry_existing_destination(self):
        c=claim()
        err=urllib.error.HTTPError("local",409,"duplicate",{},None)
        request=Mock(side_effect=[b"test",err,b"test"])
        self.assertEqual(copy_verified(c,request),manifest(b"test"))
    def test_changed_bytes_never_commit(self):
        with self.assertRaises(Rejected):
            copy_verified(claim(),Mock(side_effect=[b"test",None,b"nope"]))
    def test_scope_paths(self):
        c=claim()
        c["destination_path"]="../../other"
        with self.assertRaises(Rejected):
            validate_claim(c)
    def test_worker_only_commits_after_copy(self):
        c=claim()
        call=Mock(side_effect=[c,True])
        self.assertTrue(process_one(call,Mock(return_value=manifest(b"test"))))
        self.assertEqual(call.call_args.args[0],"palma_commit_inbox_filing")
    def test_worker_failure(self):
        call=Mock(side_effect=[claim(),True])
        with self.assertRaises(Rejected):
            process_one(call,Mock(side_effect=Rejected("bad copy")))
        self.assertEqual([x.args[0] for x in call.call_args_list],["palma_claim_inbox_filing","palma_fail_inbox_filing"])
    def test_empty_queue(self):
        self.assertFalse(process_one(Mock(return_value=None),Mock(side_effect=AssertionError)))

if __name__ == "__main__":
    unittest.main()
