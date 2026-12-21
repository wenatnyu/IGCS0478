#!/usr/bin/env python3
"""Rebuild chapter hubs from the curated teaching/resource coverage manifest."""
from html import escape
from pathlib import Path
import json
import re
from urllib.parse import urlsplit
import build_study
import build_supplements
import build_directory
from lxml import html as dom

ROOT = Path(__file__).resolve().parents[1]
USE_NOTICES = {
    item['path']: item['notice']
    for item in json.loads((ROOT/'resources/catalog.json').read_text())['resources']
    if item.get('status') == 'course' and item.get('category') in {'work', 'notes'} and item.get('notice')
}


def use_notices(source):
    """Keep a visible, bilingual use note inside each affected document link."""
    # Preserve the rest of hand-authored lessons, including code and whitespace.
    def annotate(match):
        href = urlsplit(match['url']).path.removeprefix('../')
        note = USE_NOTICES.get(href)
        caption = match['label']
        if note:
            caption += f'<small class="use-notice">{escape(note)}</small>'
        return match['anchor'] + caption + '</a>'

    return re.sub(r'(?P<anchor><a\b[^>]*\bhref="(?P<url>[^"]+\.pdf(?:[?#][^"]*)?)"[^>]*>)'
                  r'(?P<label>[^<]*)(?:<small class="use-notice">[^<]*</small>)?</a>', annotate, source)

# First PDF page of each section in the 2026–2028 v6 syllabus. For Topics
# 7, 9 and 10 the suffix is the numbered objective inside the topic.
SYLLABUS = 'resources/syllabus/0478-2026-2028-v6.pdf'
PAGES = {
    '1.1':11, '1.2':12, '1.3':13, '2.1':14, '2.2':15, '2.3':15,
    '3.1':16, '3.2':17, '3.3':18, '3.4':19, '4.1':19, '4.2':20,
    '5.1':21, '5.2':22, '5.3':22, '6.1':23, '6.2':24, '6.3':24,
    **{f'7.{i}':25 if i<=3 else 26 for i in range(1,10)},
    '8.1':27, '8.2':29, '8.3':29,
    **{f'9.{i}':30 for i in range(1,5)}, **{f'10.{i}':31 for i in range(1,4)},
}


def syllabus_links(goals, prefix):
    # Group objectives on the same page into one readable link.
    pages = {}
    for goal in goals:
        pages.setdefault(PAGES[goal], []).append(goal)
    links = []
    for page, codes in pages.items():
        label = ('' if links else 'Syllabus ') + ' / '.join(codes)
        links.append(f'<a href="{prefix}{SYLLABUS}#page={page}" target="_blank" rel="noopener" '
                     f'title="Open the syllabus · Version 6 · p. {page} (PDF)">{label}</a>')
    return ' / '.join(links)


def label_steps(chapter, units):
    """Derive the lesson from the existing start links, never from a syllabus code."""
    starts = {}
    for lesson in chapter['lessons']:
        deck = urlsplit(next(x['href'] for x in lesson['links'] if x['label']=='View Presentation'))
        if deck.fragment.startswith('step-'):
            starts.setdefault(deck.path, {})[int(deck.fragment[5:])] = lesson
    for deck, boundaries in starts.items():
        path = (ROOT / chapter['overview']).parent / deck
        overview = Path(chapter['overview']).name
        labels = {}
        def annotate(match):
            number = int(match[2])
            lesson = boundaries[max(start for start in boundaries if start <= number)]
            code = lesson['id']
            if units:
                refs, subject = units[number-1]['unit'].split(' · ', 1)
                # The final programming task draws on all three sections.
                goals = refs.split(' / ')
                if '–' in refs:
                    first, last = refs.split('–')
                    part = chapter['number']
                    goals = [f'{part}.{n}' for n in range(int(first.split('.')[1]), int(last.split('.')[1])+1)]
            else:
                # Topic 6 has one illustrated deck per lesson. Keep its own captions.
                goals = lesson['syllabus']
                subject = dom.fromstring(match[0]).text_content().split(' · ')[-2]
            labels.setdefault(code, set()).update(goals)
            anchor = f'{overview}#lesson-{code.replace(".", "-")}'
            return (match[1] + '<span class="step-ref">'
                    f'<a href="{anchor}" target="_blank" rel="noopener">Lesson {code}</a> · '
                    f'{syllabus_links(goals, "../")} · {escape(subject)} · {number:02}</span></p>')

        source = path.read_text()
        pattern = r'(<article class="lesson-step" id="step-(\d+)"><p class="eyebrow">).*?</p>'
        updated, count = re.subn(pattern, annotate, source)
        if count != source.count('class="lesson-step"') or units and count != len(units):
            raise ValueError(f'{deck}: check the classroom step order')
        for lesson in boundaries.values():
            if not set(lesson['syllabus']) <= labels.get(lesson['id'], set()):
                raise ValueError(f'{lesson["id"]}: missing syllabus objective on slides')
        if updated != source:
            path.write_text(updated)


