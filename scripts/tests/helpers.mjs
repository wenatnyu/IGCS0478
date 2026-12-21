import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const password = randomBytes(24).toString('hex');
export const data = name => JSON.parse(readFileSync(root + 'resources/' + name + '.json', 'utf8'));

export async function visit(page, url) {
  const response = await page.goto(url);
  // A navigation to another anchor on the same document has no HTTP response.
  if (response) assert.ok(response.ok(), url + ' HTTP ' + response.status());
  assert.match(await page.content(), /<title>/i, url);
}

export async function signIn(page) {
  const login = await page.goto('study.html');
  assert.equal(login.status(), 401);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForSelector('#flip');
}

export async function fits(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, page.url() + ' overflows by ' + overflow + 'px');
}
