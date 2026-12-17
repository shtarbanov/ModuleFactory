/* Schedule editor: the schedule being edited and the states it can use, the selected step, and
   the edits. No screen code. A schedule is { delay, steps: [{ state, seconds }], cycles,
   repeatForever }; a state is { name, title, color }, top to bottom on the timeline, with color
   null for the rest state. The host sets the limits: { stepMin, secondsMax }, the shortest
   step and the longest step or delay, in seconds. An edit runs between beginEdit() and
   endEdit(), which says whether it changed anything. */
// @ts-check
import { scheduleEditorHelpers } from './scheduleEditorHelpers.js';
/** A step of a schedule: a state for some seconds.
 * @typedef {{ state: string, seconds: number }} ScheduleEditorStep */
/** A schedule (above).
 * @typedef {object} ScheduleEditorSchedule
 * @property {number} delay
 * @property {ScheduleEditorStep[]} steps
 * @property {number} cycles
 * @property {boolean} repeatForever */
/** A state a schedule can use (above).
 * @typedef {{ name: string, title: string, color: string | null }} ScheduleEditorState */
/** The shortest step and the longest step or delay, in seconds.
 * @typedef {{ stepMin: number, secondsMax: number }} ScheduleEditorLimits */

export const scheduleEditorModel = (() => {
  const { snapToTenth } = scheduleEditorHelpers;
  /** @type {ScheduleEditorSchedule} */
  let schedule = { delay: 0, steps: [{ state: '', seconds: 1 }], cycles: 1, repeatForever: false },
    states = /** @type {ScheduleEditorState[]} */ ([]),
    selectedStep = -1,
    beforeEdit = /** @type {string | null} */ (null),
    limits = /** @type {ScheduleEditorLimits | null} */ (null);

  /** @param {ScheduleEditorSchedule} s @returns {ScheduleEditorSchedule} */
  const copyOf = s => ({
    delay: s.delay,
    steps: s.steps.map(step => ({ state: step.state, seconds: step.seconds })),
    cycles: s.cycles,
    repeatForever: s.repeatForever
  });
  // another component's schedule and states; nothing selected
  /** @param {ScheduleEditorSchedule} newSchedule @param {ScheduleEditorState[]} newStates */
  function load(newSchedule, newStates) {
    schedule = copyOf(newSchedule);
    states = newStates.map(s => ({ ...s }));
    selectedStep = -1;
    beforeEdit = null;
  }
  // the same component's schedule changed from outside (undo, redo): the selection stays if it can
  /** @param {ScheduleEditorSchedule} newSchedule */
  function setSchedule(newSchedule) {
    schedule = copyOf(newSchedule);
    selectedStep = Math.min(selectedStep, schedule.steps.length - 1);
  }

  const period = () => schedule.steps.reduce((a, b) => a + b.seconds, 0);
  const timelineLength = () => schedule.delay + period();
  const runLength = () => schedule.delay + period() * schedule.cycles;
  function stepStartTimes() {
    let a = schedule.delay;
    return schedule.steps.map(x => {
      const r = a;
      a += x.seconds;
      return r;
    });
  }
  // the step at a time on the timeline, or -1
  /** @param {number} time */
  function stepAtTime(time) {
    const startTimes = stepStartTimes();
    return schedule.steps.findIndex(
      (step, i) => time >= startTimes[i] && time < startTimes[i] + step.seconds
    );
  }
  const stateNames = () => states.map(s => s.name);
  const stateOf = (/** @type {string} */ name) => states.find(s => s.name === name);
  // a state's fill color; 'none' for the rest state
  const stateColor = (/** @type {string} */ name) => stateOf(name)?.color || 'none';
  const restState = () => (states.find(s => !s.color) || states[0]).name;

  // ---- edits ----
  function beginEdit() {
    beforeEdit = JSON.stringify(schedule);
  }
  // true when the edit since beginEdit() changed the schedule
  function endEdit() {
    const changed = beforeEdit !== null && beforeEdit !== JSON.stringify(schedule);
    beforeEdit = null;
    return changed;
  }
  function mergeSameStates() {
    const steps = schedule.steps;
    for (let i = steps.length - 1; i > 0; i--)
      if (steps[i].state === steps[i - 1].state) {
        steps[i - 1].seconds = snapToTenth(steps[i - 1].seconds + steps[i].seconds);
        steps.splice(i, 1);
        if (selectedStep >= i) selectedStep--;
      }
  }
  /** @param {number} i */
  function removeStep(i) {
    schedule.steps.splice(i, 1);
    mergeSameStates();
    selectedStep = -1;
  }
  /* A state for a new step: one that differs from the step beside it and from the neighbor on the
     other side; with only two states that is not always possible, so then just one that differs
     from the step beside it. */
  /** @param {string} here @param {string} [neighbor] */
  function otherState(here, neighbor) {
    const names = stateNames();
    return /** @type {string} (a schedule has two states or more) */ (
      names.find(s => s !== here && s !== neighbor) || names.find(s => s !== here)
    );
  }
  // a new step as long as step i, in another state; with two states it also needs one in step i's state, or it would merge with its neighbor
  /** @param {number} i @param {boolean} after */
  function insertStep(i, after) {
    const steps = schedule.steps,
      here = steps[i].state,
      seconds = steps[i].seconds,
      next = after ? steps[i + 1] : steps[i - 1],
      state = otherState(here, next && next.state),
      added = [{ state, seconds }];
    if (next && state === next.state) {
      if (after) added.push({ state: here, seconds });
      else added.unshift({ state: here, seconds });
    }
    steps.splice(after ? i + 1 : i, 0, ...added);
    selectedStep = after ? i + 1 : i + added.length - 1;
  }
  // a step at the end, selected
  /** @param {string} state @param {number} seconds */
  function addStep(state, seconds) {
    schedule.steps.push({ state, seconds });
    selectedStep = schedule.steps.length - 1;
  }
  /** @param {number} i @param {number} seconds */
  function setStepSeconds(i, seconds) {
    schedule.steps[i].seconds = seconds;
  }
  /** @param {number} i @param {string} state */
  function setStepState(i, state) {
    schedule.steps[i].state = state;
  }
  /** @param {number} seconds */
  function setDelay(seconds) {
    schedule.delay = seconds;
  }
  // n times, or forever when n is 0
  /** @param {number} n */
  function setRepeat(n) {
    if (n === 0) schedule.repeatForever = true;
    else {
      schedule.cycles = n;
      schedule.repeatForever = false;
    }
  }
  const isRepeat = (/** @type {number} */ n) =>
    n === 0 ? schedule.repeatForever : !schedule.repeatForever && n === schedule.cycles;
  /** @param {number} i */
  function select(i) {
    selectedStep = i;
  }

  /** @param {any} newLimits what the host gave, checked here */
  function setLimits(newLimits) {
    for (const key of ['stepMin', 'secondsMax'])
      if (!(newLimits && newLimits[key] > 0))
        throw new Error('The schedule editor needs limits.' + key + ', a number above 0');
    limits = { ...newLimits };
  }

  return {
    setLimits,
    limits: () => /** @type {ScheduleEditorLimits} (set by create, first) */ (limits),
    load,
    setSchedule,
    // a copy of the schedule, to hand out
    copy: () => copyOf(schedule),
    // the steps as they are: read them, change them only through the functions here
    steps: () => schedule.steps,
    delay: () => schedule.delay,
    cycles: () => schedule.cycles,
    repeatForever: () => schedule.repeatForever,
    selectedStep: () => selectedStep,
    stateNames,
    stateTitle: (/** @type {string} */ name) => stateOf(name)?.title ?? name,
    // a state's title as lines for the timeline's left side: after a colon a new line ('On: open'
    // is 'On:' above 'open')
    /** @param {string} name */
    stateTitleLines(name) {
      const title = stateOf(name)?.title ?? name,
        colon = title.indexOf(': ');
      return colon < 0 ? [title] : [title.slice(0, colon + 1), title.slice(colon + 2)];
    },
    stateColor,
    restState,
    period,
    timelineLength,
    runLength,
    stepStartTimes,
    stepAtTime,
    beginEdit,
    // drops the edit since beginEdit(): the schedule is as it was
    cancelEdit() {
      if (beforeEdit !== null) schedule = JSON.parse(beforeEdit);
      beforeEdit = null;
    },
    endEdit,
    mergeSameStates,
    removeStep,
    otherState,
    insertStep,
    addStep,
    setStepSeconds,
    setStepState,
    setDelay,
    setRepeat,
    isRepeat,
    select
  };
})();