def link(item, secondary=False, preview=False):
    href = escape(item['href'], quote=True)
    attrs = f' data-presentation="{href}"' if preview else ''
    classes = 'btn secondary' if secondary else 'btn'
    title = f' title="{escape(item["note"], quote=True)}"' if item.get('note') else ''
    return f'<a class="{classes}" data-icon="{item.get("icon", "resources")}" href="{href}"{attrs}{title}>{escape(item["label"])}</a>'


def answer_note(code, prefix):
    """Keep corrections visible beside standalone PDF links, even without JavaScript."""
    if code == '1.1':
        guide = (f'<a href="{prefix}question-index.html?source=pmt&amp;find=1.1-22-c&amp;guide=1" '
                 'title="Missing answer · Open the classroom guide">Q22(c) teacher guide</a>')
        parts, paper, original = '37', 's22_ms_13', 's22/13 Q2'
    elif code == '7':
        guide = ''
        parts, paper, original = '122', 'w24_ms_21', 'w24/21 Q6'
    else:
        return ''
    return (f'<small class="answer-note"><b>Correction{"s" if guide else ""}</b>{guide}'
            f'<a href="{prefix}resources/past-papers/0478_{paper}.pdf#page=5" '
            f'title="Use the original mark scheme · {original}, pp. 5–6">'
            f'Q{parts}(a–c) → {original}</a></small>')


def practice_links(lesson, prefix):
    if not lesson.get('practice'):
        return ''
    targets = syllabus_links(lesson['syllabus'], prefix)
    selected = (f'<a class="lesson-set" href="{prefix}question-index.html?lesson={lesson["id"]}" '
                f'aria-label="Lesson {lesson["id"]} practice · {len(lesson["questions"])} questions">'
                f'Practice · {len(lesson["questions"])} ↗</a>')
    rows = [f'<div class="exam-set">{selected} <strong>{targets}</strong> ']
    for topic in lesson['practice']:
        code = topic['code']
        base = f'{prefix}resources/chapters/{int(code.split(".")[0]):02d}/pmt-{code}'
        rows.append(f'<span><a href="{base}-questions.pdf" title="{escape(topic["name"], quote=True)}">'
                    f'PMT {code} questions</a> · <a href="{base}-answers.pdf">Answers</a>'
                    + answer_note(code, prefix) + '</span>')
    return ''.join(rows) + '</div>'


