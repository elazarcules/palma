import unittest
import hashlib
from integrity import manifest, verify

class IntegrityTests(unittest.TestCase):
    def test_vectors(self):
        m=manifest(b"abc")
        self.assertEqual(m["digests"]["sha-256"], "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
        self.assertEqual(m["digests"]["sha-512"], hashlib.sha512(b"abc").hexdigest())
        self.assertEqual(m["digests"]["sha3-512"], hashlib.sha3_512(b"abc").hexdigest())
        self.assertEqual([len(v) for v in m["digests"].values()], [64,128,128])
        self.assertTrue(verify(b"abc",m))

    def test_changed_bytes(self):
        self.assertFalse(verify(b"abd",manifest(b"abc")))

    def test_missing_algorithm(self):
        m=manifest(b"abc")
        del m["digests"]["sha3-512"]
        self.assertFalse(verify(b"abc",m))

    def test_single_digest_mismatch(self):
        m=manifest(b"abc")
        m["digests"]["sha-512"]="0"*128
        self.assertFalse(verify(b"abc",m))

    def test_unknown_policy(self):
        m=manifest(b"abc")
        m["policy"]="unknown"
        self.assertFalse(verify(b"abc",m))
