/* The right-click menu module, on its sample: one entry highlighted, by the pointer or the arrow
   keys, which move along its rows and from line to line; and closed by the wheel or a scroll
   outside it. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleEntriesForRightClickMenus.js'], async opened => {
  page = opened;
});

const MENU = '#sampleMenu';
/* Opens the sample's menu on the page, the pointer away from where it opens. */
const openMenu = async () => {
  const { x, y } = await page.locator('#rightClickMenuSample .sampleHint').boundingBox();
  await page.mouse.click(x + 5, y + 5, { button: 'right' });
  await page.mouse.move(0, 0);
};
const isOpen = () => page.locator(MENU).isVisible();
const focused = () => run(page, () => document.activeElement.getAttribute('aria-label'));
test.afterEach(async () => {
  if (await isOpen()) await page.keyboard.press('Escape');
});

test('only the entry under the pointer, or reached with the keyboard, is highlighted', async () => {
  await openMenu();
  const highlighted = () =>
    run(
      page,
      menu =>
        [...document.querySelectorAll(menu + ' button')]
          .filter(b => b === document.activeElement || b.matches(':hover'))
          .map(b => b.getAttribute('aria-label')),
      MENU
    );
  assert.deepStrictEqual(await highlighted(), ['Copy'], 'opened with its first entry focused');
  await page.hover(MENU + ' button[aria-label="Delete"]');
  assert.deepStrictEqual(await highlighted(), ['Delete']);
  // down from the last entry is the first
  await page.keyboard.press('ArrowDown');
  assert.strictEqual(await focused(), 'Copy');
});

test('the arrow keys move along a row, round its end, and from line to line', async () => {
  await openMenu();
  const visited = [await focused()];
  for (const key of ['Down', 'Right', 'Down', 'Left', 'Left', 'Down', 'Down', 'Down', 'Up', 'Up']) {
    await page.keyboard.press('Arrow' + key);
    visited.push(await focused());
  }
  assert.deepStrictEqual(visited, [
    'Copy',
    'Align left', // down: the next row, the same place
    'Align center', // right: along the row
    'Italic', // down: the same place
    'Bold', // left: along the row
    'Size', // left: round the row's end
    'Green', // down: the same place
    'Label position', // down: an entry alone
    'Font',
    'Label position',
    'Black' // up: a row, from an entry alone, its first
  ]);
});

test('it closes when the wheel turns outside it or something scrolls, not over itself', async () => {
  await openMenu();
  await page.hover(MENU + ' button[aria-label="Delete"]');
  await page.mouse.wheel(0, 40);
  assert.strictEqual(await isOpen(), true, 'over itself');
  await page.mouse.move(2, 2);
  await page.mouse.wheel(0, 40);
  await page.waitForSelector(MENU, { state: 'hidden' });
  await openMenu();
  await run(page, () =>
    document.getElementById('sampleTilePanel').dispatchEvent(new Event('scroll'))
  );
  assert.strictEqual(await isOpen(), false, 'something scrolled');
});
