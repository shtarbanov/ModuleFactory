/* What touches connects: boxes dropped into lines, ends and lines put on others, lines laid over
   ports; and nothing that is connected comes apart. The diagram editor alone, in Node. */
import assert from 'node:assert';
import test from 'node:test';
import { drawing, drawingOf, randomFrom } from './drawing.mjs';

const KINDS = ['pump', 'bender', 'valve', 'gauge', 'tank', 'threeWay'];
/* Some boxes close together and lines between their ports and places. */
function crowded(random, reroute) {
  const draw = drawing({ reroute }),
    ends = [];
  for (let i = 2 + random(4); i > 0; i--) {
    const id = 'box' + i;
    draw.add(KINDS[random(KINDS.length)], id, (random(17) - 8) * 20, (random(13) - 6) * 20, {
      rotation: random(4) * 90
    });
    ends.push(...Object.keys(draw.box(id).ports).map(port => id + ' ' + port));
  }
  const end = () =>
    random(3) ? ends[random(ends.length)] : [(random(33) - 16) * 10, (random(25) - 12) * 10];
  for (let i = 3 + random(6); i > 0; i--) {
    const [from, to] = [end(), end()];
    if (String(from) !== String(to)) draw.line(from, to);
  }
  return draw;
}
const EDITS = {
  'moving a box'(draw, random) {
    const { boxes } = draw.diagram(),
      moving = draw.drag([boxes[random(boxes.length)].id]);
    for (let step = 0; step < 2; step++) moving.to((random(31) - 15) * 10, (random(31) - 15) * 10);
    moving.letGo();
  },
  'turning a box'(draw, random) {
    const { boxes } = draw.diagram();
    draw.turn([boxes[random(boxes.length)].id], ['rotateRight', 'flip'][random(2)]);
  },
  'dragging a segment'(draw, random) {
    const lines = draw.lines(),
      { id } = lines[random(lines.length)];
    draw.moveSegment(id, random(draw.points(id).length - 1), (random(31) - 15) * 10);
  },
  'drawing a line'(draw, random) {
    const place = () => [(random(33) - 16) * 10, (random(25) - 12) * 10],
      [from, to] = [place(), place()];
    if (from[0] !== to[0] && from[1] !== to[1])
      draw.line(from, to, { corners: [[to[0], from[1]]] });
  }
};
/* The groups of ports that were connected and are not any more, not through a box either that was not
   connected to them (one put into a line counts as connected through it). */
function comeApart(before, after) {
  const boxOf = name => name.split(' ')[0];
  return before.filter(group => {
    const theirs = new Set(group.map(boxOf)),
      reached = new Set([group[0]]);
    for (const name of reached)
      for (const other of after.find(each => each.includes(name)) ?? []) {
        reached.add(other);
        if (theirs.has(boxOf(other))) continue;
        for (const port of after.flat()) if (boxOf(port) === boxOf(other)) reached.add(port);
      }
    return !group.every(name => reached.has(name));
  });
}

for (const [what, edit] of Object.entries(EDITS))
  test(what + ' takes nothing apart that is connected', () => {
    const random = randomFrom(55433);
    for (let round = 0; round < 50; round++) {
      const draw = crowded(random, round % 2 === 0);
      if (!draw.lines().length) continue;
      const before = draw.groups();
      edit(draw, random);
      assert.deepStrictEqual(comeApart(before, draw.groups()), [], 'round ' + round);
    }
  });

test('lines run at right angles and through no point twice, whichever stretch of one is dragged', () => {
  const random = randomFrom(31);
  const check = (draw, what) => {
    for (const { id } of draw.lines())
      draw.points(id).forEach(([x, y], i, points) => {
        if (!i) return;
        const [dx, dy] = [x - points[i - 1][0], y - points[i - 1][1]];
        assert.ok(!dx !== !dy, what + ': ' + points.join(' '));
      });
  };
  for (let round = 0; round < 60; round++) {
    const draw = crowded(random, round % 2 === 0);
    check(draw, 'round ' + round);
    if (!draw.lines().length) continue;
    EDITS['dragging a segment'](draw, random);
    check(draw, 'round ' + round + ', dragged');
  }
});

