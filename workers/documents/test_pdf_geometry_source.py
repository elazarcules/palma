import json
from pathlib import Path
import tempfile
import subprocess
import unittest
from unittest.mock import patch

from extract import Rejected, tool, limits
from integrity import manifest
from test_pdf_preview import pdf
from pdf_geometry_source import read_verified_geometry, extract_geometry


class GeometrySourceTests(unittest.TestCase):
    def test_real_qpdf_and_poppler_preserve_decimal_precision(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "fixture.pdf"
            data = pdf([("-20 -30 500 700", "-10.123456 -20.000001 210.123456 420.000001", 90)])
            path.write_bytes(data)
            # Check the fixture independently, before testing the guarded worker.
            # No warning exit code is accepted.
            tool(["qpdf", "--check", str(path)], Path(d))
            def checked_tool(args, work, *a, **kw):
                try:
                    return tool(args, work, *a, **kw)
                except Rejected:
                    if args[0] == "qpdf":
                        # Synthetic fixture only: rerun solely for diagnostic output.
                        # Never turn a rejected call into success.
                        diagnostic = subprocess.run(args, stdin=subprocess.DEVNULL,
                            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                            cwd=work, env={"PATH":"/usr/bin:/bin","LANG":"C.UTF-8",
                                "HOME":str(work),"OMP_THREAD_LIMIT":"1"},
                            timeout=50, preexec_fn=limits, check=False)
                        self.fail("QPDF synthetic diagnostic exit "
                                  + str(diagnostic.returncode) + ": "
                                  + diagnostic.stderr[:2048].decode("utf-8", errors="replace"))
                    raise
            with patch("pdf_geometry_source.scan") as scan, patch("pdf_geometry_source.tool", side_effect=checked_tool):
                result = read_verified_geometry(path, manifest(data), "fixture-v1")
            scan.assert_called_once()
            self.assertFalse(result["signable"])
            self.assertEqual(result["geometryInput"]["pages"][0],
                             {"page":1,"mediaBox":["-20","-30","500","700"],
                              "cropBox":["-10.123456","-20.000001","210.123456","420.000001"],
                              "rotation":90,"userUnit":"1"})

    def test_inheritance_and_reject_unsupported_values(self):
        j = {"version":2,"pages":[{"object":"3 0 R"}],"qpdf":[{"jsonversion":2},{
             "trailer":{"value":{}},
             "obj:2 0 R":{"value":{"/Type":"/Pages","/MediaBox":[0,0,100,200],"/Rotate":90}},
             "obj:3 0 R":{"value":{"/Type":"/Page","/Parent":"2 0 R"}}}]}
        diag = [{"page":1,"rotation":90,"mediaBoxApprox":[0,0,10000,20000],
                 "cropBoxApprox":[0,0,10000,20000]}]
        def run():
            return extract_geometry(json.dumps(j),diag,"v","a"*64)
        self.assertEqual(run()["pages"][0]["cropBox"],["0","0","100","200"])
        node = j["qpdf"][1]["obj:3 0 R"]["value"]
        for key,value in [("/UserUnit",2),("/CropBox",[0,0,99.1234567,200]),
                          ("/Rotate",45),("/Parent","3 0 R"),("/MediaBox",[0,0,0,200])]:
            old = dict(node)
            node[key] = value
            with self.assertRaises(Rejected):
                run()
            node.clear()
            node.update(old)
        diag[0]["rotation"] = 0
        with self.assertRaises(Rejected):
            run()

    def test_source_mismatch_stops_before_scan_or_parser(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/"fixture.pdf"
            path.write_bytes(pdf([("0 0 612 792","0 0 612 792",0)]))
            expected = manifest(path.read_bytes())
            expected["digests"]["sha-256"] = "0"*64
            with patch("pdf_geometry_source.scan") as scan, patch("pdf_geometry_source.tool") as tool:
                with self.assertRaises(Rejected):
                    read_verified_geometry(path,expected,"v")
                scan.assert_not_called()
                tool.assert_not_called()
