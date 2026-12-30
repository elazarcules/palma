import copy, json, unittest
from pathlib import Path
import build, gazette

DATA = json.loads((Path(__file__).parent / "quarterly.json").read_text("utf8"))
# Synthetic text in the shape that pdftotext returns for a real notice.
TEXT = 'לתקופה שמיום ב\' (‪ 1‬באוקטובר ‪)2006‬ עד יום (31 בדצמבר 2006) יהיו: שיעור "ריבית צמודה" יעמוד על ‪ 4.8%‬לשנה. שיעור "ריבית שקלית" יעמו על 7.8%לשנה. שיעור "ריבית פיגורים" יעמוד על 11.3%לשנה. '


class History(unittest.TestCase):
    def test_reads_a_notice_with_direction_marks_and_a_misprint(self):
        self.assertEqual(gazette.parse(TEXT), [{"period": "2006-10-01", "linked": ["4.8"], "shekel": ["7.8"], "arrears": ["11.3"], "problems": []}])

    def test_two_notices_do_not_share_values(self):
        two = gazette.parse(TEXT + TEXT.replace("אוקטובר", "ינואר").replace("2006", "2007").replace("4.8", "4.6").replace("11.3", "11.1"))
        self.assertEqual([(n["period"], n["linked"], n["problems"]) for n in two], [("2006-10-01", ["4.8"], []), ("2007-01-01", ["4.6"], [])])

    def test_flags_what_a_person_must_read(self):
        self.assertEqual(gazette.parse(TEXT.replace("11.3", "11.4"))[0]["problems"], ["arrears-identity"])
        self.assertEqual(gazette.parse(TEXT.replace("7.8%", "%"))[0]["problems"], ["shekel-count"])

    def test_unrelated_notice_on_the_same_day_is_ignored(self):
        self.assertEqual(gazette.parse("תוקף ההודעה שמיום 1 בינואר 2019 עד יום"), [])

    def test_every_quarter_is_loaded_or_named_as_missing(self):
        loaded, missing = [n["period"] for n in DATA["notices"] + DATA["enforcementTable"]["rates"]], DATA["missing"]
        loaded += [i["decision"]["effectiveFrom"] for i in DATA["issues"] if "rates" in i]
        self.assertEqual(sorted(loaded + missing), [f"{y}-{m:02d}-01" for y in range(2003, 2027) for m in (1, 4, 7, 10) if (y, m) >= (2003, 7)])

    def test_unconfirmed_rates_are_not_loaded(self):
        sql = build.build()
        for r in DATA["unconfirmed"]["rates"]:
            self.assertNotIn(f"'{r['period']}'", sql)
            # Late fee: half the shekel rate, rounded half up to a hundredth, plus two points.
            self.assertEqual(round(float(r["lateFee"]) * 100), (round(float(r["shekel"]) * 100) + 1) // 2 + 200)

    def test_build_refuses_a_wrong_row(self):
        for key, value in (("arrears", "1"), ("linked", "x"), ("period", "2006-02-01"), ("booklet", "1'")):
            bad = copy.deepcopy(DATA); bad["notices"][0][key] = value
            with self.assertRaises(ValueError): list(build.rows(bad))
        with self.assertRaises(ValueError): list(build.rows({"notices": [DATA["notices"][0]] * 2, "issues": []}))

    def test_table_never_replaces_a_notice_and_keeps_its_checks(self):
        self.assertEqual(len(list(build.table_rows(DATA))), 90)
        for key, value in (("arrears", "1"), ("shekel", ""), ("period", DATA["notices"][0]["period"]), ("period", "2018-07-01"), ("tableFrom", "2004-06-01")):
            bad = copy.deepcopy(DATA); bad["enforcementTable"]["rates"][0][key] = value
            with self.assertRaises(ValueError): list(build.table_rows(bad))

    def test_a_faulty_notice_is_loaded_only_by_its_decision(self):
        found = list(build.issue_rows(DATA))
        self.assertEqual(len(found), 3)
        self.assertTrue(all("'2024-04-01'" in r and "gazette-12290-period" in r for r in found))
        held = copy.deepcopy(DATA); held["issues"][0]["decision"]["decision"] = "hold"
        self.assertEqual(list(build.issue_rows(held)), [])
        for period in ("2024-01-01", "2024-05-01", "2025-01-01"):
            bad = copy.deepcopy(DATA); bad["issues"][0]["decision"]["effectiveFrom"] = period
            with self.assertRaises(ValueError): list(build.issue_rows(bad))


if __name__ == "__main__":
    unittest.main()
