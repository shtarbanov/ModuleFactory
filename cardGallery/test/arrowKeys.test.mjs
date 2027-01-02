/* The card gallery module, on its sample: the arrow keys move among the cards, as they are laid
   out, Home and End to the first and last, each scrolled into view, and Enter opens the one picked. */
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

test('End picks the last card and Home the first, scrolled into view', async () => {
  await page.setViewportSize({ width: 1200, height: 260 });
  await page.focus('#sampleCardGallery .cardGalleryCard');
  const places = [];
  for (const key of ['Home', 'End', 'Home']) {
    await page.keyboard.press(key);
    places.push(
      await run(page, () => {
        const cards = [...sampleCardGallery.element.querySelectorAll('.cardGalleryCard')],
          at = SAMPLE_GALLERY_CARDS.findIndex(card => card.key === sampleCardGallery.picked()),
          r = cards[at].getBoundingClientRect();
        return [at, r.top >= -1 && r.bottom <= innerHeight + 1];
      })
    );
  }
  const last = await run(page, () => SAMPLE_GALLERY_CARDS.length - 1);
  assert.deepStrictEqual(places, [
    [0, true],
    [last, true],
    [0, true]
  ]);
});
