"""Read-only assessment checks. Run python3 -B scripts/test_observatory.py."""
from contextlib import closing
from itertools import product
import re
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from lxml import html

import build_observatory as task
from preview import public, site_files

INPUTS = {"bookings.csv", "bookings.sql", "readings.txt"}
TEACHER = task.ROOT / "resources" / "teacher" / "observatory"


class Assessment(unittest.TestCase):
    def test_reproducible_build(self):
        for path, expected in task.student_files().items():
            self.assertEqual(path.read_bytes(), expected, f"Rebuild {path.name} with build_observatory.py")

    def test_student_only(self):
        self.assertEqual({p.name for p in task.DATA.iterdir()}, INPUTS | {"student.zip"})
        with ZipFile(task.DATA / "student.zip") as pack:
            self.assertCountEqual(pack.namelist(), INPUTS | {"worksheet.html"})
            self.assertIsNone(pack.testzip())
            for name in INPUTS:
                self.assertEqual(pack.read(name), (task.DATA / name).read_bytes())
            offline = pack.read("worksheet.html").decode("utf-8")
        doc = html.fromstring(offline)
        self.assertCountEqual(doc.xpath("//@href"), INPUTS | {"#main"})
        self.assertFalse(doc.xpath("//@src | //link | //iframe | //object"))
        self.assertNotRegex(offline, r"(?i)teacher|mark(?:ing| scheme)|model\.py|solution|@import|url\(")
        self.assertEqual(len(doc.xpath("//script")), 1)
        self.assertIn("window.print()", doc.xpath("string(//script)"))
        self.assertEqual(doc.xpath("string(//style)").strip(), task.CSS.read_text().strip())
        sql = (task.DATA / "bookings.sql").read_text()
        self.assertNotRegex(sql, r"(?i)\b(?:SELECT|SUM|ORDER|WHERE)\b|--|/\*")
        with ZipFile(task.DATA.parent / "paper2-classroom-pack.zip") as original:
            self.assertCountEqual(original.namelist(),
                                  ["student-brief.txt", "books.csv", "books.sql", "stock.csv", "stock.sql"])

    def test_data_and_blank_worksheet(self):
        values, records = task.sources()
        with closing(sqlite3.connect(":memory:")) as db:
            db.executescript((task.DATA / "bookings.sql").read_text())
            self.assertEqual(db.execute("SELECT * FROM BOOKING ORDER BY SlotID").fetchall(), records)
        self.assertEqual(len({r[0] for r in records}), len(records))
        self.assertLess(len({r[1] for r in records}), len(records))
        self.assertTrue(any(n < 0 for n in values) and any(n > 8 for n in values))
        self.assertTrue({0, 2, 8}.issubset(values))
        doc = html.fromstring(task.PAGE.read_text(encoding="utf-8"))
        self.assertEqual(list(map(int, doc.xpath("//dd/text()"))), values)
        for name, inputs, blanks in [
            ("bookings", records, 0),
            ("trace", list(enumerate(values[:6], 1)), 3),
            ("truth", list(product((0, 1), repeat=3)), 2),
        ]:
            rows = doc.xpath(f'//table[@class="{name}"]/tbody/tr')
            self.assertEqual(len(rows), len(inputs))
            for row, data in zip(rows, inputs):
                cells = row.xpath("td")
                self.assertEqual([c.text_content() for c in cells], list(map(str, data)) + [""] * blanks)
                self.assertFalse(row.xpath(".//@* | ./td/*"))
        totals = []
        for article in doc.xpath("//article"):
            marks = int(article.xpath("string(h2/small)").split()[0])
            totals.append(marks)
            self.assertEqual(sum(map(int, re.findall(r"\[(\d+)\]", article.text_content()))), marks)
        self.assertEqual(totals, [6, 10, 8, 6])

    def test_routes(self):
        routes = dict(site_files())
        self.assertFalse(any(name.startswith("resources/teacher/") for name in routes))
        names = [task.PAGE.name] + [task.PREFIX + name for name in INPUTS | {"student.zip"}]
        for name in names:
            self.assertIn(name, routes)
            self.assertFalse(public(name), name)
        for topic in range(7, 11):
            page, = task.ROOT.glob(f"topic-{topic}-*/resources.html")
            links = html.fromstring(page.read_text(encoding="utf-8")).xpath("//a/@href")
            for name in [task.PAGE.name, task.PREFIX + "student.zip"]:
                self.assertEqual(links.count("../" + name), 1, page.name)

    @unittest.skipUnless(TEACHER.exists(), "Private teacher materials are absent in a clean checkout")
    def test_local_key(self):
        for name in ["model.py", "marking.txt"]:
            path = TEACHER / name
            self.assertTrue(path.is_file() and not path.is_symlink())
            if (task.ROOT / ".git").exists():
                subprocess.run(["git", "check-ignore", "--quiet", str(path.relative_to(task.ROOT))],
                               cwd=task.ROOT, check=True)
        with TemporaryDirectory() as directory:
            subprocess.run([sys.executable, "-I", "-B", str(TEACHER / "model.py"), "--test"],
                           cwd=directory, check=True, capture_output=True)


if __name__ == "__main__":
    unittest.main()
