import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {basename} from 'node:path';
import {root, data, fits, visit} from './helpers.mjs';

// These previously needed scrolling on a projector. Numbers are one-based.
const longSlides = {
  'ppt-1.1-number-systems-fundamentals': [5],
  'ppt-1.2-number-conversions': [5],
  'ppt-1.5-text-sound-and-images': [8, 9],
  'ppt-1.6-computer-memory-measurement': [3],
  'ppt-1.8-data-compression': [7, 11],
  'ppt-2.3-error-detection': [5, 6],
  'ppt-2.4-encryption': [10],
  'ppt-3.2-input-output-devices': [4, 12, 15, 22, 24, 25, 28],
  'ppt-3.3-data-storage': [4, 7, 8, 9, 10, 13, 14],
  'ppt-3.4-network-hardware': [8],
  'ppt-4-keywords': [18]
};

function decks() {
  const result = [];
  for (const dir of readdirSync(root).filter(d => d.startsWith('topic-'))) {
    const files = readdirSync(root + dir, {recursive: true});
    for (const file of files.filter(f => f.endsWith('.html') && !f.includes('slides/'))) {
      const html = readFileSync(root + dir + '/' + file, 'utf8');
      const list = html.match(/\b(?:const|let|var)\s+slides\s*=\s*(\[\s*"[^;]+?\])/);
      if (!list) continue;
      const length = JSON.parse(list[1]).length;
      result.push({path: dir + '/' + file, length, long: longSlides[basename(file, '.html')] || []});
    }
  }
  assert.equal(result.length, 25);
  assert.equal(result.reduce((sum, item) => sum + item.length, 0), 407);
  assert.equal(result.flatMap(d => d.long).length, 26);
  return result;
}

async function current(page, number) {
  await page.waitForFunction(n => {
    const frame = document.querySelector('#presentation-slide');
    return frame?.dataset.index === String(n - 1)
      && document.querySelector('#current-slide').innerText === String(n)
      && frame.contentDocument?.head?.querySelector('style[data-viewer-fit]');
  }, number);
}

export async function controls(page) {
  const key = k => page.keyboard.press(k);
  const view = name => page.waitForSelector('#presentation-mode[data-view="' + name + '"]');
  await visit(page, 'topic-1-data-representation/ppt-1.1-number-systems-fundamentals.html?present=1#slide-5');
  await current(page, 5);
  await view('steps');
  assert.equal(await page.locator('#reader tbody tr').count(), 16);
  assert.equal(await page.locator('#reader thead').count(), 2);
  await key('ArrowDown');
  assert.match(page.url(), /step=2/);
  await page.reload();
  await current(page, 5);
  assert.match(await page.innerText('#step-count'), /^2 \//);
  for (const via of ['steps', 'slide', 'read']) {
    if (via === 'slide') {
      await key('v');
      await view('slide');
    }
    if (via === 'read') {
      await page.selectOption('#view-mode', 'read');
      await view('read');
    }
    if (via !== 'steps') assert.equal(new URL(page.url()).searchParams.has('step'), false);
    await key('s');
    await view('steps');
    const url = new URL(page.url());
    assert.equal(url.hash, '#slide-5');
    assert.equal(url.searchParams.get('view'), 'steps');
    assert.equal(url.searchParams.get('step'), '2');
    assert.match(await page.innerText('#step-count'), /^2 \//);
  }
  await key('ArrowUp');
  assert.match(await page.innerText('#step-count'), /^1 \//);
  await key('b');
  await key('ArrowRight');
  await current(page, 5);
  assert.ok(await page.isVisible('#restore-slide'));
  await key('Escape');
  assert.ok(!await page.isVisible('#restore-slide'));
  await key('f');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await key('f');
  await page.waitForFunction(() => !document.fullscreenElement);
  await key('ArrowRight');
  await current(page, 6);
  await key('ArrowLeft');
  await current(page, 5);
  await page.selectOption('#view-mode', 'slide');
  await view('slide');
  for (const level of [2, 3, 4, 1]) {
    await page.click('#zoom-slide');
    const scale = await page.evaluate(() =>
      document.querySelector('#presentation-slide').getBoundingClientRect().width
      / Math.min(innerWidth, document.querySelector('.viewport').clientHeight * 1280 / 720));
    assert.ok(Math.abs(scale - level) < 0.01, 'zoom ' + level);
  }
  await key('v');
  await view('read');
  await key('s');
  await view('steps');
  await page.selectOption('#view-mode', 'auto');
  for (const [width, height, mode] of [[390, 844, 'read'], [844, 390, 'slide'], [390, 844, 'read']]) {
    await page.setViewportSize({width, height});
    await view(mode);
    await current(page, 5);
    await fits(page);
  }
  await key('Escape');
  assert.ok(!await page.isVisible('#presentation-mode'));
  await visit(page, 'topic-1-data-representation/ppt-1.3-binary-calculations.html?present=1#slide-6');
  await current(page, 6);
  const content = await page.innerText('#reader');
  for (const text of ['01010100', '01010101', '10101000', '00101010', 'Insert 0 on the right', 'Insert 0 on the left']) {
    assert.ok(content.includes(text), text);
  }
  await readingFigures(page);
  await fullPageLinks(page);
  await shortSteps(page);
}

async function fullPageLinks(page) {
  await page.setViewportSize({width: 1366, height: 820});
  const preview = page.frameLocator('#presentation-preview iframe');
  const open = page.locator('[data-preview-open]');
  const links = page.locator('a[data-presentation]');
  await visit(page, 'topic-7-algorithm-design/topic-7-overview.html');
  await links.nth(1).click();
  await preview.locator('#slide-next').click();
  await preview.locator('#slide-next').click();
  assert.match(await open.getAttribute('href'), /\?present=1#step-10$/);
  await open.click();
  assert.equal(new URL(page.url()).hash, '#step-10');
  assert.ok(await page.isVisible('#step-10'));

  await visit(page, 'topic-1-data-representation/topic-1-overview.html');
  await links.first().click();
  await preview.locator('#play-button').click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await preview.locator('#fullscreen-toggle').click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await preview.locator('#slide-jump').selectOption('4');
  await preview.locator('#view-mode').selectOption('steps');
  await preview.locator('#next-step').click();
  const target = new URL(await open.getAttribute('href'), page.url());
  assert.equal(target.hash, '#slide-5');
  assert.equal(target.searchParams.get('present'), '1');
  assert.equal(target.searchParams.get('view'), 'steps');
  assert.equal(target.searchParams.get('step'), '2');
  await open.click();
  await current(page, 5);
  assert.match(await page.innerText('#step-count'), /^2 \//);
}

async function allPreviewLinks(page) {
  await page.setViewportSize({width: 1366, height: 820});
  const preview = page.frameLocator('#presentation-preview iframe');
  let checked = 0;
  for (const {overview} of data('teaching-coverage').chapters) {
    await visit(page, overview);
    for (const link of await page.locator('a[data-presentation]').all()) {
      const url = await link.evaluate(el => el.href);
      await link.click();
      // Several lessons share one document and change only its hash.
      await page.waitForFunction(url =>
        document.querySelector('#presentation-preview iframe').contentDocument?.URL === url, url);
      if (new URL(url).hash.startsWith('#step-')) await preview.locator('#slide-next').click();
      else await preview.locator('a[href="#slide-2"]').click();
      const current = await page.locator('#presentation-preview iframe').evaluate(el => el.contentDocument.URL);
      assert.notEqual(current, url);
      assert.equal(await page.locator('[data-preview-open]').evaluate(el => el.href), current);
      checked++;
    }
  }
  assert.equal(checked, 43);
}

async function shortSteps(page) {
  const deck = 'topic-5-internet/ppt/ppt-5.3-cyber-security/index.html';
  for (const [width,height] of [[1366,768],[1024,600]]) {
    await page.setViewportSize({width,height});
    // Previously shared links may still request the removed footer-only step.
    await visit(page, deck + '?present=1&view=steps&step=2#slide-24');
    await current(page, 24);
    assert.equal(new URL(page.url()).searchParams.has('step'), false);
    for (const n of [24,3,4,7,11,25,27]) {
      if (n !== 24) await page.selectOption('#slide-jump', String(n - 1));
      await current(page, n);
      assert.equal(await page.innerText('#step-count'), '1 / 1', width + 'px slide ' + n);
      assert.deepEqual(await page.evaluate(layout), {view: 'steps', issues: []});
    }
    assert.match(await page.innerText('#reader-pages'), /Biometrics/);
  }
}

// A readable list of stage labels can pass the overflow tests even when the
// overlap between instructions has vanished. Check the actual diagram geometry.
async function readingFigures(page) {
  const read = async (path, n) => {
    await visit(page, path + '?present=1#slide-' + n);
    await current(page, n);
    await page.waitForSelector('#presentation-mode[data-view=read]');
    await fits(page);
  };
  const zoom = async selector => {
    const figure = page.locator('#reader .reading-figure').filter({has: page.locator(selector)});
    await figure.locator('button').click();
    const enlarged = page.locator('#figure-detail ' + selector);
    await enlarged.waitFor();
    const size = el => el.tagName === 'IMG' ? el.clientWidth : parseFloat(getComputedStyle(el).fontSize);
    assert.ok(await enlarged.evaluate(size) > await figure.locator(selector).evaluate(size), selector);
    const position = await page.locator('#reader-pages').evaluate(el => el.scrollTop);
    await page.keyboard.press('Escape');
    await page.locator('#figure-view').waitFor({state: 'hidden'});
    assert.ok(await page.isVisible('#reader'));
    assert.equal(await page.locator('#reader-pages').evaluate(el => el.scrollTop), position);
  };
  await page.setViewportSize({width: 390, height: 844});
  await read('topic-3-hardware/ppt/ppt-3.1-computer-architecture/ppt-3.1-computer-architecture.html', 15);
  for (const [width,height] of [[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(() => document.querySelector('#reader .cycle-map')?.clientWidth <= innerWidth);
    const cycles = await page.locator('#reader .cycle-map').evaluate(table => {
      const header = Array.from(table.tHead.rows[1].cells);
      const centre = el => el.getBoundingClientRect().x + el.offsetWidth/2;
      return [...table.querySelectorAll('tbody tr')].filter(row => row.cells.length > 1)
        .map(row => [...row.cells].filter(cell => cell.textContent.trim()).map(cell =>
          cell.textContent + '@' + header.find(h => Math.abs(centre(h) - centre(cell)) < 1)?.textContent));
    });
    assert.deepEqual(cycles, [
      ['F1@1','D1@2','E1@3','F2@4','D2@5','E2@6','F3@7','D3@8','E3@9'],
      ['F1@1','D1@2','E1@3'], ['F2@2','D2@3','E2@4'], ['F3@3','D3@4','E3@5']
    ]);
    await zoom('.cycle-map');
  }
  await page.setViewportSize({width: 390, height: 844});
  await read('topic-1-data-representation/ppt-1.5-text-sound-and-images.html', 9);
  const dots = await page.locator('#reader .resolution-demo td').evaluateAll(cells =>
    cells.map(cell => {
      const css = getComputedStyle(cell);
      return [cell.offsetWidth, cell.offsetHeight, css.backgroundImage, css.backgroundSize];
    }));
  assert.equal(dots.length, 2);
  assert.ok(Math.abs(dots[0][0] - dots[1][0]) <= 1 && dots[0][1] === dots[1][1]);
  for (const [w,h,pattern] of dots) assert.ok(w > 100 && h > 60 && pattern.includes('radial-gradient'));
  assert.ok(parseFloat(dots[0][3]) < parseFloat(dots[1][3]));
  await zoom('.resolution-demo');
  await read('topic-2-data-transmission/ppt-2.2-usb-interface/ppt-2.2-usb-interface.html', 5);
  const chart = 'img[src$="USB_Speed_Comparison_Chart_Specifications.jpg"]';
  await page.locator('#reader ' + chart).evaluate(img => img.decode());
  await zoom(chart);
  await read('topic-1-data-representation/ppt-1.8-data-compression.html', 7);
  const text = await page.innerText('#reader');
  assert.match(text, /8 bits for the count and 8 bits for the pixel value/);
  assert.match(text, /25 B → 8 B[^\n]+68%/);
  assert.match(text, /25 bits → 64 bits[^\n]+39 bits/);
}

async function layout() {
  const reader = document.querySelector('#reader-pages');
  const view = document.querySelector('#presentation-mode').dataset.view;
  const issues = [];
  const wide = el => el.scrollWidth > el.clientWidth + 1;
  if (wide(document.documentElement) || wide(document.querySelector('.presentation-controls'))) issues.push('width');
  if (view === 'slide') {
    const doc = document.querySelector('#presentation-slide').contentDocument;
    if (!doc.body.innerText.trim() && !doc.querySelector('img,svg')) issues.push('blank slide');
  } else {
    if (!reader.children.length || reader.closest('[hidden]')) issues.push('no reader');
    await Promise.all([...reader.querySelectorAll('img')].map(i => i.decode()));
    for (const [i, part] of [...reader.children].entries()) {
      if (i) document.querySelector('#next-step').click();
      if (part.hidden || (!part.innerText.trim() && !part.querySelector('img'))) issues.push('blank part ' + i);
      if (/^\d+(?:\s*\/\s*\d+)?$/.test(part.innerText.trim()) && !part.querySelector('img,table')) {
        issues.push('page number only ' + i);
      }
      if (wide(reader)) issues.push('reader width ' + i);
      if (view === 'steps' && reader.scrollHeight > reader.clientHeight + 2) issues.push('step height ' + i);
    }
  }
  return {view, issues};
}

export async function projection(page, quick) {
  const all = decks();
  if (!quick) await allPreviewLinks(page);
  for (const [width, height] of [[1366, 820], [390, 844], [1024, 720]]) {
    const onlyLong = quick || width === 1366;
    await page.setViewportSize({width, height});
    let count = 0;
    for (const {path, long, length} of all) {
      const pages = onlyLong ? long : Array.from({length}, (_, i) => i + 1);
      let last;
      for (const n of pages) {
        const where = width + 'px ' + path + ' slide ' + n;
        if (!last) await visit(page, path + '?present=1#slide-' + n);
        else if (last + 1 === n) await page.keyboard.press('ArrowRight');
        else await page.selectOption('#slide-jump', String(n - 1));
        await current(page, n);
        const result = await page.evaluate(layout);
        assert.deepEqual(result.issues, [], where + ' ' + result.issues.join(', '));
        if (width === 390) assert.equal(result.view, 'read', where);
        else if (long.includes(n)) assert.equal(result.view, 'steps', where);
        last = n;
        count++;
      }
    }
    assert.equal(count, onlyLong ? 26 : 407);
    console.log('  ' + width + '×' + height, count, 'slides');
  }
}

export async function offline(page) {
  const lessons = {'ppt_5.1.html': 10, 'ppt_5_keywords.html': 5, 'ppt_ch5.2.html': 5, 'ppt_ch5.3.html': 6};
  for (const [file, expected] of Object.entries(lessons)) {
    await visit(page, 'topic-5-internet/ppt/' + file);
    assert.doesNotMatch(await page.content(), /fontawesome|font-awesome|fonts\.google|cdnjs\.cloudflare/i);
    assert.equal(await page.locator('.lesson-icon').count(), expected);
    for (const width of [320, 390, 768, 1024, 1366]) {
      await page.setViewportSize({width, height: 844});
      await fits(page);
      const complete = await page.evaluate(() => {
        const icons = [...document.querySelectorAll('.lesson-icon,.diagram-icon')];
        return icons.every(icon => {
          const box = icon.getBoundingClientRect();
          return box.width >= 6 && box.height >= 6 && icon.getBBox().width >= 6 && icon.getBBox().height >= 6;
        }) && [...document.querySelectorAll('.slide-container')].every(slide => {
          const box = slide.getBoundingClientRect();
          return [...slide.querySelectorAll('p,li,h1,h2,h3,h4,.comparison-table,.diagram-container')].every(el => {
            const r = el.getBoundingClientRect();
            return r.left >= box.left - 1 && r.right <= box.right + 1 && r.bottom <= box.bottom + 1;
          });
        });
      });
      assert.ok(complete, file + ' ' + width);
    }
  }
}
