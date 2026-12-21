#!/usr/bin/env python3
"""Read-only prepublication audit of the local IGCS0478 checkout.

Run python3 -B scripts/audit_checkout.py --archive P2.zip --teacher-zip private.zip
[--manifest backup.json] [--json PATH]. Reports are private and belong outside
the checkout. No network calls, extraction, staging or history edits. Exit 0
means that local copies agree. It does not clear historical access warnings.
"""
import argparse
from collections import Counter
import hashlib
from importlib import metadata
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PRACTICAL = "resources/practical/"
PRIVATE = "resources/teacher/"
STUDENT = PRACTICAL + "paper2-classroom-pack.zip"
STUDENT_FILES = {"student-brief.txt", "books.csv", "books.sql", "stock.csv", "stock.sql"}
TEACHER_FILES = {"scores_model.py", "teacher-answers.txt"}
OBSERVATORY_FILES = {"observatory/marking.txt", "observatory/model.py"}
ALL_PRIVATE = TEACHER_FILES | OBSERVATORY_FILES
PRIVATE_NAMES = {Path(n).name for n in ALL_PRIVATE}
ALIASES = "scripts/legacy-paths.json"


def git(*args):
    """Do not refresh the index or fetch missing objects from a remote."""
    return subprocess.check_output(
        ["git", "--no-optional-locks", *args], cwd=ROOT,
        env=dict(os.environ, GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="",
                 GIT_TERMINAL_PROMPT="0", GIT_NO_REPLACE_OBJECTS="1"),
    )


def records(*args):
    for raw in git(*args).split(b"\0"):
        if raw:
            yield os.fsdecode(raw)


def tree(revision):
    result = {}
    for line in records("ls-tree", "-rz", revision):
        entry, name = line.split("\t", 1)
        result[name] = entry.split()[-1]
    return result


