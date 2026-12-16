/* Module switches: the checklist in the Module Inspector (moduleInspector.js). A box turns a module
   on or off, and a press on a module's name picks it for the blocks below (moduleBlocks.js);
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
import { moduleBlocks } from './moduleBlocks.js';
import { moduleRecorder } from './moduleRecorder.js';
import { $, PAGE_VERSION } from '../pageHelpers.js';
export const moduleSwitches = (() => {
  /* The checklist, top to bottom: a module whose sample needs others is under each of them,
     indented, with the rest it needs named beside it; it cannot be on while they are off, and its
     rows are one switch. The demo player has no box: it is listed only to be picked. */
  const SWITCHED = [
    { name: 'windowBeside' },
    {
      name: 'scheduleEditor',
      parent: 'windowBeside',
      alsoNeeds: ['rightClickMenu', 'inlineTextEdit', 'touchGestures']
    },
    { name: 'rightClickMenu' },
    {
      name: 'scheduleEditor',
      parent: 'rightClickMenu',
      alsoNeeds: ['windowBeside', 'inlineTextEdit', 'touchGestures']
    },
    { name: 'inlineTextEdit' },
    {
      name: 'scheduleEditor',
      parent: 'inlineTextEdit',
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
    { name: 'fileDrop' },
    { name: 'iconToolbar' },
    { name: 'panZoomView' },
    { name: 'boxSelection' },
    { name: 'touchGestures' },
    { name: 'keyboardShortcuts' },
    { name: 'fieldForm' },
    { name: 'flowRepresentation' },
    { name: 'scheduleViewer' },
    { name: 'newVersionNotice' },
    { name: 'demoPlayer', withoutSwitch: true, note: 'only the help demos use it' }
  ];
  /* Each sample: its script, the modules it needs, and the page elements it uses (its section
     under a subheading, hidden with it). */
  const SAMPLES = [
    {
      script: 'host/scheduleEditorHelpDemos.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu', 'inlineTextEdit', 'demoPlayer'],
      elements: []
    },
    {
      script: 'host/_sampleContentForScheduleEditorWindowBeside.js',
      modules: [
        'scheduleEditor',
        'windowBeside',
        'rightClickMenu',
        'inlineTextEdit',
        'touchGestures'
      ],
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
      script: 'host/_sampleTableForKeyboardShortcuts.js',
      modules: ['keyboardShortcuts'],
      elements: ['keyboardShortcutsSample']
    },
    {
      script: 'host/_sampleFieldsForFieldForm.js',
      modules: ['fieldForm'],
      elements: ['fieldFormSample']
    },
    {
      script: 'host/_sampleOptionsForFlowRepresentation.js',
      modules: ['flowRepresentation'],
      elements: ['flowRepresentationSample']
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
      script: 'host/_sampleOptionsForInlineTextEdit.js',
      modules: ['inlineTextEdit'],
      elements: ['inlineTextEditSample']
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
  let beforeReload = {};
  try {
    beforeReload = JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    beforeReload = {};
  }
  sessionStorage.removeItem(STORAGE_KEY);
  const off = beforeReload.off || [];
  const isOn = name => demoPage || !off.includes(name);

  /* The checklist: a box turns a module on or off, a press on its name picks it for the inputs
     and outputs below (moduleBlocks.js) */
  const list = $('moduleSwitches');
  const needs = item => (item.parent ? [item.parent] : []).concat(item.alsoNeeds || []);
  const box = item =>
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
  const note = item =>
    item.alsoNeeds
      ? '<small>also needs ' + item.alsoNeeds.join(', ') + '</small>'
      : item.note
        ? '<small>' + item.note + '</small>'
        : '';
  list.innerHTML =
    '<legend>Modules on the page</legend>' +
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
  let picked = [];
  const listed = name => SWITCHED.some(item => item.name === name);
  function pick(names) {
    picked = names;
    for (const row of list.querySelectorAll('.moduleSwitch')) {
      const isPicked = names.includes(row.dataset.module);
      row.classList.toggle('picked', isPicked);
      row.querySelector('button').setAttribute('aria-pressed', String(isPicked));
    }
    moduleBlocks.pick(names);
  }
  list.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) pick([button.closest('.moduleSwitch').dataset.module]);
  });
  // none picked when the page loads, but those picked before the checklist's reload
  pick((beforeReload.picked || []).filter(listed));
  // the modules engaged with on the page are picked (moduleRecorder.js tells which)
  moduleRecorder.whenEngaged(names => {
    const engaged = names.filter(listed);
    if (engaged.length && engaged.join() !== picked.join()) pick(engaged);
  });
  list.addEventListener('change', event => {
    // a module listed twice: its other box follows
    for (const other of list.querySelectorAll('input[value="' + event.target.value + '"]'))
      other.checked = event.target.checked;
    const nowOff = [
      ...new Set([...list.querySelectorAll('input:not(:checked)')].map(input => input.value))
    ];
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ off: nowOff, picked }));
    location.reload();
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
