/* The schedule editor module, on its sample, with the mouse: zooming by the timeline's ruler,
   scrolling by its scrollbar and the arrow to the end, showing all of it again; its right-click
   menu's entries for empty space, a step and the delay; a repeat count typed in; a state's title
   on two lines. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, middleOf, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  [
    './host/_sampleContentForScheduleEditorWindowBeside.js',
    './host/sampleSchedule.js',
    './scheduleEditor/scheduleEditorLayout.js'
  ],
  async opened => {
    page = opened;
  }
);

/* The sample open on a pump's schedule: a delay of 1 s, then 4 s on and 5 s off. */
test.beforeEach(() =>
  run(page, () => {
    document.getElementById('openWindow').scrollIntoView({ block: 'center' });
    setComponentType('pump');
    sampleSchedule.replace({
      delay: 1,
      steps: [
        { state: 'on', seconds: 4 },
        { state: 'off', seconds: 5 }
      ],
      cycles: 10,
      repeatForever: true
    });
    // (open first: the timeline is drawn as wide as the window)
    scheduleEditorWindow.open(() => document.getElementById('openWindow'));
    editor.load(sampleSchedule.schedule(), sampleSchedule.componentType().states);
  })
);
test.afterEach(() => run(page, () => scheduleEditorWindow.close()));

const part = selector => page.locator('#scheduleEditor ' + selector);
const middleOfPart = selector => middleOf(page, '#scheduleEditor ' + selector);
/* The seconds at the left and right ends of the timeline's view, and the pixels between them,
   from where the editor draws time. */
const shownSeconds = () =>
  run(page, () => {
    const left = scheduleEditorLayout.margin.left,
      width = scheduleEditorLayout.plotWidth();
    return {
      from: scheduleEditorLayout.timeAt(left),
      to: scheduleEditorLayout.timeAt(left + width),
      width
    };
  });
const near = (value, expected, what) =>
  assert.ok(Math.abs(value - expected) < 0.05, `${what}: ${value}, not ${expected}`);
const dragTo = (from, x) => drag(page, from, { x, y: from.y });
/* Zooms to the first half, 5 s of 10: the middle of the ruler dragged to its right end. */
const zoomToHalf = async () => {
  const middle = await middleOfPart('[data-ruler]');
  await dragTo(middle, middle.x + (await shownSeconds()).width / 2);
};
const fitButton = () => page.locator('#scheduleEditorWindow [data-name="fit"]');
const schedule = () =>
  run(page, () => {
    const { delay, steps, cycles, repeatForever } = editor.schedule();
    return { delay, cycles, repeatForever, steps: steps.map(s => `${s.state} ${s.seconds}`) };
  });
const choose = async (selector, label) => {
  const { x, y } = await middleOfPart(selector);
  await page.mouse.click(x, y, { button: 'right' });
  await page.locator('#scheduleMenu button', { hasText: label }).click();
};

test('dragging the ruler zooms, the time pressed staying under the pointer', async () => {
  near((await shownSeconds()).to, 10, 'all of it at first');
  await zoomToHalf();
  const zoomed = await shownSeconds();
  near(zoomed.from, 0, 'the start stays');
  near(zoomed.to, 5, 'what was in the middle is at the end');
});

test("fit(), told to a host that there is something to fit, and the ruler's menu show all of a zoomed timeline again", async () => {
  assert.strictEqual(await fitButton().isDisabled(), true, 'nothing to fit');
  await zoomToHalf();
  await fitButton().click();
  near((await shownSeconds()).to, 10, 'fit() shows all');
  await zoomToHalf();
  await choose('[data-ruler]', 'Fit within view');
  near((await shownSeconds()).to, 10, "the ruler's menu shows all");
});

test('zoomed in, dragging the scrollbar scrolls as far as the end, and the arrow goes there', async () => {
  await zoomToHalf();
  const { width } = await shownSeconds();
  const bar = await middleOfPart('[data-scrollbar]');
  await dragTo(bar, bar.x + width / 5);
  const scrolled = await shownSeconds();
  near(scrolled.from, 2, 'a fifth of the way along is 2 s of 10');
  near(scrolled.to, 7, 'at the same zoom');
  await part('[data-go-to-end]').click();
  const atEnd = await shownSeconds();
  near(atEnd.from, 5, 'the arrow keeps the zoom');
  near(atEnd.to, 10, 'the arrow shows the end');
  assert.strictEqual(await part('[data-go-to-end]').count(), 0, 'no arrow at the end');
  await dragTo(await middleOfPart('[data-scrollbar]'), bar.x - width);
  near((await shownSeconds()).from, 0, 'not past the start');
  await dragTo(await middleOfPart('[data-scrollbar]'), bar.x + 2 * width);
  near((await shownSeconds()).to, 10, 'not past the end');
});

