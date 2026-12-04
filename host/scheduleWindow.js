/* The schedule window: the schedule editor in it, drawing it again after a change, the component
   it shows, opening and closing it, its buttons (fit, undo, redo, close, Start/Stop), its
   keyboard shortcuts, and resizing it from its sides, bottom and bottom corners. */
const scheduleWindow = (() => {
  const windowElement = document.querySelector('.scheduleWindow');
  const isOpen = () => !windowElement.hidden;
  const TIMELINE_HEIGHT = 172;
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
    height: TIMELINE_HEIGHT,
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
     Handles on the left, right and bottom edges and the two bottom corners set the window's width
     and the timeline's height. The dragged edge follows the pointer and the opposite one stays
     where it was, and so does the top: the window is shifted (its left and top) to make up for the
     page moving it. */
  const MIN_WIDTH = 300,
    MIN_TIMELINE_HEIGHT = 150,
    KEY_STEP = 10,
    PAGE_GAP = 4;
  // each handle: which way its horizontal edge moves (-1 left, 1 right, 0 none) and whether it moves the bottom
  const HANDLES = {
    left: [-1, false],
    right: [1, false],
    bottom: [0, true],
    bottomLeft: [-1, true],
    bottomRight: [1, true],
  };
  let timelineHeight = TIMELINE_HEIGHT,
    shift = { x: 0, y: 0 },
    resizing = null;
  const windowBox = () => windowElement.getBoundingClientRect();
  function setShift(x, y) {
    shift = { x, y };
    windowElement.style.left = x ? x + 'px' : '';
    windowElement.style.top = y ? y + 'px' : '';
  }
  // a width (null for the original) with one side edge kept where it is ('left' or 'right'), and the top
  function resizeTo(width, height, keptEdge) {
    const before = windowBox();
    if (width === null) windowElement.style.width = '';
    else windowElement.style.width = Math.max(MIN_WIDTH, Math.round(width)) + 'px';
    timelineHeight = Math.max(MIN_TIMELINE_HEIGHT, Math.round(height));
    editor.setHeight(timelineHeight);
    const after = windowBox();
    setShift(shift.x + before[keptEdge] - after[keptEdge], shift.y + before.top - after.top);
  }
  function originalSize() {
    resizeTo(null, TIMELINE_HEIGHT, 'left');
    setShift(0, 0);
  }
  for (const [name, [horizontal, bottom]] of Object.entries(HANDLES)) {
    const handle = windowElement.querySelector('[data-resize="' + name + '"]');
    const keptEdge = horizontal < 0 ? 'right' : 'left';
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      editor.closePopups();
      handle.setPointerCapture(event.pointerId);
      const box = windowBox();
      resizing = {
        handle,
        x: event.clientX,
        y: event.clientY,
        width: box.width,
        height: timelineHeight,
        // the dragged edge stays on the page
        minX: PAGE_GAP - (horizontal < 0 ? box.left : box.right),
        maxX: innerWidth - PAGE_GAP - (horizontal < 0 ? box.left : box.right),
      };
    });
    handle.addEventListener('pointermove', (event) => {
      if (!resizing || resizing.handle !== handle) return;
      const dx = Math.min(resizing.maxX, Math.max(resizing.minX, event.clientX - resizing.x));
      resizeTo(
        resizing.width + horizontal * dx,
        resizing.height + (bottom ? event.clientY - resizing.y : 0),
        keptEdge,
      );
    });
    for (const type of ['pointerup', 'pointercancel'])
      handle.addEventListener(type, () => (resizing = null));
    // double-click: the original size and place
    handle.addEventListener('dblclick', originalSize);
    // arrow keys on a corner: left and right move its side edge, up and down the bottom
    handle.addEventListener('keydown', (event) => {
      const change = {
        ArrowLeft: [-KEY_STEP, 0],
        ArrowRight: [KEY_STEP, 0],
        ArrowUp: [0, -KEY_STEP],
        ArrowDown: [0, KEY_STEP],
      }[event.key];
      if (!change) return;
      event.preventDefault();
      resizeTo(windowBox().width + horizontal * change[0], timelineHeight + change[1], keptEdge);
    });
  }

  return { editor, render, setComponentType, isOpen };
})();
