/* Boxes moved and turned: what they touch pushed on and going back, their lines and loops following,
   what they land on joined. The diagram editor alone, in Node. */
import assert from 'node:assert';
import test from 'node:test';
import { drawing, drawingOf } from './drawing.mjs';

/* Boxes in a row joined by lines, a gauge on the first and a branch at (100, 0) on the second; the box
   `name` moved through each of `moves`: after each, where P, G, V, E and the branch's point are. */
function alongALine(name, moves) {
  const draw = drawing();
  draw.add('pump', 'P', -150, 0);
  draw.add('valve', 'V', 0, 0);
  draw.add('bender', 'E', 250, 0);
  draw.line('P out', 'V p');
  draw.line('V a', 'E p');
  draw.add('gauge', 'G', -70, -20);
  draw.add('bender', 'B', 170, 80);
  const branch = draw.line('B p', [100, 0]),
    start = draw.diagram(),
    before = structuredClone(start),
    [at] = draw
      .lineOf(branch)
      .to.concat(draw.lineOf(branch).from)
      .filter(id => id.startsWith('junction')),
    drag = draw.drag([name]),
    places = moves.map(dx => {
      drag.to(dx, 0);
      // (each line but the branch's own stays straight)
      for (const { id } of draw.lines())
        if (id !== branch) assert.strictEqual(draw.path(id).split(' ').length, 2);
      const point = draw.diagram().junctions.find(({ id }) => id === at);
      return [...['P', 'G', 'V', 'E'].map(each => draw.at(each)[0]), point.x];
    });
  assert.deepStrictEqual(start, before, 'the diagram it started from stays as it was');
  return places;
}

test('a box pushes what it touches, and that what it touches, like pucks on a table', () => {
  // into the gauge, on into the valve, the branch slid along; and back: each goes back as far as it
  // can, to its place
  assert.deepStrictEqual(alongALine('P', [40, 60, 110, 200, 100, 0]), [
    [-110, -70, 0, 250, 100],
    [-90, -60, 0, 250, 100],
    [-40, -10, 10, 250, 100],
    [50, 80, 100, 250, 120],
    [-50, -20, 0, 250, 100],
    [-150, -70, 0, 250, 100]
  ]);
  // past the branch, which stays, pushing the valve
  assert.deepStrictEqual(alongALine('E', [-100, -260]), [
    [-150, -70, 0, 150, 100],
    [-150, -80, -60, -10, -40]
  ]);
});

/* A pump P at (0, y) and a valve V at (100, 0). */
function pumpAndValve(y = 0) {
  const draw = drawing();
  draw.add('pump', 'P', 0, y);
  draw.add('valve', 'V', 100, 0);
  return draw;
}

test('a box passed beside another, or not put down yet, pushes nothing', () => {
  for (const [y, pushes, x] of [
    [0, true, 250],
    [60, true, 100],
    [0, false, 100]
  ]) {
    const draw = pumpAndValve(y);
    draw.drag(['P'], { pushes }).to(200, 0);
    assert.deepStrictEqual(draw.at('V'), [x, 0]);
  }
  const draw = pumpAndValve();
  draw.move(['V'], -200, 0);
  assert.deepStrictEqual(draw.at('P'), [-150, 0]);
});

test('what was pushed goes back when the way is clear, not only the way it came; let go, it stays', () => {
  const draw = pumpAndValve(),
    drag = draw.drag(['P']);
  // pushed, the pump moved on up out of its way, and pushed again
  for (const [dx, dy, x] of [
    [100, 0, 150],
    [100, -100, 100],
    [0, 0, 100],
    [100, 0, 150]
  ]) {
    drag.to(dx, dy);
    assert.deepStrictEqual(draw.at('V'), [x, 0]);
  }
  drag.letGo();
  // let go there, that is its place now
  draw.move(['P'], -100, 0);
  assert.deepStrictEqual(draw.at('V'), [150, 0]);
});

test('a new box, or one carried over the others, pushes what it is put down on aside', () => {
  // (clear of each other: pumps are 60 wide and less than 60 tall)
  const areApart = draw => {
    const [[x, y], [u, v]] = [draw.at('P'), draw.at('Q')];
    return Math.abs(x - u) >= 50 || Math.abs(y - v) >= 40;
  };
  const added = drawing();
  added.add('pump', 'P', 0, 0);
  added.add('pump', 'Q', 20, 0);
  assert.deepStrictEqual([added.at('Q'), areApart(added)], [[20, 0], true]);
  const carried = drawing();
  carried.add('pump', 'P', 0, 0);
  carried.add('pump', 'Q', 200, 0);
  const drag = carried.drag(['Q'], { pushes: false });
  drag.to(-200, 0);
  assert.deepStrictEqual(carried.at('P'), [0, 0], 'not while it is carried');
  drag.letGo();
  assert.deepStrictEqual([carried.at('Q'), areApart(carried)], [[0, 0], true]);
});

