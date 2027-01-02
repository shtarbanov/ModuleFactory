/* The window beside a button module, on its samples, with the mouse: detached by its button or by
   dragging its title bar, then moved by it; which presses close it; resized from each side and
   corner, the other edges staying put, and put back to its original size by a double-click. */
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

const WINDOW = '#scheduleEditorWindow';
const open = () =>
  run(page, () => {
    scheduleEditorWindow.close();
    document.getElementById('openWindow').scrollIntoView({ block: 'center' });
    scheduleEditorWindow.open(() => document.getElementById('openWindow'));
  });
const openDetached = async () => {
  await open();
  await page.click(WINDOW + ' [data-name=detach]');
};
test.afterEach(async () => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await run(page, () => {
    scheduleEditorWindow.close();
    windowBelow.close();
  });
});
const isOpen = () => run(page, () => scheduleEditorWindow.isOpen());
const box = () => page.locator(WINDOW).boundingBox();
/* Drags a part of the window by dx and dy pixels. */
const dragPart = async (selector, dx, dy) => {
  const from = await middleOf(page, `${WINDOW} ${selector}`);
  await drag(page, from, { x: from.x + dx, y: from.y + dy });
};
const near = (a, b) => Math.abs(a - b) < 2;
/* A press on the text of the sample beside the window's, which is no button. */
const pressOutside = () => page.click('#touchGesturesSample .sampleHint');

test('the detach button keeps the window open on a press outside; pressed again, one closes it again', async () => {
  await open();
  await pressOutside();
  assert.strictEqual(await isOpen(), false, 'closed by a press outside');
  await openDetached();
  await pressOutside();
  assert.strictEqual(await isOpen(), true, 'detached: open after a press outside');
  const label = () => page.getAttribute(WINDOW + ' [data-name=detach]', 'aria-label');
  assert.strictEqual(await label(), 'Put back beside its button');
  await page.click(WINDOW + ' [data-name=detach]');
  assert.strictEqual(await label(), 'Keep open and movable');
  await pressOutside();
  assert.strictEqual(await isOpen(), false);
});

test("a detached window's title bar moves it", async () => {
  await openDetached();
  const before = await box();
  await dragPart('.windowBesideTitle', -60, 70);
  const after = await box();
  assert.ok(near(after.x, before.x - 60) && near(after.y, before.y + 70));
});

test('dragging the title bar of a window beside its button detaches it; a click does not, nor a drag of a window with no detach button', async () => {
  await open();
  const isDetached = () => run(page, () => scheduleEditorWindow.isDetached());
  await page.click(WINDOW + ' .windowBesideTitle');
  assert.strictEqual(await isDetached(), false, 'a click leaves it');
  const before = await box();
  await dragPart('.windowBesideTitle', -60, 70);
  assert.strictEqual(await isDetached(), true);
  const after = await box();
  assert.ok(near(after.x, before.x - 60) && near(after.y, before.y + 70));
  await run(page, () => {
    scheduleEditorWindow.close();
    document.getElementById('openWindowBelow').scrollIntoView({ block: 'center' });
    windowBelow.open(() => document.getElementById('openWindowBelow'));
  });
  const settings = page.locator('#windowBelow'),
    was = await settings.boundingBox(),
    head = await page.locator('#windowBelow .windowBesideHead').boundingBox();
  await drag(page, { x: head.x + 4, y: head.y + 4 }, { x: head.x - 60, y: head.y + 60 });
  assert.deepStrictEqual(await settings.boundingBox(), was);
});

test('a detached window resizes from its left edge and top left corner, the right and bottom edges staying put', async () => {
  await openDetached();
  for (const name of ['left', 'topLeft']) {
    const was = await box();
    await dragPart(`[data-resize=${name}]`, -30, -20);
    const now = await box();
    assert.ok(near(now.x, was.x - 30), name + ' moves the left edge');
    assert.ok(near(now.x + now.width, was.x + was.width), name + ': right edge stays');
    assert.ok(near(now.y + now.height, was.y + was.height), name + ': bottom stays');
    if (name === 'topLeft') assert.ok(near(now.y, was.y - 20), 'the top edge moves');
  }
});

test("a double-click on a detached window's top left corner brings back its original size, its bottom right corner staying put", async () => {
  await openDetached();
  const original = await box();
  await dragPart('[data-resize=topLeft]', -60, -40);
  const resized = await box();
  assert.ok(resized.width > original.width + 40, 'made wider: ' + resized.width);
  await page.dblclick(WINDOW + ' [data-resize=topLeft]');
  const back = await box();
  assert.ok(near(back.width, original.width), 'width: ' + back.width);
  assert.ok(near(back.height, original.height), 'height: ' + back.height);
  assert.ok(near(back.x + back.width, resized.x + resized.width), 'right edge stays');
  assert.ok(near(back.y + back.height, resized.y + resized.height), 'bottom stays');
});

test('beside its button it is resized from its far side and bottom, a double-click on the corner brings back its original size, and it opens at it', async () => {
  await open();
  const first = await box(),
    far = await run(page, () => (scheduleEditorWindow.element.classList.contains('flip') ? -1 : 1));
  await dragPart('[data-resize=side]', 40 * far, 0);
  await dragPart('[data-resize=bottom]', 0, 40);
  const resized = await box();
  assert.ok(near(resized.width, first.width + 40) && near(resized.height, first.height + 40));
  assert.ok(near(resized.x, far > 0 ? first.x : first.x - 40), 'the side by the button stays');
  await page.dblclick(WINDOW + ' [data-resize=corner]');
  const original = await box();
  assert.ok(near(original.width, first.width) && near(original.height, first.height));
  await dragPart('[data-resize=side]', 40 * far, 0);
  await open();
  const reopened = await box();
  assert.ok(near(reopened.width, first.width) && near(reopened.height, first.height));
});

test('a window on the left of its button stays there while it is resized', async () => {
  await open();
  // a button near the page's right edge, with room for 335 px beside it: too little for the
  // window as it opens (370 px), enough for it at 300 px
  await run(
    page,
    right => {
      const button = document.createElement('button');
      button.id = 'testButton';
      button.style.cssText = `position:fixed;top:300px;width:20px;left:${right}px`;
      document.body.append(button);
      scheduleEditorWindow.close();
      scheduleEditorWindow.open(() => button);
    },
    1200 - 12 - 335 - 8 - 20
  );
  const side = () =>
    run(page, () => {
      const { right, width } = scheduleEditorWindow.element.getBoundingClientRect();
      return {
        flip: scheduleEditorWindow.element.classList.contains('flip'),
        right: Math.round(right),
        width
      };
    });
  const before = await side();
  // narrow enough to fit on the right of the button too
  await dragPart('[data-resize=side]', 200, 0);
  const after = await side();
  await run(page, () => document.getElementById('testButton').remove());
  assert.deepStrictEqual(
    [before.flip, after.flip, after.right, after.width],
    [true, true, before.right, 300]
  );
});
