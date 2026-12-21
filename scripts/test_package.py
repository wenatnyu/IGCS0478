"""Exercise release integrity failures in a disposable build. Never modify a supplied package."""
from contextlib import contextmanager
import csv
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import package_site as site


class PackageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        scratch = tempfile.TemporaryDirectory()
        cls.addClassCleanup(scratch.cleanup)
        cls.temp = Path(scratch.name)
        cls.bundle = cls.temp / "site"
        cls.control = cls.bundle / "control"
        site.build(cls.bundle)
        cls.csv = cls.control / "scope.csv"
        cls.json = cls.control / "scope.json"
        cls.index = cls.control / "manifest.json"

    @contextmanager
    def restore(self, *paths):
        originals = {p: p.read_bytes() for p in paths}
        try:
            yield
        finally:
            for path, content in originals.items():
                path.write_bytes(content)

    def table(self):
        with self.csv.open(encoding="utf-8-sig", newline="") as stream:
            return list(csv.reader(stream))

    def write_table(self, table):
        with self.csv.open("w", encoding="utf-8-sig", newline="") as stream:
            csv.writer(stream).writerows(table)

    def test_csv_requires_every_row_and_field(self):
        for case in ("missing", "duplicate", "header", "extra", "short"):
            with self.subTest(case=case), self.restore(self.csv):
                table = self.table()
                if case == "missing":
                    table.pop()
                elif case == "duplicate":
                    table[-1] = table[1]
                elif case == "header":
                    table[0][-1] = table[0][0]
                elif case == "extra":
                    table[-1].append("extra")
                else:
                    table[-1].pop()
                self.write_table(table)
                with self.assertRaisesRegex(ValueError, r"scope\.csv"):
                    site.verify_bundle(self.bundle)
        for i, key in enumerate(self.table()[0]):
            with self.subTest(field=key), self.restore(self.csv):
                table = self.table()
                table[1][i] = "changed"
                self.write_table(table)
                with self.assertRaisesRegex(ValueError, r"scope\.csv.*" + key):
                    site.verify_bundle(self.bundle)

    def test_matching_ledgers_must_agree_with_catalogue_and_policy(self):
        for key in ("路径", "访问范围", "公开下载", "原记录摘注", "SHA-256"):
            with self.subTest(field=key), self.restore(self.csv, self.json, self.index):
                rows = site.read_json(self.json)
                table = self.table()
                rows[0][key] = table[1][table[0].index(key)] = "changed"
                site.write_json(self.json, rows)
                self.write_table(table)
                manifest = site.read_json(self.index)
                for file in (self.json, self.csv):
                    manifest["control_sha256"][file.name] = site.digest(file)
                site.write_json(self.index, manifest)
                with self.assertRaisesRegex(ValueError, r"scope\.json.*" + key):
                    site.verify_bundle(self.bundle)

    def test_access_and_digest(self):
        name = site.read_json(self.json)[0]["路径"]
        for field, value in (("areas", "public"), ("sha256", "0" * 64)):
            with self.subTest(field=field), self.restore(self.index):
                manifest = site.read_json(self.index)
                manifest[field][name] = value
                site.write_json(self.index, manifest)
                with self.assertRaisesRegex(ValueError, "access levels|Catalogue checksum"):
                    site.verify_bundle(self.bundle)
        with self.restore(self.json):
            self.json.write_bytes(self.json.read_bytes() + b"\n")
            with self.assertRaisesRegex(ValueError, r"Control file checksum.*scope\.json"):
                site.verify_bundle(self.bundle)

    def test_zip_matches_packaged_data(self):
        name = "resources/practical/observatory/readings.txt"
        data = self.bundle / "classroom" / name
        with self.restore(data, self.index):
            data.write_text("0\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "checksum mismatch"):
                site.verify_bundle(self.bundle)
            manifest = site.read_json(self.index)
            manifest["sha256"][name] = site.digest(data)
            site.write_json(self.index, manifest)
            with self.assertRaisesRegex(ValueError, "Student ZIP"):
                site.verify_bundle(self.bundle)

    def test_archive_does_not_need_a_checkout(self):
        # The offline CLI must work without even a copy of the current policy.
        for name in ("package_site.py", "test_release.py"):
            shutil.copyfile(site.SCRIPTS / name, self.temp / name)
        command = [sys.executable, "-B", "test_release.py", "--bundle", str(self.bundle), "--bundle-only"]
        result = subprocess.run(command, cwd=self.temp, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Offline integrity only", result.stdout)

    def test_legacy_ledger(self):
        snapshots = [self.control / Path(n).name for n in site.CONFIG]
        with self.restore(self.index, self.json, self.csv, *snapshots):
            manifest = site.read_json(self.index)
            site.write_json(self.index, {k: manifest[k] for k in ("areas", "sha256", "redirects", "omitted")})
            for path in snapshots:
                path.unlink()
            rows = site.read_json(self.json)
            for row in rows:
                row["公开下载"] = "未开放"
                row["范围依据"] = "站点负责人指定密码访问，公开分发权限未核定"
            site.write_json(self.json, rows)
            table = [list(rows[0]), *(list(r.values()) for r in rows)]
            self.write_table(table)
            site.verify_bundle(self.bundle)
            self.write_table(table[:-1])
            with self.assertRaisesRegex(ValueError, r"scope\.csv"):
                site.verify_bundle(self.bundle)

    def test_workspace_change_is_separate(self):
        source = dict(site.site_files())
        name = "resources/practical/observatory/readings.txt"
        source[name] = self.temp / "changed.txt"
        source[name].write_text("0\n", encoding="utf-8")
        with patch.object(site, "site_files", return_value=source.items()):
            with self.assertRaisesRegex(ValueError, "Current workspace differs.*readings.txt"):
                site.verified_files(self.bundle)


if __name__ == "__main__":
    unittest.main()
