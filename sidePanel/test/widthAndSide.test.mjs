/* The side panel module, on its sample: its columns kept as the page is zoomed, the area beside it
   left room, and the panel moved to the other side. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  ['./host/_sampleTilesForTilePanel.js', './host/_sampleOptionsForSidePanel.js'],
  async opened => {
    page = opened;
  }
);

test('zoomed in or out, a row holds as many tiles as the columns', async () => {
  const mismatches = await run(page, async () => {
    const wrong = [],
      root = document.documentElement.style,
      // (the sections have three tiles each)
      tilesPerRow = () => {
        const tiles = [...document.querySelector('#sampleTilePanel .tilePanelGrid').children],
          tops = tiles.map(tile => Math.round(tile.getBoundingClientRect().top));
        return tops.filter(top => top === tops[0]).length;
      };
    for (const columns of [1, 2, 3]) {
      root.zoom = '';
      sampleSidePanel.setColumns(columns);
      for (const zoom of [0.9, 1.1, 1.25]) {
        root.zoom = zoom;
        // as zooming the page does
        window.dispatchEvent(new Event('resize'));
        await new Promise(requestAnimationFrame);
        if (tilesPerRow() !== columns) wrong.push(zoom + ' × ' + columns + ': ' + tilesPerRow());
      }
    }
    root.zoom = '';
    window.dispatchEvent(new Event('resize'));
    return wrong;
  });
  assert.deepStrictEqual(mismatches, []);
});

test('moved to the other side, it says how far that moved the area', async () => {
  const left = () =>
    run(page, () => document.getElementById('samplePage').getBoundingClientRect().left);
  for (const side of ['right', 'left']) {
    const before = await left(),
      moved = await run(page, side => sampleSidePanel.setSide(side), side);
    assert.deepStrictEqual([await left(), moved !== 0], [before + moved, true], side);
  }
});

test('dragged towards the far side, or given a wide width, it leaves the area its room, in whole columns', async () => {
  // a window narrow enough that the panel's widest (480 px) would leave the area too little
  await page.setViewportSize({ width: 560, height: 800 });
  const room = () =>
    run(page, () => ({
      area: document.getElementById('samplePage').getBoundingClientRect().width >= 160,
      wholeColumns:
        sampleSidePanel.width() ===
        sampleSidePanel.columns() * sampleTilePanel.columnWidth() + sampleTilePanel.edgeWidth() + 1
    }));
  for (const side of ['left', 'right']) {
    await run(
      page,
      side => {
        sampleSidePanel.setSide(side);
        sampleSidePanel.setColumns(1);
      },
      side
    );
    const { x, y } = await page.locator('#sampleSidePanelSplitter').boundingBox();
    await drag(page, { x: x + 1, y: y + 100 }, { x: side === 'left' ? 555 : 5, y: y + 100 });
    assert.deepStrictEqual(await room(), { area: true, wholeColumns: true }, side);
    await run(page, () => sampleSidePanel.setWidth(480));
    assert.deepStrictEqual(await room(), { area: true, wholeColumns: true }, side + ', 480');
  }
});
