/* The window's menus: the right-click menu, whose items depend on what is under the pointer (a step,
   the delay or empty space), and the Repeat dropdown (×10, ×20, a typed count, or ∞ Forever). */
const scheduleMenus = (() => {
  const contextMenu = $('contextMenu'),
    repeatMenu = $('repeatMenu'),
    repeatCustom = $('repeatCustom'),
    repeatInput = $('repeatInput');

  // ---- the right-click menu ----
  // items: { label, run, on, disabled }, or '-' for a separator
  function openContextMenu(event, items) {
    contextMenu.replaceChildren();
    for (const item of items) {
      if (item === '-') {
        contextMenu.append(document.createElement('hr'));
        continue;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = item.label;
      if (item.on) b.className = 'on';
      b.disabled = !!item.disabled;
      b.addEventListener('click', () => {
        closeContextMenu();
        item.run();
      });
      contextMenu.append(b);
    }
    contextMenu.hidden = false;
    contextMenu.style.left =
      Math.min(event.clientX, innerWidth - contextMenu.offsetWidth - 4) + 'px';
    contextMenu.style.top =
      Math.min(event.clientY, innerHeight - contextMenu.offsetHeight - 4) + 'px';
  }
  function closeContextMenu() {
    contextMenu.hidden = true;
  }
  const edit = (change) => scheduleWindow.editKeepingScale(change);
  function stepMenu(i) {
    const steps = schedule.steps(),
      here = steps[i].state;
    return [
      { label: 'Set length…', run: () => lengthEditor.open(i) },
      '-',
      ...schedule.componentType().states.map((l) => ({
        label: l,
        on: l === here,
        run: () => {
          if (l !== here)
            edit(() => {
              schedule.setStepState(i, l);
              schedule.mergeSameStates();
            });
        },
      })),
      '-',
      { label: 'Insert step before', run: () => edit(() => schedule.insertStep(i, false)) },
      { label: 'Insert step after', run: () => edit(() => schedule.insertStep(i, true)) },
      '-',
      {
        label: 'Remove',
        disabled: steps.length < 2,
        run: () => edit(() => schedule.removeStep(i)),
      },
    ];
  }
  const delayMenu = () => [
    { label: 'Set delay…', run: () => lengthEditor.open('delay') },
    {
      label: 'Remove delay',
      disabled: schedule.delay() === 0,
      run: () => edit(() => schedule.setDelay(0)),
    },
  ];
  const emptyMenu = () => [
    {
      label: 'Fit within view',
      disabled: !timelineView.canFit(),
      run: () => {
        timelineView.setView(null);
        timelineDrawing.draw();
      },
    },
    {
      label: 'Add a step',
      run: () =>
        edit(() => {
          const steps = schedule.steps(),
            last = steps[steps.length - 1];
          schedule.addStep(schedule.otherState(last.state), last.seconds);
        }),
    },
  ];
  wave.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (timelinePointer.drag()) return;
    closeRepeatMenu();
    const hit = timelineView.hitOf(event);
    if (
      hit.delayArea !== undefined ||
      hit.delayLabel !== undefined ||
      hit.delayHandle !== undefined
    )
      return openContextMenu(event, delayMenu());
    let i = -1;
    if (hit.stepTop !== undefined) i = +hit.stepTop;
    else if (hit.edge !== undefined) i = +hit.edge;
    else if (hit.ruler === undefined) i = timelineView.stepAt(timelineView.pointerPosition(event));
    if (i < 0) return openContextMenu(event, emptyMenu());
    schedule.select(i);
    timelineDrawing.draw();
    openContextMenu(event, stepMenu(i));
  });

  // ---- the Repeat dropdown ----
  function openRepeatMenu() {
    const { W, H } = timelineView.geometry(),
      rulerY = H - timelineView.margin.bottom + 6;
    repeatMenu.style.left = W - 96 + 'px';
    repeatMenu.style.top = rulerY - 39 + 'px';
    for (const b of repeatMenu.querySelectorAll('[data-repeat-count]'))
      b.classList.toggle('on', schedule.isRepeat(+b.dataset.repeatCount));
    const count = schedule.repeatCount();
    repeatCustom.classList.toggle('on', !schedule.forever() && count !== 10 && count !== 20);
    repeatCustom.hidden = false;
    repeatInput.hidden = true;
    repeatMenu.hidden = false;
    timelineDrawing.draw();
  }
  function closeRepeatMenu() {
    if (repeatMenu.hidden) return;
    repeatMenu.hidden = true;
    repeatInput.blur();
    timelineDrawing.draw();
  }
  function toggleRepeatMenu() {
    if (repeatMenu.hidden) openRepeatMenu();
    else closeRepeatMenu();
  }
  // n times, or forever when n is 0
  function setRepeat(n) {
    closeRepeatMenu();
    if (schedule.isRepeat(n)) return;
    schedule.rememberForUndo();
    schedule.setRepeat(n);
    scheduleWindow.render();
  }
  for (const b of repeatMenu.querySelectorAll('[data-repeat-count]'))
    b.addEventListener('click', () => setRepeat(+b.dataset.repeatCount));
  // Custom…: a box in its place to type any count
  repeatCustom.addEventListener('click', () => {
    repeatCustom.hidden = true;
    repeatInput.hidden = false;
    repeatInput.value = schedule.forever() ? '' : schedule.repeatCount();
    repeatInput.focus();
    repeatInput.select();
  });
  repeatInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      const n = Math.round(+event.target.value);
      if (n > 0) setRepeat(Math.min(999, n));
      else closeRepeatMenu();
    }
  });

  // a press anywhere outside an open menu closes it
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.target.closest('#contextMenu')) closeContextMenu();
      if (
        !repeatMenu.hidden &&
        !event.target.closest('#repeatMenu') &&
        !(event.target.dataset && event.target.dataset.repeat !== undefined)
      )
        closeRepeatMenu();
    },
    true,
  );
  timeline.addEventListener('wheel', closeContextMenu);

  return {
    closeContextMenu,
    closeRepeatMenu,
    toggleRepeatMenu,
    isRepeatMenuOpen: () => !repeatMenu.hidden,
  };
})();
