/* The schedule window: the schedule editor in it, drawing it again after a change, the component
   it shows, opening and closing it (the Schedule button, ×, Escape, a press outside it), placing
   it beside the Schedule button, its buttons (fit, undo, redo, close, Start/Stop), its keyboard
   shortcuts, and resizing it from its far side, bottom and the corner between them. */
const scheduleWindow = (() => {
  const windowElement = document.querySelector('.scheduleWindow');
  const isOpen = () => !windowElement.hidden;
  // the window's width and the timeline's height in pixels: as it first opens, and the least
  const WINDOW_SIZE = { width: 370, editorHeight: 172 },
    WINDOW_MIN = { width: 300, editorHeight: 150 },
    SIZE_KEY = 'scheduleModule-window-size';
  // the size now: the one kept in the browser, if any
  let size = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SIZE_KEY));
      if (saved && saved.width > 0 && saved.editorHeight > 0)
        return { width: saved.width, editorHeight: saved.editorHeight };
    } catch (error) {}
    return { ...WINDOW_SIZE };
  })();
  windowElement.style.width = size.width + 'px';
  const editor = scheduleEditor.create($('scheduleEditor'), {
    limits: sampleSchedule.LIMITS,
    colors: {
      text: 'var(--text)',
      mutedText: 'var(--muted)',
      line: 'var(--line)',
      surface: 'var(--pop)',
      surfaceLine: 'var(--popline)',
      inputBackground: 'var(--bg)',
      accent: 'var(--accent)',
      textOnColor: '#fff',
      remove: 'var(--stop)',
      shadow: 'var(--shadow)'
    },
    height: size.editorHeight,
    fontFamily: 'Inter, system-ui, sans-serif',
    touchTarget: 44,
    onChange(schedule) {
      sampleSchedule.replace(schedule);
      render();
    },
    onViewChange(canFit) {
      $('fit').disabled = !canFit;
    },
    runButton: $('startStop')
  });

  function render() {
    const running = scheduleRun.isRunning();
    editor.showRunTime(
      running ? sampleSchedule.runPosition(scheduleRun.time()).timelineTime : null
    );
    $('undo').disabled = !sampleSchedule.canUndo();
    $('redo').disabled = !sampleSchedule.canRedo();
    $('startStop').className = 'startStop' + (running ? ' stopping' : '');
    $('startStop').textContent = running ? 'Stop' : 'Start';
    componentPreview.show();
  }
  // another component: its starting schedule, the whole timeline in view, no run
  function setComponentType(key) {
    sampleSchedule.setComponentType(key);
    scheduleRun.stop();
    editor.load(sampleSchedule.schedule(), sampleSchedule.componentType().states);
    for (const b of $('typePicker').children)
      b.setAttribute('aria-pressed', b.dataset.type === key);
    $('windowTitle').textContent = sampleSchedule.componentType().title;
    render();
  }

  $('startStop').addEventListener('click', () => {
    if (scheduleRun.isRunning()) scheduleRun.stop();
    else scheduleRun.start(render);
    render();
  });
  /* To the right of the Schedule button above the component, or to its left when there is no
     room; the arrow aims at the button's middle. In a help demo the window is the whole page. */
  function place() {
    if (isOpen() && !document.documentElement.classList.contains('demo'))
      placeBesideButton(windowElement, $('openWindow'));
  }
  // closing leaves a running schedule running; the Schedule button opens the window again
  function closeWindow() {
    if (!isOpen()) return;
    editor.closePopups();
    windowElement.hidden = true;
    componentPreview.show();
  }
  function openWindow() {
    openWindowBeside(windowElement);
    render();
    place();
  }
  const toggleWindow = () => (isOpen() ? closeWindow() : openWindow());
  $('closeWindow').addEventListener('click', () => {
    closeWindow();
    $('openWindow').focus();
  });
  $('openWindow').addEventListener('click', toggleWindow);
  $('openWindow').addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleWindow();
    }
  });
  /* A press outside the window closes it, except on the Schedule button, the component picker
     (which shows another component in it) and the help window. */
  document.addEventListener('pointerdown', event => {
    if (
      isOpen() &&
      event.isTrusted &&
      !windowElement.contains(event.target) &&
      !event.target.closest('#openWindow, #typePicker, #helpWindow')
    )
      closeWindow();
  });
  /* Escape closes the window, unless the editor used it first (to close one of its menus or
     boxes, which it shows with preventDefault) or the help window is open. */
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !$('helpWindow').open) {
      const focusInside = windowElement.contains(document.activeElement);
      closeWindow();
      if (focusInside) $('openWindow').focus();
    }
  });
  addEventListener('resize', place);
  $('fit').addEventListener('click', () => editor.fit());
  $('undo').addEventListener('click', () => {
    sampleSchedule.undo();
    editor.setSchedule(sampleSchedule.schedule());
    render();
  });
  $('redo').addEventListener('click', () => {
    sampleSchedule.redo();
    editor.setSchedule(sampleSchedule.schedule());
    render();
  });
  // Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) undo and redo, except while typing
  document.addEventListener('keydown', event => {
    if (!isOpen()) return;
    if (!(event.ctrlKey || event.metaKey) || document.activeElement.tagName === 'INPUT') return;
    const key = event.key.toLowerCase();
    if (key === 'z') {
      event.preventDefault();
      $(event.shiftKey ? 'redo' : 'undo').click();
    } else if (key === 'y') {
      event.preventDefault();
      $('redo').click();
    }
  });

  /* ---- resizing ----
     Handles on the far side (away from the arrow), the bottom and the corner between them set
     the window's width and the timeline's height. The side with the arrow stays beside the
     Schedule button (place), so the far side follows the pointer, as do the bottom and the
     corner. While dragging, the window stays on the screen and on its side of the button. The
     size is kept in the browser. */
  function resizeWindow(width, editorHeight) {
    size = {
      width: Math.max(WINDOW_MIN.width, Math.floor(width)),
      editorHeight: Math.max(WINDOW_MIN.editorHeight, Math.floor(editorHeight))
    };
    windowElement.style.width = size.width + 'px';
    editor.setHeight(size.editorHeight);
    place();
  }
  function saveSize() {
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(size));
    } catch (error) {}
  }
  // pixels the far side can move outward, and the timeline's height can grow, on screen
  function room() {
    const box = windowElement.getBoundingClientRect(),
      flipped = windowElement.classList.contains('flip');
    return {
      farSide: flipped ? -1 : 1,
      width: flipped ? box.left - 8 : innerWidth - 8 - box.right,
      height: innerHeight - 8 - box.bottom
    };
  }
  let resizing = null;
  for (const handle of windowElement.querySelectorAll('[data-resize]')) {
    const sideways = handle.dataset.resize !== 'bottom',
      down = handle.dataset.resize !== 'side';
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      editor.closePopups();
      handle.setPointerCapture(event.pointerId);
      resizing = {
        handle,
        x: event.clientX,
        y: event.clientY,
        size: { ...size },
        room: room()
      };
    });
    handle.addEventListener('pointermove', event => {
      const r = resizing;
      if (!r || r.handle !== handle) return;
      const outward = sideways ? Math.min(r.room.width, (event.clientX - r.x) * r.room.farSide) : 0,
        downward = down ? Math.min(r.room.height, event.clientY - r.y) : 0;
      resizeWindow(r.size.width + outward, r.size.editorHeight + downward);
    });
    for (const type of ['pointerup', 'pointercancel'])
      handle.addEventListener(type, () => {
        if (!resizing) return;
        resizing = null;
        saveSize();
      });
  }
  const corner = windowElement.querySelector('[data-resize=corner]');
  // double-click: the original size, no longer kept in the browser
  corner.addEventListener('dblclick', () => {
    resizeWindow(WINDOW_SIZE.width, WINDOW_SIZE.editorHeight);
    try {
      localStorage.removeItem(SIZE_KEY);
    } catch (error) {}
  });
  // arrow keys on the corner: left and right move the far side, up and down the bottom
  corner.addEventListener('keydown', event => {
    const step = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10]
    }[event.key];
    if (!step) return;
    event.preventDefault();
    const r = room();
    resizeWindow(
      size.width + Math.min(r.width, step[0] * r.farSide),
      size.editorHeight + Math.min(r.height, step[1])
    );
    saveSize();
  });

  return { editor, render, setComponentType, isOpen, place };
})();
