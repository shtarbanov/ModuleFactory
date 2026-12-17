/* Playing the schedule: the run's clock, from Start until Stop or the end of the last cycle.
   onFrame is called on every frame of the run, and once more when it ends by itself. */
// @ts-check
import { sampleSchedule } from './sampleSchedule.js';
export const sampleScheduleRun = (() => {
  /** @type {{ time: number, last: number, onFrame: () => void, frame: number } | null} */
  let run = null;
  /** @param {() => void} onFrame */
  function start(onFrame) {
    run = { time: 0, last: performance.now(), onFrame, frame: 0 };
    run.frame = requestAnimationFrame(tick);
  }
  /** @param {number} now */
  function tick(now) {
    if (!run) return;
    run.time += (now - run.last) / 1000;
    run.last = now;
    const onFrame = run.onFrame;
    if (!sampleSchedule.schedule().repeatForever && run.time >= sampleSchedule.runLength()) {
      stop();
      onFrame();
      return;
    }
    onFrame();
    run.frame = requestAnimationFrame(tick);
  }
  function stop() {
    if (run) cancelAnimationFrame(run.frame);
    run = null;
  }
  return {
    start,
    stop,
    isRunning: () => !!run,
    // seconds since Start
    time: () => (run ? run.time : 0)
  };
})();
