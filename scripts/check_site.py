#!/usr/bin/env python3
"""Read-only local release checks. Run python3 -B scripts/check_site.py from the checkout.

Requires lxml. If available, Pillow checks linked images and pypdfium2 also counts
actual PDF pages. External URLs are never fetched. JavaScript is never executed.
"""
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import posixpath
import re
import sys
from urllib.parse import unquote, urlsplit
from zipfile import BadZipFile, ZipFile

from lxml import html, etree

import add_resource_icons
import build_past_papers as papers
import build_teaching_hubs as hubs
import build_study
import build_directory
from preview import LEGACY, public, site_files

try:
    from PIL import Image
except ImportError:
    Image = None
try:
    import pypdfium2 as pdfium
except ImportError:
    pdfium = None


ROOT = Path(__file__).resolve().parents[1]
ATTRIBUTES = ("href", "src", "poster", "data-presentation", "data-learn", "data-revise",
              "data-practise", "data-teach")
CSS_URL = re.compile(r"""url\(\s*(?:"([^"]+)"|'([^']+)'|([^'")]+))\s*\)""")
REMOTE_CSS = re.compile(r"""(?:@import\s+(?:url\(\s*)?|url\(\s*)["']?(?:https?:)?//""", re.I)
PLAYLIST = re.compile(r"""\b(?:const|let|var)\s+slides\s*=\s*(?=\[\s*(?:["']|\]))""")
PMT_PATH = re.compile(r"resources/chapters/(\d+)/pmt-(\d+(?:\.\d+)?)-(questions|answers)\.pdf")
SEASONS = {"February/March": "m", "May/June": "s", "October/November": "w"}


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def manifest(name):
    return json.loads(read("resources/" + name + ".json"))


