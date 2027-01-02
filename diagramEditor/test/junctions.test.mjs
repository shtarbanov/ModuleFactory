/* Junctions, the points where three or more lines meet, or two that look different: made, followed as
   boxes move and slide, and gone once the lines look alike; and lines joined into loops. The diagram
   editor alone, in Node. */
import assert from 'node:assert';
import test from 'node:test';
import { drawing, drawingOf } from './drawing.mjs';

/* Boxes round (0, 0), 100 away, their ports facing it, a line from each to there: W, E, N and S. */
function crossOf(names) {
  const draw = drawing(),
    at = {
      W: ['pump', -130, 0, 'out'],
      E: ['bender', 130, 0, 'p'],
      N: ['gauge', 0, -120, 'p'],
      S: ['gauge', 0, 120, 'p', { rotation: 180 }]
    };
  for (const name of names) {
    const [kind, x, y, port, how] = at[name];
    draw.add(kind, name, x, y, how);
    draw.line(name + ' ' + port, [0, 0]);
  }
  return draw;
}

test('lines ending at one point meet there; alike, two become one', () => {
  assert.deepStrictEqual([crossOf('WE').arms(), crossOf('WE').ends()], [[], ['E p - W out']]);
  for (const [names, arms] of [
    ['WEN', 'NEW'],
    ['WES', 'ESW'],
    ['WNS', 'NSW'],
    ['ENS', 'NES'],
    ['WENS', 'NESW']
  ]) {
    const draw = crossOf(names);
    assert.deepStrictEqual(draw.arms(), [[0, 0, arms]]);
    assert.strictEqual(draw.diagram().boxes.length, names.length);
  }
});

test('a line removed from a junction of four leaves one of three; another, one plain line', () => {
  const draw = crossOf('WENS');
  draw.remove([], [draw.lineAt('S')]);
  assert.deepStrictEqual([draw.arms(), draw.ends().length], [[[0, 0, 'NEW']], 3]);
  draw.remove([], [draw.lineAt('N')]);
  assert.deepStrictEqual(
    [draw.arms(), draw.ends(), draw.paths()],
    [[], ['E p - W out'], ['-100,0 100,0']]
  );
});

test('moving the box of one line round to another side shows its junction as it is once let go', () => {
  const draw = crossOf('ENS');
  assert.deepStrictEqual(draw.arms(), [[0, 0, 'NES']]);
  const drag = draw.drag(['S']);
  drag.to(-100, -120);
  drag.letGo();
  assert.deepStrictEqual([draw.arms(), draw.junctions()], [[[0, 0, 'NEW']], [[0, 0, 3]]]);
  draw.turn(['S'], 'rotateRight');
  assert.deepStrictEqual([draw.arms(), draw.junctions()], [[[0, 0, 'NEW']], [[0, 0, 3]]]);
});

test('boxes moved together take the junction between them along', () => {
  const draw = crossOf('WEN');
  draw.drag(['W', 'E', 'N']).to(50, 70);
  assert.deepStrictEqual(draw.arms(), [[50, 70, 'NEW']]);
});

test('a second and a third line from a port meet at a junction on the port, whose stub is one arm', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('threeWay', 'V', 160, 0);
  draw.add('valve', 'W', 160, 120);
  draw.add('check', 'C', 160, -200, { rotation: 180 });
  draw.line('P out', 'V p');
  assert.deepStrictEqual(draw.arms(), []);
  draw.line('P out', 'W p');
  assert.deepStrictEqual(draw.arms(), [[30, 0, 'ESW']]);
  draw.line('P out', 'C out');
  assert.deepStrictEqual([draw.arms(), draw.junctions()], [[[30, 0, 'NESW']], [[30, 0, 4]]]);
  assert.deepStrictEqual(draw.overlaps(), []);
});

test('moving a box from under its junction leaves the others and the junction, only its own line following', () => {
  // a pump facing up with a gauge right on its outlet and a line to the right
  const moved = (x, y) => {
    const draw = drawing();
    draw.add('pump', 'P', 0, 0, { rotation: 270 });
    draw.add('threeWay', 'V', 150, -30);
    draw.line('P out', 'V p');
    draw.add('gauge', 'G', 0, -150);
    draw.put('G', 0, -50);
    assert.deepStrictEqual(draw.arms(), [[0, -30, 'NES']]);
    draw.put('P', x, y);
    assert.deepStrictEqual(draw.at('G'), [0, -50]);
    return draw;
  };
  const left = moved(-80, 0);
  assert.deepStrictEqual(left.arms(), [[0, -30, 'NEW']]);
  // up out of the pump, then in from the left, never back on itself
  assert.ok(left.points(left.lineAt('P')).length <= 4, left.path(left.lineAt('P')));
  const down = moved(0, 60);
  assert.deepStrictEqual(down.arms(), [[0, -30, 'NES']]);
  assert.ok(down.paths().includes('0,-30 0,30'), down.paths().join(' | '));
});

