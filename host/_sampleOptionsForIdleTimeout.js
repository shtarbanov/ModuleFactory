/* A sample idle timeout (idleTimeout/): Start begins watching the page; after 5 seconds with no
   press, key or wheel a notice counts down 5 seconds (Keep running, or any input, hides it), then
   a line says it timed out. Stop ends the watching. */
const sampleIdleTimeout = idleTimeout.create({
  id: 'sampleIdleTimeout',
  parent: document.body,
  watched: document,
  activityEvents: ['pointerdown', 'pointermove', 'keydown', 'wheel'],
  idleTime: 5000,
  countdownTime: 5000,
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
    ($('idleTimeoutOutput').textContent = 'Timed out after 10 seconds with no input.')
});
$('startIdleTimeout').addEventListener('click', () => {
  sampleIdleTimeout.start();
  $('idleTimeoutOutput').textContent = 'Watching: leave the mouse and keys alone for 5 seconds.';
});
$('stopIdleTimeout').addEventListener('click', () => {
  sampleIdleTimeout.stop();
  $('idleTimeoutOutput').textContent = 'Stopped watching.';
});
