/* The help window: shows help.html, loaded only while open, with its demos playing on this page
   for the component on show; Escape, × or a click outside it closes it. */
$('help').addEventListener('click', () => {
  const page = new URL(location.href);
  page.search = '';
  page.hash = '';
  $('helpPage').src =
    'help.html?type=' + sampleSchedule.typeKey() + '&page=' + encodeURIComponent(page.href);
  $('helpWindow').showModal();
});
$('helpWindow').addEventListener('close', () => $('helpPage').removeAttribute('src'));
$('helpClose').addEventListener('click', () => $('helpWindow').close());
$('helpWindow').addEventListener('click', (event) => {
  if (event.target === event.currentTarget) $('helpWindow').close();
});
