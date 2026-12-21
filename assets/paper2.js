'use strict';

const termSearch = document.getElementById('term-search');
if (termSearch) document.addEventListener('DOMContentLoaded', () => {
  const {normal, compact, matches, loadCards} = window.CourseLookup;
  const topic = location.pathname.match(/\/topic-(\d+)/)[1];
  const extended = location.pathname.endsWith('keywords-extended.html');
  const count = document.getElementById('term-count');
  const initialCount = count.textContent;
  const originals = [...document.querySelectorAll('details.term')];
  const list = document.createElement('div');
  originals[0].before(list);
  list.append(...originals);
  const aliases = new Map([
    ['findingaminimumormaximum','findingminimummaximum'], ['findinganaverage','findingaverage'],
    ['realnumber','real'], ['parameters','parameter'], ['structuredquerylanguagesql','sql'],
    ['xoreor','xor'], ['eor','xor'], ['跟踪表','tracetable'], ['追踪表','tracetable'],
    ['试运行','dryrun'], ['手动模拟执行','dryrun']
  ]);
  function key(value) {
    const name = compact(value);
    return aliases.get(name) || name;
  }

  // Keep the chapter wording and revision notes intact. Supplementary text comes
  // from protected resources on the same site, never from the public directory.
  const rows = new Map();
  function add(title, text, source, original, translation) {
    const id = key(title);
    if (!rows.has(id)) {
      const node = original || document.createElement('details');
      if (!original) {
        node.className = 'term panel';
        const heading = document.createElement('summary');
        heading.textContent = title;
        const body = document.createElement('p');
        body.textContent = text;
        node.append(heading,body);
      }
      const mark = document.createElement('span');
      mark.className = 'term-source';
      mark.textContent = source;
      rows.set(id, {node, mark, names:[], words:normal(text)});
    }
    const row = rows.get(id);
    row.names.push(normal(title));
    if (translation) {
      row.names.push(normal(translation));
      const zh = document.createElement('span');
      zh.className = 'term-zh';
      zh.lang = 'zh';
      zh.textContent = translation;
      row.mark.prepend(zh);
      const card = document.createElement('a');
      card.href = '../study.html?' + new URLSearchParams({topic, term:title});
      card.textContent = 'Flashcard ↗';
      row.card = card;
    }
    if (normal(text) !== row.words) {
      const note = document.createElement('p');
      note.className = 'term-note';
      note.textContent = source + ' · ' + text;
      row.notes ||= [];
      row.notes.push({note, words:normal(text)});
    }
  }
  const read = (terms, source, local) => {
    for (const el of terms) {
      const title = el.querySelector('summary').firstChild.textContent.trim();
      const text = [...el.querySelectorAll('p')].map(p => p.textContent.trim()).join(' ');
      add(title, text, source, local ? el : null);
    }
  };
  read(originals, extended ? 'Extended' : 'Chapter', true);

  let ready = false;
  function render() {
    const query = normal(termSearch.value);
    const id = key(query);
    const hits = [];
    for (const [name,row] of rows) {
      const {node,mark,card,names,words,notes} = row;
      mark.remove();
      card?.remove();
      let rank = id === name || names.includes(query) ? 0 :
        names.some(title => matches(title,query)) ? 1 : matches(words,query) ? 2 : 3;
      for (const {note, words:extra} of notes || []) {
        note.remove();
        // If a definition is the sole reason for a hit, show the matching text.
        if (rank === 3 && matches(extra,query)) {
          node.append(note);
          rank = 2;
        }
      }
      if (query && rank !== 3) {
        node.querySelector('summary').append(mark);
        if (card) node.append(card);
        hits.push({node,rank});
      }
    }
    if (!query) {
      list.replaceChildren(...originals);
      count.textContent = initialCount;
    } else {
      hits.sort((a,b) => a.rank-b.rank);
      list.replaceChildren(...hits.map(hit => hit.node));
      count.textContent = hits.length ? hits.length + (hits.length === 1 ? ' match' : ' matches') :
        ready ? '0 matches · Try another term' : 'Searching…';
    }
  }
  termSearch.placeholder = 'English or Chinese · 中英文检索';
  termSearch.value = new URLSearchParams(location.search).get('term') || '';
  const initial = termSearch.value;
  termSearch.addEventListener('input', render);
  termSearch.addEventListener('change', () => {
    const url = new URL(location.href);
    if (termSearch.value.trim()) url.searchParams.set('term',termSearch.value.trim());
    else url.searchParams.delete('term');
    history.replaceState(history.state,'',url);
  });
  termSearch.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && list.firstElementChild) {
      list.firstElementChild.open = true;
      list.querySelector('summary').focus();
    }
  });
  document.getElementById('expand-terms').onclick = () => {
    for (const node of list.children) node.open = true;
  };
  document.getElementById('collapse-terms').onclick = () => {
    for (const {node} of rows.values()) node.open = false;
  };
  render();
  async function companion() {
    if (Number(topic) < 7) return;
    const page = await fetch(extended ? 'keywords.html' : 'keywords-extended.html',{cache:'no-store'});
    if (!page.ok) return;
    const doc = new DOMParser().parseFromString(await page.text(),'text/html');
    read(doc.querySelectorAll('details.term'), extended ? 'Chapter' : 'Extended', false);
  }
  Promise.all([companion().catch(() => {}),loadCards()]).then(([,cards]) => {
    for (const [term,[zh,definition]] of Object.entries(cards?.[topic] || {})) {
      add(term,definition,'Card',null,zh);
    }
    ready = true;
    if (termSearch.value) render();
    if (initial && termSearch.value === initial && !location.hash) {
      const first = list.firstElementChild;
      if (first) first.open = true;
      if (first && first.getBoundingClientRect().bottom > innerHeight) {
        termSearch.scrollIntoView({behavior:'instant',block:'start'});
      }
    }
  });
});

