/* Schedule editor: the one thing a host page uses. scheduleEditor.create(container, options) puts
   the editor in container and returns its controls; one editor per page. The editor is a block
   with inputs and outputs and knows nothing of the page around it. Its inputs are the limits,
   colors, height, font family and touch target (options), and the schedule with the states it can
   use (load()); its outputs are each changed schedule (onChange) and whether Fit within view would
   change anything (onViewChange).
   Undo, running the schedule and the window around it belong to the host. It takes keys only on
   its own elements: its Repeat dropdown takes the focus when it opens, and Escape there closes
   it, marked with preventDefault() and stopped (as the textBox does), so the window around it
   stays open. Besides its own elements, it listens on the document only for a press outside the
   open dropdown, which closes it.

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
                           open(place) and close(keep), such as one made by textBox.create()
                           (textBox/, a module beside this one) with type 'number', with place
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
// @ts-check
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorLayout } from './scheduleEditorLayout.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorLengthTyping } from './scheduleEditorLengthTyping.js';
import { scheduleEditorMenus } from './scheduleEditorMenus.js';
import { scheduleEditorPointer } from './scheduleEditorPointer.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';
/** @import { ScheduleEditorSchedule, ScheduleEditorState, ScheduleEditorLimits } from './scheduleEditorModel.js' */
/** The options (above).
 * @typedef {object} ScheduleEditorOptions
 * @property {ScheduleEditorLimits} limits
 * @property {Record<ScheduleEditorColor, string>} colors
 * @property {number} height
 * @property {string} fontFamily
 * @property {number} touchTarget
 * @property {(schedule: ScheduleEditorSchedule) => void} [onChange]
 * @property {(canFit: boolean) => void} [onViewChange]
 * @property {ScheduleEditorRunButton} runButton
 * @property {() => void} onRunPress
 * @property {{ open: (place: ScheduleEditorTextBoxPlace) => void, close: (keep: boolean) => void }} textBox
 * @property {(event: PointerEvent) => PointerEvent | null} afterTap
 * @property {{ open: (x: number, y: number, entries: ScheduleEditorMenuEntry[]) => void, close: () => void }} menu */
/** A color the editor draws with (options.colors, above).
 * @typedef {'text' | 'mutedText' | 'line' | 'surface' | 'surfaceLine' | 'inputBackground' | 'accent' | 'textOnAccent' | 'textOnColor' | 'remove' | 'start' | 'stop' | 'shadow'} ScheduleEditorColor */
/** The Start button's texts (options.runButton, above).
 * @typedef {{ startLabel: string, stopLabel: string, startHint: string, stopHint: string, hintAttribute: string }} ScheduleEditorRunButton */
/** Where the text box opens, over a length, and what it does with what was typed.
 * @typedef {object} ScheduleEditorTextBoxPlace
 * @property {number} x
 * @property {number} y
 * @property {'start' | 'middle' | 'end'} anchor
 * @property {string} text
 * @property {number} fontSize
 * @property {string} fontFamily
 * @property {number} fontWeight
 * @property {'normal' | 'italic'} fontStyle
 * @property {string} color
 * @property {number} minWidth
 * @property {null} wrapWidth
 * @property {(HTMLElement | SVGElement)[]} hide
 * @property {(text: string | null) => void} onDone */
/** An entry of the right-click menu, or '-' for a line between entries.
 * @typedef {'-' | { label: string, onChoose: () => void, checked?: boolean, disabled?: boolean }} ScheduleEditorMenuEntry */
/** A point on the screen, as the host's touchGestures gives it.
 * @typedef {{ x: number, y: number }} ScheduleEditorPoint */

/** The editor's controls, what create returns (above).
 * @typedef {ReturnType<typeof scheduleEditor.create>} ScheduleEditorControls */
