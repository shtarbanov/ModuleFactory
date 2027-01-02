/* The right-click menu module, on its sample: how tall its entries are and what they show, with
   the mouse and on a touch screen, its rows of icons, and what it opens beside. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page, touchPage;
onSamplePage(['./host/_sampleEntriesForRightClickMenus.js'], async opened => {
  page = opened;
});
onSamplePage(
  ['./host/_sampleEntriesForRightClickMenus.js'],
  async opened => {
    touchPage = opened;
  },
  { size: { width: 375, height: 812 }, touch: true }
);

const MENU = '#sampleMenu';
/* Opens the sample's menu, and says how it looks. */
const openMenu = page =>
  run(
    page,
    selector => {
      document.querySelector('#rightClickMenuSample .sampleHint').dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 60,
          clientY: 60
        })
      );
      const menu = document.querySelector(selector),
        named = [...menu.querySelectorAll('.rightClickMenuRow:not(.iconsOnly) button')];
      return {
        shortest: Math.min(
          ...[...menu.querySelectorAll('button')].map(b => b.getBoundingClientRect().height)
        ),
        shortcuts: [...menu.querySelectorAll('kbd')].filter(k => k.offsetWidth).length,
        firstRow: [...menu.querySelector('.rightClickMenuRow').querySelectorAll('button')].map(b =>
          Math.round(b.getBoundingClientRect().top)
        ),
        hint: menu.querySelector('button[aria-label="Copy"]').title,
        names: named.map(b => b.innerText.trim()),
        // those with no icon, or whose name is not under it, inside the button
        wrong: named
          .filter(b => {
            const icon = b.querySelector('.rightClickMenuIcon').getBoundingClientRect(),
              label = (
                b.querySelector('.rightClickMenuShortLabel') ||
                b.querySelector('.rightClickMenuLabel')
              ).getBoundingClientRect(),
              button = b.getBoundingClientRect();
            return !(
              b.querySelector('svg') &&
              label.width > 0 &&
              label.top >= icon.bottom &&
              label.left >= button.left &&
              label.right <= button.right
            );
          })
          .map(b => b.getAttribute('aria-label'))
      };
    },
    MENU
  );
const NAMES = ['Copy', 'Paste', 'Left', 'Center', 'Right', 'Bold', 'Italic', '100%'];

test('on a touch screen entries are finger-sized, with no shortcuts; a row is one line of icons, named under them', async () => {
  const { shortest, shortcuts, firstRow, names, wrong } = await openMenu(touchPage);
  await touchPage.keyboard.press('Escape');
  assert.ok(shortest >= 44, 'shortest entry ' + shortest + ' px');
  assert.deepStrictEqual([shortcuts, names, wrong], [0, NAMES, []]);
  assert.strictEqual(new Set(firstRow).size, 1);
});

test('with a mouse entries are short and show their shortcuts, a row its in the hints alone', async () => {
  const { shortest, shortcuts, firstRow, hint, names, wrong } = await openMenu(page);
  await page.keyboard.press('Escape');
  assert.ok(shortest < 40, 'shortest entry ' + shortest + ' px');
  assert.ok(shortcuts > 0);
  assert.deepStrictEqual([hint, names, wrong], ['Ctrl+C', NAMES, []]);
  assert.strictEqual(new Set(firstRow).size, 1);
});

test('a side menu of an entry in a row opens on a click, not when the pointer crosses the row', async () => {
  await openMenu(page);
  const size = MENU + ' button[aria-label="Size"]',
    side = () => page.locator(MENU + 'Side').isVisible();
  await page.hover(size);
  const hovered = await side();
  await page.click(size);
  // crossing another entry of the row on the way to the side menu leaves it open
  await page.hover(MENU + ' button[aria-label="Bold"]');
  const clicked = [
    await side(),
    await page
      .locator(MENU + 'Side button')
      .first()
      .getAttribute('aria-label')
  ];
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.deepStrictEqual([hovered, clicked], [false, [true, '150%']]);
});

test('the chosen icon of a row changes when hovered', async () => {
  await openMenu(page);
  const chosen = page.locator(MENU + ' .rightClickMenuRow.iconsOnly button.chosen'),
    background = () => chosen.evaluate(b => getComputedStyle(b).backgroundColor);
  await page.mouse.move(0, 0);
  const away = await background();
  await chosen.hover();
  assert.notStrictEqual(await background(), away);
  await page.keyboard.press('Escape');
});

test('told what to keep clear of it opens beside it, not over it', async () => {
  const covered = await run(page, () => {
    const heading = document.querySelector('#rightClickMenuSample h2');
    heading.scrollIntoView({ block: 'center' });
    const r = heading.getBoundingClientRect();
    heading.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 20,
        clientY: r.top + r.height / 2
      })
    );
    const m = document.querySelector('#sampleMenu').getBoundingClientRect();
    return {
      open: m.width > 0,
      over: m.left < r.right && m.right > r.left && m.top < r.bottom && m.bottom > r.top
    };
  });
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(covered, { open: true, over: false });
});
