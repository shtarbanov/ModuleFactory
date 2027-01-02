/* The symbol preview module, on its sample: going through a picture's stages, and where it rests
   when stopped. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForSymbolPreview.js'], async opened => {
  page = opened;
});

const label = () => page.textContent('#sampleSymbolPreviewArea .symbolPreviewLabel');
/* The label with the drawing's own clock moved there, and a frame drawn. */
async function labelAt(seconds) {
  await run(
    page,
    seconds =>
      new Promise(resolve => {
        document
          .querySelector('#sampleSymbolPreviewArea .symbolPreview > svg')
          .setCurrentTime(seconds);
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
    seconds
  );
  return label();
}
const pressPlay = () => page.click('#sampleSymbolPreviewArea .symbolPreviewButton');
const said = () => page.textContent('#symbolPreviewOutput');

test('it goes through the stages; stopped, it rests at the resting stage, and says so', async () => {
  await page.click('[data-picture="lamp"]');
  assert.deepStrictEqual([await labelAt(0.5), await labelAt(2)], ['On', 'Off']);
  await labelAt(0.5);
  await pressPlay();
  assert.deepStrictEqual([await label(), await said()], ['Off', 'Shows the lamp, stopped.']);
  await pressPlay();
  assert.strictEqual(await said(), 'Shows the lamp, playing.');
});

test('with no resting stage, stopped it stays where it was', async () => {
  await page.click('[data-picture="tank"]');
  assert.deepStrictEqual(
    [await labelAt(0.5), await labelAt(2.5), await labelAt(4), await labelAt(5.5)],
    ['Filling', 'Full', 'Emptying', 'Empty']
  );
  await labelAt(1);
  await pressPlay();
  const stopped = await label();
  await pressPlay();
  assert.match(stopped, /^[4-6]\d% full$/);
});
