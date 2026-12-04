/* The schedule window: the schedule editor in it, drawing it again after a change, the component
   it shows, opening and closing it, its buttons (fit, undo, redo, close, Start/Stop), its
   keyboard shortcuts, and resizing it from its far side, bottom and the corner between them. */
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
    })(),
    shift = { x: 0, y: 0 };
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
      shadow: 'var(--shadow)',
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
    runButton: $('startStop'),
  });

  function render() {
    const running = scheduleRun.isRunning();
    editor.showRunTime(
      running ? sampleSchedule.runPosition(scheduleRun.time()).timelineTime : null,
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
  // × closes the window (a running schedule keeps running); the Schedule button above the component opens it again
  $('closeWindow').addEventListener('click', () => {
    editor.closePopups();
    windowElement.hidden = true;
    componentPreview.show();
    $('openWindow').focus();
  });
  function openWindow() {
    if (isOpen()) return;
    windowElement.hidden = false;
    render();
  }
  $('openWindow').addEventListener('click', openWindow);
  $('openWindow').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openWindow();
    }
  });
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
  document.addEventListener('keydown', (event) => {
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
     Handles on the far side (the right, away from the arrow), the bottom and the corner between
     them set the window's width and the timeline's height. The side with the arrow and the top
     stay where they are: the window is shifted (its left and top) to make up for the page moving
     it. The size is kept in the browser. */
  function setShift(x, y) {
    shift = { x, y };
    windowElement.style.left = x ? x + 'px' : '';
    windowElement.style.top = y ? y + 'px' : '';
  }
  function resizeWindow(width, editorHeight) {
    const before = windowElement.getBoundingClientRect();
    size = {
      width: Math.max(WINDOW_MIN.width, Math.round(width)),
      editorHeight: Math.max(WINDOW_MIN.editorHeight, Math.round(editorHeight)),
    };
    windowElement.style.width = size.width + 'px';
    editor.setHeight(size.editorHeight);
    const after = windowElement.getBoundingClientRect();
    setShift(shift.x + before.left - after.left, shift.y + before.top - after.top);
  }
  function saveSize() {
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(size));
    } catch (error) {}
  }
  // pixels the far side can move outward on the page
  const roomRight = () => innerWidth - 4 - windowElement.getBoundingClientRect().right;
  let resizing = null;
  for (const handle of windowElement.querySelectorAll('[data-resize]')) {
    const sideways = handle.dataset.resize !== 'bottom',
      down = handle.dataset.resize !== 'side';
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      editor.closePopups();
      handle.setPointerCapture(event.pointerId);
      resizing = {
        handle,
        x: event.clientX,
        y: event.clientY,
        size: { ...size },
        room: roomRight(),
      };
    });
    handle.addEventListener('pointermove', (event) => {
      const r = resizing;
      if (!r || r.handle !== handle) return;
      resizeWindow(
        r.size.width + (sideways ? Math.min(r.room, event.clientX - r.x) : 0),
        r.size.editorHeight + (down ? event.clientY - r.y : 0),
      );
    });
    for (const type of ['pointerup', 'pointercancel'])
      handle.addEventListener(type, () => {
        if (!resizing) return;
        resizing = null;
        saveSize();
      });
  }
  const corner = windowElement.querySelector('[data-resize=corner]');
  // double-click: the original size and place, no longer kept in the browser
  corner.addEventListener('dblclick', () => {
    resizeWindow(WINDOW_SIZE.width, WINDOW_SIZE.editorHeight);
    setShift(0, 0);
    try {
      localStorage.removeItem(SIZE_KEY);
    } catch (error) {}
  });
  // arrow keys on the corner: left and right move the far side, up and down the bottom
  corner.addEventListener('keydown', (event) => {
    const step = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    resizeWindow(size.width + Math.min(roomRight(), step[0]), size.editorHeight + step[1]);
    saveSize();
  });
  // a resized page lays the window out again where it belongs, at the same size
  addEventListener('resize', () => setShift(0, 0));

  return { editor, render, setComponentType, isOpen };
})();
