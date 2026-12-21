import assert from 'node:assert/strict';
import {fits} from './helpers.mjs';

// Mark-scheme samples. A stem, an adjacent part or a distractor can contain
// the same keyword without requiring it in this answer.
export async function assessedTags(page, bank) {
  const rows = new Map(bank.items.map(item => [item.id, item]));
  const samples = [
    ['s2311-2c(i) m2312-5a(i) m2412-7b(i) w2413-2e(i)', ['Packet', 'Packet header']],
    ['3.4-2-d', ['TLS'], ['IP address', 'MAC address'], [5]],
    ['3.4-3', ['Browser', 'Web page', 'IP address', 'ISP', 'Protocol'], ['MAC address'], [5, 3]],
    ['3.4-4', ['HTTP', 'URL', 'Browser', 'IP address', 'MAC address', 'ISP'], [], [5, 3]],
    ['3.4-6-d', ['URL', 'HTTPS', 'Domain name', 'Web server', 'Browser', 'HTML'], ['IP address', 'MAC address'], [5]],
    ['9-4-b 9-5-b 9-19-b', ['Field', 'Validation'], [], [9, 7]],
    ['s2422-6a', ['Iteration', 'Total'], ['Validation']],
    ['s2422-6b', ['Iteration', 'Counting', 'Selection'], ['Validation']],
    ['s2422-10d w2323-9d', ['SQL', 'WHERE', 'SQL AND'], ['AND gate']],
    ['s2513-5b', ['2FA'], ['Spyware', 'Firewall', 'Password']],
    ['s2423-7b s2323-9b', ['File write'], ['File read']]
  ];
  await page.click('#filters [type=reset]');
  const field = page.locator('#find');
  for (const [keys, required, excluded = [], chapters] of samples) {
    for (const key of keys.split(' ')) {
      const row = rows.get(key);
      for (const t of required) assert.ok(row.tags.includes(t), key + ' missing ' + t);
      for (const t of excluded) assert.ok(!row.tags.includes(t), key + ' incorrectly tagged ' + t);
      if (chapters) assert.deepEqual(row.assessed, chapters, key);
      await field.fill(key + ' ' + required.at(-1));
      assert.equal(await page.locator('.result').count(), 1, key);
      await fits(page);
      if (excluded.length) {
        await field.fill(key + ' ' + excluded[0]);
        assert.equal(await page.locator('.result').count(), 0, key);
      }
    }
  }
  await field.fill('PMT 3.4 TLS');
  assert.equal(await page.locator('.result').count(), 1);
  assert.equal(await page.textContent('.result .label'), 'Topic 5');
  await field.fill('PMT 9 Validation');
  for (const part of ['4', '5', '19']) {
    assert.match(await page.innerText('#rows'), new RegExp('Q' + part + '\\(b\\)'));
  }
  await page.click('#filters [type=reset]');
}
