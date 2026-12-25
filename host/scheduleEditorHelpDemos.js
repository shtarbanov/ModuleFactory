/* Help demos: with ?demo=<key> (one of scheduleEditorDemos, in scheduleEditor/) the page shows
   only the schedule editor window's timeline and plays that demo over and over with the demo player
   (demoPlayer/). ?type= picks the component (pump by default), ?theme= the theme (light by default). scheduleEditorHelp.html shows each demo in a
   frame. The schedule editor window's sample calls playHelpDemo with its window, editor and
   setComponentType. */
// @ts-check
import { scheduleEditorDemos } from '../scheduleEditor/scheduleEditorDemos.js';
import { demoPlayer } from '../demoPlayer/demoPlayer.js';
import { COMPONENT_TYPES } from './sampleComponentTypes.js';
/** @import { ScheduleEditorControls } from '../scheduleEditor/scheduleEditor.js' */
/**
 * @param {string} key
 * @param {{ scheduleEditorWindow: { element: HTMLElement }, editor: ScheduleEditorControls, setComponentType: (key: string) => void }} sample
 */
export function playHelpDemo(key, { scheduleEditorWindow, editor, setComponentType }) {
  const demo = scheduleEditorDemos.find(d => d.key === key);
  if (!demo) return;
  document.documentElement.classList.add('demo');
  const theme = new URLSearchParams(location.search).get('theme');
  if (theme) document.documentElement.dataset.theme = theme;
  scheduleEditorWindow.element.hidden = false;
  const typeKey = new URLSearchParams(location.search).get('type');
  demoPlayer.loop(
    editor.elements().timeline,
    {
      // each round: the component's starting schedule, the whole timeline in view, no run
      start() {
        setComponentType(typeKey && typeKey in COMPONENT_TYPES ? typeKey : 'pump');
        editor.closePopups();
      },
      play: pointer => demo.play(pointer, { editor })
    },
    { ink: 'var(--text)', outline: 'var(--pop)', press: 'var(--accent)' }
  );
}
