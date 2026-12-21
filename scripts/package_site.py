"""Build separated site trees in a new directory outside the checkout. Never publish."""
import argparse
from collections import defaultdict
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import re
from shutil import copyfile
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "scripts"
IMAGES = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
EXTENSIONS = IMAGES | {".html", ".css", ".js", ".pdf", ".pptx", ".json", ".txt",
                       ".tsv", ".csv", ".sql", ".zip"}


def read_json(file):
    def unique(pairs):
        obj = dict(pairs)
        if len(obj) != len(pairs):
            raise ValueError(f"Duplicate JSON field in {file.name}")
        return obj
    return json.loads(file.read_text(encoding="utf-8"), object_pairs_hook=unique)


def write_json(file, data):
    file.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


FORBIDDEN = {"teacher-answers.txt", "scores_model.py", "marking.txt", "model.py"}
# Keep non-executable configuration in control/. Fingerprint the tools, never
# import or execute a script from an archived package.
CONFIG = ("site-policy.json", "legacy-paths.json", "audit/pdf-baseline.tsv")
TOOLS = ("package_site.py", "preview.py", "preview_history.py", "test_release.py", "check_site.py",
         "classroom-login.html", "add_resource_icons.py",
         "build_observatory.py", "build_directory.py", "build_teaching_hubs.py", "build_study.py",
         "build_supplements.py", "build_past_papers.py")
FORMAT = 2


def site_config():
    return read_json(SCRIPTS / "site-policy.json"), read_json(SCRIPTS / "legacy-paths.json")


def site_files():
    # Compare exact spelling even on a case-insensitive volume. Don't follow links.
    for folder, dirs, files in os.walk(ROOT):
        base = Path(folder)
        dirs[:] = [d for d in dirs if not d.startswith(".") and not (base / d).is_symlink()
                   and base / d != ROOT / "resources" / "teacher"
                   and (base != ROOT or d in {"assets", "resources"} or d.startswith("topic-"))]
        for filename in files:
            file = base / filename
            if filename.startswith((".", "~")) or file.is_symlink():
                continue
            if file.suffix in EXTENSIONS:
                yield file.relative_to(ROOT).as_posix(), file


def valid_path(name):
    path = Path(name)
    return (not path.is_absolute() and name == path.as_posix() and "\\" not in name
            and not any(s.startswith(".") for s in path.parts) and path.suffix in EXTENSIONS
            and path.name not in FORBIDDEN and not name.startswith(("resources/teacher/", "control/", "scripts/")))


def inventory(catalog, policy, redirects):
    """Each URL has exactly one physical source. New files get no implicit access."""
    result = {}
    materials = catalog["resources"] + catalog["classroom_decks"]
    for area, names in (("public", policy["public"]), ("classroom", policy["classroom"]),
                        ("classroom", [r["path"] for r in materials])):
        for name in names:
            path = Path(name)
            if name in result or not valid_path(name):
                raise ValueError(f"Duplicate or invalid path: {name}")
            if area == "public" and (path.suffix not in IMAGES | {".js", ".css", ".html"}
                                     or name.startswith("resources/") or "quiz" in path.parts
                                     or "keyword" in name.lower()):
                raise ValueError(f"Forbidden public file: {name}")
            result[name] = area
    for old, current in redirects.items():
        if old in result or current not in result or not valid_path(old) or Path(old).suffix != Path(current).suffix:
            raise ValueError(f"Invalid legacy route: {old}")
    return result


def site_plan():
    catalog = read_json(ROOT / "resources/catalog.json")
    return inventory(catalog, *site_config()), catalog


def digest(path):
    h = sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def observations(path):
    with path.open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file, delimiter="\t", strict=True))
    result = {r["path"]: r["observation"] for r in rows}
    if len(result) != len(rows):
        raise ValueError("Duplicate observation in pdf-baseline.tsv")
    return result