const logic = document.getElementById('logic-inputs');
if (logic) {
  const inputs = ['a', 'b', 'c'].map(id => document.getElementById(`input-${id}`));
  const rows = [];
  for (let a = 0; a <= 1; a++) {
    for (let b = 0; b <= 1; b++) {
      for (let c = 0; c <= 1; c++) rows.push([a, b, c, Number(Boolean(a || b)), 1 - c, Number(Boolean((a || b) && !c))]);
    }
  }
  const table = document.createElement('table');
  const caption = table.createCaption();
  caption.textContent = 'X = (A OR B) AND NOT C · all eight input combinations';
  const head = table.createTHead().insertRow();
  ['A', 'B', 'C', 'A OR B', 'NOT C', 'X'].forEach(label => {
    const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.append(th);
  });
  const body = table.createTBody();
  rows.forEach(values => {
    const row = body.insertRow();
    values.forEach(value => { row.insertCell().textContent = value; });
  });
  const wrapper = document.getElementById('logic-table');
  wrapper.className = 'table-wrap'; wrapper.append(table);
  const update = () => {
    const [a, b, c] = inputs.map(input => Number(input.checked));
    const active = a * 4 + b * 2 + c;
    [...body.rows].forEach((row, index) => {
      row.classList.toggle('active-row', index === active);
      if (index === active) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    });
    document.getElementById('logic-result').textContent = `A OR B = ${rows[active][3]}; NOT C = ${rows[active][4]}; X = ${rows[active][5]} · Alarm ${rows[active][5] ? 'on' : 'off'}`;
  };
  logic.addEventListener('change', update);
  update();
}

const traceNext = document.getElementById('trace-next');
if (traceNext) {
  const messages = [
    'Initial state: Total = 0. No values have been added.',
    'Index = 1: add 4. Total = 0 + 4 = 4.',
    'Index = 2: add 7. Total = 4 + 7 = 11.',
    'Index = 3: add 2. Total = 11 + 2 = 13.',
    'The loop is complete. OUTPUT displays 13.'
  ];
  let step = 0;
  const status = document.getElementById('trace-status');
  traceNext.addEventListener('click', () => {
    step = Math.min(step + 1, messages.length - 1);
    status.textContent = messages[step];
    traceNext.disabled = step === messages.length - 1;
  });
  document.getElementById('trace-reset').addEventListener('click', () => {
    step = 0;
    status.textContent = messages[0];
    traceNext.disabled = false;
  });
}
