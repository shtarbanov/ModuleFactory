/* The keyboard shortcuts module, on the page: which keys a person changed, kept from before,
   still fit a table, starting with them, and telling and putting back the changed ones. */
/* global testTable */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./keyboardShortcuts/keyboardShortcuts.js'], async opened => {
  page = opened;
  await run(page, () => {
    window.testTable = [
      ['turn', ['R']],
      ['flip', ['F']],
      ['copyIt', ['Ctrl+D', 'Ctrl+J']],
      ['leave', ['Esc'], false]
    ].map(([name, keys, editable = true]) => ({
      name,
      keys,
      description: name,
      run: () => {},
      release: null,
      everywhere: false,
      editable,
      areas: null
    }));
  });
});

/* What keysThatFit says of `kept`: the keys that fit and the shortcuts dropped. */
const fitting = kept =>
  run(
    page,
    kept => {
      const { keys, dropped, shortcuts } = keyboardShortcuts.keysThatFit(testTable, kept);
      // the table it gives has those keys, and the table's own for the rest
      const tableAgrees = shortcuts.every(
        (s, i) => s.keys.join() === (keys[s.name] || testTable[i].keys).join()
      );
      return { keys, dropped, tableAgrees };
    },
    kept
  );

test('kept keys that fit are all given, two swapped ones too', async () => {
  for (const kept of [
    { turn: ['Q'], copyIt: ['Ctrl+U', 'G'] },
    { turn: ['F'], flip: ['R'] }
  ])
    assert.deepStrictEqual(await fitting(kept), { keys: kept, dropped: [], tableAgrees: true });
});

test('as few kept keys as it can are dropped: those another shortcut has, or not written as keys', async () => {
  // a key of another shortcut
  assert.deepStrictEqual(await fitting({ turn: ['F'], copyIt: ['Ctrl+U'] }), {
    keys: { copyIt: ['Ctrl+U'] },
    dropped: ['turn'],
    tableAgrees: true
  });
  // one shortcut that can't change, and two wrong in other ways
  assert.deepStrictEqual(await fitting({ turn: ['Esc'], flip: 'G', copyIt: ['Foo+U'] }), {
    keys: {},
    dropped: ['turn', 'flip', 'copyIt'],
    tableAgrees: true
  });
  // two wrong: the third stays
  assert.deepStrictEqual(await fitting({ turn: [], flip: [7], copyIt: ['Ctrl+U'] }), {
    keys: { copyIt: ['Ctrl+U'] },
    dropped: ['turn', 'flip'],
    tableAgrees: true
  });
});

test('damaged data, names not in the table and shortcuts that can not change count for nothing', async () => {
  for (const kept of [null, 'R', 3, true, [['turn', ['Q']]], {}, { gone: ['Q'], leave: ['Q'] }])
    assert.deepStrictEqual(
      await fitting(kept),
      { keys: {}, dropped: [], tableAgrees: true },
      JSON.stringify(kept)
    );
});

test("started with changed keys, it tells those changed and puts the table's back", async () => {
  const seen = await run(page, () => {
    const make = changedKeys =>
      keyboardShortcuts.create({
        shortcuts: testTable,
        changedKeys,
        typingFields: 'input',
        commandKeyFields: '',
        commandKeyText: 'Ctrl',
        onRun: () => {}
      });
    const shortcuts = make({ turn: ['Q'] }),
      started = [shortcuts.keysOf('turn'), shortcuts.changedKeys()];
    shortcuts.setKeys({ turn: ['R'], flip: ['G'] });
    const changed = shortcuts.changedKeys();
    shortcuts.resetKeys();
    const reset = [shortcuts.keysOf('flip'), shortcuts.keysOf('copyIt'), shortcuts.changedKeys()];
    const refused = [{ turn: ['F'] }, { leave: ['Q'] }, undefined].map(keys => {
      try {
        make(keys);
        return 'made';
      } catch (error) {
        return error.message;
      }
    });
    return { started, changed, reset, refused, table: testTable.map(s => s.keys.join()) };
  });
  assert.deepStrictEqual(seen.started, [['Q'], { turn: ['Q'] }]);
  assert.deepStrictEqual(seen.changed, { flip: ['G'] }, 'the key put back is not a change');
  assert.deepStrictEqual(seen.reset, [['F'], ['Ctrl+D', 'Ctrl+J'], {}]);
  assert.match(seen.refused[0], /F is a key of both/);
  assert.match(seen.refused[1], /not editable/);
  assert.match(seen.refused[2], /need changedKeys/);
  assert.deepStrictEqual(
    seen.table,
    ['R', 'F', 'Ctrl+D,Ctrl+J', 'Esc'],
    "the page's table as it was"
  );
});