/* Which ports of this box are connected together: 'a+r'. */
const portsTogether = (draw, name) =>
  draw
    .groups()
    .map(group => group.filter(end => end.startsWith(name + ' ')).map(end => end.split(' ')[1]))
    .filter(ports => ports.length)
    .map(ports => ports.sort().join('+'))
    .sort();
/* A diagram just opened with these boxes and lines, in place at once: nothing is put down, only what
   lies right on something connects. */
function opened(boxes, lines) {
  const draw = drawing({ reroute: false });
  for (const [kind, id, x, y, rotation] of boxes) draw.place(kind, id, x, y, { rotation });
  draw.open(lines);
  return draw;
}

test('a segment dragged beside a box joins no two of its ports that were apart', () => {
  // (the tank's line runs straight through the other box while the segment is put down)
  const draw = opened(
    [
      ['threeWay', 'V', -140, 60, 270],
      ['tank', 'T', 60, -50, 270]
    ],
    [
      ['V r', 'V a', [[-130, 40]]],
      ['V p', [-80, 100]],
      ['T l', 'V p'],
      [[0, 60], 'V a'],
      ['V r', [-180, 120]]
    ]
  );
  assert.deepStrictEqual(portsTogether(draw, 'V'), ['a+r', 'p']);
  draw.moveSegment(draw.lines()[3].id, 0, 60);
  assert.deepStrictEqual(portsTogether(draw, 'V'), ['a+r', 'p']);
});

test('a box moved onto a line goes into it, its two ports staying apart, also when it was connected already', () => {
  const draw = opened(
    [
      ['bender', 'S1', 60, 60, 270],
      ['bender', 'S2', 100, -80, 180],
      ['throttle', 'R', 180, 20, 90],
      ['pump', 'P', 60, 140, 0],
      ['bellows', 'S3', -20, 60, 270],
      ['ring', 'S4', 80, -140, 0]
    ],
    [
      [[-80, 120], 'S2 p'],
      ['R a', [-120, 40]],
      [
        [-120, 40],
        [-200, 40]
      ],
      ['S3 p', 'R a'],
      ['P out', 'S4 p'],
      [[-200, 140], 'P in'],
      ['S2 p', 'S3 p'],
      ['S3 p', [-120, 40]],
      ['S4 p', 'R a'],
      [[60, -100], 'R a']
    ]
  );
  assert.deepStrictEqual(portsTogether(draw, 'P'), ['in', 'out']);
  draw.put('P', 0, 120);
  assert.deepStrictEqual(portsTogether(draw, 'P'), ['in', 'out']);
});

test('a line dragged connects nothing to its ends that stay where they are: other lines keep off them', () => {
  const draw = opened(
      [['tank', 'T', -110, -80, 180]],
      [
        [[50, 20], 'T l'],
        [
          [-10, 20],
          [90, -80],
          [
            [10, 20],
            [10, -30],
            [70, -30],
            [70, -80]
          ]
        ]
      ]
    ),
    loose = draw.openEnds().length;
  // its upright part, 20 to the right (the tank's line could run straight over its end)
  draw.moveSegment(draw.lines()[1].id, 1, 20);
  assert.deepStrictEqual([draw.lines().length, draw.openEnds().length], [2, loose]);
});

test('with reroute off, a line keeps its path as a box goes into it; on, a line joined again is routed anew', () => {
  // a pump and a meter apart in both directions: their line bends
  const withValve = (reroute, corners) => {
    const draw = drawing({ reroute });
    draw.add('pump', 'P', 0, 0);
    draw.add('meter', 'M', 400, 200);
    const id = draw.line('P out', 'M in');
    if (corners) draw.setCorners(id, corners);
    const before = draw.points(id);
    draw.add('valve', 'V', (before[0][0] + before[1][0]) / 2, before[0][1]);
    return { draw, before };
  };
  const { draw: kept, before } = withValve(false),
    path = before.map(([x, y]) => ({ x, y }));
  assert.strictEqual(kept.lines().length, 2);
  for (const { id } of kept.lines())
    for (const [x, y] of kept.points(id))
      assert.ok(kept.router.onPath(path, { x, y }), x + ',' + y);
  const { draw: anew } = withValve(true, [
    [300, 0],
    [300, 200]
  ]);
  anew.remove(['V']);
  assert.deepStrictEqual(
    anew.lines().map(({ corners }) => corners),
    [null]
  );
});

