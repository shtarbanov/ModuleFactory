/* The Module Inspector (host/moduleInspector/): every tile of every module has a description from
   the module's comment and opens its code at its own line, and engaging with the page picks the
   modules the action involves: a button of the page's own only those it shows (none for a
   component type), a press in a module that module and those it changes, a double-click opening a
   box for typing the box's module. */
/* global testTiles */
import assert from 'node:assert';
import test from 'node:test';
import { nextFrames, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  [
    './host/pageHelpers.js',
    './host/moduleInspector/moduleRecorder.js',
    './host/moduleInspector/moduleSources.js'
  ],
  async opened => {
    page = opened;
    await page.addScriptTag({ content: 'const testTiles = ' + allTiles });
  },
  { size: { width: 2000, height: 900 } }
);

/* In the page (as testTiles()): each tile of every module made, as the Module Inspector shows it:
   { name, item }. */
const allTiles = () =>
  moduleRecorder.MODULES.flatMap(({ name }) => {
    const record = moduleRecorder.recordsOf(name)[0];
    return record
      ? [
          ...record.inputs.map(([key, value, fromOptions]) => ({
            name,
            item: {
              key,
              value,
              where: fromOptions ? 'option' : 'argument',
              calledFrom: record.calledFrom
            }
          })),
          ...record.outputs.map(([key, value]) => ({
            name,
            item: { key, value, where: 'returned' }
          }))
        ]
      : [];
  });

/* The modules picked in the checklist, each once, in its order. */
const picked = page =>
  run(page, () => [
    ...new Set(
      [...document.querySelectorAll('.moduleSwitch.picked')].map(row => row.dataset.module)
    )
  ]);
/* Clicks the element `selector` as a person would, then lets the page answer (its next frames:
   the Module Inspector tells an action when the next one starts, however soon). */
async function press(page, selector) {
  await page.click(selector);
  await nextFrames(page);
}

test("every tile of every module has a description from its module's comment", async () => {
  const undescribed = await run(page, async () => {
    const tiles = testTiles();
    const missing = [];
    for (const { name, item } of tiles) {
      const describe = await moduleSources.descriptionsOf(name);
      if (!describe(item.key, item.where)) missing.push(name + ' ' + item.key);
    }
    return { count: tiles.length, missing };
  });
  assert.ok(undescribed.count > 100, 'the tiles of every module (' + undescribed.count + ')');
  assert.deepStrictEqual(undescribed.missing, []);
});

test("every tile's code opens at its own line", async () => {
  const misplaced = await run(page, async () => {
    const wrong = [];
    for (const { name, item } of testTiles()) {
      const { file, line } = await moduleSources.codeOf(name, item),
        text = (await moduleSources.fileText(file)).split('\n')[line - 1] || '';
      // an argument's is the line making the module; a function's, its first line; else its key
      const expected =
        item.where === 'argument'
          ? null
          : typeof item.value === 'function'
            ? item.value.toString().split('\n')[0].trim()
            : item.key;
      if (
        expected === null
          ? !text.includes('.create(') && !text.includes('.loop(')
          : !text.includes(expected)
      )
        wrong.push(name + ' ' + item.key + ' → ' + file + ':' + line + ' ' + text.trim());
    }
    return wrong;
  });
  assert.deepStrictEqual(misplaced, []);
});

test('a component type picks nothing; a button of the page picks only the module it shows', async () => {
  assert.deepStrictEqual(await picked(page), [], 'none picked when the page loads');
  await press(page, '[data-type="valve"]');
  assert.deepStrictEqual(await picked(page), [], 'a component type, the window closed');
  await press(page, '#showToast');
  assert.deepStrictEqual(await picked(page), ['toastMessage']);
  await press(page, '#openWindow');
  assert.deepStrictEqual(await picked(page), ['windowBeside']);
  await press(page, '[data-type="syringe"]');
  assert.deepStrictEqual(await picked(page), ['windowBeside'], 'a component type, the window open');
});

test('a press in a module picks it and the modules it changes', async () => {
  if (!(await run(page, () => document.getElementById('scheduleEditorWindow').checkVisibility())))
    await press(page, '#openWindow');
  // Fit within view, in the window's title bar, fits the editor in it; it is enabled here (it is
  // off while the whole timeline is in view, as when the window opens)
  await run(
    page,
    () => (document.querySelector('#scheduleEditorWindow [data-name="fit"]').disabled = false)
  );
  await press(page, '#scheduleEditorWindow [data-name="fit"]');
  assert.deepStrictEqual(await picked(page), ['windowBeside', 'scheduleEditor']);
  // a right-click right after the key: two actions, each picking its own
  await page.keyboard.press('Escape');
  const { x, y } = await run(page, () => {
    const box = document.getElementById('rightClickMenuSample').getBoundingClientRect();
    return { x: box.left + 10, y: box.bottom - 4 };
  });
  await page.mouse.click(x, y, { button: 'right' });
  await nextFrames(page);
  assert.deepStrictEqual(await picked(page), ['rightClickMenu'], 'a right-click on the page');
  await page.keyboard.press('Escape');
  // the side panel holds the page and the tile panel: a press on its splitter picks it, one on a
  // tile only the tile panel
  await press(page, '#sampleSidePanelSplitter');
  assert.deepStrictEqual(await picked(page), ['sidePanel']);
  await press(page, '#sampleTilePanel .tilePanelTile');
  assert.deepStrictEqual(await picked(page), ['tilePanel']);
});

test('a double-click that opens a box for typing picks the module of the box', async () => {
  await press(page, '#showToast');
  await page.dblclick('#sampleLabel');
  await nextFrames(page);
  assert.deepStrictEqual(await picked(page), ['textBox'], 'a double-click on the label');
  await press(page, '#sampleLabelBox');
  assert.deepStrictEqual(await picked(page), ['textBox'], 'a press in the open box');
  await page.keyboard.press('Escape');
});
