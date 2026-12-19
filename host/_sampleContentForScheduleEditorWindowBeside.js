/* A sample schedule editor (scheduleEditor/) in a window beside the ScheduleEditor button
   (windowBeside/), with its own right-click menu (rightClickMenu/) and box for typing a length
   (textBox/), the sample schedule (sampleSchedule.js) and its run (sampleScheduleRun.js);
   the kinds of component under the button pick the component; the button beside Close, or
   dragging the title bar, detaches the window (open on a press outside, moved by its title bar);
   a press in it makes it active, one outside not. The window is closed when the page loads.
   ?demo=<key> plays one of the editor's help demos instead (scheduleEditorHelpDemos.js). */
// @ts-check
import { scheduleEditor } from '../scheduleEditor/scheduleEditor.js';
import { windowBeside } from '../windowBeside/windowBeside.js';
import { rightClickMenu } from '../rightClickMenu/rightClickMenu.js';
import { touchGestures } from '../touchGestures/touchGestures.js';
import { textBox } from '../textBox/textBox.js';
import { $, icon } from './pageHelpers.js';
import { sampleSchedule } from './sampleSchedule.js';
import { sampleScheduleRun } from './sampleScheduleRun.js';
import { playHelpDemo } from './scheduleEditorHelpDemos.js';
// the title bar's button that detaches the window (keeping it open, moved by its title bar), and
// puts it back beside its button
const DETACH_ICON = icon('<path d="M14 4h6v6M20 4l-8 8M18 14v5H5V6h5"/>'),
  ATTACH_ICON = icon('<path d="M10 20H4v-6M4 20l8-8M6 10V4h14v14h-6"/>');
// a button of its title bar, which it has
const headButton = (/** @type {string} */ name) =>
  /** @type {HTMLButtonElement} */ (scheduleEditorWindow.button(name));
function showDetachButton() {
  const b = headButton('detach'),
    text = scheduleEditorWindow.isDetached()
      ? 'Put back beside its button'
      : 'Keep open and movable';
  b.innerHTML = scheduleEditorWindow.isDetached() ? ATTACH_ICON : DETACH_ICON;
  b.setAttribute('aria-label', text);
  b.setAttribute('title', text);
}
export const scheduleEditorWindow = windowBeside.create({
  id: 'scheduleEditorWindow',
  parent: document.body,
  placement: 'side',
  coverWidth: null,
  title: '',
  showTitle: true,
  buttons: [
    {
      name: 'help',
      label: 'Help',
      hint: 'How to use the schedule editor',
      icon: icon(
        '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17.3v.2"/>'
      ),
      onClick: () => open('scheduleEditorHelp.html?type=' + sampleSchedule.typeKey())
    },
    {
      name: 'fit',
      label: 'Fit within view',
      hint: 'Fit within view',
      icon: icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
      onClick: () => editor.fit()
    },
    {
      name: 'undo',
      label: 'Undo',
      hint: 'Undo',
      icon: icon('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
      onClick: () => changeHistory(sampleSchedule.undo)
    },
    {
      name: 'redo',
      label: 'Redo',
      hint: 'Redo',
      icon: icon('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
      onClick: () => changeHistory(sampleSchedule.redo)
    },
    {
      name: 'detach',
      label: 'Keep open and movable',
      hint: 'Keep open and movable',
      icon: DETACH_ICON,
      onClick: () => {
        if (scheduleEditorWindow.isDetached()) scheduleEditorWindow.attach();
        else scheduleEditorWindow.detach();
        showDetachButton();
      }
    },
    {
      name: 'close',
      label: 'Close',
      hint: 'Close',
      icon: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
      onClick: () => scheduleEditorWindow.close()
    }
  ],
  hintAttribute: 'title',
  resizeLabel: 'Resize the window',
  resizeHint: 'Drag to resize (double-click: original size)',
  size: { width: 370, bodyHeight: 172 },
  minSize: { width: 300, bodyHeight: 150 },
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    shadow: 'var(--shadow)'
  },
  titleFont: '600 14px system-ui, sans-serif',
  onResize: size => editor.setHeight(size.bodyHeight),
  // the window pressed is active; a press outside it (below) makes it not
  onPress: () => scheduleEditorWindow.setActive(true),
  onClose: () => {
    editor.closePopups();
    showDetachButton();
  },
  onDragDetach: () => showDetachButton(),
  // the type picker shows another component in the open window
  staysOpenFor: event => !!(/** @type {Element} */ (event.target).closest('#typePicker'))
});
// the editor's right-click menu, in the window, so pressing it is pressing inside the window
export const scheduleMenu = rightClickMenu.create({
  id: 'scheduleMenu',
  parent: scheduleEditorWindow.element,
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    danger: 'var(--stop)',
    shadow: 'var(--shadow)'
  },
  font: '14px system-ui, sans-serif'
});
// the box for typing a length in place, in the window, so pressing it is pressing inside the window
export const scheduleLengthBox = textBox.create({
  parent: scheduleEditorWindow.element,
  id: 'scheduleLengthBox',
  type: 'number',
  ariaLabel: 'Length in seconds',
  lineHeight: 1.17,
  padding: 3,
  borderWidth: 1,
  colors: { background: 'var(--pop)', border: 'var(--accent)' },
  zIndex: 3
});
scheduleEditorWindow.body.innerHTML = '<div id="scheduleEditor"></div>';

