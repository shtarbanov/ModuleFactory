/* The tile panel module, on its sample on a touch screen: a finger moved up the tiles scrolls
   them, and one held still on a tile first drags it. */
import assert from 'node:assert';
import test from 'node:test';
import { fingersOn, middleOf, nextFrames, onSamplePage, run } from './samplePage.mjs';

let page, touch;
onSamplePage(
  ['./host/_sampleTilesForTilePanel.js', './host/_sampleOptionsForSidePanel.js'],
  async opened => {
    page = opened;
    touch = await fingersOn(page);
    await run(page, () => sampleSidePanel.setColumns(1));
    await nextFrames(page);
  },
  // too low for all the tiles in one column, so they scroll
  { size: { width: 900, height: 400 }, touch: true }
);

const TILE = '#sampleTilePanel .tilePanelTile';
/* A finger put down at `from`, with `held` held there until its tile shows it is held, moved to
   `to` in small steps, and lifted. */
async function swipe(from, to, held = false) {
  await touch('touchStart', [from]);
  if (held) await page.waitForSelector(TILE + '.held');
  for (let step = 1; step <= 12; step++)
    await touch('touchMove', [
      { x: from.x + ((to.x - from.x) * step) / 12, y: from.y + ((to.y - from.y) * step) / 12 }
    ]);
  await touch('touchEnd');
  await nextFrames(page);
}
const order = () =>
  run(page, tile => [...document.querySelectorAll(tile)].map(t => t.dataset.key), TILE);
const scrolled = () => run(page, () => sampleTilePanel.tilesElement.scrollTop);

test('a finger held still on a tile, then moved down, rearranges the tiles', async () => {
  const before = await order(),
    first = await middleOf(page, TILE, 0),
    second = await middleOf(page, TILE, 1);
  await swipe(first, { x: second.x, y: second.y + 10 }, true);
  assert.deepStrictEqual((await order()).slice(0, 2), [before[1], before[0]], 'swapped');
  assert.strictEqual(await scrolled(), 0, 'the tiles did not scroll');
});

test('a finger moved up the tiles scrolls them and moves no tile', async () => {
  const before = await order(),
    tile = await middleOf(page, TILE, 2);
  await swipe(tile, { x: tile.x, y: tile.y - 120 });
  assert.ok((await scrolled()) > 50, 'the tiles scrolled');
  assert.deepStrictEqual(await order(), before, 'no tile moved');
});

test('a finger moved sideways from a tile drags it out of the panel', async () => {
  const tile = await middleOf(page, TILE, 0);
  await swipe(tile, { x: 500, y: tile.y + 100 });
  assert.strictEqual(await page.textContent('#tilePanelOutput'), 'Put down on the page');
});

test('one column of tiles is as far from the right edge as from the left, with no scroll bar', async () => {
  const [left, right] = await run(
    page,
    selector => {
      const area = sampleTilePanel.tilesElement.getBoundingClientRect(),
        tile = document.querySelector(selector).getBoundingClientRect();
      return [tile.left - area.left, area.right - tile.right].map(Math.round);
    },
    TILE
  );
  assert.ok(left > 0 && right >= left && right <= left + 1, `${left} px and ${right} px`);
});
