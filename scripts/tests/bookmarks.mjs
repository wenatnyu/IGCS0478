import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {root, password, data, fits, visit} from './helpers.mjs';

function checkDestination(actual, expected, base) {
  function normalize(url) {
    const {origin, pathname, search, hash} = new URL(url, base);
    return [origin, decodeURIComponent(pathname), search, hash];
  }
  assert.deepEqual(normalize(actual), normalize(expected));
}

async function sharedAccess(page, base) {
  const context = page.context();
  const [worksheet, study, download] = await Promise.all([1,2,3].map(() => context.newPage()));
  await visit(page, 'index.html');
  await page.click('.site-search');
  await page.fill('.site-dialog input', 's2611 Q2');
  const count = n => page.waitForFunction(expected =>
    document.querySelectorAll('.site-dialog nav a').length === expected, n);
  await count(0);
  await visit(worksheet, 'topic-3-hardware/homework/input-output-devices.html');
  const answer = worksheet.locator('textarea').first();
  await answer.fill('Draft answer');
  await study.goto('study.html?topic=1');
  const deck = data('catalog').classroom_decks.find(item => item.topic === 1);
  await download.goto(deck.path);
  await download.setViewportSize({width: 320, height: 720});
  await download.fill('#password', password);
  const [file] = await Promise.all([
    download.waitForEvent('download'), download.click('#gate button')
  ]);
  assert.equal(createHash('sha256').update(readFileSync(await file.path())).digest('hex'), deck.sha256);
  await file.delete();
  assert.equal(await download.locator('#password').count(), 0);
  assert.equal(await download.getAttribute('main a', 'href'), '/' + deck.hub.split('#')[0]);
  await fits(download);
  await count(7);
  await worksheet.waitForSelector('.class-lock');
  await study.click('#flip');
  await study.click('[data-action=known]');
  const progress = () => study.evaluate(() => StudyProgress.read(1).cards);
  const saved = await progress();
  assert.equal(Object.keys(saved).length, 1);
  await download.click('.class-lock button');
  await download.waitForURL(base.href);
  await count(0);
  await study.waitForSelector('#password');
  for (const tab of [study, worksheet, page]) {
    await tab.waitForSelector('.class-lock, #flip', {state: 'detached'});
  }
  assert.equal(await answer.inputValue(), 'Draft answer');
  assert.equal((await context.request.get(deck.path)).status(), 401);
  await study.fill('#password', password);
  await study.click('#gate button');
  await study.waitForSelector('#flip');
  assert.deepEqual(await progress(), saved);
  await count(7);
  for (const tab of [study, worksheet, download]) await tab.close();
  console.log('  Cross-tab unlock and lock, retained worksheet and progress, PPTX confirmation');
}

// Run in the same isolated loopback context as the other browser checks.
export async function bookmarks(page, quick, bundle) {
  const base = new URL('/', page.url());
  const aliases = JSON.parse(readFileSync(root + 'scripts/legacy-paths.json', 'utf8'));
  const documents = new Map(data('catalog').resources.map(row => [row.path, row]));
  const context = page.context();
  await context.clearCookies();
  await page.setViewportSize({width: 390, height: 844});
  for (const name of ['index.html', ...data('teaching-coverage').chapters.map(c => c.overview)]) {
    await visit(page, name);
    assert.equal(await page.locator('.class-lock, #password').count(), 0);
    await fits(page);
  }
  await sharedAccess(page, base);
  let slides = 0, pdfs = 0;
  for (const [old, target] of Object.entries(aliases)) {
    if (!target.endsWith('.html')) continue;
    const suffix = '?from=course%20notes#example';
    await visit(page, old + suffix);
    assert.equal(page.url(), new URL((bundle ? target : old) + suffix, base).href);
    slides++;
  }
  for (const [old, target] of Object.entries(aliases)) {
    if (!target.endsWith('.pdf')) continue;
    const doc = documents.get(target);
    const suffix = '?from=course%20notes#page=' + doc.page_count;
    const expected = new URL((bundle ? target : old) + suffix, base).href;
    await context.clearCookies();
    const gate = await page.goto(old + suffix);
    assert.equal(gate.status(), 401);
    assert.match(await page.content(), /id="password"/);
    await fits(page);
    await page.fill('#password', password);
    // Headless Chromium downloads PDF responses. Its download URL retains the
    // client-side page fragment which never appears in the server request.
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.click('button[type=submit]')
    ]);
    checkDestination(download.url(), expected, base);
    assert.equal(createHash('sha256').update(readFileSync(await download.path())).digest('hex'), doc.sha256);
    await download.delete();
    await page.waitForSelector('#reopen');
    assert.equal(await page.locator('#password').count(), 0);
    assert.equal(await page.locator('.class-lock').count(), 1);
    await fits(page);
    // A second bookmark still opens without a password.
    const again = suffix.replace('course', 'revision');
    const [repeat] = await Promise.all([
      page.waitForEvent('download'), page.goto(old + again).catch(err => {
        if (!/Download is starting|ERR_ABORTED/.test(err.message)) throw err;
      })
    ]);
    checkDestination(repeat.url(), (bundle ? target : old) + again, base);
    await repeat.delete();
    pdfs++;
  }
  assert.equal(slides + pdfs, Object.keys(aliases).length);
  await visit(page, 'paper2-observatory.html#data');
  await fits(page);
  assert.equal(await page.locator('article').count(), 4);
  await page.locator('.class-lock button').click();
  await page.waitForURL(base.href);
  assert.equal((await page.goto('paper2-observatory.html#data')).status(), 401);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForSelector('#data');
  assert.equal(new URL(page.url()).hash, '#data');
  console.log('  ' + pdfs + ' PDF page fragments (login and return), ' + slides + ' public slides');
}