def card(item, lesson=False):
    title = escape(item['title'])
    attrs = f' data-lesson="{item["id"]}" id="lesson-{item["id"].replace(".", "-")}"' if lesson else ''
    links = item['links']
    primary = next((x for x in links if x['label'] == 'View Presentation'), None)
    buttons = []
    if primary:
        buttons.append(link(dict(primary, label='Slides', note='View presentation on this page'), preview=True))
        url = primary['href']
        start = url if 'present=1' in url else url + '?present=1'
        buttons.append(link({'label':'Present', 'icon':'fullscreen','href':start}, secondary=True))
    if lesson:
        for book in item.get('textbooks', []):
            label = book['label'].replace(' Textbook · PDF', ' PDF')
            buttons.append(link(dict(book, label=label, note=book.get('note') or book['label']), secondary=True))
    other = [x for x in links if x is not primary and not x.get('supplementary')]
    buttons.extend(link(x, secondary=bool(primary or lesson)) for x in other)
    supplementary = [x for x in links if x.get('supplementary')]
    more = ''
    if supplementary:
        more = '<details class="annotated-copy"><summary>Annotated classroom copy</summary>' + ''.join(link(x, True) for x in supplementary) + '</details>'
    if primary:
        more += f'<p class="presentation-fallback"><a href="{escape(primary["href"], quote=True)}">Open slides separately ↗</a></p>'
    page_note = ''
    if lesson and item.get('reading_note'):
        page_note = f'<p class="reading-note">{escape(item["reading_note"])}</p>'
    if lesson:
        number = escape(item['id'])
        title = f'<span class="lesson-id">Lesson {number}</span> ' + title.removeprefix(number+' ')
    return f'''<section class="topic-card"{attrs}>
  <div class="card-header"><h3>{title}</h3></div>
  <div class="card-content"><div class="description"><p>{escape(item['description'])}</p>{practice_links(item, '../')}</div>
    <div class="resources"><div class="btn-container">{''.join(buttons)}</div>{page_note}{more}</div>
  </div>
</section>'''


def group(label, id_, cards):
    return f'<section class="overview-group" aria-labelledby="{id_}"><h2 class="group-title" id="{id_}">{label}</h2><div class="topics-grid">\n' + '\n'.join(cards) + '\n</div></section>'


def material_cards(ch):
    n = ch['number']
    prefix = f'../resources/chapters/{n:02d}/'
    if ch['materials']:
        return [card(x) for x in ch['materials']]
    return [card(x) for x in [
        {'title':'Textbooks', 'description':'Both complete chapter extracts, ready to read or download.', 'links':[
            {'label':'Cambridge Textbook · PDF','href':prefix+'cup-textbook.pdf','icon':'textbook'},
            {'label':'Hodder Textbook · PDF','href':prefix+'hodder-textbook.pdf','icon':'textbook'}]},
        {'title':'Hodder Workbook', 'description':'Chapter exercises and their answers.', 'links':[
            {'label':'Workbook Questions · PDF','href':prefix+'hodder-workbook.pdf','icon':'workbook'},
            {'label':'Workbook Answers · PDF','href':prefix+'hodder-workbook-answers.pdf','icon':'answers'}]},
        {'title':'Syllabus & Resources', 'description':'Learning objectives, revision notes and exam practice.', 'links':[
            {'label':'Chapter Syllabus · PDF','href':prefix+'syllabus.pdf','icon':'syllabus'},
            {'label':'All Chapter Resources','href':f'../resource-library.html#chapter-{n}','icon':'resources'}]}
    ]]


def chapter_actions(ch, in_library=False):
    n = ch['number']
    root = str(Path(ch['overview']).parent) + '/' if in_library else ''
    prefix = '' if in_library else '../'
    quiz = ch['routes']['practise']
    if not in_library:
        quiz = quiz.split('/', 1)[1]
    actions = [
        ('Glossary · ' + str(ch['term_count']) + ' terms', root+'keywords.html'),
        ('Flashcards', prefix+f'study.html?topic={n}'),
        ('5-question check', prefix+f'study.html?topic={n}&mode=check'),
        ('Chapter quiz', quiz),
        ('My mistakes', prefix+f'study.html?topic={n}&mode=mistakes'),
        (next(t for k,_,t,_ in build_directory.LABS if k == build_directory.MAIN_LABS[n-1])+' lab', prefix + 'labs.html#' + build_directory.MAIN_LABS[n-1]),
        ('Exam questions', prefix+'question-index.html?topic='+str(n)),
    ]
    if n == 1:
        actions.insert(-1,('File size lab',prefix+'labs.html#media'))
    if 'activity' in ch:
        actions.append((ch['activity']['label'],root+ch['activity']['href']))
        actions.append(('Open challenges',root+'practice.html#challenge'))
    if 3 <= n <= 6:
        actions.append(('Worksheet guides',prefix+f'worksheet-guides.html#ws-{n}-1'))
    if in_library:
        actions.extend((d['label'],d['href'].removeprefix('../')) for d in ch['teaching'])
    return ' '.join(f'<a href="{escape(href)}">{escape(label)}</a>' for label,href in actions)


