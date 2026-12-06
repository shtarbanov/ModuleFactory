/* Module switches: the checklist in the debugging panel (debugPanel.js). A box turns a module on
   or off, and a press on a module's name picks it for the inputs and outputs below
   (moduleInspector.js); so does engaging with a module on the page (pressing it, a key, the
   wheel). A change reloads the page, which then runs only the samples whose modules are all on, in
   the order below, and hides the buttons and areas of the others. What is off, and the module
   picked, are carried through that one reload only (sessionStorage, read and then forgotten), so
   refreshing the page shows every module again. The page stays hidden until the samples have run
   (class loading), so the reload shows no half-built page. A help demo page (?demo=) runs
   everything. The demo player is listed without a box: only the help demos use it. Loaded after
   the modules and the helpers, it loads the samples itself: the files starting with _sample, each
   filling one module (or a few) with sample data. */
const moduleSwitches = (() => {
  /* The checklist, top to bottom: a module whose sample needs others is under each of them,
     indented, with the rest it needs named beside it; it cannot be on while they are off, and its
     rows are one switch. The demo player has no box: it is listed only to be picked. */
  const SWITCHED = [
    { name: 'windowBeside' },
    { name: 'scheduleEditor', parent: 'windowBeside', alsoNeeds: ['rightClickMenu'] },
    { name: 'rightClickMenu' },
    { name: 'scheduleEditor', parent: 'rightClickMenu', alsoNeeds: ['windowBeside'] },
    { name: 'windowModal' },
    { name: 'contextualToolbar' },
    { name: 'tilePanel' },
    { name: 'tooltips' },
    { name: 'toastMessage' },
    { name: 'panZoomView' },
    { name: 'demoPlayer', withoutSwitch: true, note: 'only the help demos use it' }
  ];
  /* Each sample: its script, the modules it needs, and the page elements it uses (its section
     under a subheading, hidden with it). */
  const SAMPLES = [
    {
      script: 'host/helpDemo.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu', 'demoPlayer'],
      elements: []
    },
    {
      script: 'host/_sampleContentForScheduleWindowBeside.js',
      modules: ['scheduleEditor', 'windowBeside', 'rightClickMenu'],
      elements: ['scheduleSection']
    },
    {
      script: 'host/_sampleEntriesForRightClickMenu.js',
      modules: ['rightClickMenu'],
      elements: []
    },
    {
      script: 'host/_sampleToolbarForComponent.js',
      modules: ['contextualToolbar'],
      elements: ['componentSection']
    },
    {
      script: 'host/_sampleTilesForShapesPanel.js',
      modules: ['tilePanel'],
      elements: ['sampleTilePanel']
    },
    {
      script: 'host/_sampleContentForOptionsWindowBeside.js',
      modules: ['windowBeside'],
      elements: ['optionsSection']
    },
    {
      script: 'host/_sampleContentForMessageWindowModal.js',
      modules: ['windowModal'],
      elements: ['messageSection']
    },
    {
      script: 'host/_sampleOptionsForToastMessage.js',
      modules: ['toastMessage'],
      elements: ['toastSection']
    },
    {
      script: 'host/_sampleOptionsForPanZoomView.js',
      modules: ['panZoomView'],
      elements: ['panZoomSection']
    },
    { script: 'host/_sampleOptionsForTooltips.js', modules: ['tooltips'], elements: [] }
  ];
  // what is off and the module picked, kept only until the reload the checklist makes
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
     and outputs below (moduleInspector.js) */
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
  let picked = null;
  function pick(name) {
    picked = name;
    for (const row of list.querySelectorAll('.moduleSwitch')) {
      const isPicked = row.dataset.module === name;
      row.classList.toggle('picked', isPicked);
      row.querySelector('button').setAttribute('aria-pressed', String(isPicked));
    }
    moduleInspector.pick(name);
  }
  list.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) pick(button.closest('.moduleSwitch').dataset.module);
  });
  pick(
    SWITCHED.some(item => item.name === beforeReload.picked)
      ? beforeReload.picked
      : SWITCHED[0].name
  );
  // the module engaged with on the page is picked (moduleInspector.js tells which)
  moduleInspector.whenEngaged(name => {
    if (name !== picked && SWITCHED.some(item => item.name === name)) pick(name);
  });
  list.addEventListener('change', event => {
    // a module listed twice: its other box follows
    for (const other of list.querySelectorAll('input[value="' + event.target.value + '"]'))
      other.checked = event.target.checked;
    const nowOff = [
      ...new Set([...list.querySelectorAll('input:not(:checked)')].map(box => box.value))
    ];
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ off: nowOff, picked }));
    location.reload();
  });

  /* The samples: loaded one after another, in order (async false keeps the order); the page is
     shown once the last has run, or failed */
  let lastScript = null;
  for (const sample of SAMPLES) {
    if (sample.modules.every(isOn)) {
      lastScript = document.createElement('script');
      lastScript.src = sample.script;
      lastScript.async = false;
      document.body.append(lastScript);
    } else for (const id of sample.elements) $(id).hidden = true;
  }
  document.body.classList.toggle('withoutTilePanel', !isOn('tilePanel'));
  const showPage = () => document.body.classList.remove('loading');
  if (lastScript) lastScript.onload = lastScript.onerror = showPage;
  else showPage();

  return { isOn };
})();
