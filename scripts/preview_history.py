"""Version labels for old local preview launchers. Their stored HTML stays untouched."""
from hashlib import sha256
import json

STAGES = {"review/index.html": 0, **{f"review/p{i}/index.html": i for i in range(1, 12)}}


def counts(data):
    rows = json.loads(data)["items"]
    by_id = {row["id"]: row for row in rows}

    def root(row):
        seen = set()
        while row.get("same"):
            if row["id"] in seen:
                raise ValueError("Circular question reference")
            seen.add(row["id"])
            row = by_id[row["same"]]
        return row["id"]

    return len(rows), len({root(r) for r in rows}), len({root(r) for r in rows if r["src"] == "7"})


def annotate(stage, source, index):
    parts, total, pmt = counts(index)
    version = sha256(index).hexdigest()[:8]
    if stage == 2:
        source = source.replace("3,090 条计分记录合并 722 条已确认重复项，保留各自页码。2,368 组检索结果",
                                f"P2 历史记录为 3,090 条、722 条重复项、2,368 组。当前 {parts:,} 条记录合并 "
                                f"{parts-total:,} 条已确认重复项，保留各自页码。{total:,} 组检索结果")
    elif stage == 5:
        source = source.replace("两种路径都返回 328 组。", f"当前 PMT 7 有 {pmt:,} 组（P5 记录为 328 组）。")
    # Keep a single header row in older full-height grid layouts.
    notice = (
        '<div data-preview-version style="min-width:0">'
        '<div style="background:#edf1fc;color:#334b87;font:500 12px/1.5 system-ui;'
        'text-align:center;padding:4px 8px;letter-spacing:0">'
        f'P{stage} 历史说明　·　当前题库 {total:,} 组　·　<span style="white-space:nowrap">PMT 7 共 {pmt:,} 组</span>'
        f' <span style="white-space:nowrap">　版本 {version}</span></div>'
    )
    if "<header" in source and "</header>" in source:
        if stage in (5, 6, 7, 8):
            source = source.replace("</style>", "[data-preview-version]>header{position:relative}</style>", 1)
        source = source.replace("<header", notice + "<header", 1).replace("</header>", "</header></div>", 1)
        if stage in (9, 10, 11):
            panel = "#stage" if stage == 9 else "main"
            style = ("body{display:flex;flex-direction:column;height:100dvh;min-height:0}"
                     "[data-preview-version]{flex:none}"
                     f"body>{panel}{{flex:1 1 auto;height:auto;min-height:0}}")
            source = source.replace("</style>", style + "</style>", 1)
    return source