def teaching(ch):
    n = ch['number']
    slides = ''
    if n <= 5 and ch.get('deck_sections'):
        slides = '<p>Lesson start slides · 各节起始页　' + '　'.join(
            f'{name} → {page}' for name,page in ch['deck_sections'].items()) + '</p>'
    body = ''.join(link(d, True) for d in ch['teaching'])
    return f'''<section class="teaching-tools" id="teaching">
<h2>Teaching materials · 备课</h2><p>Editable slides with teaching notes. The lesson cards above open the web presentations.</p>
<div>{body}<a class="btn secondary" href="../resource-library.html#chapter-{n}">Chapter library</a></div>{slides}</section>'''


def home(chapters):
    icon = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M10 5Q6 2 2 4v12q4-2 8 1 4-3 8-1V4q-4-2-8 1v12"/></svg>'
    papers = []
    for number, title, group in [(1,'Computer Systems',chapters[:6]), (2,'Algorithms, Programming and Logic',chapters[6:])]:
        rows = []
        for ch in group:
            n, name = ch['number'], escape(ch['title'])
            lesson_count = len(ch['lessons'])
            hrefs = ' '.join(f'data-{mode}="{escape(target)}"' for mode,target in ch['routes'].items())
            glossary = str(Path(ch['overview']).parent) + '/keywords.html'
            lab = build_directory.MAIN_LABS[n-1]
            learn = f'{lesson_count} lessons · Slides &amp; readings'
            revise = str(ch['term_count']) + ' terms · Search glossary' if n <= 6 else 'Revision notes · Worked examples'
            practice = ('Classroom quiz · Review answers' if n <= 6 else '12 questions · 2 open challenges')
            rows.append(f'''<div class="topic">
<a class="open" href="{ch['overview']}" {hrefs} data-name="{name}" data-learn-label="{learn}" data-revise-label="{revise}" data-practise-label="{practice}" data-teach-label="Editable PPTX · Teacher notes"><span class="num">{n:02}</span><span>{name}<small>{learn}</small></span></a>
<a class="mini-lab" href="labs.html#{lab}" title="Open interactive lab" aria-label="Topic {n} lab"><svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M7 14h10"/></svg></a>
<a class="terms" title="Open glossary" href="{glossary}" aria-label="Topic {n} glossary">{icon}<span>Glossary</span></a>
<a class="go" href="{ch['overview']}" aria-label="Open Topic {n}">→</a></div>''')
        tiles = '''<div class="aux"><a href="past-papers.html#scenario">15-mark scenarios ↗<small>Final programming tasks</small></a>
<a href="paper2-mixed-practice.html">Mixed practice ↗<small>25 min · 20 marks</small></a></div>''' if number == 2 else ''
        papers.append(f'''<section class="paper{' second' if number == 2 else ''}" id="paper-{number}"><div class="paper-heading">
<div><p class="label">Paper {number}</p><h2>{title}</h2></div><a href="past-papers.html#paper-{number}">Papers ↗</a></div>
{''.join(rows)}{tiles}</section>''')
    path = ROOT/'index.html'
    before, tail = path.read_text().split('<!-- course:start -->')
    _, after = tail.split('<!-- course:end -->')
    path.write_text(before + '<!-- course:start -->\n<div class="papers">' + '\n'.join(papers) + '</div>\n<!-- course:end -->' + after)



