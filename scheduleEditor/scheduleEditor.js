/* Schedule editor: the one thing a host page uses. scheduleEditor.create(container, options) puts
   the editor in container and returns its controls; one editor per page. The editor is a block
   with inputs and outputs and knows nothing of the page around it. Its inputs are the limits,
   colors, height, font family and touch target (options), and the schedule with the states it can
   use (load()); its outputs are each changed schedule (onChange) and whether Fit within view would
   change anything (onViewChange).
   Undo, running the schedule and the window around it belong to the host. Besides its own
   elements, it listens on the document only to close its Repeat dropdown (Escape, a press outside
   it). An Escape it uses (closing the dropdown) is marked with preventDefault(), as the textBox
   marks its own, so a host that closes its window on Escape should skip events with
   defaultPrevented.

   A schedule is { delay, steps: [{ state, seconds }], cycles, repeatForever }; a state is
   { name, title, color }, listed top to bottom on the timeline, with color null for the rest state.
   options:
     limits                { stepMin, secondsMax }: the shortest step and the longest step or
                           delay, in seconds (required); any whole number of cycles is allowed
     colors                every color the editor draws with (required), any CSS color, for example
                           'var(--muted)': text, mutedText, line, surface (handles, boxes and
                           menus), surfaceLine (menu borders), inputBackground, accent (selected and
                           hovered), textOnAccent (text on accent: the Repeat dropdown's hovered
                           choice), textOnColor (text on remove and the Start button),
                           remove, start and stop (the Start button, and as Stop while running),
                           shadow (a CSS box-shadow, for the menus)
     height                the timeline's height in pixels (required; setHeight() changes it); its
                           width is the container's
     fontFamily            the font family of all its text, for example 'system-ui, sans-serif' (required)
     touchTarget           the smallest area a finger can hit, in pixels (required): a press from a
                           finger counts anything within that size around it; mouse and pen
                           presses hit only what is drawn
     onChange(schedule)    after each edit that changed the schedule, with a copy of it
     onViewChange(canFit)  after each drawing: whether Fit within view would change anything
     runButton             the Start button's texts (required), which the editor draws under its
                           Repeat box: { startLabel, stopLabel, startHint, stopHint, hintAttribute }
                           (the attribute that holds a hint: 'title', or the page's own); it shows
                           start or stop as showRunning() says
     onRunPress()          when the Start (or Stop) button is pressed: running belongs to the host
     textBox               the box for typing a length in place (required): an object with
                           open(place) and close(keep), such as one made by inlineTextEdit.create()
                           (inlineTextEdit/, a module beside this one) with type 'number', with place
                           as that takes it. The host puts it where a press on it counts as inside
                           its window
     afterTap(event)       for a finger's pointerdown on the timeline, the pointerdown event of the
                           tap right before it, or null (required): a double tap on a step or the
                           delay types its length, as a double-click does (the browser's count of
                           presses). Such as a touchGestures module's afterTap (made by the host
                           after the editor, on elements().wave), which also blocks the browser's
                           double-click that taps make
     menu                  the right-click menu the editor opens on its timeline (required): an
                           object with open(x, y, entries) and close(), such as one made by
                           rightClickMenu.create() (rightClickMenu/, a module beside this one), with
                           entries as that takes them (label, onChoose, checked, disabled, or '-').
                           The host puts it where a press on it counts as inside its window
   returns (its controls):
     load(schedule, states)  another schedule with its states (another component): nothing
                           selected, the whole timeline in view
     setSchedule(schedule)  the same component's schedule, changed by the host (undo, redo)
     schedule()            a copy of the schedule as it is now
     fit()                 the whole timeline in view again
     showRunning(running)  the Start button as Stop (running true) or as Start
     showRunTime(timelineTime)  a line where a run is: a time on the timeline (the delay, then
                           one cycle), or null for none
     redraw()              draws it again
     setHeight(height)     another timeline height in pixels; it draws again by itself
     closePopups()         closes the textBox (keeping what was typed) and the menus
     elements()            the editor's elements: timeline, wave (the SVG drawing), runButton…
     fingerHeld(down)      a finger was held still on the timeline (down: its pointerdown event):
                           the menu opens there, as a right-click does
     pinchStart(middle), pinchMove(pinch), pinchEnd()  two fingers on the timeline: middle
                           { x, y } on the screen, pinch { scale, middle }; spreading them zooms in
                           about their middle. These four come from a touchGestures module
                           (touchGestures/, a module beside this one) on elements().wave, made by
                           the host after the editor
     layout()              where things are drawn, in pixels from the timeline's top left:
                           { y(state), base, margin { left, right, top, bottom }, plotWidth }
   The editor's stylesheet is scheduleEditor/scheduleEditor.css. */
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorView } from './scheduleEditorView.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorLengthTyping } from './scheduleEditorLengthTyping.js';
import { scheduleEditorMenus } from './scheduleEditorMenus.js';
import { scheduleEditorPointer } from './scheduleEditorPointer.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';

