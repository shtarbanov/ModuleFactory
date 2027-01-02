/* The diagram editor module, alone in Node with a line router: what boxes and lines become as
   they are connected, removed and moved, without changing the diagram given. */
import assert from 'node:assert';
import test from 'node:test';
import { diagramEditor } from '../diagramEditor.js';
import { lineRouter } from '../../lineRouter/lineRouter.js';

async function editorWith(changes = {}) {
  let made = 0;
  return diagramEditor.create({
    gridSpacing: 10,
    touchDistance: 8,
    joinDistance: 9.5,
    loosenedBy: 20,
    overlapAllowed: 5,
    cornerRoom: 20,
    cornerCost: 100,
    router: lineRouter.create({ gridSpacing: 10, straightOut: 16, maxShift: 8 }),
    looksAlike: (a, b) => a === b,
    joinedLooks: all => all[0],
    usualLooks: 'plain',
    newId: kind => kind + ++made,
    ...changes
  });
}
const area = { x1: -20, y1: -15, x2: 20, y2: 15 };
const box = (id, x, y) => ({
  id,
  x,
  y,
  outline: area,
  reach: area,
  shape: [area],
  ports: {
    left: { x: -30, y: 0, direction: { x: -1, y: 0 } },
    right: { x: 30, y: 0, direction: { x: 1, y: 0 } }
  }
});
const line = (id, from, to, looks = 'plain') => ({ id, from, to, corners: null, looks });
/* Two boxes joined by a line, and what else is given. */
const diagramWith = ({ boxes = [], lines = [] } = {}) => ({
  boxes: [box('A', 0, 0), box('B', 300, 0), ...boxes],
  junctions: [],
  lines: [line('AB', ['A', 'right'], ['B', 'left']), ...lines],
  contacts: [],
  through: [],
  apart: []
});
const behavior = { reroute: true, onRemove: 'join' };
const endsOf = ({ lines }) =>
  lines.map(({ from, to }) => [from, to].map(String).sort().join(' to ')).sort();

test('every option is required, and a missing one is named', async () => {
  for (const name of [
    'gridSpacing',
    'touchDistance',
    'joinDistance',
    'loosenedBy',
    'overlapAllowed',
    'cornerRoom',
    'cornerCost',
    'router',
    'looksAlike',
    'joinedLooks',
    'usualLooks',
    'newId'
  ])
    await assert.rejects(editorWith({ [name]: undefined }), new RegExp('needs ' + name));
});

test('a box put on a line goes into it, and the diagram given stays as it was', async () => {
  const editor = await editorWith(),
    given = diagramWith({ boxes: [box('C', 150, 4)] }),
    before = structuredClone(given),
    after = editor.connect(given, ['C'], behavior);
  assert.deepStrictEqual(given, before);
  assert.deepStrictEqual(endsOf(after), ['A,right to C,left', 'B,left to C,right']);
  // (snapped to the line)
  assert.strictEqual(after.boxes.find(({ id }) => id === 'C').y, 0);
  assert.deepStrictEqual(after.joined, [
    { x: 180, y: 0 },
    { x: 120, y: 0 }
  ]);
});

test('a box taken out leaves its lines joined, deleted or ending in the open', async () => {
  const editor = await editorWith(),
    inLine = editor.connect(diagramWith({ boxes: [box('C', 150, 0)] }), ['C'], behavior),
    without = onRemove => editor.remove(inLine, ['C'], [], { reroute: true, onRemove });
  assert.deepStrictEqual(endsOf(without('join')), ['A,right to B,left']);
  assert.deepStrictEqual(without('delete').lines, []);
  assert.deepStrictEqual(
    without('keep').lines.map(
      ({ from, to }) => [from, to].filter(end => !Array.isArray(end)).length
    ),
    [1, 1]
  );
});

test("a line's end put on a line meets it at a junction, and removing it leaves one line", async () => {
  const editor = await editorWith(),
    after = editor.connect(
      diagramWith({
        boxes: [box('C', 150, 100)],
        lines: [line('C up', ['C', 'left'], { id: 'end', x: 100, y: 0 })]
      }),
      ['end'],
      behavior
    );
  assert.deepStrictEqual(
    after.junctions.map(({ x, y }) => [x, y]),
    [[100, 0]]
  );
  assert.strictEqual(after.lines.length, 3);
  const one = editor.remove(after, [], ['C up'], behavior);
  assert.deepStrictEqual([endsOf(one), one.junctions], [['A,right to B,left'], []]);
});

test('two lines that look different stay two, meeting at a junction', async () => {
  const editor = await editorWith(),
    given = diagramWith({
      lines: [line('red', { id: 'end', x: 150, y: 0 }, { id: 'far', x: 150, y: 90 }, 'red')]
    });
  given.lines[0].to = { id: 'open', x: 150, y: 0 };
  const after = editor.connect(given, ['end'], behavior);
  assert.deepStrictEqual(
    after.lines.map(({ looks }) => looks),
    ['plain', 'red']
  );
  assert.strictEqual(after.junctions.length, 1);
});