def render(ch):
    n = ch['number']
    title = f'Topic {n}: {ch["title"]}'
    note = teaching(ch)
    sample = ch['lessons'][1]
    objective = sample['syllabus'][0]
    meaning = (f'Topic {n}, objective {objective.split(".")[1]}' if n in (7, 9, 10)
               else f'section {objective}')
    name = escape(sample['title'].removeprefix(sample['id'] + ' '))
    numbering = (f'<p class="resource-intro">Search <b>Lesson {sample["id"]}</b> for {name} or '
                 f'<b>Syllabus {objective}</b> for {meaning}. <span lang="zh">课次与考纲编号分别检索。</span> '
                 'Practice opens the lesson set. PMT opens the collection.</p>')
    preview = '''<section class="presentation-preview" id="presentation-preview" aria-labelledby="preview-title" hidden>
  <div class="preview-heading"><div><p class="preview-label">PPT &amp; Slides · In-page presentation</p><h2 id="preview-title" tabindex="-1">Presentation</h2></div>
    <button type="button" class="preview-close" data-preview-close aria-label="Close presentation preview">Close ×</button></div>
  <div class="preview-actions"><button type="button" data-preview-fullscreen data-icon="fullscreen">Full screen</button><a href="#lessons" data-preview-open>Open in full page ↗</a></div>
  <p class="preview-status" role="status"></p>
  <iframe title="Lesson presentation" allow="fullscreen" allowfullscreen></iframe>
</section>'''
    return use_notices(f'''<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script src="../assets/classroom-access.js"></script>
<title>{escape(title)} | IGCS0478</title>
<link rel="stylesheet" href="../assets/topic-overview.css">
<link rel="stylesheet" href="../assets/teaching-hubs.css">
<link rel="stylesheet" href="../assets/resource-icons.css">
<link rel="stylesheet" href="../assets/analytics.css">
<script src="../assets/teaching-hubs.js" defer></script>
<script src="../assets/analytics-config.js" defer></script>
<script src="../assets/analytics.js" defer></script>
{build_directory.menu('../')}</head><body data-topic="{n}">
<a class="skip" href="#main">Skip to content</a>
<header class="topic-head"><div class="container">
<a href="../index.html#topics" class="back-link">All topics</a><span> /　Paper {1 if n <= 6 else 2}　 /　Topic {n:02}</span>
<h1>{escape(ch['title'])}</h1></div></header>
<main id="main" class="container">
<nav class="chapter-actions" id="activities" aria-label="Chapter shortcuts">{chapter_actions(ch)}</nav>
<nav class="chapter-jump" aria-label="Chapter contents"><a href="#lessons">Lessons · {len(ch['lessons'])}</a><a href="#materials">Materials</a><a href="#revision">Revision</a><a href="#teaching">Teaching materials</a></nav>
{preview}
{group('Lessons','lessons',[card(x, True) for x in ch['lessons']])}
{numbering}
{group('Chapter materials','materials',material_cards(ch))}
{group('Revision &amp; Practice','revision',[card(x) for x in ch['extras']]) if ch['extras'] else ''}
{note}
</main><footer><nav aria-label="Resource navigation"><a data-icon="resources" href="../resource-library.html#chapter-{n}">All Chapter Resources</a><a data-icon="resources" href="../resource-library.html">Resource Library</a><a data-icon="exam" href="../past-papers.html">Past Papers</a></nav><p>IGCS0478 · Cambridge IGCSE Computer Science · 2026–2028</p></footer>
</body></html>
''')


def reading_index(ch, prefix):
    rows = []
    has_practice = any(lesson.get('practice') for lesson in ch['lessons'])
    for lesson in ch['lessons']:
        cells = []
        for book in lesson['textbooks']:
            pages = ', '.join(str(a) if a == b else f'{a}–{b}' for a, b in book['printed_ranges'])
            name = 'Cambridge' if book['publisher'] == 'cup' else 'Hodder'
            href = prefix + book['href'].removeprefix('../')
            cells.append(f'<td><a data-icon="textbook" href="{escape(href)}">{name} · PDF</a><br><small>pp. {pages}</small></td>')
        if has_practice:
            cells.append('<td>' + practice_links(lesson, prefix) + '</td>')
        href = prefix + ch['overview'] + '#lesson-' + lesson['id'].replace('.', '-')
        title = lesson['id'] + ' · ' + lesson['title'].removeprefix(lesson['id'] + ' ')
        rows.append(f'<tr><th scope="row"><a href="{escape(href)}">{escape(title)}</a></th>' + ''.join(cells) + '</tr>')
    title = 'Textbooks by lesson · 两套教材小节切片'
    if ch['number'] == 8:
        title = 'Classroom extracts by lesson · 课堂节选'
    if has_practice:
        title = 'Lessons, textbooks and practice · 课时、教材与题组'
    practice_heading = '<th>Practice · Syllabus · PMT</th>' if has_practice else ''
    return dom.fromstring(f'<details class="panel resource-section" data-coverage-index="true"><summary>{title}</summary><p>Printed book pages are shown below. Shared boundary pages are retained in full. Selected ranges may be joined.</p><div class="table-wrap" style="overflow-x:auto"><table><thead><tr><th>Lesson / PPT</th><th>Cambridge University Press</th><th>Hodder</th>{practice_heading}</tr></thead><tbody>' + ''.join(rows) + '</tbody></table></div></details>')