test('a box turned while it is moved goes on turned, connecting only once it is let go', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', 300, 0);
  draw.line('P out', 'M in');
  draw.add('valve', 'V', 150, 200);
  const drag = draw.drag(['V']);
  // over the line: turned there it neither joins it nor pushes anything
  drag.to(0, -200);
  drag.turn('rotateRight');
  assert.deepStrictEqual(
    [draw.at('V'), draw.portAt('V', 'a')],
    [
      [150, 0],
      [150, 20]
    ]
  );
  assert.strictEqual(draw.lines().length, 1);
  drag.turn('rotateRight');
  drag.to(0, -200);
  drag.letGo();
  assert.deepStrictEqual(
    [draw.at('V'), draw.portAt('V', 'a')],
    [
      [150, 0],
      [130, 0]
    ]
  );
  assert.strictEqual(draw.lines().length, 2);
});

test('a line moved with a box goes with its open ends, moved or turned', () => {
  const made = () => {
    const draw = drawing();
    draw.add('pump', 'P', 0, 0);
    return { draw, id: draw.line([-60, 80], [60, 80]) };
  };
  const { draw: moved, id } = made();
  moved.move(['P'], 0, 50, { lineIds: [id] });
  assert.deepStrictEqual(moved.openEnds(), [
    [-60, 130],
    [60, 130]
  ]);
  // about the middle they share: the box goes where the line was
  const { draw: turned, id: turnedId } = made();
  turned.turn(['P'], 'flipVertical', { lineIds: [turnedId] });
  assert.deepStrictEqual(
    [turned.openEnds(), turned.at('P')],
    [
      [
        [-60, 0],
        [60, 0]
      ],
      [0, 80]
    ]
  );
});

test('what letting go would do is told by doing it on the diagram as it is then', () => {
  // each: where the end of one line, at (100, 0), is moved; the other line; where they join
  for (const [to, from, end, joins] of [
    [[200, 0], [200, 120], [200, 0], ['200,0']],
    [[210, 0], [200, 120], [200, 0], ['200,0']],
    [[200, 0], [200, 120], [200, -120], ['200,0']],
    [[160, 0], [200, 120], [200, 0], []]
  ]) {
    const draw = drawingOf([
        [[0, 60], [100, 0], { corners: [[0, 0]] }],
        [from, end]
      ]),
      drag = draw.drag([[100, 0]]);
    drag.to(to[0] - 100, to[1]);
    const was = structuredClone(draw.diagram()),
      would = drag.wouldBe();
    assert.deepStrictEqual(draw.diagram(), was);
    assert.deepStrictEqual(
      would.joined.map(({ x, y }) => x + ',' + y),
      joins
    );
    drag.letGo();
    assert.deepStrictEqual(draw.overlaps(), []);
    if (!joins.length) assert.strictEqual(draw.lines().length, 2);
    else
      assert.ok(
        draw.lines().length === 1 ||
          draw.diagram().junctions.some(({ x, y }) => x + ',' + y === joins[0])
      );
  }
});

/* P and E joined by a straight line along y 0, 300 apart. */
function joinedPair() {
  const draw = drawing();
  draw.add('pump', 'P', -150, 0);
  draw.add('bender', 'E', 150, 0);
  draw.line('P out', 'E p');
  return draw;
}

test('turning is a move: what lands on a line connects, what is in the way is pushed aside', () => {
  const draw = joinedPair();
  draw.add('gauge', 'G', 0, 20);
  draw.turn(['G'], 'flipVertical');
  assert.deepStrictEqual(draw.ends(), ['0,0 - E p', '0,0 - G p', '0,0 - P out']);
  const other = drawing();
  other.add('syringe', 'S', 0, 0);
  other.add('gauge', 'G', 0, 40);
  other.turn(['S'], 'rotateRight');
  const areasOf = name => {
      const { x, y, shape } = other.box(name);
      return shape.map(({ x1, y1, x2, y2 }) => ({
        x1: x1 + x,
        y1: y1 + y,
        x2: x2 + x,
        y2: y2 + y
      }));
    },
    isIn = areasOf('S').some(a =>
      areasOf('G').some(
        b =>
          Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 5 &&
          Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 5
      )
    );
  assert.strictEqual(isIn, false);
  assert.notDeepStrictEqual(other.at('G'), [0, 40]);
});

