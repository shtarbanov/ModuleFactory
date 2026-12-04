/* Schedule editor: the one thing a host page uses. scheduleEditor.create(container, options) puts
   the editor in container and returns its controls; one editor per page. The editor is a block
   with inputs and outputs and knows nothing of the page around it. Its inputs are the limits and
   colors (options), and the schedule with the states it can use (load()); its outputs are each
   changed schedule (onChange) and whether Fit within view would change anything (onViewChange).
   Undo, running the schedule and the window around it belong to the host.

   A schedule is { delay, steps: [{ state, seconds }], cycles, repeatForever }; a state is
   { name, title, color }, listed top to bottom on the timeline, with color null for the rest state.
   options:
     limits                { stepMin, secondsMax }: the shortest step and the longest step or
                           delay, in seconds (required); any whole number of cycles is allowed
     colors                every color the editor draws with (required), any CSS color, for example
                           'var(--muted)': text, mutedText, line, surface (handles, boxes and
                           menus), surfaceLine (menu borders), inputBackground, accent (selected and
                           hovered), textOnColor (text on accent and remove), remove,
                           shadow (a CSS box-shadow, for the menus)
     onChange(schedule)    after each edit that changed the schedule, with a copy of it
     onViewChange(canFit)  after each drawing: whether Fit within view would change anything
     runButton             an element (a Start button) the editor places under its Repeat box
   The editor's stylesheet is scheduleEditor/scheduleEditor.css. */
const scheduleEditor = (() => {
  let created = false;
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
    // a line where a run is: a time on the timeline (the delay, then one cycle), or null for none
    showRunTime: (timelineTime) => scheduleEditorDrawing.showRunTime(timelineTime),
    redraw: draw,
    // closes the length box (keeping what was typed) and the menus
    closePopups() {
      scheduleEditorLengthBox.close(true);
      scheduleEditorMenus.closeRepeatMenu();
      scheduleEditorMenus.closeContextMenu();
    },
    // the editor's elements: timeline, wave (the SVG drawing), lengthInput, contextMenu, repeatMenu…
    elements: () => scheduleEditorView.elements(),
    /* Where things are drawn, in pixels from the timeline's top left: y(state) a state's height,
       base the rest state's, margin { left, right, top, bottom } and plotWidth. */
    layout() {
      const { y, base } = scheduleEditorView.geometry();
      return {
        y,
        base,
        margin: scheduleEditorView.margin,
        plotWidth: scheduleEditorView.plotWidth(),
      };
    },
  };
  function create(container, options = {}) {
    if (created) throw new Error('One schedule editor per page');
    scheduleEditorModel.setLimits(options.limits);
    scheduleEditorView.checkColors(options.colors);
    created = true;
    scheduleEditorView.build(container, options.colors);
    scheduleEditorLengthBox.attach();
    scheduleEditorMenus.attach();
    scheduleEditorPointer.attach();
    scheduleEditorActions.setHost(options);
    scheduleEditorDrawing.setHost(options);
    new ResizeObserver(draw).observe(scheduleEditorView.timeline());
    return controls;
  }
  return { create };
})();
