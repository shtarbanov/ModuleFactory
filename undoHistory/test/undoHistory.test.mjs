/* The undo history module, alone in Node: steps undone and redone in order, a save forgetting
   what could be redone, the limit, a run of saves with one label as one step, one thing's own
   undo, cancel, clear, and the options it refuses. */
import assert from 'node:assert';
import test from 'node:test';
import { undoHistory } from '../undoHistory.js';

/* A history of a text (doc.text), and a change that saves first, as a host does. */
const made = async (changed = {}) => {
  const doc = { text: '' };
  const history = undoHistory.create({
    limit: 10,
    noteLimit: 3,
    read: () => doc.text,
    write: text => (doc.text = text),
    ...changed
  });
  const change = (text, label = null) => {
    history.save(label);
    doc.text = text;
  };
  return { doc, history, change };
};

test('steps are undone and redone in order; a new save forgets what could be redone', async () => {
  const { doc, history, change } = await made();
  change('a');
  change('ab');
  assert.deepStrictEqual(
    [history.undo(), doc.text, history.undo(), doc.text],
    [true, 'a', true, '']
  );
  assert.deepStrictEqual(
    [history.undo(), history.canUndo(), history.canRedo()],
    [false, false, true]
  );
  assert.deepStrictEqual([history.redo(), doc.text], [true, 'a']);
  change('ax');
  assert.deepStrictEqual([history.canRedo(), history.redo(), doc.text], [false, false, 'ax']);
});

test('past the limit the oldest step is dropped', async () => {
  const { doc, history, change } = await made({ limit: 2 });
  change('1');
  change('2');
  change('3');
  while (history.undo());
  assert.strictEqual(doc.text, '1');
});

test('saves with one label in a row are one step; anything between ends the run', async () => {
  const { doc, history, change } = await made();
  change('a', 'typing');
  change('ab', 'typing');
  change('AB');
  change('ABc', 'typing');
  change('ABcd', 'typing');
  history.undo();
  assert.strictEqual(doc.text, 'AB');
  history.undo();
  assert.strictEqual(doc.text, 'ab');
  history.undo();
  assert.strictEqual(doc.text, '');
  // undo ends a run too: the next save with the label is a step of its own
  history.redo();
  change('abz', 'typing');
  history.undo();
  assert.strictEqual(doc.text, 'ab');
});

/* A history with changes 1 to `count` noted under 'size', and one to another thing after them. */
const withSizes = async (count, changed) => {
  const all = await made(changed);
  for (let size = 1; size <= count; size++) {
    all.change('size ' + size, 'size');
    all.history.note(size);
  }
  all.change('moved', 'place');
  all.history.note('a move');
  return all;
};

test("one thing's changes are undone and redone alone, one at a time, as new changes", async () => {
  const { doc, history } = await withSizes(2, { noteLimit: 10 });
  assert.deepStrictEqual([history.changeToUndo('size'), history.changeToRedo('size')], [2, null]);
  assert.deepStrictEqual(
    [history.undoChange('size'), history.undoChange('size'), history.undoChange('size')],
    [2, 1, null]
  );
  assert.deepStrictEqual([history.redoChange('size'), history.changeToRedo('size')], [1, 2]);
  assert.strictEqual(history.changeToUndo('place'), 'a move', "another thing's are its own");
  // they were changes too, one step: undo() takes them back, and the thing's undo starts over
  doc.text = 'size 1 again';
  history.undo();
  assert.deepStrictEqual([doc.text, history.changeToUndo('size')], ['moved', 2]);
});

test("a new change forgets what the thing's redo could make again", async () => {
  const { history, change } = await withSizes(2, { noteLimit: 10 });
  history.undoChange('size');
  change('size 3', 'size');
  history.note(3);
  assert.deepStrictEqual([history.redoChange('size'), history.undoChange('size')], [null, 3]);
  assert.strictEqual(history.undoChange('size'), 1);
});

test('with nothing of its own to undo or redo, no step is saved', async () => {
  const { history } = await made();
  assert.deepStrictEqual([history.undoChange('size'), history.redoChange('size')], [null, null]);
  assert.strictEqual(history.canUndo(), false);
  assert.throws(() => history.note(null), /notes a change/);
});

test("a step's noted changes leave and come back with it, the newest kept", async () => {
  const { history } = await withSizes(4);
  history.undo();
  assert.strictEqual(history.changeToUndo('place'), null);
  history.redo();
  assert.strictEqual(history.changeToUndo('place'), 'a move');
  // noteLimit 3: the first change was dropped
  assert.deepStrictEqual(
    [1, 2, 3, 4].map(() => history.undoChange('size')),
    [4, 3, 2, null]
  );
});

test('cancel takes back only a step just made; clear forgets every step', async () => {
  const { doc, history, change } = await made();
  change('a');
  change('ab');
  assert.deepStrictEqual([history.cancel(), doc.text, history.canRedo()], [true, 'a', false]);
  assert.strictEqual(history.cancel(), false);
  change('ax', 'typing');
  change('axy', 'typing');
  assert.strictEqual(history.cancel(), false, 'a save that joined a run is not cancelled');
  history.clear();
  assert.deepStrictEqual([history.canUndo(), history.canRedo(), doc.text], [false, false, 'axy']);
});

test('a missing option is an error naming it', async () => {
  await assert.rejects(made({ limit: 0 }), /needs limit/);
  await assert.rejects(made({ noteLimit: undefined }), /needs noteLimit/);
  await assert.rejects(made({ read: null }), /needs read/);
  await assert.rejects(made({ write: 'x' }), /needs write/);
});
