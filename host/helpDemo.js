/* Help demos: with ?demo=<key> (one of scheduleEditorDemos, in scheduleEditor/) the page shows
   only the schedule window's timeline and plays that demo over and over with the demo player
   (demoPlayer/, copied from PneumaticStudio). ?type= picks the component (pump by default).
   help.html shows each demo in a frame. */
function playHelpDemo(key) {
  const demo = scheduleEditorDemos.find(d => d.key === key);
  if (!demo) return;
  document.documentElement.classList.add('demo');
  const typeKey = new URLSearchParams(location.search).get('type'),
    editor = scheduleWindow.editor;
  demoPlayer.loop(editor.elements().timeline, {
    // each round: the component's starting schedule, the whole timeline in view, no run
    start() {
      scheduleWindow.setComponentType(COMPONENT_TYPES[typeKey] ? typeKey : 'pump');
      editor.closePopups();
    },
    play: pointer => demo.play(pointer, { editor, runButton: $('startStop') })
  });
}
