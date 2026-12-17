/* Saved data editor: the one thing a host page uses. savedDataEditor.create(options) makes a list
   of saved items (what a page keeps in the browser, say), each its title, its key and its value in
   a text box to read and change. A value that is JSON (an object or a list) is shown laid out on
   lines, and must still be JSON when changed; any value starting with { or [ must be too. An empty
   box means the item is not saved (its placeholder says so). A changed item is marked, and one
   that is not valid JSON shows why under its box. The editor saves nothing itself: the host reads
   changes() and decides. Like every module it is a block: it knows nothing of the page and takes
   everything as inputs, with no defaults.

   options:
     id               the editor element's id
     parent           the element it is put in
     colors           text, mutedText (a key, the placeholder), line (a box's border),
                      fieldBackground (a box), accent (a changed box's border, a focused one's),
                      danger (a box that is not valid JSON, and why); any CSS colors
     font             the titles' CSS font, for example '14px/1.45 system-ui, sans-serif'
     codeFont         the keys' and the boxes' CSS font, for example '12px/1.4 ui-monospace, monospace'
     emptyText        the placeholder of an empty box (an item not saved)
     changedText      the mark beside a changed item's title
     invalidText(error)  what is shown under a box that is not valid JSON, from the parse error's
                      message
     onChange(count, invalid)  after any typing: how many items differ from what was shown, and
                      whether any of those is not valid JSON
   returns:
     element          the editor element
     show(items)      shows the items in order, none changed: [{ key, title, value }], value the
                      saved text, or null when it is not saved
     changes()        the items changed, in order: [{ key, value }], value the text to save
                      (JSON written compact, as it was saved) or null to remove it; only when
                      invalid() is empty
     invalid()        the keys of the changed items that are not valid JSON
     boxOf(key)       an item's text box (to focus it), or null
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
 * @property {string} emptyText
 * @property {string} changedText
 * @property {(error: string) => string} invalidText
 * @property {(count: number, invalid: boolean) => void} onChange */
/** An item (show).
 * @typedef {{ key: string, title: string, value: string | null }} SavedDataItem */
/** A change (changes).
 * @typedef {{ key: string, value: string | null }} SavedDataChange */
export const savedDataEditor = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A saved data editor needs ' + name);
    };
    for (const key of ['id', 'font', 'codeFont', 'emptyText', 'changedText'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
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
      'code-font': options.codeFont
    }))
      element.style.setProperty(
        '--savedDataEditor-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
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
        const label = document.createElement('label');
        label.className = 'savedDataEditorLabel';
        label.htmlFor = options.id + 'Box' + i;
        const title = document.createElement('span');
        title.className = 'savedDataEditorTitle';
        title.textContent = item.title;
        const mark = document.createElement('span');
        mark.className = 'savedDataEditorMark';
        mark.textContent = options.changedText;
        const key = document.createElement('code');
        key.className = 'savedDataEditorKey';
        key.textContent = item.key;
        label.append(title, mark, key);
        const box = document.createElement('textarea');
        box.id = options.id + 'Box' + i;
        box.className = 'savedDataEditorBox';
        box.spellcheck = false;
        box.placeholder = options.emptyText;
        box.value = shownText;
        // as many lines as it holds, up to 12 (the box can be made taller)
        box.rows = Math.min(12, Math.max(1, shownText.split('\n').length));
        box.addEventListener('input', update);
        const problem = document.createElement('p');
        problem.className = 'savedDataEditorProblem';
        problem.hidden = true;
        problem.id = options.id + 'Problem' + i;
        box.setAttribute('aria-describedby', problem.id);
        row.append(label, box, problem);
        element.append(row);
        return { item, json, shownText, row, box, problem };
      });
      update();
    }
    /** @param {string} key */
    function boxOf(key) {
      return rows.find(row => row.item.key === key)?.box || null;
    }

    return { element, show, changes, invalid, boxOf };
  }

  return { create };
})();