export const scheduleEditor = (() => {
  let created = false,
    runButtonTexts = null;
  const draw = () => scheduleEditorDrawing.draw();
  const controls = {
    // another schedule with its states (another component): nothing selected, the whole timeline in view
    load(schedule, states) {
      scheduleEditorModel.load(schedule, states);
      scheduleEditorView.setView(null);
      draw();
    },
    // the same component's schedule, changed by the host (undo, redo)
    setSchedule(schedule) {
      scheduleEditorModel.setSchedule(schedule);
      draw();
    },
    // a copy of the schedule as it is now
    schedule: () => scheduleEditorModel.copy(),
    // the whole timeline in view again
    fit() {
      scheduleEditorView.setView(null);
      draw();
    },
    // the Start button as Stop (running true) or as Start
    showRunning(running) {
      const b = scheduleEditorView.elements().runButton,
        run = runButtonTexts;
      b.textContent = running ? run.stopLabel : run.startLabel;
      b.setAttribute(run.hintAttribute, running ? run.stopHint : run.startHint);
      b.classList.toggle('stopping', running);
    },
    // a line where a run is: a time on the timeline (the delay, then one cycle), or null for none
    showRunTime: timelineTime => scheduleEditorDrawing.showRunTime(timelineTime),
    redraw: draw,
    // another timeline height in pixels (the host's window was resized); it draws again by itself
    setHeight: height => scheduleEditorView.setHeight(height),
    // closes the textBox (keeping what was typed) and the menus
    closePopups() {
      scheduleEditorLengthTyping.close(true);
      scheduleEditorMenus.closeRepeatMenu();
      scheduleEditorMenus.closeContextMenu();
    },
    // the editor's elements: timeline, wave (the SVG drawing), runButton…
    elements: () => scheduleEditorView.elements(),
    // fingers on the timeline, as the host's touchGestures tells them
    fingerHeld: down => scheduleEditorPointer.fingerHeld(down),
    pinchStart: middle => scheduleEditorPointer.pinchStart(middle),
    pinchMove: pinch => scheduleEditorPointer.pinchMove(pinch),
    pinchEnd: () => scheduleEditorPointer.pinchEnd(),
    /* Where things are drawn, in pixels from the timeline's top left: y(state) a state's height,
       base the rest state's, margin { left, right, top, bottom } and plotWidth. */
    layout() {
      const { y, base } = scheduleEditorView.geometry();
      return {
        y,
        base,
        margin: scheduleEditorView.margin,
        plotWidth: scheduleEditorView.plotWidth()
      };
    }
  };
  function create(container, options = {}) {
    if (created) throw new Error('One schedule editor per page');
    scheduleEditorModel.setLimits(options.limits);
    scheduleEditorView.checkInputs(options);
    created = true;
    scheduleEditorView.build(container, options);
    runButtonTexts = options.runButton;
    controls.showRunning(false);
    scheduleEditorLengthTyping.attach(options);
    scheduleEditorMenus.attach(options);
    scheduleEditorPointer.attach(options);
    scheduleEditorActions.setHost(options);
    scheduleEditorDrawing.setHost(options);
    new ResizeObserver(draw).observe(scheduleEditorView.timeline());
    return controls;
  }
  return { create };
})();
