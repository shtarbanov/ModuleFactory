/* The flowVisualization module alone, on lines given to it: spheres, colored lines and moving
   dashes. In the browser. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./flowVisualization/flowVisualization.js'], async opened => {
  page = opened;
  // a drawing for the layers
  await run(page, () => {
    const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    drawing.innerHTML = '<g id="testDrawing"></g>';
    document.body.append(drawing);
  });
});

/* Draws `lines` and `stalls` at each of `times` in a fresh group, and returns each frame's spheres
   as [cx, cy, r, suction]. */
const frames = (lines, stalls, times) =>
  run(
    page,
    ({ lines, stalls, times }) => {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      document.getElementById('testDrawing').append(group);
      const flow = flowVisualization.create({
        overLayer: group,
        underLayer: group,
        look: 'spheres',
        spheres: {
          spacing: 10,
          radius: 2,
          growthPerLevel: 0.5,
          largest: 2,
          speed: 10,
          slowest: 0.5,
          fastest: 2,
          shakeDistance: 1,
          shakeSpeed: Math.PI,
          firstDistance: 4,
          opacity: 1
        },
        coloredLines: {
          width: 4,
          palest: 0.4,
          deepestLevel: 3,
          arrowSpacing: 20,
          dash: 5
        },
        movingDashes: { width: 2, dash: 6, gap: 4, speed: 10, slowest: 0.5, fastest: 2 },
        colors: { pressure: 'red', suction: 'blue', background: 'white' },
        ringWidth: '0'
      });
      const shown = times.map(seconds => {
        flow.draw(lines, stalls, seconds);
        return [...group.querySelectorAll('circle')].map(c => [
          +c.getAttribute('cx'),
          +c.getAttribute('cy'),
          +c.getAttribute('r'),
          c.classList.contains('suction')
        ]);
      });
      flow.clear();
      shown.push(group.childElementCount);
      group.remove();
      return shown;
    },
    { lines, stalls, times }
  );
const line = (flow, pressureLevel, suction) => ({
  start: { x: 0, y: 0 },
  end: { x: 40, y: 0 },
  len: 40,
  startOffset: 0,
  flow,
  pressureLevel,
  suction,
  widthAdded: 0
});

test('spheres run along a line, evenly spaced, faster for more flow', async () => {
  const [atStart, later, cleared] = await frames([line(1, 1, false)], [], [0, 0.5]);
  assert.deepStrictEqual(
    atStart.map(b => b[0]),
    [0, 10, 20, 30]
  );
  assert.deepStrictEqual(
    later.map(b => b[0]),
    [5, 15, 25, 35],
    'half a second at a flow of 1: 5 on'
  );
  assert.strictEqual(cleared, 0, 'clear() takes them away');
  const [, faster] = await frames([line(4, 1, false)], [], [0, 0.25]);
  assert.deepStrictEqual(faster[0][0], 5, 'flow 4 runs at the fastest, twice the speed');
});

test('spheres are bigger under pressure, up to the largest, and suction spheres say so', async () => {
  const [[normal], [higher], [highest]] = await Promise.all(
    [1, 2, 9].map(level => frames([line(1, level, level === 2)], [], [0]))
  );
  assert.deepStrictEqual(
    [normal[0], higher[0], highest[0]].map(b => b[2]),
    [2, 3, 4]
  );
  assert.deepStrictEqual([normal[0][3], higher[0][3]], [false, true]);
});

test('the flow on a line drawn wider than usual is as much wider', async () => {
  const wide = { ...line(1, 1, false), widthAdded: 4 },
    [[first]] = await frames([wide], [], [0]);
  assert.strictEqual(first[2], 4, "a sphere's radius 2, and half of the 4 added");
});