test('a box dropped into a line takes the place of what ran between its ports, however many are on it', () => {
  const dropped = (kind, y) => {
    const draw = drawing();
    draw.add('pump', 'P', -150, 0);
    draw.add('bender', 'E', 150, 0);
    draw.line('P out', 'E p');
    draw.add(kind, 'X', 0, y);
    return draw.ends();
  };
  assert.deepStrictEqual(dropped('check', 0), ['E p - X out', 'P out - X in']);
  assert.deepStrictEqual(dropped('tank', 10), ['E p - X r', 'P out - X l']);
});

test('a box dropped where two lines that look different meet goes in between them, and out again', () => {
  const draw = drawingOf([
    [[-200, 0], [0, 0], { looks: 'red' }],
    [[0, 0], [200, 0], { looks: 'green' }]
  ]);
  draw.add('valve', 'V', 0, 0);
  assert.deepStrictEqual([draw.looks(), draw.junctions()], [['green', 'red'], []]);
  assert.strictEqual(draw.ends().filter(line => line.includes('V ')).length, 2);
  draw.remove(['V']);
  assert.deepStrictEqual([draw.looks(), draw.junctions().length], [['green', 'red'], 1]);
});

test('a box dropped where three lines meet keeps the third there', () => {
  const draw = drawingOf([
    [[-200, 0], [0, 0], { looks: 'red' }],
    [[0, 0], [200, 0], { looks: 'green' }],
    [
      [0, 0],
      [0, 100]
    ]
  ]);
  draw.add('valve', 'V', 0, 0);
  assert.ok(draw.looks().includes('plain'));
  assert.ok(draw.junctions().some(([x, y]) => x === 0 && y === 0));
});

test("a line's open end put on a line joins it there", () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', 300, 0);
  draw.line('P out', 'M in');
  draw.add('pump', 'Q', 150, 150);
  draw.line('Q out', [240, 150]);
  draw.move([[240, 150]], -90, -150);
  assert.deepStrictEqual(draw.arms(), [[150, 0, 'ESW']]);
  assert.deepStrictEqual(draw.ends(), ['150,0 - M in', '150,0 - P out', '150,0 - Q out']);
});

test('an open end put on a line with corners of its own: the line routed anew, or its corners kept with reroute off', () => {
  const corners = [
      [300, 0],
      [300, 200]
    ],
    dropped = reroute => {
      const draw = drawing({ reroute });
      draw.add('pump', 'P', 0, 0);
      draw.add('meter', 'M', 400, 200);
      draw.setCorners(draw.line('P out', 'M in'), corners);
      draw.add('pump', 'Q', 160, 150);
      draw.line('Q out', [240, 150]);
      draw.move([[240, 150]], -80, -150);
      // the two pieces of the line
      return ['P', 'M'].map(
        name => draw.lineOf(draw.lineAt(name)).corners?.map(({ x, y }) => [x, y]) ?? null
      );
    };
  assert.deepStrictEqual(dropped(false), [null, corners]);
  assert.deepStrictEqual(dropped(true), [null, null]);
});

test('a box put on lines whose open ends are inside it joins them at its ports, nothing of them left inside', () => {
  // the gap between the two ends: narrower than the box, as wide, one end beyond its port
  for (const [left, right] of [
    [-20, 20],
    [-30, 30],
    [0, 20]
  ]) {
    const draw = drawingOf([
      [
        [-120, 20],
        [left, 20]
      ],
      [
        [right, 20],
        [120, 20]
      ]
    ]);
    draw.add('pump', 'P', 0, -40);
    draw.move(['P'], 0, 60);
    assert.deepStrictEqual(draw.paths(), ['-120,20 -30,20', '120,20 30,20'], left + ' to ' + right);
    assert.deepStrictEqual([draw.junctions(), draw.isJoined('P')], [[], true]);
  }
  // an end past a port but not inside stays: a gauge on a line, near its open end
  const draw = drawingOf([
    [
      [-100, 0],
      [60, 0]
    ]
  ]);
  draw.add('gauge', 'G', 0, -20);
  assert.deepStrictEqual(draw.paths(), ['-100,0 0,0', '0,0 60,0']);
});

