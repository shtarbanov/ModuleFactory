/* The box selection module, on its sample on a touch screen: a finger's drag draws a box, the
   module having no touch rule of its own (a page that wants tap, then drag, asks the
   touchGestures module). */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page, touchScreen;
onSamplePage(
  ['./host/pageHelpers.js', './boxSelection/boxSelection.js'],
  async opened => {
    page = opened;
    touchScreen = await page.context().newCDPSession(page);
  },
  { size: { width: 900, height: 812 }, touch: true }
);

const touch = (type, point) =>
  touchScreen.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: point ? [{ x: point.x, y: point.y }] : []
  });
async function swipe(from, to) {
  await touch('touchStart', from);
  for (let step = 1; step <= 10; step++)
    await touch('touchMove', {
      x: from.x + ((to.x - from.x) * step) / 10,
      y: from.y + ((to.y - from.y) * step) / 10
    });
  await touch('touchEnd');
}
/* The sample drawing's top left and bottom right corners on the screen, inside (the top left far
   enough from the sample side panel's divider that the browser's touch adjustment keeps it off). */
const corners = () =>
  run(page, () => {
    const drawing = $('sampleBoxSelectionDrawing');
    drawing.scrollIntoView({ block: 'center' });
    const r = drawing.getBoundingClientRect();
    return {
      topLeft: { x: r.left + 24, y: r.top + 12 },
      bottomRight: { x: r.right - 4, y: r.bottom - 4 }
    };
  });
const said = () => run(page, () => $('boxSelectionOutput').textContent);

test("a finger dragged draws a box at once: which presses draw one is the page's", async () => {
  const { topLeft, bottomRight } = await corners();
  await swipe(topLeft, bottomRight);
  assert.strictEqual(await said(), 'Enclosing: circle, square, triangle, bar');
});
