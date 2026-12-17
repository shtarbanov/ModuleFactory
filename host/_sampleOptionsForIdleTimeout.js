/* A sample idle timeout (idleTimeout/): Start begins watching the page; after 3 seconds with no
   press, key or wheel (moving the pointer does not count here, so the notice shows while the
   pointer moves) a notice at the bottom counts down 10 seconds (Keep running, or any press, key or
   wheel, hides it and starts the 3 seconds again), then a line says it timed out. Stop ends the
   watching. */
// @ts-check
import { idleTimeout } from '../idleTimeout/idleTimeout.js';
import { $ } from './pageHelpers.js';
export const sampleIdleTimeout = idleTimeout.create({
  id: 'sampleIdleTimeout',
  parent: document.body,
  watched: document,
  activityEvents: ['pointerdown', 'keydown', 'wheel'],
  idleTime: 3000,
  countdownTime: 10000,
  checkEvery: 250,
  bottom: 20,
  textBefore: 'No activity: stopping in ',
  textAfter: ' s.',
  keepLabel: 'Keep running',
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    accent: 'var(--stop)',
    text: 'var(--text)',
    buttonBackground: 'var(--bg)',
    buttonHover: 'var(--accent)',
    shadow: 'var(--shadow)'
  },
  font: '13.5px/1.45 system-ui, sans-serif',
  buttonFont: '500 14px system-ui, sans-serif',
  onTimeout: () =>
    ($('idleTimeoutOutput').textContent = 'Timed out: 13 seconds with no press, key or wheel.')
});
$('startIdleTimeout').addEventListener('click', () => {
  sampleIdleTimeout.start();
  $('idleTimeoutOutput').textContent = 'Watching: a notice shows at the bottom in 3 seconds.';
});
$('stopIdleTimeout').addEventListener('click', () => {
  sampleIdleTimeout.stop();
  $('idleTimeoutOutput').textContent = 'Stopped watching.';
});
