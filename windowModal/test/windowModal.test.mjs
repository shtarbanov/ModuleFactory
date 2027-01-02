/* The modal window module, on its sample: closed by its close button or a press on the dimmed page;
   what does not fit on the screen scrolling inside it;
   on a narrow page its buttons on one line under the note, and at the top when there is none. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleContentForMessageWindowModal.js'], async opened => {
  page = opened;
});

const open = () => run(page, () => sampleModal.open());
const isOpen = () => page.locator('#sampleModal').isVisible();
/* The tallest of the footer's buttons, and how far under the footer's top they start. */
const footer = () =>
  run(page, () => {
    const element = document.querySelector('#sampleModal .windowModalFooter'),
      heights = [...element.querySelectorAll('.windowModalButton')].map(b => b.offsetHeight);
    return {
      tallestButton: Math.max(...heights),
      buttonsFromTop:
        element.querySelector('.windowModalButtons').getBoundingClientRect().top -
        element.getBoundingClientRect().top
    };
  });

test('the close button and a press on the dimmed page close it', async () => {
  await open();
  await page.click('#sampleModal .windowModalClose');
  assert.strictEqual(await isOpen(), false, 'the close button');
  await open();
  await page.mouse.click(5, 5);
  assert.strictEqual(await isOpen(), false, 'a press on the dimmed page');
});

test('what does not fit on the screen scrolls inside it, the window and its buttons staying in view', async () => {
  const shown = await run(page, () => {
    const more = document.createElement('div');
    more.style.height = '3000px';
    sampleModal.body.append(more);
    sampleModal.open();
    const box = selector => document.querySelector(selector).getBoundingClientRect(),
      { body } = sampleModal,
      result = {
        onScreen: box('#sampleModal').top >= 0 && box('#sampleModal').bottom <= innerHeight,
        buttons: box('#sampleModal .windowModalButtons').bottom <= innerHeight,
        scrolls: body.scrollHeight > body.clientHeight
      };
    more.remove();
    return result;
  });
  await page.keyboard.press('Escape');
  assert.deepStrictEqual(shown, { onScreen: true, buttons: true, scrolls: true });
});

test('on a narrow page the buttons stay on one line, a note going above them', async () => {
  await page.setViewportSize({ width: 375, height: 812 });
  await run(page, () =>
    sampleModal.setNote('A note too long for the line its buttons are on, on a page this narrow.')
  );
  await open();
  const { tallestButton, buttonsFromTop } = await footer();
  assert.ok(tallestButton < 40, 'buttons ' + tallestButton + ' px high');
  assert.ok(buttonsFromTop > 20, 'the note is above them');
  await page.keyboard.press('Escape');
});

test('on a narrow page a footer with no note has its buttons at the top, no empty line above them', async () => {
  await page.setViewportSize({ width: 375, height: 812 });
  await run(page, () => sampleModal.setNote(''));
  await open();
  const { buttonsFromTop } = await footer();
  assert.ok(buttonsFromTop < 20, 'buttons ' + buttonsFromTop + ' px below the top');
  await page.keyboard.press('Escape');
});
