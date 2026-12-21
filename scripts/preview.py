"""Loopback-only IGCS0478 preview. Run python3 scripts/preview.py from the checkout."""
import argparse
from getpass import getpass
import hmac
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import secrets
import shutil
from threading import Lock
from time import monotonic
from urllib.parse import parse_qs, quote, unquote

from package_site import ROOT, site_config, site_files, site_plan, verified_files
import preview_history

TOPICS = {c["number"]: c["overview"] for c in json.loads(
    (ROOT / "resources/teaching-coverage.json").read_text(encoding="utf-8"))["chapters"]}
HUBS = set(TOPICS.values())
DEVICE_WORKSHEET = "topic-3-hardware/homework/input-output-devices.html"
POLICY, LEGACY = site_config()
PUBLIC = set(POLICY["public"])
LIFETIME = 8 * 60 * 60
COOKIE = "igcs0478_class"


def public(name):
    return LEGACY.get(name, name) in PUBLIC


class Classroom(ThreadingHTTPServer):
    def __init__(self, port, password, bundle=None):
        if not password:
            raise ValueError("Set a non-empty classroom password.")
        self.password = password.encode()
        self.bundle = bundle
        if bundle is None:
            plan, catalog = site_plan()
            self.files = {n: f for n, f in site_files() if n in plan}
        else:
            self.files = verified_files(bundle)
            catalog = json.loads(self.files["resources/catalog.json"].read_text(encoding="utf-8"))
        self.topics = {r["path"]: r.get("topic") for r in catalog["resources"] + catalog["classroom_decks"]}
        # Keep old classroom links usable without serving the archive directory.
        for old, current in LEGACY.items():
            if old in self.files or public(old) != public(current):
                raise ValueError(f"Check the access level or duplicate path for {old}")
            self.files[old] = self.files[current]
        self.sessions = {}
        self.lock = Lock()
        super().__init__(("127.0.0.1", port), Preview)


class Preview(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        super().end_headers()

    def html(self, body, status=200):
        data = body.encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def prompt(self, name, failed=False):
        form = Path(__file__).with_name("classroom-login.html").read_text(encoding="utf-8")
        form = form.replace("form-action 'none'", "form-action 'self'")
        form = form.replace("../assets/classroom-access.js", "/assets/classroom-session.js")
        form = form.replace('data-kind="<!-- kind -->" hidden', 'data-kind="<!-- kind -->"')
        error = "Incorrect password. Please try again. 密码不正确，请重试。" if failed else ""
        topic = self.server.topics.get(LEGACY.get(name, name))
        if topic in TOPICS:
            form = form.replace('href="/" target="_top">← All topics',
                                f'href="/{quote(TOPICS[topic])}" target="_top">← Topic {int(topic)}')
        form = form.replace("<!-- kind -->", "page" if name.endswith(".html") else "file")
        self.html(form.replace("<!-- error -->", error), 403 if failed else 401)

    def cookie(self, token):
        age = LIFETIME if token else 0
        self.send_header("Set-Cookie", f"{COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={age}")

    def session(self, remaining, token=None):
        # Return no credentials. Other tabs must recheck their own HttpOnly cookie.
        data = json.dumps({"remaining": max(0, remaining)}).encode()
        self.send_response(200)
        if token is not None:
            self.cookie(token)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def redirect(self, location, token=None):
        if token is not None and self.headers.get("Accept") == "application/json":
            return self.session(LIFETIME if token else 0, token)
        self.send_response(302 if token is None else 303)
        self.send_header("Location", location)
        if token is not None:
            self.cookie(token)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def serve(self):
        host = self.headers.get("Host")
        if host not in {f"{h}:{self.server.server_port}" for h in ("127.0.0.1", "localhost")}:
            return self.send_error(403)
        raw, _, query = self.path.partition("?")
        if not raw.startswith("/") or raw.startswith("//"):
            return self.send_error(400)
        name = unquote(raw[1:]) or "index.html"
        if name.endswith("/"):
            name += "index.html"
        jar = SimpleCookie()
        try:
            jar.load(self.headers.get("Cookie", ""))
        except CookieError:
            jar.clear()
        token = jar[COOKIE].value if COOKIE in jar else ""
        post = self.command == "POST"
        if not post and name == "classroom-session":
            with self.server.lock:
                remaining = self.server.sessions.get(token, 0) - monotonic()
            return self.session(remaining)
        if post:
            if self.headers.get("Origin", f"http://{host}") != f"http://{host}":
                return self.send_error(403)
            if name == "lock":
                with self.server.lock:
                    self.server.sessions.pop(token, None)
                return self.redirect("/", "")

        file = self.server.files.get(name)
        if file is None or not file.is_file() or file.resolve() != file:
            return self.send_error(404)
        target = LEGACY.get(name, name) if self.server.bundle is not None else name
        location = "/" + quote(target) + ("?" + query if query else "")
        if post:
            size = self.headers.get("Content-Length", "")
            if (not size.isdecimal() or len(size) > 4 or int(size) > 1024 or
                    self.headers.get_content_type() != "application/x-www-form-urlencoded"):
                return self.send_error(400)
            fields = parse_qs(self.rfile.read(int(size)).decode(errors="replace"))
            password = fields.get("password", [""])[0].encode()
            if not hmac.compare_digest(password, self.server.password):
                return self.prompt(name, failed=True)
            token = secrets.token_urlsafe(32)
            with self.server.lock:
                now = monotonic()
                self.server.sessions = {key: expiry for key, expiry in self.server.sessions.items()
                                        if expiry > now}
                self.server.sessions[token] = now + LIFETIME
            # Return only to the exact file that requested access. Preserve query and fragment.
            return self.redirect(location, token)

        with self.server.lock:
            unlocked = self.server.sessions.get(token, 0) > monotonic()
        if not unlocked and not public(name):
            return self.prompt(name)
        if target != name:
            return self.redirect(location)
        if name in preview_history.STAGES:
            index = self.server.files["resources/question-index.json"].read_bytes()
            return self.html(preview_history.annotate(preview_history.STAGES[name], file.read_text(encoding="utf-8"), index))
        if unlocked and name.endswith(".html"):
            page = file.read_text(encoding="utf-8")
            private = ' data-private' if not public(name) else ''
            if "assets/site.js" in page:
                lock = ('<form class="class-lock" action="/lock" method="post">'
                        '<button type="submit" title="Resources unlocked · Lock resources">Lock resources</button></form>')
                page = page.replace("</body>", lock + "</body>", 1)
            if private or "assets/site.js" in page:
                script = f'<script defer src="/assets/classroom-session.js" data-classroom{private}></script>'
                return self.html(page.replace("</body>", script + "</body>", 1))
        mime = mimetypes.guess_type(str(file))[0] or "application/octet-stream"
        if mime.startswith("text/"):
            mime += "; charset=utf-8"
        with file.open("rb") as source:
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(os.fstat(source.fileno()).st_size))
            self.end_headers()
            if self.command != "HEAD":
                try:
                    shutil.copyfileobj(source, self.wfile)
                except (BrokenPipeError, ConnectionResetError):
                    pass

    do_HEAD = do_GET = do_POST = serve


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8047)
    parser.add_argument("--bundle", type=Path, help="Use only a verified, separated local package")
    args = parser.parse_args()
    secret = os.environ.pop("IGCS_RESOURCE_PASSWORD", "") or getpass("Classroom password: ")
    with Classroom(args.port, secret, args.bundle) as server:
        print(f"Local preview at http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
