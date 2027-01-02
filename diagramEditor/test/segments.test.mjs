/* Segments of lines dragged across their run: junctions and other lines going along, what they are
   let go on joined, and lines that come to nothing gone. The diagram editor alone, in Node. */
import assert from 'node:assert';
import test from 'node:test';
import { drawing, drawingOf } from './drawing.mjs';

test('a segment dragged turns near its ports; corners on a straight run go when it is let go', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', 300, 0);
  const id = draw.line('P out', 'M in');
  draw.moveSegment(id, 0, 40);
  // it runs a little way out of each port before it turns
  assert.strictEqual(draw.path(id), '30,0 50,0 50,40 260,40 260,0 280,0');
  // moved back onto the straight run, its corners go
  draw.moveSegment(id, 2, -40);
  assert.strictEqual(draw.lineOf(id).corners, null);
});

/* The line of E, which ends at the junction (0, 0), dragged by `offset`; the other lines there go to N
   above, S below, or W at the left. */
function draggedAtJunction(others, offset) {
  const draw = drawing(),
    at = {
      N: ['gauge', 0, -120, 'p'],
      S: ['gauge', 0, 120, 'p', { rotation: 180 }],
      W: ['pump', -200, 0, 'out']
    };
  draw.add('bender', 'E', 230, 0);
  for (const name of others) {
    const [kind, x, y, , how] = at[name];
    draw.add(kind, name, x, y, how);
  }
  const [first, second] = others.map(name => name + ' ' + at[name][3]);
  if (others[0] === 'W') {
    draw.line(first, 'E p');
    draw.line(second, [0, 0]);
  } else {
    draw.line(first, second);
    draw.line('E p', [0, 0]);
  }
  draw.moveSegment(draw.lineAt('E'), 0, offset);
  return [draw.paths(), draw.junctions()];
}

test("a junction at a dragged segment's end slides with it along the line it crosses", () => {
  assert.deepStrictEqual(draggedAtJunction(['N', 'S'], -40), [
    ['0,-100 0,-40', '0,-40 0,100', '0,-40 180,-40 180,0 200,0'],
    [[0, -40, 3]]
  ]);
  // it stops a grid step before the box the line runs to
  assert.deepStrictEqual(draggedAtJunction(['N', 'S'], 140), [
    ['0,-100 0,90', '0,100 0,90', '0,90 20,90 20,140 180,140 180,0 200,0'],
    [[0, 90, 3]]
  ]);
});

test('a junction stays where no line runs the way the segment is dragged', () => {
  assert.deepStrictEqual(draggedAtJunction(['W', 'S'], -40), [
    ['-170,0 0,0', '0,0 0,-40 180,-40 180,0 200,0', '0,0 0,100'],
    [[0, 0, 3]]
  ]);
});

test('a segment dragged onto a port joins it when let go, keeping the shape it was dragged to', () => {
  const draw = drawing();
  draw.add('pump', 'P', -200, 0);
  draw.add('bender', 'E', 200, 0);
  // its port at (0, -60)
  draw.add('gauge', 'G', 0, -80);
  const id = draw.line('P out', 'E p'),
    drag = draw.dragSegment(id, 0);
  drag.by(-60);
  const corners = draw.path(id).split(' ').slice(1, -1);
  assert.strictEqual(draw.isJoined('G'), false);
  drag.letGo();
  assert.strictEqual(draw.isJoined('G'), true);
  const now = draw.lines().flatMap(line => draw.path(line.id).split(' ').slice(1, -1));
  assert.deepStrictEqual([draw.lines().length, now.sort()], [2, corners.sort()]);
});

test('other lines dragged with a segment move by their longest one that runs the same way', () => {
  const draw = drawing();
  for (const y of [0, 200]) {
    draw.add('pump', 'P' + y, -200, y);
    draw.add('meter', 'M' + y, 200, y);
  }
  const [one, two] = [0, 200].map(y => draw.line(`P${y} out`, `M${y} in`));
  draw.moveSegment(one, 0, -40, [two]);
  assert.deepStrictEqual(
    [one, two].map(id => draw.points(id).map(([, y]) => y)),
    [
      [0, 0, -40, -40, 0, 0],
      [200, 200, 160, 160, 200, 200]
    ]
  );
});