def checksum(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


class SiteCheck:
    def __init__(self):
        self.files = dict(site_files())
        self.docs = {}
        self.anchors = {}
        self.images = set()
        self.playlists = {}
        self.playlist_entries = set()
        self.links = Counter()
        self.errors = []
        self.catalog = manifest("catalog")
        self.pdf_pages = {}

    def check(self, condition, message):
        if not condition:
            self.errors.append(message)
        return condition

    def inventory(self):
        for old, new in LEGACY.items():
            self.check(old not in self.files and new in self.files and public(old) == public(new),
                       f"Broken or conflicting compatibility path {old} -> {new}")
        for name, path in self.files.items():
            if not name.endswith(".html"):
                continue
            try:
                doc = html.fromstring(path.read_text(encoding="utf-8"))
            except etree.ParserError as exc:
                self.errors.append(f"{name}: {exc}")
                continue
            ids = Counter(doc.xpath("//@id"))
            for key, total in ids.items():
                self.check(total == 1, f"{name}: duplicate id {key!r}")
            self.docs[name] = doc
            if not public(name):
                gate = doc.xpath('//head/script[@data-protected]/@src')
                expected = posixpath.relpath('assets/classroom-access.js', posixpath.dirname(name) or '.')
                self.check(gate == [expected], f"{name}: missing or invalid classroom prompt")
            elif doc.xpath('//script[contains(@src, "assets/site.js")]'):
                expected = posixpath.relpath('assets/classroom-access.js', posixpath.dirname(name) or '.')
                self.check(doc.xpath('//head/script[@src=$path and not(@defer) and not(@async)]', path=expected),
                           f"{name}: load the classroom prompt before the document links")
            self.anchors[name] = set(ids) | set(doc.xpath("//a/@name"))

    def reference(self, source, raw, kind):
        raw = raw.strip()
        if not raw or raw == "#" or "${" in raw:
            return
        ref = urlsplit(raw)
        if ref.netloc or ref.scheme:
            return
        path = unquote(ref.path)
        dest = posixpath.normpath(posixpath.join(posixpath.dirname(source), path)).lstrip("/") if path else source
        if path.endswith("/"):
            dest = posixpath.join(dest, "index.html")
        self.links[kind] += 1
        if dest in LEGACY:
            self.errors.append(f"{source}: use {LEGACY[dest]} instead of the archive alias {raw}")
            return
        if not self.check(dest in self.files, f"{source}: missing {kind} target {raw}"):
            return
        if public(source) and (kind in {"src", "srcset", "poster", "CSS", "slide"}
                               or (kind == "href" and dest.endswith((".css", ".svg")))):
            self.check(public(dest), f"{source}: public page requires locked asset {dest}")
        fragment = unquote(ref.fragment)
        if fragment and dest in self.anchors:
            self.check(fragment in self.anchors[dest], f"{source}: missing anchor {raw}")
        if dest in self.pdf_pages and fragment.startswith("page="):
            page = fragment[5:].split("&", 1)[0]
            self.check(page.isdecimal() and 1 <= int(page) <= self.pdf_pages[dest],
                       f"{source}: invalid PDF page {raw}")
        if Path(dest).suffix.lower() in {".jpeg", ".jpg", ".png", ".webp", ".gif", ".svg"}:
            self.images.add(dest)
        if kind == "slide":
            self.playlist_entries.add(dest)
            self.check(dest in self.docs, f"{source}: slide should be an HTML file: {raw}")

    def check_links(self):
        uses = Counter()
        for name, doc in self.docs.items():
            for link in doc.xpath('//a[contains(@href, ".pdf")]'):
                url = urlsplit(link.get("href"))
                dest = posixpath.normpath(posixpath.join(posixpath.dirname(name), unquote(url.path))).lstrip("/")
                expected = hubs.USE_NOTICES.get(dest)
                notes = link.xpath('./small[@class="use-notice"]/text()')
                self.check(notes == ([expected] if expected else []), f"{name}: check usage notice for {dest}")
                if expected:
                    uses[dest] += 1
            # Mark-scheme downloads can be reached without passing the question finder.
            for link in doc.xpath('//a[contains(@href,"/pmt-") and contains(@href,"-answers.pdf")]'):
                href = link.get("href")
                match = PMT_PATH.search(href)
                if match:
                    note = hubs.answer_note(match[2], href[:match.start()])
                    if note:
                        sibling = link.getnext()
                        self.check(sibling is not None and html.tostring(sibling, with_tail=False) ==
                                   html.tostring(html.fromstring(note), with_tail=False),
                                   f"{name}: missing or stale correction beside {href}")
            for attr in ATTRIBUTES:
                for target in doc.xpath("//@" + attr):
                    self.reference(name, target, attr)
            for srcset in doc.xpath("//@srcset"):
                if "data:" not in srcset:
                    for entry in srcset.split(","):
                        if entry.strip():
                            self.reference(name, entry.split()[0], "srcset")
        self.check(set(uses) == set(hubs.USE_NOTICES), "Missing course links with usage restrictions")
        print(f"{sum(uses.values())} usage notices for {len(uses)} course documents")
        for name, path in self.files.items():
            if path.suffix not in {".html", ".css", ".js"}:
                continue
            source = read(name)
            # Classroom slides must render without external fonts or icon libraries.
            # Keep ordinary lesson links to online material available.
            if ("/slides/" in name or name.startswith("topic-5-internet/ppt/")
                    or name in {"assets/topic-5-compact.css", "assets/topic-5-viewer.css"}):
                if name in self.docs:
                    for href in self.docs[name].xpath('//link[@rel="stylesheet"]/@href'):
                        self.check(not urlsplit(href).netloc, f"{name}: remote slide stylesheet {href}")
                self.check(not REMOTE_CSS.search(source), f"{name}: remote slide CSS dependency")
            for m in CSS_URL.finditer(source):
                self.reference(name, next(x for x in m.groups() if x), "CSS")
            if path.suffix == ".css":
                continue
            # All legacy decks store an ordered, JSON-compatible array of relative URLs.
            for start in PLAYLIST.finditer(source):
                try:
                    slides, _ = json.JSONDecoder().raw_decode(source, start.end())
                except ValueError as exc:
                    self.errors.append(f"{name}: invalid slide playlist: {exc}")
                    continue
                if not self.check(slides and all(isinstance(s, str) and s for s in slides),
                                  f"{name}: empty or malformed slide playlist"):
                    continue
                self.check(len(slides) == len(set(slides)), f"{name}: repeated slide in playlist")
                self.playlists[name] = slides
                for slide in slides:
                    self.reference(name, slide, "slide")
        for name in self.docs:
            if "/slides/" in name:
                self.check(name in self.playlist_entries, f"Slide not in a playlist: {name}")
        for name in sorted(self.images):
            try:
                path = self.files[name]
                self.check(path.stat().st_size > 0, f"{name}: empty image")
                if name.endswith(".svg"):
                    root = etree.parse(str(path), etree.XMLParser(no_network=True, resolve_entities=False))
                    self.check(etree.QName(root.getroot()).localname == "svg", f"{name}: invalid SVG")
                elif Image:
                    with Image.open(path) as image:
                        image.load()
            except (OSError, ValueError, etree.XMLSyntaxError) as exc:
                self.errors.append(f"{name}: image error: {exc}")
        print(f"{len(self.docs)} pages, {sum(self.links.values())} local references, "
              f"{len(self.playlists)} playlists ({self.links['slide']} slides), {len(self.images)} linked images")

    def check_classroom_slides(self, item, deck):
        """Compare the editable downloads with the student view in presentation order."""
        topic, name = item["topic"], item["path"]
        if topic != 3 and topic < 7:
            return

        def xml(part):
            return etree.fromstring(deck.read(part))

        def text(node):
            return " ".join("".join(node.itertext()).split())

        def related(part, kind):
            base, filename = posixpath.split(part)
            path = posixpath.join(base, "_rels", filename + ".rels")
            if path not in parts:
                return {}
            return {r.get("Id"): posixpath.normpath(posixpath.join(base, r.get("Target"))).lstrip("/")
                    for r in xml(path) if r.get("Type", "").endswith("/" + kind)}

        # PowerPoint can reorder slides without renaming the slide parts.
        parts = set(deck.namelist())
        ids = xml("ppt/presentation.xml").findall("{*}sldIdLst/{*}sldId")
        targets = related("ppt/presentation.xml", "slide")
        rel_id = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
        slides = [targets.get(entry.get(rel_id)) for entry in ids]
        if not self.check(len(slides) == len(set(slides)) == item["slides"] and set(slides) <= parts,
                          f"{name}: check slide order and relationships"):
            return

        if topic == 3:
            # This example uses 24 for the instruction address and 70 for the operand.
            if not self.check(len(slides) >= 5, f"{name}: missing register example"):
                return
            page = xml(slides[4])
            rows = [[text(cell) for cell in row.findall("{*}tc")] for row in page.findall(".//{*}tr")]
            note_part = next(iter(related(slides[4], "notesSlide").values()), None)
            if not self.check(note_part in parts, f"{name} p.5: missing teacher notes"):
                return
            notes = xml(note_part)
            self.check(len(rows) == 4 and rows[2][:1] == ["MDR"] and rows[2][-1].startswith("3,")
                       and rows[3][:2] == ["ACC", "15"] and rows[3][-1].startswith("18,")
                       and "Location 70 holds 3" in text(page) and "15 + 3 = 18" in text(notes),
                       f"{name} p.5: check ADD 70 against the prompt and teacher notes (15 + 3 = 18)")
            return

        chapter = manifest("teaching-coverage")["chapters"][topic - 1]
        web = posixpath.join(posixpath.dirname(chapter["overview"]), "lesson.html")
        labels = self.docs[web].find_class("step-ref")
        if not self.check(len(labels) == len(slides), f"{name}: lesson length differs from {web}"):
            return
        for i, (label, slide) in enumerate(zip(labels, slides), 1):
            # The web view appends a page number. PPTX keeps it in the footer.
            caption = label.text_content().rsplit(" · ", 1)[0]
            expected = " ".join(caption.replace(" · ", " ").split())
            headings = [text(p) for p in xml(slide).findall(".//{*}sp/{*}txBody/{*}p")]
            self.check(expected.startswith("Lesson ") and " Syllabus " in expected and expected in headings,
                       f"{name} p.{i}: expected {caption} to match {web}#step-{i}")
            if topic in {7, 8}:
                # Syllabus v6 p.40. Check examples in tables and code as well as prose.
                page = " ".join(t.text or "" for t in xml(slide).findall(".//{*}t"))
                lesson = self.docs[web].get_element_by_id(f"step-{i}").text_content()
                calls = re.compile(r"(?:DIV|MOD)\([^()]+\)")
                self.check(calls.findall(page) == calls.findall(lesson)
                           and not re.search(r"[\d)]\s+(DIV|MOD)\s+\d", page + "\n" + lesson),
                           f"{name} p.{i}: check DIV and MOD examples against {web}")

    def check_catalog(self):
        resources = self.catalog["resources"]
        decks = self.catalog["classroom_decks"]
        seen = set()
        groups = defaultdict(set)
        for item in resources + decks:
            name = item["path"]
            self.check(name not in seen, f"Duplicate catalogue record: {name}")
            seen.add(name)
            if not self.check(name in self.files, f"Catalogue file unavailable: {name}"):
                continue
            path = self.files[name]
            self.check(checksum(path) == item["sha256"], f"SHA-256 mismatch: {name}")
            if name.endswith(".pdf"):
                count = item["page_count"]
                ranges = item.get("source_pdf_ranges") or [item.get("source_pdf_pages", [0, 0])]
                self.check(all(1 <= a <= b for a,b in ranges) and sum(b-a+1 for a,b in ranges) == count,
                           f"{name}: source page range does not match document length")
                if "preferred" in item:
                    self.check(item["status"] == "archive" and item["preferred"] in self.files,
                               f"{name}: check replacement path")
                self.check(count > 0, f"{name}: invalid catalogue page count")
                self.pdf_pages[name] = count
                if pdfium:
                    try:
                        with pdfium.PdfDocument(path) as pdf:
                            self.check(len(pdf) == count, f"{name}: expected {count} pages, found {len(pdf)}")
                    except pdfium.PdfiumError as exc:
                        self.errors.append(f"{name}: {exc}")
                match = PMT_PATH.fullmatch(name)
                if match:
                    topic, code, kind = match.groups()
                    self.check(int(topic) == int(code.split(".")[0]) == item["topic"],
                               f"{name}: PMT topic mismatch")
                    groups[code].add(kind)
                    chapter = self.docs["resource-library.html"].get_element_by_id(f"chapter-{int(topic)}")
                    links = chapter.xpath(".//a[@href=$target]", target=name)
                    self.check(links, f"{name}: missing from Topic {int(topic)} in the resource library")
                    if kind == "questions":
                        answer = name.removesuffix("-questions.pdf") + "-answers.pdf"
                        for link in links:
                            parent = link.getparent()
                            if parent.tag != "td":  # Separate catalogue rows list each PDF by itself.
                                self.check(answer in parent.xpath("./a/@href"), f"{name}: check paired library link")
            elif name.endswith(".pptx"):
                with ZipFile(path) as deck:
                    slides = [s for s in deck.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", s)]
                    self.check(len(slides) == item["slides"], f"{name}: PPTX slide count mismatch")
                    self.check(deck.testzip() is None, f"{name}: corrupt PPTX archive")
                    self.check_classroom_slides(item, deck)
                if "hub" in item:
                    target = urlsplit(item["hub"])
                    chapter = manifest("teaching-coverage")["chapters"][item["topic"] - 1]
                    self.check(target.path == chapter["overview"] and target.fragment in self.anchors[target.path],
                               f"{name}: missing teaching section")
                    pages = list(item["sections"].values())
                    self.check(item["sections"] == chapter["deck_sections"]
                               and list(item["sections"]) == [lesson["id"] for lesson in chapter["lessons"]]
                               and pages == sorted(set(pages)) and 1 <= min(pages) <= max(pages) <= item["slides"],
                               f"{name}: section start mismatch")
                if "html" in item:
                    doc = self.docs[item["html"]]
                    self.check(len(doc.xpath('//*[starts-with(@id,"step-")]')) == item["slides"],
                               f"{name}: web lesson length differs from PPTX")
            else:
                self.errors.append(f"Unexpected catalogue file: {name}")
        for name in self.files:
            if name.endswith(".pdf") or (name.startswith("resources/") and name.endswith(".pptx")):
                self.check(name in seen, f"Missing catalogue record: {name}")
        scope = self.catalog["scope"]
        for key in ("syllabus", "update"):
            self.check(scope[key] in seen, f"Missing syllabus {key}")
        for item in resources + decks:
            self.check(item.get("edition") and item.get("category") in scope["categories"]
                       and item.get("status") in {"course","reference","archive"},
                       f"{item['path']}: missing or invalid edition details")
            self.check(not public(item["path"]), f"{item['path']}: catalogue file must require classroom access")
        for code, kinds in groups.items():
            self.check(kinds == {"questions", "answers"}, f"Unpaired PMT set: {code}")
        print(f"{len(resources)} PDF records, {len(decks)} editable decks, {len(groups)} PMT pairs")

    def check_papers(self):
        data = manifest("past-papers")
        records = set()
        expected = set()
        for group in ("pairs", "archive", "incomplete"):
            for entry in data[group]:
                series, code = entry["series"], entry["paper"]
                key = series + "/" + code
                self.check(key not in records, f"Duplicate paper: {key}")
                records.add(key)
                self.check(series == SEASONS[entry["session"]] + str(entry["year"])[-2:]
                           and re.fullmatch(r"[12][123]", code), f"Session or component mismatch: {key}")
                self.check(("ms" in entry) == (group != "incomplete"), f"Incorrect pairing status: {key}")
                for kind in ("qp", "ms"):
                    if kind == "ms" and kind not in entry:
                        continue
                    name = f"resources/past-papers/0478_{series}_{kind}_{code}.pdf"
                    expected.add(name)
                    self.check(entry.get(kind) == name and name in self.pdf_pages, f"{key}: check {kind} path")
                    bounds = entry.get("scenario", {}).get(kind + "Pages")
                    if bounds:
                        self.check(1 <= bounds[0] <= bounds[1] <= self.pdf_pages.get(name, 0),
                                   f"{key}: invalid {kind} scenario range {bounds}")
        for series, report in data["reports"].items():
            path = report["path"]
            expected.add(path)
            self.check(path == f"resources/past-papers/0478_{series}_er.pdf" and path in self.pdf_pages,
                       f"Missing or incorrect examiner report: {series}")
            sections = report["components"]
            self.check(set(sections) == {p["paper"] for p in data["pairs"] if p["series"] == series},
                       f"Check examiner report components: {series}")
            bounds = [s["start"] for s in sections.values()] + [self.pdf_pages.get(path, 0) + 1]
            for i, (code, section) in enumerate(sections.items()):
                pages = list(section["questions"].values())
                self.check(pages and pages == sorted(pages) and 1 <= bounds[i] <= pages[0] <= pages[-1] < bounds[i+1],
                           f"Check examiner report page ranges: {series}/{code}")
        actual = {name for name in self.pdf_pages if name.startswith("resources/past-papers/")}
        self.check(actual == expected, f"Exam PDF list differs: {sorted(expected ^ actual)}")
        page = read("past-papers.html")
        try:
            self.check(page == papers.render(page, data, manifest("question-index")),
                       "Stale paper tables or totals. Run scripts/build_past_papers.py")
        except ValueError as exc:
            self.errors.append(f"Paper tables: {exc}")
        print(f"{len(records)} past papers, including {len(data['incomplete'])} with no mark scheme")

    def check_question_index(self):
        data = manifest("question-index")
        self.check(data["topics"] == self.catalog["topics"], "Question index topics out of sync")
        past = manifest("past-papers")
        self.check(past["reports"] == data.get("reports"), "Examiner report page index is stale")
        papers_by_id = {r["series"] + r["paper"]: r for name in ("pairs", "archive", "incomplete")
                        for r in past[name]}
        sources = {key: [row["qp"], row.get("ms")] for key,row in papers_by_id.items()}
        for path in self.pdf_pages:
            match = PMT_PATH.fullmatch(path)
            if match and match[3] == "questions":
                sources[match[2]] = [path, path.replace("-questions.pdf", "-answers.pdf")]
        self.check(sources == data["sources"], "Question index file list does not match paper and PMT catalogues")
        records = {item["id"]: item for item in data["items"]}
        vocabulary = data["searchTags"]
        for tag, aliases in vocabulary.items():
            self.check(tag.strip() and aliases and re.search(r"[\u3400-\u9fff]", aliases[0])
                       and all(word.strip() for word in aliases) and len(set(aliases)) == len(aliases),
                       f"{tag}: missing Chinese label or invalid aliases")
        self.check(len(records) == len(data["items"]), "Duplicate question index ID")
        self.check(set(sources) == {r["src"] for r in data["items"]}, "Missing or extra index source")
        counts = Counter()
        scores = Counter()
        for key, r in records.items():
            src = r["src"]
            if src not in sources:
                continue
            qp, ms = sources[src]
            self.check(r["skill"] and str(r["topic"]) in data["topics"], f"{key}: topic or label missing")
            labels = r.get("tags", [])
            self.check(labels and len(labels) == len(set(labels)) and set(labels) <= vocabulary.keys(),
                       f"{key}: question needs distinct, defined search tags")
            if "assessed" in r:
                tags = r["assessed"]
                self.check(isinstance(tags, list) and tags and
                           all(type(n) is int and str(n) in data["topics"] for n in tags) and
                           len(tags) == len(set(tags)), f"{key}: invalid assessed topics")
            self.check(1 <= r.get("start", r["page"]) <= r["page"] <= self.pdf_pages[qp], f"{key}: question page")
            if r["answer"] is None:
                self.check(not ms or r.get("note"), f"{key}: no explanation for missing answer")
            else:
                self.check(ms and 1 <= r["answer"] <= self.pdf_pages[ms], f"{key}: mark scheme page")
            self.check(isinstance(r["score"], int) and r["score"] > 0, f"{key}: invalid score")
            if src in papers_by_id:
                self.check(key == src + "-" + str(r["q"]) + r["part"], f"{key}: inconsistent question number")
                scores[src] += r["score"]
                counts["paper"] += 1
            else:
                counts["pmt"] += 1
                self.check(r["topic"] == int(src.split(".")[0]), f"{key}: PMT collection number")
                if r.get("origin"):
                    self.check(re.fullmatch(r"[msw]\d{2}[12][123]", r["origin"])
                               and not r.get("originStatus") and not r.get("originCandidates"),
                               f"{key}: invalid or conflicting origin")
                else:
                    status = r.get("originStatus")
                    self.check(status in {"ambiguous", "unverified", "unattributed"}, f"{key}: missing source status")
                    if status == "ambiguous":
                        candidates = r.get("originCandidates", [])
                        self.check(len(set(candidates)) >= 2 and
                                   all(re.fullmatch(r"[msw]\d{2}[12][123]", x) for x in candidates),
                                   f"{key}: check candidate papers")
            if "same" in r:
                counts["match"] += 1
                target = records.get(r["same"])
                if self.check(target is not None, f"{key}: unknown match"):
                    self.check(target["score"] == r["score"], f"{key}: matched question marks differ")
                    self.check(target.get("tags") == labels, f"{key}: inconsistent tags on matched copies")
                    if r["topic"] != target["topic"] or "assessed" in r or "assessed" in target:
                        self.check(r.get("assessed") and r["assessed"] == target.get("assessed") and
                                   r["skill"] == target["skill"],
                                   f"{key}: review the skill and assessed topics for all matching copies")
                    if target["src"] in papers_by_id:
                        self.check(r.get("origin") == target["src"], f"{key}: check source paper")
                seen = {key}
                while target and target.get("same"):
                    if not self.check(target["id"] not in seen, f"{key}: circular duplicate reference"):
                        break
                    seen.add(target["id"])
                    target = records.get(target["same"])
        for uid, paper in papers_by_id.items():
            report = past["reports"].get(paper["series"])
            if report:
                section = report["components"].get(paper["paper"], {})
                self.check(set(section.get("questions", {})) == {r["q"] for r in records.values() if r["src"] == uid},
                           f"{uid}: examiner report question numbers differ from paper")
            expected = 50 if paper["year"] == 2022 and paper["paper"].startswith("2") else 75
            self.check(scores[uid] == expected, f"{uid}: check printed marks including any withdrawal notice")
            task = paper.get("scenario")
            if task:
                item = records[uid + "-" + str(task["question"])]
                self.check(item["page"] == task["qpPages"][0] and item["score"] == 15
                           and item["answer"] == task.get("msPages", [None])[0]
                           and bool(item.get("withdrawn")) == (task["status"] == "withdrawn"),
                           f"{uid}: check 15-mark index")
        print(f"{counts['paper']} full-paper parts, {counts['pmt']} PMT entries, {counts['match']} matched copies")
        self.check_lesson_sets(records, sources)
        self.check_index_evidence(records)
        library = self.docs["resource-library.html"]
        summary = library.xpath('//*[@data-bank-summary]')
        self.check(len(summary) == 1 and html.tostring(summary[0], with_tail=False) ==
                   html.tostring(html.fromstring(hubs.coverage_text(data))), "Rebuild question counts in library")
        self.check(len(library.xpath('//*[@data-bank-note]')) == len(data["topics"]), "Missing chapter index note")

    def check_lesson_sets(self, records, sources):
        lessons = set()
        coverage = manifest("teaching-coverage")
        mocks = set(coverage["mockPapers"])
        self.check(mocks == {src for src in sources if src.startswith("s26")},
                   "Review the May/June 2026 full mock papers and the lesson picker")
        assigned = set()
        for chapter in coverage["chapters"]:
            prefix = str(chapter["number"]) + "."
            for lesson in chapter["lessons"]:
                code = lesson["id"]
                self.check(code.startswith(prefix) and code not in lessons, f"{code}: duplicate or invalid lesson")
                lessons.add(code)
                goals = lesson.get("syllabus", [])
                self.check(goals and len(set(goals)) == len(goals) and
                           all(g.startswith(prefix) and g[len(prefix):].isdigit() for g in goals),
                           f"{code}: check syllabus links")
                self.check(lesson.get("practice") and all(p["code"] in sources and
                           p["code"].split(".")[0] == str(chapter["number"]) for p in lesson["practice"]),
                           f"{code}: check PMT collections")
                self.check(lesson.get("questions"), f"{code}: empty practice set")
                groups = set()
                for key in lesson.get("questions", []):
                    r = records.get(key)
                    if not self.check(r and r["answer"] and not r.get("withdrawn"), f"{code}: unusable part {key}"):
                        continue
                    seen = set()
                    while r.get("same") and r["same"] in records and r["id"] not in seen:
                        seen.add(r["id"])
                        r = records[r["same"]]
                    self.check(not r.get("withdrawn") and r["id"] not in groups, f"{code}: check duplicate or withdrawn {key}")
                    self.check(r["src"] not in mocks and r.get("origin") not in mocks,
                               f"{code}: {key} uses a paper reserved for full mock exams")
                    groups.add(r["id"])
                assigned.update(groups)
        marks = sum(records[key]["score"] for key in assigned)
        print(f"{len(lessons)} lesson sets with {len(assigned)} distinct parts, {marks} marks, "
              f"{len(mocks)} papers reserved for mocks")

    def check_index_evidence(self, records):
        for row in csv.DictReader(read("scripts/audit/pmt-origins.tsv").splitlines(), delimiter="\t"):
            key = row["pmt_id"]
            r = records.get(key, {})
            self.check(r.get("page") == int(row["pmt_qp_page"]) and r.get("score") == int(row["marks"])
                       and r.get("answer") == int(row["pmt_ms_page"]), f"{key}: origin evidence needs review")
            if row["status"] == "ambiguous":
                self.check(r.get("originStatus") == "ambiguous" and not r.get("origin") and not r.get("same")
                           and r.get("originQuestion") == row["original_question"] and r.get("note")
                           and set(r.get("originCandidates", [])) == {row["checked_paper"], row["other_checked_variant"]},
                           f"{key}: candidate paper evidence mismatch")
            else:
                self.check(r.get("origin") == row["checked_paper"], f"{key}: source evidence mismatch")
        for row in csv.DictReader(read("scripts/audit/pmt-matches.tsv").splitlines(), delimiter="\t"):
            key = row["id"]
            self.check(records.get(key, {}).get("same") == row["same"], f"{key}: check matching source in audit")
        # Read the JSON array only. The surrounding classroom script is never evaluated.
        source = read("topic-7-algorithm-design/question-map.js")
        entries, _ = json.JSONDecoder().raw_decode(source.partition("const items = ")[2])
        self.check([row[0] for row in entries] == sorted({int(r["q"]) for r in records.values() if r["src"] == "7"}),
                   "Topic 7 PMT list differs from the question index")
        for number, _, _, _, skills, *_ in entries:
            self.check(skills and len(skills) == len(set(skills)), f"PMT 7 Q{number}: check skill labels")



    def check_teaching(self):
        chapters = manifest("teaching-coverage")["chapters"]
        terms = manifest("keywords")
        lessons = manifest("classroom-lessons")
        homepage = self.docs["index.html"]
        library = self.docs["resource-library.html"]

        def check_supplements(page, expected):
            current = self.docs[page].xpath('//*[@id="pending-resources"]')
            self.check(len(current) == 1 and html.tostring(current[0], with_tail=False) ==
                       html.tostring(html.fromstring(expected), with_tail=False),
                       f"{page}: stale Paper 2 supplement links. Run scripts/build_teaching_hubs.py")

        check_supplements("resource-library.html", hubs.build_supplements.library(chapters))
        directory = build_directory.entries(chapters)
        current = read("assets/course-directory.js").partition('window.CourseDirectory = ')[2]
        self.check(current == json.dumps(directory, ensure_ascii=False, indent=1) + ';\n',
                   "Stale course search. Run scripts/build_teaching_hubs.py")
        for _, _, href, _ in directory:
            self.reference("index.html", href, "course search")
        labs = self.docs["labs.html"]
        lab_keys = [key for key, *_ in build_directory.LABS]
        self.check(labs.xpath('//*[@id="lab-list"]/a/@href') == ['#' + key for key in lab_keys]
                   and labs.xpath('//section[@class="lab"]/@id') == lab_keys,
                   "Lab menu and sections differ from the course directory")
        for key, n, _, _ in build_directory.LABS:
            self.check(labs.xpath('//*[@id="lab-list"]/a[@href=$ref]/@data-hub', ref='#' + key)
                       == [chapters[n-1]["overview"]], f"Missing topic link for lab {key}")
        print(f"{len(directory)} search destinations, {len(lab_keys)} interactive labs")
        numbers = [ch["number"] for ch in chapters]
        self.check(numbers == list(range(1, 11)), "Expected ordered chapters 1 to 10")
        self.check(len(homepage.xpath("//*[@data-name][@data-learn]")) == len(chapters),
                   "Homepage topic count differs from manifest")
        for chapter in chapters:
            n, title, name = chapter["number"], chapter["title"], chapter["overview"]
            prefix = posixpath.dirname(name)
            label = f"Topic {n}"
            self.check(self.catalog["topics"][str(n)] == title, f"{label}: catalogue title mismatch")
            self.check(read(name) == hubs.render(chapter), f"{name}: stale page. Run scripts/build_teaching_hubs.py")
            section = homepage.get_element_by_id("paper-1" if n <= 6 else "paper-2")
            row = section.xpath(".//a[@data-name=$title and @href=$name]", title=title, name=name)
            if self.check(len(row) == 1, f"{label}: missing or misnamed homepage link"):
                for action, href in chapter["routes"].items():
                    self.check(row[0].get("data-" + action) == href, f"{label}: stale homepage {action} link")
            glossary = prefix + "/keywords.html"
            count = len(self.docs[glossary].find_class("term"))
            self.check(count == chapter["term_count"] == len(terms[str(n)]), f"{label}: term count mismatch")
            if n <= 6:
                self.check(read(glossary) == hubs.glossary(chapter, terms[str(n)]), f"{glossary}: stale terms")
            else:
                headings = self.docs[prefix + "/lesson.html"].xpath('//*[starts-with(@id,"step-")]/h2')
                self.check([h.text_content() for h in headings] == [s["title"] for s in lessons[str(n)]],
                           f"{label}: classroom slide titles or order differ from classroom-lessons.json")
            targets = [(library.get_element_by_id(f"chapter-{n}"), "")]
            if n >= 7:
                check_supplements(prefix + "/resources.html", hubs.build_supplements.topic(chapter, self.catalog))
                targets.append((self.docs[prefix + "/resources.html"], "../"))
            for doc, relative in targets:
                current = doc.xpath(".//*[@data-coverage-index]")
                expected = hubs.reading_index(chapter, relative)
                self.check(len(current) == 1 and html.tostring(current[0], with_tail=False) ==
                           html.tostring(expected, with_tail=False), f"{label}: stale reading index in "
                           + ("resources.html" if relative else "resource-library.html"))
            for href in self.docs[name].xpath("//@data-presentation"):
                ref = urlsplit(href)
                path = posixpath.normpath(posixpath.join(prefix, ref.path))
                if not ref.fragment.startswith("step-"):
                    self.check(path in self.playlists, f"{name}: no playlist in {href}")
        print(f"{len(chapters)} topic hubs, {sum(len(c['lessons']) for c in chapters)} lessons, "
              f"{len(LEGACY)} compatibility paths")


    def check_study(self):
        chapters = manifest('teaching-coverage')['chapters']
        terms = manifest('keywords')
        cards = manifest('study-cards')
        checks = manifest('study-checks')
        index = manifest('study-index')
        self.check(index == build_study.review_index(chapters),
                   'Stale study-index.json. Run scripts/build_study.py after editing chapter quizzes.')
        self.check(set(cards) == set(checks) == set(terms) == set(index), 'Study topics differ')
        prompts = set()
        for n, chapter in index.items():
            label = f'Topic {n}'
            bank = cards[n]
            self.check(all(t['term'] in bank for t in terms[n]), f'{label}: missing glossary cards')
            for term, pair in bank.items():
                self.check(term.strip() and len(pair) == 2 and all(v.strip() for v in pair),
                           f'{label}: incomplete study card {term}')
            self.check(len(checks[n]) == 5, f'{label}: expected a five-question check')
            for q in checks[n]:
                opts = q['options']
                self.check(q['term'] in bank and q['prompt'].strip() and q['why'].strip()
                           and len(opts) == len(set(opts)) == 3 and all(s.strip() for s in opts)
                           and q['answer'] in range(len(opts)) and q['prompt'] not in prompts,
                           f'{label}: incomplete, duplicated or mis-keyed short question {q["prompt"]!r}')
                prompts.add(q['prompt'])
            for key in ('overview', 'quiz', 'glossary'):
                self.reference('study.html', chapter[key], 'study page')
            quiz_path = chapter['quiz'].split('#')[0]
            if int(n) in (1, 5, 6):
                self.check(self.docs[quiz_path].find_class('paper-context'),
                           f"{quiz_path}: preserve the scenario or units on the blank paper")
            bank_size = len(chapter['questions'])
            self.check(bank_size and (int(n) <= 6 or bank_size == 14), f'{label}: missing chapter questions')
            for qid, question in chapter['questions'].items():
                self.check(question['hint'] and question['prompt'] and question['max'] > 0,
                           f'{label} {qid}: incomplete feedback')
                self.reference('study.html', question['lesson'], 'review lesson')
                if int(n) > 6:
                    self.reference('study.html', quiz_path + '#' + qid, 'quiz question')
            for name in [chapter['overview'], chapter['glossary'], quiz_path]:
                self.check(f'../study.html?topic={n}' in read(name), f'{name}: no flashcard entry')
            self.check('assets/study-progress.js' in read(quiz_path), f'{label}: no progress recording')
        self.check(set(('AND', 'OR', 'NOT', 'XOR', 'NAND', 'NOR')) <= set(cards['10']),
                   'Missing logic gate cards')
        for gate in ('AND', 'OR', 'NOT', 'XOR', 'NAND', 'NOR'):
            self.check('gate-' + gate in self.anchors['study.html'], 'Missing diagram for ' + gate)
        print(f'{sum(map(len, cards.values()))} flashcards, {len(prompts)} short questions, '
              f'{sum(len(c["questions"]) for c in index.values())} chapter questions with review links')


def main():
    if not Image:
        print("Pillow unavailable. Checking image paths and sizes only.")
    if not pdfium:
        print("pypdfium2 unavailable. Using catalogue page counts and verified file hashes.")
    site = SiteCheck()
    site.inventory()
    site.errors.extend(add_resource_icons.check_icons(site.docs))
    site.check_catalog()
    site.check_papers()
    site.check_study()
    site.check_links()
    site.check_teaching()
    site.check_question_index()
    if site.errors:
        for issue in site.errors:
            print("ERROR:", issue, file=sys.stderr)
        print(f"Failed with {len(site.errors)} issue(s).", file=sys.stderr)
        return 1
    print("Local site checks passed.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (BadZipFile, KeyError, OSError, ValueError, IndexError) as exc:
        sys.exit(f"Site check stopped: {exc}")
