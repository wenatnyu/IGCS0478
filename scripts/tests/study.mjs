import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {data, fits, visit} from './helpers.mjs';

const chapters = data('study-index');
const quiz = (page, n, retry = false) => visit(page, chapters[n].quiz.split('#')[0] + (retry ? '?retry=1' : ''));
const marks = (page, n) => page.evaluate(id => StudyProgress.read(id).marks, n);
const one = {score: 1, max: 1};
const draft = 'IF x < 4 THEN\n  OUTPUT "<b>draft</b>"';

async function clear(page, n) {
  await visit(page, 'study.html?topic=' + n + '&mode=mistakes');
  await page.click('#manage summary');
  page.once('dialog', d => d.accept());
  await page.click('#clear-topic');
  assert.deepEqual(await marks(page, n), {});
}

async function conflictingDrafts(page, other) {
  const submit = '#quiz [type=submit]';
  const zero = {score: 0, max: 1};
  const conflict = page.locator('#quiz-q1 .draft-conflict');
  async function choose(tab, number, right) {
    const q = tab.locator('#quiz-q' + number);
    const value = Number(await q.getAttribute('data-answer'));
    await q.locator('input').nth(right ? value : (value + 1) % 3).check();
  }

  await page.setViewportSize({width: 320, height: 690});
  for (const n of [7, 8, 9, 10]) {
    await quiz(page, n);
    await quiz(other, n);
    await choose(page, 1, true);
    await choose(other, 1, false);
    await other.click(submit);
    await conflict.waitFor();
    await fits(page);
    assert.equal(await page.innerText('#answer-count'), '1 / 12 answered');
    assert.equal(await page.inputValue('#quiz-q1 input:checked'), await page.getAttribute('#quiz-q1', 'data-answer'));
    await choose(page, 2, true);
    await page.click(submit);
    await page.click(submit);
    assert.deepEqual(await marks(page, n), {'quiz-q1': zero, 'quiz-q2': one});
    assert.match(await page.innerText('#quiz-score'), /1 draft/);
    assert.ok(await page.isVisible('#quiz-review a[href="#quiz-q1"][data-status=draft]'));
    assert.ok(!await page.isVisible('#quiz-q1 .feedback'));
    if (n === 7) {
      await page.emulateMedia({media: 'print'});
      assert.ok(!await conflict.isVisible());
      await page.emulateMedia({media: null});
      await conflict.getByText('Replace with draft').click();
      assert.deepEqual((await marks(page, n))['quiz-q1'], one);
      assert.ok(await page.isVisible('#quiz-q1 .feedback.good'));
    } else if (n === 8) {
      await conflict.getByText('Discard draft').click();
      assert.equal(await page.locator('#quiz-q1 input:checked').count(), 0);
      assert.deepEqual((await marks(page, n))['quiz-q1'], zero);
    } else if (n === 9) {
      // A retry can receive another correction, then a clear, before marking.
      await page.click('#quiz [type=reset]');
      assert.deepEqual((await marks(page, n))['quiz-q1'], zero);
      await quiz(page, n, true);
      await choose(page, 1, false);
      await choose(other, 1, true);
      await other.click(submit);
      await conflict.waitFor();
      assert.ok(!await page.isVisible('.retry-done'));
      await page.click(submit);
      assert.deepEqual((await marks(page, n))['quiz-q1'], one);
      await clear(other, n);
      await conflict.getByText('Mark draft').waitFor();
      await page.click(submit);
      assert.deepEqual(await marks(page, n), {});
      await conflict.getByText('Mark draft').click();
      assert.deepEqual(await marks(page, n), {'quiz-q1': zero});
    } else {
      // Simulate a storage event arriving after the student's click.
      await page.evaluate(() => StudyProgress.clear(10));
      await conflict.getByText('Replace with draft').click();
      assert.deepEqual(await marks(page, n), {});
      assert.ok(await conflict.getByText('Mark draft').isVisible());
      await page.click('#quiz [type=reset]');
      assert.equal(await page.innerText('#answer-count'), '0 / 12 answered');
    }
    assert.equal(await conflict.count(), 0);
    await clear(other, n);
  }
}

