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
  textBefore: 'Are you still there? Timing out in ',
  textAfter: ' s. Click, type or scroll to keep running.',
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
    ($('idleTimeoutOutput').textContent = 'Timed out: no click, typing or scrolling for 13 seconds. Click Start to try again.')
});
$('startIdleTimeout').addEventListener('click', () => {
  sampleIdleTimeout.start();
  $('idleTimeoutOutput').textContent = 'Running: the countdown shows after 3 seconds without a click, typing or scrolling.';
});
$('stopIdleTimeout').addEventListener('click', () => {
  sampleIdleTimeout.stop();
  $('idleTimeoutOutput').textContent = 'Stopped: it no longer times out.';
});
