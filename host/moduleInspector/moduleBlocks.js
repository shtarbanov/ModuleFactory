/* Module blocks: the lower part of the Module Inspector (moduleInspector.js), under the module
   checklist (moduleSwitches.js). It shows the modules picked there, one under another, each as a
   block in a diagram under its name: its connections as small tiles in four groups: settings
   (what it is made with but functions), inputs (the functions it returns that change it),
   readings (the functions it returns that answer the page) and outputs (the functions it is made
   with, which it calls on the page, and the rest it returns, such as its element). On a tile, a
   box shows what it is, its description (from the module's comment) and its value, the one the
   page's sample gave; a press on it shows its code in place of the tiles, its line marked. What
   each module was made with is moduleRecorder.js's; the code and descriptions, moduleSources.js's.
   A module made with an error shows the error above its tiles; one not made shows the errors on
   the page (a sample that stopped).
   returns:
     show()        draws it again (the Module Inspector calls it when it opens)
     pick(names)   shows the modules named, one under another; none for an empty list */
import { moduleRecorder } from './moduleRecorder.js';
import { moduleSources } from './moduleSources.js';
export const moduleBlocks = (() => {
  const { recordsOf, pageErrors, isInput, parameterNames, isOptions } = moduleRecorder;
  const part = document.createElement('section');
  part.className = 'moduleBlocks';
  part.setAttribute('aria-label', 'Settings, inputs, readings and outputs of the modules');
  const panel = document.getElementById('moduleInspector');
  panel.append(part);

  // the modules shown, picked in the checklist above; none when the page loads
  let picked = [];

  const escaped = text =>
    String(text).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
    );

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

  /* A module seen as a block in a diagram: its settings, inputs, readings and outputs, each item
     { key, value, where, calledFrom }. */
  function groupsOf(record) {
    const given = ([key, value, fromOptions]) => ({
        key,
        value,
        where: fromOptions ? 'option' : 'argument',
        calledFrom: record.calledFrom
      }),
      returned = ([key, value]) => ({ key, value, where: 'returned' }),
      isFunction = ([, value]) => typeof value === 'function',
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
  let tileDetails = [];
  const tiles = (module, items) =>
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

  const errorText = text => '<p class="moduleBlocksError">' + escaped(text) + '</p>';
  /* One module's block: its name, then its groups of tiles, or why it has none */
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
        : '<p>Not made on this page: its settings, inputs, readings and outputs show once its sample makes it.</p>' +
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
  function showDetails(tile) {
    const { item, kind, details, description } = tileDetails[tile.dataset.tile];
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
  /* A tile's code: its file in place of the tiles, scrolled to its line, which is marked; the
     button above goes back to the tiles */
  let viewingCode = false;
  async function openCode(tile) {
    const { module, item } = tileDetails[tile.dataset.tile];
    hideDetails();
    const { file, line } = await moduleSources.codeOf(module, item),
      text = await moduleSources.fileText(file);
    viewingCode = true;
    part.innerHTML =
      '<div class="moduleBlocksCodeBar"><button type="button" data-back>← ' +
      escaped(picked.length > 1 ? 'modules' : module) +
      '</button><span>' +
      escaped(file + ':' + line) +
      '</span></div>' +
      (text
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
        : '<p>Could not read ' + escaped(file) + ': serve the folder.</p>');
    const here = part.querySelector('.here');
    if (here) here.scrollIntoView({ block: 'center' });
  }

  const tileAt = event => event.target.closest && event.target.closest('.moduleBlocksTile');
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

  // drawn again while the Module Inspector is open and no code is: a module picked was made, or
  // an error on the page (null) while one picked is not made
  moduleRecorder.whenMade(name => {
    if (panel.hidden || viewingCode) return;
    if (picked.includes(name) || (name === null && picked.some(m => !recordsOf(m).length))) show();
  });

  function pick(names) {
    picked = names;
    show();
  }

  return { show, pick };
})();
