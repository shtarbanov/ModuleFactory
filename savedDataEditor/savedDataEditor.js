/* Saved data editor: the one thing a host page uses. savedDataEditor.create(options) makes a list
   of saved items (what a page keeps in the browser, say), each a key and its value, both text: its
   title, its details muted under it, in a column beside its key and its value (over them on a
   narrow screen), the value in a
   text box to read and change, each named (keyLabel, valueLabel). A value that is JSON (an object
   or a list) is shown laid out on lines, with jsonText in its box's top right corner, and must
   still be JSON when changed; any value starting with { or [ must be too. An empty box means the
   item is not saved (its placeholder says so). A changed item is marked, and one that is not
   valid JSON shows why under its box. The editor saves nothing itself: the host reads changes()
   and decides. Like every module it is a block: it knows nothing of the page and takes everything
   as inputs, with no defaults.

   options:
     id               the editor element's id
     parent           the element it is put in
     colors           text, mutedText (a key, the placeholder), line (a box's border),
                      fieldBackground (a box), accent (a changed box's border, a focused one's),
                      danger (a box that is not valid JSON, and why); any CSS colors
     font             the titles' CSS font, for example '14px/1.45 system-ui, sans-serif'
     codeFont         the keys' and the boxes' CSS font, for example '12px/1.4 ui-monospace, monospace'
     titleWidth       the width of the titles' column, in pixels
     narrowWidth      the window width, in pixels, at or under which the screen is narrow: each
                      title then goes over its key and value
     keyLabel         what names an item's key, for example 'Key'
     valueLabel       what names its value, for example 'Value'
     jsonText         what is shown in the top right corner of a JSON value's box, for example
                      'JSON'
     emptyText        the placeholder of an empty box (an item not saved)
     changedText      the mark beside a changed item's title
     invalidText(error)  what is shown under a box that is not valid JSON, from the parse error's
                      message
     onChange(count, invalid)  after any typing: how many items differ from what was shown, and
                      whether any of those is not valid JSON
   returns:
     element          the editor element
     show(items)      shows the items in order, none changed: [{ key, title, details, value }],
                      title what the item is in a few words, details more about it, in smaller
                      muted text under the title ('' for none), value the saved text, or null
                      when it is not saved
     changes()        the items changed, in order: [{ key, value }], value the text to save
                      (JSON written compact, as it was saved) or null to remove it; only when
                      invalid() is empty
     invalid()        the keys of the changed items that are not valid JSON
     boxOf(key)       an item's text box (to focus it), or null
     neededWidth()    the editor's width, in pixels, at which every key and every line of every
                      value shows whole, none scrolled sideways (for the host to size what holds
                      it); measured, so only while it is shown
   Every input is required: a missing one is an error naming it.
   Its stylesheet is savedDataEditor/savedDataEditor.css. */
// @ts-check
/** The options (above).
 * @typedef {object} SavedDataEditorOptions
 * @property {string} id
 * @property {Element} parent
 * @property {{ text: string, mutedText: string, line: string, fieldBackground: string, accent: string, danger: string }} colors
 * @property {string} font
 * @property {string} codeFont
 * @property {number} titleWidth
 * @property {number} narrowWidth
 * @property {string} keyLabel
 * @property {string} valueLabel
 * @property {string} jsonText
 * @property {string} emptyText
 * @property {string} changedText
 * @property {(error: string) => string} invalidText
 * @property {(count: number, invalid: boolean) => void} onChange */
/** An item (show).
 * @typedef {{ key: string, title: string, details: string, value: string | null }} SavedDataItem */
/** A change (changes).
 * @typedef {{ key: string, value: string | null }} SavedDataChange */