test('where lines look connected and are not is listed, until they are connected', async () => {
  const editor = await editorWith(),
    given = diagramWith({
      lines: [line('up', { id: 'end', x: 150, y: 0 }, { id: 'far', x: 150, y: 90 })]
    });
  // (held there: the router would take it round the end)
  given.lines[0].corners = [{ x: 150, y: 0 }];
  assert.ok(editor.overlaps(given).length > 0);
  const after = editor.connectLoose(given, behavior);
  assert.deepStrictEqual(editor.overlaps(after), []);
  assert.strictEqual(after.junctions.length, 1);
});

const placeOf = ({ boxes }, name) => {
  const { x, y } = boxes.find(({ id }) => id === name);
  return { x, y };
};
const howMoved = { pushes: true, areNew: false, lineIds: [] };

test('a box moved pushes another on, which goes back as the way clears', async () => {
  const editor = await editorWith(),
    given = diagramWith(),
    before = structuredClone(given),
    move = editor.startMove(given, ['A'], howMoved),
    there = editor.moveTo(move, 290, 0),
    thereBefore = structuredClone(there);
  // (shapes 40 wide may be 5 in each other, on a grid of 10)
  assert.deepStrictEqual(placeOf(there, 'A'), { x: 290, y: 0 });
  assert.deepStrictEqual(placeOf(there, 'B'), { x: 330, y: 0 });
  assert.deepStrictEqual(there.moved, ['A', 'B']);
  const back = editor.moveTo(move, 100, 0);
  assert.deepStrictEqual(placeOf(back, 'B'), { x: 300, y: 0 });
  assert.deepStrictEqual(back.moved, ['A']);
  // (neither the diagram given nor one given back is changed by the next step)
  assert.deepStrictEqual(given, before);
  assert.deepStrictEqual(there, thereBefore);
});

test('a box turned in a move has its lines at its ports where they are then', async () => {
  const editor = await editorWith(),
    move = editor.startMove(diagramWith(), ['A'], howMoved),
    turned = editor.turn(move, {
      at: ({ x, y }) => ({ x: -x, y: -y }),
      boxes: [
        {
          ...box('A', 0, 0),
          ports: {
            left: { x: 30, y: 0, direction: { x: 1, y: 0 } },
            right: { x: -30, y: 0, direction: { x: -1, y: 0 } }
          }
        }
      ]
    });
  assert.deepStrictEqual(turned.turned, ['A']);
  assert.deepStrictEqual(editor.linePoints(turned).get('AB')[0], { x: -30, y: 0 });
  assert.deepStrictEqual(placeOf(editor.moveTo(move, 0, 50), 'A'), { x: 0, y: 50 });
});

test('a box put down where another is pushes it out the shortest way', async () => {
  const editor = await editorWith(),
    given = diagramWith({ boxes: [box('C', 300, 10)] }),
    move = editor.startMove(given, ['C'], { ...howMoved, pushes: false, areNew: true });
  assert.deepStrictEqual(placeOf(editor.pushOut(move), 'B'), { x: 300, y: -20 });
});

test('a segment dragged turns where it leaves its ports, and takes a free end along', async () => {
  const editor = await editorWith(),
    free = { id: 'F', x: 30, y: 100 },
    given = diagramWith({ lines: [line('BF', ['B', 'right'], free)] }),
    before = structuredClone(given),
    lineOf = (diagram, id) => diagram.lines.find(each => each.id === id),
    drag = editor.startSegments(given, { lineId: 'AB', index: 0 }, []);
  assert.strictEqual(drag.isHorizontal, true);
  const down = editor.moveSegments(drag, 50);
  assert.deepStrictEqual(lineOf(down, 'AB').corners, [
    { x: 50, y: 0 },
    { x: 50, y: 50 },
    { x: 250, y: 50 },
    { x: 250, y: 0 }
  ]);
  // (each step is from the start, and changes neither the diagram given nor the one given back)
  editor.moveSegments(drag, -20);
  assert.strictEqual(lineOf(down, 'AB').corners[1].y, 50);
  assert.deepStrictEqual(given, before);
  // none pressed: the longest that runs that way
  const across = editor.startSegments(given, { isHorizontal: true }, ['BF']),
    moved = lineOf(editor.moveSegments(across, 40), 'BF');
  assert.deepStrictEqual(moved.to, { id: 'F', x: 30, y: 140 });
  assert.strictEqual(editor.startSegments(given, { isHorizontal: false }, ['AB']), null);
});

test('no line is kept that only goes out and straight back to where it is; one that goes round is', async () => {
  const editor = await editorWith(),
    tidied = corners =>
      editor.tidy({
        ...diagramWith({ lines: [{ ...line('L', ['J'], ['J']), corners }] }),
        junctions: [{ id: 'J', x: 0, y: 100 }]
      }),
    flat = tidied([{ x: 40, y: 100 }]);
  assert.deepStrictEqual(
    [flat.lines.map(({ id }) => id), flat.contacts, flat.junctions],
    [['AB'], [], []]
  );
  const loop = tidied([
    { x: 40, y: 100 },
    { x: 40, y: 140 },
    { x: 0, y: 140 }
  ]);
  assert.deepStrictEqual(
    loop.lines.map(({ id }) => id),
    ['AB', 'L']
  );
});
