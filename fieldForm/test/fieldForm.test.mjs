/* The field form module, on its sample: each kind of row shows a person's change at once and
   tells it, the slider tells each step, a value the host refuses is put back, setValue tells
   nothing, buttons and help buttons are told (a menu button looks like a menu's entry), sections
   and icons take their sizes (sectionGap, iconSize), icons' titles show under them when asked
   (titlesUnderIcons), aligned rows' controls line up, and missing inputs or rows are errors
   naming them. */
/* global testForm */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/pageHelpers.js', './fieldForm/fieldForm.js'], async opened => {
  page = opened;
});

/* A fresh form in the page (as testForm), with every change, press and help told into
   testForm.told; rows as given. */
const freshForm = rows =>
  run(
    page,
    rows => {
      document.getElementById('testForm')?.remove();
      const told = [];
      window.testForm = fieldForm.create({
        id: 'testForm',
        parent: document.body,
        hintAttribute: 'title',
        colors: {
          text: 'black',
          title: 'gray',
          mutedText: 'gray',
          line: 'silver',
          surface: 'white',
          selected: 'lavender',
          accent: 'blue',
          onAccent: 'white',
          danger: 'red'
        },
        font: '13px sans-serif',
        titleFont: '14px sans-serif',
        headingFont: '600 12px sans-serif',
        choiceFont: '500 13px sans-serif',
        buttonFont: '500 14px sans-serif',
        rowGap: 8,
        sectionGap: 20,
        alignedTitleWidth: 60,
        onChange: (name, value) => told.push(['change', name, value]),
        onPress: name => told.push(['press', name]),
        onHelp: name => told.push(['help', name])
      });
      testForm.told = told;
      testForm.show([{ heading: 'Test', line: false, rows }]);
    },
    rows
  );
const told = () => run(page, () => testForm.told);
const click = selector => page.click('#testForm ' + selector);

const ROWS = [
  {
    name: 'side',
    kind: 'choice',
    title: 'Side',
    place: 'below',
    value: 'left',
    help: 'Which side',
    choices: [
      { value: 'left', title: 'Left', icon: null },
      { value: 'right', title: 'Right', icon: null },
      { value: 'top', title: 'Top', icon: null, disabled: true }
    ]
  },
  {
    name: 'model',
    kind: 'radio',
    title: 'Model',
    place: 'below',
    value: 1,
    choices: [
      { value: 1, title: 'One' },
      { value: 2, title: 'Two' }
    ]
  },
  {
    name: 'size',
    kind: 'slider',
    title: 'Size',
    place: 'beside',
    value: 'S',
    steps: [
      { value: 'S', title: 'Small' },
      { value: 'L', title: 'Large' }
    ]
  },
  {
    name: 'flow',
    kind: 'number',
    title: 'Flow',
    place: 'below',
    value: 2,
    min: 0,
    max: null,
    step: 'any',
    unit: 'L/min'
  },
  { name: 'spheres', kind: 'toggle', title: 'Spheres', place: 'beside', value: false },
  { name: 'clear', kind: 'button', title: 'Clear', look: 'danger', icon: null }
];

test('a choice, a radio button and a switch show the change and tell it', async () => {
  await freshForm(ROWS);
  await click('.fieldFormChoice:nth-child(2)');
  await click('.fieldFormChoice:nth-child(2)'); // pressed again: no change to tell
  await click('.fieldFormRadio:nth-child(2) input');
  await click('.fieldFormToggle');
  assert.deepStrictEqual(await told(), [
    ['change', 'side', 'right'],
    ['change', 'model', 2],
    ['change', 'spheres', true]
  ]);
  assert.deepStrictEqual(
    await run(page, () => [
      [...document.querySelectorAll('#testForm .fieldFormChoice')].map(b =>
        b.getAttribute('aria-pressed')
      ),
      document.querySelector('#testForm .fieldFormChoice:nth-child(3)').disabled,
      testForm.shownValue('side'),
      testForm.shownValue('model'),
      testForm.shownValue('spheres')
    ]),
    [['false', 'true', 'false'], true, 'right', 2, true]
  );
});

