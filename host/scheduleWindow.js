/* The schedule window: the schedule editor in it, drawing it again after a change, the component
   it shows, opening and closing it, its buttons (fit, undo, redo, close, Start/Stop), its
   keyboard shortcuts, and resizing it with the grip in its bottom left corner. */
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
     The grip sets the window's width and the timeline's height. It sits in the bottom left corner
     because the window grows to the left (it is at the right of the page, or centered when narrow). */
  const MIN_WIDTH = 300,
    MIN_TIMELINE_HEIGHT = 150,
    KEY_STEP = 10;
  const grip = $('resizeGrip');
  let timelineHeight = TIMELINE_HEIGHT,
    resizing = null;
  const windowWidth = () => windowElement.getBoundingClientRect().width;
  function resizeTo(width, height) {
    if (width === null) windowElement.style.width = '';
    else windowElement.style.width = Math.max(MIN_WIDTH, Math.round(width)) + 'px';
    timelineHeight = Math.max(MIN_TIMELINE_HEIGHT, Math.round(height));
    editor.setHeight(timelineHeight);
  }
  // how far the left edge moves for each pixel of width: 1 at the page's right, 0.5 when centered
  function leftEdgeMovesPerPixel() {
    const width = windowWidth(),
      left = windowElement.getBoundingClientRect().left;
    windowElement.style.width = width + 40 + 'px';
    const moved = left - windowElement.getBoundingClientRect().left;
    windowElement.style.width = width + 'px';
    return moved > 0 ? moved / 40 : 1;
  }
  grip.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    editor.closePopups();
    grip.setPointerCapture(event.pointerId);
    resizing = {
      x: event.clientX,
      y: event.clientY,
      width: windowWidth(),
      height: timelineHeight,
      leftPerPixel: leftEdgeMovesPerPixel(),
    };
  });
  grip.addEventListener('pointermove', (event) => {
    if (!resizing) return;
    resizeTo(
      resizing.width + (resizing.x - event.clientX) / resizing.leftPerPixel,
      resizing.height + event.clientY - resizing.y,
    );
  });
  for (const type of ['pointerup', 'pointercancel'])
    grip.addEventListener(type, () => (resizing = null));
  // double-click: the original size
  grip.addEventListener('dblclick', () => resizeTo(null, TIMELINE_HEIGHT));
  // arrow keys: left and right change the width, up and down the height
  grip.addEventListener('keydown', (event) => {
    const change = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    }[event.key];
    if (!change) return;
    event.preventDefault();
    resizeTo(windowWidth() + change[0], timelineHeight + change[1]);
  });

  return { editor, render, setComponentType, isOpen };
})();