export const savedDataEditor = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A saved data editor needs ' + name);
    };
    for (const key of [
      'id',
      'font',
      'codeFont',
      'keyLabel',
      'valueLabel',
      'jsonText',
      'emptyText',
      'changedText'
    ])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of ['titleWidth', 'narrowWidth'])
      if (!(options[key] >= 0)) needs(key + ', in pixels');
    for (const key of ['text', 'mutedText', 'line', 'fieldBackground', 'accent', 'danger'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['invalidText', 'onChange'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  /* The value parsed, when it is JSON holding an object or a list; else undefined. */
  const jsonOf = (/** @type {string | null} */ value) => {
    if (value === null || !/^\s*[[{]/.test(value)) return undefined;
    try {
      const parsed = JSON.parse(value);
      return parsed !== null && typeof parsed === 'object' ? parsed : undefined;
    } catch {
      return undefined;
    }
  };

  /** @param {SavedDataEditorOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'savedDataEditor';
    for (const [name, value] of Object.entries({
      ...options.colors,
      font: options.font,
      'code-font': options.codeFont,
      'title-width': options.titleWidth + 'px'
    }))
      element.style.setProperty(
        '--savedDataEditor-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    const narrowScreen = matchMedia('(max-width: ' + options.narrowWidth + 'px)');
    const setNarrow = () => element.classList.toggle('savedDataEditorNarrow', narrowScreen.matches);
    setNarrow();
    narrowScreen.addEventListener('change', setNarrow);
    options.parent.append(element);

    /** Each item shown: what it was, whether it was JSON, and its row's parts.
     * @type {{ item: SavedDataItem, json: boolean, shownText: string, row: HTMLElement, box: HTMLTextAreaElement, problem: HTMLElement }[]} */
    let rows = [];

    /* A row's text read back as what would be saved: null when empty; JSON compact (as saved);
       else as typed. error is the parse error when it must be JSON and is not. */
    const readRow = (/** @type {(typeof rows)[number]} */ row) => {
      const text = row.box.value;
      if (!text.trim()) return { value: null, error: '' };
      if (!row.json && !/^\s*[[{]/.test(text)) return { value: text, error: '' };
      try {
        return { value: JSON.stringify(JSON.parse(text)), error: '' };
      } catch (error) {
        return { value: text, error: error instanceof Error ? error.message : String(error) };
      }
    };
    /* Whether a row would save something else: typed over, and not the same once read back (JSON
       laid out again), or not valid JSON. */
    const isChanged = (/** @type {(typeof rows)[number]} */ row) => {
      if (row.box.value === row.shownText) return false;
      const { value, error } = readRow(row);
      return !!error || value !== row.item.value;
    };

    function changes() {
      return rows.filter(isChanged).map(row => ({ key: row.item.key, value: readRow(row).value }));
    }
    function invalid() {
      return rows.filter(row => isChanged(row) && readRow(row).error).map(row => row.item.key);
    }
    /* Marks each row changed or not, says why one is not valid JSON, and tells the host. */
    function update() {
      for (const row of rows) {
        const changed = isChanged(row),
          error = changed ? readRow(row).error : '';
        row.row.classList.toggle('savedDataEditorChanged', changed);
        row.box.setAttribute('aria-invalid', String(!!error));
        row.problem.textContent = error ? options.invalidText(error) : '';
        row.problem.hidden = !error;
      }
      options.onChange(changes().length, invalid().length > 0);
    }

    /** @param {SavedDataItem[]} items */
    function show(items) {
      element.replaceChildren();
      rows = items.map((item, i) => {
        const parsed = jsonOf(item.value),
          json = parsed !== undefined,
          shownText =
            item.value === null ? '' : json ? JSON.stringify(parsed, null, 2) : item.value;
        const row = document.createElement('div');
        row.className = 'savedDataEditorRow';
        row.dataset.key = item.key;
        const part = (/** @type {string} */ tag, /** @type {string} */ className, text = '') => {
          const made = document.createElement(tag);
          made.className = className;
          made.textContent = text;
          return made;
        };
        // the title, marked when changed, and its details under it
        const about = part('div', 'savedDataEditorAbout');
        const heading = part('div', 'savedDataEditorHeading');
        const title = part('span', 'savedDataEditorTitle', item.title);
        title.id = options.id + 'Title' + i;
        heading.append(title, part('span', 'savedDataEditorMark', options.changedText));
        about.append(heading);
        if (item.details) about.append(part('div', 'savedDataEditorDetails', item.details));
        // the key, then the value: each named, the value's kind marked
        const pair = part('div', 'savedDataEditorPair');
        const valueLabel = /** @type {HTMLLabelElement} */ (
          part('label', 'savedDataEditorName', options.valueLabel)
        );
        valueLabel.id = options.id + 'ValueLabel' + i;
        valueLabel.htmlFor = options.id + 'Box' + i;
        const valuePart = part('div', 'savedDataEditorValue');
        pair.append(
          part('span', 'savedDataEditorName', options.keyLabel),
          part('code', 'savedDataEditorKey', item.key),
          valueLabel,
          valuePart
        );
        const box = document.createElement('textarea');
        box.id = options.id + 'Box' + i;
        box.className = 'savedDataEditorBox';
        box.spellcheck = false;
        box.placeholder = options.emptyText;
        box.value = shownText;
        // as many lines as it holds, up to 12 (the box can be made taller)
        box.rows = Math.min(12, Math.max(1, shownText.split('\n').length));
        // the box, a JSON value's with jsonText in its corner (read with its name)
        const field = part('div', 'savedDataEditorField');
        field.append(box);
        const labels = [title.id, valueLabel.id];
        if (json) {
          const tag = part('span', 'savedDataEditorJson', options.jsonText);
          tag.id = options.id + 'Json' + i;
          field.append(tag);
          field.classList.add('savedDataEditorHasJson');
          labels.push(tag.id);
        }
        box.setAttribute('aria-labelledby', labels.join(' '));
        box.addEventListener('input', update);
        const problem = document.createElement('p');
        problem.className = 'savedDataEditorProblem';
        problem.hidden = true;
        problem.id = options.id + 'Problem' + i;
        box.setAttribute('aria-describedby', problem.id);
        valuePart.append(field, problem);
        row.append(about, pair);
        element.append(row);
        return { item, json, shownText, row, box, problem };
      });
      update();
    }
    /** @param {string} key */
    function boxOf(key) {
      return rows.find(row => row.item.key === key)?.box || null;
    }
    /* The editor's width at which every key, and every line of every box (or its placeholder),
       shows whole: its width now less the room the tightest row has to spare. */
    function neededWidth() {
      const measure = document.createElement('canvas').getContext('2d');
      if (!measure || !rows.length) return element.offsetWidth;
      /** @param {Element} shown @param {string} text */
      const textWidth = (shown, text) => {
        measure.font = getComputedStyle(shown).font;
        return Math.max(0, ...text.split('\n').map(line => measure.measureText(line).width));
      };
      let spare = Infinity;
      for (const row of rows) {
        const box = row.box,
          style = getComputedStyle(box),
          // the padding, the borders and any scroll bar beside the text
          around =
            box.offsetWidth -
            box.clientWidth +
            parseFloat(style.paddingLeft) +
            parseFloat(style.paddingRight);
        spare = Math.min(
          spare,
          box.offsetWidth - around - textWidth(box, box.value || box.placeholder)
        );
        // the key, in the same column as the box
        const key = /** @type {Element} */ (row.row.querySelector('.savedDataEditorKey'));
        spare = Math.min(spare, box.offsetWidth - textWidth(key, row.item.key));
      }
      return Math.ceil(element.offsetWidth - spare);
    }

    return { element, show, changes, invalid, boxOf, neededWidth };
  }

  return { create };
})();