export async function quizzes(page) {
  const other = await page.context().newPage();
  const finish = () => page.locator('.finish').first().click();
  async function answer(tab, n, value) {
    const question = tab.locator('#q' + n);
    await question.locator('input').fill(value);
    await question.locator('.check-answer-btn').click();
    return question.locator('.feedback').innerText();
  }

  // The same register transfer ends fetch in the CPU lab and in the guide.
  await quiz(page, 3);
  await page.click('#q3 .reveal-btn');
  const guide = await page.locator('#a3 .point:not(.no-credit)').allTextContents();
  assert.equal(guide.length, 6);
  assert.match(guide[3], /fetch.*MDR to the CIR/i);
  assert.match(guide[4], /Decode.*CU interprets.*CIR/i);
  assert.doesNotMatch(guide[4], /MDR/);

  // A retry in another tab must win over a stale whole-paper submission.
  await quiz(page, 1);
  await answer(page, 1, '00000000');
  await quiz(other, 1, true);
  await answer(other, 1, '10101101');
  await page.fill('#q2 input', '107');
  await finish();
  await finish();
  assert.deepEqual(await marks(page, 1), {q1: one, q2: one});
  await clear(other, 1);
  await page.waitForFunction(() => document.querySelector('progress').value === 0);
  await finish();
  assert.deepEqual(await marks(page, 1), {});

  await conflictingDrafts(page, other);
  await quiz(page, 9);
  const submit = '#quiz [type=submit]';
  await page.check('#quiz-q1 input[value="0"]');
  await page.click(submit);
  await quiz(other, 9, true);
  await other.check('#quiz-q1 input[value="2"]');
  await other.click(submit);
  await page.check('#quiz-q2 input[value="1"]');
  await page.click(submit);
  assert.deepEqual(await marks(page, 9), {'quiz-q1': one, 'quiz-q2': one});
  assert.match(await other.innerText('#retry-summary'), /All caught up/);
  await clear(page, 9);
  await other.waitForFunction(() => document.querySelector('#retry-summary').textContent.includes('cleared'));
  assert.equal(await other.innerText('#answer-count'), '0 / 1 answered');
  assert.equal(await other.locator('#quiz-q1 input:checked, .retry-done:visible').count(), 0);
  await other.click(submit);
  assert.deepEqual(await marks(other, 9), {});

  await quiz(page, 9);
  await page.fill('#written-q1 textarea', draft);
  await page.click('#written-q1 summary');
  await page.locator('#written-q1 input').first().check();
  await page.click('#written-q1 .record-score');
  assert.ok(await page.isDisabled('#written-q1 .record-score'));
  await clear(other, 9);
  await page.waitForSelector('#written-q1 .record-score:enabled');
  assert.equal(await page.inputValue('#written-q1 textarea'), draft);
  await page.click('#written-q1 .record-score');
  assert.deepEqual(await marks(page, 9), {'written-q1': {score: 1, max: 4}});

  await page.setViewportSize({width: 320, height: 690});
  await quiz(page, 1);
  for (const [n, value, hint] of [[2, '1 0 7', /without spaces/], [1, '1101', /eight bits/], [3, 'E 5', /hexadecimal/]]) {
    assert.match(await answer(page, n, value), hint);
  }
  await finish();
  assert.deepEqual(await marks(page, 1), {});
  for (const [n, value] of [[1, '1010 1101'], [2, '0107'], [3, 'e5']]) {
    assert.match(await answer(page, n, value), /Correct/);
  }
  await fits(page);
  await quiz(page, 5);
  const pairs = await page.locator('#q6 select').all();
  for (const [values, score] of [['0000', undefined], ['3210', 2], ['2310', 4]]) {
    for (const [i, select] of pairs.entries()) await select.selectOption(values[i]);
    await page.click('#q6 .check-answer-btn');
    assert.equal((await marks(page, 5)).q6?.score, score);
  }
  await fits(page);
}

