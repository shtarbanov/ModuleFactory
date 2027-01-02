/* The line router routes again only the lines something in their way changed for (routeLines): the
   others are kept, and all run as if routed anew. */
import assert from 'node:assert';
import test from 'node:test';
import { lineRouter } from '../lineRouter.js';

const OPTIONS = { gridSpacing: 10, straightOut: 16, maxShift: 8 },
  WAYS = [null, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/* Numbers that look random, the same ones each run. */
function randomNumbers(seed) {
  let state = seed;
  return below => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * below);
  };
}

// lines and ports crowded in a small place, so that most changes are in the way of something (in a
// larger one, routes wrongly kept were hardly ever met)
for (const [lineCount, portCount] of [
  [6, 4],
  [10, 3]
])
  for (const seed of [1, 2, 3, 4, 5, 6])
    test(`after any change, lines run as if all were routed anew (${lineCount} lines, changes ${seed})`, () => {
      const router = lineRouter.create(OPTIONS),
        random = randomNumbers(seed),
        place = () => ({ x: random(8) * 10, y: random(8) * 10 }),
        end = () => {
          const at = place(),
            box = random(3) ? null : { x1: at.x - 30, y1: at.y - 20, x2: at.x, y2: at.y + 20 };
          return { ...at, direction: WAYS[random(5)], box };
        };
      let nextId = 0;
      const newLine = () => ({
          id: 'line' + nextId++,
          from: end(),
          to: end(),
          corners: random(5) ? null : [place(), place()]
        }),
        ports = Array.from({ length: portCount }, place);
      let lines = Array.from({ length: lineCount }, newLine);
      for (let step = 0; step < 60; step++) {
        const i = random(lines.length),
          change = random(7);
        if (change < 2) lines[i] = { ...lines[i], from: end() };
        if (change === 2)
          lines[i] = { ...lines[i], corners: random(2) ? null : [place(), place()] };
        if (change === 3) ports[random(portCount)] = place();
        if (change === 4 && lines.length > 3) lines.splice(i, 1);
        if (change === 5) lines.splice(i, 0, newLine());
        if (change === 6 && !random(4)) lines = lines.toReversed();
        assert.deepStrictEqual(
          router.routeLines(lines, ports),
          lineRouter.create(OPTIONS).routeLines(lines, ports),
          `step ${step}, change ${change}`
        );
      }
    });

test('a line nothing changed near keeps its very points', () => {
  const router = lineRouter.create(OPTIONS),
    line = (id, y, corners = null) => ({
      id,
      from: { x: 0, y, direction: WAYS[1], box: null },
      to: { x: 200, y: y + 40, direction: WAYS[2], box: null },
      corners
    }),
    before = router.routeLines([line('a', 0), line('b', 300), line('c', 600)], []),
    after = router.routeLines(
      [line('a', 10), line('b', 300), line('c', 600)],
      [{ x: 100, y: 620 }]
    );
  assert.notDeepStrictEqual(after.get('a'), before.get('a'));
  assert.strictEqual(after.get('b'), before.get('b'));
  // a port came in the way of the last
  assert.notDeepStrictEqual(after.get('c'), before.get('c'));
});
