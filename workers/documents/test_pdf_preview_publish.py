import unittest
import hashlib
from compare import canonical
from unittest.mock import Mock
from pdf_preview_publish import publish_page,Rejected
V="d1000000-0000-0000-0000-000000000001"
class PublishTests(unittest.TestCase):
    def test_manifest_resolved_by_trusted_rpc(self):
        m={"policy":"fixture"}
        call=Mock(side_effect=[{"version":V,"integrity":m},True])
        metadata={"signable":False,"sourceIntegrity":m,"renderedPage":1,"raster":{"bytes":6,"sha256":hashlib.sha256(b"sample").hexdigest()}}
        metadata["previewSha256"]=hashlib.sha256(canonical(metadata)).hexdigest()
        render=Mock(return_value=(metadata,b"sample"))
        self.assertTrue(publish_page(V,"synthetic",1,call,render))
        render.assert_called_once_with("synthetic",m,1)
        self.assertEqual(call.call_args.args[0],"palma_sign_preview_publish")
        self.assertEqual(call.call_args.args[1]["p_png_base64"],"c2FtcGxl")
    def test_reject_before_publication(self):
        for response in [None,{"version":"wrong","integrity":{}}]:
            call=Mock(return_value=response)
            render=Mock()
            with self.assertRaises(Rejected):
                publish_page(V,"synthetic",1,call,render)
            render.assert_not_called()
        call=Mock(return_value={"version":V,"integrity":{}})
        with self.assertRaises(Rejected):
            publish_page(V,"synthetic",1,call,Mock(side_effect=Rejected("integrity")))
        self.assertEqual(call.call_count,1)

    def test_tampered_renderer_output_stops_before_publication(self):
        m={"policy":"fixture"}
        raw=b"sample"
        metadata={"signable":False,"sourceIntegrity":m,"renderedPage":1,"raster":{"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest()}}
        metadata["previewSha256"]=hashlib.sha256(canonical(metadata)).hexdigest()
        for candidate, data in [({**metadata,"previewSha256":"0"*64},raw),(metadata,b"changed"),({**metadata,"renderedPage":2},raw)]:
            call=Mock(return_value={"version":V,"integrity":m})
            with self.assertRaises(Rejected):
                publish_page(V,"synthetic",1,call,Mock(return_value=(candidate,data)))
            self.assertEqual(call.call_count,1)
