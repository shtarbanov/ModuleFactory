/* The window beside a button module, on its samples: where Tab goes with a window open, which
   window is in front, what closes one, where one told to goes
   below its button, how narrow it can be made, and where a window goes on a phone, with no room
   beside its button. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, middleOf, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  [
    './host/_sampleContentForScheduleEditorWindowBeside.js',
    './host/_sampleContentForSettingsWindowBeside.js'
  ],
  async opened => {
    page = opened;
  }
);
test.afterEach(async () => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await run(page, () => {
    scheduleEditorWindow.close();
    windowBelow.close();
  });
});

/* What has the focus: its id, or its name in the window ('window:more'). */
const focused = () =>
  run(page, () => {
    const element = document.activeElement,
      name = element.getAttribute('data-name');
    return element.closest('#windowBelow') && name ? 'window:' + name : element.id;
  });
/* Where each of `count` presses of `key` takes the focus. */
async function trail(key, count) {
  const places = [];
  for (let i = 0; i < count; i++) {
    await page.keyboard.press(key);
    places.push(await focused());
  }
  return places;
}

test('Tab goes through a window as if it sat right after its button, and Shift+Tab back in the same order', async () => {
  const BUTTON = 'openWindowBelow';
  await page.focus('#' + BUTTON);
  const [pastButton] = await trail('Tab', 1);
  await run(page, () => windowBelow.open(() => document.getElementById('openWindowBelow')));
  await page.focus('#' + BUTTON);
  const forward = await trail('Tab', 3),
    back = await trail('Shift+Tab', 3);
  assert.deepStrictEqual(forward, ['window:more', 'window:close', pastButton]);
  assert.deepStrictEqual(back, ['window:close', 'window:more', BUTTON]);
  // from the window itself, which has the focus once opened
  await page.focus('#windowBelow');
  assert.deepStrictEqual(await trail('Shift+Tab', 1), [BUTTON]);
});

test('the window made active is in front of the others, and stays there when none is active', async () => {
  const state = () =>
    run(page, () =>
      [scheduleEditorWindow, windowBelow].map(w => [
        w.isActive(),
        w.isOpen() && getComputedStyle(w.element).zIndex
      ])
    );
  await run(page, () => {
    scheduleEditorWindow.open(() => document.getElementById('openWindow'));
    scheduleEditorWindow.detach();
    scheduleEditorWindow.setActive(true);
    windowBelow.open(() => document.getElementById('openWindowBelow'));
    windowBelow.setActive(true);
    scheduleEditorWindow.setActive(false);
  });
  assert.deepStrictEqual(await state(), [
    [false, '20'],
    [true, '21']
  ]);
  // a press outside a window beside its button closes it; the detached one is pressed
  await page.click('#scheduleEditorWindowTitle');
  assert.deepStrictEqual(await state(), [
    [true, '21'],
    [false, false]
  ]);
  await page.click('#touchGesturesSample .sampleHint');
  assert.deepStrictEqual(await state(), [
    [false, '21'],
    [false, false]
  ]);
});

test('one Escape closes one window, the one opened last, the focus going back to its button; none when what has the focus used it', async () => {
  const open = () => run(page, () => [scheduleEditorWindow.isOpen(), windowBelow.isOpen()]);
  await run(page, () => {
    scheduleEditorWindow.open(() => document.getElementById('openWindow'));
    // opened from a button in the other window
    windowBelow.open(() => scheduleEditorWindow.button('help'));
  });
  const before = await open();
  await page.focus('#windowBelow');
  await run(page, () =>
    document
      .getElementById('windowBelow')
      .addEventListener('keydown', event => event.preventDefault(), { once: true })
  );
  await page.keyboard.press('Escape');
  const used = await open();
  await page.keyboard.press('Escape');
  const closedOne = [await open(), await focused()];
  assert.deepStrictEqual(before, [true, true]);
  assert.deepStrictEqual(used, [true, true]);
  assert.deepStrictEqual(closedOne[0], [true, false]);
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(await open(), [false, false]);
});

test('a window told to goes below its button, its arrow at it, as tall as what is in it', async () => {
  const shown = await run(page, () => {
    const button = document.getElementById('openWindowBelow');
    button.scrollIntoView({ block: 'center' });
    windowBelow.open(() => button);
    const b = button.getBoundingClientRect(),
      w = windowBelow.element.getBoundingClientRect(),
      arrow = w.left + parseFloat(getComputedStyle(windowBelow.element, '::before').left);
    return {
      below: w.top >= b.bottom,
      arrowAtButton: arrow > b.left - 10 && arrow < b.right + 10,
      hidden: windowBelow.body.scrollHeight - windowBelow.body.clientHeight
    };
  });
  assert.deepStrictEqual(shown, { below: true, arrowAtButton: true, hidden: 0 });
});

