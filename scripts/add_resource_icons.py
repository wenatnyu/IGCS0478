"""Validate explicit resource icons. Keep the former build command read-only.

Generators own their annotations and hand-authored pages declare their own.
Inferring icons from button labels would change generated markup on every build.
"""
from pathlib import Path
import posixpath
import re
import sys
from urllib.parse import urlsplit

from lxml import html

ROOT = Path(__file__).resolve().parents[1]
STYLESHEET = "assets/resource-icons.css"
RULE = re.compile(
    r"""\[data-icon=["']([\w-]+)["']\]\s*\{\s*--resource-icon:\s*url\(["']?icons/([\w-]+)\.svg["']?\)"""
)


def check_icons(documents):
    """Return issues without rewriting HTML. Ignore slides' unrelated div[data-icon]."""
    errors = []
    css = (ROOT / STYLESHEET).read_text(encoding="utf-8")
    names = set()
    for name, file in RULE.findall(re.sub(r"/\*.*?\*/", "", css, flags=re.S)):
        if name in names:
            errors.append(f"{STYLESHEET}: duplicate icon rule for {name}")
        names.add(name)
        if file != name or not (ROOT / "assets/icons" / (file + ".svg")).is_file():
            errors.append(f"{STYLESHEET}: expected local icons/{name}.svg for {name}")
    pages = count = 0
    for page, doc in documents.items():
        icons = doc.xpath("//a/@data-icon | //button/@data-icon")
        if not icons:
            continue
        pages += 1
        count += len(icons)
        for name in sorted(set(icons) - names):
            errors.append(f"{page}: undefined resource icon {name!r}")
        sheets = []
        for link in doc.xpath("//link[@href]"):
            ref = urlsplit(link.get("href"))
            if not ref.scheme and not ref.netloc and "stylesheet" in link.get("rel", "").split():
                sheets.append(posixpath.normpath(posixpath.join(posixpath.dirname(page), ref.path)).lstrip("/"))
        if sheets.count(STYLESHEET) != 1:
            errors.append(f"{page}: icon controls need exactly one local {STYLESHEET} stylesheet")
    print(f"{count} explicit resource icons on {pages} pages, {len(names)} local SVG rules")
    return errors


def main():
    from preview import site_files

    documents = {name: html.fromstring(path.read_text(encoding="utf-8"))
                 for name, path in site_files() if name.endswith(".html")}
    issues = check_icons(documents)
    for issue in issues:
        print("ERROR:", issue, file=sys.stderr)
    return int(bool(issues))


if __name__ == "__main__":
    sys.exit(main())
