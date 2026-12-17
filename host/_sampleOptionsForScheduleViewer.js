/* A sample schedule viewer (scheduleViewer/): the four sample component types (a pump, a
   reversible pump, a valve and a syringe), each with its starting steps, on one clock that Play
   runs and Pause stops. A press on a row (its label or its track) starts its schedule now, or stops it; the line
   under the viewer says what happened. Each row's past is what its state really was, recorded
   as the clock runs, so a schedule stopped early shows where it stopped; Reset forgets it. The
   syringe has no schedule until its label is first pressed, so nothing is to come in its row.
   Moving the playhead sets the clock there, forgetting what happened after it. */
// @ts-check
import { scheduleViewer } from '../scheduleViewer/scheduleViewer.js';
import { COMPONENT_TYPES } from './sampleComponentTypes.js';
import { $ } from './pageHelpers.js';
/** @import { ScheduleViewerSchedule, ScheduleViewerPastState, ScheduleViewerState } from '../scheduleViewer/scheduleViewer.js' */
/** @import { SampleComponentType } from './sampleComponentTypes.js' */
/** A row of the sample (below).
 * @typedef {{ key: string, type: SampleComponentType, schedule: ScheduleViewerSchedule, start: number | null, given: boolean, past: ScheduleViewerPastState[] }} SampleRow */
// each row's schedule, and when it started on the clock (null: stopped)
/** @type {SampleRow[]} */
const sampleRows = Object.entries(COMPONENT_TYPES).map(([key, type], i) => ({
  key,
  type,
  schedule: {
    delay: i * 0.5,
    steps: type.start.map(([state, seconds]) => ({ state, seconds })),
    cycles: 3,
    repeatForever: key === 'pump'
  },
  start: i < 2 ? 0 : null,
  // whether it has been given its schedule (the syringe not until it is first started)
  given: key !== 'syringe',
  // what its state really was: [{ time, state }], a state each time it changed
  past: []
}));
let clock = 0,
  playing = /** @type {{ last: number, frame: number } | null} */ (null);
// where a started schedule is now: its step's state, or null when it is waiting or done
/** @param {SampleRow} row */
function stateNow(row) {
  if (row.start === null) return null;
  const s = row.schedule,
    period = s.steps.reduce((sum, step) => sum + step.seconds, 0);
  let t = clock - row.start - s.delay;
  if (t < 0 || (!s.repeatForever && t >= period * s.cycles)) return null;
  t %= period;
  for (const step of s.steps) {
    if (t < step.seconds) return step.state;
    t -= step.seconds;
  }
  return null;
}
// its state now, recorded in its past when it changed (one at the same time replaced)
/** @param {SampleRow} row @param {string} state */
function recordState(row, state) {
  const last = row.past[row.past.length - 1];
  if (last && last.state === state) return;
  if (last && last.time === clock) row.past.pop();
  if (row.past.length && row.past[row.past.length - 1].state === state) return;
  row.past.push({ time: clock, state });
}
const rowsNow = () =>
  sampleRows.map(row => {
    const state =
      stateNow(row) ||
      /** @type {ScheduleViewerState} (each type has a rest state) */ (
        row.type.states.find(x => x.color === null)
      ).name;
    recordState(row, state);
    return {
      key: row.key,
      label: row.type.label,
      labelHint: 'Start or stop its schedule',
      states: row.type.states,
      state,
      schedule: row.given ? row.schedule : null,
      start: row.start,
      past: row.past
    };
  });
export const sampleScheduleViewer = scheduleViewer.create({
  id: 'sampleScheduleViewer',
  parent: $('sampleScheduleViewerArea'),
  colors: {
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    line: 'var(--line)',
    background: 'var(--bg)',
    past: 'color-mix(in srgb, var(--muted) 10%, transparent)',
    now: 'var(--accent)'
  },
  font: 'system-ui, sans-serif',
  rowHeight: 44,
  maxLabelWidth: 150,
  secondsShown: 20,
  secondsLimits: { min: 2, max: 600 },
  nowPosition: 0.75,
  emptyText: 'Nothing here runs on a schedule.',
  axisHint:
    '[Click] - move the playhead here\n[Drag] - see more or less time\n[Scroll] - zoom in or out',
  playheadHint: '[Drag] - move the playhead',
  // four corners, like a fit button
  fitTimeIcon: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  fitTimeLabel: 'Reset',
  fitTimeHint: 'Show 20 seconds again, following the playhead',
  hintAttribute: 'title',
  onSeek(time) {
    clock = time;
    for (const row of sampleRows) row.past = row.past.filter(change => change.time <= time);
    $('scheduleViewerOutput').textContent = 'Playhead moved to ' + time.toFixed(1) + ' s';
    sampleScheduleViewer.show(rowsNow(), clock);
  },
  onRowPress(key) {
    const row = /** @type {SampleRow} (a row's key) */ (sampleRows.find(x => x.key === key));
    row.start = row.start === null ? clock : null;
    row.given = true;
    $('scheduleViewerOutput').textContent =
      row.type.label +
      (row.start === null ? ': stopped' : ': started at ' + clock.toFixed(1) + ' s');
    sampleScheduleViewer.show(rowsNow(), clock);
  }
});
sampleScheduleViewer.show(rowsNow(), clock);
/** @param {number} time */
function frame(time) {
  const clockRun = /** @type {{ last: number, frame: number }} (frames run while playing) */ (
    playing
  );
  clock += (time - clockRun.last) / 1000;
  clockRun.last = time;
  sampleScheduleViewer.show(rowsNow(), clock);
  clockRun.frame = requestAnimationFrame(frame);
}
$('playSampleClock').addEventListener('click', () => {
  if (playing) return;
  playing = { last: performance.now(), frame: 0 };
  playing.frame = requestAnimationFrame(frame);
});
$('pauseSampleClock').addEventListener('click', () => {
  if (playing) cancelAnimationFrame(playing.frame);
  playing = null;
});
$('resetSampleClock').addEventListener('click', () => {
  clock = 0;
  for (const [i, row] of sampleRows.entries()) {
    row.start = i < 2 ? 0 : null;
    row.given = row.key !== 'syringe';
    row.past = [];
  }
  sampleScheduleViewer.show(rowsNow(), clock);
});