test('a box turned on its line stays joined, and back on it when turned back', () => {
  const draw = joinedPair();
  draw.add('gauge', 'G', 0, -20);
  const start = draw.ends();
  draw.turn(['G'], 'rotateRight');
  assert.strictEqual(draw.ends().length, 3);
  draw.turn(['G'], 'rotateLeft');
  assert.deepStrictEqual(draw.ends(), start);
});

test('a box flipped on its line is joined beside it, its line not running through it', () => {
  const draw = joinedPair();
  draw.add('gauge', 'G', 0, -20);
  draw.turn(['G'], 'flipVertical');
  const points = draw.points(draw.lineAt('G'));
  assert.ok(points.length > 2);
  // (its middle is at 0, -20)
  assert.ok(
    !points.some(
      ([x, y], i) => i && x === 0 && points[i - 1][0] === 0 && Math.max(y, points[i - 1][1]) > -20
    ),
    points.join(' ')
  );
});

test('a box flipped where another sits on its port is not joined round itself', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('bender', 'E', 200, 0);
  draw.add('chamber', 'C', -150, -100);
  draw.line('P out', 'E p');
  draw.line('P in', 'C p');
  const [x, y] = draw.portAt('P', 'out');
  draw.add('gauge', 'G', x, y - 20);
  draw.turn(['P'], 'flip');
  assert.ok(!draw.joinedTo('P in').includes('P out'));
  assert.ok(draw.joinedTo('P in').includes('C p'));
});

test('several turned together keep the shape of a line between them', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('valve', 'V', 200, 100);
  const id = draw.line('P out', 'V p');
  draw.setCorners(
    id,
    [
      [60, 0],
      [60, 100]
    ],
    { joins: false }
  );
  // about their middle, (100, 50)
  const turned = draw.points(id).map(([x, y]) => [100 - (y - 50), 50 + x - 100]);
  draw.turn(['P', 'V'], 'rotateRight');
  assert.deepStrictEqual(draw.points(id), turned);
});

/* A pump at (0, 0) with a loop below it, down to y 160, from its outlet round to its inlet. */
function loopedPump() {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  const id = draw.line('P out', 'P in');
  draw.setCorners(id, [
    [70, 0],
    [70, 160],
    [-70, 160],
    [-70, 0]
  ]);
  return { draw, id, loop: () => draw.path(id) };
}
const DRAWN = '30,0 70,0 70,160 -70,160 -70,0 -30,0';
const eitherWay = path => [path, path.split(' ').reverse().join(' ')];

test("a box moved leaves its loop where it is, stretching the loop's ends", () => {
  for (const [dx, dy, path] of [
    [0, -60, '30,-60 70,-60 70,160 -70,160 -70,-60 -30,-60'],
    [10, 50, '40,50 70,50 70,160 -70,160 -70,50 -20,50'],
    // coming up to a side of the loop, it pushes that side on
    [100, 0, '130,0 150,0 150,160 -70,160 -70,0 70,0'],
    [-100, 0, '-70,0 70,0 70,160 -150,160 -150,0 -130,0']
  ]) {
    const { draw, loop } = loopedPump();
    assert.strictEqual(loop(), DRAWN);
    draw.move(['P'], dx, dy);
    assert.strictEqual(loop(), path);
  }
});

test('a loop with a junction on it, or on the port it leaves, stays too', () => {
  const { draw } = loopedPump();
  draw.line([0, 160], [0, 240]);
  const places = () => draw.junctions().map(([x, y]) => [x, y]);
  assert.deepStrictEqual(places(), [[0, 160]]);
  draw.move(['P'], 0, -60);
  assert.deepStrictEqual(places(), [[0, 160]]);

  const { draw: other, loop } = loopedPump();
  other.line('P out', [200, -80]);
  other.move(['P'], 0, -60);
  assert.strictEqual(loop(), '30,-60 70,-60 70,160 -70,160 -70,-60 -30,-60');
});

test('moved with its box, a loop goes along whole; so does a line between two boxes moved', () => {
  const { draw, id, loop } = loopedPump();
  draw.move(['P'], 20, -60, { lineIds: [id] });
  assert.strictEqual(loop(), '50,-60 90,-60 90,100 -50,100 -50,-60 -10,-60');

  const two = drawing();
  two.add('pump', 'P', 0, 0);
  two.add('pump', 'Q', 300, 0);
  const between = two.line('P out', 'Q in');
  two.setCorners(between, [
    [70, 0],
    [70, 100],
    [200, 100],
    [200, 0]
  ]);
  two.move(['P', 'Q'], 0, 50);
  assert.strictEqual(two.path(between), '30,50 70,50 70,150 200,150 200,50 270,50');
  // one moved up to the line's corner pushes that stretch on
  two.move(['P'], 60, 0);
  assert.strictEqual(two.path(between), '90,50 110,50 110,150 200,150 200,50 270,50');
});