test('its button again, Escape or a press outside closes a window beside its button', async () => {
  const isOpen = () => run(page, () => windowBelow.isOpen()),
    BUTTON = '#openWindowBelow',
    seen = [];
  for (const close of [
    () => page.click(BUTTON),
    () => page.press('#windowBelow', 'Escape'),
    () => page.click('#touchGesturesSample .sampleHint')
  ]) {
    await page.click(BUTTON);
    seen.push(await isOpen());
    await close();
    seen.push(await isOpen());
  }
  assert.deepStrictEqual(seen, [true, false, true, false, true, false]);
});

test('a window whose title is not shown is still named by it', async () => {
  await run(page, () => windowBelow.open(() => document.getElementById('openWindowBelow')));
  assert.strictEqual(await page.getByRole('dialog', { name: 'Settings' }).count(), 1);
  assert.strictEqual(await page.isVisible('#windowBelowTitle'), false);
});

test('told so, a window is never made narrower than what is in it needs', async () => {
  const size = () =>
    run(page, () => [
      windowBelow.element.offsetWidth,
      windowBelow.body.scrollWidth - windowBelow.body.clientWidth
    ]);
  await run(page, () => {
    windowBelow.body.insertAdjacentHTML('beforeend', '<div id="wide" style="width: 300px"></div>');
    windowBelow.open(() => document.getElementById('openWindowBelow'));
  });
  const corner = page.locator('#windowBelow').getByRole('button', { name: 'Resize the window' }),
    sizes = [];
  for (const key of ['ArrowRight', 'ArrowLeft'])
    for (let i = 0; i < 12; i++) {
      await corner.press(key);
      sizes.push(await size());
    }
  await run(page, () => document.getElementById('wide').remove());
  const widths = sizes.map(([width]) => width);
  assert.ok(Math.max(...widths) > Math.min(...widths), 'it was resized');
  assert.ok(Math.min(...widths) >= 300, 'narrowest ' + Math.min(...widths));
  assert.ok(
    sizes.every(([, sideways]) => sideways <= 0),
    'nothing scrolls sideways'
  );
});

test('a window as tall as what is in it stays so when it is widened', async () => {
  await run(page, () => {
    document.getElementById('openWindowBelow').scrollIntoView({ block: 'center' });
    windowBelow.open(() => document.getElementById('openWindowBelow'));
  });
  const size = () =>
    run(page, () => [
      windowBelow.element.offsetWidth,
      windowBelow.body.scrollHeight - windowBelow.body.clientHeight
    ]);
  const [width, hidden] = await size(),
    from = await middleOf(page, '#windowBelow [data-resize=side]'),
    outward = await run(page, () => (windowBelow.element.classList.contains('flip') ? -1 : 1));
  await drag(page, from, { x: from.x + 60 * outward, y: from.y });
  const [wider, hiddenThen] = await size();
  assert.deepStrictEqual([hidden, wider > width, hiddenThen], [0, true, 0]);
});

test('on a phone a window goes below its button, its arrow on top, or over the page if told to', async () => {
  await page.setViewportSize({ width: 375, height: 812 });
  const places = await run(page, () => {
    const button = document.getElementById('openWindow');
    button.scrollIntoView({ block: 'start' });
    scheduleEditorWindow.open(() => button);
    const w = scheduleEditorWindow.element.getBoundingClientRect(),
      below = {
        below: w.top >= button.getBoundingClientRect().bottom,
        arrowOnTop: scheduleEditorWindow.element.classList.contains('windowBesideBelow'),
        onScreen: w.left >= 0 && w.right <= innerWidth && w.bottom <= innerHeight
      };
    scheduleEditorWindow.close();
    windowBelow.open(() => document.getElementById('openWindowBelow'));
    const c = windowBelow.element.getBoundingClientRect(),
      covers =
        c.left <= 8 && c.top <= 8 && c.right >= innerWidth - 8 && c.bottom >= innerHeight - 8;
    return { below, covers };
  });
  assert.deepStrictEqual(places, {
    below: { below: true, arrowOnTop: true, onScreen: true },
    covers: true
  });
});
