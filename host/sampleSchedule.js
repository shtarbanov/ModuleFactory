/* The sample component's schedule: its component type, the schedule and its undo history, and
   where a run is at a given time. No screen code. The schedule editor edits a copy and hands each
   changed schedule back to replace(). */
const sampleSchedule = (() => {
  // the shortest step and the longest step or delay in seconds, and the most cycles
  const LIMITS = { stepMin: 0.1, secondsMax: 300, cyclesMax: 999 };
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  let typeKey = 'pump',
    schedule = null,
    past = [],
    future = [];

  const componentType = () => COMPONENT_TYPES[typeKey];
  // a new schedule for another component type: its starting steps, no delay, ×10, no history
  function setComponentType(key) {
    typeKey = key;
    schedule = {
      delay: 0,
      steps: componentType().start.map(([state, seconds]) => ({ state, seconds })),
      cycles: 10,
      repeatForever: false,
    };
    past = [];
    future = [];
  }
  // an edited schedule, which can be undone
  function replace(newSchedule) {
    past.push(schedule);
    if (past.length > 100) past.shift();
    future = [];
    schedule = newSchedule;
  }
  function undo() {
    if (!past.length) return;
    future.push(schedule);
    schedule = past.pop();
  }
  function redo() {
    if (!future.length) return;
    past.push(schedule);
    schedule = future.pop();
  }

  const stateOf = (name) => componentType().states.find((s) => s.name === name);
  const stateTitle = (name) => stateOf(name).title;
  // a state's color, 'none' for the rest state
  const stateColor = (name) => stateOf(name).color || 'none';
  const period = () => schedule.steps.reduce((a, b) => a + b.seconds, 0);
  const runLength = () => schedule.delay + period() * schedule.cycles;

  // ---- a run ----
  /* Where time t of a run falls: its cycle (from 0), the time within that cycle, the matching time
     on the drawn timeline, and whether it is still in the delay. */
  function runPosition(t) {
    const delay = schedule.delay,
      P = period();
    if (t < delay) return { cycle: 0, cycleTime: 0, timelineTime: t, waiting: true };
    const cycle = Math.floor((t - delay) / P),
      cycleTime = t - delay - cycle * P;
    return { cycle, cycleTime, timelineTime: delay + cycleTime, waiting: false };
  }
  // the step under way at a time within a cycle
  function stepInCycle(cycleTime) {
    const steps = schedule.steps;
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
    const steps = schedule.steps,
      time = (s) => steps.reduce((sum, x) => sum + (x.state === s ? x.seconds : 0), 0);
    const pushTime = time('onPush'),
      pullTime = time('onPull');
    let fill = 1,
      start = 0;
    for (const x of steps) {
      const done = clamp(cycleTime - start, 0, x.seconds);
      if (x.state === 'onPush') fill -= done / pushTime;
      else if (x.state === 'onPull') fill += done / pullTime;
      fill = clamp(fill, 0, 1);
      start += x.seconds;
    }
    return fill;
  }

  return {
    LIMITS,
    typeKey: () => typeKey,
    componentType,
    // the schedule as it is: read it, change it only through replace(), undo() and redo()
    schedule: () => schedule,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    setComponentType,
    replace,
    undo,
    redo,
    stateTitle,
    stateColor,
    period,
    runLength,
    runPosition,
    stepInCycle,
    syringeFill,
  };
})();
