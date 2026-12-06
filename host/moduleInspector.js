/* Module inspector: a panel down the right of the bare page (the "Inputs and outputs" button)
   showing, for the module picked, what its main script documents (the comment at its top: its
   inputs and what it returns), the inputs the page's samples gave it each time it was made, and a
   log of what passed between them while the page is used: calls the page made on what the
   module returned, and the module calling back the page's functions. It is loaded after the
   modules and before the samples, so it sees every module made. It watches by wrapping each
   module's entry function, the functions given to it and the functions it returns; the modules
   themselves are not changed. */
const moduleInspector = (() => {
  /* Each module: its global, the function a page calls, and its main script. */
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
  // log entries kept for each module, oldest dropped first
  const LOG_LENGTH = 300;

  /* What each module was given and what passed since: { made: [text], log: [{ time, kind, text, count }] } */
  const seen = Object.fromEntries(MODULES.map(m => [m.name, { made: [], log: [] }]));
  let onChange = () => {};

  /* A value as one short line of text: functions, elements and long texts or lists shortened. */
  function shown(value, depth = 0) {
    if (typeof value === 'function') return 'ƒ';
    if (typeof value === 'string')
      return JSON.stringify(value.length > 60 ? value.slice(0, 57) + '…' : value);
    if (value === null || typeof value !== 'object') return String(value);
    if (value instanceof Element)
      return (
        '<' +
        value.tagName.toLowerCase() +
        (value.id ? '#' + value.id : '') +
        (typeof value.className === 'string' && value.className
          ? '.' + value.className.trim().split(/\s+/)[0]
          : '') +
        '>'
      );
    if (value instanceof Event) return value.type + ' event';
    if (depth >= 2) return Array.isArray(value) ? '[…' + value.length + ']' : '{…}';
    if (Array.isArray(value)) {
      const items = value.slice(0, 4).map(item => shown(item, depth + 1));
      if (value.length > 4) items.push('… ' + value.length + ' in all');
      return '[' + items.join(', ') + ']';
    }
    const entries = Object.entries(value);
    const parts = entries.slice(0, 8).map(([key, item]) => key + ': ' + shown(item, depth + 1));
    if (entries.length > 8) parts.push('… ' + entries.length + ' in all');
    return '{ ' + parts.join(', ') + ' }';
  }
  const argumentsShown = args => [...args].map(arg => shown(arg)).join(', ');
  /* The inputs a module was made with, one per line: an options object key by key. */
  const inputsShown = args =>
    args
      .map(arg =>
        arg && Object.getPrototypeOf(arg) === Object.prototype
          ? '{\n' +
            Object.entries(arg)
              .map(([key, value]) => '    ' + key + ': ' + shown(value, 1))
              .join('\n') +
            '\n  }'
          : shown(arg)
      )
      .join(',\n  ');

  /* Notes one call in a module's log; the same call again at once only counts up. */
  function note(name, kind, text) {
    const log = seen[name].log,
      last = log[log.length - 1];
    if (last && last.kind === kind && last.text === text) last.count++;
    else {
      log.push({ time: new Date().toLocaleTimeString(), kind, text, count: 1 });
      if (log.length > LOG_LENGTH) log.shift();
    }
    onChange(name);
  }

  /* The inputs with the page's functions wrapped, so each call back from the module is noted
     (also inside objects and lists given, such as menu entries, one level down). */
  function watchedInputs(name, value, path, depth = 0) {
    if (typeof value === 'function') {
      const callback = value;
      return function (...args) {
        note(name, 'callback', path + '(' + argumentsShown(args) + ')');
        return callback.apply(this, args);
      };
    }
    if (depth >= 2 || value === null || typeof value !== 'object' || value instanceof Node)
      return value;
    if (Array.isArray(value))
      return value.map((item, i) => watchedInputs(name, item, path + '[' + i + ']', depth + 1));
    if (Object.getPrototypeOf(value) !== Object.prototype) return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        watchedInputs(name, item, path ? path + '.' + key : key, depth + 1)
      ])
    );
  }

  /* What the module returned, its functions wrapped so each call the page makes is noted. */
  function watchOutputs(name, label, result) {
    if (!result || typeof result !== 'object') return;
    for (const [key, value] of Object.entries(result))
      if (typeof value === 'function')
        try {
          result[key] = function (...args) {
            note(name, 'call', label + '.' + key + '(' + argumentsShown(args) + ')');
            return value.apply(this, args);
          };
        } catch {
          // a returned object that cannot be changed is shown, not watched
        }
  }

  for (const { name, entry } of MODULES) {
    // a module is a const of the page, not a property of window: found by its name
    const module = new Function('return typeof ' + name + " === 'undefined' ? null : " + name)();
    if (!module || typeof module[entry] !== 'function') continue;
    const original = module[entry];
    module[entry] = (...args) => {
      const made = seen[name].made,
        options = args.find(arg => arg && typeof arg === 'object' && !(arg instanceof Node)),
        label = name + (options && options.id ? '#' + options.id : made.length ? made.length : '');
      made.push(name + '.' + entry + '(\n  ' + inputsShown(args) + '\n)');
      note(name, 'made', label + ' made');
      const result = original(
        ...args.map(arg => (arg === options ? watchedInputs(name, arg, '') : arg))
      );
      if (result && typeof result.then === 'function') return result;
      watchOutputs(name, label, result);
      if (result && typeof result === 'object')
        made[made.length - 1] += '\n→ returns ' + shown(result, 1);
      return result;
    };
  }

  /* The panel */
  const panel = document.createElement('section');
  panel.className = 'moduleInspector';
  panel.setAttribute('aria-label', 'Inputs and outputs of the modules');
  panel.hidden = true;
  panel.innerHTML =
    '<div class="moduleInspectorBar"><label>Module <select></select></label>' +
    '<button type="button" data-clear>Clear log</button>' +
    '<button type="button" data-close aria-label="Close">×</button></div>' +
    '<div class="moduleInspectorParts">' +
    '<div><h2>Documented (inputs and outputs)</h2><pre data-documented></pre></div>' +
    '<div><h2>Inputs the sample gave</h2><pre data-made></pre></div>' +
    '<div><h2>Log: calls and callbacks</h2><ol data-log></ol></div></div>';
  document.body.append(panel);
  const picker = panel.querySelector('select'),
    documented = panel.querySelector('[data-documented]'),
    madeText = panel.querySelector('[data-made]'),
    logList = panel.querySelector('[data-log]');
  picker.innerHTML = MODULES.map(m => '<option>' + m.name + '</option>').join('');

  const documentation = {};
  /* The comment at the top of the module's main script (read once, from the served page). */
  async function showDocumentation(name) {
    if (!(name in documentation)) {
      documentation[name] = 'Reading ' + name + '/' + name + '.js…';
      try {
        const text = await (await fetch(name + '/' + name + '.js')).text();
        const comment = text.match(/^\/\*([\s\S]*?)\*\//);
        documentation[name] = comment ? comment[1].replace(/^ {3}/gm, '').trim() : 'No comment.';
      } catch {
        documentation[name] = 'Could not read ' + name + '/' + name + '.js: serve the folder.';
      }
    }
    if (picker.value === name) documented.textContent = documentation[name];
  }

  function show() {
    const name = picker.value,
      record = seen[name];
    madeText.textContent = record.made.length
      ? record.made.join('\n\n')
      : 'Not made yet: use its sample on the page.';
    logList.innerHTML = '';
    for (const entry of record.log) {
      const item = document.createElement('li');
      item.className = entry.kind;
      item.textContent =
        entry.time +
        '  ' +
        { made: 'made', call: 'page →', callback: '→ page' }[entry.kind] +
        '  ' +
        entry.text +
        (entry.count > 1 ? '  ×' + entry.count : '');
      logList.append(item);
    }
    logList.scrollTop = logList.scrollHeight;
    showDocumentation(name);
  }

  onChange = name => {
    if (!panel.hidden && name === picker.value) show();
  };
  picker.addEventListener('change', show);
  panel.querySelector('[data-clear]').addEventListener('click', () => {
    seen[picker.value].log = [];
    show();
  });
  panel.querySelector('[data-close]').addEventListener('click', () => toggle(false));

  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    document.body.classList.toggle('moduleInspectorOpen', open);
    if (open) show();
    return open;
  }

  // the page's button for the panel, above this script
  const button = document.getElementById('showModuleInspector');
  if (button)
    button.addEventListener('click', () => button.setAttribute('aria-pressed', String(toggle())));
  panel
    .querySelector('[data-close]')
    .addEventListener('click', () => button && button.setAttribute('aria-pressed', 'false'));

  return { toggle, pick: name => ((picker.value = name), show()) };
})();
