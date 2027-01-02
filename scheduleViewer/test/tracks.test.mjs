/* The schedule viewer module, on its sample: its tracks' boxes, zero lines and labels, cycles
   too short to tell apart drawn as one band, and the viewer as tall as its rows. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, middleOf, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  ['./host/_sampleOptionsForScheduleViewer.js', './host/sampleComponentTypes.js'],
  async opened => {
    page = opened;
  }
);

/* Shows a pump's, a valve's and a syringe's schedules running, each 1 s in its first state and 1 s
   at rest for ever, the pump's 1 s late, at 0 on the clock, the axis `seconds` across. */
const showThree = seconds =>
  run(
    page,
    seconds => {
      const rows = ['pump', 'valve', 'syringe'].map(key => {
        const { label, states } = COMPONENT_TYPES[key],
          on = states.find(state => state.color !== null).name,
          off = states.find(state => state.color === null).name;
        return {
          key,
          label,
          labelHint: '',
          states,
          state: off,
          schedule: {
            delay: key === 'pump' ? 1 : 0,
            steps: [
              { state: on, seconds: 1 },
              { state: off, seconds: 1 }
            ],
            cycles: 1,
            repeatForever: true
          },
          start: 0,
          past: []
        };
      });
      sampleScheduleViewer.showSeconds(seconds);
      sampleScheduleViewer.show(rows, 0);
    },
    seconds
  );

test('cycles too short to tell apart on a stretched axis are drawn as one band per row', async () => {
  const bands = () => page.locator('#sampleScheduleViewer .scheduleViewerDense').count();
  await showThree(20);
  assert.strictEqual(await bands(), 0, 'at 20 seconds each step is drawn');
  // dragged left, the ruler shows more time, up to the most seconds
  const axis = await middleOf(page, '#sampleScheduleViewer .scheduleViewerAxis');
  await drag(page, { x: axis.left + axis.width - 2, y: axis.y }, { x: axis.left + 2, y: axis.y });
  assert.strictEqual(await run(page, () => sampleScheduleViewer.secondsShown()), 600);
  assert.strictEqual(await bands(), 3, 'one band for each of the three rows');
});

test('each step that switches a component on fills its track, labeled with its state and length; off is a zero line along its bottom, with no base line', async () => {
  await showThree(10);
  const drawn = await run(page, () => {
    const row = sampleScheduleViewer.rowElement('pump'),
      plot = row.querySelector('.scheduleViewerPlot'),
      all = selector => [...row.querySelectorAll(selector)];
    const result = {
      labels: [...new Set(all('.scheduleViewerStepText').map(t => t.textContent))],
      base: all('.scheduleViewerBase').length,
      zeroLines: all('.scheduleViewerZero').map(line => ({
        flat: line.getAttribute('y1') === line.getAttribute('y2'),
        length: line.getAttribute('x2') - line.getAttribute('x1')
      })),
      // each box's edge runs up its side, along its top and down: none along its bottom
      edgesOpen: all('.scheduleViewerStepEdge').map(edge =>
        /^M[\d.]+ [\d.]+V[\d.]+H[\d.]+V[\d.]+$/.test(edge.getAttribute('d'))
      ),
      boxStroke: getComputedStyle(row.querySelector('.scheduleViewerStep rect')).stroke
    };
    // the boxes lie inside the track even when drawn while its plot has its own size, an SVG's
    // 150 pixels (as when a window fits itself to its content)
    plot.style.height = 'auto';
    sampleScheduleViewer.redraw();
    const box = plot.querySelector('.scheduleViewerStep rect');
    result.boxBottom = +box.getAttribute('y') + +box.getAttribute('height');
    plot.style.height = '';
    result.plotHeight = plot.clientHeight;
    return result;
  });
  // a narrow clip shows its state alone
  assert.ok(drawn.labels.length > 0, 'labeled clips');
  assert.ok(
    drawn.labels.every(label => /^On( · 1 s)?$/.test(label)),
    drawn.labels.join(', ')
  );
  assert.strictEqual(drawn.base, 0, 'no base line');
  assert.ok(drawn.zeroLines.length > 0, 'zero lines for the off steps');
  assert.ok(
    drawn.zeroLines.every(line => line.flat && line.length > 0),
    JSON.stringify(drawn.zeroLines)
  );
  assert.ok(drawn.edgesOpen.length && drawn.edgesOpen.every(Boolean), 'no edge along the bottom');
  assert.strictEqual(drawn.boxStroke, 'none', 'the box itself has no edge');
  assert.ok(
    drawn.boxBottom > 0 && drawn.boxBottom < drawn.plotHeight,
    `${drawn.boxBottom} in ${drawn.plotHeight}`
  );
});

/* One row's schedule, start, state and past at a time on the clock, 20 seconds shown: the colored
   boxes and the zero lines, [from, to] in seconds, gone by and to come, and whether each is
   muted. */