test('a line that ends on another joins it, also when both lead to one box, whichever way they run', () => {
  const open = [200, -100],
    onLine = [-100, 60],
    corner = { corners: [[-100, 0]] },
    far = [-100, 200];
  for (const startsAtBox of [true, false])
    for (const from of ['port', 'open end', 'open end moved']) {
      const draw = drawing();
      draw.add('pump', 'P', 0, 0);
      if (startsAtBox) draw.line('P in', far, corner);
      else draw.line(far, 'P in', corner);
      if (from === 'port') draw.line('P out', onLine);
      else {
        draw.line('P out', open);
        if (from === 'open end') draw.line(open, onLine);
        else draw.move([open], onLine[0] - open[0], onLine[1] - open[1]);
      }
      // only the far end of the first line is still open
      assert.deepStrictEqual(draw.openEnds(), [far], from);
    }
});

test('lines moved to run over the same stretch, joined at both its ends, become one there', () => {
  /* A line down the grid from `top` to `bottom`, moved onto one that comes in from the right and runs
     down to y 100, looking otherwise or not; what there is then. */
  const onto = (top, bottom, looks = 'plain') => {
    const draw = drawingOf([[[200, 0], [10, 100], { corners: [[10, 0]], looks }]]);
    draw.moveSegment(draw.line([0, top], [0, bottom]), 0, 10);
    return draw.paths();
  };
  // their ends past each other, far past, and in the middle
  assert.deepStrictEqual(onto(90, 200), ['10,200 10,0 200,0']);
  assert.deepStrictEqual(onto(50, 200), ['10,200 10,0 200,0']);
  assert.deepStrictEqual(onto(30, 60), ['10,100 10,0 200,0']);
  assert.deepStrictEqual(onto(90, 200, 'red'), ['10,200 10,90', '10,90 10,0 200,0']);
  assert.deepStrictEqual(onto(30, 60, 'red'), ['10,100 10,60', '10,30 10,0 200,0', '10,30 10,60']);
});

test('a line dragged over one it already meets becomes one with it up to where they part, a loop there kept', () => {
  /* A pump whose one line meets a loop at (0, 0), dragged down onto the top of that loop. */
  const dragged = looks => {
    const draw = drawing(),
      aroundLoop = [
        [-100, 0],
        [-100, 60]
      ];
    draw.add('pump', 'P', 150, -30);
    const loop = draw.line([0, 0], [0, 60], { corners: aroundLoop });
    draw.line([0, 0], [0, 60]);
    const top = draw.line('P in', [0, 0], {
      corners: [
        [-60, -30],
        [-60, -10],
        [0, -10]
      ],
      looks
    });
    draw.line('P out', [0, 60], {
      corners: [
        [300, -30],
        [300, 60]
      ]
    });
    const round = (draw.lineOf(loop) ?? draw.lines().find(({ id }) => draw.points(id).length > 3))
      .id;
    draw.setCorners(round, draw.points(round)[0][1] === 0 ? aroundLoop : aroundLoop.toReversed(), {
      joins: false
    });
    const drag = draw.dragSegment(top, 2);
    drag.by(10);
    const would = drag.wouldBe();
    assert.ok(
      would.joined.some(({ x, y }) => x === -60 && y === 0),
      'joined where they part'
    );
    assert.deepStrictEqual(draw.editor.overlaps(would), []);
    drag.letGo();
    assert.deepStrictEqual(draw.overlaps(), []);
    return [
      draw
        .junctions()
        .map(([x, y]) => x + ',' + y)
        .sort(),
      draw.paths()
    ];
  };
  const others = [
    '-60,0 -100,0 -100,60 0,60',
    '-60,0 -60,-30 120,-30',
    '0,60 300,60 300,-30 180,-30'
  ];
  assert.deepStrictEqual(dragged('plain'), [
    ['-60,0', '0,60'],
    [...others, '-60,0 0,0 0,60'].sort()
  ]);
  assert.deepStrictEqual(dragged('red'), [
    ['-60,0', '0,0', '0,60'],
    [...others, '-60,0 0,0', '0,0 0,60'].sort()
  ]);
});