def ledger(catalog, *, baseline=None, redirects=None, version=FORMAT):
    """Keep original observations separate from current access decisions."""
    if baseline is None:
        baseline = observations(SCRIPTS / "audit/pdf-baseline.tsv")
    if redirects is None:
        redirects = read_json(SCRIPTS / "legacy-paths.json")
    current = {r["path"] for r in catalog["resources"]}
    retired = defaultdict(list)
    for old in sorted(baseline.keys() - current):
        if redirects.get(old) not in current:
            raise ValueError(f"Missing replacement in the catalogue: {old}")
        retired[redirects[old]].append(old)
    rows = []
    for r in catalog["resources"] + catalog["classroom_decks"]:
        name = r["path"]
        if not r.get("edition") or not (r.get("source") or r.get("slides")):
            raise ValueError(f"Missing edition or source: {name}")
        notices = [r.get("source_notice"), r.get("notice"), r.get("note")]
        evidence = " · ".join(x for x in notices if x)
        rows.append({
            "路径": name, "格式": Path(name).suffix[1:].upper(), "章节": r["topic"] or "全站",
            "用途": r["status"], "版本": r["edition"], "页数或张数": r.get("page_count") or r["slides"],
            "来源": r.get("source") or f'IGCS0478 · Topic {r["topic"]} classroom deck',
            "来源链接或入口": r.get("source_url") or r.get("hub", ""),
            "访问范围": "本地课堂密码", "公开下载": "未开放" if version == 1 else "本地预览未开放",
            "范围依据": ("站点负责人指定密码访问，公开分发权限未核定" if version == 1
                     else "站点负责人指定本地密码访问，不代表公开分发授权"),
            "当前说明": evidence or "目录未注明额外使用条件",
            "原清单": "沿用路径" if name in baseline else "新增路径",
            "原记录摘注": baseline.get(name, ""), "归档旧路径": " | ".join(retired[name]),
            "旧路径摘注": " | ".join(baseline[k] for k in retired[name]),
            "SHA-256": r["sha256"], "先前 SHA-256": r.get("previous_sha256", ""),
        })
    return rows


def check_packs(files):
    """Compare ZIP members with the package's own student files, without extracting anything."""
    root = "resources/practical/"
    prefix = root + "observatory/"
    old, new = root + "paper2-classroom-pack.zip", prefix + "student.zip"
    if {n for n in files if n.endswith(".zip")} != {old, new}:
        raise ValueError("Review the set of downloadable ZIPs")

    def compare(name, expected):
        with ZipFile(files[name]) as pack:
            if sorted(pack.namelist()) != sorted(expected):
                raise ValueError(f"Unexpected student ZIP members: {name}")
            for member, data in expected.items():
                if pack.getinfo(member).file_size != len(data) or pack.read(member) != data:
                    raise ValueError(f"Student ZIP differs from packaged files: {name} / {member}")

    compare(old, {n: files[root + n].read_bytes() for n in
                  ("student-brief.txt", "books.csv", "books.sql", "stock.csv", "stock.sql")})
    page = files["paper2-observatory.html"].read_text(encoding="utf-8")
    css = files["assets/observatory.css"].read_text(encoding="utf-8")
    offline = re.sub(r"<!-- course:start -->.*?<!-- course:end -->", "", page, flags=re.S)
    offline = offline.replace('<link rel="stylesheet" href="assets/observatory.css">',
                              "<style>\n" + css + "\n</style>").replace(prefix, "")
    student = {n: files[prefix + n].read_bytes() for n in ("readings.txt", "bookings.csv", "bookings.sql")}
    compare(new, {**student, "worksheet.html": offline.encode("utf-8")})


