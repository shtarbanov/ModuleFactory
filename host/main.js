/* Start-up: the component type picker, the first component with its window placed, and the help demo when the page is
   one (?demo=N). */
$('typePicker').addEventListener('click', event => {
  const b = event.target.closest('[data-type]');
  if (b) scheduleWindow.setComponentType(b.dataset.type);
});
scheduleWindow.setComponentType('pump');
scheduleWindow.place();
// the page's font, once loaded, may move the Schedule button
document.fonts.ready.then(scheduleWindow.place);
const demoMatch = location.search.match(/[?&]demo=(\d)/);
if (demoMatch) playHelpDemo(+demoMatch[1]);
