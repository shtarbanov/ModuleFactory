/* The tile panel module, on its sample, with the mouse and the keyboard: dragging tiles to
   rearrange them, picking one, which tile is drawn hovered, the ring on a tile reached with the
   keyboard, and its details resized. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, middleOf, nextFrames, onSamplePage, run } from './samplePage.mjs';

let page;
// a page too low for all the tiles of a narrow panel, so they scroll
const SIZE = { width: 1200, height: 400 };
onSamplePage(
  ['./host/_sampleTilesForTilePanel.js', './host/_sampleOptionsForSidePanel.js'],
  async opened => {
    page = opened;
  },
  { size: SIZE }
);

const TILE = '#sampleTilePanel .tilePanelTile';
/* The panel `columns` columns wide, its tiles scrolled to the top, with no details. */
const showColumns = async columns => {
  await run(
    page,
    columns => {
      sampleTilePanel.showDetails(false);
      sampleTilePanel.setPicked(null);
      sampleSidePanel.setColumns(columns);
      sampleTilePanel.tilesElement.scrollTop = 0;
    },
    columns
  );
  await nextFrames(page);
};
const order = () =>
  run(page, tile => [...document.querySelectorAll(tile)].map(t => t.dataset.key), TILE);
const said = () => page.textContent('#tilePanelOutput');
/* The tiles drawn with the accent border (picked or hovered). */
const accentTiles = () =>
  run(
    page,
    selector => {
      const tiles = [...document.querySelectorAll(selector)],
        probe = document.createElement('div');
      probe.style.color = getComputedStyle(tiles[0]).getPropertyValue('--tilePanel-accent');
      document.body.append(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      return tiles
        .filter(tile => getComputedStyle(tile).borderTopColor === accent)
        .map(tile => tile.dataset.key);
    },
    TILE
  );

test('a press on a tile that moves less than the drag distance picks it, moving no tile', async () => {
  await showColumns(2);
  const before = await order(),
    first = await middleOf(page, TILE, 0);
  // 5 pixels: within the sample's 6
  await drag(page, first, { x: first.x + 5, y: first.y });
  assert.deepStrictEqual([await order(), await said()], [before, 'Picked: ' + before[0]]);
});

test('dragging a tile past the next one swaps them, and the host is told the order', async () => {
  await showColumns(2);
  const before = await order(),
    first = await middleOf(page, TILE, 0),
    second = await middleOf(page, TILE, 1);
  await drag(page, first, { x: second.x + second.width / 4, y: second.y });
  const after = await order();
  assert.deepStrictEqual(after.slice(0, 3), [before[1], before[0], before[2]]);
  assert.strictEqual(await said(), 'Rearranged Round: ' + after.slice(0, 3).join(', '));
  assert.strictEqual(await page.locator('.tilePanelDragged').count(), 0, 'the copy is removed');
});

test('dragging the splitter above the details resizes them', async () => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await showColumns(2);
  // (without the line the sample puts under the details)
  await run(page, () => (document.getElementById('tilePanelOutput').style.display = 'none'));
  await page.click(TILE);
  const height = () => middleOf(page, '#sampleTileDetails').then(box => box.height),
    before = await height(),
    splitter = await middleOf(page, '#sampleTilePanel .tilePanelSplitter');
  await drag(page, splitter, { x: splitter.x, y: splitter.y - 60 });
  const after = await height();
  await run(page, () => (document.getElementById('tilePanelOutput').style.display = ''));
  await page.setViewportSize(SIZE);
  // By the distance dragged: an unreadable height would let them fill the panel.
  assert.ok(Math.abs(after - before - 60) < 10, `grew by 60 (${before} -> ${after})`);
});

test('tiles scrolled under a still pointer are not drawn hovered until it moves', async () => {
  await showColumns(1);
  const all = await order(),
    last = all.at(-1);
  /* The tile under each tile's middle once the last tile is scrolled to. */
  const landing = await run(
    page,
    ([selector, last]) => {
      const places = [...document.querySelectorAll(selector)].map(tile => {
        const r = tile.getBoundingClientRect();
        return { key: tile.dataset.key, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      sampleTilePanel.scrollToTile(last);
      const under = places.map(place => ({
        ...place,
        now: document.elementFromPoint(place.x, place.y)?.closest('.tilePanelTile')?.dataset.key
      }));
      sampleTilePanel.tilesElement.scrollTop = 0;
      return under.find(({ key, now }) => now && now !== key);
    },
    [TILE, last]
  );
  assert.ok(landing, 'the tiles scroll far enough');
  await page.mouse.move(landing.x, landing.y, { steps: 3 });
  assert.deepStrictEqual(await accentTiles(), [landing.key], 'the tile pointed at is hovered');
  await run(page, last => sampleTilePanel.scrollToTile(last), last);
  assert.deepStrictEqual(await accentTiles(), [], 'no tile drawn hovered');
  await page.mouse.move(landing.x + 3, landing.y + 3, { steps: 2 });
  assert.deepStrictEqual(await accentTiles(), [landing.now], 'once the pointer moves, it is');
});

test('a tile clicked near the bottom stays in view above the details that open', async () => {
  await showColumns(1);
  const last = await middleOf(page, TILE, (await order()).length - 1);
  await page.mouse.click(last.x, last.y);
  const key = (await order()).at(-1);
  assert.strictEqual(await said(), 'Picked: ' + key);
  const seen = await run(
    page,
    key => {
      sampleTilePanel.scrollToTile(key);
      const view = sampleTilePanel.tilesElement.getBoundingClientRect(),
        tile = document.querySelector(`.tilePanelTile[data-key="${key}"]`).getBoundingClientRect();
      return [tile.top >= view.top, tile.bottom <= view.bottom];
    },
    key
  );
  assert.deepStrictEqual(seen, [true, true], 'the clicked tile is in view');
});

test('a tile reached with the keyboard has a ring round it in the accent color', async () => {
  await showColumns(2);
  await page.mouse.move(0, 0);
  // Tab from the tile before, so the browser shows the ring (focus-visible)
  await page.focus(TILE);
  await page.keyboard.press('Tab');
  const ring = await run(page, () => {
    const tile = document.activeElement,
      style = getComputedStyle(tile),
      probe = document.createElement('div');
    probe.style.color = style.getPropertyValue('--tilePanel-accent');
    document.body.append(probe);
    const accent = getComputedStyle(probe).color;
    probe.remove();
    return {
      onTile: tile.classList.contains('tilePanelTile'),
      outline: style.outlineStyle + ' ' + style.outlineWidth,
      accent: style.outlineColor === accent
    };
  });
  assert.deepStrictEqual(ring, { onTile: true, outline: 'solid 2px', accent: true });
});

test('Left, Right, Home and End go through the tiles, round the end', async () => {
  const count = await page.locator('#sampleTilePanel .tilePanelTile').count();
  await page.locator('#sampleTilePanel .tilePanelTile').first().focus();
  const places = [];
  for (const key of [
    'ArrowRight',
    'ArrowRight',
    'ArrowLeft',
    'End',
    'ArrowRight',
    'ArrowLeft',
    'Home'
  ]) {
    await page.keyboard.press(key);
    places.push(
      await run(page, () =>
        [...document.querySelectorAll('#sampleTilePanel .tilePanelTile')].indexOf(
          document.activeElement
        )
      )
    );
  }
  assert.deepStrictEqual(places, [1, 2, 1, count - 1, 0, count - 1, 0]);
});