test('the slider tells each step it moves to and shows its title', async () => {
  await freshForm(ROWS);
  const slider = page.locator('#testForm .fieldFormSlider input');
  const shown = () =>
    run(page, () => {
      const place = document.querySelector('#testForm .fieldFormSlider');
      return [
        place.querySelector('output').textContent,
        place.querySelector('input').getAttribute('aria-valuetext')
      ];
    });
  assert.deepStrictEqual(await shown(), ['Small', 'Small']);
  await slider.press('ArrowRight');
  assert.deepStrictEqual(await shown(), ['Large', 'Large']);
  await slider.press('ArrowRight');
  assert.deepStrictEqual(await told(), [['change', 'size', 'L']]);
});

test('a number is told as a number; an empty box shows its value again', async () => {
  await freshForm(ROWS);
  const box = page.locator('#testForm input[type=number]');
  await box.fill('7.5');
  await box.press('Enter');
  await box.fill('');
  await box.press('Enter');
  assert.deepStrictEqual(await told(), [['change', 'flow', 7.5]]);
  assert.strictEqual(await box.inputValue(), '7.5');
});

test('setValue shows a value without telling it; setNote replaces the note', async () => {
  await freshForm(ROWS);
  const shown = await run(page, () => {
    testForm.setValue('side', 'right');
    testForm.setValue('size', 'L');
    testForm.setValue('flow', 3);
    testForm.setValue('spheres', true);
    testForm.setNote('flow', '<b>Note</b>');
    const $form = selector => document.querySelector('#testForm ' + selector);
    return [
      $form('.fieldFormChoice[aria-pressed="true"]').textContent,
      $form('.fieldFormSlider output').textContent,
      $form('input[type=number]').value,
      $form('.fieldFormToggle').checked,
      [...document.querySelectorAll('#testForm .fieldFormNote')].map(note => note.innerHTML)[3],
      testForm.told.length
    ];
  });
  assert.deepStrictEqual(shown, ['Right', 'Large', '3', true, '<b>Note</b>', 0]);
});

test("a row placed after another is on its control's line, to its right, and works alone", async () => {
  await freshForm([ROWS[0], { ...ROWS[4], place: 'after' }, ROWS[5]]);
  await click('.fieldFormToggle');
  const shown = await run(page, () => {
    testForm.setValue('side', 'right');
    const $form = selector => document.querySelector('#testForm ' + selector),
      choices = $form('.fieldFormChoices').getBoundingClientRect(),
      after = $form('[data-name="spheres"]').getBoundingClientRect();
    return [
      after.left > choices.right,
      Math.abs(after.top + after.height / 2 - (choices.top + choices.height / 2)) < 2,
      $form('.fieldFormToggle').checked,
      testForm.shownValue('spheres')
    ];
  });
  assert.deepStrictEqual(shown, [true, true, true, true]);
  assert.deepStrictEqual(await told(), [['change', 'spheres', true]]);
  const error = await run(
    page,
    rows => {
      try {
        testForm.show([{ heading: null, line: false, rows: [{ ...rows[4], place: 'after' }] }]);
      } catch (error) {
        return error.message;
      }
    },
    ROWS
  );
  assert.strictEqual(error, 'Field form row spheres (after) needs a row before it, not a button');
});

test('a row placed in a column stands beside the rows before it, with those after it', async () => {
  // the choice and the switch under it; beside them, the number and the slider under it
  await freshForm([ROWS[0], ROWS[4], { ...ROWS[3], place: 'column' }, ROWS[2]]);
  const shown = await run(page, () => {
    const box = name =>
        document.querySelector('#testForm [data-name="' + name + '"]').getBoundingClientRect(),
      [side, spheres, flow, size] = ['side', 'spheres', 'flow', 'size'].map(box);
    return {
      columnBeside: flow.left > side.right && Math.abs(flow.top - side.top) < 2,
      switchUnderChoice: spheres.top >= side.bottom && spheres.left === side.left,
      sliderUnderNumber: size.top >= flow.bottom && size.left === flow.left
    };
  });
  assert.deepStrictEqual(shown, {
    columnBeside: true,
    switchUnderChoice: true,
    sliderUnderNumber: true
  });
  const error = await run(
    page,
    rows => {
      try {
        testForm.show([{ heading: null, line: false, rows: [{ ...rows[3], place: 'column' }] }]);
      } catch (error) {
        return error.message;
      }
    },
    ROWS
  );
  assert.strictEqual(error, 'Field form row flow (column) needs a row before it');
});

