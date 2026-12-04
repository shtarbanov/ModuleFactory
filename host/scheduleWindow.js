/* The schedule window: the schedule editor in it, drawing it again after a change, the component
   it shows, opening and closing it, its buttons (fit, undo, redo, close, Start/Stop) and its
   keyboard shortcuts. */
const scheduleWindow = (() => {
  const windowElement = document.querySelector('.scheduleWindow');
  const isOpen = () => !windowElement.hidden;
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
    height: 172,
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

  return { editor, render, setComponentType, isOpen };
})();
