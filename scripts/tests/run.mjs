import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {createInterface} from 'node:readline';
import {parseArgs} from 'node:util';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {root, password, signIn} from './helpers.mjs';
import {controls, projection, offline} from './presentation.mjs';
import {quizzes, cards, printouts} from './study.mjs';
import {search, papers, navigation} from './discovery.mjs';
import {labs} from './labs.mjs';
import {bookmarks} from './bookmarks.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const {values: {quick, bundle}, positionals: names} = parseArgs({
  allowPositionals: true, options: {quick: {type: 'boolean'}, bundle: {type: 'string'}}
});
const checks = {quizzes, cards, printouts, search, papers, navigation, labs, offline, controls, projection, bookmarks};
for (const key of names) assert.ok(Object.hasOwn(checks, key), 'Unknown check ' + key);

async function startPreview(server) {
  const lines = createInterface({input: server.stdout});
  const ready = new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('exit', () => reject(new Error('Local preview exited before startup')));
    lines.on('line', line => {
      const found = /^Local preview at (http:\/\/127\.0\.0\.1:\d+\/)$/.exec(line);
      if (found) resolve(found[1]);
    });
  });
  let timer;
  try {
    return await Promise.race([ready, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Preview startup timed out')), 15000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function check(browser, baseURL, key) {
  const context = await browser.newContext({
    baseURL, viewport: {width: 1366, height: 820}, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  context.setDefaultTimeout(8000);
  const errors = [];
  let signedIn = false;
  context.on('page', p => p.on('pageerror', e => errors.push(p.url() + ' ' + e.message)));
  context.on('response', r => {
    const gate = key === 'bookmarks' && r.request().isNavigationRequest() && r.status() === 401;
    if (!gate && r.status() >= 400 && (signedIn || r.status() !== 401)) errors.push(r.status() + ' ' + r.url());
  });
  await context.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith(baseURL)) return route.continue();
    errors.push('External request ' + url);
    return route.abort();
  });
  const page = await context.newPage();
  try {
    const denied = await context.request.get('resources/study-cards.json');
    assert.equal(denied.status(), 401);
    await signIn(page);
    signedIn = true;
    await checks[key](page, quick, bundle);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error('Failed at ' + page.url(), errors.slice(0, 5));
    throw error;
  } finally {
    await context.close();
  }
}

const previewArgs = ['-B', '-u', 'scripts/preview.py', '--port', '0'];
if (bundle) previewArgs.push('--bundle', resolve(bundle));
const server = spawn(process.env.PYTHON || 'python3', previewArgs, {
  cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
  env: {...process.env, IGCS_RESOURCE_PASSWORD: password}
});
const stop = () => { if (server.exitCode === null && !server.killed) server.kill(); };
process.once('exit', stop);
let browser;
const started = Date.now();
try {
  const baseURL = await startPreview(server);
  browser = await chromium.launch({headless: true});
  for (const key of names.length ? names : Object.keys(checks)) {
    const start = Date.now();
    await check(browser, baseURL, key);
    console.log('PASS', key, ((Date.now() - start) / 1000).toFixed(1) + 's');
  }
  console.log('Completed in ' + ((Date.now() - started) / 1000).toFixed(1) + 's');
} finally {
  stop();
  await browser?.close();
  if (server.pid && server.exitCode === null && server.signalCode === null) await once(server, 'exit');
}