export const editor = scheduleEditor.create($('scheduleEditor'), {
  limits: sampleSchedule.LIMITS,
  colors: {
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    line: 'var(--line)',
    surface: 'var(--pop)',
    surfaceLine: 'var(--popline)',
    inputBackground: 'var(--bg)',
    accent: 'var(--accent)',
    textOnAccent: '#fff',
    textOnColor: '#fff',
    remove: 'var(--stop)',
    start: 'var(--go)',
    stop: 'var(--stop)',
    shadow: 'var(--shadow)'
  },
  height: 172,
  fontFamily: 'system-ui, sans-serif',
  touchTarget: 44,
  afterTap: event => scheduleTouchGestures.afterTap(event),
  textBox: scheduleLengthBox,
  menu: scheduleMenu,
  onChange(schedule) {
    sampleSchedule.replace(schedule);
    render();
  },
  onViewChange(canFit) {
    headButton('fit').disabled = !canFit;
  },
  runButton: {
    startLabel: 'Start',
    stopLabel: 'Stop',
    startHint: 'Play the schedule on the sample component',
    stopHint: 'Stop playing the schedule',
    hintAttribute: 'title'
  },
  onRunPress() {
    if (sampleScheduleRun.isRunning()) sampleScheduleRun.stop();
    else sampleScheduleRun.start(render);
    render();
  }
});
// fingers on the timeline: a hold opens the menu, a double tap types a length, two fingers zoom (a
// touchGestures module tells)
export const scheduleTouchGestures = touchGestures.create({
  surface: editor.elements().wave,
  touchAction: 'none',
  holdTime: 500,
  dragDistance: 8,
  tapTime: 400,
  tapDistance: 30,
  onHold: down => editor.fingerHeld(down),
  onDragStart: () => {},
  onPinchStart: middle => editor.pinchStart(middle),
  onPinchMove: pinch => editor.pinchMove(pinch),
  onPinchEnd: () => editor.pinchEnd()
});

// undo and redo, and what the window shows after them
/** @param {() => void} step */
export function changeHistory(step) {
  step();
  editor.setSchedule(sampleSchedule.schedule());
  render();
}
// where a run is, the history buttons and Start or Stop
export function render() {
  const running = sampleScheduleRun.isRunning();
  editor.showRunTime(
    running ? sampleSchedule.runPosition(sampleScheduleRun.time()).timelineTime : null
  );
  headButton('undo').disabled = !sampleSchedule.canUndo();
  headButton('redo').disabled = !sampleSchedule.canRedo();
  editor.showRunning(running);
}
// another component type: its starting schedule, the whole timeline in view, no run
/** @param {string} key */
export function setComponentType(key) {
  sampleSchedule.setComponentType(key);
  sampleScheduleRun.stop();
  editor.load(sampleSchedule.schedule(), sampleSchedule.componentType().states);
  for (const b of /** @type {HTMLCollectionOf<HTMLElement>} */ ($('typePicker').children))
    b.setAttribute('aria-pressed', String(b.dataset.type === key));
  scheduleEditorWindow.setTitle(sampleSchedule.componentType().title + ' schedule editor');
  render();
}

$('typePicker').addEventListener('click', event => {
  const b = /** @type {HTMLElement | null} (a type's button) */ (
    /** @type {Element} */ (event.target).closest('[data-type]')
  );
  if (b) setComponentType(/** @type {string} */ (b.dataset.type));
});
// the ScheduleEditor button opens the window beside it, or closes it
$('openWindow').addEventListener('click', () => {
  if (scheduleEditorWindow.isOpen()) scheduleEditorWindow.close();
  else scheduleEditorWindow.open(() => $('openWindow'));
});

setComponentType('pump');
export const demoKey = new URLSearchParams(location.search).get('demo');
// closed until the ScheduleEditor button is pressed (but on a help demo page)
if (demoKey) playHelpDemo(demoKey, { scheduleEditorWindow, editor, setComponentType });

/* A press outside the active window makes it no longer active (as a host page says which is);
   only then, so that other presses leave the window untouched (the Module Inspector). */
document.addEventListener(
  'pointerdown',
  event => {
    if (
      scheduleEditorWindow.isActive() &&
      !event.composedPath().includes(scheduleEditorWindow.element)
    )
      scheduleEditorWindow.setActive(false);
  },
  true
);
// the sample has no router: a key with the focus in the window, or nowhere, is handed to it
// (Escape closing one window, Tab going through it as if it sat after its button); Tab on its
// button goes into it
addEventListener('keydown', event => {
  const focused = document.activeElement;
  if (event.defaultPrevented || !scheduleEditorWindow.isOpen()) return;
  if (!focused || focused === document.body || scheduleEditorWindow.element.contains(focused))
    scheduleEditorWindow.keydown(event);
  else scheduleEditorWindow.tabFromButton(event);
});
