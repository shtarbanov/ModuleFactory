/* The line router module, alone in Node: it does only the math. A plain route, going round what
   is at its ends; a line kept off a port in its way, and a newer line giving way to an older one;
   corners kept; a line drawn corner by corner leaving and reaching its ends straight, round what
   is there; overlaps; junction dots where lines leaving one port part; and the options it
   refuses. */
import assert from 'node:assert';
import test from 'node:test';
import { lineRouter } from '../lineRouter.js';

const made = async (changed = {}) =>
  lineRouter.create({
    gridSpacing: 10,
    straightOut: 16,
    maxShift: 8,
    ...changed
  });
const RIGHT = { x: 1, y: 0 },
  LEFT = { x: -1, y: 0 };
const end = (x, y, direction, box = null) => ({ x, y, direction, box });
const text = points => points.map(p => p.x + ',' + p.y).join(' ');

test('a plain route turns at right angles halfway, on the grid', async () => {
  const router = await made();
  assert.strictEqual(text(router.route(end(0, 0, RIGHT), end(100, 0, LEFT))), '0,0 100,0');
  assert.strictEqual(
    text(router.route(end(0, 0, RIGHT), end(100, 40, LEFT))),
    '0,0 50,0 50,40 100,40'
  );
});

test('a route goes round what is at its ends, never back through it, but may leave sideways along it', async () => {
  const router = await made(),
    boxLeftOf = (x, y) => ({ x1: x - 60, y1: y - 20, x2: x, y2: y + 20 });
  // straight behind the end: out of it, round its box, and in from the far side
  const behind = router.route(end(0, 0, RIGHT, boxLeftOf(0, 0)), end(-150, 0, null)),
    corners = router.cleanPoints(behind);
  assert.deepStrictEqual(corners[1], { x: 20, y: 0 });
  assert.strictEqual(Math.abs(corners[2].y), 30, text(behind));
  assert.strictEqual(corners.length, 5, text(behind));
  // straight up along its side: nothing in the way
  assert.strictEqual(
    text(router.route(end(0, 0, RIGHT, boxLeftOf(0, 0)), end(0, -80, null))),
    '0,0 0,-80'
  );
  // a way asked for where nothing is, such as a junction's, is kept to
  assert.notStrictEqual(text(router.route(end(0, 0, RIGHT), end(0, -80, null))), '0,0 0,-80');
});

test('a route shifted off another line does not end up in what is at its ends', async () => {
  const router = await made(),
    box = { x1: 0, y1: -60, x2: 40, y2: 50 },
    from = end(0, 0, LEFT, box),
    to = end(120, 40, { x: 0, y: -1 }),
    first = router.route(from, to),
    route = router.routeAround(from, to, { ports: [], lines: [first.slice(1, -1)] });
  assert.ok(
    route.every((q, i) => {
      const p = route[i - 1] || q;
      return (
        Math.max(p.x, q.x) <= box.x1 ||
        Math.min(p.x, q.x) >= box.x2 ||
        Math.max(p.y, q.y) <= box.y1 ||
        Math.min(p.y, q.y) >= box.y2
      );
    }),
    text(route)
  );
  assert.deepStrictEqual(router.overlaps([first.slice(1, -1), route]), [], text(route));
});

test('a line keeps off a port in its way, and a newer line gives way to an older one', async () => {
  const router = await made();
  const from = end(0, 0, RIGHT),
    to = end(100, 40, LEFT);
  // a port where the plain route would turn
  const moved = router.routeAround(from, to, { ports: [{ x: 50, y: 20 }], lines: [] });
  assert.ok(!router.onPath(moved, { x: 50, y: 20 }), text(moved));
  assert.strictEqual(text(moved), '0,0 60,0 60,40 100,40');
  // two lines between the same rows: the second moves its middle stretch off the first
  const routed = router.routeLines(
    [
      { id: 'older', from, to, corners: null },
      { id: 'newer', from: end(0, 10, RIGHT), to: end(100, 30, LEFT), corners: null }
    ],
    []
  );
  const older = routed.get('older'),
    newer = routed.get('newer');
  assert.strictEqual(text(older), '0,0 50,0 50,40 100,40');
  assert.deepStrictEqual(router.overlaps([older, newer]), [], text(newer));
});

test('a line with corners runs through them, its ends still left straight', async () => {
  const router = await made();
  const routed = router.routeLines(
    [
      {
        id: 'dragged',
        from: end(0, 0, RIGHT),
        to: end(100, 40, LEFT),
        corners: [
          { x: 30, y: 5 },
          { x: 30, y: 70 },
          { x: 80, y: 70 },
          { x: 80, y: 35 }
        ]
      }
    ],
    []
  );
  assert.strictEqual(text(routed.get('dragged')), '0,0 30,0 30,70 80,70 80,40 100,40');
  assert.strictEqual(
    text(
      router.cleanPoints([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 9, y: 0 }
      ])
    ),
    '0,0 9,0'
  );
});

