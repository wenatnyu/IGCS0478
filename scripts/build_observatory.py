"""Regenerate the practical worksheet, SQLite import and deterministic student ZIP."""
import csv
from html import escape
from io import BytesIO
from itertools import product
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "paper2-observatory.html"
CSS = ROOT / "assets" / "observatory.css"
PREFIX = "resources/practical/observatory/"
DATA = ROOT / PREFIX
FIELDS = ["SlotID", "Club", "Dome", "Seats", "Confirmed"]


def sources():
    values = [int(s) for s in (DATA / "readings.txt").read_text().splitlines()]
    with (DATA / "bookings.csv").open(newline="", encoding="utf-8") as file:
        header, *rows = list(csv.reader(file))
    if header != FIELDS or len(values) != 12 or len(rows) != 6:
        raise ValueError("Review the source data and worksheet size together.")
    records = []
    for slot, club, dome, seats, confirmed in rows:
        if not (club.isalpha() and dome.isalpha() and confirmed in {"0", "1"}):
            raise ValueError("Use letter-only club and dome names and a 0/1 confirmation flag.")
        records.append((int(slot), club, dome, int(seats), int(confirmed)))
    return values, records


def table(rows, blanks=0):
    def cell(value):
        return "<td>" + escape(str(value)) + "</td>"
    return "\n".join("      <tr>" + "".join(map(cell, row)) + "<td></td>" * blanks + "</tr>" for row in rows)


def render(values, records):
    page = PAGE.read_text(encoding="utf-8")
    samples = "".join(f"<div><dt>Min {n}</dt><dd>{v}</dd></div>" for n,v in enumerate(values, 1))
    blocks = {
        "readings": f'  <dl class="sample-values">{samples}</dl>',
        "trace": table(enumerate(values[:6], 1), 3),
        "bookings": table(records),
        "truth": table(product((0, 1), repeat=3), 2),
    }
    for key, body in blocks.items():
        pattern = rf"(<!-- {key}:start -->).*?([ ]*<!-- {key}:end -->)"
        page, count = re.subn(pattern, lambda m: m[1] + "\n" + body + "\n" + m[2], page, flags=re.S)
        if count != 1:
            raise ValueError(f"Expected one block for {key}")
    return page


def student_files():
    values, records = sources()
    page = render(values, records)
    inserts = ",\n".join(f"({slot}, '{club}', '{dome}', {seats}, {ok})" for slot, club, dome, seats, ok in records)
    sql = ("CREATE TABLE BOOKING (\n"
           "    SlotID INTEGER PRIMARY KEY,\n"
           "    Club TEXT NOT NULL,\n"
           "    Dome TEXT NOT NULL,\n"
           "    Seats INTEGER NOT NULL,\n"
           "    Confirmed INTEGER NOT NULL\n"
           ");\nINSERT INTO BOOKING VALUES\n" + inserts + ";\n").encode()
    # Include only the worksheet, its styles and the three exercise data files.
    offline = re.sub(r"<!-- course:start -->.*?<!-- course:end -->", "", page, flags=re.S)
    css = CSS.read_text(encoding="utf-8")
    offline = offline.replace('<link rel="stylesheet" href="assets/observatory.css">', '<style>\n' + css + '\n</style>')
    offline = offline.replace(PREFIX, "")
    buf = BytesIO()
    with ZipFile(buf, "w") as pack:
        for name, data in [
            ("worksheet.html", offline.encode("utf-8")),
            ("readings.txt", (DATA / "readings.txt").read_bytes()),
            ("bookings.csv", (DATA / "bookings.csv").read_bytes()),
            ("bookings.sql", sql),
        ]:
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            pack.writestr(entry, data)
    return {PAGE: page.encode("utf-8"), DATA / "bookings.sql": sql, DATA / "student.zip": buf.getvalue()}


if __name__ == "__main__":
    for path, content in student_files().items():
        if not path.exists() or path.read_bytes() != content:
            path.write_bytes(content)
    print("Observatory shift · worksheet, SQL and four student files ready.")
