import hashlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image
from integrity import manifest
from compare import canonical
import pdf_preview as p


def pdf(pages):
    """Build a small valid synthetic PDF with no text or personal data."""
    kids = " ".join(f"{3+i} 0 R" for i in range(len(pages)))
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>",
               f"<< /Type /Pages /Count {len(pages)} /Kids [{kids}] >>".encode()]
    # Explicit valid, empty graphics content shared by all pages. The fixture
    # must pass strict QPDF --check, not merely tolerant rasterization.
    content_id = len(pages) + 3
    for box, crop, angle in pages:
        objects.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [{box}] /CropBox [{crop}] /Rotate {angle} /Resources << >> /Contents {content_id} 0 R >>".encode())
    objects.append(b"<< /Length 4 >>\nstream\nq\nQ\nendstream")
    raw = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, 1):
        offsets.append(len(raw))
        raw.extend(f"{i} 0 obj\n".encode() + obj + b"\nendobj\n")
    xref = len(raw)
    raw.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:
        raw.extend(f"{offset:010d} 00000 n \n".encode())
    raw.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(raw)


class PreviewTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "synthetic.pdf"
        self.data = pdf([("0 0 612 792", "12 20 580 740", 90),
                         ("-10 -20 390 580", "-10 -20 390 580", 0),
                         ("0 0 500 700", "5 5 495 695", 180),
                         ("0 0 500 700", "5 5 495 695", 270)])
        self.path.write_bytes(self.data)
        self.expected = manifest(self.data)

    def test_actual_poppler_rotated_cropped_and_negative_origin(self):
        # Real pdfinfo and rasterization; scanner mocked only for synthetic tests.
        for page in range(1, 5):
            with self.subTest(page=page), patch.object(p, "scan") as scan:
                meta, raw = p.render_verified_page(self.path, self.expected, page)
                scan.assert_called_once()
                self.assertEqual(meta["pageCount"], 4)
                self.assertEqual(meta["renderedPage"], page)
                self.assertFalse(meta["signable"])
                self.assertEqual(meta["sourceIntegrity"], self.expected)
                self.assertEqual(meta["pages"][0]["cropBoxApprox"], [1200, 2000, 58000, 74000])
                self.assertEqual(meta["pages"][1]["mediaBoxApprox"], [-1000, -2000, 39000, 58000])
                self.assertEqual([a["rotation"] for a in meta["pages"]], [90, 0, 180, 270])
                self.assertEqual(meta["raster"]["sha256"], hashlib.sha256(raw).hexdigest())
                with Image.open(io.BytesIO(raw)) as im:
                    self.assertEqual(im.size, (meta["raster"]["width"], meta["raster"]["height"]))
                    self.assertEqual(im.width > im.height, page in (1, 4))
                self.assertEqual(meta.pop("previewSha256"), hashlib.sha256(canonical(meta)).hexdigest())

    def test_hash_mismatch_stops_scan_and_parser(self):
        for name in self.expected["digests"]:
            bad = manifest(self.data)
            bad["digests"][name] = "0" * len(bad["digests"][name])
            with patch.object(p, "scan") as scan, patch.object(p, "tool") as tool:
                with self.assertRaises(p.Rejected):
                    p.render_verified_page(self.path, bad, 1)
                scan.assert_not_called()
                tool.assert_not_called()

    def test_scan_rejection_stops_parser(self):
        with patch.object(p, "scan", side_effect=p.Rejected("scan")), patch.object(p, "tool") as tool:
            with self.assertRaises(p.Rejected):
                p.render_verified_page(self.path, self.expected, 1)
            tool.assert_not_called()

    def test_missing_or_encrypted_or_out_of_bounds(self):
        for info in ["Pages: 1\nEncrypted: yes\n", "Pages: 21\nEncrypted: no\n",
                     "Pages: 1\nPages: 1\nEncrypted: no\n"]:
            with self.assertRaises(p.Rejected):
                p.page_count(info)
        with self.assertRaises(p.Rejected):
            p.geometry("Pages: 1\nEncrypted: no\nPage 1 rot: 0\n", 1)
        with patch.object(p, "scan"):
            with self.assertRaises(p.Rejected):
                p.render_verified_page(self.path, self.expected, 5)


if __name__ == "__main__":
    unittest.main()