test('overlaps are the stretches two lines share, not where they cross', async () => {
  const router = await made();
  const across = [
      { x: 0, y: 0 },
      { x: 100, y: 0 }
    ],
    along = [
      { x: 40, y: 0 },
      { x: 140, y: 0 }
    ],
    crossing = [
      { x: 50, y: -20 },
      { x: 50, y: 20 }
    ];
  assert.deepStrictEqual(router.overlaps([across, along, crossing]), [
    [
      { x: 40, y: 0 },
      { x: 100, y: 0 }
    ]
  ]);
});

test('two lines may only cross, each running straight on: a place where one of them turns is an overlap', async () => {
  const router = await made(),
    line = (...places) => places.map(([x, y]) => ({ x, y })),
    corner = line([-50, 0], [0, 0], [0, -50]),
    at = { x: 0, y: 0 };
  // two corners at one point; a point on a straight run is no corner
  assert.deepStrictEqual(router.overlaps([corner, line([50, 0], [0, 0], [0, 50])]), [[at, at]]);
  const crossing = [line([-50, 0], [0, 0], [50, 0]), line([0, -50], [0, 0], [0, 50])];
  assert.deepStrictEqual(router.overlaps(crossing), []);
  // where one ends is for the page to tell: it may be joined there
  assert.deepStrictEqual(router.overlaps([corner, line([0, 0], [50, 0])]), []);
  // and a route keeps off it
  const route = router.routeAround(end(50, 0, LEFT), end(0, 50, { x: 0, y: -1 }), {
    ports: [],
    lines: [corner]
  });
  assert.deepStrictEqual(router.overlaps([corner, route]), []);
});

test('where no way is clear a route goes through the least of what is in it: along a line rather than over a port', async () => {
  const router = await made(),
    wall = [];
  // ports close together all round the start but for one side, where a line runs
  for (let at = -60; at <= 60; at += 10)
    wall.push({ x: at, y: -60 }, { x: at, y: 60 }, { x: -60, y: at }, { x: 60, y: at });
  const gap = wall.filter(({ x, y }) => !(x === 60 && y === 20)),
    along = [
      { x: 40, y: 20 },
      { x: 90, y: 20 }
    ],
    from = end(0, 0, RIGHT),
    to = end(200, 0, LEFT),
    isOverPort = (points, ports) => ports.some(port => router.onPath(points, port)),
    clear = router.routeAround(from, to, { ports: gap, lines: [] }),
    beside = router.routeAround(from, to, { ports: gap, lines: [along] }),
    closed = router.routeAround(from, to, { ports: wall, lines: [] });
  assert.ok(!isOverPort(clear, gap), 'through the gap');
  assert.ok(!isOverPort(beside, gap), 'through it still, along the line there');
  assert.strictEqual(router.overlaps([along, beside]).length, 1);
  // no gap: over one port, no more
  assert.strictEqual(wall.filter(port => router.onPath(closed, port)).length, 1);
});

test('a line that runs back over itself is an overlap with what it runs along there', async () => {
  const router = await made(),
    line = (...places) => places.map(([x, y]) => ({ x, y }));
  const back = line([0, 0], [60, 0], [30, 0], [30, 50]),
    other = line([50, -50], [50, 0], [100, 0]);
  assert.ok(router.overlaps([back, other]).length > 0);
});

test('junction dots are where two lines leaving one port part', async () => {
  const router = await made();
  const dots = router.junctionDots([
    {
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 0 },
        { x: 50, y: -40 }
      ],
      fromEnd: 'pump.out',
      toEnd: 'upper.in'
    },
    {
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 0 },
        { x: 50, y: 40 }
      ],
      fromEnd: 'pump.out',
      toEnd: 'lower.in'
    },
    {
      points: [
        { x: 200, y: 0 },
        { x: 300, y: 0 }
      ],
      fromEnd: 'other.out',
      toEnd: 'far.in'
    }
  ]);
  assert.deepStrictEqual(dots, [{ x: 50, y: 0 }]);
});

test('a missing option is an error naming it', async () => {
  await assert.rejects(made({ gridSpacing: 0 }), /needs gridSpacing/);
  await assert.rejects(made({ straightOut: undefined }), /needs straightOut/);
  await assert.rejects(made({ maxShift: 1.5 }), /needs maxShift/);
});

