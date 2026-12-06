/* Module inspector: the lower part of the debugging panel (debugPanel.js), under the module
   checklist. It shows the modules picked there (pick(names)), one under another, each as a block
   in a diagram under its name: its connections as small tiles in four groups: settings (what it
   is made with but functions), inputs (the functions it returns that change it), readings (the
   functions it returns that answer the page) and outputs (the functions it is made with, which it
   calls on the page, and the rest it returns, such as its element). On a tile, a box shows what
   it is, its description (from the module's comment) and its value, the one the page's sample
   gave; a press on it shows its code in place of the tiles, its line marked: where the sample
   gives it, or where the module makes it. They are read when the sample makes the module, by
   wrapping each module's entry function (the modules themselves are not changed), so it is
   loaded after the modules and before the samples. A module made with an error shows the error
   above its tiles; one not made shows the errors on the page (a sample that stopped). */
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

  /* The inputs of one call: an options object key by key, any other argument by its name (the
     third item says which). */
  const inputsOf = (names, args) =>
    args.flatMap((arg, i) =>
      isOptions(arg) && i === args.length - 1
        ? Object.entries(arg).map(([key, value]) => [key, value, true])
        : [[names[i] || 'argument ' + (i + 1), arg, false]]
    );

  /* Where the page made a module: the first script in the call's stack that is not this one,
     as { file, line }, the file relative to the page. */
  const pageFolder = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  function callSite(stack) {
    for (const text of String(stack).split('\n').slice(1)) {
      const found = text.match(/((?:https?|file):\/\/[^\s()]+):(\d+):\d+\)?\s*$/);
      if (!found || /moduleInspector\.js$/.test(found[1])) continue;
      const url = found[1];
      return {
        file: url.startsWith(pageFolder) ? url.slice(pageFolder.length) : url,
        line: Number(found[2])
      };
    }
    return null;
  }
  /* The outputs: what the returned object holds, or the value returned. */
  const outputsOf = result => (isOptions(result) ? Object.entries(result) : [['returns', result]]);

  /* The modules engaged with: on a press, click, key, wheel or right-click on the page (not on the
     debugging panel), every module the action involves: the one with the innermost element around
     the event's target, and those the page made, or changed with one of their inputs, while it
     answered the event (but closing or hiding one, which a press elsewhere does). The window's
     Undo button engages the window and the editor in it. A module's elements are those it
     was given (but its parent, the element it is put in, which is another's or the page's), those
     it returns, and those added to the page while its own functions ran; an element keeps the
     first module that had it. */
  const ENGAGING_EVENTS = ['pointerdown', 'click', 'keydown', 'wheel', 'contextmenu'];
  const NOT_ENGAGING = /^(close|hide)([A-Z]|$)/;
  const elementOwners = new Map(); // element → module name
  let changed = null; // the modules made or changed while the page answers an event, in order
  // true only while the event is being answered (not while a timer, an animation, runs meanwhile)
  let answering = false;
  let onEngaged = () => {};
  const addedNodes = new MutationObserver(() => {});
  addedNodes.observe(document.documentElement, { childList: true, subtree: true });
  const own = (name, element) => {
    if (
      element instanceof Element &&
      element !== document.body &&
      element !== document.documentElement &&
      !elementOwners.has(element)
    )
      elementOwners.set(element, name);
  };
  /* A module's function, wrapped: what it adds to the page is the module's, and when it changes
     the module (`changes`), the module is noted as changed. */
  function watched(name, func, changes) {
    return function (...args) {
      if (changes && answering && !changed.includes(name)) changed.push(name);
      addedNodes.takeRecords();
      try {
        return func.apply(this, args);
      } finally {
        for (const record of addedNodes.takeRecords())
          for (const node of record.addedNodes) own(name, node);
      }
    };
  }
  const ownerAround = target => {
    for (let element = target; element; element = element.parentElement)
      if (elementOwners.has(element)) return elementOwners.get(element);
    return null;
  };
  for (const type of ENGAGING_EVENTS) {
    window.addEventListener(
      type,
      event => {
        const target = event.target instanceof Element ? event.target : null;
        if (
          changed ||
          !target ||
          target.closest('#debugPanel, #showDebugPanel, .moduleInspectorDetails')
        )
          return;
        changed = [];
        answering = true;
        setTimeout(() => {
          answering = false;
          const engaged = [...new Set([ownerAround(target), ...changed].filter(Boolean))];
          changed = null;
          if (engaged.length) onEngaged(engaged);
        });
      },
      true
    );
    // the event has reached the window again: answered (the timeout above ends it otherwise)
    window.addEventListener(type, () => (answering = false));
  }

  /* The errors on the page (a sample that stopped, say), shown with a module that was not made */
  const pageErrors = [];
  window.addEventListener('error', event => {
    const where = callSite('\n(' + event.filename + ':' + event.lineno + ':' + event.colno + ')');
    pageErrors.push((where ? where.file + ':' + where.line + ' ' : '') + event.message);
    onMade(null);
  });

  for (const { name, entry } of MODULES) {
    // a module is a const of the page, not a property of window: found by its name
    const module = new Function('return typeof ' + name + " === 'undefined' ? null : " + name)();
    if (!module || typeof module[entry] !== 'function') continue;
    const original = module[entry],
      names = parameterNames(original);
    module[entry] = watched(
      name,
      (...args) => {
        const calledFrom = callSite(new Error().stack);
        for (const arg of args)
          for (const [key, value] of isOptions(arg) ? Object.entries(arg) : [['', arg]])
            if (key !== 'parent') own(name, value);
        let result;
        try {
          result = original(...args);
        } catch (error) {
          // made with an error: what it was given, and the error, still shown
          made[name].push({ inputs: inputsOf(names, args), outputs: [], calledFrom, error });
          onMade(name);
          throw error;
        }
        made[name].push({ inputs: inputsOf(names, args), outputs: outputsOf(result), calledFrom });
        if (isOptions(result))
          for (const [key, value] of Object.entries(result)) {
            own(name, value);
            if (typeof value === 'function')
              result[key] = watched(name, value, ACTION.test(key) && !NOT_ENGAGING.test(key));
          }
        else own(name, result);
        onMade(name);
        return result;
      },
      true
    );
  }

  /* Its part of the debugging panel: the inputs and the outputs as small tiles, the details of
     each shown in a box while the pointer is on it (or it has the keyboard's focus), its code
     on a press (or Enter) */
  const part = document.createElement('section');
  part.className = 'moduleInspector';
  part.setAttribute('aria-label', 'Settings, inputs, readings and outputs of the module');
  const panel = document.getElementById('debugPanel');
  panel.append(part);

  // the modules shown, picked in the checklist above (moduleSwitches.js); none when the page loads
  let picked = [];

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

  /* The code: each file read once from the served page */
  const fileTexts = {};
  /* Where the page cannot fetch its own files (the published artifact's frame): host/sources.js,
     made by host/makeSources.mjs, loaded once by a script tag; it holds pageSources. */
  let sourcesLoaded = null;
  const bundledText = file =>
    (sourcesLoaded ??= new Promise(resolve => {
      const script = document.createElement('script');
      script.src = 'host/sources.js';
      script.onload = script.onerror = resolve;
      document.head.append(script);
    })).then(() => (typeof pageSources === 'undefined' ? '' : pageSources[file] || ''));
  const fileText = file =>
    (fileTexts[file] ??= fetch(file)
      .then(response => (response.ok ? response.text() : ''))
      .catch(() => '')
      .then(text => text || bundledText(file)));
  /* The line (counted from 1) of the first of `lines` from `from` matching `pattern`, or 0. */
  function lineMatching(lines, pattern, from = 0, to = lines.length) {
    for (let i = from; i < Math.min(to, lines.length); i++)
      if (pattern.test(lines[i])) return i + 1;
    return 0;
  }
  // lines after the call where the options given are looked for
  const OPTIONS_LINES = 120;
  /* Where an input was given: its key in the options of the call, or the call itself. */
  async function inputCode(calledFrom, key, fromOptions) {
    const { file, line } = calledFrom;
    if (!fromOptions) return { file, line };
    const lines = (await fileText(file)).split('\n'),
      // key: value, a method key(…) {, or the shorthand { key }
      patterns = [
        '^\\s*' + key + '\\s*:',
        '^\\s*(async\\s+)?' + key + '\\s*\\(',
        '[{,\\s]' + key + '\\s*[,}]'
      ];
    for (const pattern of patterns) {
      const found = lineMatching(lines, new RegExp(pattern), line - 1, line + OPTIONS_LINES);
      if (found) return { file, line: found };
    }
    return { file, line };
  }
  // lines after the module's return where its outputs are looked for
  const RETURN_LINES = 80;
  /* Where an output is made. Its key is found in the object the module returns (the last
     `return {` of its main script but the one giving create); if that names a function or a
     variable (`open,` or `element: menu`), its definition in the module's scripts, else the key's
     line there. */
  async function outputCode(name, key) {
    const main = name + '/' + name + '.js',
      scripts = [
        ...new Set([
          main,
          ...[...document.scripts]
            .map(script => script.getAttribute('src'))
            .filter(src => src && src.startsWith(name + '/'))
        ])
      ],
      lines = (await fileText(main)).split('\n');
    /* create's own return, the least indented but the one giving create: `return {`, or
       `return controls;` and then where `controls = {` is */
    let returnLine = 0,
      returnedName = null,
      returnIndent = Infinity;
    lines.forEach((text, i) => {
      if (/return\s*\{\s*(create|loop)\s*\}/.test(text)) return;
      const object = /^\s*return\s*\{/.test(text),
        named = text.match(/^\s*return\s+([\w$]+)\s*;/),
        indent = text.search(/\S/);
      if ((object || named) && indent <= returnIndent)
        [returnLine, returnedName, returnIndent] = [i + 1, named ? named[1] : null, indent];
    });
    if (returnedName)
      returnLine = lineMatching(
        lines,
        new RegExp('\\b(const|let|var)\\s+' + returnedName + '\\s*=\\s*\\{')
      );
    const keyLine = returnLine
      ? lineMatching(
          lines,
          // not in a comment line
          new RegExp('^(?!\\s*(//|/\\*|\\*))(.*[{,\\s])?' + key + '\\s*(:|,|\\}|\\(|$)'),
          returnLine - 1,
          returnLine + RETURN_LINES
        )
      : 0;
    if (!keyLine) return { file: main, line: returnLine || 1 };
    const keyText = lines[keyLine - 1],
      named = keyText.match(
        new RegExp('(?:^|[{,\\s])' + key + '\\s*:\\s*([\\w$]+)\\s*(?:,|\\}|$)')
      ),
      shorthand = new RegExp('(?:^|[{,\\s])' + key + '\\s*(?:,|\\}|$)').test(keyText),
      target = named ? named[1] : shorthand ? key : null;
    if (target)
      for (const pattern of [
        new RegExp('function\\s+' + target + '\\b'),
        new RegExp('^\\s*(?:(?:const|let|var)\\s+)?' + target + '\\s*=(?!=)')
      ])
        for (const file of scripts) {
          const line = lineMatching((await fileText(file)).split('\n'), pattern);
          if (line) return { file, line };
        }
    return { file: main, line: keyLine };
  }

  /* The tiles of one group, each { key, value, code, where }; each keeps its details for the hover box
     and where its code is. */
  let tileDetails = [];
  const tiles = items =>
    items.length
      ? '<div class="moduleInspectorTiles">' +
        items
          .map(({ key, value, code, where }) => {
            tileDetails.push({
              name: key,
              kind: kindOf(value),
              details: detailsOf(value),
              code,
              where
            });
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

  /* A returned function named by an action (open, setView, showDetails) changes the module: an
     input. Any other (isOpen, view, pointerToContent, button) is a question it answers: a
     reading. */
  const ACTION =
    /^(open|close|show|hide|set|fit|start|stop|zoom|load|redraw|draw|place|scroll|move|add|remove|clear|reset|play|pause|toggle|update|run|select|focus)([A-Z]|$)/;

  /* A module seen as a block in a diagram: its settings (what it is made with but functions),
     its inputs (the returned functions that change it, which the page calls), its readings (the
     returned functions that answer the page) and its outputs (the functions it is made with,
     which it calls on the page, and the rest it returns, such as its element). */
  function groupsOf(name, record) {
    const given = ([key, value, fromOptions]) => ({
        key,
        value,
        where: fromOptions ? 'option' : 'argument',
        code: () =>
          record.calledFrom ? inputCode(record.calledFrom, key, fromOptions) : outputCode(name, key)
      }),
      returned = ([key, value]) => ({
        key,
        value,
        where: 'returned',
        code: () => outputCode(name, key)
      }),
      isFunction = ([, value]) => typeof value === 'function',
      isAction = ([key]) => ACTION.test(key),
      returnedFunctions = record.outputs.filter(isFunction);
    return [
      ['Settings', 'set when it is made', record.inputs.filter(e => !isFunction(e)).map(given)],
      [
        'Inputs',
        'the page calls them to change it',
        returnedFunctions.filter(isAction).map(returned)
      ],
      [
        'Readings',
        'the page asks, it answers',
        returnedFunctions.filter(e => !isAction(e)).map(returned)
      ],
      [
        'Outputs',
        'it calls them on the page, or hands them back',
        [
          ...record.inputs.filter(isFunction).map(given),
          ...record.outputs.filter(e => !isFunction(e)).map(returned)
        ]
      ]
    ];
  }

  /* Descriptions, from the comment at the top of a module's main script, which lists its options
     after "options:" and what it returns after "returns:", one to a line (`key   what it is`, or
     `a, b   what they are`, longer ones going on in lines indented further). An option named
     inside another's line ('…, and resizeHint its hint') is what follows its name there; an
     argument of create (container) is the sentence calling create. Each module's are read once,
     as describe(key, where), where being 'option', 'argument' or 'returned'. */
  const descriptionTexts = {};
  function descriptionsOf(name) {
    return (descriptionTexts[name] ??= fileText(name + '/' + name + '.js').then(text => {
      const lines = (text.match(/^\/\*([\s\S]*?)\*\//) || ['', ''])[1].split('\n');
      /* One list: { entries: { key: text }, lines } */
      function list(title) {
        const start = lines.findIndex(line =>
            new RegExp('^\\s*' + title + '\\b.*:\\s*$').test(line)
          ),
          entries = {},
          listLines = [];
        if (start < 0) return { entries, lines: listLines };
        const entryIndent = (lines[start + 1] || '').search(/\S/);
        let keys = [];
        for (const line of lines.slice(start + 1)) {
          const indent = line.search(/\S/);
          if (indent < entryIndent) break;
          listLines.push(line);
          if (indent === entryIndent) {
            const [, head, rest = ''] = line.trim().match(/^(.*?)(?:\s{2,}(.*))?$/);
            keys = head
              .split(/,\s*/)
              .map(part => (part.match(/^[\w$]+/) || [''])[0])
              .filter(Boolean);
            for (const key of keys) entries[key] = rest;
          } else for (const key of keys) entries[key] = (entries[key] + ' ' + line.trim()).trim();
        }
        return { entries, lines: listLines };
      }
      const options = list('options'),
        returns = list('returns'),
        sentences = lines
          .join(' ')
          .replace(/\s+/g, ' ')
          .split(/(?<=\.)\s+/);
      function inOptionLine(key) {
        for (const line of options.lines) {
          const after = line.match(new RegExp('\\b' + key + '\\b\\s+(.*)'));
          if (after) return after[1].split(/;|,\s+(?=[a-z]+[A-Z]\w*\s)|\s{2,}/)[0].trim();
        }
        return '';
      }
      return (key, where) =>
        where === 'returned'
          ? returns.entries[key] || ''
          : where === 'argument'
            ? (sentences.find(sentence => /\.(create|loop)\(/.test(sentence)) || '').trim()
            : options.entries[key] || inOptionLine(key);
    }));
  }

  /* One module's block: its name, then its groups of tiles (each tile noting its module), or why
     it has none */
  function moduleBlock(name) {
    const records = made[name],
      first = records[0],
      start = tileDetails.length;
    const html =
      '<section class="moduleInspectorModule"><h2 class="moduleInspectorName">' +
      escaped(name) +
      '</h2>' +
      (first
        ? (first.error
            ? '<p class="moduleInspectorError">Making it stopped with an error: ' +
              escaped(first.error.message || first.error) +
              '</p>'
            : '') +
          groupsOf(name, first)
            .map(
              ([title, meaning, items]) =>
                '<h2>' + title + ' <small>' + meaning + '</small></h2>' + tiles(items)
            )
            .join('') +
          (records.length > 1
            ? '<p>Made ' +
              records.length +
              ' times on this page; the values are from the first.</p>'
            : '')
        : '<p>Not made on this page: its settings, inputs, readings and outputs show once its sample makes it.</p>' +
          (pageErrors.length
            ? '<p class="moduleInspectorError">Errors on the page:</p><pre class="moduleInspectorError">' +
              escaped(pageErrors.join('\n')) +
              '</pre>'
            : '')) +
      '</section>';
    for (const tile of tileDetails.slice(start)) tile.module = name;
    return html;
  }

  function show() {
    tileDetails = [];
    viewingCode = false;
    hideDetails();
    if (!picked.length) {
      part.innerHTML = '<p>Press a module, on the page or in the list above, to see it here.</p>';
      return;
    }
    part.innerHTML = picked.map(moduleBlock).join('');
    // the descriptions, once each module's comment is read (if this is still what is shown)
    const shownDetails = tileDetails;
    for (const name of picked)
      descriptionsOf(name).then(describe => {
        for (const tile of shownDetails)
          if (tile.module === name) tile.description = describe(tile.name, tile.where);
      });
  }

  /* The hover box: a tile's name, what it is, its description and its value, beside the tile */
  const detailBox = document.createElement('div');
  detailBox.className = 'moduleInspectorDetails';
  detailBox.hidden = true;
  document.body.append(detailBox);
  function showDetails(tile) {
    const { name, kind, details, description } = tileDetails[tile.dataset.tile];
    detailBox.innerHTML =
      '<strong>' +
      escaped(name) +
      '</strong> <small>' +
      escaped(kind) +
      '</small><p>' +
      (description === undefined
        ? 'Reading its description…'
        : escaped(description) || "Not described in the module's comment.") +
      '</p><pre>' +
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
  /* A tile's code: its file in place of the tiles, scrolled to its line, which is marked; the
     button above goes back to the tiles */
  let viewingCode = false;
  async function openCode(tile) {
    const { code, module } = tileDetails[tile.dataset.tile];
    hideDetails();
    const { file, line } = await code(),
      text = await fileText(file);
    viewingCode = true;
    part.innerHTML =
      '<div class="moduleInspectorCodeBar"><button type="button" data-back>← ' +
      escaped(picked.length > 1 ? 'modules' : module) +
      '</button><span>' +
      escaped(file + ':' + line) +
      '</span></div>' +
      (text
        ? '<pre class="moduleInspectorCode">' +
          text
            .split('\n')
            .map(
              (lineText, i) =>
                '<span' +
                (i + 1 === line ? ' class="here"' : '') +
                '><i>' +
                (i + 1) +
                '</i>' +
                (escaped(lineText) || ' ') +
                '</span>'
            )
            .join('') +
          '</pre>'
        : '<p>Could not read ' + escaped(file) + ': serve the folder.</p>');
    const here = part.querySelector('.here');
    if (here) here.scrollIntoView({ block: 'center' });
  }

  const tileAt = event => event.target.closest && event.target.closest('.moduleInspectorTile');
  part.addEventListener('pointerover', event => tileAt(event) && showDetails(tileAt(event)));
  part.addEventListener('pointerout', event => tileAt(event) && hideDetails());
  part.addEventListener('focusin', event => tileAt(event) && showDetails(tileAt(event)));
  part.addEventListener('focusout', hideDetails);
  part.addEventListener('click', event => {
    if (event.target.closest('[data-back]')) show();
    else if (tileAt(event)) openCode(tileAt(event));
  });
  part.addEventListener('keydown', event => {
    if (event.key === 'Enter' && tileAt(event)) openCode(tileAt(event));
  });

  // shown while the debugging panel is open and no code is; debugPanel.js calls show() when it opens
  onMade = name => {
    if (panel.hidden || viewingCode) return;
    // a module made, or an error on the page (null) while the one shown is not made
    if (picked.includes(name) || (name === null && picked.some(m => !made[m].length))) show();
  };

  /* Shows the modules named (of MODULES), one under another; none for an empty list. */
  function pick(names) {
    picked = names;
    show();
  }

  /* Calls callback(names) with the modules engaged with on the page (see ENGAGING_EVENTS). */
  function whenEngaged(callback) {
    onEngaged = callback;
  }

  return { show, pick, whenEngaged };
})();
