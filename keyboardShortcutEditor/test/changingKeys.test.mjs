/* The keyboard shortcut editor module, on its sample: a shortcut's key pressed and given new keys,
   a key another shortcut has refused, and keys put back. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleGroupsForKeyboardShortcutEditor.js'], async opened => {
  page = opened;
});

const EDITOR = '#sampleKeyboardShortcutEditor ';
const keyButton = name => `${EDITOR}.keyboardShortcutEditorKey[data-name="${name}"]`;
const resetButton = name => `${EDITOR}.keyboardShortcutEditorReset[data-name="${name}"]`;
const RESET_ALL = EDITOR + '.keyboardShortcutEditorResetAll';
const keyOf = name => page.textContent(keyButton(name));
const note = () => page.textContent(EDITOR + '.keyboardShortcutEditorNote');
const giveKey = async (name, key) => {
  await page.click(keyButton(name));
  await page.keyboard.press(key);
};

test('a key pressed, then new keys, changes it; a modifier alone waits on', async () => {
  assert.strictEqual(await page.isDisabled(RESET_ALL), true);
  await page.click(keyButton('save'));
  assert.strictEqual(await keyOf('save'), 'Press keys…');
  assert.match(await note(), /Press the new key for Save\. Esc: keep Ctrl\+S/);
  await page.keyboard.press('Shift');
  assert.strictEqual(await keyOf('save'), 'Press keys…');
  await page.keyboard.press('Alt+Q');
  assert.strictEqual(await keyOf('save'), 'Alt+Q');
  assert.strictEqual(await page.textContent('#keyboardShortcutEditorOutput'), 'save: Alt+Q');
  assert.strictEqual(await note(), '');
  assert.strictEqual(await page.isDisabled(RESET_ALL), false);
  assert.strictEqual(
    await page.getAttribute(resetButton('save'), 'aria-label'),
    'Save: back to Ctrl+S'
  );
  await page.click(resetButton('save'));
  assert.strictEqual(await keyOf('save'), 'Ctrl+S');
  assert.strictEqual(await page.locator(EDITOR + '.keyboardShortcutEditorReset').count(), 0);
  assert.strictEqual(await page.isDisabled(RESET_ALL), true);
});

test('a key another shortcut has is refused, saying whose; Esc keeps the old key', async () => {
  await giveKey('save', 'Control+o');
  assert.strictEqual(await note(), 'Ctrl+O is already Open a file. Press another, or Esc');
  assert.strictEqual(await keyOf('save'), 'Press keys…');
  await page.keyboard.press('Escape');
  assert.strictEqual(await keyOf('save'), 'Ctrl+S');
  assert.strictEqual(await note(), '');
});

test("a shortcut's keys are not put back while another shortcut has one of them", async () => {
  await giveKey('save', 'q');
  await giveKey('open', 'Control+s');
  await page.click(resetButton('save'));
  assert.strictEqual(await note(), 'Ctrl+S belongs to Open a file now: change that one first');
  assert.strictEqual(await keyOf('save'), 'Q');
  await page.click(RESET_ALL);
  assert.deepStrictEqual([await keyOf('save'), await keyOf('open')], ['Ctrl+S', 'Ctrl+O']);
});
