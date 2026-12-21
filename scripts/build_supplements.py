"""Generate local lesson references and publisher links for the Paper 2 resource lists."""
from html import escape
from pathlib import Path
from lxml import html as dom


def library(chapters):
    links = []
    for ch in chapters:
        n = ch['number']
        if n >= 7:
            directory = Path(ch['overview']).parent
            links.append(f'<a href="{directory}/resources.html#lesson-notes">Topic {n} · {escape(ch["title"])}</a>')
    return f"""<details class="panel" id="pending-resources"><summary>Paper 2 supplements · 补充资料</summary>
<div id="paper2-supplements"><p>Choose a topic for lesson notes, PMT page ranges and practice with mark schemes.</p>
<div class="controls">{''.join(links)}</div>
<p>Save My Exams and ZNotes Practical open on the publishers’ websites. Local copies await edition, page and permission checks. <span lang="zh">第三方资料仅提供官网链接。</span></p></div></details>"""


def topic(ch, catalog):
    n = ch['number']
    source = catalog['supplements']['chapters'][str(n)]
    pdf = f'resources/chapters/{n:02d}/pmt-notes.pdf'
    page_count = next(item['page_count'] for item in catalog['resources'] if item['path'] == pdf)
    rows = []
    for lesson in ch['lessons']:
        code = lesson['id']
        mapping = source['lessons'][code]
        first, last = mapping['pmt_pages']
        if not 1 <= first <= last <= page_count:
            raise ValueError(f'{code}: invalid PMT notes range {first}–{last} in {pdf}')
        pages = f'p. {first}' if first == last else f'pp. {first}–{last}'
        name = escape(lesson['title'].removeprefix(code + ' '))
        rows.append(f"""<li><strong><span>{code}</span> {name}</strong>
<a href="review.html#{mapping['review']}" aria-label="Review lesson {code}">Review</a>
<a href="../{pdf}#page={first}" aria-label="PMT notes for lesson {code}, PDF {pages}">PMT {pages}</a>
<a href="../question-index.html?lesson={code}" aria-label="Questions and mark schemes for lesson {code}">Practice · {len(lesson['questions'])}</a></li>""")
    correction = logic_note() if n == 10 else ''
    return f"""<details class="resource-section" id="pending-resources"><summary>Lesson guide · 课时速查与补充资料</summary>
<div id="lesson-notes"><ul class="lesson-links">
{chr(10).join(rows)}
<li><strong>Full topic</strong><a href="#notes">All notes</a><a href="#pmt">PMT sets</a><a href="#workbook">Workbook</a></li>
</ul>{correction}
<div class="publisher-links">
<a href="{escape(source['sme'])}" target="_blank" rel="noopener noreferrer">Save My Exams ↗<small>Topic {n} · Revision notes &amp; exam questions</small></a>
<a href="{escape(source['znotes'])}" target="_blank" rel="noopener noreferrer">ZNotes ↗<small>Practical {source['practical']:02d} · 0478 · 2026–2028</small></a>
</div>
<p>Publisher links open in a new tab. Some answers may require an account. <span lang="zh">站外资料，笔记、题目及解析的本地版待核。</span></p>
</div></details>"""


def logic_note():
    return ('<small class="logic-note">PMT p. 6 · Read the circuit as '
            '<code>Q = C XOR ((NOT A) OR (B AND C))</code> · 括号勘误</small>')


def heading(ch):
    n = ch['number']
    return f"""<header class="materials-head">
<p><a class="back-link" href="{Path(ch['overview']).name}">Topic {n:02d}</a> / Paper 2 / Resources</p>
<h1>{escape(ch['title'])}</h1>
<nav aria-label="On this page">
<a href="#start-practice">Practice</a><a href="#textbooks">Textbooks</a><a href="#notes">Notes</a>
<a href="#workbook">Workbook</a><a href="#pmt">PMT</a><a href="#classroom">Classroom</a>
<a href="#lesson-notes">Lesson guide ↓</a>
</nav></header>"""


def update(document, chapters, prefix, catalog):
    old = document.get_element_by_id('pending-resources')
    section = topic(chapters[0], catalog) if prefix else library(chapters)
    old.getparent().replace(old, dom.fromstring(section))
    if prefix:
        document.body.classes.add('paper2-resources')
        for a in document.xpath('//a[@href="../resource-library.html#chapter-%d"]' % chapters[0]['number']):
            if 'catalogue' in a.text_content().lower():
                a.set('href', '../editions.html?topic=' + str(chapters[0]['number']))
        header, = document.xpath('//body/header')
        new_header = dom.fromstring(heading(chapters[0]))
        new_header.tail = header.tail
        document.body.replace(header, new_header)
    # Keep the original PDF. Explain the missing bracket beside all unpaged links.
    for link in document.xpath('//a[@href=$path]', path=prefix+'resources/chapters/10/pmt-notes.pdf'):
        for old in link.xpath('following-sibling::*[1][@class="logic-note"]'):
            old.drop_tree()
        link.addnext(dom.fromstring(logic_note()))