def coverage_text(index):
    """Count displayed groups independently of whether their PMT series is known."""
    rows = index['items']
    links = {r['same'] for r in rows if 'same' in r}
    pmt = [r for r in rows if r['src'][0].isdigit()]
    singles = sum('same' not in r and r['id'] not in links for r in pmt)
    unknown = sum(not r.get('origin') for r in pmt)
    merged = sum('same' in r for r in rows)
    return (f'<p class="muted" data-bank-summary="true"><a href="question-index.html">逐题检索</a> · '
            f'{len(rows):,} 条记录，<a href="question-index.html?source=overlap">归并 {merged:,} 个副本</a>，'
            f'显示 {len(rows)-merged:,} 组。<a href="question-index.html?source=unmatched">{singles:,} 组 PMT 暂无匹配</a>，'
            f'<a href="question-index.html?session=unknown">{unknown:,} 条出处待核</a>。</p>')


def update_indexes(chapters):
    catalog = json.loads((ROOT/'resources/catalog.json').read_text())
    targets = [(ROOT/'resource-library.html', chapters, '')]
    targets += [(ROOT/Path(ch['overview']).parent/'resources.html', [ch], '../') for ch in chapters if ch['number'] >= 7]
    for path, included, prefix in targets:
        document = dom.fromstring(path.read_text())
        build_supplements.update(document, included, prefix, catalog)
        if not prefix:
            for old in document.xpath('//*[@data-bank-summary]'):
                old.getparent().remove(old)
            index = json.loads((ROOT/'resources/question-index.json').read_text())
            document.xpath('//main/section[1]')[0].append(dom.fromstring(coverage_text(index)))
        for old in document.xpath('//*[@data-coverage-index]'):
            old.getparent().remove(old)
        for ch in included:
            parent = document.get_element_by_id(f'chapter-{ch["number"]}' if not prefix else 'main')
            if not prefix:
                note, = parent.xpath('.//p[@data-bank-note or contains(., "尚未逐题去重")]')
                note.clear()
                note.set('class', 'muted')
                note.set('data-bank-note', 'true')
                note.append(dom.fromstring(f'<a href="question-index.html?source=pmt&amp;topic={ch["number"]}">'
                                           '按小问查 PMT</a>'))
                note[0].tail = ' · 已确认的同题合并显示，保留各来源页码。仍可能有未识别的重复题。'
                for old in parent.xpath('./*[@data-chapter-actions]'):
                    parent.remove(old)
                parent.insert(1, dom.fromstring('<div class="controls" data-chapter-actions="true">' + chapter_actions(ch, True) + '</div>'))
                parent.insert(2, reading_index(ch, prefix))
            else:
                parent.insert(0, reading_index(ch, prefix))
        # The full catalogue and resource lists also link to these files outside the lesson index.
        for old in document.find_class('answer-note'):
            old.drop_tree()
        for code in ('1.1', '7'):
            file = f'{prefix}resources/chapters/{int(code.split(".")[0]):02d}/pmt-{code}-answers.pdf'
            for anchor in document.xpath('//a[@href=$file]', file=file):
                anchor.addnext(dom.fromstring(answer_note(code, prefix)))
        source = '<!DOCTYPE html>\n' + dom.tostring(document, encoding='unicode', method='html') + '\n'
        path.write_text(use_notices(source))


