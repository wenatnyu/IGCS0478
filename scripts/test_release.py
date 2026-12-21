"""Check a release against the current checkout and local gateway, or verify an archive offline."""
import argparse
import csv
from hashlib import sha256
from http.client import HTTPConnection
from pathlib import Path
import secrets
import tempfile
from threading import Thread
from time import monotonic
from urllib.parse import quote, urlencode
from zipfile import BadZipFile

from package_site import ROOT, build, read_json, verify_bundle, write_json


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def run(bundle):
    # A historical integrity check must not import the checkout's preview or
    # use its configuration, regenerated classroom materials or access routes.
    from preview import Classroom
    password = secrets.token_urlsafe()
    with Classroom(0, password, bundle) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            return check(server, password, bundle)
        finally:
            server.shutdown()
            worker.join()


def summary(manifest, catalog, mode):
    areas = list(manifest["areas"].values())
    return dict(mode=mode, format=manifest.get("format", 1),
                public=areas.count("public"), classroom=areas.count("classroom"),
                pdf=len(catalog["resources"]), pptx=len(catalog["classroom_decks"]),
                omitted=len(manifest["omitted"]), redirects=len(manifest["redirects"]),
                build_sha256=manifest.get("build_sha256"), control_sha256=manifest.get("control_sha256"))


def offline(bundle):
    files, manifest = verify_bundle(bundle)
    return summary(manifest, read_json(files["resources/catalog.json"]), "bundle-only")


def check(server, password, bundle):
    manifest = read_json(bundle / "control/manifest.json")
    plan, checksums = manifest["areas"], manifest["sha256"]
    catalog = read_json(bundle / "classroom/resources/catalog.json")
    documents = catalog["resources"] + catalog["classroom_decks"]
    require(all(plan[r["path"]] == "classroom" for r in documents), "Exposed document")
    require(set(server.files) == set(plan) | set(manifest["redirects"]), "Unexpected gateway routes")

    def request(name, expected, cookie="", method="GET", secret="", query=""):
        conn = HTTPConnection(*server.server_address, timeout=20)
        headers = {"Cookie": cookie}
        body = None
        if method == "POST":
            body = urlencode({"password": secret})
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        try:
            conn.request(method, "/" + quote(name) + query, headers=headers, body=body)
            response = conn.getresponse()
            data = response.read()
            require(response.status == expected, f"{method} {name}: {response.status}, wanted {expected}")
            require("no-store" in response.getheader("Cache-Control", ""), f"Cache policy: {name}")
            if method == "HEAD":
                require(not data, f"Body in HEAD: {name}")
            elif expected in {401, 403}:
                require(b'type="password"' in data and password.encode() not in data, f"Gate: {name}")
                require(not response.getheader("Location"), f"Redirect before login: {name}")
            elif expected == 200 and not (cookie and name.endswith(".html")):
                require(sha256(data).hexdigest() == checksums[name], f"Bytes differ: {name}")
            return response
        finally:
            conn.close()

    def unlock(name, expected, query=""):
        login = request(name, 303, method="POST", secret=password, query=query)
        require(login.getheader("Location") == "/" + quote(expected) + query, f"Lost URL on login: {name}")
        raw = login.getheader("Set-Cookie", "")
        require("HttpOnly" in raw and "SameSite=Lax" in raw and "Max-Age=28800" in raw, "Cookie flags")
        return raw.split(";")[0]

    exercise = "paper2-observatory.html"
    wrong = request(exercise, 403, method="POST", secret="invalid")
    require(not wrong.getheader("Set-Cookie"), "Failed login created a session")
    cookie = unlock(exercise, exercise)
    for name, area in plan.items():
        visitor = 200 if area == "public" else 401
        for method in ("GET", "HEAD"):
            request(name, visitor, method=method)
        request(name, 200, cookie)
    blocked = [
        "resources/practical/teacher-answers.txt", "resources/practical/scores_model.py",
        "resources/teacher/teacher-answers.txt", "resources/teacher/scores_model.py",
        "resources/teacher/observatory/marking.txt", "resources/teacher/observatory/model.py",
        "resources/practical/observatory/model.py", "resources/practical/observatory/marking.txt",
        ".git/config", "scripts/classroom-login.html", "scripts/site-policy.json",
        "control/manifest.json", "control/scope.csv", "control/scope.json", "control/pdf-baseline.tsv",
        "control/site-policy.json", "control/legacy-paths.json", "classroom/" + exercise,
        "public/index.html", "resources/../index.html", "resources/teacher/", "todo.md",
    ]
    for name in blocked + manifest["omitted"]:
        request(name, 404)
        request(name, 404, cookie)

    routes = []
    query = "?from=lesson%207&view=FitH"
    for old, current in manifest["redirects"].items():
        private = plan[current] == "classroom"
        if private:
            request(old, 401, query=query)
            alias_cookie = unlock(old, current, query)
            request(current, 200, alias_cookie, query=query)
        else:
            request(old, 302, query=query)
        for method in ("GET", "HEAD"):
            response = request(old, 302, cookie, method, query=query)
            require(response.getheader("Location") == "/" + quote(current) + query,
                    f"Redirect changed path, query or fragment: {old}")
            require(not response.getheader("Set-Cookie"), "Route changed session")
        request(current, 200, cookie if private else "", query=query)
        routes.append(dict(old=old, target=current, visitor=401 if private else 302,
                           authenticated=302, result=200, sha256=checksums[current]))

    request("lock", 303, cookie, "POST")
    request(exercise, 401, cookie)
    expired = unlock(exercise, exercise)
    with server.lock:
        server.sessions[expired.split("=", 1)[1]] = monotonic() - 1
    request(exercise, 401, expired)
    return dict(summary(manifest, catalog, "check-current"), denied=len(blocked), routes=routes)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", type=Path, help="Existing package. Defaults to a temporary build.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--bundle-only", action="store_true",
                      help="Verify the package offline, without comparing the checkout or starting the gateway")
    mode.add_argument("--check-current", action="store_true",
                      help="Also compare the current checkout and test gateway access (default)")
    parser.add_argument("--json", type=Path, help="Save a new local report outside the checkout")
    args = parser.parse_args()
    if args.bundle_only and not args.bundle:
        parser.error("--bundle-only requires --bundle DIR")
    with tempfile.TemporaryDirectory() as temp:
        directory = args.bundle or Path(temp) / "site"
        if not args.bundle:
            build(directory)
        try:
            result = offline(directory) if args.bundle_only else run(directory)
        except (ValueError, KeyError, TypeError, OSError, csv.Error, BadZipFile) as error:
            parser.error(f"Release check failed: {error}")
        if args.json:
            output = args.json.resolve()
            if (args.json.is_symlink() or output.exists() or ROOT in output.parents
                    or directory.resolve() in output.parents):
                parser.error("Use a new file outside the checkout and package")
            write_json(output, result)
        print(f"PASS bundle v{result['format']}: {result['public']} visitor files, "
              f"{result['classroom']} protected files, {result['pdf'] + result['pptx']} ledger rows, "
              f"{result['redirects']} redirects, {result['omitted']} omitted images.")
        if result["format"] == 1:
            print("Legacy package: build fingerprints and original observation baseline were not recorded.")
        if args.bundle_only:
            print("Offline integrity only. Checkout and gateway not tested.")
        else:
            print(f"PASS current checkout and local gateway, {result['denied']} denied paths, logout and expiry.")
