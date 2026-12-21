"""Refresh the static tables in past-papers.html from resources/past-papers.json."""
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "past-papers.html"


def page_label(bounds):
    first, last = bounds
    return f"p. {first}" if first == last else f"pp. {first}–{last}"


def link(record, kind, bounds=None, label=None):
    path = record[kind]
    expected = f"resources/past-papers/0478_{record['series']}_{kind}_{record['paper']}.pdf"
    if path != expected or not (ROOT / path).is_file():
        raise ValueError(f"Missing or mismatched {kind} file for {expected}")
    icon, text = ("exam", "Questions") if kind == "qp" else ("answers", "Mark scheme")
    if bounds:
        path += f"#page={bounds[0]}"
        text = page_label(bounds)
    text = escape(label or text)
    return f'<a data-icon="{icon}" href="{path}">{text}</a>'


def collections(data):
    recent = data["pairs"] + data["incomplete"]
    year = max(p["year"] for p in recent)
    return {
        "paper-1": [p for p in data["pairs"] if p["paper"].startswith("1")],
        "paper-2": [p for p in data["pairs"] if p["paper"].startswith("2")],
        "scenario": [p for p in recent if "scenario" in p],
        "latest": [p for p in recent if p["year"] == year],
        "archive": data["archive"],
    }


def row(record, group, reports=None):
    year = record["year"]
    code = record["paper"]
    session = escape(record["session"])
    task = record.get("scenario")
    removed = task and task["status"] == "withdrawn"
    cells = [
        f'<td class="year">{year}</td>',
        f'<td class="season">{session}</td>',
        f'<th scope="row">0478/{code}</th>',
    ]
    if group == "scenario":
        topic = escape(task["topic"])
        notice = ' <span class="withdrawn">Withdrawn · 已撤题</span>' if removed else ""
        cells.append(f'<td class="task"><b>Q{task["question"]}</b> {topic}{notice}</td>')
        question = link(record, "qp", task["qpPages"])
        if removed:
            marks = link(record, "ms", task["msPages"], "Notice · " + page_label(task["msPages"]))
        elif "ms" in record:
            marks = link(record, "ms", task["msPages"])
        else:
            marks = '<span class="unpaired">Not supplied</span>'
    else:
        question = link(record, "qp")
        marks = link(record, "ms") if "ms" in record else '<span class="unpaired">Not supplied</span>'
    cells += [f'<td class="questions">{question}</td>', f'<td class="marks">{marks}</td>']
    if group == "latest":
        report = (reports or {}).get(record["series"])
        section = report and report["components"].get(code)
        if section:
            page = section["start"]
            href = escape(report["path"])
            report_link = f'<a href="{href}#page={page}" data-icon="notes">Report · p. {page}</a>'
        else:
            report_link = '<span class="unpaired">Not supplied</span>'
        key = record["series"] + code
        cells.append(f'<td class="report">{report_link}</td>')
        cells.append(f'<td class="browse"><a href="question-index.html?source=papers&amp;find={key}" '
                     f'aria-label="Browse {session} {year} 0478/{code} by question">By question ↗</a></td>')
    elif group == "paper-2":
        if removed:
            jump = link(record, "ms", task["msPages"], f'Q{task["question"]} withdrawn')
        else:
            jump = link(record, "qp", task["qpPages"], f'Q{task["question"]} · p. {task["qpPages"][0]}')
        cells.append(f'<td class="jump">{jump}</td>')
    return (f'<tr data-year="{year}" data-season="{session}" data-code="{code}">'
            + "".join(cells) + "</tr>")


def counts(data, groups, index):
    latest = {row["series"] + row["paper"] for row in groups["latest"]}
    scenarios = [row["scenario"]["status"] for row in groups["scenario"]]
    return {
        "paired": len(data["pairs"]),
        "paper-1": len(groups["paper-1"]),
        "paper-2": len(groups["paper-2"]),
        "marked": scenarios.count("paired"),
        "withdrawn": scenarios.count("withdrawn"),
        "latest": sum("ms" in row for row in groups["latest"]),
        "parts": sum(item["src"] in latest for item in index["items"]),
    }


def render(page, data, index):
    groups = collections(data)
    for name, value in counts(data, groups, index).items():
        pattern = rf'(<span data-count="{name}">)\d+(</span>)'
        page, count = re.subn(pattern, lambda m: m[1] + str(value) + m[2], page)
        if count != 1:
            raise ValueError(f"Expected one {name} count")
    for key, records in groups.items():
        if len({p["qp"] for p in records}) != len(records):
            raise ValueError(f"Duplicate record in {key}")
        rows = "\n".join(row(p, key, data.get("reports")) for p in records)
        body = f'<tbody data-source="{key}">\n{rows}\n</tbody>'
        page, count = re.subn(f'<tbody data-source="{key}">.*?</tbody>', body, page, flags=re.S)
        if count != 1:
            raise ValueError(f"Expected one {key} table")
    return page


def main():
    data = json.loads((ROOT / "resources/past-papers.json").read_text(encoding="utf-8"))
    index = json.loads((ROOT / "resources/question-index.json").read_text(encoding="utf-8"))
    page = PAGE.read_text(encoding="utf-8")
    PAGE.write_text(render(page, data, index), encoding="utf-8")


if __name__ == "__main__":
    main()