test('a line drawn along a T of lines is joined to them, and the joining ends', () => {
  const draw = drawing({ reroute: false });
  draw.add('threeWay', 'V', 0, 0);
  draw.add('bellows', 'E', 140, 0);
  draw.add('tank', 'T', 70, 30);
  draw.line('V a', 'E p', {
    corners: [
      [40, 0],
      [40, -60],
      [70, -60],
      [70, 0]
    ]
  });
  draw.line('T c', [70, 0]);
  draw.line([-150, 50], 'V p');
  draw.line('V p', [70, 0]);
  draw.line('V p', [-130, 0]);
  // (shortened at the T, the router took it along the tank's line, back and forth without end)
  draw.line('V p', 'E p', { corners: [[0, 0]] });
  assert.ok(draw.joinedTo('V p').includes('E p'));
});

test('every line is one that can be seen: those sharing a port end at it, and what touches has none until pulled apart', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'F', 200, -100);
  draw.add('meter', 'G', 200, 100);
  draw.line('P out', 'F in');
  draw.line('P out', 'G in');
  const seen = () => [draw.lines().length, draw.lines().some(({ id }) => draw.hasNoLength(id))];
  assert.deepStrictEqual(seen(), [2, false]);
  draw.add('gauge', 'M', 30, -20);
  assert.deepStrictEqual(seen(), [2, false]);
  assert.ok(draw.joinedTo('M p').includes('P out'));
  draw.put('M', 30, -80);
  assert.deepStrictEqual(seen(), [3, false]);
  assert.ok(draw.joinedTo('M p').includes('P out'));
  draw.put('M', 30, -20);
  assert.deepStrictEqual(seen(), [2, false]);
});

test('a port connects to the line it lands on, whether it has a line already or not, once and for all', () => {
  for (const hasLine of [false, true]) {
    const draw = drawing();
    draw.add('pump', 'P', -150, 0);
    draw.add('bender', 'E', 150, 0);
    draw.line('P out', 'E p');
    draw.add('gauge', 'G', 0, -120);
    if (hasLine) {
      draw.add('chamber', 'C', 100, -150);
      draw.line('G p', 'C p');
    }
    draw.put('G', 0, -20);
    const once = structuredClone(draw.diagram());
    draw.connect(['G']);
    assert.deepStrictEqual(draw.diagram(), once);
    assert.deepStrictEqual(draw.ends(), [
      ...(hasLine ? ['0,0 - C p'] : []),
      '0,0 - E p',
      '0,0 - G p',
      '0,0 - P out'
    ]);
  }
});

test('a line connects to a port it is laid over, drawn, dragged or given corners alike, and keeps its shape', () => {
  const over = [
      [60, 0],
      [60, -100],
      [340, -100],
      [340, 0]
    ],
    ways = {
      drawn: draw => draw.line('A a', 'B p', { corners: over }),
      given: draw => draw.setCorners(draw.line('A a', 'B p'), over),
      dragged: draw =>
        draw.moveSegment(
          draw.line('A a', 'B p', { corners: over.map(([x, y]) => [x, y && -60]) }),
          2,
          -40
        )
    };
  for (const [way, lay] of Object.entries(ways)) {
    const draw = drawing();
    draw.add('throttle', 'A', 0, 0);
    draw.add('throttle', 'B', 400, 0);
    // its port is at (200, -100)
    draw.add('gauge', 'G', 200, -120);
    lay(draw);
    assert.ok(draw.isJoined('G'), way);
    assert.deepStrictEqual(
      draw.paths(),
      ['20,0 60,0 60,-100 200,-100', '200,-100 340,-100 340,0 380,0'],
      way
    );
  }
});