test('a section with no line is sectionGap below the one before; icons are iconSize', async () => {
  await freshForm([ROWS[4]]);
  const icon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/></svg>';
  const iconRow = iconSize => ({
    name: 'look',
    kind: 'choice',
    title: 'Look',
    place: 'below',
    value: 'a',
    iconSize,
    titlesUnderIcons: false,
    choices: [
      { value: 'a', title: 'A', icon },
      { value: 'b', title: 'B', icon }
    ]
  });
  const shown = await run(
    page,
    ([spheres, row]) => {
      testForm.show([
        { heading: null, line: false, rows: [spheres] },
        { heading: null, line: false, rows: [row] }
      ]);
      const [first, second] = document.querySelectorAll('#testForm .fieldFormSection');
      const svg = document.querySelector('#testForm .fieldFormChoice svg').getBoundingClientRect();
      return {
        gap: Math.round(second.getBoundingClientRect().top - first.getBoundingClientRect().bottom),
        icon: [svg.width, svg.height]
      };
    },
    [ROWS[4], iconRow(30)]
  );
  assert.deepStrictEqual(shown, { gap: 20, icon: [30, 30] });
  const error = await run(
    page,
    row => {
      try {
        testForm.show([{ heading: null, line: false, rows: [row] }]);
      } catch (error) {
        return error.message;
      }
    },
    iconRow(undefined)
  );
  assert.strictEqual(error, 'Field form row look needs iconSize, in pixels, for its icons');
});

test("with titlesUnderIcons, each icon's title shows under it, as in a right-click menu's row: no border, the chosen one on a wash", async () => {
  await freshForm([ROWS[4]]);
  const icon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/></svg>';
  const row = titlesUnderIcons => ({
    name: 'look',
    kind: 'choice',
    title: 'Look',
    place: 'below',
    value: 'a',
    iconSize: 22,
    titlesUnderIcons,
    choices: [
      { value: 'a', title: 'A', icon },
      { value: 'b', title: 'A much longer one', icon }
    ]
  });
  const shown = await run(
    page,
    rows => {
      const looks = rows.map(row => {
        testForm.show([{ heading: null, line: false, rows: [row] }]);
        const buttons = [...document.querySelectorAll('#testForm .fieldFormChoice')];
        return {
          titles: buttons.map(b => b.querySelector('.fieldFormChoiceTitle')?.textContent ?? null),
          names: buttons.map(b => b.getAttribute('aria-label')),
          under: buttons.every(b => {
            const title = b.querySelector('.fieldFormChoiceTitle');
            return (
              !title ||
              title.getBoundingClientRect().top >=
                b.querySelector('svg').getBoundingClientRect().bottom
            );
          }),
          borders: buttons.map(b => getComputedStyle(b).borderTopColor),
          chosenOutline: getComputedStyle(buttons[0]).boxShadow
        };
      });
      let error = '';
      try {
        testForm.show([
          { heading: null, line: false, rows: [{ ...rows[0], titlesUnderIcons: undefined }] }
        ]);
      } catch (thrown) {
        error = thrown.message;
      }
      return { looks, error };
    },
    [row(true), row(false)]
  );
  assert.deepStrictEqual(shown, {
    looks: [
      {
        titles: ['A', 'A much longer one'],
        names: ['A', 'A much longer one'],
        under: true,
        borders: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'],
        chosenOutline: 'none'
      },
      {
        titles: [null, null],
        names: ['A', 'A much longer one'],
        under: true, // icons only: outlined as before, the chosen one in accent
        borders: ['rgb(0, 0, 255)', 'rgb(192, 192, 192)'],
        chosenOutline: 'rgb(0, 0, 255) 0px 0px 0px 1px inset'
      }
    ],
    error: 'Field form row look needs titlesUnderIcons, true or false, for its icons'
  });
});

