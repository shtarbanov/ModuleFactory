/* What a box, a junction or a line that is removed leaves: its lines joined, ending in the open, or
   gone with it. The diagram editor alone, in Node. */
import assert from 'node:assert';
import test from 'node:test';
import { drawing } from './drawing.mjs';

const WAYS = ['join', 'delete', 'keep'];

/* A line from P to M, and a gauge G on a line from its junction at (160, 0). */
function branched() {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', 400, 0);
  draw.add('gauge', 'G', 160, 100, { rotation: 180 });
  draw.line('P out', 'M in');
  draw.line('G p', [160, 0]);
  return draw;
}

test('a junction left with two lines goes, its lines becoming one, whatever becomes of the lines', () => {
  const ends = onRemove => {
    const draw = branched();
    draw.remove(['G'], [], { onRemove });
    return draw.ends();
  };
  assert.deepStrictEqual(WAYS.map(ends), [
    ['M in - P out'],
    ['M in - P out'],
    ['160,0 - 160,80', '160,0 - M in', '160,0 - P out']
  ]);
  const draw = branched();
  draw.remove([], [draw.lineAt('G')]);
  assert.deepStrictEqual(
    [draw.ends(), draw.points(draw.lineAt('P')).length],
    [['M in - P out'], 2]
  );
});

test('a junction removed with what is on its branch joins its other two lines; alone, its lines stay, each ending a little way from it, or go too', () => {
  for (const what of ['box', 'line']) {
    const draw = branched(),
      [{ id }] = draw.diagram().junctions;
    draw.remove(what === 'box' ? [id, 'G'] : [id], what === 'line' ? [draw.lineAt('G')] : []);
    assert.deepStrictEqual(draw.ends(), ['M in - P out'], what);
  }
  const apart = ['140,0 - P out', '160,20 - G p', '180,0 - M in'];
  for (const [onRemove, ends] of [
    ['join', apart],
    ['keep', apart],
    ['delete', []]
  ]) {
    const draw = branched();
    draw.remove([draw.diagram().junctions[0].id], [], { onRemove });
    assert.deepStrictEqual(draw.ends(), ends, onRemove);
    assert.ok(draw.lines().every(({ corners }) => !corners));
  }
});

test('with reroute off, boxes joined to a line with corners of its own and removed again leave its corners', () => {
  const corners = [
      [300, 0],
      [300, 200]
    ],
    left = reroute => {
      const draw = drawing({ reroute });
      draw.add('pump', 'P', 0, 0);
      draw.add('meter', 'M', 400, 200);
      draw.setCorners(draw.line('P out', 'M in'), corners);
      draw.add('gauge', 'G', 160, -100);
      draw.put('G', 160, -20);
      draw.add('valve', 'V', 300, 100, { rotation: 90 });
      const pieces = draw.links().length;
      draw.remove(['G', 'V']);
      return [pieces, draw.ends(), draw.lines()[0].corners?.map(({ x, y }) => [x, y]) ?? null];
    };
  assert.deepStrictEqual(left(false), [4, ['M in - P out'], corners]);
  assert.deepStrictEqual(left(true), [3, ['M in - P out'], null]);
});

test('removing a box that went into a line joins the line again, as it ran', () => {
  for (const kind of ['valve', 'threeWay', 'check', 'throttle']) {
    const draw = drawing();
    draw.add('pump', 'P', 0, 0);
    draw.add('meter', 'M', 400, 0);
    draw.line('P out', 'M in');
    const before = draw.paths();
    draw.add(kind, 'V', 200, 0);
    assert.strictEqual(draw.lines().length, 2, kind);
    draw.remove(['V']);
    assert.deepStrictEqual([draw.ends(), draw.paths()], [['M in - P out'], before], kind);
  }
});

test('removing a box with two lines drawn to it joins them too', () => {
  const draw = drawing();
  draw.add('pump', 'P', 0, 0);
  draw.add('meter', 'M', -200, 0);
  draw.add('meter', 'N', 200, 0);
  draw.line('M out', 'P in');
  draw.line('P out', 'N in');
  draw.remove(['P']);
  assert.deepStrictEqual(draw.ends(), ['M out - N in']);
});

test('removing a box with three lines leaves them meeting at a junction in its place', () => {
  for (const reroute of [true, false]) {
    const draw = drawing({ reroute });
    draw.add('threeWay', 'V', 0, 0);
    // each port's line goes on away from it to a pump on that side
    ['a', 'p', 'r'].forEach((port, i) => {
      const x = draw.portAt('V', port)[0] < 0 ? -200 : 200;
      draw.add('pump', 'P' + i, x, (i - 1) * 100);
      draw.line('V ' + port, `P${i} ${x < 0 ? 'out' : 'in'}`);
    });
    const ids = draw.lines().map(({ id }) => id);
    draw.remove(['V']);
    assert.deepStrictEqual(draw.junctions(), [[0, 0, 3]]);
    assert.deepStrictEqual(
      draw.links().map(({ id }) => id),
      ids
    );
  }
});

test('a box removed from a line it sits on leaves that line whole, whatever becomes of the lines', () => {
  for (const onRemove of WAYS) {
    const draw = drawing({ onRemove });
    draw.add('pump', 'P', -150, 0);
    draw.add('bender', 'E', 150, 80);
    draw.line('P out', 'E p');
    const before = draw.paths();
    draw.add('gauge', 'G', -80, -20);
    assert.strictEqual(draw.junctions().length, 1);
    draw.remove(['G']);
    assert.deepStrictEqual(
      [draw.junctions(), draw.ends(), draw.paths()],
      [[], ['E p - P out'], before],
      onRemove
    );
  }
});

test('with its lines kept, each ends in the open where its port was', () => {
  const draw = drawing({ onRemove: 'keep' });
  draw.add('pump', 'P', 0, 0);
  draw.add('check', 'V', 200, 0);
  draw.add('meter', 'M', 400, 0);
  draw.line('P out', 'V in');
  draw.line('V out', 'M in');
  const ports = ['in', 'out'].map(port => draw.portAt('V', port));
  draw.remove(['V']);
  assert.deepStrictEqual(draw.openEnds(), ports);
  assert.deepStrictEqual(draw.ends(), ['180,0 - P out', '220,0 - M in']);
});