/* Two boxes joined by a line with a right-angled bend, and a third joined at the bend: by a line, or
   dropped with its port there. */
for (const [name, at, arms] of [
  ['by a line from above', [200, -120], 'NSW'],
  ['by a line from the right', [350, 0, { rotation: 90 }], 'ESW'],
  ['dropped with its port on it', null, 'NSW']
])
  test(`a box joined at a bend makes a junction on the bend (${name})`, () => {
    const draw = drawing();
    draw.add('pump', 'P', 0, 0);
    draw.add('pump', 'Q', 200, 160, { rotation: 90 });
    draw.line('P out', 'Q in');
    draw.add('gauge', 'G', ...(at ?? [200, -150]));
    if (at) draw.line('G p', [200, 0]);
    else draw.put('G', 200, -20);
    assert.deepStrictEqual([draw.arms(), draw.overlaps()], [[[200, 0, arms]], []]);
  });

test('a box away from its junction, dropped farther along the line, moves the junction there', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', 400, 0);
  draw.line('P out', 'M in');
  draw.add('gauge', 'G', 150, -100);
  draw.line('G p', [150, 0]);
  draw.put('G', 260, -20);
  assert.deepStrictEqual(
    [draw.arms(), draw.ends()],
    [[[260, 0, 'NEW']], ['260,0 - G p', '260,0 - M in', '260,0 - P out']]
  );
});

test('a line that crosses itself keeps all its corners when split at the crossing', () => {
  const draw = drawing({ reroute: false });
  draw.add('pump', 'P', -150, 0);
  draw.add('bender', 'E', 250, 0);
  const id = draw.line('P out', 'E p');
  draw.setCorners(
    id,
    [
      [0, 0],
      [0, 40],
      [-40, 40],
      [-40, 0],
      [0, 0],
      [0, -40],
      [150, -40],
      [150, 0]
    ],
    { joins: false }
  );
  const before = draw.points(id).map(String);
  draw.line([0, 0], [100, 100], { corners: [[100, 0]] });
  const paths = draw.lines().map(line => draw.points(line.id)),
    corners = paths.flat().map(String);
  assert.strictEqual(paths.length, 3);
  assert.deepStrictEqual(
    before.filter(at => !corners.includes(at)),
    []
  );
  for (const path of paths)
    path.forEach(([x, y], i) => assert.ok(!i || x === path[i - 1][0] || y === path[i - 1][1]));
});

test('there is one junction at a place: two that come to touch through ports become one', () => {
  const draw = drawing();
  draw.add('pump', 'A', -20, -10);
  draw.add('check', 'B', -30, -50, { rotation: 180 });
  draw.add('pump', 'C', 10, -10, { rotation: 90 });
  draw.add('threeWay', 'D', -30, -30, { rotation: 270 });
  draw.add('bellows', 'E', -20, 20, { rotation: 270 });
  draw.line('A out', 'C in');
  draw.line('E p', 'C in');
  draw.line('B out', 'D p');
  draw.move(['C', 'E'], -60, -30);
  // three lines and two ports
  assert.deepStrictEqual(
    draw.junctions().map(([, , count]) => count),
    [5]
  );
});

const RED = 'red dashed',
  GREEN = 'green';

test('two lines left at a junction become one only when they look alike', () => {
  for (const [first, second, left] of [
    [RED, GREEN, [GREEN, RED]],
    [GREEN, RED, [GREEN, RED]],
    [RED, RED, [RED]]
  ]) {
    const draw = drawingOf([
      [[0, 0], [100, 0], { looks: first }],
      [[100, 0], [200, 0], { looks: second }]
    ]);
    const third = draw.line([100, 0], [100, 100], { looks: 'plain' });
    draw.remove([], [third]);
    assert.deepStrictEqual([draw.looks(), draw.junctions().length], [left, left.length - 1]);
  }
});

test('an open end put on one of a line that looks different joins them at a junction', () => {
  for (const [from, to] of [
    [100, 200],
    [200, 100]
  ]) {
    const draw = drawingOf([
      [[0, 0], [100, 0], { looks: RED }],
      [[200, 0], [300, 0], { looks: GREEN }]
    ]);
    draw.move([[from, 0]], to - from, 0);
    assert.deepStrictEqual([draw.looks(), draw.junctions()], [[GREEN, RED], [[to, 0, 2]]]);
  }
});

/* A gauge sitting where a line with looks `left` and one with looks `right` meet, at (100, 0). */
function gaugeBetween(left, right) {
  const draw = drawing();
  draw.add('gauge', 'G', 100, -20);
  draw.line([0, 0], 'G p', { looks: left });
  draw.line('G p', [200, 0], { looks: right });
  return draw;
}