test('a button and a help button are told', async () => {
  await freshForm(ROWS);
  await click('.fieldFormButton');
  await click('.fieldFormHelp');
  assert.deepStrictEqual(await told(), [
    ['press', 'clear'],
    ['help', 'side']
  ]);
});

test('a help button goes after its title, or before it with helpBefore', async () => {
  const order = async rows => {
    await freshForm(rows);
    return run(page, () =>
      [...document.querySelector('#testForm .fieldFormTitle').children].map(e => e.tagName)
    );
  };
  assert.deepStrictEqual(await order(ROWS), ['SPAN', 'BUTTON']);
  assert.deepStrictEqual(await order([{ ...ROWS[0], helpBefore: true }, ...ROWS.slice(1)]), [
    'BUTTON',
    'SPAN'
  ]);
});

test('the sample refuses a flow out of range and puts it back', async () => {
  const box = page.locator('#sampleFieldForm input[type=number]');
  await box.fill('50');
  await box.press('Enter');
  assert.strictEqual(await box.inputValue(), '2');
  assert.match(
    await run(page, () => document.getElementById('fieldFormOutput').textContent),
    /refused/
  );
});

test('text choices are joined in a bar, the chosen one filled; icon choices stand apart', async () => {
  await freshForm(ROWS);
  const look = await run(page, () => {
    const styleOf = selector => getComputedStyle(document.querySelector(selector));
    const chosen = styleOf('#testForm .fieldFormChoice[aria-pressed="true"]');
    return {
      bar: document.querySelector('#testForm .fieldFormChoices').className,
      filled: [chosen.backgroundColor, chosen.color],
      joined: styleOf('#testForm .fieldFormChoice:nth-child(2)').marginLeft,
      icons: document.querySelector('#sampleFieldForm .fieldFormChoices').className,
      iconGap: styleOf('#sampleFieldForm .fieldFormChoices').columnGap
    };
  });
  assert.deepStrictEqual(look, {
    bar: 'fieldFormChoices joined',
    filled: ['rgb(0, 0, 255)', 'rgb(255, 255, 255)'],
    joined: '-1px',
    icons: 'fieldFormChoices apart titled',
    iconGap: '2px'
  });
});

test('a menu button is an entry: its icon and title, then › on the right, filled only when hovered or open; entries sit close', async () => {
  await freshForm([
    {
      name: 'more',
      kind: 'button',
      title: 'More',
      look: 'menu',
      icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>',
      iconSize: 18
    },
    { name: 'other', kind: 'button', title: 'Other', look: 'menu', icon: null }
  ]);
  const look = () =>
    run(page, () => {
      const [button, next] = document.querySelectorAll('#testForm .fieldFormButton'),
        style = getComputedStyle(button),
        icon = button.querySelector('svg').getBoundingClientRect();
      return {
        text: [...button.children].map(child => child.textContent),
        iconFirst: button.firstElementChild.firstElementChild.tagName,
        iconSize: [icon.width, icon.height],
        nextIcon: !!next.querySelector('svg'),
        gap: next.getBoundingClientRect().top - button.getBoundingClientRect().bottom,
        arrowHidden: button.lastElementChild.getAttribute('aria-hidden'),
        border: style.borderTopWidth,
        fill: style.backgroundColor
      };
    });
  assert.deepStrictEqual(await look(), {
    text: ['More', '›'],
    iconFirst: 'svg',
    iconSize: [18, 18],
    nextIcon: false,
    gap: 2,
    arrowHidden: 'true',
    border: '0px',
    fill: 'rgba(0, 0, 0, 0)'
  });
  // the host marks it open while its menu is
  await run(page, () =>
    document.querySelector('#testForm .fieldFormButton').setAttribute('aria-expanded', 'true')
  );
  assert.strictEqual((await look()).fill, 'rgb(230, 230, 250)', 'the selected color');
  await click('[data-name="more"] .fieldFormButton');
  assert.deepStrictEqual(await told(), [['press', 'more']]);
});

