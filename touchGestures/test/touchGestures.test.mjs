/* The touch gestures module, on its sample on a touch screen: a hold, a drag sideways or up and
   down, a press right after a tap (given that tap's press: a double tap), a pinch and its spread
   are each told; the browser's long press is blocked while a finger is on the area, and its
   double-click after taps; a missing input is an error naming it. */
import assert from 'node:assert';
import test from 'node:test';
import { nextFrames, onSamplePage, run } from './samplePage.mjs';

let page, touchScreen;
onSamplePage(
  ['./host/pageHelpers.js', './touchGestures/touchGestures.js'],
  async opened => {
    page = opened;
    touchScreen = await page.context().newCDPSession(page);
  },
  { size: { width: 900, height: 812 }, touch: true }
);

const touch = (type, points) =>
  touchScreen.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id }))
  });
/* The middle of the sample area, scrolled into view; the last gesture said cleared. */
const middle = () =>
  run(page, () => {
    const area = $('sampleTouchGesturesArea');
    area.scrollIntoView({ block: 'center' });
    $('touchGesturesOutput').textContent = '';
    const r = area.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
const said = () => run(page, () => $('touchGesturesOutput').textContent);

test('a finger held still is a hold, told once', async () => {
  const at = await middle();
  await touch('touchStart', [at]);
  await page.waitForFunction(() => $('touchGesturesOutput').textContent === 'A hold');
  await touch('touchEnd', []);
});

test('letting a held finger go clicks nothing under it; a tap still clicks', async () => {
  const at = await middle();
  const clicks = () =>
    run(page, () => {
      const seen = window.clicksSeen || 0;
      window.clicksSeen = 0;
      return seen;
    });
  await run(page, () => {
    window.clicksSeen = 0;
    $('sampleTouchGesturesArea').addEventListener('click', () => window.clicksSeen++);
  });
  await touch('touchStart', [at]);
  await page.waitForFunction(() => $('touchGesturesOutput').textContent === 'A hold');
  await touch('touchEnd', []);
  await nextFrames(page);
  const afterHold = await clicks();
  // a tap well after the hold's lift
  await page.waitForTimeout(500);
  await touch('touchStart', [at]);
  await touch('touchEnd', []);
  await page.waitForFunction(() => window.clicksSeen > 0);
  const afterTap = await clicks();
  // (the next press comes long after the tap, so it is not "after a tap")
  await page.waitForTimeout(500);
  assert.deepStrictEqual({ afterHold, afterTap }, { afterHold: 0, afterTap: 1 });
});

/* A press, a drag by (dx, dy) in six moves and a lift, as the pointer events a finger makes, all
   in one task of the page: on a busy machine each touch sent from here can take longer than the
   sample's hold time, so a finger's moves sent one by one may come after it is held. Returns what
   it was told at the press and at the end: [pressed, told]. */
const swipe = (from, dx, dy) =>
  run(
    page,
    ({ from, dx, dy }) => {
      const target = document.elementFromPoint(from.x, from.y),
        finger = (type, x, y) =>
          target.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 7,
              pointerType: 'touch',
              isPrimary: true,
              clientX: x,
              clientY: y,
              bubbles: true,
              cancelable: true
            })
          );
      finger('pointerdown', from.x, from.y);
      const pressed = $('touchGesturesOutput').textContent;
      for (let step = 1; step <= 6; step++)
        finger('pointermove', from.x + (dx * step) / 6, from.y + (dy * step) / 6);
      finger('pointerup', from.x + dx, from.y + dy);
      return [pressed, $('touchGesturesOutput').textContent];
    },
    { from, dx, dy }
  );

test('a drag is told once, sideways or up and down', async () => {
  const at = await middle();
  assert.strictEqual((await swipe(at, 60, 10))[1], 'A drag sideways');
  assert.strictEqual((await swipe(at, 5, -40))[1], 'A drag up or down');
});

test('a tap, then a press and drag near it, is a drag right after a tap', async () => {
  const at = await middle();
  await touch('touchStart', [at]);
  await touch('touchEnd', []);
  // the press and drag in one task, so a busy machine does not make the press a hold
  const [pressed, told] = await swipe(at, 40, 0);
  assert.strictEqual(pressed, 'A double tap', 'the tap pressed the same element');
  assert.strictEqual(told, 'A drag sideways, right after a tap');
});

test("a double tap is told by afterTap, the browser's double-click after it blocked", async () => {
  const at = await middle();
  await touch('touchStart', [at]);
  await touch('touchEnd', []);
  await touch('touchStart', [at]);
  await touch('touchEnd', []);
  // the browser's dblclick, and the second tap's mousedown counted as a double-click's
  const prevented = await run(
    page,
    point =>
      [
        ['dblclick', 2],
        ['mousedown', 2]
      ].map(([type, detail]) => {
        const event = new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          detail,
          clientX: point.x,
          clientY: point.y
        });
        $('sampleTouchGesturesArea').dispatchEvent(event);
        return event.defaultPrevented;
      }),
    at
  );
  assert.deepStrictEqual([await said(), prevented], ['A double tap', [true, true]]);
});

test('a press long after a tap is no double tap, and its drag an ordinary one', async () => {
  const at = await middle();
  await touch('touchStart', [at]);
  await touch('touchEnd', []);
  await page.waitForTimeout(500); // past the sample's tapTime, 400
  await middle(); // (what the tap itself was said to be, cleared)
  const [pressed, told] = await swipe(at, 40, 0);
  assert.strictEqual(pressed, '');
  assert.strictEqual(told, 'A drag sideways');
});

test('a finger that moves, then stops, is no hold', async () => {
  const at = await middle();
  await touch('touchStart', [at]);
  for (let step = 1; step <= 4; step++)
    await touch('touchMove', [{ x: at.x + step * 10, y: at.y }]);
  await page.waitForTimeout(600); // past the sample's holdTime, 500
  assert.strictEqual(await said(), 'A drag sideways');
  await touch('touchEnd', []);
});

test('two fingers are a pinch, told with how far it spread, and hold nothing', async () => {
  const at = await middle();
  const a = { x: at.x - 20, y: at.y },
    b = { x: at.x + 20, y: at.y };
  await touch('touchStart', [a, b]);
  await touch('touchMove', [
    { x: a.x - 20, y: a.y },
    { x: b.x + 20, y: b.y }
  ]);
  assert.strictEqual(await said(), 'A pinch: ×2.00');
  await page.waitForTimeout(600);
  assert.strictEqual(await said(), 'A pinch: ×2.00', 'no hold');
  await touch('touchEnd', []);
  assert.strictEqual(await said(), 'The pinch ended');
});

test("the browser's long press is blocked while a finger is on the area", async () => {
  const at = await middle();
  await touch('touchStart', [at]);
  const prevented = await run(
    page,
    point => {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: point.x,
        clientY: point.y
      });
      $('sampleTouchGesturesArea').dispatchEvent(event);
      return event.defaultPrevented;
    },
    at
  );
  await touch('touchEnd', []);
  assert.strictEqual(prevented, true);
});

test('without an input, create is an error naming it', async () => {
  const message = await run(page, () => {
    try {
      touchGestures.create({ surface: $('sampleTouchGesturesArea'), touchAction: 'none' });
      return 'no error';
    } catch (error) {
      return error.message;
    }
  });
  assert.strictEqual(message, 'Touch gestures need holdTime, in milliseconds');
});
