/* Schedule editor's menus: the right-click menu's entries, which depend on what is under the
   pointer (a step, the delay or empty space), shown in the host's menu (options.menu), and the
   Repeat dropdown (×10, ×20, a typed count, or ∞ Forever). */
// @ts-check
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorView } from './scheduleEditorView.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorLengthTyping } from './scheduleEditorLengthTyping.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';
/** @import { ScheduleEditorOptions, ScheduleEditorMenuEntry } from './scheduleEditor.js' */
/** @import { ScheduleEditorPress } from './scheduleEditorView.js' */
/** @import { ScheduleEditorDrag } from './scheduleEditorPointer.js' */

export const scheduleEditorMenus = (() => {
  // the Repeat dropdown's elements and the host's right-click menu (options.menu), set by attach
  /** @type {HTMLElement} */
  let repeatMenu;
  /** @type {HTMLButtonElement} */
  let repeatCustom;
  /** @type {HTMLInputElement} */
  let repeatInput;
  /** @type {ScheduleEditorOptions['menu']} */
  let menu;

  // ---- the right-click menu ----
  // the host's right-click menu, opened with entries as it takes them
  const openContextMenu = (
    /** @type {ScheduleEditorPress} */ event,
    /** @type {ScheduleEditorMenuEntry[]} */ entries
  ) => menu.open(event.clientX, event.clientY, entries);
  const closeContextMenu = () => menu.close();
  const edit = (/** @type {() => void} */ change) => scheduleEditorActions.editKeepingScale(change);
  /** @param {number} i @returns {ScheduleEditorMenuEntry[]} */
  function stepMenu(i) {
    const steps = scheduleEditorModel.steps(),
      here = steps[i].state;
    return [
      { label: 'Set length…', onChoose: () => scheduleEditorLengthTyping.open(i) },
      '-',
      ...scheduleEditorModel.stateNames().map(l => ({
        label: scheduleEditorModel.stateTitle(l),
        checked: l === here,
        onChoose: () => {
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
        onChoose: () => edit(() => scheduleEditorModel.insertStep(i, false))
      },
      {
        label: 'Insert step after',
        onChoose: () => edit(() => scheduleEditorModel.insertStep(i, true))
      },
      '-',
      {
        label: 'Remove',
        disabled: steps.length < 2,
        onChoose: () => edit(() => scheduleEditorModel.removeStep(i))
      }
    ];
  }
  /** @returns {ScheduleEditorMenuEntry[]} */
  const delayMenu = () => [
    { label: 'Set delay…', onChoose: () => scheduleEditorLengthTyping.open('delay') },
    {
      label: 'Remove delay',
      disabled: scheduleEditorModel.delay() === 0,
      onChoose: () => edit(() => scheduleEditorModel.setDelay(0))
    }
  ];
  /** @returns {ScheduleEditorMenuEntry[]} */
  const emptyMenu = () => [
    {
      label: 'Fit within view',
      disabled: !scheduleEditorView.canFit(),
      onChoose: () => {
        scheduleEditorView.setView(null);
        scheduleEditorDrawing.draw();
      }
    },
    {
      label: 'Add a step',
      onChoose: () =>
        edit(() => {
          const steps = scheduleEditorModel.steps(),
            last = steps[steps.length - 1];
          scheduleEditorModel.addStep(scheduleEditorModel.otherState(last.state), last.seconds);
        })
    }
  ];
  /** @param {ScheduleEditorPress & { preventDefault: () => void }} event */
  function openMenuAt(event) {
    event.preventDefault();
    if (drag()) return;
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
    for (const b of repeatChoices())
      b.classList.toggle('on', scheduleEditorModel.isRepeat(Number(b.dataset.repeatCount)));
    const count = scheduleEditorModel.cycles();
    repeatCustom.classList.toggle(
      'on',
      !scheduleEditorModel.repeatForever() && count !== 10 && count !== 20
    );
    repeatCustom.hidden = false;
    repeatInput.hidden = true;
    repeatMenu.hidden = false;
    // its ticked choice takes the focus (its first when none is), so its keys are its own: on the
    // next frame, as it opens on a press, which moves the focus itself once it is done
    requestAnimationFrame(() => {
      if (repeatMenu.hidden) return;
      const ticked = /** @type {HTMLButtonElement | null} */ (
        repeatMenu.querySelector('button.on')
      );
      (ticked || repeatEntries()[0])?.focus({ preventScroll: true });
    });
    scheduleEditorDrawing.draw();
  }
  function closeRepeatMenu() {
    if (repeatMenu.hidden) return;
    const focused = document.activeElement;
    repeatMenu.hidden = true;
    if (focused instanceof HTMLElement && repeatMenu.contains(focused)) focused.blur();
    scheduleEditorDrawing.draw();
  }
  // the dropdown's buttons shown, in order
  const repeatEntries = () =>
    /** @type {HTMLButtonElement[]} */ ([...repeatMenu.querySelectorAll('button')]).filter(
      b => !b.hidden
    );
  function toggleRepeatMenu() {
    if (repeatMenu.hidden) openRepeatMenu();
    else closeRepeatMenu();
  }
  // n times, or forever when n is 0
  // the Repeat dropdown's choices of a count
  const repeatChoices = () =>
    /** @type {NodeListOf<HTMLButtonElement>} */ (
      repeatMenu.querySelectorAll('[data-repeat-count]')
    );
  /** @param {number} n */
  function setRepeat(n) {
    closeRepeatMenu();
    if (scheduleEditorModel.isRepeat(n)) return;
    scheduleEditorActions.edit(() => scheduleEditorModel.setRepeat(n));
  }

  // the drag under way (scheduleEditorPointer.js's, which uses this file): no menu opens during
  // one. Given by attach (scheduleEditor.js)
  /** @type {() => ScheduleEditorDrag | null} */
  let drag;
  // listens to the Repeat dropdown and the drawing that scheduleEditorView.build() made
  /**
   * @param {ScheduleEditorOptions} options
   * @param {{ drag: () => ScheduleEditorDrag | null }} parts */
  function attach(options, parts) {
    menu = options.menu;
    drag = parts.drag;
    ({ repeatMenu, repeatCustom, repeatInput } = scheduleEditorView.elements());
    // (a finger's hold is the host's to tell, the pointer's fingerHeld; its touchGestures
    // keeps the browser's own long press from coming here)
    scheduleEditorView.elements().wave.addEventListener('contextmenu', event => openMenuAt(event));
    for (const b of repeatChoices())
      b.addEventListener('click', () => setRepeat(Number(b.dataset.repeatCount)));
    // Custom…: a box in its place to type any count
    repeatCustom.addEventListener('click', () => {
      repeatCustom.hidden = true;
      repeatInput.hidden = false;
      repeatInput.value = scheduleEditorModel.repeatForever()
        ? ''
        : String(scheduleEditorModel.cycles());
      repeatInput.focus();
      repeatInput.select();
    });
    repeatInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        const n = Math.round(+repeatInput.value);
        if (n > 0) setRepeat(n);
        else closeRepeatMenu();
      }
    });
    // a press anywhere outside the open Repeat dropdown closes it (the host's menu closes itself)
    document.addEventListener(
      'pointerdown',
      event => {
        // what was pressed: anything on the page
        const target = /** @type {HTMLElement} */ (event.target);
        if (
          !repeatMenu.hidden &&
          !repeatMenu.contains(target) &&
          !(target.dataset && target.dataset.repeat !== undefined)
        )
          closeRepeatMenu();
      },
      true
    );
    /* The open dropdown's own keys, while the focus is in it: Escape closes it, used
       (preventDefault) so its window stays open; Up and Down go between its choices. */
    repeatMenu.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRepeatMenu();
      } else if (
        (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
        event.target !== repeatInput
      ) {
        event.preventDefault();
        event.stopPropagation();
        const entries = repeatEntries(),
          at = entries.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement)),
          step = event.key === 'ArrowDown' ? 1 : -1;
        entries[(at + step + entries.length) % entries.length]?.focus();
      }
    });
  }

  return {
    attach,
    // the right-click menu for what is under a press:
    // { clientX, clientY, target, pointerType, preventDefault }
    openMenuAt,
    closeContextMenu,
    closeRepeatMenu,
    toggleRepeatMenu,
    isRepeatMenuOpen: () => !repeatMenu.hidden
  };
})();
