/* The window beside a button module, on the page: the detach button of the page's sample showing
   what pressing it does, however the window was detached or attached, and the detach buttons it
   refuses; what opened a window marked as open (aria-expanded) while it is. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  ['./host/_sampleContentForScheduleEditorWindowBeside.js', './windowBeside/windowBeside.js'],
  async opened => {
    page = opened;
  }
);

test('the detach button shows what pressing it does, pressed, told to or closed', async () => {
  const seen = await run(page, () => {
    const w = scheduleEditorWindow,
      button = w.button('detach'),
      icons = new Set(),
      state = () => {
        icons.add(button.innerHTML);
        return [w.isDetached(), button.getAttribute('aria-label')];
      },
      open = () => w.open(() => document.getElementById('openWindow'));
    open();
    const states = { opened: state() };
    button.click();
    states.pressed = state();
    button.click();
    states.pressedAgain = state();
    w.detach();
    states.detached = state();
    w.close();
    open();
    states.openedAgain = state();
    w.close();
    return { states, icons: icons.size };
  });
  const beside = [false, 'Keep open and movable'],
    detached = [true, 'Put back beside its button'];
  assert.deepStrictEqual(seen.states, {
    opened: beside,
    pressed: detached,
    pressedAgain: beside,
    detached,
    openedAgain: beside
  });
  assert.strictEqual(seen.icons, 2, 'an icon for each');
});

test('while a window is open what it is beside is marked as open, then as it was before', async () => {
  const seen = await run(page, () => {
    const w = scheduleEditorWindow,
      box = document.createElement('div');
    box.innerHTML =
      '<button id="plain">A</button><button id="closed" aria-expanded="false">B</button>' +
      '<div id="row"><span>C</span><button id="inRow">D</button></div><div id="noButton">E</div>';
    document.body.append(box);
    const by = id => () => document.getElementById(id),
      marks = () =>
        ['plain', 'closed', 'row', 'inRow', 'noButton'].map(id =>
          by(id)().getAttribute('aria-expanded')
        ),
      states = {};
    for (const id of ['plain', 'closed', 'row', 'noButton']) {
      w.open(by(id));
      states[id] = marks();
    }
    w.open(by('plain'));
    w.detach();
    states.detached = marks();
    // a detached window stays as it is, now another's
    w.open(by('closed'));
    states.detachedMoved = marks();
    w.close();
    states.afterClose = marks();
    box.remove();
    return states;
  });
  assert.deepStrictEqual(seen, {
    plain: ['true', 'false', null, null, null],
    closed: [null, 'true', null, null, null],
    row: [null, 'false', null, 'true', null],
    noButton: [null, 'false', null, null, null],
    detached: ['true', 'false', null, null, null],
    detachedMoved: [null, 'true', null, null, null],
    afterClose: [null, 'false', null, null, null]
  });
});

test('a detach button without both looks, or a second one, is an error', async () => {
  const errors = await run(page, () => {
    const look = { label: 'A', icon: '<i></i>', hint: 'A' },
      whole = { name: 'detach', detach: look, attach: look };
    return [[{ name: 'detach', detach: look }], [whole, { ...whole, name: 'other' }]].map(
      buttons => {
        try {
          windowBeside.create({
            id: 'testWindow',
            parent: document.body,
            placement: 'side',
            coverWidth: null,
            title: 'Test',
            showTitle: true,
            buttons,
            hintAttribute: 'title',
            resizeLabel: 'Resize',
            resizeHint: 'Resize',
            titleFont: '14px sans-serif'
          });
          return 'made';
        } catch (error) {
          return error.message;
        }
      }
    );
  });
  assert.match(errors[0], /needs a detach button with detach and attach/);
  assert.match(errors[1], /needs one detach button at most/);
});
