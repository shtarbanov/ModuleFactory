/* Module switches: the checklist in the Module Inspector (moduleInspector.js). A box turns a module
   on or off (All and None, above them, turn every module on or off at once), and a press on a
   module's name, here or as its tile's title, picks it for the blocks below (moduleBlocks.js); the
   up and down arrow keys then pick the one above or below it in the list;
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
import { moduleHelp } from './moduleHelp.js';
import { moduleInspector } from './moduleInspector.js';
import { moduleRecorder } from './moduleRecorder.js';
import { $, icon, PAGE_VERSION } from '../pageHelpers.js';
export const moduleSwitches = (() => {
  /* The checklist, in the order of the tiles on the page (below), those without a tile last. What
     a module's sample needs is named beside it: turning it on turns those on too, and turning one
     of those off turns it off. The demo player has no box: it is listed only to be picked. */
  /** @type {{ name: string, needs?: string[], withoutSwitch?: boolean, note?: string }[]} */
  const LISTED = [
    { name: 'windowBeside' },
    { name: 'rightClickMenu' },
    { name: 'textBox' },
    {
      name: 'scheduleEditor',
      needs: ['windowBeside', 'rightClickMenu', 'textBox', 'touchGestures']
    },
    { name: 'windowModal' },
    { name: 'colorPicker' },
    { name: 'contextualToolbar', needs: ['colorPicker'] },
    { name: 'sidePanel' },
    { name: 'tilePanel', needs: ['sidePanel', 'touchGestures'] },
    { name: 'tooltips' },
    { name: 'toastMessage' },
    { name: 'idleTimeout' },
    { name: 'cardGallery' },
    { name: 'savedDataEditor' },
    { name: 'browserStorage' },
    { name: 'fileDrop' },
    { name: 'iconToolbar' },
    { name: 'panZoomView', needs: ['touchGestures'] },
    { name: 'gridSurface', needs: ['panZoomView'] },
    { name: 'lineRouter' },
    { name: 'diagramEditor', needs: ['lineRouter'] },
    { name: 'undoHistory' },
    { name: 'boxSelection' },
    { name: 'touchGestures' },
    { name: 'keyRouter' },
    { name: 'keyboardShortcuts' },
    { name: 'keyboardShortcutEditor', needs: ['keyboardShortcuts'] },
    { name: 'fieldForm' },
    { name: 'flowVisualization' },
    { name: 'symbolPreview' },
    { name: 'scheduleViewer' },
    { name: 'newVersionNotice' },
    { name: 'demoPlayer', withoutSwitch: true, note: 'only the help demos use it' }
  ];
  // the page's tiles, top to bottom (each one's id is its module's name and Sample)
  const TILES = [...document.querySelectorAll('.sample')].map(tile =>
    tile.id.replace(/Sample$/, '')
  );
  // a row's place: its tile's
  const placeOf = (/** @type {(typeof LISTED)[number]} */ item) => {
    const place = TILES.indexOf(item.name);
    return place < 0 ? TILES.length : place;
  };
  // (sorting keeps those without a tile in the order above)
  const SWITCHED = [...LISTED].sort((a, b) => placeOf(a) - placeOf(b));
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
      script: 'host/_sampleOptionsForColorPicker.js',
      modules: ['colorPicker'],
      elements: ['colorPickerSample']
    },
    {
      script: 'host/_sampleContextualToolbarForSelectedComponent.js',
      modules: ['contextualToolbar', 'colorPicker'],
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
      script: 'host/_sampleOptionsForDiagramEditor.js',
      modules: ['diagramEditor', 'lineRouter'],
      elements: ['diagramEditorSample']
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
      script: 'host/_sampleOptionsForSymbolPreview.js',
      modules: ['symbolPreview'],
      elements: ['symbolPreviewSample']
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
  // the modules with those they need, or (by which) with those needing them, all the way
  /** @param {string} name @param {(name: string) => string[]} by @param {Set<string>} found */
  function withAll(name, by, found = new Set()) {
    if (!found.has(name)) {
      found.add(name);
      for (const next of by(name)) withAll(next, by, found);
    }
    return found;
  }
  const neededBy = (/** @type {string} */ name) =>
    SWITCHED.find(item => item.name === name)?.needs || [];
  const needing = (/** @type {string} */ name) =>
    SWITCHED.filter(item => item.needs?.includes(name)).map(item => item.name);
  // every module that can be turned off
  const SWITCHABLE = SWITCHED.filter(item => !item.withoutSwitch).map(item => item.name);
  const box = (/** @type {Switched} */ item) =>
    item.withoutSwitch
      ? '<span class="moduleSwitchNoBox"></span>'
      : '<input type="checkbox" value="' +
        item.name +
        '" aria-label="' +
        item.name +
        ' on the page"' +
        (isOn(item.name) ? ' checked' : '') +
        '>';
  const note = (/** @type {Switched} */ item) =>
    item.needs
      ? '<small>needs ' + item.needs.join(', ') + '</small>'
      : item.note
        ? '<small>' + item.note + '</small>'
        : '';
  list.innerHTML =
    '<legend>Modules on the page</legend>' +
    '<div class="moduleSwitchesAll" role="group" aria-label="Every module">' +
    '<button type="button" data-switch-all="on"' +
    (SWITCHABLE.every(isOn) ? ' disabled' : '') +
    '>All</button><button type="button" data-switch-all="off"' +
    (SWITCHABLE.some(isOn) ? '' : ' disabled') +
    '>None</button></div>' +
    SWITCHED.map(
      item =>
        '<div class="moduleSwitch" data-module="' +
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
  // why a module picked has no values under the list
  const whyEmpty = (/** @type {string} */ name) =>
    SWITCHED.find(item => item.name === name)?.withoutSwitch
      ? 'Only the help demos use this module, so it has no values here.'
      : isOn(name)
        ? 'The page has not used this module yet, so it has no values here.'
        : 'This module is off, so it has no values here. Check its box in the list above to turn it on.';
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
    moduleBlocks.pick(names, whyEmpty);
  }
  // the focus on the picked module's row, scrolled into view in the list
  function focusPicked() {
    const row = list.querySelector('.moduleSwitch.picked');
    row?.querySelector('button')?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }
  /** The page again, with these modules off. @param {string[]} nowOff */
  function reloadWithOff(nowOff) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ off: nowOff, picked }));
    location.reload();
  }
  list.addEventListener('click', event => {
    const button = /** @type {Element} */ (event.target).closest('button');
    if (button?.dataset.switchAll)
      reloadWithOff(button.dataset.switchAll === 'on' ? [] : SWITCHABLE);
    else if (button) {
      pick([moduleOf(/** @type {HTMLElement} (its row) */ (button.closest('.moduleSwitch')))]);
      // (not every browser focuses a button pressed: the arrow keys below need it)
      button.focus();
    }
  });
  /* The up and down arrow keys pick the module above or below the one picked (of several, above
     the first or below the last), while the focus is in the Module Inspector or on a tile's
     title: elsewhere the keys are the page's. The focus goes to its row, scrolled into view. */
  document.addEventListener('keydown', event => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step || event.defaultPrevented || !picked.length) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!(/** @type {Element} */ (event.target).closest('#moduleInspector, .sampleTitle'))) return;
    event.preventDefault();
    const places = picked.map(name => SWITCHED.findIndex(item => item.name === name)),
      next = SWITCHED[(step < 0 ? Math.min(...places) : Math.max(...places)) + step];
    if (!next) return;
    pick([next.name]);
    focusPicked();
  });
  /* A tile's title picks its module, as its name in the list does: the whole strip around the title
     is a button. The panel opens if it is closed, and the list scrolls to the module's row. The ?
     at its right picks the module too, and opens its help page (moduleHelp.js). */
  for (const title of document.querySelectorAll('.sample > h2')) {
    const name = String(title.textContent),
      button = document.createElement('button');
    button.type = 'button';
    button.className = 'sampleTitle';
    button.textContent = name;
    title.replaceChildren(button);
    button.addEventListener('click', () => {
      moduleInspector.toggle(true);
      pick([name]);
      button.focus();
      list.querySelector('.moduleSwitch.picked')?.scrollIntoView({ block: 'nearest' });
    });
    if (!moduleHelp.has(name)) continue;
    const help = document.createElement('button');
    help.type = 'button';
    help.className = 'sampleHelp';
    help.title = name + ' help';
    help.setAttribute('aria-label', help.title);
    help.innerHTML = icon(
      '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17.3v.2"/>'
    );
    title.append(help);
    help.addEventListener('click', () => {
      pick([name]);
      list.querySelector('.moduleSwitch.picked')?.scrollIntoView({ block: 'nearest' });
      moduleHelp.open(name, help);
    });
  }
  // none picked when the page loads, but those picked before the checklist's reload
  pick((beforeReload.picked || []).filter(listed));
  // the modules engaged with on the page are picked (moduleRecorder.js tells which)
  moduleRecorder.whenEngaged(names => {
    const engaged = names.filter(listed);
    if (engaged.length && engaged.join() !== picked.join()) pick(engaged);
  });
  list.addEventListener('change', event => {
    // turned on, all it needs comes on with it; turned off, all that need it go off with it
    const changed = /** @type {HTMLInputElement} */ (event.target),
      nowOff = new Set(SWITCHABLE.filter(name => !isOn(name)));
    if (changed.checked) for (const name of withAll(changed.value, neededBy)) nowOff.delete(name);
    else for (const name of withAll(changed.value, needing)) nowOff.add(name);
    reloadWithOff([...nowOff]);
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
  function showPage() {
    document.body.classList.remove('loading');
    // after the checklist's reload, the arrow keys go on from the module picked (a page not shown
    // takes no focus)
    if (picked.length === 1 && document.activeElement === document.body) focusPicked();
  }
  if (lastScript) lastScript.onload = lastScript.onerror = showPage;
  else showPage();

  return { isOn };
})();
