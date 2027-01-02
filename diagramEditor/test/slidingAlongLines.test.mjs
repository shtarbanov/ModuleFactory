/* Boxes that sit on a line, moved along it: their junctions sliding with them past ports, corners
   and other junctions, and left behind as they move off it. The diagram editor alone, in Node. */
import assert from 'node:assert';
import test from 'node:test';
import { drawing } from './drawing.mjs';

/* What there is now: the junctions, and how many things look joined and are not. */
const junctionsOf = draw => draw.junctions().map(([x, y, count]) => `${x},${y}: ${count}`);

test('a box on a line slides along it with its junction, and leaves it moving away', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', 300, 0);
  draw.line('P out', 'M in');
  draw.add('gauge', 'G', 150, 100);
  for (const [y, x] of [
    [-20, 150],
    [-20, 220],
    [-60, 220],
    [-20, 220]
  ]) {
    draw.put('G', x, y);
    assert.deepStrictEqual([draw.at('G'), junctionsOf(draw)], [[x, y], [x + ',0: 3']]);
    // (away from it, a line of its own to it)
    assert.strictEqual(draw.lines().length, y === -60 ? 3 : 2);
  }
  assert.deepStrictEqual(draw.ends(), ['220,0 - G p', '220,0 - M in', '220,0 - P out']);
  const drag = draw.drag(['G']);
  drag.to(30, 0);
  const [{ id }] = draw.diagram().junctions;
  assert.ok(drag.moved().includes(id), 'its junction goes along');
});

/* A gauge G right on the port of `beside` (a meter F or a pump P), where a line leaves to the right, and
   the box `name` moved by dx. */
function movedAtPort(beside, name, dx) {
  const draw = drawing();
  if (beside === 'F') draw.add('meter', 'F', -20, 0);
  else draw.add('pump', 'P', 0, 30, { rotation: 270 });
  draw.add('bender', 'E', 230, 0);
  draw.line(beside + ' out', 'E p');
  draw.add('gauge', 'G', 0, -20);
  const drag = draw.drag([name]),
    look = () => [draw.junctions().map(([x, y]) => [x, y]), draw.paths(), draw.overlaps()];
  drag.to(dx, 0);
  const during = look();
  drag.letGo();
  assert.deepStrictEqual(look(), during, 'let go, it is as it was moved');
  return { gaugeX: draw.at('G')[0], during };
}

test('a box right on a port slides along the line leaving there, with its junction', () => {
  for (const beside of ['F', 'P'])
    assert.deepStrictEqual(
      movedAtPort(beside, 'G', 40),
      { gaugeX: 40, during: [[[40, 0]], ['0,0 40,0', '200,0 40,0'], []] },
      beside
    );
});

test('moving what a box sits on away or past it leaves it where it is; into it pushes it', () => {
  for (const [beside, dx, gaugeX, junctionX] of [
    ['F', -40, 0, 0],
    ['F', 30, 30, 30],
    ['P', 40, 0, 40]
  ]) {
    const { gaugeX: x, during } = movedAtPort(beside, beside, dx);
    assert.deepStrictEqual(
      [x, during[0], during[2]],
      [gaugeX, [[junctionX, 0]], []],
      `${beside} by ${dx}`
    );
  }
});

test('a box a grid step from a port or a corner slides right up to it, its line straight beyond', () => {
  const slid = (end, dx) => {
    const draw = drawing();
    draw.add('pump', 'P', -150, 0);
    if (end === 'port') draw.add('threeWay', 'V', 30, 0);
    else draw.add('gauge', 'V', 10, 120, { rotation: 180 });
    draw.line('P out', 'V p');
    draw.add('gauge', 'G', 0, -20);
    const drag = draw.drag(['G']),
      look = () => [
        draw.junctions().map(([x]) => x),
        draw.points(draw.lineAt('G')).map(String).sort(),
        draw.overlaps()
      ];
    drag.to(dx, 0);
    const during = look();
    drag.letGo();
    assert.deepStrictEqual(look(), during);
    return during;
  };
  const onIt = [[10], ['10,0', '10,0'], []];
  assert.deepStrictEqual(slid('port', 10), onIt);
  // the box there pushed on
  assert.deepStrictEqual(slid('port', 20), [[20], ['20,0', '20,0'], []]);
  assert.deepStrictEqual(slid('corner', 10), onIt);
  assert.deepStrictEqual(slid('corner', 20), [[10], ['10,0', '20,0'], []]);
});

/* A line from P to E, branches off it down to B0… at these places, and gauges G0… on it at those. */
function branchedLine(branches, gauges, [from, to]) {
  const draw = drawing();
  draw.add('pump', 'P', from, 0);
  draw.add('bender', 'E', to, 0);
  draw.line('P out', 'E p');
  branches.forEach((x, i) => {
    draw.add('bender', 'B' + i, x + 70, 80 + i * 60);
    draw.line(`B${i} p`, [x, 0]);
  });
  gauges.forEach((x, i) => draw.add('gauge', 'G' + i, x, -20));
  return draw;
}