// an end in the middle of the right side of a 40 by 40 box
const drawnEnd = (x, y, direction) => ({
  ...end(x, y, direction),
  box: { x1: x - 40, y1: y - 20, x2: x, y2: y + 20 }
});

test("a drawn line's next corner is square to the last, and the first leaves the end straight, round its box", async () => {
  const router = await made();
  const next = (from, corners, x, y) => text([router.nextCorner(from, corners, { x, y })]);
  const right = drawnEnd(0, 0, RIGHT);
  // ahead of the end: across or down from a grid step out of it
  assert.strictEqual(next(right, [], 100, 20), '100,0');
  assert.strictEqual(next(right, [], 30, 80), '10,80');
  // behind it: sideways first, clear of the box, on the side the pointer is on
  assert.strictEqual(next(right, [], -100, 10), '10,30');
  assert.strictEqual(next(right, [], -100, -10), '10,-30');
  assert.strictEqual(next(right, [], -100, 70), '10,70');
  // from a corner, or an end a line may leave any way, the nearer of across and down
  assert.strictEqual(next(right, [{ x: 50, y: 0 }], 60, 90), '50,90');
  assert.strictEqual(next(drawnEnd(0, 0, null), [], -90, 40), '-90,0');
});

test('a drawn line gets the turns that leave and reach its ends straight, its own corners kept', async () => {
  const router = await made();
  const corners = [{ x: 50, y: 0 }];
  const turned = (from, points, to) => text(router.cornersWithTurns(from, points, to));
  const right = drawnEnd(0, 0, RIGHT);
  // straight out of the end already: nothing added; else a grid step out first
  assert.strictEqual(turned(right, corners, null), '50,0');
  assert.strictEqual(turned(right, [{ x: 10, y: 60 }], null), '10,0 10,60');
  // reaching an end from ahead of it; from behind it, clear of its box or going round it
  const to = drawnEnd(100, 60, RIGHT);
  assert.strictEqual(turned(right, [{ x: 200, y: 0 }], to), '200,0 110,0 110,60');
  assert.strictEqual(turned(right, corners, to), '50,0 110,0 110,60');
  assert.strictEqual(
    turned(right, [...corners, { x: 50, y: 50 }], to),
    '50,0 50,50 50,30 110,30 110,60'
  );
  // ends a line may meet any way add no turns
  assert.strictEqual(turned(drawnEnd(0, 0, null), corners, drawnEnd(100, 60, null)), '50,0');
  assert.deepStrictEqual(corners, [{ x: 50, y: 0 }], 'the corners given stay as they were');
});

test('a route with no clear way straight out of its ends leaves them sideways, never back', async () => {
  const router = await made(),
    // two ends in line, facing each other, with a port between them
    from = end(0, 0, RIGHT, { x1: -40, y1: -10, x2: 0, y2: 10 }),
    to = end(10, 40, LEFT, { x1: 10, y1: -30, x2: 60, y2: 60 }),
    ports = [{ x: 10, y: 0 }],
    route = router.routeAround(from, to, { ports, lines: [] });
  assert.ok(!router.onPath(route, ports[0]), text(route));
  assert.ok(route[1].x >= 0, 'not back into what it leaves: ' + text(route));
});

test('a moved end keeps the shape of a two-corner route, even level with its far corner', async () => {
  const router = await made();
  // The route ran across, down at x 50, then across; its start has moved level with the
  // lower corner.
  assert.strictEqual(
    text(
      router.throughCorners(
        { x: 0, y: 40 },
        [
          { x: 50, y: 0 },
          { x: 50, y: 40 }
        ],
        { x: 100, y: 80 }
      )
    ),
    '0,40 50,40 50,80 100,80'
  );
});

test('automatic routes turn on the grid, but where they line up with an end that is not', async () => {
  const router = await made();
  const ways = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, null];
  const off = [];
  for (const a of [
    { x: 0, y: 0 },
    { x: 46, y: 5 }
  ])
    for (const b of [
      { x: 290, y: 120 },
      { x: -155, y: 46 },
      { x: 35, y: -80 },
      { x: 240, y: 0 }
    ])
      for (const da of ways)
        for (const db of ways) {
          const pts = router.routeAround(
            { ...a, direction: da, box: null },
            { ...b, direction: db, box: null },
            { ports: [], lines: [] }
          );
          for (const q of pts.slice(1, -1))
            if (
              (q.x % 10 && q.x !== a.x && q.x !== b.x) ||
              (q.y % 10 && q.y !== a.y && q.y !== b.y)
            )
              off.push(JSON.stringify({ a, da, b, db, q }));
        }
  assert.deepStrictEqual(off, []);
});