export async function cards(page) {
  await page.click('[data-action=shuffle]');
  await page.click('#flip');
  const snapshot = () => page.evaluate(() => [
    document.querySelector('#flip').getAttribute('aria-pressed'),
    document.querySelector('.number').textContent, document.querySelector('#glossary').href
  ]);
  const start = await snapshot();
  assert.equal(start[0], 'true');
  const other = await page.context().newPage();
  for (const n of [3, 1]) {
    // Listen before the edit so the assertion follows the real cross-tab refresh.
    await page.evaluate(() => {
      window.updated = false;
      addEventListener('storage', e => { if (e.newValue?.includes('known')) window.updated = true; });
    });
    await visit(other, 'study.html?topic=' + n);
    await other.click('#flip');
    await other.click('[data-action=known]');
    await page.waitForFunction(() => window.updated);
    assert.deepEqual(await snapshot(), start);
  }
  for (const n of [3, 1]) await clear(other, n);
  await visit(page, 'study.html?topic=1&mode=check');
  const wrong = q => '[data-choice="' + ((q.answer + 1) % q.options.length) + '"]';
  const questions = data('study-checks')[1];
  for (const q of questions) {
    await page.click(wrong(q));
    await page.click('[data-action=continue]');
  }
  assert.match(await page.innerText('#retry-note'), /^5 to retry/);
  await clear(other, 1);
  await page.waitForSelector('#check-next:not([href*="retry"])');
  assert.equal(await page.innerText('#result'), '0 / 5 correct');
  assert.doesNotMatch(await page.innerText('#retry-note'), /to retry/);
  assert.equal(await page.getAttribute('#check-next', 'href'), chapters[1].quiz);
  await visit(other, 'study.html?topic=1&mode=check');
  await other.click(wrong(questions[0]));
  await page.waitForSelector('#check-next[href*="retry=1"]');
  assert.match(await page.innerText('#retry-note'), /^1 to retry/);
  assert.equal(await page.innerText('#result'), '0 / 5 correct');
  await clear(other, 1);
  await other.close();
  await page.setViewportSize({width: 320, height: 760});
  let count = 0;
  const checks = data('study-checks');
  for (const [n, expected] of Object.entries(data('study-cards'))) {
    await visit(page, 'study.html?topic=' + n);
    await page.waitForSelector('#flip');
    const diagrams = await page.evaluate(cards => {
      const el = selector => document.querySelector(selector);
      let diagrams = 0;
      for (const [term, [zh, desc]] of Object.entries(cards)) {
        if (el('.front').textContent !== term) throw new Error('Card front ' + term);
        el('#flip').click();
        if (el('.translation').textContent !== zh || el('.meaning').textContent !== desc) {
          throw new Error('Card back ' + term);
        }
        if (document.documentElement.scrollWidth > innerWidth) throw new Error('Card width ' + term);
        if (el('.diagram')) diagrams++;
        el('[data-action=next]').click();
      }
      return diagrams;
    }, expected);
    assert.equal(diagrams, n === '10' ? 6 : 0);
    count += Object.keys(expected).length;
    await page.click('#check');
    const questions = checks[n];
    for (const q of questions) {
      assert.equal(await page.innerText('#prompt'), q.prompt);
      await page.click('[data-choice="' + q.answer + '"]');
      assert.ok((await page.innerText('.reason')).includes(q.why));
      await fits(page);
      await page.click('[data-action=continue]');
    }
    assert.equal(await page.innerText('#result'), '5 / 5 correct');
  }
  assert.equal(count, 394);
  await glossaries(page);
}

async function glossaries(page) {
  for (const [n, cards] of Object.entries(data('study-cards'))) {
    const folder = chapters[n].overview.split('/')[0];
    for (const suffix of Number(n) < 7 ? [''] : ['', '-extended']) {
      await visit(page, folder + '/keywords' + suffix + '.html');
      await page.fill('#term-search', Object.values(cards)[0][0]);
      await page.waitForSelector('.term-zh');
      const missing = await page.evaluate(expected => {
        const input = document.querySelector('#term-search');
        const misses = [];
        for (const [term, [zh]] of Object.entries(expected)) {
          for (const query of [term, zh]) {
            input.value = query;
            input.dispatchEvent(new Event('input'));
            const links = [...document.querySelectorAll('.term a[href*="study.html"]')];
            if (!links.some(a => new URL(a.href).searchParams.get('term') === term)) misses.push(query);
          }
        }
        return misses;
      }, cards);
      assert.deepEqual(missing, []);
      await page.fill('#term-search', '');
      await fits(page);
    }
  }
}

const longDraft = [draft, ...Array.from({length: 75}, (_, i) => 'OUTPUT line' + i), '~'.repeat(360), 'EndOfDraft'].join('\n');

// Keep the PDF in memory. PDFium is also used by the optional resource audits.
async function printedPages(page, personal = false) {
  const topic = Number(await page.getAttribute('body', 'data-topic'));
  const label = topic ? 'Topic ' + topic : 'Paper 2 · Topics 7–10';
  const file = await page.pdf({preferCSSPageSize: true, printBackground: true});
  const count = file.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  if (personal) assert.ok(count > 2, label + ' long answers');
  else assert.equal(count, [3, 4].includes(topic) ? 3 : 2, label + ' blank pages');
  // Bound the read and stream asynchronously. Large print jobs can otherwise
  // stall on a synchronous stdin pipe while the loopback server is running.
  const extraction = promisify(execFile)(process.env.PYTHON || 'python3', ['-B', '-c', String.raw`
import json, sys
size = int(sys.argv[1])
data = sys.stdin.buffer.read(size)
if len(data) != size:
    raise ValueError("Incomplete print job")
try:
    import pypdfium2 as pdf
except ModuleNotFoundError:
    print('null')
else:
    with pdf.PdfDocument(data) as doc:
        print(json.dumps([p.get_textpage().get_text_bounded() for p in doc]))
`, String(file.byteLength)], {encoding: 'utf8', timeout: 20000});
  extraction.child.stdin.end(file);
  const pages = JSON.parse((await extraction).stdout);
  if (!pages) return null;
  assert.equal(pages.length, count);
  for (const [index, text] of pages.entries()) {
    assert.match(text, /Name\s+_{12}/, label + ' name on page ' + (index + 1));
    if (!index) continue;
    const header = label + ' · Page ' + (index + 1) + ' of ' + count;
    assert.ok(text.includes(header), header);
  }
  const text = pages.join('\n');
  if (personal) {
    assert.equal(text.match(/EndOfDraft/g)?.length, 2);
    assert.equal(text.match(/OUTPUT line\d+/g)?.length, 150);
    assert.equal(text.match(/~/g)?.length, 720);
  } else assert.doesNotMatch(text, /EndOfDraft|draft<\/b>|OUTPUT line\d+|~{5}/);
  return pages;
}

