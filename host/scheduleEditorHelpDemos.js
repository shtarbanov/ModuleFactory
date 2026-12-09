/* Help demos: with ?demo=<key> (one of scheduleEditorDemos, in scheduleEditor/) the page shows
   only the schedule window's timeline and plays that demo over and over with the demo player
   (demoPlayer/). ?type= picks the component (pump by default). scheduleEditorHelp.html shows each demo in a
   frame. */
function playHelpDemo(key) {
  const demo = scheduleEditorDemos.find(d => d.key === key);
  if (!demo) return;
  document.documentElement.classList.add('demo');
  scheduleWindow.element.hidden = false;
  const typeKey = new URLSearchParams(location.search).get('type');
  demoPlayer.loop(
    editor.elements().timeline,
    {
      // each round: the component's starting schedule, the whole timeline in view, no run
      start() {
        setComponentType(COMPONENT_TYPES[typeKey] ? typeKey : 'pump');
        editor.closePopups();
      },
      play: pointer => demo.play(pointer, { editor })
    },
    { ink: 'var(--text)', outline: 'var(--pop)', press: 'var(--accent)' }
  );
}
