/* The tooltips module, as the page uses it: a hint shows on resting on a button and goes with a
   press, and shows above a modal window. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleContentForMessageWindowModal.js'], async opened => {
  page = opened;
});

const HINT = '#pageTooltip';

test('resting on a button shows its hint, and a press hides it', async () => {
  // (scrolled to first: a hint hides as the page scrolls)
  await page.locator('#sampleNew').scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  await page.hover('#sampleNew');
  await page.waitForSelector(HINT);
  assert.strictEqual(await page.textContent(HINT), 'New sheet');
  // the title is read away, so the browser's own hint does not show too
  assert.strictEqual(await page.getAttribute('#sampleNew', 'title'), null);
  await page.mouse.down();
  await page.mouse.up();
  assert.strictEqual(await page.locator(HINT).isVisible(), false);
});

test('a hint in a modal window shows above the window', async () => {
  await run(page, () => sampleModal.open());
  await page.hover('#sampleModal .windowModalClose');
  await page.waitForSelector(HINT);
  // where the hint and the window overlap, what is drawn changes when the hint is hidden
  const clip = await run(page, () => {
    const hint = document.getElementById('pageTooltip').getBoundingClientRect(),
      modal = document.getElementById('sampleModal').getBoundingClientRect(),
      left = Math.max(hint.left, modal.left),
      top = Math.max(hint.top, modal.top);
    return {
      x: left,
      y: top,
      width: Math.min(hint.right, modal.right) - left,
      height: Math.min(hint.bottom, modal.bottom) - top
    };
  });
  assert.ok(clip.height >= 4 && clip.width >= 4, 'the hint overlaps the window');
  const look = visibility =>
    run(
      page,
      visibility => (document.getElementById('pageTooltip').style.visibility = visibility),
      visibility
    ).then(() => page.screenshot({ clip }));
  const shown = await look(''),
    hidden = await look('hidden');
  await look('');
  await page.keyboard.press('Escape');
  assert.ok(!shown.equals(hidden), 'the hint is above the window');
});