// Keep the Chromium print dialog closed and inspect the actual print media rules.
async function print(page, button, personal = false, condition) {
  await page.evaluate(() => {
    window.printCalled = false;
    window.print = () => { window.printCalled = true; };
  });
  await page.click(button);
  assert.ok(await page.evaluate(() => window.printCalled));
  await page.emulateMedia({media: 'print'});
  if (condition) {
    assert.ok(await page.isVisible('.paper-context'));
    assert.match(await page.innerText('.paper-context'), condition);
    assert.ok(!await page.isVisible('.paper-context .screen-only'));
  }
  assert.equal(await page.locator('input:visible, textarea:visible, .feedback:visible, #results:visible').count(), 0);
  assert.equal(await page.locator('body.print-responses').count(), Number(personal));
  if (await page.locator('.paper-tools').count()) {
    const ticks = await page.locator('#quiz label:has(:checked)').evaluateAll(labels =>
      labels.filter(label => getComputedStyle(label, '::before').content.includes('×')).length);
    assert.equal(ticks, personal ? 12 : 0);
  }
  if (personal) assert.equal(await page.locator('.print-response').first().textContent(), longDraft);
  else assert.ok(!(await page.innerText('body')).includes('draft</b>'));
  const pages = await printedPages(page, personal);
  await page.emulateMedia({media: null});
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  assert.equal(await page.locator('body.print-responses, .print-response').count(), 0);
  return pages;
}

export async function printouts(page) {
  const conditions = {1: /Ignore file headers and metadata/, 5: /school shop/, 6: /conveyor/};
  for (let n = 1; n <= 10; n++) {
    await quiz(page, n);
    const blank = await printedPages(page);
    if (n <= 6) {
      await page.waitForSelector('.question-card');
      const field = page.locator('.question-card :is(textarea,input[type=text])').first();
      const value = await field.count() ? 'Draft text' : null;
      if (value) await field.fill(value);
      await page.locator('.finish').first().click();
      assert.deepEqual(await print(page, '#print', false, conditions[n]), blank);
      if (value) assert.equal(await field.inputValue(), value);
      continue;
    }
    await page.waitForSelector('.paper-tools');
    await page.evaluate(text => {
      for (const q of document.querySelectorAll('#quiz fieldset')) q.querySelectorAll('input')[q.dataset.answer].click();
      document.querySelector('#quiz').requestSubmit();
      for (const task of document.querySelectorAll('.written-question')) {
        const input = task.querySelector('textarea');
        input.value = text;
        input.dispatchEvent(new Event('input', {bubbles: true}));
        task.querySelector('details').open = true;
        for (const point of task.querySelectorAll('input')) point.click();
        task.querySelector('.record-score').click();
      }
    }, longDraft);
    const before = await marks(page, n);
    assert.equal(Object.keys(before).length, 14);
    assert.equal(Object.values(before).reduce((s, mark) => s + mark.score, 0), 20);
    assert.deepEqual(await print(page, '.paper-tools button:first-child'), blank);
    await print(page, '.paper-tools button:last-child', true);
    assert.deepEqual(await print(page, '.paper-tools button:first-child'), blank);
    assert.deepEqual(await marks(page, n), before);
    assert.ok(!await page.evaluate(() => JSON.stringify(localStorage).includes('draft</b>')));
  }

  await page.setViewportSize({width: 390, height: 844});
  await visit(page, 'paper2-mixed-practice.html');
  const blank = await printedPages(page);
  await page.fill('#algorithm', draft);
  await page.click('#arrow');
  assert.ok((await page.inputValue('#algorithm')).includes('←'));
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('details')) el.open = true;
    for (const el of document.querySelectorAll('[data-mark]')) el.click();
  });
  assert.equal(await page.innerText('#total'), '20 / 20');
  await fits(page);
  assert.deepEqual(await print(page, '#print'), blank);
  assert.equal(await page.innerText('#total'), '20 / 20');
  page.once('dialog', d => d.accept());
  await page.click('#clear-attempt');
  assert.equal(await page.innerText('#total'), '0 / 20');
  assert.equal(await page.inputValue('#algorithm'), '');
}
