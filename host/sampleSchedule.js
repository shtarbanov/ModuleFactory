/* The sample component's schedule: its component type, the schedule and its undo history, and
   where a run is at a given time. No screen code. The schedule editor edits a copy and hands each
   changed schedule back to replace(). */
// @ts-check
import { COMPONENT_TYPES } from './sampleComponentTypes.js';
/** @import { ScheduleEditorSchedule } from '../scheduleEditor/scheduleEditorModel.js' */
export const sampleSchedule = (() => {
  // the shortest step and the longest step or delay, in seconds
  const LIMITS = { stepMin: 0.1, secondsMax: 300 };
  let typeKey = 'pump',
    schedule = /** @type {ScheduleEditorSchedule | null} */ (null),
    past = /** @type {ScheduleEditorSchedule[]} */ ([]),
    future = /** @type {ScheduleEditorSchedule[]} */ ([]);
  // the schedule, which there is once a component type is set (the page sets one first)
  const current = () => /** @type {ScheduleEditorSchedule} */ (schedule);

  const componentType = () => COMPONENT_TYPES[typeKey];
  // a new schedule for another component type: its starting steps, no delay, ×10, no history
  /** @param {string} key */
  function setComponentType(key) {
    typeKey = key;
    schedule = {
      delay: 0,
      steps: componentType().start.map(([state, seconds]) => ({ state, seconds })),
      cycles: 10,
      repeatForever: false
    };
    past = [];
    future = [];
  }
  // an edited schedule, which can be undone
  /** @param {ScheduleEditorSchedule} newSchedule */
  function replace(newSchedule) {
    past.push(current());
    if (past.length > 100) past.shift();
    future = [];
    schedule = newSchedule;
  }
  function undo() {
    if (!past.length) return;
    future.push(current());
    schedule = past.pop() || null;
  }
  function redo() {
    if (!future.length) return;
    past.push(current());
    schedule = future.pop() || null;
  }

  const period = () => current().steps.reduce((a, b) => a + b.seconds, 0);
  const runLength = () => current().delay + period() * current().cycles;

  // ---- a run ----
  /* Where time t of a run falls: its cycle (from 0), the time within that cycle, the matching time
     on the drawn timeline, and whether it is still in the delay. */
  /** @param {number} t */
  function runPosition(t) {
    const delay = current().delay,
      P = period();
    if (t < delay) return { cycle: 0, cycleTime: 0, timelineTime: t, waiting: true };
    const cycle = Math.floor((t - delay) / P),
      cycleTime = t - delay - cycle * P;
    return { cycle, cycleTime, timelineTime: delay + cycleTime, waiting: false };
  }
  return {
    LIMITS,
    typeKey: () => typeKey,
    componentType,
    // the schedule as it is: read it, change it only through replace(), undo() and redo()
    schedule: current,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    setComponentType,
    replace,
    undo,
    redo,
    period,
    runLength,
    runPosition
  };
})();
