/* The saved data editor module, on its sample: JSON that does not parse is marked and told, and
   neededWidth() is as wide as its longest line. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleItemsForSavedDataEditor.js'], async opened => {
  page = opened;
});

const item = key => `#sampleSavedDataEditor [data-key="${key}"]`;

test('JSON that does not parse is marked and told to the host, until it is put back', async () => {
  const box = page.locator(item('sample-drawing') + ' textarea'),
    before = await box.inputValue(),
    problem = () => page.textContent(item('sample-drawing') + ' .savedDataEditorProblem'),
    invalid = () => run(page, () => sampleSavedDataEditor.invalid().length);
  await box.fill('{"shapes": [');
  assert.match(await problem(), /^Not valid JSON/);
  assert.strictEqual(await invalid(), 1);
  assert.strictEqual(await page.textContent('#savedDataEditorOutput'), '1 changed, not valid JSON');
  await box.fill(before);
  assert.deepStrictEqual([await problem(), await invalid()], ['', 0]);
  assert.strictEqual(await page.textContent('#savedDataEditorOutput'), 'Nothing changed');
});

test('neededWidth() is as wide as its longest line: wider with a long one, none scrolled sideways at it', async () => {
  /* The width the editor says it needs (neededWidth), and the boxes that scroll sideways at it, with a drawing of this name. */
  const withName = name =>
    run(
      page,
      name => {
        const { element } = sampleSavedDataEditor,
          parent = element.parentElement,
          box = document.createElement('div');
        box.style.cssText = 'position: fixed; top: 0; left: 0; ';
        document.body.append(box);
        box.append(element);
        sampleSavedDataEditor.show([
          { ...SAMPLE_SAVED_ITEMS[0], value: JSON.stringify({ name }) },
          ...SAMPLE_SAVED_ITEMS.slice(1)
        ]);
        const width = sampleSavedDataEditor.neededWidth();
        box.style.width = width + 'px';
        const shown = {
          width,
          sideways: [...element.querySelectorAll('textarea')].filter(
            each => each.scrollWidth > each.clientWidth
          ).length
        };
        parent.append(element);
        box.remove();
        return shown;
      },
      name
    );
  const short = await withName('Short'),
    long = await withName(
      'A name long enough to need a wider editor than any of the others do'.repeat(2)
    );
  assert.deepStrictEqual([short.sideways, long.sideways], [0, 0]);
  assert.ok(long.width > short.width + 100, short.width + ' then ' + long.width);
});