test('spheres with nowhere to go are laid back from the dead end and shake toward it', async () => {
  const stall = {
    points: [
      { x: -20, y: 5 },
      { x: 14, y: 5 }
    ],
    pressureLevel: 1,
    suction: false,
    atStart: false,
    noEnd: false,
    widthAdded: 0
  };
  const [still, toward] = await frames([], [stall], [0, 0.5]);
  assert.deepStrictEqual(
    still.map(b => b[0]),
    [10, 0, -10],
    '4 from the dead end, then every 10'
  );
  assert.deepStrictEqual(
    toward.map(b => b[0]),
    [11, 1, -9],
    'a quarter of a shake: 1 toward it'
  );
});

test('colored lines: shaded by pressure, arrows the way it runs, dashed where stopped, with nothing across it', async () => {
  const result = await run(page, () => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    document.getElementById('testDrawing').append(group);
    const flow = flowVisualization.create({
      overLayer: group,
      underLayer: group,
      look: 'coloredLines',
      spheres: {
        spacing: 10,
        radius: 2,
        growthPerLevel: 0.5,
        largest: 2,
        speed: 10,
        slowest: 0.5,
        fastest: 2,
        shakeDistance: 1,
        shakeSpeed: 1,
        firstDistance: 4,
        opacity: 1
      },
      coloredLines: {
        width: 8,
        palest: 0.4,
        deepestLevel: 3,
        arrowSpacing: 20,
        dash: 5
      },
      movingDashes: { width: 2, dash: 6, gap: 4, speed: 10, slowest: 0.5, fastest: 2 },
      colors: { pressure: 'red', suction: 'blue', background: 'white' },
      ringWidth: '0'
    });
    const piece = (y, pressureLevel, suction) => ({
      start: { x: 0, y },
      end: { x: 40, y },
      len: 40,
      startOffset: 0,
      flow: 1,
      pressureLevel,
      suction,
      widthAdded: 0
    });
    const lines = [piece(0, 1, false), piece(10, 3, false), piece(20, 9, true)];
    const stalls = [
      {
        points: [
          { x: 0, y: 40 },
          { x: 30, y: 40 }
        ],
        pressureLevel: 2,
        suction: false,
        atStart: false,
        noEnd: false,
        widthAdded: 0
      }
    ];
    flow.draw(lines, stalls, 0);
    const first = group.firstElementChild;
    flow.draw(lines, stalls, 1);
    const shades = [...group.querySelectorAll('.flowLine:not(.stalled)')].map(line =>
      line
        .getAttribute('style')
        .match(/(pressure|suction)\) (\d+)%/)
        .slice(1)
    );
    const result = {
      shades,
      stalledShade: group.querySelector('.stalled').getAttribute('style').match(/\d+%/)[0],
      arrows: group.querySelectorAll('.flowArrow').length,
      firstArrow: group.querySelector('.flowArrow').getAttribute('d'),
      arrowColors: [...group.querySelectorAll('.flowArrow')].map(
        each => each.getAttribute('style').match(/--flowVisualization-(\w+)/)[1]
      ),
      drawn: group.childElementCount,
      notDrawnAgain: group.firstElementChild === first
    };
    flow.setLook('spheres');
    flow.draw(lines, stalls, 0);
    result.spheresAfter = group.querySelectorAll('circle').length > 0;
    group.remove();
    return result;
  });
  assert.deepStrictEqual(result, {
    // palest at level 1, full from level 3, suction in its own color
    shades: [
      ['pressure', '40'],
      ['pressure', '100'],
      ['suction', '100']
    ],
    stalledShade: '70%',
    // at 10 and 30 along each of the three lines, pointing right, inside the line (a triangle as
    // wide as the line, 8, and 1.3 times as long), standing out from it
    arrows: 6,
    firstArrow: 'M4.8 4.0L15.2 0.0L4.8 -4.0Z',
    arrowColors: ['pressure', 'pressure', 'background', 'background', 'background', 'background'],
    drawn: 4 + 6, // the lines and the arrows
    notDrawnAgain: true,
    spheresAfter: true
  });
});

