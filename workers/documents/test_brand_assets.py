import base64
import hashlib
import io
import unittest
from PIL import Image, PngImagePlugin
from brand_assets import normalize, isolated, process

def fixture(size=(64,32)):
    image=Image.new("RGBA",size,(15,90,120,128))
    info=PngImagePlugin.PngInfo()
    info.add_text("private","synthetic metadata")
    out=io.BytesIO()
    image.save(out,format="PNG",pnginfo=info)
    return out.getvalue()

class BrandAssetTests(unittest.TestCase):
    def test_metadata_and_alpha(self):
        png,w,h=normalize(fixture())
        self.assertEqual((w,h),(64,32))
        with Image.open(io.BytesIO(png)) as image:
            self.assertEqual(image.getpixel((0,0)),(15,90,120,128))
            self.assertNotIn("private",image.info)
        self.assertNotIn(b"synthetic metadata",png)
    def test_bounds_and_invalid(self):
        with self.assertRaises(ValueError):
            normalize(fixture((4097,1)))
        with self.assertRaises((ValueError,OSError)):
            normalize(b"<svg/>")
        with self.assertRaises(ValueError):
            normalize(b"x"*524289)
        png,w,h=normalize(fixture((1600,800)))
        self.assertEqual((w,h),(1024,512))
        self.assertLessEqual(len(png),524288)
    def test_subprocess(self):
        png,w,h=isolated(fixture())
        self.assertEqual((w,h),(64,32))
        self.assertNotIn(b"synthetic metadata",png)
    def test_worker_scope(self):
        data=fixture()
        calls=[]
        def rpc(name,p):
            calls.append((name,p))
            if name.endswith("read"):
                return {"data":base64.b64encode(data).decode(),"sourceDigest":hashlib.sha256(data).hexdigest()}
            return True
        self.assertTrue(process("00000000-0000-0000-0000-000000000001","00000000-0000-0000-0000-000000000002",rpc,normalize))
        self.assertEqual(calls[-1][1]["p_width"],64)
        self.assertNotIn(b"synthetic metadata",base64.b64decode(calls[-1][1]["p_png"]))
        self.assertEqual(calls[0][1]["p_workspace"],calls[-1][1]["p_workspace"])
if __name__=="__main__":
    unittest.main()