def check_scope(control, catalog, redirects, version):
    # Format 1 had no historical baseline. Its four observation columns can
    # only be compared between the two ledgers, not to an independent source.
    baseline = observations(control / "pdf-baseline.tsv") if version >= 2 else {}
    expected = ledger(catalog, baseline=baseline, redirects=redirects, version=version)
    historical = {"原清单", "原记录摘注", "归档旧路径", "旧路径摘注"} if version == 1 else set()
    fields = list(expected[0])
    rows = read_json(control / "scope.json")
    if not isinstance(rows, list) or len(rows) != len(expected):
        raise ValueError(f"scope.json: expected {len(expected)} catalogue rows")
    with (control / "scope.csv").open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader, None) != fields:
            raise ValueError("scope.csv: missing, duplicate or reordered columns")
        table = list(reader)
    if len(table) != len(expected):
        raise ValueError(f"scope.csv: expected {len(expected)} rows, found {len(table)}")
    for i, (entry, row, values) in enumerate(zip(expected, rows, table), 2):
        if not isinstance(row, dict) or row.keys() != entry.keys():
            raise ValueError(f"scope.json: unexpected fields at row {i}")
        if len(values) != len(fields):
            raise ValueError(f"scope.csv: wrong column count at row {i}")
        for key, value in zip(fields, values):
            if type(row[key]) is not type(entry[key]) or (key not in historical and row[key] != entry[key]):
                raise ValueError(f"scope.json: catalogue mismatch at row {i} ({key}, {entry['路径']})")
            if value != str(row[key]):
                raise ValueError(f"scope.csv: scope.json mismatch at row {i} ({key}, {entry['路径']})")


def verify_bundle(bundle):
    """Offline integrity only. Never read the checkout, start a gateway or run bundled code."""
    bundle = Path(bundle).resolve()
    control = bundle / "control"
    if set(p.name for p in bundle.iterdir()) != {"public", "classroom", "control"}:
        raise ValueError("Unexpected bundle layout")
    actual = set()
    for item in bundle.rglob("*"):
        if item.is_symlink() or not (item.is_dir() or item.is_file()):
            raise ValueError(f"Symbolic link or special file in bundle: {item}")
        if item.is_file():
            actual.add(item.relative_to(bundle).as_posix())
    manifest = read_json(control / "manifest.json")
    version = manifest.get("format", 1)
    if type(version) is not int or version not in (1, FORMAT):
        raise ValueError(f"Unsupported bundle format: {version}")
    plan, hashes, redirects = manifest["areas"], manifest["sha256"], manifest["redirects"]
    omitted = manifest["omitted"]
    if omitted != sorted(set(omitted)) or any(
            not valid_path(n) or n in plan or n in redirects or "/slides/" not in n or Path(n).suffix not in IMAGES
            for n in omitted):
        raise ValueError("Invalid omitted slide image list")
    catalog = read_json(bundle / "classroom/resources/catalog.json")
    documents = catalog["resources"] + catalog["classroom_decks"]
    if not documents:
        raise ValueError("Empty packaged catalogue")
    materials = {r["path"] for r in documents}
    controls = {"scope.csv", "scope.json"}
    if version == 1:
        if set(manifest) != {"areas", "sha256", "redirects", "omitted"}:
            raise ValueError("Invalid legacy manifest")
        policy = {"public": [n for n, area in plan.items() if area == "public"],
                  "classroom": [n for n, area in plan.items() if area == "classroom" and n not in materials]}
    else:
        controls.update(Path(n).name for n in CONFIG)
        tools = manifest["build_sha256"]
        if set(tools) != set(TOOLS) or not all(re.fullmatch("[0-9a-f]{64}", h) for h in tools.values()):
            raise ValueError("Invalid build tool fingerprint list")
        policy = read_json(control / "site-policy.json")
        if redirects != read_json(control / "legacy-paths.json"):
            raise ValueError("Redirects differ from the packaged configuration")
    if plan != inventory(catalog, policy, redirects) or set(hashes) != set(plan):
        raise ValueError("Manifest paths or access levels differ from the packaged catalogue and policy")
    if plan.get("resources/catalog.json") != "classroom":
        raise ValueError("The catalogue must be in the classroom tree")
    expected = {area + "/" + n for n, area in plan.items()}
    expected.update("control/" + n for n in controls | {"manifest.json"})
    if expected != actual:
        raise ValueError(f"Unexpected or missing bundle files: {sorted(expected ^ actual)[:5]}")
    check_scope(control, catalog, redirects, version)
    if version >= 2:
        if set(manifest["control_sha256"]) != controls:
            raise ValueError("Unexpected control file checksum keys")
        for name in controls:
            if manifest["control_sha256"][name] != digest(control / name):
                raise ValueError(f"Control file checksum differs from manifest: {name}")
    for item in documents:
        if hashes[item["path"]] != item["sha256"]:
            raise ValueError(f"Catalogue checksum differs from manifest: {item['path']}")
    files = {n: bundle / area / n for n, area in plan.items()}
    for n, file in files.items():
        if digest(file) != hashes[n]:
            raise ValueError(f"Bundle file checksum mismatch: {n}")
    check_packs(files)
    return files, manifest