test('moving dashes slide along the line by how much flows, shaking where it is stopped, wider under pressure', async () => {
  const result = await run(page, () => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    document.getElementById('testDrawing').append(group);
    const flow = flowVisualization.create({
      overLayer: group,
      underLayer: group,
      look: 'movingDashes',
      spheres: {
        spacing: 10,
        radius: 2,
        growthPerLevel: 0.5,
        largest: 2,
        speed: 10,
        slowest: 0.5,
        fastest: 2,
        shakeDistance: 1,
        shakeSpeed: 1,
        firstDistance: 4,
        opacity: 0.8
      },
      coloredLines: {
        width: 4,
        palest: 0.4,
        deepestLevel: 3,
        arrowSpacing: 20,
        dash: 5
      },
      movingDashes: { width: 2, dash: 6, gap: 4, speed: 10, slowest: 0.5, fastest: 2 },
      colors: { pressure: 'red', suction: 'blue', background: 'white' },
      ringWidth: '0'
    });
    const piece = (flow, startOffset) => ({
      start: { x: 0, y: 0 },
      end: { x: 40, y: 0 },
      len: 40,
      startOffset,
      flow,
      pressureLevel: 1,
      suction: false,
      widthAdded: 0
    });
    const lines = [piece(1, 0), { ...piece(2, 3), suction: true, pressureLevel: 3 }];
    const stalls = [
      {
        points: [
          { x: 0, y: 40 },
          { x: 30, y: 40 }
        ],
        pressureLevel: 1,
        suction: false,
        atStart: false,
        noEnd: false,
        widthAdded: 0
      }
    ];
    const offsets = () =>
      [...group.querySelectorAll('.flowDashes.moving')].map(
        each => +each.style.getPropertyValue('stroke-dashoffset')
      );
    flow.draw(lines, stalls, 0);
    const first = group.querySelector('.flowDashes.moving'),
      atStart = offsets();
    flow.draw(lines, stalls, 0.25);
    const later = offsets();
    const result = {
      atStart,
      later,
      still: group.querySelector('.flowDashes.stalled').style.getPropertyValue('stroke-dashoffset'),
      widths: [...group.querySelectorAll('.flowDashes')].map(
        each => getComputedStyle(each).strokeWidth
      ),
      drawn: group.childElementCount,
      sameElements: group.querySelector('.flowDashes.moving') === first,
      // the spheres' colors, fully solid
      colors: [...group.querySelectorAll('.flowDashes')].map(each => {
        const style = getComputedStyle(each);
        return style.stroke + ' ' + style.strokeOpacity;
      })
    };
    group.remove();
    return result;
  });
  assert.deepStrictEqual(result, {
    // the pattern starts where the piece is along its path (startOffset), within one dash and gap
    atStart: [0, 3],
    // a quarter second on: flow 1 moves 2.5 forward, flow 2 twice as far
    later: [7.5, 8],
    // the stopped dashes press toward their dead end: forward by sin(0.25) of shakeDistance 1
    still: '-0.25',
    // wider under pressure, as the spheres grow: twice as wide at level 3
    widths: ['2px', '2px', '4px'],
    drawn: 3, // the three lines' dashes
    sameElements: true,
    // the still dashes, then the pressure line, then the suction line
    colors: ['rgb(255, 0, 0) 1', 'rgb(255, 0, 0) 1', 'rgb(0, 0, 255) 1']
  });
});

test('a missing input is an error naming it', async () => {
  const message = await run(page, () => {
    try {
      flowVisualization.create({
        overLayer: document.getElementById('testDrawing'),
        underLayer: document.getElementById('testDrawing'),
        look: 'spheres',
        spheres: {},
        colors: {},
        ringWidth: '0'
      });
    } catch (error) {
      return error.message;
    }
  });
  assert.strictEqual(message, 'A flow visualization needs spheres.spacing, a number');
});
