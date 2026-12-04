/* Start-up: the component type picker, the first component, and the help demo when the page is
   one (?demo=N). */
$('typePicker').addEventListener('click', (event) => {
  const b = event.target.closest('[data-type]');
  if (b) scheduleWindow.setComponentType(b.dataset.type);
});
scheduleWindow.setComponentType('pump');
const demoMatch = location.search.match(/[?&]demo=(\d)/);
if (demoMatch) playHelpDemo(+demoMatch[1]);