test('a line routed over a port nothing is joined to joins it at once; a port with a line it leaves', () => {
  let seed = 55,
    joinedOver = 0;
  const random = n => (seed = (seed * 16807) % 2147483647) % n,
    kinds = ['pump', 'throttle', 'gauge', 'meter'];
  for (let round = 0; round < 60; round++) {
    const draw = drawing(),
      names = Array.from({ length: 6 }, (_, i) => {
        draw.add(kinds[random(4)], 'box' + i, random(24) * 10, random(20) * 10);
        return 'box' + i;
      }),
      portsOf = name => Object.keys(draw.box(name).ports).map(port => name + ' ' + port);
    // free ports lying on a line they are not joined to, which does not lead to their box
    const looseOnLines = () =>
      names.flatMap(name =>
        portsOf(name).filter(port => {
          if (draw.joinedTo(port).length > 1) return false;
          const [x, y] = draw.portAt(...port.split(' '));
          return draw.lines().some(({ id, from }) => {
            const points = draw.points(id).map(([x, y]) => ({ x, y }));
            return (
              draw.router.onPath(points, { x, y }) &&
              !draw.joinedToEnd(from).some(end => end.startsWith(name + ' '))
            );
          });
        })
      );
    for (let i = 0; i < 5; i++) {
      const [a, b] = [names[random(6)], names[random(6)]].map(portsOf),
        [from, to] = [a[random(a.length)], b[random(b.length)]],
        before = draw.lines().length;
      if (from === to || !draw.line(from, to)) continue;
      assert.deepStrictEqual(looseOnLines(), [], 'round ' + round);
      if (draw.lines().length > before + 1) joinedOver++;
    }
  }
  assert.ok(joinedOver > 0);
});

test('a port put where another port of its box is connected is not joined, and the place is listed; not while it is moved', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('gauge', 'G', 200, 0);
  draw.line('P in', 'G p');
  draw.line('P out', [100, 100]);
  assert.deepStrictEqual(draw.overlaps(), []);
  // the gauge's port on the pump's outlet, the gauge being joined to its inlet
  const [[outX, outY], [x, y]] = [draw.portAt('P', 'out'), draw.portAt('G', 'p')],
    moving = draw.drag(['G']),
    at = { x: outX, y: outY },
    isListed = () =>
      draw.overlaps().some(place => JSON.stringify(place) === JSON.stringify([at, at]));
  moving.to(outX - x, outY - y);
  assert.strictEqual(isListed(), false, 'while it is moved');
  moving.letGo();
  assert.deepStrictEqual(draw.portAt('G', 'p'), [outX, outY], 'right on it');
  assert.ok(!draw.joinedTo('G p').includes('P out'));
  assert.strictEqual(isListed(), true);
  draw.move(['G'], 0, -100);
  assert.deepStrictEqual(draw.overlaps(), []);
});

test('a line keeps off the other ports of its own boxes; with no other way, the port it runs over is listed', () => {
  const draw = drawing(),
    isOver = (id, ...port) => {
      const [x, y] = draw.portAt(...port);
      return draw.router.onPath(
        draw.points(id).map(([x, y]) => ({ x, y })),
        { x, y }
      );
    };
  // the throttle's port straight above the other's r, with its p between them
  draw.add('throttle', 'T', 0, 0);
  draw.add('threeWay', 'V', 40, 20);
  const id = draw.line('T a', 'V r');
  assert.strictEqual(isOver(id, 'V', 'p'), false);
  assert.deepStrictEqual(draw.overlaps(), []);
  // through corners of its own, over p: listed there
  draw.setCorners(id, [
    [30, 0],
    [30, 10],
    [20, 10]
  ]);
  assert.strictEqual(isOver(id, 'V', 'p'), true);
  assert.deepStrictEqual(draw.overlaps(), [
    [
      { x: 20, y: 20 },
      { x: 20, y: 20 }
    ]
  ]);
});
