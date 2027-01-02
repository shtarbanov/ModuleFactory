/* The box selection module, on its sample, with the mouse: which box encloses and which crosses,
   and the box taken away by the page. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForBoxSelection.js', './host/pageHelpers.js'], async opened => {
  page = opened;
  await run(page, () =>
    document.getElementById('sampleBoxSelectionDrawing').scrollIntoView({ block: 'center' })
  );
});

/* Presses at a point of the drawing and drags to another, the button still held. */
async function press(from, to) {
  const [start, end] = await run(
    page,
    points =>
      points.map(([x, y]) => {
        const at = new DOMPoint(x, y).matrixTransform(sampleSelectionDrawing.getScreenCTM());
        return [at.x, at.y];
      }),
    [from, to]
  );
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(...end, { steps: 6 });
}
const look = () =>
  run(page, () => {
    const box = document.querySelector('#sampleBoxSelectionLayer .boxSelection');
    return { shown: box.style.display !== 'none', crossing: box.classList.contains('crossing') };
  });
const marked = () =>
  run(page, () =>
    [...sampleSelectionDrawing.querySelectorAll('.selected')].map(shape => shape.dataset.shape)
  );

test('dragged rightwards the box encloses; leftwards it is dashed and crosses', async () => {
  for (const [from, to, crossing, shapes] of [
    [[10, 10], [150, 100], false, ['circle']],
    [[150, 100], [10, 10], true, ['circle', 'square']]
  ]) {
    await press(from, to);
    assert.deepStrictEqual(await look(), { shown: true, crossing });
    await page.mouse.up();
    assert.deepStrictEqual([(await look()).shown, await marked()], [false, shapes]);
  }
});

test('cancel() takes the box away: moved on and let go, it selects nothing more', async () => {
  await press([10, 10], [150, 100]);
  const before = await page.textContent('#boxSelectionOutput');
  await run(page, () => sampleBoxSelection.cancel());
  const after = await look();
  await page.mouse.move(5, 5);
  await page.mouse.up();
  assert.deepStrictEqual(
    [after.shown, await run(page, () => sampleBoxSelection.isActive())],
    [false, false]
  );
  assert.strictEqual(await page.textContent('#boxSelectionOutput'), before);
});
