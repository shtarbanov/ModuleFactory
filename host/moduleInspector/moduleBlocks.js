/* Module blocks: the lower part of the Module Inspector (moduleInspector.js), under the module
   checklist (moduleSwitches.js). It shows the modules picked there, one under another, each as a
   block in a diagram under its name: its connections as small tiles in four groups: settings
   (what it is made with but functions), inputs (the functions it returns that change it),
   readings (the functions it returns that answer the page) and outputs (the functions it is made
   with, which it calls on the page, and the rest it returns, such as its element). On a tile, a
   box shows what it is, its description (from the module's comment) and its value, the one the
   page's sample gave; a press on it opens its code in a window over the page
   (floatingWindow.js), its line marked. What
   each module was made with is moduleRecorder.js's; the code and descriptions, moduleSources.js's.
   What it lists is all the module offers, by its comment, not only what this page uses: what the
   page gave no value (an optional setting, or everything of a module that is off) has a dashed
   border. A module made with an error shows the error above its tiles; one not made shows the
   errors on the page (a sample that stopped).
   returns:
     show()        draws it again (the Module Inspector calls it when it opens)
     pick(names, whyEmpty)  shows the modules named, one under another; none for an empty list.
                   whyEmpty(name) says why a module the page has not made has no values */
// @ts-check
import { floatingWindow } from './floatingWindow.js';
import { moduleRecorder } from './moduleRecorder.js';
import { moduleSources } from './moduleSources.js';
/** @import { ModuleTile, ReferenceEntry } from './moduleSources.js' */
export const moduleBlocks = (() => {
  const { recordsOf, ownFunctions, unwatched, pageErrors, isInput, parameterNames, isOptions } =
    moduleRecorder;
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

  /* What each module offers, by its comment, once its script is read (show) */
  /** @typedef {{ key: string, isFunction: boolean, optional: boolean }} Offered */
  /** @type {Record<string, { options: Offered[], returns: Offered[] }>} */
  const offers = {};
  const isOptional = (/** @type {string} */ module, /** @type {ModuleTile} */ { key, where }) =>
    where === 'option' &&
    !!offers[module]?.options.some(option => option.key === key && option.optional);

  /* A module seen as a block in a diagram: its settings, inputs, readings and outputs, each item
     { key, value, where, calledFrom, absent }: those the page gave or got a value for (the first
     time it made the module with one), then the others the module offers, absent. */
  /** @param {string} name @returns {[string, string, ModuleTile[]][]} */
  function groupsOf(name) {
    const records = recordsOf(name),
      given = /** @type {(ModuleTile & { isFunction: boolean })[]} */ ([]),
      returned = /** @type {(ModuleTile & { isFunction: boolean })[]} */ ([]);
    /** @param {(ModuleTile & { isFunction: boolean })[]} list @param {ModuleTile & { isFunction: boolean }} item */
    const add = (list, item) => {
      if (!list.some(({ key }) => key === item.key)) list.push(item);
    };
    for (const { inputs, outputs, calledFrom } of records) {
      for (const [key, value, fromOptions] of inputs)
        add(given, {
          key,
          value,
          where: fromOptions ? 'option' : 'argument',
          calledFrom,
          isFunction: typeof value === 'function'
        });
      for (const [key, value] of outputs)
        add(returned, { key, value, where: 'returned', isFunction: typeof value === 'function' });
    }
    const { options, returns } = offers[name] || { options: [], returns: [] },
      absent = { value: undefined, absent: true };
    if (!records.length)
      for (const key of parameterNames(unwatched(name)))
        if (key !== 'options') add(given, { ...absent, key, where: 'argument', isFunction: false });
    for (const { key, isFunction } of options)
      add(given, { ...absent, key, where: 'option', isFunction });
    // (a module made with an error returned nothing)
    for (const { key, isFunction } of returns)
      add(returned, { ...absent, key, where: 'returned', isFunction });
    const own = ownFunctions(name).map(([key, value]) => ({ key, value, where: 'own' })),
      functions = returned.filter(item => item.isFunction);
    /** @type {[string, string, ModuleTile[]][]} */
    const groups = [
      ['Settings', 'set when it is made', given.filter(item => !item.isFunction)],
      ['Inputs', 'the page calls them to change it', functions.filter(item => isInput(item.key))],
      ['Readings', 'the page asks, it answers', functions.filter(item => !isInput(item.key))],
      [
        'Outputs',
        'it calls them on the page, or hands them back',
        [...given.filter(item => item.isFunction), ...returned.filter(item => !item.isFunction)]
      ]
    ];
    if (own.length)
      groups.push(['On the module itself', 'called as ' + name + '.' + own[0].key + '(…)', own]);
    return groups;
  }
  /* An item's value, for its tile's hover; made several times with different ones, each with where
     the page made it. */
  /** @param {string} name @param {ModuleTile} item */
  function valuesOf(name, item) {
    const records = recordsOf(name);
    if (item.absent)
      return records.length ? 'Not set on this page.' : 'No value while the module is not in use.';
    if (item.where === 'own') return detailsOf(item.value);
    const values = records.map(({ inputs, outputs, calledFrom }) => {
      const list = /** @type {[string, any, boolean?][]} */ (
          item.where === 'returned' ? outputs : inputs
        ),
        found = list.find(([key]) => key === item.key);
      return {
        from: calledFrom ? calledFrom.file + ', line ' + calledFrom.line : 'elsewhere',
        text: found ? detailsOf(found[1]) : 'Not set.'
      };
    });
    return values.every(({ text }) => text === values[0].text)
      ? values[0].text
      : values.map(({ from, text }) => from + ':\n' + text.replace(/^/gm, '  ')).join('\n');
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
              kind:
                (item.absent ? '' : kindOf(item.value)) +
                (isOptional(module, item) ? ' (optional)' : ''),
              details: valuesOf(module, item)
            });
            return (
              '<span class="moduleBlocksTile' +
              (item.absent ? ' unset' : '') +
              '" tabindex="0" data-tile="' +
              (tileDetails.length - 1) +
              '">' +
              escaped(item.key) +
              (isOptional(module, item) ? ' <small>optional</small>' : '') +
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
        ? first.error
          ? errorText('Making it stopped with an error: ' + (first.error.message || first.error))
          : ''
        : '<p>' +
          escaped(whyEmpty(name)) +
          '</p>' +
          (errors.length
            ? errorText('Errors on the page:') +
              '<pre class="moduleBlocksError">' +
              escaped(errors.join('\n')) +
              '</pre>'
            : '')) +
      groupsOf(name)
        .map(
          ([title, meaning, items]) =>
            '<h2>' + title + ' <small>' + meaning + '</small></h2>' + tiles(name, items)
        )
        .join('') +
      (records.length > 1
        ? '<p>Made ' +
          records.length +
          ' times on this page. Where their values differ, hovering shows each.</p>'
        : '') +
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
    // what a module shown for the first time offers: drawn again if that adds to it
    for (const name of picked)
      if (!offers[name])
        moduleSources.referenceOf(name).then(({ options, functions, returns }) => {
          if (offers[name]) return;
          const offered = (/** @type {ReferenceEntry[]} */ entries) =>
            entries.flatMap(entry =>
              moduleSources.keysOf(entry).map(({ key, isFunction }) => ({
                key,
                isFunction: isFunction || (entries === options && functions.includes(key)),
                optional: entry.optional
              }))
            );
          offers[name] = { options: offered(options), returns: offered(returns) };
          const adds = !recordsOf(name).length || options.some(option => option.optional);
          if (adds && picked.includes(name)) show();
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
  /* The window with a tile's code: its file, scrolled to its line, which is marked (wide enough
     for the code's usual 100 characters a line). Another tile pressed shows its code in it. */
  const codeWindow = floatingWindow.create({
      id: 'moduleCodeWindow',
      title: 'Code',
      width: 820,
      onClose: hideDetails
    }),
    code = codeWindow.area;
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
    codeWindow.openFrom(tile);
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
