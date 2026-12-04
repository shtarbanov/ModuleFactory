/* Schedule editor's menus: the right-click menu, whose items depend on what is under the pointer (a step,
   the delay or empty space), and the Repeat dropdown (×10, ×20, a typed count, or ∞ Forever). */
const scheduleEditorMenus = (() => {
  let contextMenu, repeatMenu, repeatCustom, repeatInput;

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
  const edit = change => scheduleEditorActions.editKeepingScale(change);
  function stepMenu(i) {
    const steps = scheduleEditorModel.steps(),
      here = steps[i].state;
    return [
      { label: 'Set length…', run: () => scheduleEditorLengthBox.open(i) },
      '-',
      ...scheduleEditorModel.stateNames().map(l => ({
        label: scheduleEditorModel.stateTitle(l),
        on: l === here,
        run: () => {
          if (l !== here)
            edit(() => {
              scheduleEditorModel.setStepState(i, l);
              scheduleEditorModel.mergeSameStates();
            });
        }
      })),
      '-',
      {
        label: 'Insert step before',
        run: () => edit(() => scheduleEditorModel.insertStep(i, false))
      },
      {
        label: 'Insert step after',
        run: () => edit(() => scheduleEditorModel.insertStep(i, true))
      },
      '-',
      {
        label: 'Remove',
        disabled: steps.length < 2,
        run: () => edit(() => scheduleEditorModel.removeStep(i))
      }
    ];
  }
  const delayMenu = () => [
    { label: 'Set delay…', run: () => scheduleEditorLengthBox.open('delay') },
    {
      label: 'Remove delay',
      disabled: scheduleEditorModel.delay() === 0,
      run: () => edit(() => scheduleEditorModel.setDelay(0))
    }
  ];
  const emptyMenu = () => [
    {
      label: 'Fit within view',
      disabled: !scheduleEditorView.canFit(),
      run: () => {
        scheduleEditorView.setView(null);
        scheduleEditorDrawing.draw();
      }
    },
    {
      label: 'Add a step',
      run: () =>
        edit(() => {
          const steps = scheduleEditorModel.steps(),
            last = steps[steps.length - 1];
          scheduleEditorModel.addStep(scheduleEditorModel.otherState(last.state), last.seconds);
        })
    }
  ];
  function openMenuAt(event) {
    event.preventDefault();
    if (scheduleEditorPointer.drag()) return;
    closeRepeatMenu();
    const hit = scheduleEditorView.hitOf(event);
    if (
      hit.delayArea !== undefined ||
      hit.delayLabel !== undefined ||
      hit.delayHandle !== undefined
    )
      return openContextMenu(event, delayMenu());
    let i = -1;
    if (hit.stepTop !== undefined) i = +hit.stepTop;
    else if (hit.edge !== undefined) i = +hit.edge;
    else if (hit.ruler === undefined)
      i = scheduleEditorView.stepAt(scheduleEditorView.pointerPosition(event));
    if (i < 0) return openContextMenu(event, emptyMenu());
    scheduleEditorModel.select(i);
    scheduleEditorDrawing.draw();
    openContextMenu(event, stepMenu(i));
  }

  // ---- the Repeat dropdown ----
  function openRepeatMenu() {
    const { W, H } = scheduleEditorView.geometry(),
      rulerY = H - scheduleEditorView.margin.bottom + 6;
    repeatMenu.style.left = W - 96 + 'px';
    repeatMenu.style.top = rulerY - 39 + 'px';
    for (const b of repeatMenu.querySelectorAll('[data-repeat-count]'))
      b.classList.toggle('on', scheduleEditorModel.isRepeat(+b.dataset.repeatCount));
    const count = scheduleEditorModel.cycles();
    repeatCustom.classList.toggle(
      'on',
      !scheduleEditorModel.repeatForever() && count !== 10 && count !== 20
    );
    repeatCustom.hidden = false;
    repeatInput.hidden = true;
    repeatMenu.hidden = false;
    scheduleEditorDrawing.draw();
  }
  function closeRepeatMenu() {
    if (repeatMenu.hidden) return;
    repeatMenu.hidden = true;
    repeatInput.blur();
    scheduleEditorDrawing.draw();
  }
  function toggleRepeatMenu() {
    if (repeatMenu.hidden) openRepeatMenu();
    else closeRepeatMenu();
  }
  // n times, or forever when n is 0
  function setRepeat(n) {
    closeRepeatMenu();
    if (scheduleEditorModel.isRepeat(n)) return;
    scheduleEditorActions.edit(() => scheduleEditorModel.setRepeat(n));
  }

  // listens to the menus and the drawing that scheduleEditorView.build() made
  function attach() {
    ({ contextMenu, repeatMenu, repeatCustom, repeatInput } = scheduleEditorView.elements());
    // a finger's long press is handled by scheduleEditorPointer, not by the browser's menu event
    scheduleEditorView.elements().wave.addEventListener('contextmenu', event => {
      if (event.pointerType === 'touch') event.preventDefault();
      else openMenuAt(event);
    });
    for (const b of repeatMenu.querySelectorAll('[data-repeat-count]'))
      b.addEventListener('click', () => setRepeat(+b.dataset.repeatCount));
    // Custom…: a box in its place to type any count
    repeatCustom.addEventListener('click', () => {
      repeatCustom.hidden = true;
      repeatInput.hidden = false;
      repeatInput.value = scheduleEditorModel.repeatForever() ? '' : scheduleEditorModel.cycles();
      repeatInput.focus();
      repeatInput.select();
    });
    repeatInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        const n = Math.round(+event.target.value);
        if (n > 0) setRepeat(n);
        else closeRepeatMenu();
      }
    });
    // a press anywhere outside an open menu closes it
    document.addEventListener(
      'pointerdown',
      event => {
        if (!contextMenu.contains(event.target)) closeContextMenu();
        if (
          !repeatMenu.hidden &&
          !repeatMenu.contains(event.target) &&
          !(event.target.dataset && event.target.dataset.repeat !== undefined)
        )
          closeRepeatMenu();
      },
      true
    );
    /* Escape closes an open menu, first (capture) and marked with preventDefault, so the host can
       leave its own use of Escape (closing its window) for when no menu was open */
    document.addEventListener(
      'keydown',
      event => {
        if (event.key !== 'Escape' || (repeatMenu.hidden && contextMenu.hidden)) return;
        event.preventDefault();
        closeRepeatMenu();
        closeContextMenu();
      },
      true
    );
    scheduleEditorView.timeline().addEventListener('wheel', closeContextMenu);
  }

  return {
    attach,
    // the right-click menu for what is under a press: { clientX, clientY, target, pointerType, preventDefault }
    openMenuAt,
    closeContextMenu,
    closeRepeatMenu,
    toggleRepeatMenu,
    isRepeatMenuOpen: () => !repeatMenu.hidden
  };
})();
