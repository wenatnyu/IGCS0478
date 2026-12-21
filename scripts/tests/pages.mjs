// Set IGCS_RESOURCE_PASSWORD and run node scripts/tests/pages.mjs http://127.0.0.1:8123/IGCS0478/
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';

const password = process.env.IGCS_RESOURCE_PASSWORD;
delete process.env.IGCS_RESOURCE_PASSWORD;
assert.ok(password && process.argv[2], 'Provide the class password via the environment and a Pages URL');
const baseURL = new URL(process.argv[2]).href;
const lesson = new URL('study.html?topic=1', baseURL).href;
const login = new URL('scripts/classroom-login.html#', baseURL).href;
const lock = '.class-lock button';

async function expectLogin(page) {
  await page.locator('#password').waitFor();
  assert.ok(page.url().startsWith(login), 'Expected the classroom login with a return address');
}

const browser = await chromium.launch({headless: true});
try {
  const context = await browser.newContext({baseURL});
  const home = await context.newPage();
  assert.equal((await home.goto(baseURL)).status(), 200);
  await home.locator('.site-search').waitFor();
  assert.equal(await home.locator(lock).count(), 0);

  const study = await context.newPage();
  await study.goto(lesson, {waitUntil: 'commit'});
  await expectLogin(study);
  await study.fill('#password', randomUUID());
  await study.press('#password', 'Enter');
  await study.locator('#feedback').waitFor();
  assert.match(await study.textContent('#feedback'), /incorrect|密码不正确/i);
  await study.fill('#password', password);
  await study.press('#password', 'Enter');
  await study.locator('#flip').waitFor();
  assert.equal(study.url(), lesson);

  await home.locator(lock).click();
  await expectLogin(study);
  await home.locator(lock).waitFor({state: 'detached'});
  let downloaded = false;
  home.on('download', () => { downloaded = true; });
  await home.locator('.subnav a').filter({hasText: 'Syllabus'}).click();
  await expectLogin(home);
  assert.equal(downloaded, false);

  // The navigation prompt does not protect the original PDF on static hosting.
  assert.equal((await context.request.get('resources/syllabus/0478-2026-2028-v6.pdf')).status(), 200);
  for (const path of ['resources/teacher/observatory/model.py', 'resources/teacher/teacher-answers.txt',
    'resources/practical/scores_model.py', 'resources/practical/teacher-answers.txt']) {
    assert.equal((await context.request.get(path)).status(), 404, path);
  }
  console.log('PASS Pages navigation, login, shared lock, PDF and teacher exclusions');
} catch (error) {
  console.error(String(error.stack || error).replaceAll(password, '[redacted]'));
  process.exitCode = 1;
} finally {
  await browser.close();
}