test('a box turned or flipped leaves its loop where it is; four turns put all back', () => {
  const { draw, id, loop } = loopedPump();
  draw.turn(['P'], 'rotateRight');
  assert.strictEqual(loop(), '0,30 70,30 70,160 -70,160 -70,-30 0,-30');
  // turned half round, each port has the side of the loop the other had
  draw.turn(['P'], 'rotateRight');
  assert.ok(eitherWay(DRAWN).includes(loop()), loop());
  draw.turn(['P'], 'rotateRight');
  draw.turn(['P'], 'rotateRight');
  assert.strictEqual(loop(), DRAWN);
  draw.turn(['P'], 'flip');
  assert.ok(eitherWay(DRAWN).includes(loop()), loop());
  draw.turn(['P'], 'flip');
  assert.strictEqual(loop(), DRAWN);
  // turned with it, the loop goes round whole
  draw.turn(['P'], 'rotateRight', { lineIds: [id] });
  assert.strictEqual(loop(), '0,30 0,70 -160,70 -160,-70 0,-70 0,-30');
});

test('a loop with a junction on it stays as its box turns, as does a line to another place', () => {
  const { draw } = loopedPump();
  draw.line([0, 160], [0, 240]);
  const before = draw.paths();
  for (let turns = 1; turns <= 4; turns++) {
    draw.turn(['P'], 'rotateRight');
    assert.deepStrictEqual(draw.junctions(), [[0, 160, 3]]);
  }
  assert.deepStrictEqual(draw.paths(), before);

  // half round, a line with corners of its own leaves on the port's new side, not through the box
  const other = drawing();
  other.add('pump', 'P', 0, 0);
  const out = other.line('P out', [400, 160]);
  other.setCorners(out, [
    [70, 0],
    [70, 160]
  ]);
  other.turn(['P'], 'flip');
  assert.strictEqual(other.path(out), '-30,0 -70,0 -70,160 400,160');
  other.turn(['P'], 'flip');
  assert.strictEqual(other.path(out), '30,0 70,0 70,160 400,160');
});

test('where a move ends, not the way it took, decides what it leaves', () => {
  const after = steps => {
    const draw = drawing({ reroute: false });
    draw.add('meter', 'F', 130, 0);
    draw.add('bellows', 'B', 230, 0);
    draw.line('F out', 'B p', {
      corners: [
        [170, 0],
        [170, -30],
        [180, -30],
        [180, 0]
      ]
    });
    draw.line('F in', 'B p', {
      corners: [
        [40, 0],
        [40, -20],
        [200, -20]
      ]
    });
    const drag = draw.drag(['F']);
    for (const [dx, dy] of steps) drag.to(dx, dy);
    return [draw.junctions(), draw.paths()];
  };
  assert.deepStrictEqual(
    after([
      [500, 500],
      [-40, 0]
    ]),
    after([[-40, 0]])
  );
});

test('a junction on the port of a box that stays does not go with a loop that moves', () => {
  const draw = drawing({ reroute: false });
  draw.add('meter', 'S', -60, -20);
  draw.add('bender', 'E', 90, 100);
  const [x, y] = draw.portAt('E', 'p');
  draw.line('S in', 'E p');
  draw.line('S out', 'E p');
  for (const at of [null, [100, -20]]) {
    if (at) draw.put('S', ...at);
    assert.deepStrictEqual(draw.junctions(), [[x, y, 3]]);
  }
  assert.strictEqual(draw.diagram().contacts.length, 1);
});

test('a box moved away and back to its place keeps its lines at the ports they were at', () => {
  const draw = drawing({ reroute: false });
  // (its ports p and r are side by side, 10 apart)
  draw.add('threeWay', 'V', -180, 120);
  draw.line('V p', [-80, -40]);
  draw.line('V p', [-170, 60]);
  const ports = () => draw.ends().join(' ').match(/V \w/g),
    drag = draw.drag(['V']);
  assert.deepStrictEqual(ports(), ['V p']);
  drag.to(120, 240);
  drag.to(0, 0);
  drag.letGo();
  assert.deepStrictEqual(ports(), ['V p']);
});