test('keyOf reads the keys pressed as a shortcut writes them', async () => {
  const keys = await run(page, () =>
    [
      { key: 'r' },
      { key: 'R', shiftKey: true },
      { key: 'z', ctrlKey: true, shiftKey: true },
      { key: 'z', metaKey: true },
      { key: ' ' },
      { key: 'Delete' },
      { key: 'Escape' },
      { key: 'ArrowUp', altKey: true },
      { key: '+', ctrlKey: true },
      { key: 'F2' },
      { key: 'Shift', shiftKey: true },
      { key: 'Control', ctrlKey: true },
      // a letter or digit key typing something else: the letter or digit on the key
      { key: '®', code: 'KeyR', altKey: true },
      { key: '!', code: 'Digit1', shiftKey: true },
      { key: 'Dead', code: 'KeyE', altKey: true },
      { key: 'ф', code: 'KeyA' },
      { key: 'Dead', code: 'Quote' }
    ].map(init => keyboardShortcuts.keyOf(new KeyboardEvent('keydown', init)))
  );
  assert.deepStrictEqual(keys, [
    'R',
    'Shift+R',
    'Ctrl+Shift+Z',
    'Ctrl+Z',
    'Space',
    'Del',
    'Esc',
    'Alt+Up',
    'Ctrl+Plus',
    'F2',
    null,
    null,
    'Alt+R',
    'Shift+1',
    'Alt+E',
    'A',
    null
  ]);
});

test("a key another shortcut has, or a shortcut that can't change, is refused; given a key the browser uses, it runs and the browser does nothing more", async () => {
  const seen = await run(page, () => {
    const ran = [],
      shortcuts = keyboardShortcuts.create({
        shortcuts: testTable,
        changedKeys: {},
        typingFields: 'input',
        commandKeyFields: '',
        commandKeyText: 'Ctrl',
        onRun: name => ran.push(name)
      });
    const refused = [{ turn: ['F'] }, { leave: ['Q'] }, { flip: ['Ctrl+Nope+K'] }].map(keys => {
      try {
        shortcuts.setKeys(keys);
        return 'set';
      } catch (error) {
        return error.message;
      }
    });
    const clashes = [shortcuts.clashOf('turn', 'F'), shortcuts.clashOf('turn', 'R')],
      kept = ['turn', 'flip'].map(name => shortcuts.textFor(name));
    shortcuts.setKeys({ turn: ['Ctrl+R'], flip: ['F5'] });
    const prevented = [{ key: 'r', ctrlKey: true }, { key: 'F5' }, { key: 'F6' }].map(init => {
      const event = new KeyboardEvent('keydown', { ...init, cancelable: true });
      shortcuts.keydown(event, null);
      return event.defaultPrevented;
    });
    return { refused, clashes, kept, prevented, ran };
  });
  assert.match(seen.refused[0], /F is a key of both/);
  assert.match(seen.refused[1], /not editable/);
  assert.match(seen.refused[2], /not a key/);
  assert.deepStrictEqual(
    [seen.clashes, seen.kept],
    [
      ['flip', null],
      ['R', 'F']
    ]
  );
  assert.deepStrictEqual(
    [seen.prevented, seen.ran],
    [
      [true, true, false],
      ['turn', 'flip']
    ]
  );
});
