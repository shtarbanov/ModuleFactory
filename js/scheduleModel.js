/* The schedule being edited: its component type, steps, one-time delay, repeat count, the selected
   step and the undo history, and where a run is at a given time. No screen code: the window reads
   it and changes it only through the functions of `schedule`. */
// the shortest step and the longest step or delay, in seconds
const MIN_STEP = 0.1,
  MAX_SECONDS = 300;

const schedule = (() => {
  let typeKey = 'pump',
    delay = 0,
    steps = [],
    repeatCount = 10,
    forever = false,
    selectedStep = -1,
    past = [],
    future = [],
    futureBeforeEdit = [];

  const componentType = () => COMPONENT_TYPES[typeKey];
  const period = () => steps.reduce((a, b) => a + b.seconds, 0);
  const timelineLength = () => delay + period();
  const runLength = () => delay + period() * repeatCount;
  function stepStartTimes() {
    let a = delay;
    return steps.map((x) => {
      const r = a;
      a += x.seconds;
      return r;
    });
  }
  // the step at a time on the timeline, or -1
  function stepAtTime(time) {
    const startTimes = stepStartTimes();
    return steps.findIndex(
      (step, i) => time >= startTimes[i] && time < startTimes[i] + step.seconds,
    );
  }
  // a state's color: none for the rest state, blue for reverse, coral for running
  function stateColor(state) {
    if (state === componentType().rest) return 'none';
    return REVERSE_STATES.has(state) ? 'var(--reverse)' : 'var(--run)';
  }
  // a new schedule for another component type: its starting steps, no delay, ×10, no history
  function setComponentType(key) {
    typeKey = key;
    delay = 0;
    steps = componentType().start.map(([state, seconds]) => ({ state, seconds }));
    repeatCount = 10;
    forever = false;
    selectedStep = -1;
    past = [];
    future = [];
  }

  // ---- undo ----
  const snapshot = () => ({
    steps: steps.map((x) => ({ ...x })),
    repeatCount,
    forever,
    delay,
  });
  // called before every edit
  function rememberForUndo() {
    past.push(snapshot());
    if (past.length > 100) past.shift();
    futureBeforeEdit = future;
    future = [];
  }
  // an edit that ended where it started (a click on a handle, a length typed again) leaves no undo step
  function forgetIfUnchanged() {
    if (past.length && JSON.stringify(past[past.length - 1]) === JSON.stringify(snapshot())) {
      past.pop();
      future = futureBeforeEdit;
    }
  }
  function restore(s) {
    steps = s.steps;
    delay = s.delay;
    repeatCount = s.repeatCount;
    forever = s.forever;
    selectedStep = Math.min(selectedStep, steps.length - 1);
  }
  function undo() {
    if (!past.length) return;
    future.push(snapshot());
    restore(past.pop());
  }
  function redo() {
    if (!future.length) return;
    past.push(snapshot());
    restore(future.pop());
  }

  // ---- edits ----
  function mergeSameStates() {
    for (let i = steps.length - 1; i > 0; i--)
      if (steps[i].state === steps[i - 1].state) {
        steps[i - 1].seconds = snapToTenth(steps[i - 1].seconds + steps[i].seconds);
        steps.splice(i, 1);
        if (selectedStep >= i) selectedStep--;
      }
  }
  function removeStep(i) {
    steps.splice(i, 1);
    mergeSameStates();
    selectedStep = -1;
  }
  /* A state for a new step: one that differs from the step beside it and from the neighbor on the
     other side; with only two states that is not always possible, so then just one that differs
     from the step beside it. */
  function otherState(here, neighbor) {
    const states = componentType().states;
    return states.find((s) => s !== here && s !== neighbor) || states.find((s) => s !== here);
  }
  // a new step as long as step i, in another state; with two states it also needs one in step i's state, or it would merge with its neighbor
  function insertStep(i, after) {
    const here = steps[i].state,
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
  function addStep(state, seconds) {
    steps.push({ state, seconds });
    selectedStep = steps.length - 1;
  }
  function setStepSeconds(i, seconds) {
    steps[i].seconds = seconds;
  }
  function setStepState(i, state) {
    steps[i].state = state;
  }
  function setDelay(seconds) {
    delay = seconds;
  }
  // n times, or forever when n is 0
  function setRepeat(n) {
    if (n === 0) forever = true;
    else {
      repeatCount = n;
      forever = false;
    }
  }
  const isRepeat = (n) => (n === 0 ? forever : !forever && n === repeatCount);
  function select(i) {
    selectedStep = i;
  }

  // ---- a run ----
  /* Where time t of a run falls: its cycle (from 0), the time within that cycle, the matching time
     on the drawn timeline, and whether it is still in the delay. */
  function runPosition(t) {
    const P = period();
    if (t < delay) return { cycle: 0, cycleTime: 0, timelineTime: t, waiting: true };
    const cycle = Math.floor((t - delay) / P),
      cycleTime = t - delay - cycle * P;
    return { cycle, cycleTime, timelineTime: delay + cycleTime, waiting: false };
  }
  // the step under way at a time within a cycle
  function stepInCycle(cycleTime) {
    let i = 0,
      a = 0;
    while (i < steps.length - 1 && a + steps[i].seconds <= cycleTime) {
      a += steps[i].seconds;
      i++;
    }
    return i;
  }
  /* How full the syringe is (1 full, 0 empty) at a point of the run: it starts full, empties over
     the cycle's Push steps and refills over its Pull steps. */
  function syringeFill({ waiting, cycleTime }) {
    if (waiting) return 1;
    const time = (s) => steps.reduce((sum, x) => sum + (x.state === s ? x.seconds : 0), 0);
    const pushTime = time('Push'),
      pullTime = time('Pull');
    let fill = 1,
      start = 0;
    for (const x of steps) {
      const done = clamp(cycleTime - start, 0, x.seconds);
      if (x.state === 'Push') fill -= done / pushTime;
      else if (x.state === 'Pull') fill += done / pullTime;
      fill = clamp(fill, 0, 1);
      start += x.seconds;
    }
    return fill;
  }

  return {
    typeKey: () => typeKey,
    componentType,
    // the steps as they are: read them, change them only through the functions here
    steps: () => steps,
    delay: () => delay,
    repeatCount: () => repeatCount,
    forever: () => forever,
    selectedStep: () => selectedStep,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    period,
    timelineLength,
    runLength,
    stepStartTimes,
    stepAtTime,
    stateColor,
    setComponentType,
    rememberForUndo,
    forgetIfUnchanged,
    undo,
    redo,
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
    select,
    runPosition,
    stepInCycle,
    syringeFill,
  };
})();