def workspace_files(plan):
    source = dict(site_files())
    omitted = sorted(source.keys() - plan.keys())
    unknown = [n for n in omitted if not ("/slides/" in n and Path(n).suffix in IMAGES)]
    missing = sorted(plan.keys() - source.keys())
    if missing or unknown:
        raise ValueError(f"Current workspace site-policy.json: missing {missing[:5]}, unclassified {unknown[:5]}")
    return source, omitted


def verified_files(bundle):
    """The gateway requires both an intact bundle and a current checkout."""
    files, manifest = verify_bundle(bundle)
    plan, catalog = site_plan()
    _, redirects = site_config()
    reasons = []
    if plan != manifest["areas"] or redirects != manifest["redirects"]:
        reasons.append("site policy or redirects")
    source, omitted = workspace_files(plan)
    if omitted != manifest["omitted"]:
        reasons.append("omitted slide images")
    changed = sorted(n for n in plan if digest(source[n]) != manifest["sha256"].get(n))
    if changed:
        reasons.append("site files: " + ", ".join(changed[:5]))
    if manifest.get("format", 1) == 1:
        if read_json(Path(bundle) / "control/scope.json") != ledger(catalog, version=1):
            reasons.append("scope ledger or original observations")
    else:
        changed = [n for n in TOOLS if digest(SCRIPTS / n) != manifest["build_sha256"][n]]
        changed += [n for n in CONFIG if digest(SCRIPTS / n) != manifest["control_sha256"][Path(n).name]]
        if changed:
            reasons.append("tools or configuration: " + ", ".join(changed))
    if reasons:
        raise ValueError("Bundle integrity passed. Current workspace differs (" + "; ".join(reasons)
                         + "). Use test_release.py --bundle DIR --bundle-only for offline verification.")
    from build_observatory import student_files
    for path, content in student_files().items():
        if path.read_bytes() != content:
            raise ValueError(f"Current workspace: regenerate {path.relative_to(ROOT)}")
    return files


def build(output):
    output = Path(output).expanduser().absolute()
    if output.is_symlink() or output.exists() or ROOT in output.resolve().parents:
        raise ValueError("Choose a new destination outside the repository")
    plan, catalog = site_plan()
    policy, redirects = site_config()
    source, omitted = workspace_files(plan)
    # Check links against the exported paths, so an omitted image cannot be silently referenced.
    from check_site import SiteCheck
    check = SiteCheck()
    check.files = {n: source[n] for n in plan}
    check.inventory()
    check.check_links()
    if check.errors:
        raise ValueError("\n".join(check.errors[:10]))
    rows = ledger(catalog)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".igcs-", dir=output.parent) as temp:
        site = Path(temp) / "site"
        control = site / "control"
        control.mkdir(parents=True)
        write_json(control / "scope.json", rows)
        with (control / "scope.csv").open("w", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
        hashes = {}
        for name, area in sorted(plan.items()):
            target = site / area / name
            target.parent.mkdir(parents=True, exist_ok=True)
            copyfile(source[name], target)
            hashes[name] = digest(source[name])
        for name in CONFIG:
            copyfile(SCRIPTS / name, control / Path(name).name)
        manifest = dict(format=FORMAT, areas=plan, sha256=hashes, redirects=redirects, omitted=omitted,
                        build_sha256={name: digest(SCRIPTS / name) for name in TOOLS},
                        control_sha256={p.name: digest(p) for p in sorted(control.iterdir())})
        write_json(control / "manifest.json", manifest)
        verified_files(site)
        if output.exists():
            raise FileExistsError(output)
        site.rename(output)
    print(f"{len(policy['public'])} public, {len(plan)-len(policy['public'])} classroom, {len(redirects)} routes, "
          f"{len(omitted)} unused slide images omitted. Local files: {output}")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    build(parser.parse_args().output)
