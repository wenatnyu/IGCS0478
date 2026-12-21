"""Make a private per-file evidence register for a verified local package.

Usage: python3 -B scripts/review_scope.py --bundle PATH --output NEW_DIRECTORY
Requires PyMuPDF. This is a text inventory. It cannot grant permission or check
scanned images, publisher terms on other sites or private contracts.
"""
import argparse
from collections import Counter
from datetime import date
from pathlib import Path
import csv
import json
import os
import re
from xml.etree import ElementTree
from zipfile import ZipFile

from package_site import ROOT, read_json, verify_bundle

# Match printed notices, not general lessons about copyright. Keep page references
# instead of copying document text into a second location.
NOTICES = {
    "禁止复印": re.compile(r"\bno photocopying\b|photocopying (?:is )?(?:not permitted|prohibited)"),
    "仅限个人使用": re.compile(r"\bpersonal (?:and non-commercial )?use only\b|for your own personal use"),
    "限制复制或分发": re.compile(r"\bno part of (?:this|the) (?:book|publication|document) may|"
                                 r"\bmay not be (?:reproduced|redistributed)|\bnot for (?:re)?distribution"),
    "CC BY-NC-ND 4.0": re.compile(r"(?:cc\s*|creativecommons\.org/licenses/)by[ -]nc[ -]nd[ /]4\.0"),
    "注明保留权利": re.compile(r"\ball rights reserved\b"),
}


def pages(path):
    if path.suffix == ".pdf":
        import fitz
        with fitz.open(str(path)) as pdf:
            for page in pdf:
                yield page.get_text()
    else:
        with ZipFile(path) as deck:
            ids = ElementTree.fromstring(deck.read("ppt/presentation.xml")).findall("{*}sldIdLst/{*}sldId")
            refs = {r.get("Id"): r.get("Target") for r in
                    ElementTree.fromstring(deck.read("ppt/_rels/presentation.xml.rels"))}
            for slide in ids:
                target = refs[slide.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")]
                name = target.lstrip("/") if target.startswith("/") else "ppt/" + target
                doc = ElementTree.fromstring(deck.read(name))
                yield " ".join(t.text or "" for t in doc.findall(".//{*}t"))


def inspect(path, length):
    hits, empty = {}, 0
    count = 0
    for count, text in enumerate(pages(path), 1):
        line = " ".join(text.lower().split()).replace("‐", "-").replace("–", "-")
        if not line:
            empty += 1
        for label, pattern in NOTICES.items():
            if label not in hits and pattern.search(line):
                hits[label] = count
    if count != length:
        raise ValueError(f"Page count differs from the catalogue: {path.name}")
    return hits, empty


def classification(item, found):
    # Explicit observations take priority. No notice is never treated as permission.
    notice = item.get("notice", "")
    if "No photocopying" in notice or "禁止复印" in found:
        return "禁止复印提示", "核对练习册复制及课堂分发条件"
    if "Personal use only" in notice or "仅限个人使用" in found:
        return "个人使用提示", "核对个人使用范围，保留来源入口"
    if item.get("source_notice") or "CC BY-NC-ND 4.0" in found:
        return "许可标注待核", "核对许可版本、署名、用途及文件是否有改动"
    if found:
        return "原件条款待核", "按标注页核对原件条款及使用范围"
    if item.get("slides"):
        return "课堂课件待核", "核对课件、插图和引用来源"
    return "分发依据待核", "查验授权记录或改用来源入口"


def review(bundle, output):
    bundle, output = bundle.resolve(), output.expanduser().resolve()
    if output in (bundle, ROOT) or ROOT in output.parents or bundle in output.parents:
        raise ValueError("Use a new private location outside the package and checkout.")
    files, manifest = verify_bundle(bundle)
    data = read_json(files["resources/catalog.json"])
    items = {r["path"]: r for r in data["resources"] + data["classroom_decks"]}
    rows = []
    today = date.today().isoformat()
    for ledger in read_json(bundle / "control/scope.json"):
        name = ledger["路径"]
        if manifest["areas"][name] != "classroom":
            raise ValueError(f"Unexpected public document: {name}")
        item = items.pop(name)
        found, empty = inspect(files[name], ledger["页数或张数"])
        label, action = classification(item, found)
        rows.append({
            "文件": name, "章节": ledger["章节"], "格式": ledger["格式"], "版本": ledger["版本"],
            "本地展示范围": "课堂密码访问", "设置依据": "负责人指定本地课堂访问",
            "公开分发": "未确认", "核对类别": label, "来源": ledger["来源"],
            "原件或目录提示": item.get("source_notice") or item.get("notice") or "",
            "文字标注首见页": " / ".join(f"{k} p.{v}" for k, v in found.items()),
            "旧版观察记录": ledger["原记录摘注"] or ledger["旧路径摘注"],
            "无可检索文字页数": empty, "页数或张数": ledger["页数或张数"],
            "待核事项": action, "资料入口": ledger["来源链接或入口"],
            "核对日期": today, "SHA-256": ledger["SHA-256"],
        })
    if items:
        raise ValueError("Missing catalogue records")
    external = [{"topic": int(n), "source": provider, "url": chapter[k],
                 "basis": data["supplements"][note], "scope": "仅保留外链", "checked": today}
                for n, chapter in data["supplements"]["chapters"].items()
                for provider, k, note in (("Save My Exams", "sme", "save_my_exams"), ("ZNotes", "znotes", "znotes"))]
    report = {"checked": today, "categories": dict(Counter(r["核对类别"] for r in rows)),
              "acknowledgements": {"names": 20, "photos": 9, "scope": "首页署名及照片，负责人已确认可展示"},
              "external": external, "documents": rows}
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    with (output / "distribution.json").open("x", encoding="utf-8") as handle:
        os.fchmod(handle.fileno(), 0o600)
        json.dump(report, handle, ensure_ascii=False, indent=2)
    with (output / "distribution.csv").open("x", encoding="utf-8-sig", newline="") as handle:
        os.fchmod(handle.fileno(), 0o600)
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"{len(rows)} local documents · {len(external)} external references · {today}")
    print(report["categories"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    review(args.bundle, args.output)
