/* The card gallery module, on its sample: the arrow keys move among the cards, as they are laid
   out, and Enter opens the one picked. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleCardsForCardGallery.js'], async opened => {
  page = opened;
});

test('the arrow keys move the pick; Enter opens it', async () => {
  const columns = await run(
    page,
    () => getComputedStyle(sampleCardGallery.element).gridTemplateColumns.split(' ').length
  );
  const all = await run(page, () => SAMPLE_GALLERY_CARDS.map(card => card.key));
  // a press on its heading gives the sample the keys
  await page.focus('#sampleCardGallery .cardGalleryCard');
  const picks = [];
  for (const key of ['Right', 'Right', 'Down', 'Left', 'Up', 'Up']) {
    await page.keyboard.press('Arrow' + key);
    picks.push(await run(page, () => sampleCardGallery.picked()));
  }
  assert.deepStrictEqual(picks, [
    all[0], // the first arrow picks the first card
    all[1],
    all[1 + columns],
    all[columns],
    all[0],
    all[0] // up from the top row stays put
  ]);
  await page.keyboard.press('Enter');
  assert.strictEqual(await page.textContent('#cardGalleryOutput'), 'Opened ' + all[0]);
});
