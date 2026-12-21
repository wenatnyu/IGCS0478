"""Run with python3 -B scripts/test_preview.py. No real classroom password needed."""
from http.client import HTTPConnection
import json
from threading import Thread
import secrets
import unittest
from urllib.parse import quote, urlencode
from zipfile import ZipFile

from preview import Classroom, HUBS, LEGACY, public
import preview_history


class PreviewTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.password = secrets.token_urlsafe()
        cls.server = Classroom(0, cls.password)
        Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def request(self, name, method="GET", cookie="", password=None):
        conn = HTTPConnection(*self.server.server_address, timeout=10)
        headers = {"Cookie": cookie}
        body = None
        if method == "POST":
            headers["Content-Type"] = "application/x-www-form-urlencoded"
            body = urlencode({"password": password or ""})
        conn.request(method, name, body=body, headers=headers)
        response = conn.getresponse()
        data = response.read()
        conn.close()
        return response, data

    def test_boundaries(self):
        for name in HUBS | {"index.html", "assets/course.svg", "thanks.jpg", "topic-3-hardware/homework/input-output-devices.html"}:
            self.assertEqual(self.request("/" + name, "HEAD")[0].status, 200, name)
        for name in ["/.git/config", "/scripts/preview.py", "/analytics/worker.mjs",
                     "/%2egit/config", "/resources/../index.html", "/resources/",
                     "/resources/teacher/teacher-answers.txt", "/resources/teacher/scores_model.py"]:
            self.assertEqual(self.request(name)[0].status, 404, name)
        for name in self.server.files:
            if (name.startswith("resources/") or name.endswith(".pdf") or "/quiz/" in name
                    or name in {"labs.html", "study.html", "command-words.html", "worksheet-guides.html", "paper2-mixed-practice.html"}):
                self.assertFalse(public(name), name)
                response, _ = self.request("/" + quote(name), "HEAD")
                self.assertEqual(response.status, 401, name)

    def test_study_access(self):
        target = "/study.html?topic=7&mode=mistakes"
        response, body = self.request(target)
        self.assertEqual(response.status, 401)
        self.assertNotIn(b'id="room"', body)
        response, _ = self.request(target, "POST", password=self.password)
        self.assertEqual(response.getheader("Location"), target)
        cookie = response.getheader("Set-Cookie").split(";")[0]
        for name in (target, "/resources/study-index.json", "/resources/study-cards.json",
                     "/resources/study-checks.json"):
            self.assertEqual(self.request(name, "HEAD", cookie)[0].status, 200, name)
            self.assertEqual(self.request(name, "HEAD")[0].status, 401, name)

    def test_earlier_previews(self):
        index = json.dumps({"items": [{"id": "a", "src": "7"}, {"id": "b", "src": "7", "same": "a"},
                                      {"id": "c", "src": "9"}]}).encode()
        header = "<header>Preview</header>"
        old = preview_history.annotate(5, header + "两种路径都返回 328 组。", index)
        self.assertIn("当前题库 2 组", old)
        self.assertIn("当前 PMT 7 有 1 组（P5 记录为 328 组）", old)
        older = preview_history.annotate(2, header + "3,090 条计分记录合并 722 条已确认重复项，保留各自页码。2,368 组检索结果", index)
        self.assertIn("P2 历史记录为 3,090 条、722 条重复项、2,368 组。当前 3 条记录合并 1 条", older)
        self.assertIn("2 组检索结果", older)
        self.assertNotIn("data-preview-version", self.request("/")[1].decode())

    def test_legacy_urls(self):
        login, _ = self.request("/resource-library.html", "POST", password=self.password)
        cookie = login.getheader("Set-Cookie").split(";")[0]
        for old, target in LEGACY.items():
            with self.subTest(path=old):
                self.assertEqual(self.server.files[old], self.server.files[target])
                self.assertEqual(self.request("/" + quote(old), "HEAD")[0].status,
                                 200 if public(target) else 401)
                self.assertEqual(self.request("/" + quote(old), "HEAD", cookie)[0].status, 200)

    def test_session_status(self):
        def remaining(cookie=""):
            response, body = self.request("/classroom-session", cookie=cookie)
            self.assertEqual(response.status, 200)
            self.assertIn("no-store", response.getheader("Cache-Control"))
            self.assertIsNone(response.getheader("Set-Cookie"))
            info = json.loads(body)
            self.assertEqual(set(info), {"remaining"})
            return info["remaining"]

        self.assertEqual(remaining(), 0)
        login, _ = self.request("/study.html", "POST", password=self.password)
        cookie = login.getheader("Set-Cookie").split(";")[0]
        self.assertGreater(remaining(cookie), 0)
        self.assertEqual(remaining(), 0)
        self.request("/lock", "POST", cookie)
        self.assertEqual(remaining(cookie), 0)

    def test_practical_downloads(self):
        pack = self.server.files["resources/practical/paper2-classroom-pack.zip"]
        names = ["student-brief.txt", "books.csv", "books.sql", "stock.csv", "stock.sql"]
        with ZipFile(pack) as archive:
            self.assertCountEqual(archive.namelist(), names)
            for name in names:
                self.assertEqual(archive.read(name), (pack.parent / name).read_bytes())

        login, _ = self.request("/resource-library.html", "POST", password=self.password)
        cookie = login.getheader("Set-Cookie").split(";")[0]
        for folder in ["practical", "teacher"]:
            for name in ["teacher-answers.txt", "scores_model.py"]:
                response, _ = self.request(f"/resources/{folder}/{name}", cookie=cookie)
                self.assertEqual(response.status, 404)

    def test_access_and_logout(self):
        url = "/resource-library.html?view=1"
        for path in [url, "/past-papers.html", "/question-index.html", "/resources/chapters/03/cup-textbook.pdf",
                     "/topic-4-software/quiz/quiz_topic_4_software.html"]:
            result, data = self.request(path)
            self.assertEqual(result.status, 401)
            self.assertIn(b'type="password"', data)
            self.assertNotIn(self.password.encode(), data)
        wrong, _ = self.request(url, "POST", password="invalid")
        self.assertEqual(wrong.status, 403)
        self.assertIsNone(wrong.getheader("Set-Cookie"))
        login, _ = self.request(url, "POST", password=self.password)
        self.assertEqual(login.status, 303)
        self.assertEqual(login.getheader("Location"), url)
        cookie = login.getheader("Set-Cookie").split(";")[0]
        for path in [url, "/past-papers.html", "/resources/practical/paper2-classroom-pack.zip"]:
            result, _ = self.request(path, "HEAD", cookie)
            self.assertEqual(result.status, 200)
            self.assertIn("no-store", result.getheader("Cache-Control"))
        _, data = self.request("/resources/chapters/03/znotes.pdf", cookie=cookie)
        self.assertTrue(data.startswith(b"%PDF-"))
        self.assertEqual(self.request(url)[0].status, 401)
        self.assertEqual(self.request("/lock", "POST", cookie)[0].status, 303)
        self.assertEqual(self.request(url, cookie=cookie)[0].status, 401)


if __name__ == "__main__":
    unittest.main()
