/* The color picker module, on its sample: the arrow keys moving among its swatches, the one in
   use ringed, other colors shown once, and the colors tried in the browser's own picker, told as
   they are tried. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  ['./colorPicker/colorPicker.js', './host/_sampleOptionsForColorPicker.js'],
  async opened => {
    page = opened;
  }
);

/* Shows the sample's picker for a use that notes what it is told, in window.told. */
const show = (inUse, others) =>
  run(
    page,
    ([inUse, others]) => {
      const told = (window.told = []);
      sampleColors.show({
        inUse,
        usualColor: 'rgb(9, 9, 9)',
        others,
        startColor: 'rgb(16, 32, 48)',
        onChoose: color => told.push(['chose', color]),
        onOther: () => told.push(['other']),
        onTry: color => told.push(['try', color]),
        onTried: () => told.push(['tried'])
      });
    },
    [inUse, others]
  );
const told = () => run(page, () => window.told);
const ringed = () =>
  run(page, () =>
    [...sampleColors.element.querySelectorAll('[aria-checked="true"]')].map(b => b.dataset.color)
  );

test('the arrow keys move along the lines and from line to line; Enter chooses, ringing it', async () => {
  await show('#1240E0', []);
  assert.deepStrictEqual(await ringed(), ['#1240e0'], 'however it is written');
  await page.focus('#sampleColorPicker [data-color="#1240e0"]');
  const moves = [];
  for (const key of ['Right', 'Down', 'Down', 'Down', 'Down', 'Right', 'Left', 'Up']) {
    await page.keyboard.press('Arrow' + key);
    moves.push(
      await run(
        page,
        () =>
          document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent
      )
    );
  }
  assert.deepStrictEqual(moves, [
    'Green',
    'Light green',
    'Gray',
    'Default',
    'Custom…',
    'Blue',
    'Custom…',
    'Default'
  ]);
  await page.keyboard.press('Enter');
  assert.deepStrictEqual([await told(), await ringed()], [[['chose', 'usual']], ['usual']]);
});

test('other colors are shown once, and not those in the grid; shown again alike, no swatch is replaced', async () => {
  const others = ['#ABCDEF', '#abcdef', '#ffffff', '#123456'];
  await show('#abcdef', others);
  const shown = await run(page, () => {
    window.firstSwatch = sampleColors.element.querySelector('button');
    return [...sampleColors.element.querySelectorAll('.colorPickerOthers span ~ [data-color]')].map(
      b => b.dataset.color
    );
  });
  await show('#123456', others);
  const isSame = await run(
    page,
    () => window.firstSwatch === sampleColors.element.querySelector('button')
  );
  assert.deepStrictEqual([shown, isSame], [['#ABCDEF', '#123456'], true]);
  assert.deepStrictEqual(await ringed(), ['#123456']);
});

test("+ opens the browser's picker on the start color; the color tried last is told once a frame, null back on the start color, and its closing", async () => {
  await show(null, []);
  await page.click('#sampleColorPicker .colorPickerOther');
  const startedOn = await run(page, async () => {
    const input = document.getElementById('sampleColorPickerInput'),
      start = input.value;
    const tryColors = colors => {
      for (const color of colors) {
        input.value = color;
        input.dispatchEvent(new Event('input'));
      }
    };
    const nextFrame = () => new Promise(done => requestAnimationFrame(done));
    tryColors(['#010101', '#020202', '#112233']);
    await nextFrame();
    tryColors(['#030303', start]);
    await nextFrame();
    // the last one is told as it closes, without waiting for the frame
    tryColors(['#040404', '#445566']);
    input.dispatchEvent(new Event('change'));
    return start;
  });
  assert.strictEqual(startedOn, '#102030');
  assert.deepStrictEqual(await told(), [
    ['other'],
    ['try', '#112233'],
    ['try', null],
    ['try', '#445566'],
    ['tried']
  ]);
});

test('Default chooses the usual color, ringed when in use; without one there is no such button', async () => {
  await show('usual', []);
  assert.deepStrictEqual(await ringed(), ['usual']);
  await show('#1240e0', []);
  await page.click('#sampleColorPicker .colorPickerUsual');
  assert.deepStrictEqual([await told(), await ringed()], [[['chose', 'usual']], ['usual']]);
  const shown = await run(page, () => {
    sampleColors.show({
      inUse: null,
      usualColor: null,
      others: [],
      startColor: 'red',
      onChoose() {},
      onOther() {},
      onTry() {},
      onTried() {}
    });
    return !!sampleColors.element.querySelector('.colorPickerUsual');
  });
  assert.strictEqual(shown, false);
});

test('without an input, create and show are errors naming it', async () => {
  const messages = await run(page, () => {
    const errorOf = call => {
      try {
        call();
        return '';
      } catch (error) {
        return error.message;
      }
    };
    return [
      errorOf(() => colorPicker.create({})),
      errorOf(() => sampleColors.show({ inUse: null }))
    ];
  });
  assert.match(messages[0], /A color picker needs id/);
  assert.match(messages[1], /colorPicker\.show\(\) needs usualColor/);
});
