/* The icon toolbar module, on its sample: its buttons shrunk to keep one row, wrapping once they
   can't, the end items staying on the first row; and the keys going between its buttons. */
import assert from 'node:assert';
import test from 'node:test';
import { nextFrames, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleItemsForIconToolbar.js'], async opened => {
  page = opened;
});

/* The toolbar in a box `width` wide, its buttons asked to be 40 pixels: its rows of buttons, a
   button's and an icon's width, and whether the end items are on the first row, in the box. */
async function at(width) {
  await run(
    page,
    width => {
      const box = document.getElementById('sampleIconToolbarBox');
      box.style.alignSelf = 'start';
      box.style.maxWidth = 'none';
      box.style.width = width + 'px';
      sampleIconToolbar.setButtonSize(40);
    },
    width
  );
  await nextFrames(page);
  return run(page, () => {
    const box = element => element.getBoundingClientRect(),
      buttons = [...document.querySelectorAll('#sampleIconToolbar .iconToolbarButton')],
      first = document.getElementById('sampleNew'),
      ends = ['sampleSettings', 'sampleHelp'].map(id => box(document.getElementById(id)));
    return {
      rows: new Set(buttons.map(b => Math.round(box(b).top))).size,
      button: box(first).width,
      icon: box(first.querySelector('svg')).width,
      endOnFirstRow: ends.every(end => Math.abs(end.top - box(first).top) <= 4),
      inside: ends[1].right <= box(document.getElementById('sampleIconToolbarBox')).right
    };
  });
}

test('narrower, the buttons shrink to keep one row, their icons only once there is no room around them', async () => {
  let before = 40;
  for (const width of [700, 440, 400, 360]) {
    const { rows, button, icon, endOnFirstRow, inside } = await at(width);
    assert.deepStrictEqual([rows, endOnFirstRow, inside], [1, true, true], width + ' px');
    assert.ok(button <= before && button >= 24, `a button of ${button} px at ${width}`);
    // an icon is 62% of a full-size button, and at most 75% of a shrunk one
    assert.ok(Math.abs(icon - Math.min(40 * 0.62, button * 0.75)) < 0.1, `icon ${icon} px`);
    before = button;
  }
  assert.ok(before < 40, 'shrunk');
});

test('narrower still it wraps, the end items staying on the first row', async () => {
  const { rows, endOnFirstRow, inside } = await at(200);
  assert.deepStrictEqual([rows > 1, endOnFirstRow, inside], [true, true, true]);
  await at(700);
});

test('Left, Right, Home and End go between the buttons that can be pressed, round the end', async () => {
  const focused = () => run(page, () => document.activeElement.id);
  await page.focus('#sampleNew');
  const order = [];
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
    order.push(await focused());
  }
  assert.deepStrictEqual(order, [
    'sampleOpen',
    'sampleSave',
    'sampleOpen',
    'sampleHelp',
    'sampleNew',
    'sampleHelp',
    'sampleNew'
  ]);
});
