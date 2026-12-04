/* The schedule window: drawing it again after a change, the component it shows, opening and closing
   it, its buttons (help, fit, undo, redo, close, Start/Stop), its keyboard shortcuts, and the help
   window. */
const scheduleWindow = (() => {
  const windowElement = document.querySelector('.scheduleWindow');
  const isOpen = () => !windowElement.hidden;

  function render() {
    timelineDrawing.draw();
    $('undo').disabled = !schedule.canUndo();
    $('redo').disabled = !schedule.canRedo();
    const running = scheduleRun.isRunning();
    $('startStop').className = 'startStop' + (running ? ' stopping' : '');
    $('startStop').textContent = running ? 'Stop' : 'Start';
    componentPreview.show();
  }
  // an edit that can be undone and keeps the axis scale
  function editKeepingScale(change) {
    schedule.rememberForUndo();
    timelineView.keepScaleWhile(change);
    schedule.forgetIfUnchanged();
    render();
  }
  // another component: its starting schedule, the whole timeline in view, no run
  function setComponentType(key) {
    schedule.setComponentType(key);
    timelineView.setView(null);
    scheduleRun.stop();
    for (const b of $('typePicker').children)
      b.setAttribute('aria-pressed', b.dataset.type === key);
    $('windowTitle').textContent = schedule.componentType().title;
    render();
  }

  $('startStop').addEventListener('click', () => {
    if (scheduleRun.isRunning()) scheduleRun.stop();
    else scheduleRun.start(render);
    render();
  });
  // × closes the window (a running schedule keeps running); the Schedule button above the component opens it again
  $('closeWindow').addEventListener('click', () => {
    lengthEditor.close(true);
    scheduleMenus.closeRepeatMenu();
    scheduleMenus.closeContextMenu();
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
  $('fit').addEventListener('click', () => {
    timelineView.setView(null);
    timelineDrawing.draw();
  });
  $('undo').addEventListener('click', () => {
    schedule.undo();
    render();
  });
  $('redo').addEventListener('click', () => {
    schedule.redo();
    render();
  });
  // Escape closes the menus; Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) undo and redo, except while typing
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      scheduleMenus.closeRepeatMenu();
      scheduleMenus.closeContextMenu();
      return;
    }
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

  // help window: shows help.html, loaded only while open, with its demos playing on this page
  // for the component on show; Escape, × or a click outside it closes it
  $('help').addEventListener('click', () => {
    const page = new URL(location.href);
    page.search = '';
    page.hash = '';
    $('helpPage').src =
      'help.html?type=' + schedule.typeKey() + '&page=' + encodeURIComponent(page.href);
    $('helpWindow').showModal();
  });
  $('helpWindow').addEventListener('close', () => $('helpPage').removeAttribute('src'));
  $('helpClose').addEventListener('click', () => $('helpWindow').close());
  $('helpWindow').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) $('helpWindow').close();
  });

  return { render, editKeepingScale, setComponentType, isOpen };
})();
