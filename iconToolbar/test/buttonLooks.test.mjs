/* The icon toolbar module, on its sample: how its buttons look hovered, focused from the keyboard
   and pressed. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage } from './samplePage.mjs';

let page;
onSamplePage([], async opened => {
  page = opened;
});

const look = selector =>
  page.locator(selector).evaluate(b => {
    const style = getComputedStyle(b);
    return { background: style.backgroundColor, color: style.color, ring: style.outlineStyle };
  });
/* How a button looks hovered, and focused from the keyboard (from the one before it). */
const looks = async (button, before) => {
  await page.hover(button);
  const hovered = await look(button);
  await page.mouse.move(0, 0);
  await page.focus(before);
  await page.keyboard.press('Tab');
  const focused = await look(button);
  await page.locator(button).evaluate(b => b.blur());
  return { hovered, focused, atRest: await look(button) };
};

test('a button focused from the keyboard looks hovered, with a ring around it', async () => {
  const { hovered, focused, atRest } = await looks('#sampleOpen', '#sampleNew');
  assert.deepStrictEqual(
    [focused.background, focused.color],
    [hovered.background, hovered.color],
    'focused, colored as hovered'
  );
  assert.notStrictEqual(focused.background, atRest.background, 'focused, it changes');
  assert.deepStrictEqual(
    [focused.ring, hovered.ring],
    ['solid', 'none'],
    'a ring when focused only'
  );
});

test('a toggle button that is on changes when hovered and when focused', async () => {
  await page.click('#sampleAddText');
  const { hovered, focused, atRest } = await looks('#sampleAddText', '#sampleUndo');
  await page.click('#sampleAddText');
  assert.notStrictEqual(hovered.background, atRest.background, 'hovered');
  assert.deepStrictEqual(
    [focused.background, focused.color, focused.ring],
    [hovered.background, hovered.color, 'solid'],
    'focused, colored as hovered, with a ring'
  );
});
