/* Module switches: the checklist in the Module Inspector (moduleInspector.js). A box turns a module
   on or off, Select all and Deselect all beside the list's title every module, and a press on a
   module's name picks it for the blocks below (moduleBlocks.js);
   engaging with the page (pressing, double-clicking, a key, the wheel) picks every module the action involves
   (moduleRecorder.js tells which). None is picked when the page loads. A change reloads the page,
   which then runs only the samples whose modules are all on, in the order below, and hides the
   buttons and areas of the others. What is off, and the modules picked, are carried through that
   one reload only (sessionStorage, read and then forgotten), so refreshing the page shows every
   module again. The page stays hidden until the samples have run (class loading), so the reload
   shows no half-built page. A help demo page (?demo=) runs everything. The demo player is listed
   without a box: only the help demos use it. Loaded after the modules and the helpers, it loads the
   samples itself: the files starting with _sample, each filling one module (or a few) with sample
   data. */
// @ts-check
import { moduleBlocks } from './moduleBlocks.js';
import { moduleRecorder } from './moduleRecorder.js';
import { $, PAGE_VERSION } from '../pageHelpers.js';
export const moduleSwitches = (() => {
  /* The checklist, top to bottom: a module whose sample needs others is under each of them,
     indented, with the rest it needs named beside it; it cannot be on while they are off, and its
     rows are one switch. The demo player has no box: it is listed only to be picked. */
  /** @type {{ name: string, parent?: string, alsoNeeds?: string[], withoutSwitch?: boolean, note?: string }[]} */
  const SWITCHED = [
    { name: 'windowBeside' },
    {
      name: 'scheduleEditor',
      parent: 'windowBeside',
      alsoNeeds: ['rightClickMenu', 'textBox', 'touchGestures']
    },
    { name: 'rightClickMenu' },
    {
      name: 'scheduleEditor',
      parent: 'rightClickMenu',
      alsoNeeds: ['windowBeside', 'textBox', 'touchGestures']
    },
    { name: 'textBox' },
    {
      name: 'scheduleEditor',
      parent: 'textBox',
      alsoNeeds: ['windowBeside', 'rightClickMenu', 'touchGestures']
    },
    { name: 'windowModal' },
    { name: 'contextualToolbar' },
    { name: 'sidePanel' },
    { name: 'tilePanel', parent: 'sidePanel' },
    { name: 'tooltips' },
    { name: 'toastMessage' },
    { name: 'idleTimeout' },
    { name: 'cardGallery' },
    { name: 'savedDataEditor' },
    { name: 'browserStorage' },
    { name: 'fileDrop' },
    { name: 'iconToolbar' },
    { name: 'panZoomView' },
    { name: 'gridSurface', parent: 'panZoomView' },
    { name: 'lineRouter' },
    { name: 'undoHistory' },
    { name: 'boxSelection' },
    { name: 'touchGestures' },
    { name: 'keyRouter' },
    { name: 'keyboardShortcuts' },
    { name: 'keyboardShortcutEditor', parent: 'keyboardShortcuts' },
    { name: 'fieldForm' },
    { name: 'flowVisualization' },
    { name: 'scheduleViewer' },
    { name: 'newVersionNotice' },
    { name: 'demoPlayer', withoutSwitch: true, note: 'only the help demos use it' }
  ];
  /* Each sample: its script, the modules it needs, and the page elements it uses (its section
     under a subheading, hidden with it). */
  const SAMPLES = [
    {
      script: 'host/scheduleEditorHelpDemos.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu', 'textBox', 'demoPlayer'],
      elements: []
    },
    {
      script: 'host/_sampleContentForScheduleEditorWindowBeside.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu', 'textBox', 'touchGestures'],
      elements: ['scheduleEditorSample']
    },
    {
      script: 'host/_sampleEntriesForRightClickMenus.js',
      modules: ['rightClickMenu'],
      elements: ['rightClickMenuSample']
    },
    {
      script: 'host/_sampleContextualToolbarForSelectedComponent.js',
      modules: ['contextualToolbar'],
      elements: ['contextualToolbarSample']
    },
    {
      script: 'host/_sampleTilesForTilePanel.js',
      modules: ['tilePanel', 'sidePanel', 'touchGestures'],
      elements: []
    },
    {
      script: 'host/_sampleContentForSettingsWindowBeside.js',
      modules: ['windowBeside'],
      elements: ['windowBesideSample']
    },
    {
      script: 'host/_sampleContentForMessageWindowModal.js',
      modules: ['windowModal'],
      elements: ['windowModalSample']
    },
    {
      script: 'host/_sampleOptionsForToastMessage.js',
      modules: ['toastMessage'],
      elements: ['toastMessageSample']
    },
    {
      script: 'host/_sampleOptionsForIdleTimeout.js',
      modules: ['idleTimeout'],
      elements: ['idleTimeoutSample']
    },
    {
      script: 'host/_sampleCardsForCardGallery.js',
      modules: ['cardGallery'],
      elements: ['cardGallerySample']
    },
    {
      script: 'host/_sampleItemsForSavedDataEditor.js',
      modules: ['savedDataEditor'],
      elements: ['savedDataEditorSample']
    },
    {
      script: 'host/_sampleItemsForBrowserStorage.js',
      modules: ['browserStorage'],
      elements: ['browserStorageSample']
    },
    {
      script: 'host/_sampleOptionsForFileDrop.js',
      modules: ['fileDrop'],
      elements: ['fileDropSample']
    },
    {
      script: 'host/_sampleItemsForIconToolbar.js',
      modules: ['iconToolbar'],
      elements: ['iconToolbarSample']
    },
    {
      script: 'host/_sampleOptionsForPanZoomView.js',
      modules: ['panZoomView', 'touchGestures'],
      elements: ['panZoomViewSample']
    },
    {
      script: 'host/_sampleOptionsForGridSurface.js',
      modules: ['gridSurface', 'panZoomView'],
      elements: ['gridSurfaceSample']
    },
    {
      script: 'host/_sampleOptionsForLineRouter.js',
      modules: ['lineRouter'],
      elements: ['lineRouterSample']
    },
    {
      script: 'host/_sampleOptionsForUndoHistory.js',
      modules: ['undoHistory'],
      elements: ['undoHistorySample']
    },
    {
      script: 'host/_sampleOptionsForBoxSelection.js',
      modules: ['boxSelection'],
      elements: ['boxSelectionSample']
    },
    {
      script: 'host/_sampleOptionsForTouchGestures.js',
      modules: ['touchGestures'],
      elements: ['touchGesturesSample']
    },
    {
      script: 'host/_sampleAreasForKeyRouter.js',
      modules: ['keyRouter'],
      elements: ['keyRouterSample']
    },
    {
      script: 'host/_sampleTableForKeyboardShortcuts.js',
      modules: ['keyboardShortcuts'],
      elements: ['keyboardShortcutsSample']
    },
    {
      script: 'host/_sampleGroupsForKeyboardShortcutEditor.js',
      modules: ['keyboardShortcutEditor', 'keyboardShortcuts'],
      elements: ['keyboardShortcutEditorSample']
    },
    {
      script: 'host/_sampleFieldsForFieldForm.js',
      modules: ['fieldForm'],
      elements: ['fieldFormSample']
    },
    {
      script: 'host/_sampleOptionsForFlowVisualization.js',
      modules: ['flowVisualization'],
      elements: ['flowVisualizationSample']
    },
    {
      script: 'host/_sampleOptionsForScheduleViewer.js',
      modules: ['scheduleViewer'],
      elements: ['scheduleViewerSample']
    },
    {
      script: 'host/_sampleOptionsForNewVersionNotice.js',
      modules: ['newVersionNotice'],
      elements: ['newVersionNoticeSample']
    },
    {
      script: 'host/_sampleOptionsForTextBox.js',
      modules: ['textBox'],
      elements: ['textBoxSample']
    },
    {
      script: 'host/_sampleOptionsForSidePanel.js',
      modules: ['sidePanel'],
      elements: ['sidePanelSample', 'sampleTilePanel']
    },
    { script: 'host/_sampleOptionsForTooltips.js', modules: ['tooltips'], elements: [] }
  ];
  // what is off and the modules picked, kept only until the reload the checklist makes
  const STORAGE_KEY = 'pneumaticStudioModules.beforeReload';

  const demoPage = new URLSearchParams(location.search).has('demo');
  /** @type {{ off?: string[], picked?: string[] }} */
  let beforeReload = {};
  try {
    beforeReload = JSON.parse(String(sessionStorage.getItem(STORAGE_KEY))) || {};
  } catch {
    beforeReload = {};
  }
  sessionStorage.removeItem(STORAGE_KEY);
  const off = beforeReload.off || [];
  const isOn = (/** @type {string} */ name) => demoPage || !off.includes(name);

  /* The checklist: a box turns a module on or off, a press on its name picks it for the inputs
     and outputs below (moduleBlocks.js) */
  const list = $('moduleSwitches');
  /** @typedef {(typeof SWITCHED)[number]} Switched */
  const needs = (/** @type {Switched} */ item) =>
    (item.parent ? [item.parent] : []).concat(item.alsoNeeds || []);
  const box = (/** @type {Switched} */ item) =>
    item.withoutSwitch
      ? '<span class="moduleSwitchNoBox"></span>'
      : '<input type="checkbox" value="' +
        item.name +
        '" aria-label="' +
        item.name +
        ' on the page"' +
        (isOn(item.name) ? ' checked' : '') +
        (needs(item).every(isOn) ? '' : ' disabled') +
        '>';
  const note = (/** @type {Switched} */ item) =>
    item.alsoNeeds
      ? '<small>also needs ' + item.alsoNeeds.join(', ') + '</small>'
      : item.note
        ? '<small>' + item.note + '</small>'
        : '';
  list.innerHTML =
    '<legend>Modules on the page' +
    '<button type="button" data-all="on">Select all</button>' +
    '<button type="button" data-all="off">Deselect all</button></legend>' +
    SWITCHED.map(
      item =>
        '<div class="moduleSwitch' +
        (item.parent ? ' moduleSwitchChild' : '') +
        '" data-module="' +
        item.name +
        '">' +
        box(item) +
        '<button type="button" aria-pressed="false">' +
        item.name +
        '</button>' +
        note(item) +
        '</div>'
    ).join('');
  // the modules picked: one pressed in the list, or all those an action on the page involves
  /** @type {string[]} */
  let picked = [];
  const listed = (/** @type {string} */ name) => SWITCHED.some(item => item.name === name);
  // a module's row's name, which each row has
  const moduleOf = (/** @type {HTMLElement} */ row) => /** @type {string} */ (row.dataset.module);
  /** @param {string[]} names */
  function pick(names) {
    picked = names;
    for (const row of /** @type {NodeListOf<HTMLElement>} */ (
      list.querySelectorAll('.moduleSwitch')
    )) {
      const isPicked = names.includes(moduleOf(row));
      row.classList.toggle('picked', isPicked);
      /** @type {HTMLButtonElement} (each row has its name's button) */ (
        row.querySelector('button')
      ).setAttribute('aria-pressed', String(isPicked));
    }
    moduleBlocks.pick(names);
  }
  list.addEventListener('click', event => {
    const button = /** @type {Element} */ (event.target).closest('button');
    if (button?.dataset.all) switchAll(button.dataset.all === 'on');
    else if (button)
      pick([moduleOf(/** @type {HTMLElement} (its row) */ (button.closest('.moduleSwitch')))]);
  });
  // none picked when the page loads, but those picked before the checklist's reload
  pick((beforeReload.picked || []).filter(listed));
  // the modules engaged with on the page are picked (moduleRecorder.js tells which)
  moduleRecorder.whenEngaged(names => {
    const engaged = names.filter(listed);
    if (engaged.length && engaged.join() !== picked.join()) pick(engaged);
  });
  const boxes = (/** @type {string} */ selector) =>
    /** @type {NodeListOf<HTMLInputElement>} */ (list.querySelectorAll(selector));
  // reloads the page with the modules whose boxes are not checked off
  function reloadAsChecked() {
    const nowOff = [...new Set([...boxes('input:not(:checked)')].map(input => input.value))];
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ off: nowOff, picked }));
    location.reload();
  }
  // every box checked or not, those disabled too (all on, what each needs is on)
  /** @param {boolean} on */
  function switchAll(on) {
    for (const input of boxes('input')) input.checked = on;
    reloadAsChecked();
  }
  // nothing to select, or to deselect: its button is disabled
  for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (
    list.querySelectorAll('[data-all]')
  ))
    button.disabled = !boxes(
      button.dataset.all === 'on' ? 'input:not(:checked)' : 'input:checked'
    ).length;
  list.addEventListener('change', event => {
    // a module listed twice: its other box follows
    const changed = /** @type {HTMLInputElement} (the box changed) */ (event.target);
    for (const other of boxes('input[value="' + changed.value + '"]'))
      other.checked = changed.checked;
    reloadAsChecked();
  });

  /* The samples: ES modules loaded one after another, in order (async false keeps the order), each
     by a script tag so an error in one reaches the page (moduleRecorder.js keeps it); the page is
     shown once the last has run, or failed */
  let lastScript = null;
  for (const sample of SAMPLES) {
    if (sample.modules.every(isOn)) {
      lastScript = document.createElement('script');
      lastScript.type = 'module';
      lastScript.src = sample.script + PAGE_VERSION;
      lastScript.async = false;
      document.body.append(lastScript);
    } else for (const id of sample.elements) $(id).hidden = true;
  }
  const showPage = () => document.body.classList.remove('loading');
  if (lastScript) lastScript.onload = lastScript.onerror = showPage;
  else showPage();

  return { isOn };
})();