def checksum(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def local_file(name):
    path = ROOT / name
    if ROOT not in path.parents or path.resolve() != path or not path.is_file():
        raise ValueError(f"Missing or unsafe checkout path {name}")
    return path


def category(name, deleted, aliases):
    path = Path(name)
    if name == ALIASES or name in aliases:
        return "compatibility"
    if name.startswith(PRIVATE) or path.name in PRIVATE_NAMES:
        return "teacher"
    if deleted:
        return "archive"
    if path.name in {"package.json", "package-lock.json", "requirements.txt", "pyproject.toml"}:
        return "dependencies"
    if path.parts[0] in {"scripts", "analytics"} or path.suffix == ".md" or name.startswith("."):
        return "tools"
    if name.startswith("resources/") or path.suffix in {".pdf", ".pptx", ".zip", ".tsv", ".csv", ".sql"}:
        return "materials"
    return "site"


def inventory(aliases, issues):
    changes = []
    for row in records("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames"):
        xy, name = row[:2], row[3:]
        if xy == "??":
            status = "untracked"
        elif "D" in xy:
            status = "deleted"
        elif xy[0] == "A":
            status = "added"
        else:
            status = "modified"
        if "U" in xy or xy in {"DD", "AA"}:
            issues.append(f"Unresolved merge: {name}")
        group = category(name, status == "deleted", aliases)
        changes.append(dict(path=name, xy=xy, status=status, group=group))
    private = {local_file(PRIVATE + n).stat().st_size: set() for n in ALL_PRIVATE}
    for n in ALL_PRIVATE:
        file = local_file(PRIVATE + n)
        private[file.stat().st_size].add(checksum(file))
    for name in records("ls-files", "-z", "--cached", "--others", "--exclude-standard"):
        path = Path(name)
        file = ROOT / name
        if not file.exists() and not file.is_symlink():
            continue
        if (name.startswith(PRIVATE) or set(path.parts) & {"node_modules", ".wrangler", "__pycache__"}
                or path.name.startswith((".env", ".dev.vars", ".~", "~$", "IGCS0478-teacher-"))
                or path.name in PRIVATE_NAMES or path.suffix in {".key", ".p12", ".pem", ".pyc"}
                or file.is_symlink() or path.name in {".DS_Store", ".npmrc", "credentials.json"}):
            issues.append(f"Keep private and dependency files outside the Git inventory: {name}")
        elif file.is_file() and file.stat().st_size in private and checksum(file) in private[file.stat().st_size]:
            issues.append(f"Teacher copy in the Git inventory: {name}")
        elif path.suffix.lower() == ".zip" and name not in {STUDENT, PRACTICAL + "observatory/student.zip"}:
            issues.append(f"Review unexpected ZIP outside the two student packs: {name}")
    return changes


def versions():
    packages = {}
    for package in ("lxml", "Pillow", "pypdfium2"):
        try:
            packages[package] = metadata.version(package)
        except metadata.PackageNotFoundError:
            packages[package] = None
    node = []
    for name in sorted(records("ls-files", "-z", "--cached", "--others",
                               "--exclude-standard", "--", "*package.json")):
        if not (ROOT / name).is_file() or "node_modules" in Path(name).parts:
            continue
        path = local_file(name)
        spec = json.loads(path.read_text(encoding="utf-8"))
        deps = {**spec.get("dependencies", {}), **spec.get("devDependencies", {})}
        node.append({"manifest": name, "lockfile": path.with_name("package-lock.json").is_file(),
                     "packages": {k: v if re.fullmatch(r"[0-9.~^*><= -]+", v) else "see manifest"
                                  for k, v in deps.items()}})
    return {"python": sys.version.split()[0], "packages": packages, "node": node}


def workbook_pages(data, target):
    # The four workbooks were re-exported. Compare the entire text and each
    # rasterized page at the same resolution as the original archive review.
    import pypdfium2 as pdf

    def page_content(page):
        image = page.render(scale=0.75)
        return (page.get_textpage().get_text_range(), image.width, image.height, bytes(image.buffer))

    with pdf.PdfDocument(data) as old, pdf.PdfDocument(target) as current:
        if len(old) != len(current) or not len(old):
            raise ValueError(f"Workbook length changed: {target.name}")
        for i in range(len(old)):
            if page_content(old[i]) != page_content(current[i]):
                raise ValueError(f"Workbook page differs: {target.name} p. {i + 1}")
        return len(old)


def check_members(z, expected):
    # Reading by name alone would overlook extra members and duplicate names.
    if Counter(z.namelist()) != Counter(expected):
        raise ValueError(f"Unexpected ZIP entries in {Path(z.filename).name}")


def verify_archive(args, head, aliases, deleted, issues):
    report = {"sha256": checksum(args.archive), "verified": 0, "screenshots": 0,
              "identical_pdfs": 0, "workbooks": 0, "workbook_pages": 0, "slide_routes": 0}
    with ZipFile(args.archive) as archive:
        manifest = json.loads(archive.read("manifest.json"))
        check_members(archive, [*manifest, "manifest.json"])
        if args.manifest and json.loads(args.manifest.read_bytes()) != manifest:
            issues.append("The independent P2 manifest differs from the ZIP manifest.")
        if aliases != {n: r["target"] for n, r in manifest.items() if r["target"]}:
            issues.append("Archive replacement paths differ from the legacy route map.")
        moved = {PRACTICAL + n for n in TEACHER_FILES}
        for name in sorted(deleted - manifest.keys() - moved):
            issues.append(f"Unaccounted deletion: {name}")
        for name, info in manifest.items():
            data = archive.read(name)
            digest = hashlib.sha256(data).hexdigest()
            if (name not in deleted or name not in head or len(data) != info["bytes"]
                    or digest != info["sha256"]):
                issues.append(f"Archive manifest or deletion mismatch: {name}")
                continue
            # Check the committed Git blob, independently of the backup manifest.
            blob = hashlib.new("sha1" if len(head[name]) == 40 else "sha256")
            blob.update(f"blob {len(data)}\0".encode())
            blob.update(data)
            if blob.hexdigest() != head[name]:
                issues.append(f"Archive differs from HEAD: {name}")
                continue
            report["verified"] += 1
            if not info["target"]:
                if name.endswith(".png"):
                    report["screenshots"] += 1
                continue
            target = local_file(info["target"])
            if name.endswith(".html") and target.suffix == ".html":
                report["slide_routes"] += 1
            elif name.endswith(".pdf") and target.suffix == ".pdf":
                if checksum(target) == digest:
                    report["identical_pdfs"] += 1
                elif Path(name).name.startswith("Workbook Topic "):
                    report["workbook_pages"] += workbook_pages(data, target)
                    report["workbooks"] += 1
                else:
                    issues.append(f"Replacement PDF differs from archive: {name}")
            else:
                issues.append(f"Incorrect replacement file type: {name}")
    return report


def verify_pack(path, names, folder, issues):
    with ZipFile(path) as pack:
        check_members(pack, names)
        for name in sorted(names):
            if pack.read(name) != local_file(folder + name).read_bytes():
                issues.append(f"ZIP entry differs from local file: {name}")
    return {"sha256": checksum(path), "files": sorted(names)}


def history_report(head_id):
    """Visit all refs available locally, including cached side branches."""
    exposed, inspected = [], {}
    revisions = git("rev-list", "--all", "HEAD").decode().splitlines()
    current = None
    for revision in revisions:
        files = tree(revision)
        if revision == head_id:
            current = files
        direct = sorted(n for n in files if Path(n).name in PRIVATE_NAMES or n.startswith(PRIVATE))
        packs = []
        for path, oid in files.items():
            if not path.lower().endswith(".zip"):
                continue
            if oid not in inspected:
                with ZipFile(BytesIO(git("cat-file", "blob", oid))) as z:
                    inspected[oid] = {"members": len(z.namelist()), "entries": sorted(
                        n for n in z.namelist() if Path(n).name in PRIVATE_NAMES)}
            if inspected[oid]["entries"]:
                packs.append({"path": path, **inspected[oid]})
        if direct or packs:
            exposed.append({"revision": revision, "direct": direct, "packs": packs})
    return current, {"revisions": len(revisions), "exposed": exposed,
                     "shallow": git("rev-parse", "--is-shallow-repository").strip() == b"true"}


def audit(args):
    issues, warnings = [], []
    base = git("rev-parse", "HEAD").decode().strip()
    head, history = history_report(base)
    if history["shallow"]:
        warnings.append("Local history is shallow.")
    if history["exposed"]:
        warnings.append("Earlier revisions contain teacher solutions. Remote visibility was not checked.")
    aliases = json.loads(local_file(ALIASES).read_bytes())
    changes = inventory(aliases, issues)
    deleted = {r["path"] for r in changes if r["status"] == "deleted"}
    archive = verify_archive(args, head, aliases, deleted, issues)
    student = verify_pack(local_file(STUDENT), STUDENT_FILES, PRACTICAL, issues)
    from build_observatory import DATA, student_files
    new_zip = DATA / "student.zip"
    if local_file(new_zip.relative_to(ROOT)).read_bytes() != student_files()[new_zip]:
        issues.append("Rebuild the observatory student ZIP and review its four members.")
    with ZipFile(new_zip) as z:
        student["observatory"] = {"sha256": checksum(new_zip), "files": sorted(z.namelist())}
    with ZipFile(args.teacher_zip) as backup:
        names = TEACHER_FILES if set(backup.namelist()) == TEACHER_FILES else ALL_PRIVATE
    teacher = verify_pack(args.teacher_zip, names, PRIVATE, issues)
    teacher["complete"] = names == ALL_PRIVATE
    if not teacher["complete"]:
        warnings.append("Legacy backup only. Observatory files are NOT backed up by this ZIP.")
    teacher["moved"] = []
    ignored = set(records("ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--", PRIVATE))
    if ignored != {PRIVATE + n for n in ALL_PRIVATE}:
        issues.append("Review the private teacher directory, ignore rules and backup inventory.")
    for name in sorted(TEACHER_FILES):
        old, new = PRACTICAL + name, PRIVATE + name
        if old not in deleted or old not in head or (ROOT / old).exists() or new not in ignored:
            issues.append(f"Check original teacher file or ignore rule: {name}")
            continue
        original = git("cat-file", "blob", head[old])
        teacher["moved"].append({"from": old, "to": new, "updated": original != local_file(new).read_bytes()})
    counts = Counter(r["status"] for r in changes)
    summary = {"base": base[:7], "changed": len(changes),
               "staged": sum(r["xy"][0] not in " ?" for r in changes),
               "groups": dict(Counter(r["group"] for r in changes)),
               "archived": archive["verified"], "aliases": len(aliases),
               "student_files": len(student["files"]) + len(student["observatory"]["files"]),
               "teacher_files": len(teacher["files"]), "backup_complete": teacher["complete"],
               "history_revisions": history["revisions"], "history_exposed": len(history["exposed"])}
    summary.update({k: counts[k] for k in ("modified", "untracked", "added", "deleted")})
    return dict(summary=summary, head=base, history=history, changes=changes, archive=archive,
                student=student, teacher=teacher, dependencies=versions(), issues=issues, warnings=warnings)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, required=True, help="Original P2 materials ZIP")
    parser.add_argument("--teacher-zip", type=Path, required=True, help="Private teacher backup including observatory/")
    parser.add_argument("--manifest", type=Path, help="Optional independent P2 backup manifest")
    parser.add_argument("--json", metavar="PATH", help="Write a private report outside the checkout or use -")
    args = parser.parse_args()
    try:
        report = audit(args)
        if args.json:
            data = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
            if args.json == "-":
                print(data, end="")
                return int(bool(report["issues"]))
            dest = Path(args.json).resolve()
            if ROOT in dest.parents or dest.exists() or Path(args.json).is_symlink():
                parser.error("Choose a new output path outside the checkout.")
            dest.parent.mkdir(parents=True, exist_ok=True)
            with dest.open("x", encoding="utf-8") as output:
                os.fchmod(output.fileno(), 0o600)
                output.write(data)
    except (OSError, ValueError, KeyError, BadZipFile, ImportError, subprocess.CalledProcessError) as exc:
        parser.exit(2, f"Audit incomplete: {exc}\n")
    s = report["summary"]
    print(f"HEAD {s['base']} · {s['changed']} changes · {s['staged']} staged")
    print(" | ".join(f"{key}: {value}" for key, value in s["groups"].items()))
    print(f"{s['archived']} archived · {s['aliases']} old routes · {s['student_files']} student files · "
          f"{s['teacher_files']} private files")
    print(f"{s['history_exposed']} of {s['history_revisions']} local revisions contain teacher material")
    for line in report["warnings"]:
        print("WARNING:", line)
    for line in report["issues"]:
        print("ERROR:", line, file=sys.stderr)
    return int(bool(report["issues"]))


if __name__ == "__main__":
    sys.exit(main())
