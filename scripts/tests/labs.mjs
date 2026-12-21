import assert from 'node:assert/strict';
import {fits, visit} from './helpers.mjs';

async function byteInputs(page) {
  const unsigned = page.locator('#hw-unsigned');
  const initial = await unsigned.inputValue();
  const blocked = async (id, expected) => {
    assert.equal(await page.getAttribute('#hw-' + id, 'aria-invalid'), 'true');
    assert.equal(await page.inputValue('#hw-' + id), expected);
    assert.match(await page.innerText('#hw-input-help'), /Enter/);
    assert.deepEqual(await page.locator('.hw-byte button:enabled').evaluateAll(items =>
      items.map(item => item.dataset.hw)), ['reset']);
    assert.equal(await page.locator('.hw-byte .hw-bit[aria-pressed]').count(), 0);
    assert.equal(await page.locator('.hw-byte .hw-summary strong').innerText(), 'Invalid byte');
  };
  await unsigned.focus();
  await unsigned.pressSequentially('256');
  // Disabled controls must leave the invalid text and hint intact.
  await page.evaluate(() => document.querySelectorAll('.hw-byte .hw-actions button').forEach(b => b.click()));
  await unsigned.press('Tab');
  await page.press('#hw-signed', 'Tab');
  await blocked('unsigned', '256');
  await fits(page);
  await unsigned.press('Escape');
  assert.equal(await unsigned.inputValue(), initial);
  await unsigned.fill('');
  await blocked('unsigned', '');
  await page.keyboard.insertText('256');
  await blocked('unsigned', '256');
  await unsigned.fill('255');
  await page.click('.hw-byte [data-hw=plus]');
  assert.equal(await unsigned.inputValue(), '0');
  for (const [field, text] of [['signed', '-129'], ['signed', '128'], ['hex', '100'], ['hex', 'FZ']]) {
    await page.fill('#hw-' + field, text);
    await blocked(field, text);
  }
  await page.fill('#hw-signed', '−128');
  assert.equal(await page.inputValue('#hw-hex'), '80');
  assert.equal(await page.locator('.hw-byte button:disabled, .hw-byte [aria-invalid]').count(), 0);
  await unsigned.fill('255.1');
  await blocked('unsigned', '255.1');
  await page.click('.hw-byte [data-hw=reset]');
  assert.equal(await unsigned.inputValue(), initial);
  assert.equal(await page.locator('.hw-byte button:disabled, .hw-byte [aria-invalid]').count(), 0);
}

export async function labs(page) {
  await page.setViewportSize({width: 390, height: 844});
  await visit(page, 'labs.html#binary');
  await byteInputs(page);
  // Every byte interpreted as signed and unsigned, shifted in both directions.
  await page.evaluate(() => {
    const el = s => document.querySelector(s);
    const signed = u => u >= 128 ? u - 256 : u;
    const readout = el('#binary .hw-summary');
    for (const mode of ['signed', 'unsigned']) {
      for (const dir of ['left', 'right']) {
        const left = dir === 'left';
        for (let x = 0; x < 256; x++) {
          const input = el('#hw-' + mode);
          const value = mode === 'signed' ? signed(x) : x;
          input.value = String(value);
          input.dispatchEvent(new Event('input', {bubbles: true}));
          el('[data-hw=shift-' + dir + ']').click();
          const y = left ? 2 * x % 256 : Math.floor(x / 2);
          const overflow = left && (mode === 'signed' ? value < -64 || value > 63 : value > 127);
          if (Number(el('#hw-signed').value) !== signed(y) || Number(el('#hw-unsigned').value) !== y
              || readout.classList.contains('hw-warn') !== overflow
              || !readout.querySelector('samp').textContent.includes(y.toString(2).padStart(8, '0'))) {
            throw new Error([mode, value, dir].join(' '));
          }
        }
      }
    }
  });
  await fits(page);

  await visit(page, 'labs.html#pseudocode');
  for (const [index, output] of [287, 3, 86].entries()) {
    await page.click('[data-lang=python]');
    await page.selectOption('#routine', {index});
    assert.match(await page.textContent('#program'), /^scores = \[48, 72, 50, 31, 86\]/);
    await page.click('#pseudocode [data-step=end]');
    assert.ok((await page.innerText('#trace-note')).endsWith('Output ' + output + '.'));
    assert.equal(await page.innerText('#trace tbody tr:first-child td:first-child'), '0');
    await page.click('[data-lang=pseudo]');
    assert.equal(await page.innerText('#trace tbody tr:first-child td:first-child'), '1');
  }
  await fits(page);

  await visit(page, 'labs.html#algorithm');
  assert.equal(await page.inputValue('#algo-list'), '4, 7, 2, 1');
  for (const [mode, count] of [['shrink', 6], ['full', 12]]) {
    await page.selectOption('#sort-range', mode);
    await page.click('#algorithm [data-step=end]');
    assert.deepEqual(await page.locator('#bars b').allTextContents(), ['1', '2', '4', '7']);
    assert.ok((await page.innerText('#stage-note')).includes(count + ' comparison'));
    await page.click('#algorithm [data-step=start]');
  }

  for (const url of ['labs.html#sql', 'topic-9-databases/practice.html#query-lab']) {
    await visit(page, url);
    const run = async query => {
      await page.fill('#sql-text', query);
      await page.click('#run-sql button[type=submit],#run-sql button.primary');
    };
    await run('SELECT Fare FROM TRIP WHERE Open = 1AND Fare > 5');
    assert.equal(await page.getAttribute('#sql-text', 'aria-invalid'), 'true');
    assert.ok((await page.innerText('#sql-info')).includes('1 AND'));
    assert.equal(await page.locator('#sql-result table').count(), 0);
    await run('SELECT COUNT(*),SUM(Fare) FROM TRIP WHERE Open = TRUE');
    assert.deepEqual(await page.locator('#sql-result td').allTextContents(), ['4', '41']);
    await fits(page);
  }
}