const drawnFor = (row, clock) =>
  run(
    page,
    ([given, clock]) => {
      const row = {
        key: 'valve',
        label: 'V1',
        labelHint: '',
        states: COMPONENT_TYPES.valve.states
      };
      sampleScheduleViewer.showSeconds(20);
      sampleScheduleViewer.show([{ ...row, ...given }], clock);
      const plot = sampleScheduleViewer.rowElement('valve').querySelector('.scheduleViewerPlot'),
        perSecond = plot.clientWidth / 20,
        number = (element, name) => +element.getAttribute(name),
        seconds = pixels => Math.round(pixels / perSecond),
        part = selector => ({
          on: [...plot.querySelectorAll(selector + ' .scheduleViewerStep rect')].map(r =>
            [number(r, 'x'), number(r, 'x') + number(r, 'width')].map(seconds)
          ),
          zero: [...plot.querySelectorAll(selector + ' .scheduleViewerZero')].map(line =>
            [number(line, 'x1'), number(line, 'x2')].map(seconds)
          ),
          muted: !!plot.querySelector(selector + '.notRunning')
        });
      return {
        past: part('.scheduleViewerPastSteps'),
        ahead: part('.scheduleViewerSteps:not(.scheduleViewerPastSteps)')
      };
    },
    [row, clock]
  );
/* The valve's state that colors its track, and its rest state. */
const [ON, OFF] = ['closed', 'open'];
const once = {
  delay: 1,
  steps: [
    { state: ON, seconds: 2 },
    { state: OFF, seconds: 2 }
  ],
  cycles: 1,
  repeatForever: false
};

test('what has gone by is what really happened, off a zero line; with no schedule only a zero line is to come', async () => {
  const past = [
    { time: 0, state: OFF },
    { time: 2, state: ON },
    { time: 3, state: OFF }
  ];
  const { past: gone, ahead } = await drawnFor(
    { schedule: null, start: null, state: OFF, past },
    4
  );
  assert.deepStrictEqual(
    [gone.on, gone.zero],
    [
      [[2, 3]],
      [
        [0, 2],
        [3, 4]
      ]
    ]
  );
  assert.deepStrictEqual(ahead, { on: [], zero: [[4, 20]], muted: true });
});

test('a schedule not running is muted, gone by and to come', async () => {
  const past = [
      { time: 0, state: OFF },
      { time: 1, state: ON },
      { time: 3, state: OFF }
    ],
    running = await drawnFor({ schedule: once, start: 0, state: OFF, past }, 4),
    stopped = await drawnFor({ schedule: once, start: null, state: OFF, past }, 4);
  assert.deepStrictEqual([running.past.on, running.past.muted], [[[1, 3]], false]);
  assert.deepStrictEqual([stopped.past.on, stopped.past.muted], [[[1, 3]], true]);
  // what it would do, started now
  assert.deepStrictEqual([stopped.ahead.on, stopped.ahead.muted], [[[5, 7]], true]);
});

test('a schedule started late is drawn from then', async () => {
  const past = [{ time: 0, state: OFF }];
  const { ahead } = await drawnFor({ schedule: once, start: 6, state: OFF, past }, 6);
  assert.deepStrictEqual(ahead.on, [[7, 9]]);
});

test('with no schedule, a state switched on by hand goes on to the edge, at 0 on the clock too', async () => {
  for (const clock of [0, 2]) {
    const { ahead } = await drawnFor(
      { schedule: null, start: null, state: ON, past: [{ time: clock, state: ON }] },
      clock
    );
    assert.deepStrictEqual(ahead.on, [[clock, 20]]);
  }
});

test('each track draws within its row, however tall the viewer is', async () => {
  await showThree(20);
  const heights = await run(page, () => {
    const sizes = () =>
      [...document.querySelectorAll('#sampleScheduleViewer .scheduleViewerRow')].map(row => [
        row.clientHeight,
        Math.round(row.querySelector('.scheduleViewerPlot').getBoundingClientRect().height)
      ]);
    const fitting = sizes();
    sampleScheduleViewer.sizeToRows(false);
    sampleScheduleViewer.element.style.height = '400px';
    const resized = sizes();
    sampleScheduleViewer.sizeToRows(true);
    sampleScheduleViewer.element.style.height = '';
    return [...fitting, ...resized];
  });
  for (const [row, plot] of heights) assert.strictEqual(plot, row, JSON.stringify(heights));
});

test('sized to its rows it is as tall as all of them, up to its parent’s greatest height; then they scroll', async () => {
  const fit = count =>
    run(
      page,
      count => {
        const { label, states } = COMPONENT_TYPES.pump,
          { element } = sampleScheduleViewer,
          parent = element.parentElement,
          rows = element.querySelector('.scheduleViewerRows');
        parent.style.maxHeight = '500px';
        sampleScheduleViewer.sizeToRows(true);
        sampleScheduleViewer.show(
          Array.from({ length: count }, (_, i) => ({
            key: 'row' + i,
            label,
            labelHint: '',
            states,
            state: states[0].name,
            schedule: null,
            start: null,
            past: []
          })),
          0
        );
        const shown = {
          rows: rows.children.length,
          toScroll: rows.scrollHeight - rows.clientHeight,
          height: element.offsetHeight
        };
        parent.style.maxHeight = '';
        return shown;
      },
      count
    );
  const [few, more, many] = [await fit(3), await fit(6), await fit(40)];
  assert.deepStrictEqual([few.toScroll, more.toScroll], [0, 0], 'all shown');
  assert.ok(more.height > few.height, few.height + ' then ' + more.height);
  assert.strictEqual(many.rows, 40);
  assert.ok(many.toScroll > 0 && many.height <= 500, JSON.stringify(many));
});