test('a line with corners of its own that goes along with its boxes joins a port it lands on, as the port landing on it does', () => {
  for (const [moved, dy, joined] of [
    [['P', 'T'], -40, true],
    [['G'], 40, true],
    [['P', 'T'], -20, false]
  ]) {
    const draw = drawing();
    draw.add('pump', 'P', 0, 0);
    draw.add('throttle', 'T', 300, 0);
    draw.setCorners(draw.line('P out', 'T p'), [
      [60, 0],
      [60, -60],
      [240, -60],
      [240, 0]
    ]);
    // its port at (150, -100)
    draw.add('gauge', 'G', 150, -120);
    draw.move(moved, 0, dy);
    assert.strictEqual(draw.isJoined('G'), joined, moved + ' by ' + dy);
  }
});

test("a line's open end goes with the segment that reaches it, and joins what it lands on", () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  const id = draw.line('P out', [200, 0]);
  draw.moveSegment(id, 0, 40);
  assert.strictEqual(draw.path(id), '30,0 50,0 50,40 200,40');
  // the segment at the port: the open end, further on, stays
  draw.moveSegment(id, 1, 30);
  assert.strictEqual(draw.path(id), '30,0 80,0 80,40 200,40');
  // open at both ends, all of it goes
  const loose = drawing(),
    line = loose.line([0, 0], [100, 0]);
  loose.moveSegment(line, 0, -30);
  assert.strictEqual(loose.path(line), '0,-30 100,-30');
  // its port at (100, 40)
  loose.add('gauge', 'G', 100, 20);
  loose.moveSegment(line, 0, 70);
  assert.strictEqual(loose.isJoined('G'), true);
});

test('a straight line moved onto an open end, or a port with no line, joins it where it is put', () => {
  const movedTo = (draw, x) => {
    const drag = draw.dragSegment(draw.lines().at(-1).id, 0);
    drag.by(x - 300);
    const joined = drag.wouldBe().joined.map(({ x, y }) => x + ',' + y);
    drag.letGo();
    return joined;
  };
  const draw = drawingOf([
    [
      [0, 0],
      [100, 0]
    ],
    [
      [300, -100],
      [300, 100]
    ]
  ]);
  assert.deepStrictEqual(movedTo(draw, 100), ['100,0']);
  assert.deepStrictEqual(draw.paths(), ['0,0 100,0', '100,-100 100,0', '100,0 100,100']);
  assert.ok(draw.lines().every(({ corners }) => !corners));
  const other = drawing();
  other.add('pump', 'P', 0, 0);
  other.line([300, -100], [300, 100]);
  assert.deepStrictEqual(movedTo(other, -30), ['-30,0']);
  assert.strictEqual(other.lines().length, 2);
});

test('a segment dragged over another port of the box its line runs to takes nothing apart', () => {
  const draw = drawing({ reroute: false });
  draw.add('ring', 'S', 120, -120, { rotation: 270 });
  draw.add('valve', 'V', 140, -40, { rotation: 270 });
  // (two lines at V's port a: they meet at a junction right on it)
  draw.line('V a', 'S p');
  draw.line('V a', [-80, 60]);
  const id = draw.lineAt('S'),
    points = draw.points(id),
    across = points.findIndex(([, y], i) => i > 0 && y === points[i - 1][1]) - 1;
  assert.ok(draw.joinedTo('V a').includes('S p'));
  draw.moveSegment(id, across, 100);
  assert.ok(draw.joinedTo('V a').includes('S p'));
});

const LOOP = [
  [40, 0],
  [40, 40],
  [0, 40]
];
/* A line closed on itself at (0, 0), through LOOP, with these lines there. */
function closed(lines = []) {
  const draw = drawing();
  draw.open([[[0, 0], [0, 0], LOOP], ...lines]);
  return draw;
}
/* The far side of the loop dragged onto the one it starts from. */
const flatten = draw => draw.moveSegment(draw.lines()[0].id, 2, -40);

test('a line that comes to run only out and straight back is gone', () => {
  const dragged = closed();
  assert.strictEqual(dragged.lines().length, 1, 'the loop itself stays');
  flatten(dragged);
  const endOnEnd = drawingOf([[[0, 0], [40, 40], { corners: [[40, 0]] }]]);
  endOnEnd.move([[40, 40]], -40, -40);
  for (const [way, draw] of Object.entries({ dragged, endOnEnd })) {
    const { lines, contacts, junctions } = draw.diagram();
    assert.deepStrictEqual([lines, contacts, junctions], [[], [], []], way);
  }
});

test('a loop dragged flat where others meet leaves those joined', () => {
  const draw = closed([
    [
      [-80, 0],
      [0, 0]
    ],
    [
      [0, 0],
      [0, -80]
    ],
    [
      [0, 0],
      [-80, 80]
    ]
  ]);
  flatten(draw);
  assert.deepStrictEqual(
    [draw.lines().length, draw.diagram().contacts.length, draw.junctions()],
    [3, 0, [[0, 0, 3]]]
  );
});