test('a box moved along a line past another junction: its line meets the others there, and leaves them again', () => {
  const made = () => branchedLine([40], [-20], [-110, 200]),
    look = draw => {
      assert.deepStrictEqual(draw.overlaps(), []);
      // (the branch as it was, the box right on the line)
      assert.strictEqual(draw.points(draw.lineAt('B0')).length, 3);
      assert.ok(draw.hasNoLength(draw.lineAt('G0')));
      return junctionsOf(draw);
    },
    apart = x => [`${x},0: 3`, '40,0: 3'].sort((a, b) => parseInt(a) - parseInt(b)),
    together = ['40,0: 4'];
  // in one move, past it and back
  const draw = made(),
    start = draw.diagram(),
    before = structuredClone(start),
    drag = draw.drag(['G0']);
  for (const [dx, x] of [
    [40, 20],
    [120, 100],
    [20, 0],
    [100, 80]
  ]) {
    drag.to(dx, 0);
    assert.deepStrictEqual(look(draw), apart(x));
  }
  drag.letGo();
  assert.deepStrictEqual(look(draw), apart(80));
  assert.deepStrictEqual(start, before);
  // dropped on it, and moved off either way
  const other = made();
  for (const [dx, junctions] of [
    [60, together],
    [50, apart(90)],
    [-50, together],
    [-80, apart(-40)]
  ]) {
    other.move(['G0'], dx, 0);
    assert.deepStrictEqual(look(other), junctions);
  }
});

test('a box moved off a junction, past the next one and back leaves all as it was', () => {
  const draw = branchedLine([0, 60], [0], [-110, 200]),
    { boxes, junctions, lines } = structuredClone(draw.diagram()),
    drag = draw.drag(['G0']);
  for (const dx of [100, 30, 100]) {
    drag.to(dx, 0);
    assert.deepStrictEqual([draw.lines().length, draw.overlaps()], [6, []]);
  }
  drag.to(0, 0);
  const now = draw.diagram();
  assert.deepStrictEqual([now.boxes, now.junctions, now.lines], [boxes, junctions, lines]);
});

test('boxes moved together past junctions each join the line where they are, and nothing else changes', () => {
  const draw = branchedLine([0, 60], [-100, -60], [-200, 300]),
    drag = draw.drag(['G0', 'G1']),
    look = () => {
      assert.deepStrictEqual(draw.overlaps(), []);
      for (const name of ['G0', 'G1']) assert.ok(draw.hasNoLength(draw.lineAt(name)));
      return junctionsOf(draw);
    };
  // both before the junctions, one on each, one between them, both past them
  for (const [dx, junctions] of [
    [20, ['-80,0: 3', '-40,0: 3', '0,0: 3', '60,0: 3']],
    [100, ['0,0: 4', '40,0: 3', '60,0: 3']],
    [130, ['0,0: 3', '30,0: 3', '60,0: 3', '70,0: 3']],
    [220, ['0,0: 3', '60,0: 3', '120,0: 3', '160,0: 3']]
  ]) {
    drag.to(dx, 0);
    assert.deepStrictEqual(look(), junctions);
  }
  drag.letGo();
  assert.deepStrictEqual(look(), ['0,0: 3', '60,0: 3', '120,0: 3', '160,0: 3']);
});

test('boxes moved back past the one their line leaves: lines at right angles, none doubling back on itself', () => {
  for (const count of [1, 2, 3]) {
    const gauges = Array.from({ length: count }, (_, i) => 140 + i * 30),
      draw = branchedLine([], gauges, [0, 300]),
      drag = draw.drag(gauges.map((_, i) => 'G' + i));
    for (const dx of [-140, -180, -240, -290]) {
      drag.to(dx, 0);
      for (const { id } of draw.lines()) {
        const points = draw
          .points(id)
          .filter((q, i, all) => !i || String(q) !== String(all[i - 1]));
        points.forEach(([x, y], i) => {
          if (!i) return;
          const [px, py] = points[i - 1],
            [nx, ny] = points[i + 1] ?? [x, y],
            what = `${count} by ${dx}: ${points.join(' ')}`;
          assert.ok(x === px || y === py, 'slanted, ' + what);
          assert.ok((x - px) * (nx - x) + (y - py) * (ny - y) >= 0, 'doubles back, ' + what);
        });
      }
    }
  }
});

test('a branch further along its line: its own line turns the short way, not back over itself', () => {
  const lengths = [100, 110, 120, 130].map(x => {
    const draw = drawing();
    draw.add('pump', 'P', 0, 0);
    draw.add('bender', 'E', 250, 0);
    draw.line('P out', 'E p');
    draw.add('bender', 'B', 170, 80);
    draw.line('B p', [x, 0]);
    return draw
      .points(draw.lineAt('B'))
      .reduce(
        (sum, [x, y], i, all) => sum + (i && Math.hypot(x - all[i - 1][0], y - all[i - 1][1])),
        0
      );
  });
  assert.deepStrictEqual(lengths, [120, 110, 100, 90]);
});
