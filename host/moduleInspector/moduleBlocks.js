/* Module blocks: the lower part of the Module Inspector (moduleInspector.js), under the module
   checklist (moduleSwitches.js). It shows the modules picked there, one under another, each as a
   block in a diagram under its name: its connections as small tiles in four groups: settings
   (what it is made with but functions), inputs (the functions it returns that change it),
   readings (the functions it returns that answer the page) and outputs (the functions it is made
   with, which it calls on the page, and the rest it returns, such as its element). On a tile, a
   box shows what it is, its description (from the module's comment) and its value, the one the
   page's sample gave; a press on it opens its code in a window over the page (a windowBeside), its line marked. What
   each module was made with is moduleRecorder.js's; the code and descriptions, moduleSources.js's.
   A module made with an error shows the error above its tiles; one not made shows the errors on
   the page (a sample that stopped).
   returns:
     show()        draws it again (the Module Inspector calls it when it opens)
     pick(names, whyEmpty)  shows the modules named, one under another; none for an empty list.
                   whyEmpty(name) says why a module the page has not made has nothing to show */
// @ts-check
import { moduleRecorder } from './moduleRecorder.js';
import { moduleSources } from './moduleSources.js';
import { icon } from '../pageHelpers.js';
/** @import { windowBeside } from '../../windowBeside/windowBeside.js' */
/** @import { ModuleRecord } from './moduleRecorder.js' */
/** @import { ModuleTile } from './moduleSources.js' */
export const moduleBlocks = (() => {
  const { recordsOf, pageErrors, isInput, parameterNames, isOptions } = moduleRecorder;
  const part = document.createElement('section');
  part.className = 'moduleBlocks';
  part.setAttribute('aria-label', 'Settings, inputs, readings and outputs of the modules');
  const panel = /** @type {HTMLElement} (the page has it) */ (
    document.getElementById('moduleInspector')
  );
  panel.append(part);

  // the modules shown, picked in the checklist above; none when the page loads
  /** @type {string[]} */
  let picked = [];

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const escaped = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"]/g, c => ENTITIES[c]);

  /* A value as a short text: functions, elements and long texts or lists shortened. */
  /** @param {any} value a module's input or output, any value @returns {string} */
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
  /* What a value is, in a word or two. */
  /** @param {any} value a module's input or output, any value */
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
  /** @param {any} value a module's input or output, any value */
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

  /* A module seen as a block in a diagram: its settings, inputs, readings and outputs, each item
     { key, value, where, calledFrom }. */
  /** @param {ModuleRecord} record @returns {[string, string, ModuleTile[]][]} */
  function groupsOf(record) {
    const given = (/** @type {[string, any, boolean]} */ [key, value, fromOptions]) => ({
        key,
        value,
        where: fromOptions ? 'option' : 'argument',
        calledFrom: record.calledFrom
      }),
      returned = (/** @type {[string, any]} */ [key, value]) => ({ key, value, where: 'returned' }),
      isFunction = (/** @type {[string, any, boolean?]} */ [, value]) =>
        typeof value === 'function',
      returnedFunctions = record.outputs.filter(isFunction);
    return [
      ['Settings', 'set when it is made', record.inputs.filter(e => !isFunction(e)).map(given)],
      [
        'Inputs',
        'the page calls them to change it',
        returnedFunctions.filter(([key]) => isInput(key)).map(returned)
      ],
      [
        'Readings',
        'the page asks, it answers',
        returnedFunctions.filter(([key]) => !isInput(key)).map(returned)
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

  /* The tiles of one group; each keeps its item, module and details for the hover box and its
     code. */
  /** @type {{ module: string, item: ModuleTile, kind: string, details: string, description?: string }[]} */
  let tileDetails = [];
  const tiles = (/** @type {string} */ module, /** @type {ModuleTile[]} */ items) =>
    items.length
      ? '<div class="moduleBlocksTiles">' +
        items
          .map(item => {
            tileDetails.push({
              module,
              item,
              kind: kindOf(item.value),
              details: detailsOf(item.value)
            });
            return (
              '<span class="moduleBlocksTile" tabindex="0" data-tile="' +
              (tileDetails.length - 1) +
              '">' +
              escaped(item.key) +
              '</span>'
            );
          })
          .join('') +
        '</div>'
      : '<p>None</p>';

  const errorText = (/** @type {string} */ text) =>
    '<p class="moduleBlocksError">' + escaped(text) + '</p>';
  /* One module's block: its name, then its groups of tiles, or why it has none */
  /** @param {string} name */
  function moduleBlock(name) {
    const records = recordsOf(name),
      first = records[0],
      errors = pageErrors();
    return (
      '<section class="moduleBlock"><h2 class="moduleBlockName">' +
      escaped(name) +
      '</h2>' +
      (first
        ? (first.error
            ? errorText('Making it stopped with an error: ' + (first.error.message || first.error))
            : '') +
          groupsOf(first)
            .map(
              ([title, meaning, items]) =>
                '<h2>' + title + ' <small>' + meaning + '</small></h2>' + tiles(name, items)
            )
            .join('') +
          (records.length > 1
            ? '<p>Made ' +
              records.length +
              ' times on this page; the values are from the first.</p>'
            : '')
        : '<p>' +
          escaped(whyEmpty(name)) +
          '</p>' +
          (errors.length
            ? errorText('Errors on the page:') +
              '<pre class="moduleBlocksError">' +
              escaped(errors.join('\n')) +
              '</pre>'
            : '')) +
      '</section>'
    );
  }

  function show() {
    tileDetails = [];
    hideDetails();
    if (!picked.length) {
      part.innerHTML = '<p>Press a module, on the page or in the list above, to see it here.</p>';
      return;
    }
    const blocks = picked.map(moduleBlock).join('');
    // what the tiles are for, once above them all (when there are any)
    part.innerHTML =
      (tileDetails.length
        ? '<p>Hover over a tile below to see what it does. Click it to see its code.</p>'
        : '') + blocks;
    // the descriptions, once each module's comment is read (if this is still what is shown)
    const shownDetails = tileDetails;
    for (const name of picked)
      moduleSources.descriptionsOf(name).then(describe => {
        for (const tile of shownDetails)
          if (tile.module === name) tile.description = describe(tile.item.key, tile.item.where);
      });
  }

  /* The hover box: a tile's name, what it is, its description and its value, beside the tile */
  const detailBox = document.createElement('div');
  detailBox.className = 'moduleBlocksDetails';
  detailBox.hidden = true;
  document.body.append(detailBox);
  /** @param {HTMLElement} tile */
  function showDetails(tile) {
    const { item, kind, details, description } = tileDetails[Number(tile.dataset.tile)];
    detailBox.innerHTML =
      '<strong>' +
      escaped(item.key) +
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
  /* The window with a tile's code: its file, scrolled to its line, which is marked. It is a
     windowBeside, detached as it opens: moved by its title bar, resized from its edges, and open
     until it is closed, the page and the tiles in use meanwhile; another tile pressed shows its
     code in it, where it is. On a screen too narrow for it, it covers the page. It is made
     unwatched: the inspector's own, not one of the page's modules. */
  const COVER_WIDTH = 640;
  const createWindow = /** @type {typeof windowBeside.create} */ (
    moduleRecorder.unwatched('windowBeside')
  );
  const code = document.createElement('div');
  code.className = 'moduleBlocksCodeArea';
  // the keys scroll the code
  code.tabIndex = 0;
  const codeWindow = createWindow({
    id: 'moduleCodeWindow',
    parent: document.body,
    placement: 'side',
    coverWidth: COVER_WIDTH,
    title: 'Code',
    showTitle: true,
    buttons: [
      {
        name: 'close',
        label: 'Close',
        hint: 'Close',
        icon: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
        onClick: () => codeWindow.close()
      }
    ],
    hintAttribute: 'title',
    resizeLabel: 'Resize the window',
    resizeHint: 'Drag to resize (double-click: original size)',
    // (wide enough for the code's usual 100 characters a line)
    size: { width: 820, bodyHeight: Math.max(160, Math.min(560, innerHeight - 120)) },
    minSize: { width: 280, bodyHeight: 100 },
    colors: {
      surface: 'var(--pop)',
      line: 'var(--popline)',
      text: 'var(--text)',
      mutedText: 'var(--muted)',
      hover: 'var(--panel)',
      accent: 'var(--accent)',
      shadow: 'var(--shadow)'
    },
    titleFont: '600 14px system-ui, sans-serif',
    onResize: ({ bodyHeight }) => (code.style.height = bodyHeight + 'px'),
    // the window pressed is active; a press outside it (below) makes it not
    onPress: () => codeWindow.setActive(true),
    onClose: () => codeWindow.setActive(false),
    staysOpenFor: () => true
  });
  codeWindow.body.append(code);
  document.addEventListener(
    'pointerdown',
    event => {
      if (codeWindow.isActive() && !event.composedPath().includes(codeWindow.element))
        codeWindow.setActive(false);
    },
    true
  );
  codeWindow.element.addEventListener('keydown', event => {
    // closed by Escape, the focus goes back to the tile, which would show its details
    if (codeWindow.keydown(event)) hideDetails();
  });
  // a right-click has the browser's menu (to copy), not the page's
  codeWindow.element.addEventListener('contextmenu', event => event.stopPropagation());
  /* Opens the window in the middle of the page left of the panel; open already, it stays where it
     is. */
  /** @param {HTMLElement} tile */
  function openCodeWindow(tile) {
    const wasOpen = codeWindow.isOpen(),
      { element } = codeWindow;
    codeWindow.open(() => tile);
    codeWindow.setActive(true);
    if (wasOpen || innerWidth <= COVER_WIDTH) return;
    codeWindow.detach();
    element.style.left =
      (panel.getBoundingClientRect().left - element.offsetWidth) / 2 + 'px';
    element.style.top = (innerHeight - element.offsetHeight) / 2 + 'px';
    // (kept on the screen)
    codeWindow.place();
  }
  /** @param {HTMLElement} tile */
  async function openCode(tile) {
    const { module, item } = tileDetails[Number(tile.dataset.tile)];
    hideDetails();
    const { file, line } = await moduleSources.codeOf(module, item),
      text = await moduleSources.fileText(file);
    codeWindow.setTitle(item.key + ' (' + file + ', line ' + line + ')');
    code.innerHTML = text
      ? '<pre class="moduleBlocksCode">' +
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
      : '<p>Could not read ' + escaped(file) + ': serve the folder.</p>';
    openCodeWindow(tile);
    code.focus({ preventScroll: true });
    // the line in the middle of the area, the page itself not scrolled
    const here = /** @type {HTMLElement | null} */ (code.querySelector('.here'));
    code.scrollTo(0, here ? here.offsetTop - (code.clientHeight - here.offsetHeight) / 2 : 0);
  }

  // the tile an event is on, or none (what it is on: an element, or the page)
  const tileAt = (/** @type {Event} */ event) => {
    const target = /** @type {Element} */ (event.target);
    return /** @type {HTMLElement | null} (tiles are spans) */ (
      target.closest && target.closest('.moduleBlocksTile')
    );
  };
  // the details of the tile an event is on, if any
  const showDetailsAt = (/** @type {Event} */ event) => {
    const tile = tileAt(event);
    if (tile) showDetails(tile);
  };
  part.addEventListener('pointerover', showDetailsAt);
  part.addEventListener('pointerout', event => tileAt(event) && hideDetails());
  part.addEventListener('focusin', showDetailsAt);
  part.addEventListener('focusout', hideDetails);
  part.addEventListener('click', event => {
    const tile = tileAt(event);
    if (tile) openCode(tile);
  });
  part.addEventListener('keydown', event => {
    const tile = tileAt(event);
    if (event.key === 'Enter' && tile) openCode(tile);
  });

  // drawn again while the Module Inspector is open: a module picked was made, or
  // an error on the page (null) while one picked is not made
  moduleRecorder.whenMade(name => {
    if (panel.hidden) return;
    if (
      (name !== null && picked.includes(name)) ||
      (name === null && picked.some(m => !recordsOf(m).length))
    )
      show();
  });

  /** @type {(name: string) => string} */
  let whyEmpty = () => '';
  /** @param {string[]} names @param {(name: string) => string} why */
  function pick(names, why) {
    picked = names;
    whyEmpty = why;
    show();
  }

  return { show, pick };
})();
