/* Module switches: the checklist in the debugging panel (debugPanel.js) turns each module on or
   off, kept in this browser (localStorage). A change reloads the page, which then runs only the
   samples whose modules are all on, in the order below, and hides the buttons and areas of the
   others. A help demo page (?demo=) runs everything. The demo player is not in the list: only the
   help demos use it. Loaded after the modules and the helpers, it loads the samples itself: the
   files starting with _sample, each filling one module (or a few) with sample data. */
const moduleSwitches = (() => {
  /* The checklist, top to bottom: a module whose sample needs others is under the one it sits in,
     indented, with the rest it needs named beside it; it cannot be on while they are off. */
  const SWITCHED = [
    { name: 'windowBeside' },
    { name: 'scheduleEditor', parent: 'windowBeside', alsoNeeds: ['rightClickMenu'] },
    { name: 'windowModal' },
    { name: 'rightClickMenu' },
    { name: 'contextualToolbar' },
    { name: 'tilePanel' },
    { name: 'tooltips' },
    { name: 'toastMessage' },
    { name: 'panZoomView' }
  ];
  /* Each sample: its script, the modules it needs, and the page elements it uses. */
  const SAMPLES = [
    {
      script: 'host/helpDemo.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu', 'demoPlayer'],
      elements: []
    },
    {
      script: 'host/_sampleContentForScheduleWindowBeside.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu'],
      elements: ['typePicker', 'openWindow']
    },
    {
      script: 'host/_sampleEntriesForRightClickMenu.js',
      modules: ['rightClickMenu'],
      elements: []
    },
    {
      script: 'host/_sampleToolbarForComponent.js',
      modules: ['contextualToolbar'],
      elements: ['sampleComponent']
    },
    {
      script: 'host/_sampleTilesForShapesPanel.js',
      modules: ['tilePanel'],
      elements: ['sampleTilePanel']
    },
    {
      script: 'host/_sampleContentForOptionsWindowBeside.js',
      modules: ['windowBeside'],
      elements: ['openWindowBelow']
    },
    {
      script: 'host/_sampleContentForMessageWindowModal.js',
      modules: ['windowModal'],
      elements: ['openWindowModal']
    },
    {
      script: 'host/_sampleOptionsForToastMessage.js',
      modules: ['toastMessage'],
      elements: ['showToast']
    },
    {
      script: 'host/_sampleOptionsForPanZoomView.js',
      modules: ['panZoomView'],
      elements: ['samplePanZoom']
    },
    { script: 'host/_sampleOptionsForTooltips.js', modules: ['tooltips'], elements: [] }
  ];
  const STORAGE_KEY = 'pneumaticStudioModules.off';

  const demoPage = new URLSearchParams(location.search).has('demo');
  let off = [];
  try {
    off = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    off = [];
  }
  const isOn = name => demoPage || !off.includes(name);

  /* The checklist */
  const list = $('moduleSwitches');
  const needs = item => (item.parent ? [item.parent] : []).concat(item.alsoNeeds || []);
  list.innerHTML =
    '<legend>Modules on the page</legend>' +
    SWITCHED.map(
      item =>
        '<label' +
        (item.parent ? ' class="moduleSwitchChild"' : '') +
        '><input type="checkbox" value="' +
        item.name +
        '"' +
        (isOn(item.name) ? ' checked' : '') +
        (needs(item).every(isOn) ? '' : ' disabled') +
        '> ' +
        item.name +
        (item.alsoNeeds ? ' <small>also needs ' + item.alsoNeeds.join(', ') + '</small>' : '') +
        '</label>'
    ).join('');
  list.addEventListener('change', () => {
    const nowOff = [...list.querySelectorAll('input:not(:checked)')].map(box => box.value);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nowOff));
    location.reload();
  });

  /* The samples: loaded one after another, in order (async false keeps the order) */
  for (const sample of SAMPLES) {
    if (sample.modules.every(isOn)) {
      const script = document.createElement('script');
      script.src = sample.script;
      script.async = false;
      document.body.append(script);
    } else for (const id of sample.elements) $(id).hidden = true;
  }
  document.body.classList.toggle('withoutTilePanel', !isOn('tilePanel'));

  return { isOn };
})();