test('the right-click menu adds a step at the end, inserts one after a step, and removes the delay', async () => {
  await choose('[data-ruler]', 'Add a step');
  assert.deepStrictEqual((await schedule()).steps, ['on 4', 'off 5', 'on 5']);
  await choose('[data-step-top="0"]', 'Insert step after');
  // (with two states, a second step keeps the new one from merging with the next)
  assert.deepStrictEqual((await schedule()).steps, ['on 4', 'off 4', 'on 4', 'off 5', 'on 5']);
  await choose('[data-delay-area]', 'Remove delay');
  assert.strictEqual((await schedule()).delay, 0);
});

test('Custom… in the Repeat menu takes a count typed in; one that is no count changes nothing', async () => {
  const typeCount = async text => {
    await part('[data-repeat]').click();
    await part('[data-repeat-custom]').click();
    await part('.repeatInput').fill(text);
    await page.keyboard.press('Enter');
    assert.strictEqual(await part('.repeatMenu').isVisible(), false, 'the menu closes');
    const { cycles, repeatForever } = await schedule();
    return repeatForever ? 'forever' : cycles;
  };
  assert.strictEqual(await typeCount('none'), 'forever');
  assert.strictEqual(await typeCount('7'), 7);
  assert.strictEqual(await typeCount('0'), 7);
});

test("a state title with a colon shows as two right-aligned lines, 'On:' above 'open'", async () => {
  const labels = await run(page, () => {
    editor.load(sampleSchedule.schedule(), [
      { name: 'on', title: 'On: open', color: 'green' },
      { name: 'off', title: 'Off: closed', color: null }
    ]);
    return [...document.querySelectorAll('#scheduleEditor [data-state-label]')].map(t => ({
      anchor: t.getAttribute('text-anchor'),
      lines: [...t.children].map(s => s.textContent),
      sameX: new Set([...t.children].map(s => s.getAttribute('x'))).size === 1
    }));
  });
  assert.deepStrictEqual(labels, [
    { anchor: 'end', lines: ['On:', 'open'], sameX: true },
    { anchor: 'end', lines: ['Off:', 'closed'], sameX: true }
  ]);
});

test("a step's menu switches its state, and removes it", async () => {
  await choose('[data-step-top="1"]', 'Insert step after');
  const added = (await schedule()).steps;
  await choose('[data-step-top="0"]', /^Off$/);
  const switched = (await schedule()).steps;
  await choose('[data-step-top="0"]', 'Remove');
  const removed = (await schedule()).steps;
  assert.deepStrictEqual(
    { added, switched, removed },
    {
      added: ['on 4', 'off 5', 'on 5'],
      // (one with the step after it, in the same state)
      switched: ['off 9', 'on 5'],
      removed: ['on 5']
    }
  );
});

test('lengths typed are kept within the limits', async () => {
  const type = async (handle, entry, text) => {
    await choose(handle, entry);
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    // the whole timeline in view again, as an edit keeps the scale
    await run(page, () => editor.fit());
  };
  await type('[data-step-top="0"]', 'Set length…', '0.01');
  await type('[data-step-top="1"]', 'Set length…', '9999');
  assert.deepStrictEqual((await schedule()).steps, ['on 0.1', 'off 300']);
  await run(page, () => {
    sampleSchedule.undo();
    sampleSchedule.undo();
    editor.setSchedule(sampleSchedule.schedule());
    editor.fit();
  });
  await type('[data-delay-handle]', 'Set delay…', '9999');
  assert.strictEqual((await schedule()).delay, 300);
});

test('the Repeat menu takes the focus and its own keys: Down goes through it, Escape closes it alone', async () => {
  await page.click('#scheduleEditor [data-repeat]');
  const state = () =>
    run(page, () => {
      const menu = document.querySelector('#scheduleEditor .repeatMenu');
      return {
        focused: menu.contains(document.activeElement) && document.activeElement.textContent.trim(),
        menu: !menu.hidden,
        window: scheduleEditorWindow.isOpen()
      };
    });
  // (it takes the focus on the frame after the press)
  await page.waitForFunction(() =>
    document.querySelector('#scheduleEditor .repeatMenu').contains(document.activeElement)
  );
  const first = await state();
  await page.keyboard.press('ArrowDown');
  const next = await state();
  await page.keyboard.press('Escape');
  const closed = await state();
  assert.ok(first.focused && next.focused && first.focused !== next.focused);
  assert.deepStrictEqual([closed.menu, closed.window], [false, true]);
});