test('a box moved off where two lines meet leaves each its own looks, its junction sliding along too', () => {
  const draw = gaugeBetween(RED, GREEN),
    looksAcross = () =>
      draw
        .lines()
        .filter(({ id }) => draw.points(id).every(([, y]) => y === 0))
        .map(({ id, looks }) => [Math.min(...draw.points(id).map(([x]) => x)), looks])
        .sort((a, b) => a[0] - b[0])
        .map(([, looks]) => looks);
  draw.put('G', 100, -100);
  assert.strictEqual(draw.lines().length, 3);
  assert.deepStrictEqual(looksAcross(), [RED, GREEN]);
  draw.put('G', 140, -100);
  assert.deepStrictEqual(looksAcross(), [RED, GREEN]);
});

test('removing the box between two lines leaves a junction when they look different', () => {
  for (const [right, left] of [
    [GREEN, [GREEN, RED]],
    [RED, [RED]]
  ]) {
    const draw = gaugeBetween(RED, right);
    draw.remove(['G']);
    assert.deepStrictEqual([draw.looks(), draw.junctions().length], [left, left.length - 1]);
  }
});

/* A red line from (0, 0) and a green one to (200, 0), meeting at (100, 0). */
const coupled = () =>
  drawingOf([
    [[0, 0], [100, 0], { looks: RED }],
    [[100, 0], [200, 0], { looks: GREEN }]
  ]);

test('two lines that meet alone, given the same looks, become one: the one that was changed', () => {
  for (const [index, looks] of [
    [0, GREEN],
    [1, RED]
  ]) {
    const draw = coupled(),
      { id } = draw.lines()[index];
    draw.setLooks(id, 'green dashed');
    assert.strictEqual(draw.junctions().length, 1, 'still different');
    draw.setLooks(id, looks);
    assert.deepStrictEqual([draw.looks(), draw.junctions()], [[looks], []]);
    assert.strictEqual(draw.lines()[0].id, id);
  }
});

test('where two lines that look different meet moves as a junction and, removed, leaves the ends apart', () => {
  const draw = coupled(),
    [{ id }] = draw.diagram().junctions;
  draw.move([id], 40, 0);
  assert.deepStrictEqual([draw.junctions(), draw.looks()], [[[140, 0, 2]], [GREEN, RED]]);
  draw.remove([id]);
  assert.deepStrictEqual([draw.junctions(), draw.looks()], [[], [GREEN, RED]]);
  assert.strictEqual(draw.openEnds().length, 4);
});

test('a line drawn from one end to another that look different meets the other at one junction', () => {
  const draw = drawingOf([
    [[0, 0], [100, 0], { looks: RED }],
    [[200, 0], [300, 0], { looks: GREEN }]
  ]);
  draw.line([100, 0], [200, 0], { looks: RED });
  assert.deepStrictEqual([draw.looks(), draw.junctions().length], [[GREEN, RED], 1]);
});

/* Two upright lines, 140 apart, the second with `looks`, their upper and then lower ends joined. */
function ring(looks) {
  const draw = drawingOf([
    [
      [0, -80],
      [0, 80]
    ],
    [[140, -80], [140, 80], { looks }]
  ]);
  draw.move([[140, -80]], -140, 0);
  draw.move([[140, 80]], -140, 0);
  return draw;
}

test('two lines that look different, joined at both ends, both stay', () => {
  const draw = ring('red');
  assert.deepStrictEqual(draw.looks(), ['plain', 'red']);
  assert.deepStrictEqual([draw.junctions().length, draw.openEnds().length], [2, 0]);
});

test('one line closed on itself stays, with one junction; that removed, it is open again there', () => {
  const draw = ring('plain');
  assert.deepStrictEqual(
    [draw.lines().length, draw.junctions().length, draw.openEnds().length],
    [1, 1, 0]
  );
  assert.ok(draw.paths()[0].split(' ').length >= 4, 'it goes round');
  draw.remove([draw.diagram().junctions[0].id]);
  assert.deepStrictEqual([draw.lines().length, draw.openEnds().length], [1, 2]);
});

test('a box dropped on a loop goes into it: the rest of the loop stays', () => {
  for (const [looks, withBox, without] of [
    ['plain', 1, 1],
    ['red', 3, 2]
  ]) {
    const draw = ring(looks);
    draw.add('valve', 'V', 0, 0, { rotation: 90 });
    assert.strictEqual(draw.lines().length, withBox);
    assert.ok(draw.isJoined('V'));
    draw.remove(['V']);
    assert.deepStrictEqual([draw.lines().length, draw.openEnds().length], [without, 0]);
  }
});

test('two lines made alike become one beside another line between the same ports', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('pump', 'Q', 200, 0);
  draw.line('P out', 'Q in');
  draw.line('P out', [100, 200], { looks: 'red' });
  const id = draw.line('Q in', [100, 200], { looks: 'green' });
  draw.setLooks(id, 'red');
  assert.deepStrictEqual(draw.looks(), ['plain', 'red']);
});
