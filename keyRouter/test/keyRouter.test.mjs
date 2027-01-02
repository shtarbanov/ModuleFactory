/* The key router module, on its sample (a drawing, a toolbar over it and a panel), with a window
   over the page made an area for the tests: which area has the keys as the page is pressed, as the
   focus moves and as a window opens and closes. */
/* global testKeys, testOpen */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleAreasForKeyRouter.js'], async opened => {
  page = opened;
  // the window: Escape and its Close button close it; the keys it is given are noted
  await run(page, () => {
    const element = document.createElement('div');
    element.id = 'testWindow';
    element.tabIndex = -1;
    element.hidden = true;
    element.style.cssText = 'position: fixed; left: 400px; top: 100px; padding: 20px; z-index: 99';
    element.innerHTML = '<button id="testClose">Close</button>';
    document.body.append(element);
    window.testKeys = [];
    window.testOpen = () => {
      element.hidden = false;
      sampleAreas.activate('window');
    };
    const close = () => {
      element.hidden = true;
      sampleAreas.leave('window');
    };
    element.querySelector('button').addEventListener('click', close);
    sampleAreas.add({
      id: 'window',
      element,
      passing: false,
      onKey: event => {
        if (event.type !== 'keydown') return;
        testKeys.push(event.key);
        if (event.key === 'Escape') close();
      }
    });
  });
});

const DRAWING = '#sampleFocusDrawing',
  BUTTON = '#sampleFocusToolbar button';
/* The area with the keys, and the text of the button with the focus ('' for none). */
const state = () =>
  run(page, () => {
    const focused = document.activeElement;
    return [sampleAreas.active(), focused.matches('button') ? focused.textContent : ''];
  });
const dot = () => run(page, () => [sampleDotAt.x, sampleDotAt.y]);
/* A press on the drawing, away from its toolbar. */
async function pressDrawing() {
  const { width, height } = await page.locator(DRAWING).boundingBox();
  await page.click(DRAWING, { position: { x: width - 8, y: height - 8 } });
  assert.deepStrictEqual(await state(), ['drawing', '']);
}

test('a press gives a place the keys, which go to it alone', async () => {
  await pressDrawing();
  // (into the part of the drawing the square stays in)
  await page.keyboard.press('ArrowDown');
  const start = await dot();
  await page.keyboard.press('ArrowRight');
  const moved = await dot();
  assert.deepStrictEqual(moved, [start[0] + 10, start[1]]);
  await page.click('#sampleFocusPanel', { position: { x: 3, y: 3 } });
  await page.keyboard.press('ArrowRight');
  assert.deepStrictEqual([(await state())[0], await dot()], ['panel', moved]);
});

test('a click on a toolbar button gives the toolbar the keys, as the focus is there', async () => {
  await pressDrawing();
  const start = await dot();
  await page.click(BUTTON);
  assert.deepStrictEqual(await state(), ['toolbar', 'Bold']);
  await page.keyboard.press('ArrowRight');
  assert.deepStrictEqual([await state(), await dot()], [['toolbar', 'Italic'], start]);
});

test('a toolbar put away with the focus on it gives the keys back to the place', async () => {
  await pressDrawing();
  const start = await dot();
  await page.click(BUTTON);
  await run(page, () => (document.getElementById('sampleFocusToolbar').style.display = 'none'));
  await page.keyboard.press('ArrowDown');
  const after = [await state(), await dot()];
  await run(page, () => (document.getElementById('sampleFocusToolbar').style.display = ''));
  assert.deepStrictEqual(after, [
    ['drawing', ''],
    [start[0], start[1] + 10]
  ]);
});

test('Tab into the toolbar gives it the keys; Escape, or Shift+Tab out of it, gives them back', async () => {
  await pressDrawing();
  await page.keyboard.press('Tab');
  assert.deepStrictEqual(await state(), ['toolbar', 'Bold']);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(await state(), ['drawing', '']);
  await page.focus(BUTTON);
  // (out of it: what is before it on the page is in no area)
  await page.keyboard.press('Shift+Tab');
  assert.strictEqual((await state())[0], 'drawing');
});

test('a window opened takes the focus, so Enter never presses the button left behind; closed with a key, it gives the focus and the keys back', async () => {
  await pressDrawing();
  await page.click(BUTTON);
  await run(page, () => {
    testKeys.length = 0;
    testOpen();
  });
  assert.deepStrictEqual(
    [await state(), await run(page, () => document.activeElement.id)],
    [['window', ''], 'testWindow']
  );
  await page.keyboard.press('Enter');
  await page.keyboard.press(' ');
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(
    [await run(page, () => testKeys), await state()],
    [
      ['Enter', ' ', 'Escape'],
      ['toolbar', 'Bold']
    ]
  );
});

test('a window opened from a place gives the keys back to it, never to a button focused long before', async () => {
  await page.focus(BUTTON);
  await pressDrawing();
  await run(page, () => testOpen());
  const opened = (await state())[0];
  await page.keyboard.press('Escape');
  assert.deepStrictEqual([opened, await state()], ['window', ['drawing', '']]);
});

test('a window still open loses the keys to a press elsewhere, and gets Escape only with them', async () => {
  await pressDrawing();
  await run(page, () => {
    testKeys.length = 0;
    testOpen();
  });
  await pressDrawing();
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(await run(page, () => testKeys), []);
  await page.click('#testWindow', { position: { x: 4, y: 4 } });
  assert.strictEqual((await state())[0], 'window');
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(
    [await run(page, () => testKeys), await page.isVisible('#testWindow'), (await state())[0]],
    [['Escape'], false, 'drawing']
  );
});