def glossary(ch, terms):
    n = ch['number']
    prefix = f"../resources/chapters/{n:02d}/"
    description = escape(ch['title'])
    extra = '<a href="ppt/ppt_5_keywords.html">Visual dictionary · 16 terms</a>' if n == 5 else ''
    rows = []
    for term in terms:
        edited = ' <small>· Classroom edit</small>' if term.get('edited') else ''
        rows.append(f'<details class="term"><summary>{escape(term["term"])}{edited}</summary><p>{escape(term["definition"])}</p></details>')
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="../assets/classroom-access.js" data-protected></script>
<title>Topic {n} glossary | IGCS0478</title>
<link rel="stylesheet" href="../assets/paper2.css"><link rel="stylesheet" href="../assets/classroom.css">
<link rel="stylesheet" href="../assets/resource-icons.css"><link rel="stylesheet" href="../assets/analytics.css">
<script src="../assets/paper2.js" defer></script><script src="../assets/analytics-config.js" defer></script><script src="../assets/analytics.js" defer></script>
<style>header{{background:linear-gradient(120deg,{'#973e57,#713c65' if n==5 else '#176057,#30667a'})}}.term small{{font-weight:400;color:#606883}}#term-search{{width:min(100%,330px);padding:10px;font:inherit}}.term{{overflow-wrap:anywhere}}.term[hidden]{{display:none}}</style>{build_directory.menu('../')}</head>
<body><a class="skip" href="#main">Skip to content</a><header><div class="wrap"><a class="home" href="topic-{n}-overview.html#revision">← Topic {n}</a>
<p class="eyebrow">IGCS0478 · Glossary</p><h1>{description}</h1><p>{len(terms)} Hodder key terms · 课堂词表</p></div></header>
<main class="wrap" id="main"><section class="panel"><h2>Find a term</h2><p>Search the terms and definitions. Open a term to check its meaning. Classroom changes are marked separately.</p>
<div class="controls"><label for="term-search">Search</label><input type="search" id="term-search" autocomplete="off">
<button id="expand-terms" type="button">Expand results</button><button type="button" id="collapse-terms">Collapse all</button></div>
<p id="term-count" role="status">{len(terms)} of {len(terms)} terms</p>
<div class="controls"><a href="../study.html?topic={n}">Flashcards</a><a href="../study.html?topic={n}&amp;mode=check">5-question check</a>{extra}<a href="{prefix}keywords.tsv" data-icon="download">Study TSV</a><a href="{prefix}hodder-key-terms.pdf" data-icon="textbook">Original PDF</a><a href="{prefix}hodder-keywords-source.tsv">Original transcription</a></div></section>
{chr(10).join(rows)}
</main><footer class="wrap"><a href="topic-{n}-overview.html#revision">Back to revision</a> · <a href="../privacy.html">Privacy &amp; visitor statistics</a></footer></body></html>
"""



def main():
    data = json.loads((ROOT/'resources/teaching-coverage.json').read_text())
    slides = json.loads((ROOT/'resources/classroom-lessons.json').read_text())
    for chapter in data['chapters']:
        label_steps(chapter, slides.get(str(chapter['number'])))
        (ROOT/chapter['overview']).write_text(render(chapter))
        for path in (ROOT/Path(chapter['overview']).parent).glob('*-lesson.html'):
            source = path.read_text()
            updated = use_notices(source)
            if updated != source:
                path.write_text(updated)
    terms = json.loads((ROOT/'resources/keywords.json').read_text())
    for ch in data['chapters']:
        if ch['number'] <= 6:
            path = ROOT / Path(ch['overview']).parent / 'keywords.html'
            path.write_text(glossary(ch, terms[str(ch['number'])]))
    home(data['chapters'])
    build_directory.build(data['chapters'])
    update_indexes(data['chapters'])
    build_directory.sync_menu()
    build_study.rebuild(data['chapters'])
    print(f'Rebuilt {len(data["chapters"])} chapter hubs.')


if __name__ == '__main__':
    main()