test("titles take the host's color, rows its gap, and a line is drawn only where asked", async () => {
  await run(
    page,
    rows =>
      testForm.show([
        { heading: null, line: false, rows: [rows[0], rows[1]] },
        { heading: null, line: true, rows: [rows[5]] }
      ]),
    ROWS
  );
  const look = await run(page, () => {
    const sections = document.querySelectorAll('#testForm .fieldFormSection');
    return {
      title: getComputedStyle(document.querySelector('#testForm .fieldFormTitle')).color,
      gap: getComputedStyle(document.querySelectorAll('#testForm .fieldFormRow')[1]).marginTop,
      lines: [...sections].map(section => getComputedStyle(section).borderTopStyle)
    };
  });
  assert.deepStrictEqual(look, {
    title: 'rgb(128, 128, 128)',
    gap: '8px',
    lines: ['none', 'solid']
  });
});

test("aligned rows' controls start at the same place, alignedTitleWidth from their left", async () => {
  await freshForm([
    { ...ROWS[2], place: 'aligned' },
    { ...ROWS[4], place: 'aligned', title: 'A longer title' }
  ]);
  const shown = await run(page, () => {
    const box = selector => document.querySelector('#testForm ' + selector).getBoundingClientRect(),
      row = box('[data-name="size"]'),
      slider = box('[data-name="size"] .fieldFormSlider'),
      toggle = box('[data-name="spheres"] .fieldFormToggle');
    return {
      slider: Math.round(slider.left - row.left),
      toggle: Math.round(toggle.left - row.left)
    };
  });
  // the title's 60 pixels, then the 8-pixel gap
  assert.deepStrictEqual(shown, { slider: 68, toggle: 68 });
});

test('a missing input or a wrong row is an error naming it', async () => {
  const errors = await run(
    page,
    rows => {
      const message = make => {
        try {
          make();
          return 'no error';
        } catch (error) {
          return error.message;
        }
      };
      const form = testForm;
      return [
        message(() => fieldForm.create({ id: 'x', parent: document.body })),
        message(() =>
          form.show([{ heading: null, line: false, rows: [{ ...rows[0], place: 'left' }] }])
        ),
        message(() => form.show([{ heading: null, line: false, rows: [rows[0], rows[0]] }])),
        message(() =>
          form.show([{ heading: null, line: false, rows: [{ ...rows[3], value: '2' }] }])
        ),
        message(() => form.setValue('nothing', 1)),
        message(() => form.show([{ heading: null, rows: [] }])),
        message(() =>
          form.show([
            {
              heading: null,
              line: false,
              rows: [
                {
                  ...rows[0],
                  choices: [rows[0].choices[0], { ...rows[0].choices[1], icon: '<svg/>' }]
                }
              ]
            }
          ])
        ),
        message(() =>
          form.show([
            {
              heading: null,
              line: false,
              rows: [{ name: 'more', kind: 'button', title: 'More', look: 'menu' }]
            }
          ])
        ),
        message(() =>
          form.show([
            {
              heading: null,
              line: false,
              rows: [{ name: 'more', kind: 'button', title: 'More', look: 'menu', icon: '<svg/>' }]
            }
          ])
        )
      ];
    },
    ROWS
  );
  assert.deepStrictEqual(errors, [
    'A field form needs hintAttribute, a text',
    "Field form row side needs place, 'beside', 'aligned', 'below', 'after' or 'column'",
    'Field form row side needs a name of its own',
    'Field form row flow needs value, a number',
    'The field form has no row nothing',
    'A field form section needs line, true or false',
    'Field form row side needs icons on every choice or none',
    'Field form row more needs icon, SVG markup or null',
    'Field form row more needs iconSize, in pixels, for its icon'
  ]);
});
