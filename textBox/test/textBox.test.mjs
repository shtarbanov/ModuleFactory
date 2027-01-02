/* The text box module, on its sample: opened over a text, what closes it and what it keeps. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForTextBox.js'], async opened => {
  page = opened;
});

const LABEL = '#sampleLabel';
/* The label's box: whether it is open, and whether the label is hidden, as it is under it. */
const state = () =>
  run(page, () => ({
    open: sampleLabelBox.isOpen(),
    labelHidden: getComputedStyle(document.getElementById('sampleLabel')).visibility === 'hidden'
  }));
const OPEN = { open: true, labelHidden: true },
  CLOSED = { open: false, labelHidden: false };

test('it opens over the text, hiding it, with the text to type over; Escape drops what is typed', async () => {
  const before = await page.textContent(LABEL),
    label = await page.locator(LABEL).boundingBox();
  await page.dblclick(LABEL);
  assert.deepStrictEqual(await state(), OPEN);
  const box = await page.locator('#sampleLabelBox').boundingBox();
  assert.ok(
    box.x <= label.x + 1 && box.x + box.width >= label.x + label.width,
    'the box covers the text'
  );
  assert.strictEqual(await page.inputValue('#sampleLabelBox'), before);
  await page.keyboard.type('Dropped');
  await page.keyboard.press('Escape');
  assert.deepStrictEqual([await state(), await page.textContent(LABEL)], [CLOSED, before]);
});

test('Enter, or a press elsewhere, keeps what is typed', async () => {
  await page.dblclick(LABEL);
  await page.keyboard.type('Inlet');
  await page.keyboard.press('Enter');
  assert.deepStrictEqual([await state(), await page.textContent(LABEL)], [CLOSED, 'Inlet']);
  await page.dblclick(LABEL);
  await page.keyboard.type('Outlet');
  await page.click('#textBoxSample .sampleHint');
  assert.deepStrictEqual([await state(), await page.textContent(LABEL)], [CLOSED, 'Outlet']);
});

test('in a box of several lines Shift+Enter starts a new line, the box growing down; Enter keeps them', async () => {
  await page.dblclick('#sampleNote tspan');
  const height = async () => (await page.locator('#sampleNoteBox').boundingBox()).height;
  await page.keyboard.type('one');
  const oneLine = await height();
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('two');
  assert.ok((await height()) > oneLine, 'grown');
  await page.keyboard.press('Enter');
  assert.deepStrictEqual(
    await run(page, () =>
      [...document.querySelectorAll('#sampleNote tspan')].map(line => line.textContent)
    ),
    ['one', 'two']
  );
});
