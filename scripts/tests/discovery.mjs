import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {root, data, fits, visit} from './helpers.mjs';
import {assessedTags} from './assessed-tags.mjs';

const coverage = data('teaching-coverage').chapters;
const bank = data('question-index');

async function questions(page, filters) {
  await visit(page, 'question-index.html?' + filters);
  await page.locator('.result').first().waitFor();
  await fits(page);
}

// Derive expected links from the source rows, including PMT numbers that do
// not exist on the corresponding exam paper. Do not use the site's parser.
async function questionPaths(page) {
  const rows = new Map(bank.items.map(r => [r.id, r]));
  const primary = id => rows.get(id).same ? primary(rows.get(id).same) : id;
  const cases = new Map();
  function add(query, id) {
    if (!cases.has(query)) cases.set(query, []);
    if (id) cases.get(query).push(id);
  }
  for (const r of bank.items) {
    const paper = /^[msw]/.test(r.src);
    if (paper) add(r.src + ' Q' + r.q, r.id);
    else if (Object.hasOwn(bank.sources, r.origin)) add(r.origin + ' Q' + r.q);
    const source = (paper ? '' : 'PMT ') + r.src;
    add(source + 'Q' + r.q, r.id);
    if (/^[a-z]\(/.test(r.part)) add(source + ' Q' + r.q + '(' + r.part[0] + ')', r.id);
  }
  const checks = [...cases].filter(([query, ids]) => query.includes(' Q') || ids.length > 1)
    .map(([query, ids]) => ({query, ids, count: new Set(ids.map(primary)).size}));
  await page.keyboard.press('/');
  await page.fill('.site-dialog input', 's2311Q1');
  await page.waitForSelector('.site-dialog nav a');
  const errors = await page.evaluate(checks => {
    const input = document.querySelector('.site-dialog input'), field = document.querySelector('#find');
    const total = document.querySelector('#total'), errors = [];
    for (const {query, ids, count} of checks) {
      input.value = query;
      input.dispatchEvent(new Event('input'));
      const links = [...document.querySelectorAll('.site-dialog nav a')].map(a => new URL(a.href).searchParams.get('find'));
      const summary = ids.length > 1 ? links.shift() : query;
      if (summary !== query || links.join('|') !== ids.join('|')) errors.push([query, links, ids]);
      field.value = summary;
      field.dispatchEvent(new Event('input', {bubbles: true}));
      const expected = count ? ' of ' + count + ' results' : 'No matches';
      if (!total.textContent.includes(expected)) errors.push([query, total.textContent, expected]);
    }
    return errors.slice(0, 5);
  }, checks);
  assert.deepEqual(errors, []);
  await page.fill('.site-dialog input', 's2611Q2(a)');
  await page.locator('.site-dialog nav a').first().click();
  await page.waitForSelector('.result');
  assert.equal(await page.inputValue('#find'), 's2611Q2(a)');
  assert.equal(await page.locator('.result').count(), cases.get('s2611 Q2(a)').length);
  await page.fill('#find', 's26/11 Q02 (a) (ii)');
  assert.equal(await page.locator('.result').count(), 1);
  assert.match(await page.innerText('.refs'), /Q2\(a\)\(ii\)/);
  for (const [query, part] of [['s2611 Q7 AI','Q7(d)'], ['s2622Q3 DIV','Q3(c)']]) {
    await page.fill('#find', query);
    assert.equal(await page.locator('.result').count(), 1);
    assert.ok((await page.innerText('.refs')).includes(part));
  }
  await questions(page, 'session=s&year=2023&paper=11&q=1');
  assert.equal(await page.locator('.result').count(), cases.get('s2311 Q1').length);
  await questions(page, 'find=s2611&q=2(a)');
  assert.equal(await page.locator('.result').count(), cases.get('s2611 Q2(a)').length);
}

async function tagChoices(page) {
  await page.click('#filters [type=reset]');
  const counts = Object.fromEntries(Object.keys(bank.searchTags).map(tag =>
    [tag, bank.items.filter(row => !row.same && row.tags.includes(tag)).length]));
  const errors = await page.evaluate(counts => {
    const field = document.querySelector('#find'), total = document.querySelector('#total');
    return Object.entries(counts).filter(([tag, count]) => {
      field.value = tag;
      field.dispatchEvent(new Event('input', {bubbles: true}));
      return !total.textContent.includes(' of ' + count + ' results');
    });
  }, counts);
  assert.deepEqual(errors, []);
  for (const [query, tag] of [['READFILE', 'File read'], ['WRITEFILE', 'File write'], ['SQL COUNT', 'COUNT']]) {
    await page.fill('#find', query);
    assert.ok((await page.innerText('#total')).includes(' of ' + counts[tag] + ' results'));
  }
  await page.locator('.tags button:visible').filter({hasText: /^COUNT ·/}).first().click();
  assert.equal(await page.inputValue('#find'), 'COUNT');
  assert.ok((await page.innerText('#total')).includes(' of ' + counts.COUNT + ' results'));
  for (const [query, tags] of [['计数', ['Counting', 'COUNT']], ['AND', ['AND gate', 'SQL AND']]]) {
    await page.fill('#find', query);
    for (const tag of tags) {
      await page.locator('#tag-choices button').filter({hasText: tag + ' ·'}).click();
      assert.equal(await page.inputValue('#find'), tag);
      assert.ok((await page.innerText('#total')).includes(' of ' + counts[tag] + ' results'));
      await fits(page);
    }
  }
}

async function courseResources(page) {
  async function results(query) {
    await page.fill('.site-dialog input', query);
    return page.locator('.site-dialog nav a').evaluateAll(links =>
      links.map(a => ({path:a.href.slice(location.origin.length + 1), title:a.innerText})));
  }
  const online = 'topic-3-hardware/homework/input-output-devices.html';
  const print = 'topic-3-hardware/homework/igcse_compsci_2ed_tr_worksheet_3.2.pdf';
  for (const query of ['3.2 工作纸', 'Worksheet 3.2', '工作纸３.２', '3.2worksheet', 'Topic 3.2 worksheet']) {
    const hits = await results(query);
    assert.equal(hits.length, 2, query);
    assert.ok(await page.isHidden('.site-dialog .question-search'));
    assert.match(hits.find(h => h.path === online)?.title, /Lesson 3\.2[\s\S]*Input & output devices[\s\S]*Interactive/i);
    assert.match(hits.find(h => h.path === print)?.title, /Worksheet 3\.2[\s\S]*Lesson 3\.3[\s\S]*PDF/);
  }
  for (const [query, path] of [
    ['输入输出设备工作纸', online], ['课次 3.2 工作纸', online], ['Lesson 3.3 worksheet', print],
    ['Lesson 7.2 practice', 'question-index.html?lesson=7.2'],
    ['题库', 'question-index.html'], ['真题题库', 'question-index.html'],
    ['复习笔记', 'editions.html?category=notes'], ['Topic 9 题库', 'question-index.html?topic=9'],
    ['第九章复习笔记', 'topic-9-databases/review.html'], ['测评', 'paper2-observatory.html']
  ]) assert.equal((await results(query))[0]?.path, path, query);
  for (const [index, chapter] of coverage.entries()) {
    const n = index + 1;
    const slides = await results('Topic ' + n + ' 课件');
    const paths = chapter.lessons.map(lesson => {
      const file = lesson.links.find(item => item.label === 'View Presentation').href;
      return chapter.overview.slice(0, chapter.overview.lastIndexOf('/') + 1) + file;
    });
    assert.deepEqual(slides.map(hit => hit.path), [...paths, chapter.overview + '#teaching']);
    for (const query of ['Topic ' + n + ' assessment', '测评 T' + n, '第' + n + '章综合练习']) {
      const expected = query.includes('练习') ? 'paper2-mixed-practice.html' : 'paper2-observatory.html';
      assert.deepEqual((await results(query)).map(h => h.path), n >= 7 ? [expected] : [], query);
    }
  }
  await fits(page);
}

export async function search(page) {
  await page.setViewportSize({width: 320, height: 690});
  let loads = 0;
  page.on('request', req => { if (req.url().endsWith('/resources/question-index.json')) loads++; });
  await visit(page, 'index.html');
  await page.keyboard.press('/');
  const input = page.locator('.site-dialog input');
  await input.fill('PMT 7 Q122');
  await page.waitForSelector('.site-dialog [href$="find=7-122-b"]');
  assert.equal(loads, 1);
  await courseResources(page);
  await input.fill('Topic 1');
  const links = await page.locator('.site-dialog nav a').evaluateAll(rows => rows.map(a => a.href));
  assert.ok(links.length && !links.some(url => /topic-10|lesson=10/.test(url)));
  await input.fill('ARQ');
  await page.waitForSelector('.site-dialog [href$="find=ARQ"]:not(.question-search)');
  const misses = await page.evaluate(tags => {
    const dialog = document.querySelector('.site-dialog');
    const field = dialog.querySelector('input');
    const issues = [];
    for (const [tag, [zh]] of Object.entries(tags)) {
      for (const word of [tag, zh]) {
        field.value = word;
        field.dispatchEvent(new Event('input'));
        const found = [...dialog.querySelectorAll('nav a')].some(a => new URL(a.href).searchParams.get('find') === tag);
        if (!found || dialog.scrollWidth > dialog.clientWidth + 1) issues.push(word);
      }
    }
    return issues;
  }, bank.searchTags);
  assert.deepEqual(misses, []);
  for (const [query, tags] of [['计数', ['Counting','COUNT']], ['AND', ['AND gate','SQL AND']],
      ['READFILE', ['File read']], ['WRITEFILE', ['File write']], ['SQL COUNT', ['COUNT']]]) {
    await input.fill(query);
    const links = await page.locator('.site-dialog nav a').evaluateAll(rows =>
      rows.filter(a => a.querySelector('span').textContent === 'Questions')
        .map(a => new URL(a.href).searchParams.get('find')));
    assert.deepEqual(links.sort(), tags.sort(), query);
  }
  await input.fill('PMT 7 Q122');
  await page.click('.site-dialog [href$="find=7-122-b"]');
  await page.locator('.result').first().waitFor();
  assert.equal(await page.locator('.result').count(), 1);
  assert.equal(loads, 2);
  await questionPaths(page);

  await questions(page, 'topic=7&source=pmt&q=122');
  assert.equal(await page.locator('.result').count(), 3);
  assert.equal(await page.locator('.refs .answer').first().getAttribute('href'), 'resources/past-papers/0478_w24_ms_21.pdf#page=5');
  await questions(page, 'source=pmt&find=PMT+7');
  assert.match(await page.innerText('#total'), /of 325 results/);
  for (const [query, topic] of [['8.1-37', 'Topic 10'], ['3.2-75-d', 'Topic 4']]) {
    await page.fill('#find', query);
    assert.equal(await page.textContent('.result .label'), topic);
    await fits(page);
  }
  await page.click('#filters [type=reset]');
  assert.match(await page.innerText('#total'), /of 2542 results/);
  await page.fill('#find', '1.1-22-c');
  await page.click('.refs summary');
  assert.match(await page.innerText('.refs details'), /非官方/);
  await page.fill('#find', 's2522 Q10');
  assert.equal(await page.textContent('.badges .warn'), 'Withdrawn');
  await page.fill('#find', 'sql');
  await page.click('#next');
  const second = page.url();
  assert.match(second, /page=2/);
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('#position').textContent.startsWith('1 /'));
  await page.goForward();
  assert.equal(page.url(), second);
  await page.reload();
  await page.locator('.result').first().waitFor();
  assert.match(await page.innerText('#position'), /^2 \//);

  await tagChoices(page);
  await page.click('#filters [type=reset]');
  await assessedTags(page, bank);
  const lessons = coverage.flatMap(ch => ch.lessons);
  assert.equal(lessons.length, 36);
  const ids = new Map(bank.items.map(q => [q.id, q]));
  for (const {id, questions} of lessons) {
    await page.selectOption('#lesson', id);
    const expected = questions.map(key => {
      const q = ids.get(key);
      return [q.skill, bank.sources[q.src][0] + '#page=' + q.page];
    });
    const actual = await page.locator('.result').evaluateAll(rows =>
      rows.map(row => [row.querySelector('h2').textContent, row.querySelector('.question').getAttribute('href')]));
    assert.deepEqual(actual, expected, 'Lesson ' + id);
    await fits(page);
  }
  await page.click('#recent-picks');
  await page.waitForSelector('.result');
  const latest = lessons.flatMap(l => l.questions).map(id => ids.get(id)).filter(q => /^[msw]26/.test(q.src));
  assert.equal(latest.length, 30);
  assert.ok(latest.every(q => /^m26(12|22)$/.test(q.src)));
  assert.match(await page.innerText('#total'), /30 results · 83 marks/);
  const picked = [];
  while (true) {
    picked.push(...await page.locator('.result').evaluateAll(rows => rows.map(row =>
      ['.question','.answer'].map(selector => row.querySelector(selector).getAttribute('href')))));
    if (await page.isDisabled('#next') || !await page.isVisible('#next')) break;
    assert.ok(picked.length < latest.length);
    await page.click('#next');
  }
  assert.deepEqual(picked, latest.map(q => [
    bank.sources[q.src][0] + '#page=' + q.page, bank.sources[q.src][1] + '#page=' + q.answer
  ]));
  await page.click('#unconfirmed');
  await page.waitForSelector('.result');
  assert.equal(await page.locator('.result').count(), 1);
  const candidates = await page.innerText('.refs');
  for (const text of ['出处待核','s1511','s1513','PMT 4.2 · Q1']) assert.ok(candidates.includes(text));
  await page.click('#mock-papers');
  await page.waitForSelector('#latest .filters');
  assert.equal(await page.locator('#latest tr[data-year]:visible').count(), 6);
  assert.equal(await page.locator('#latest tr[data-season="February/March"]:visible').count(), 0);
  await page.click('#latest button[type=button]');
  assert.equal(await page.locator('#latest tr[data-year]:visible').count(), 8);
  await visit(page, 'topic-7-algorithm-design/resources.html#question-map');
  await page.waitForSelector('#qp-skill');
  assert.equal(await page.innerText('#qp-count'), '1–8 of 188');
  for (const [query, number] of [['冒泡排序 纠错', 125], ['二分查找', 132], ['dry run 数组', 128]]) {
    await page.fill('#qp-find', query);
    assert.ok((await page.innerText('#qp-list')).includes('Q' + number + ' ·'), query);
  }
  await page.fill('#qp-find', '第１２２题');
  assert.equal(await page.innerText('#qp-count'), '1–1 of 1');
  await fits(page);
}

async function editionTopics(page) {
  // Compare all pages. A correct first page can still hide out-of-scope files.
  const catalog = data('catalog');
  const files = catalog.resources.concat(catalog.classroom_decks);
  async function paths(topic, query) {
    await page.selectOption('#topic', topic);
    await page.fill('#find', query);
    return page.evaluate(maxFiles => {
      const next = document.querySelector('#next');
      const paths = [];
      do {
        paths.push(...[...document.querySelectorAll('.open-file a:first-child')].map(a => a.href));
        if (next.disabled) return paths;
        next.click();
      } while (paths.length && paths.length < maxFiles);
      throw new Error('Catalogue pagination did not finish');
    }, files.length);
  }
  for (const n of Object.keys(catalog.topics)) {
    const selected = await paths(n, '');
    assert.equal(selected.length, files.filter(file => String(file.topic) === n).length);
    assert.deepEqual(await paths('', 'Topic ' + n), selected);
  }
  for (const [query, n, term] of [['PMT Topic 2', '2', 'PMT'], ['第九章课件', '9', '课件'],
    ['T10 复习笔记', '10', '复习笔记'], ['Chapter 3 工作纸', '3', 'worksheet']]) {
    const selected = await paths(n, term);
    assert.ok(selected.length, query);
    assert.deepEqual(await paths('', query), selected);
  }
  assert.deepEqual(await paths('10', 'Topic 1'), []);
  for (const view of ['archive', 'study', 'all']) {
    await page.click('.views [value=' + view + ']');
    assert.deepEqual(await paths('', 'Topic 1'), await paths('1', ''));
  }
  await page.selectOption('#topic', '');
}

export async function papers(page) {
  await visit(page, 'past-papers.html#latest');
  await page.selectOption('#latest [name="season"]', 'February/March');
  assert.equal(await page.locator('#latest tr[data-code]:visible').count(), 2);
  await page.selectOption('#latest [name="code"]', '13');
  assert.ok(!await page.isVisible('#latest table'));
  await page.click('#latest button[data-icon=reset]');
  assert.equal(await page.locator('#latest tr[data-code]:visible').count(), 8);
  let total = 0;
  for (const [id, [qp, ms]] of Object.entries(bank.sources)) {
    if (!/^[ms]26/.test(id)) continue;
    const report = bank.reports[id.slice(0, 3)];
    const section = report.components[id.slice(3)];
    const expected = bank.items.filter(q => q.src === id);
    await questions(page, 'source=papers&find=' + id);
    let index = 0;
    while (index < expected.length) {
      const links = await page.locator('.refs').evaluateAll(rows =>
        rows.map(row => ['.question', '.answer', '.report'].map(s => row.querySelector(s)?.getAttribute('href'))));
      assert.ok(links.length);
      for (const actual of links) {
        const q = expected[index++];
        const erPage = section.questions[q.q];
        assert.ok(q.page && q.answer && erPage, q.id);
        assert.deepEqual(actual, [qp + '#page=' + q.page, ms + '#page=' + q.answer, report.path + '#page=' + erPage], q.id);
        total++;
      }
      if (index < expected.length) await page.click('#next');
    }
  }
  assert.equal(total, 220);

  await page.setViewportSize({width: 390, height: 844});
  await visit(page, 'editions.html?view=all');
  await page.locator('.record').first().waitFor();
  const paths = new Set();
  while (true) {
    const rows = await page.locator('.open-file a:first-child').evaluateAll(links => links.map(a => a.href));
    assert.ok(rows.length);
    for (const path of rows) {
      assert.ok(!paths.has(path), path);
      paths.add(path);
    }
    await fits(page);
    if (await page.isDisabled('#next')) break;
    await page.click('#next');
  }
  assert.equal(paths.size, 412);
  await editionTopics(page);
  await page.selectOption('#category', 'report');
  assert.equal(await page.locator('.record').count(), 2);
  await page.fill('#find', 's26');
  assert.equal(await page.locator('.record').count(), 1);

  // A release can redirect old filenames. Check the final served resource.
  const legacy = JSON.parse(readFileSync(root + 'scripts/legacy-paths.json', 'utf8'));
  for (const [old, target] of Object.entries(legacy)) {
    const head = async name => {
      const response = await page.request.head(encodeURI(name));
      assert.equal(response.status(), 200, name);
      return [response.headers()['content-type'], response.headers()['content-length']];
    };
    assert.deepEqual(await head(old), await head(target), old);
  }
}

export async function navigation(page) {
  await visit(page, 'index.html');
  assert.equal(await page.locator('#thanks img').count(), 9);
  assert.equal(await page.locator('#thanks h3').count(), 20);
  assert.equal(await page.locator('#paper-1 .topic').count(), 6);
  assert.equal(await page.locator('#paper-2 .topic').count(), 4);
  for (const mode of ['teach', 'practise', 'revise', 'learn']) {
    await page.click('[data-mode="' + mode + '"]');
    const links = await page.locator('a.open').evaluateAll(els => els.map(l => l.href));
    assert.deepEqual(links, coverage.map(c => new URL(c.routes[mode], page.url()).href));
  }
  const key = k => page.keyboard.press(k);
  const focused = async selector => assert.ok(await page.evaluate(s => document.activeElement.matches(s), selector), selector);
  for (const width of [390, 320]) {
    await page.setViewportSize({width, height: 844});
    // Wait for the matchMedia handler to move the links into keyboard order.
    await page.waitForSelector('.site-menu + #site-links', {state:'attached'});
    await page.focus('.site-menu');
    await key('Enter');
    await focused('#site-links a:first-child');
    await key('Shift+Tab');
    await focused('.site-menu');
    await key('Tab');
    await focused('#site-links a:first-child');
    await key('Escape');
    await focused('.site-menu');
    await key('Space');
    await focused('#site-links a:first-child');
    await key('/');
    await focused('.site-dialog input');
    await page.fill('.site-dialog input', '逻辑门');
    await key('Escape');
    await focused('.site-search');
    assert.equal(await page.locator('#site-links a:visible').count(), 0);
    await fits(page);
  }
  await key('/');
  await page.fill('.site-dialog input', '题库');
  await key('Enter');
  await page.locator('.result').first().waitFor();
  assert.equal(await page.inputValue('#find'), '');
  assert.equal(await page.inputValue('#topic'), '');
  await visit(page, 'topic-3-hardware/homework/input-output-devices.html');
  await page.locator('textarea').first().fill('QR code reader');
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('a[href*="topic-3-overview"]')]);
  assert.equal(new URL(popup.url()).hash, '#lesson-3-2');
  assert.ok(await popup.evaluate(() => window.opener === null));
  await popup.close();
  assert.equal(await page.locator('textarea').first().inputValue(), 'QR code reader');
  await fits(page);

  await visit(page, 'index.html?mode=teach');
  await page.click('.byte-top button');
  await page.locator('.bits button').last().click();
  assert.equal(await page.textContent('#dec'), '64');
  const searchFor = async (query, path) => {
    await page.click('.site-search');
    await page.fill('.site-dialog input', query);
    await page.locator('.site-dialog nav a[href*="' + path + '"]').first().click();
  };
  await searchFor('binary lab', 'labs.html');
  assert.equal(await page.inputValue('#hw-unsigned'), '64');
  await searchFor('首页', 'index.html');
  await page.waitForSelector('[data-mode=teach][aria-pressed=true]');
  assert.equal(await page.textContent('#dec'), '64');
  await searchFor('首页', 'index.html');
  await page.waitForSelector('[data-mode=teach][aria-pressed=true]');
  assert.equal(await page.textContent('#dec'), '64');
  await page.locator('.topic .open').first().click();
  assert.equal(new URL(page.url()).hash, '#teaching');
  await page.click('.back-link');
  await page.waitForSelector('[data-mode=teach][aria-pressed=true]');
  assert.equal(await page.textContent('#dec'), '64');
  await page.click('.byte-top a');
  assert.equal(await page.inputValue('#hw-unsigned'), '64');
  await fits(page);
  await visit(page, 'labs.html#binary');
  assert.equal(await page.inputValue('#hw-unsigned'), '182');

  for (const width of [390, 1366]) {
    await page.setViewportSize({width, height: 844});
    await visit(page, 'labs.html#pseudocode');
    const lab = async id => {
      await page.waitForSelector('#' + id);
      await focused('#active-lab');
      const rect = await page.locator('#active-lab').boundingBox();
      assert.ok(rect.y >= 0 && rect.y + rect.height <= 844, id + ' heading');
    };
    await page.focus('#prev-lab');
    await key('Enter');
    await lab('algorithm');
    await key('Tab');
    await focused('#lab-home');
    await page.click('#next-lab');
    await lab('pseudocode');
    await page.goBack();
    await lab('algorithm');
    await page.goForward();
    await lab('pseudocode');
  }
}
