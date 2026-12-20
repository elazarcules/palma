import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile
import extract as e
import integrity as integrity

CONTENT_TYPES = b'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'


class WorkerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.addCleanup(self.temp.cleanup)

    def docx(self, xml):
        path = self.root / "synthetic.docx"
        with zipfile.ZipFile(path, "w") as z:
            z.writestr("[Content_Types].xml", CONTENT_TYPES)
            z.writestr("word/document.xml", xml)
        return path

    def test_hebrew_docx_and_provenance(self):
        p = self.docx('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>הסכם מכר</w:t></w:r></w:p></w:body></w:document>')
        # This tests extraction, NOT malware detection.
        with patch.object(e, "scan") as scan:
            result = e.extract(p)
        scan.assert_called_once()
        self.assertEqual(result["blocks"][0]["text"], "הסכם מכר")
        self.assertEqual(result["blocks"][0]["paragraph"], 1)
        self.assertEqual(result["source_sha256"], hashlib.sha256(p.read_bytes()).hexdigest())
        self.assertTrue(result["requires_review"])
        self.assertEqual(result['schema'], 'palma.extraction.v2')
        self.assertTrue(integrity.verify(p.read_bytes(), result['integrity']))

    def test_scan_failure_stops_parser(self):
        p = self.docx("<bad/>")
        with patch.object(e, "scan", side_effect=e.Rejected("scan failed")), patch.object(e, "docx_blocks") as parser:
            with self.assertRaises(e.Rejected):
                e.extract(p)
            parser.assert_not_called()

    def test_unsafe_xml(self):
        p = self.docx('<!DOCTYPE foo [<!ENTITY a "bad">]><foo>&a;</foo>')
        with self.assertRaises(e.Rejected):
            e.docx_blocks(p)

    def test_nonregular_input(self):
        p = self.root / "link"
        p.symlink_to(self.root)
        with self.assertRaises(e.Rejected):
            e.snapshot(p, self.root / "out")

    def test_unsupported_magic(self):
        with self.assertRaises(e.Rejected):
            e.identify(b"not a file")

    def test_scanner_exit_one_rejects(self):
        with patch.object(e, "tool", return_value=(1, "")):
            with self.assertRaises(e.Rejected):
                e.scan(self.root / "input", self.root)

    def test_scanner_error_rejects(self):
        with patch.object(e, "tool", side_effect=e.Rejected("unavailable")):
            with self.assertRaises(e.Rejected):
                e.scan(self.root / "input", self.root)

    def test_pdf_page_limit(self):
        with patch.object(e, "tool", return_value=(0, "Pages: 21\n")):
            with self.assertRaises(e.Rejected):
                e.pdf_blocks(self.root / "input", self.root)

    def test_pdf_text_source(self):
        with patch.object(e, "tool", side_effect=[(0,"Pages: 1\n"),(0,"טקסט")]):
            self.assertEqual(e.pdf_blocks(self.root / "input", self.root),
                             [{"page":1,"method":"pdf_text","text":"טקסט"}])

    def test_real_hebrew_ocr(self):
        # Synthetic image; real Tesseract invocation, not a scan claim.
        from PIL import Image, ImageDraw, ImageFont
        p = self.root / "hebrew.png"
        im = Image.new("RGB", (1400,400), "white")
        draw = ImageDraw.Draw(im)
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",95)
        draw.text((1300,110),"הסכם מכר",font=font,fill="black",anchor="ra",direction="rtl")
        im.save(p)
        self.assertEqual(" ".join(e.ocr(p,self.root).split()),"הסכם מכר")


if __name__ == "__main__":
    unittest.main()
