/* The schedule editor module, on its sample on a touch screen: a finger held still on a step opens
   its right-click menu, a double tap on it (or a mouse's double-click) opens its length for
   typing, and two fingers spread apart zoom in, as the sample's touchGestures module tells it. */
import assert from 'node:assert';
import test from 'node:test';
import { fingersOn, middleOf, onSamplePage, run } from './samplePage.mjs';

let page, touch;
onSamplePage(
  [
    './host/_sampleContentForScheduleEditorWindowBeside.js',
    './scheduleEditor/scheduleEditorLayout.js',
    './scheduleEditor/scheduleEditorModel.js'
  ],
  async opened => {
    page = opened;
    touch = await fingersOn(page);
  },
  { size: { width: 900, height: 812 }, touch: true }
);

/* Opens the sample on a pump's starting schedule; the middle of its second step's top. */
const openOnPump = async () => {
  await run(page, () => {
    document.getElementById('openWindow').scrollIntoView({ block: 'center' });
    setComponentType('pump');
    scheduleEditorWindow.open(() => document.getElementById('openWindow'));
  });
  const top = '#scheduleEditor [data-step-top="1"]';
  await page.waitForSelector(top, { state: 'attached' });
  return middleOf(page, top);
};
test.afterEach(() =>
  run(page, () => {
    scheduleLengthBox.close(false);
    scheduleEditorWindow.close();
  })
);
/* Whether the box for typing a length is open, and the step it is for. */
const lengthBox = () =>
  run(page, () => [scheduleLengthBox.isOpen(), scheduleEditorModel.selectedStep()]);

// (before the touch tests: a double-click just after a finger lifts is blocked)
test("a mouse's double-click on a step opens its length for typing", async () => {
  const step = await openOnPump();
  await page.mouse.dblclick(step.x, step.y);
  assert.deepStrictEqual(await lengthBox(), [true, 1]);
});

test('a finger held still on a step opens its right-click menu', async () => {
  const step = await openOnPump();
  await touch('touchStart', [step]);
  await page.waitForFunction(() => !document.getElementById('scheduleMenu').hidden);
  await touch('touchEnd');
  const labels = await page.locator('#scheduleMenu button').allTextContents();
  assert.ok(
    labels.some(text => text.trim().startsWith('Set length')),
    labels.join(', ')
  );
  await page.keyboard.press('Escape');
});

test('two fingers spread on the timeline zoom it in, opening no menu', async () => {
  const step = await openOnPump(),
    span = () =>
      run(page, () => scheduleEditorLayout.view()?.span ?? scheduleEditorModel.timelineLength()),
    before = await span();
  const at = spread => [
    { x: step.x - spread, y: step.y },
    { x: step.x + spread, y: step.y }
  ];
  await touch('touchStart', at(15));
  for (const spread of [20, 25, 30]) await touch('touchMove', at(spread));
  // held longer than a hold takes (500 ms in the sample)
  await page.waitForTimeout(600);
  await touch('touchEnd');
  const after = await span();
  assert.ok(Math.abs(after - before / 2) < 0.05 * before, after + ' of ' + before);
  assert.strictEqual(await page.locator('#scheduleMenu').isVisible(), false);
});

test('a double tap on a step opens its length for typing', async () => {
  const step = await openOnPump();
  for (let tap = 0; tap < 2; tap++) {
    await touch('touchStart', [step]);
    await touch('touchEnd');
  }
  assert.deepStrictEqual(await lengthBox(), [true, 1]);
});
