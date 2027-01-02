/* The tile panel module, on its sample: how wide the details under the tiles are, which side they
   stick out of, and the columns' width and margins. */
import assert from 'node:assert';
import test from 'node:test';
import { nextFrames, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  ['./host/_sampleTilesForTilePanel.js', './host/_sampleOptionsForSidePanel.js'],
  async opened => {
    page = opened;
  }
);

/* The panel's and its details' edges, and the width of a panel three columns wide (the details'
   least), the details sticking out `toward` a side of a panel `columns` wide. */
async function edges(toward, columns) {
  const least = await run(
    page,
    ([toward, columns]) => {
      sampleSidePanel.setSide(toward === 'right' ? 'left' : 'right');
      sampleTilePanel.setDetailsWiderToward(toward);
      sampleSidePanel.setColumns(3);
      const least = sampleSidePanel.width();
      sampleSidePanel.setColumns(columns);
      showSampleTileDetails('circle');
      return least;
    },
    [toward, columns]
  );
  // (the panel's new width is seen on the next frame)
  await nextFrames(page);
  return run(
    page,
    least => {
      const box = element => {
        const r = element.getBoundingClientRect();
        return { left: Math.round(r.left), right: Math.round(r.right) };
      };
      return { panel: box(sampleTilePanel.element), details: box(sampleTilePanel.details), least };
    },
    least
  );
}

test('on a panel too narrow for them the details stick out of the side told, as wide as their least columns', async () => {
  for (const [toward, edge] of [
    ['right', 'left'],
    ['left', 'right']
  ]) {
    const { panel, details, least } = await edges(toward, 1);
    assert.ok(panel.right - panel.left < least, 'the panel is narrow');
    assert.strictEqual(details[edge], panel[edge]);
    assert.ok(Math.abs(details.right - details.left - least) <= 1, 'three columns wide');
  }
});

test('on a panel wide enough the details fit in it', async () => {
  const { panel, details } = await edges('right', 3);
  assert.deepStrictEqual(details, panel);
});

test("the column width told is the distance between tiles, at every tile's size", async () => {
  const widths = await run(page, () => {
    const seen = [32, 48, 64].map(size => {
      sampleTilePanel.setTileSize(size);
      sampleSidePanel.setColumns(2);
      const [first, second] = sampleTilePanel.element.querySelectorAll('.tilePanelTile');
      return [
        sampleTilePanel.columnWidth(),
        second.getBoundingClientRect().left - first.getBoundingClientRect().left
      ];
    });
    sampleTilePanel.setTileSize(48);
    return seen;
  });
  for (const [told, drawn] of widths) assert.strictEqual(told, drawn);
});

test('one column of tiles is as far from the right edge as from the left, or as the scroll bar there', async () => {
  const { left, right, bar } = await run(page, () => {
    sampleSidePanel.setColumns(1);
    const tiles = sampleTilePanel.tilesElement,
      area = tiles.getBoundingClientRect(),
      tile = tiles.querySelector('.tilePanelTile').getBoundingClientRect();
    return {
      left: Math.round(tile.left - area.left),
      right: Math.round(area.right - tile.right),
      bar: tiles.offsetWidth - tiles.clientWidth
    };
  });
  const least = Math.max(left, bar);
  // (give or take the panel's pixel to spare)
  assert.ok(left > 0 && right >= least && right <= least + 1, `${left}, ${right} and ${bar} px`);
});
