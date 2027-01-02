/* The schedule viewer module, on its sample: its tracks' boxes, zero lines and labels, and cycles
   too short to tell apart drawn as one band. */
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