export const scheduleEditor = (() => {
  let created = false,
    runButtonTexts = /** @type {ScheduleEditorRunButton | null} */ (null);
  const draw = () => scheduleEditorDrawing.draw();
  const controls = {
    // another schedule with its states (another component): nothing selected, the whole timeline in view
    /** @param {ScheduleEditorSchedule} schedule @param {ScheduleEditorState[]} states */
    load(schedule, states) {
      scheduleEditorModel.load(schedule, states);
      scheduleEditorLayout.setView(null);
      draw();
    },
    // the same component's schedule, changed by the host (undo, redo)
    /** @param {ScheduleEditorSchedule} schedule */
    setSchedule(schedule) {
      scheduleEditorModel.setSchedule(schedule);
      draw();
    },
    // a copy of the schedule as it is now
    schedule: () => scheduleEditorModel.copy(),
    // the whole timeline in view again
    fit() {
      scheduleEditorLayout.setView(null);
      draw();
    },
    // the Start button as Stop (running true) or as Start
    /** @param {boolean} running */
    showRunning(running) {
      const b = scheduleEditorLayout.elements().runButton,
        run = /** @type {ScheduleEditorRunButton} (set by create) */ (runButtonTexts);
      b.textContent = running ? run.stopLabel : run.startLabel;
      b.setAttribute(run.hintAttribute, running ? run.stopHint : run.startHint);
      b.classList.toggle('stopping', running);
    },
    // a line where a run is: a time on the timeline (the delay, then one cycle), or null for none
    showRunTime: (/** @type {number | null} */ timelineTime) =>
      scheduleEditorDrawing.showRunTime(timelineTime),
    redraw: draw,
    // another timeline height in pixels (the host's window was resized); it draws again by itself
    setHeight: (/** @type {number} */ height) => scheduleEditorLayout.setHeight(height),
    // closes the textBox (keeping what was typed) and the menus
    closePopups() {
      scheduleEditorLengthTyping.close(true);
      scheduleEditorMenus.closeRepeatMenu();
      scheduleEditorMenus.closeContextMenu();
    },
    // the editor's elements: timeline, wave (the SVG drawing), runButton…
    elements: () => scheduleEditorLayout.elements(),
    // fingers on the timeline, as the host's touchGestures tells them
    fingerHeld: (/** @type {PointerEvent} */ down) => scheduleEditorPointer.fingerHeld(down),
    pinchStart: (/** @type {ScheduleEditorPoint} */ middle) =>
      scheduleEditorPointer.pinchStart(middle),
    pinchMove: (/** @type {{ scale: number, middle: ScheduleEditorPoint }} */ pinch) =>
      scheduleEditorPointer.pinchMove(pinch),
    pinchEnd: () => scheduleEditorPointer.pinchEnd(),
    /* Where things are drawn, in pixels from the timeline's top left: y(state) a state's height,
       base the rest state's, margin { left, right, top, bottom } and plotWidth. */
    layout() {
      const { y, base } = scheduleEditorLayout.geometry();
      return {
        y,
        base,
        margin: scheduleEditorLayout.margin,
        plotWidth: scheduleEditorLayout.plotWidth()
      };
    }
  };
  /** @param {Element} container */
  function create(
    container,
    options = /** @type {ScheduleEditorOptions} (checked below: what is missing is an error) */ ({})
  ) {
    if (created) throw new Error('One schedule editor per page');
    scheduleEditorModel.setLimits(options.limits);
    scheduleEditorLayout.checkInputs(options);
    created = true;
    scheduleEditorLayout.build(container, options);
    runButtonTexts = options.runButton;
    controls.showRunning(false);
    // the drawing and the menus read the parts above them through what they are given here, so no
    // part imports one that imports it
    scheduleEditorDrawing.setHost(options, {
      drag: () => scheduleEditorPointer.drag(),
      isRepeatMenuOpen: () => scheduleEditorMenus.isRepeatMenuOpen()
    });
    scheduleEditorLengthTyping.attach(options);
    scheduleEditorMenus.attach(options, { drag: () => scheduleEditorPointer.drag() });
    scheduleEditorPointer.attach(options);
    scheduleEditorActions.setHost(options);
    new ResizeObserver(draw).observe(scheduleEditorLayout.timeline());
    return controls;
  }
  return { create };
})();
