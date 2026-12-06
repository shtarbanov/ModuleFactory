/* Module inspector: the inputs and outputs part of the debugging panel (debugPanel.js), under the
   module checklist. For the module picked there (pick(name)) it shows its inputs and its outputs
   (what it returned) as small tiles; on a tile, a box shows what it is and its value, the value
   being the one the page's sample gave. They are read
   when the sample makes the module, by wrapping each module's entry function (the modules
   themselves are not changed), so it is loaded after the modules and before the samples. */
const moduleInspector = (() => {
  /* Each module: its global and the function a page calls. */
  const MODULES = [
    'scheduleEditor',
    'windowBeside',
    'windowModal',
    'rightClickMenu',
    'contextualToolbar',
    'tilePanel',
    'tooltips',
    'toastMessage',
    'panZoomView',
    'demoPlayer'
  ].map(name => ({ name, entry: name === 'demoPlayer' ? 'loop' : 'create' }));

  /* Each time a module was made: { inputs: [[name, value]], outputs: [[name, value]] } */
  const made = Object.fromEntries(MODULES.map(m => [m.name, []]));
  // called when a module is made; set below, once the panel is there
  let onMade = () => {};

  /* A value as a short text: functions, elements and long texts or lists shortened. */
  function shown(value, depth = 0) {
    if (typeof value === 'function') return 'function';
    if (typeof value === 'string')
      return JSON.stringify(value.length > 60 ? value.slice(0, 57) + '…' : value);
    if (value === null || typeof value !== 'object') return String(value);
    if (value instanceof Element)
      return '<' + value.tagName.toLowerCase() + (value.id ? '#' + value.id : '') + '>';
    if (typeof value.then === 'function') return 'a promise';
    if (depth >= 1) return Array.isArray(value) ? 'a list of ' + value.length : '{…}';
    if (Array.isArray(value))
      return (
        '[' +
        value
          .slice(0, 3)
          .map(item => shown(item, depth + 1))
          .join(', ') +
        (value.length > 3 ? ', …' : '') +
        ']'
      );
    const entries = Object.entries(value);
    return (
      '{ ' +
      entries
        .slice(0, 6)
        .map(([key, item]) => key + ': ' + shown(item, depth + 1))
        .join(', ') +
      (entries.length > 6 ? ', …' : '') +
      ' }'
    );
  }

  /* The names of a function's parameters, from its source: create(container, options), or the
     one name of an arrow without brackets (view => …) */
  function parameterNames(func) {
    const source = func.toString(),
      single = source.match(/^(?:async\s+)?([\w$]+)\s*=>/);
    if (single) return [single[1]];
    return (source.match(/\(([^)]*)\)/) || ['', ''])[1]
      .split(',')
      .map(part => part.split('=')[0].trim())
      .filter(Boolean);
  }
  const isOptions = value =>
    !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

  /* The inputs of one call: an options object key by key, any other argument by its name. */
  const inputsOf = (names, args) =>
    args.flatMap((arg, i) =>
      isOptions(arg) && i === args.length - 1
        ? Object.entries(arg)
        : [[names[i] || 'argument ' + (i + 1), arg]]
    );
  /* The outputs: what the returned object holds, or the value returned. */
  const outputsOf = result => (isOptions(result) ? Object.entries(result) : [['returns', result]]);

  for (const { name, entry } of MODULES) {
    // a module is a const of the page, not a property of window: found by its name
    const module = new Function('return typeof ' + name + " === 'undefined' ? null : " + name)();
    if (!module || typeof module[entry] !== 'function') continue;
    const original = module[entry],
      names = parameterNames(original);
    module[entry] = (...args) => {
      const result = original(...args);
      made[name].push({ inputs: inputsOf(names, args), outputs: outputsOf(result) });
      onMade(name);
      return result;
    };
  }

  /* Its part of the debugging panel: the inputs and the outputs as small tiles, the details of
     each shown in a box while the pointer is on it (or it has the keyboard's focus) */
  const part = document.createElement('section');
  part.className = 'moduleInspector';
  part.setAttribute('aria-label', 'Inputs and outputs of the modules');
  const panel = document.getElementById('debugPanel');
  panel.append(part);

  // the module shown, picked in the checklist above (moduleSwitches.js)
  let picked = MODULES[0].name;

  const escaped = text =>
    String(text).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
    );

  /* What a value is, in a word or two. */
  function kindOf(value) {
    if (typeof value === 'function') return 'function';
    if (typeof value === 'string') return 'text';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'true or false';
    if (value === null || value === undefined) return String(value);
    if (value instanceof Element) return 'element';
    if (typeof value.then === 'function') return 'promise';
    if (Array.isArray(value)) return 'list of ' + value.length;
    return 'object';
  }
  /* The details of a value, for its tile's hover: functions with their parameters, an object
     or a list one item per line. */
  function detailsOf(value) {
    if (typeof value === 'function')
      return (value.name || 'function') + '(' + parameterNames(value).join(', ') + ')';
    if (Array.isArray(value))
      return value.map((item, i) => i + ': ' + shown(item, 1)).join('\n') || '(empty)';
    if (isOptions(value))
      return (
        Object.entries(value)
          .map(([key, item]) => key + ': ' + shown(item, 1))
          .join('\n') || '{}'
      );
    return shown(value);
  }

  /* The tiles of one list; each keeps its details for the hover box. */
  let tileDetails = [];
  const tiles = entries =>
    entries.length
      ? '<div class="moduleInspectorTiles">' +
        entries
          .map(([key, value]) => {
            tileDetails.push({ name: key, kind: kindOf(value), details: detailsOf(value) });
            return (
              '<span class="moduleInspectorTile" tabindex="0" data-tile="' +
              (tileDetails.length - 1) +
              '">' +
              escaped(key) +
              '</span>'
            );
          })
          .join('') +
        '</div>'
      : '<p>None</p>';

  function show() {
    const records = made[picked],
      first = records[0];
    tileDetails = [];
    hideDetails();
    part.innerHTML = first
      ? '<h2>Inputs of ' +
        picked +
        '</h2>' +
        tiles(first.inputs) +
        '<h2>Outputs of ' +
        picked +
        '</h2>' +
        tiles(first.outputs) +
        (records.length > 1
          ? '<p>Made ' + records.length + ' times on this page; the values are from the first.</p>'
          : '')
      : '<h2>' +
        picked +
        '</h2><p>Not made on this page: its inputs and outputs show once its sample makes it.</p>';
  }

  /* The hover box: a tile's name, what it is and its value, beside the tile */
  const detailBox = document.createElement('div');
  detailBox.className = 'moduleInspectorDetails';
  detailBox.hidden = true;
  document.body.append(detailBox);
  function showDetails(tile) {
    const { name, kind, details } = tileDetails[tile.dataset.tile];
    detailBox.innerHTML =
      '<strong>' +
      escaped(name) +
      '</strong> <small>' +
      escaped(kind) +
      '</small><pre>' +
      escaped(details) +
      '</pre>';
    detailBox.hidden = false;
    const r = tile.getBoundingClientRect(),
      box = detailBox.getBoundingClientRect();
    detailBox.style.left = Math.max(8, Math.min(r.left, innerWidth - box.width - 8)) + 'px';
    detailBox.style.top =
      (r.bottom + 6 + box.height < innerHeight ? r.bottom + 6 : r.top - 6 - box.height) + 'px';
  }
  function hideDetails() {
    detailBox.hidden = true;
  }
  const tileAt = event => event.target.closest && event.target.closest('.moduleInspectorTile');
  part.addEventListener('pointerover', event => tileAt(event) && showDetails(tileAt(event)));
  part.addEventListener('pointerout', event => tileAt(event) && hideDetails());
  part.addEventListener('focusin', event => tileAt(event) && showDetails(tileAt(event)));
  part.addEventListener('focusout', hideDetails);

  // shown while the debugging panel is open; debugPanel.js calls show() when it opens
  onMade = name => {
    if (!panel.hidden && name === picked) show();
  };

  /* Shows module `name` (one of MODULES). */
  function pick(name) {
    picked = name;
    show();
  }

  return { show, pick };
})();
