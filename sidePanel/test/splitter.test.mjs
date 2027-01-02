/* The side panel module, on its sample beside the page: its splitter dragged to whole columns,
   double-clicked to collapse the panel, and moved with the keyboard. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForSidePanel.js'], async opened => {
  page = opened;
});

const SPLITTER = '#sampleSidePanelSplitter';
const panelState = () =>
  run(page, () => ({
    width: Math.round(document.getElementById('sampleTilePanel').getBoundingClientRect().width),
    columns: sampleSidePanel.columns(),
    collapsed: sampleSidePanel.isCollapsed()
  }));
const columnWidth = () => run(page, () => sampleTilePanel.columnWidth());
const dragSplitterTo = async x => {
  const { x: from, y } = await page.locator(SPLITTER).boundingBox();
  await drag(page, { x: from + 1, y: y + 100 }, { x, y: y + 100 });
};

test('dragging the splitter snaps to whole columns, and nearly shut keeps one; a double-click collapses the panel, keeping its width', async () => {
  const one = await columnWidth();
  await dragSplitterTo(263);
  const dragged = await panelState();
  assert.strictEqual(dragged.collapsed, false);
  assert.ok(Math.abs(dragged.width - 263) <= one / 2 + 1, 'near where it was let go');
  // what is beside the columns, and the module's pixel to spare
  const beside = await run(page, () => sampleTilePanel.edgeWidth() + 1);
  assert.strictEqual(dragged.width, dragged.columns * one + beside, 'whole columns');
  await dragSplitterTo(5);
  const nearlyShut = await panelState();
  assert.deepStrictEqual([nearlyShut.collapsed, nearlyShut.columns], [false, 1], 'one column');
  await page.dblclick(SPLITTER);
  assert.strictEqual((await panelState()).collapsed, true);
  assert.strictEqual(await run(page, () => sampleSidePanel.width()), nearlyShut.width);
});

test('Enter opens the panel at its width, and the arrows widen and narrow it', async () => {
  if (!(await panelState()).collapsed) await page.dblclick(SPLITTER);
  const before = await run(page, () => sampleSidePanel.width());
  await page.focus(SPLITTER);
  await page.keyboard.press('Enter');
  const opened = await panelState();
  assert.deepStrictEqual([opened.collapsed, opened.width], [false, before]);
  await page.keyboard.press('ArrowRight');
  assert.strictEqual((await panelState()).columns, opened.columns + 1);
  await page.keyboard.press('ArrowLeft');
  assert.strictEqual((await panelState()).columns, opened.columns);
  // narrowed to one column, it stays open
  for (let i = 0; i < opened.columns + 1; i++) await page.keyboard.press('ArrowLeft');
  const narrowest = await panelState();
  assert.deepStrictEqual([narrowest.collapsed, narrowest.columns], [false, 1]);
});
