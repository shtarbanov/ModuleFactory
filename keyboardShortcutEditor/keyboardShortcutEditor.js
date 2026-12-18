/* Keyboard shortcut editor: the one thing a host page uses. keyboardShortcutEditor.create(options)
   makes a list of keyboard shortcuts to change: each group in a box under its heading, each
   shortcut a row (every other one shaded) of its keys one under another, its command's icon, its
   description and, once changed, a button putting back the keys it came with; under the list a
   line saying what to do or why a key was refused, and Reset all (disabled while nothing is
   changed). Pressing a key of an editable shortcut waits for a new one: the next keys pressed
   (read by keyOf; a modifier alone is not a key) become it, unless another shortcut has them
   (clashOf), which the line says while it still waits; Esc keeps the key it had, as a press
   elsewhere does. While a key waits, the keys pressed go to it alone, before anything else on the
   page hears them, and so does the key let go after them. The editor changes no keys itself: it
   tells the host (onChange, onResetAll), which gives them and shows the list again (show). Like
   every module it is a block: it knows nothing of the page and takes everything as inputs, with
   no defaults.

   A key is written as the host's shortcuts write it ('Ctrl+Shift+Z'), and shown with Ctrl as
   commandKeyText ('Cmd+Shift+Z' on a Mac).

   options:
     id              the editor element's id
     parent          the element it is put in
     hintAttribute   the attribute hints are put in, for the page's hints (data-tooltip)
     colors          text, mutedText (headings, keys that can't be changed, the line under the
                     list, a reset button), line (borders), surface (a key's and Reset all's
                     background), stripe (every other row), hover (a reset button pointed at),
                     accent (a key pointed at, focused or waiting); any CSS colors
     font            the descriptions' CSS font, for example '13px/1.35 system-ui, sans-serif'
     headingFont     the groups' headings' CSS font
     keyFont         the keys' CSS font
     noteFont        the line under the list's CSS font
     buttonFont      Reset all's CSS font
     keyColumnWidth  pixels the keys' column takes in every box (the widest keys'), so the columns
                     line up from box to box
     descriptionWidth  the most pixels a description takes before it wraps
     noteWidth       the most pixels the line under the list takes before it wraps
     commandKeyText  how Ctrl is shown: 'Ctrl', or 'Cmd' on a Mac
     resetIcon       SVG markup of a reset button's icon
     texts           what the editor says, each a text or a function giving one:
                       waitingKey      a key waiting for a new one, for example 'Press keys…'
                       changeHint      a key's hint, for example 'Click to change this key'
                       resetHint(keys)  a reset button's hint, keys the keys it puts back as
                                       shown, joined with commas
                       resetLabel(description, keys)  a reset button's accessible name
                       resetAll        Reset all's text
                       resetAllHint    Reset all's hint
                       waitingNote(description, key)  the line while a key waits, key the one it
                                       keeps on Esc, as shown
                       clashNote(key, description)  the line when the keys pressed are another
                                       shortcut's (description), key as shown
                       resetClashNote(key, description)  the line when a reset would take a key
                                       another shortcut has now
     keyOf(event)    the key a keydown event is, as written, or null for a modifier pressed alone
     clashOf(name, key)  the description of the other shortcut having the key `key` now, or null
     onChange(name, keys)  a person gave the shortcut `name` these keys (a key changed, the same
                     key twice kept once, or the keys it came with put back)
     onResetAll()    a person pressed Reset all
   returns:
     element         the editor element
     show(groups)    shows these groups, in order, keeping the focus on the button it was on:
                     [{ heading, shortcuts }], each shortcut { name, description, icon, keys,
                     originalKeys, editable, fixedKeyHints }: icon SVG markup or ''; keys its keys
                     now and originalKeys those it came with, as written; editable false for one
                     whose keys are only shown, each with its hint in fixedKeyHints (as many as its
                     keys; [] for an editable one). A shortcut is changed when editable and its
                     keys are not its originalKeys
     stopWaiting()   stops waiting for a key, the key kept, and empties the line under the list
                     (the host calls it when it shows or hides the editor)
     isWaiting()     whether a key waits for a new one
   Every input is required: a missing one is an error naming it.
   Its stylesheet is keyboardShortcutEditor/keyboardShortcutEditor.css. */
// @ts-check
/** The options (above).
 * @typedef {object} KeyboardShortcutEditorOptions
 * @property {string} id
 * @property {Element} parent
 * @property {string} hintAttribute
 * @property {{ text: string, mutedText: string, line: string, surface: string, stripe: string, hover: string, accent: string }} colors
 * @property {string} font
 * @property {string} headingFont
 * @property {string} keyFont
 * @property {string} noteFont
 * @property {string} buttonFont
 * @property {number} keyColumnWidth
 * @property {number} descriptionWidth
 * @property {number} noteWidth
 * @property {string} commandKeyText
 * @property {string} resetIcon
 * @property {KeyboardShortcutEditorTexts} texts
 * @property {(event: KeyboardEvent) => string | null} keyOf
 * @property {(name: string, key: string) => string | null} clashOf
 * @property {(name: string, keys: string[]) => void} onChange
 * @property {() => void} onResetAll */
/** What the editor says (texts, above).
 * @typedef {object} KeyboardShortcutEditorTexts
 * @property {string} waitingKey
 * @property {string} changeHint
 * @property {(keys: string) => string} resetHint
 * @property {(description: string, keys: string) => string} resetLabel
 * @property {string} resetAll
 * @property {string} resetAllHint
 * @property {(description: string, key: string) => string} waitingNote
 * @property {(key: string, description: string) => string} clashNote
 * @property {(key: string, description: string) => string} resetClashNote */
/** A shortcut shown (show, above).
 * @typedef {object} KeyboardShortcutEditorShortcut
 * @property {string} name
 * @property {string} description
 * @property {string} icon
 * @property {string[]} keys
 * @property {string[]} originalKeys
 * @property {boolean} editable
 * @property {string[]} fixedKeyHints */
/** A group shown (show, above).
 * @typedef {{ heading: string, shortcuts: KeyboardShortcutEditorShortcut[] }} KeyboardShortcutEditorGroup */
export const keyboardShortcutEditor = (() => {
  const COLORS = ['text', 'mutedText', 'line', 'surface', 'stripe', 'hover', 'accent'];
  const TEXTS = ['waitingKey', 'changeHint', 'resetAll', 'resetAllHint'];
  const TEXT_FUNCTIONS = ['resetHint', 'resetLabel', 'waitingNote', 'clashNote', 'resetClashNote'];

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A keyboard shortcut editor needs ' + name);
    };
    for (const key of [
      'id',
      'hintAttribute',
      'font',
      'headingFont',
      'keyFont',
      'noteFont',
      'buttonFont',
      'commandKeyText',
      'resetIcon'
    ])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of ['keyColumnWidth', 'descriptionWidth', 'noteWidth'])
      if (!(options[key] > 0)) needs(key + ', in pixels');
    for (const key of COLORS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (!options.texts) needs('texts');
    for (const key of TEXTS)
      if (!(typeof options.texts[key] === 'string' && options.texts[key]))
        needs('texts.' + key + ', a text');
    for (const key of TEXT_FUNCTIONS)
      if (typeof options.texts[key] !== 'function') needs('texts.' + key + ', a function');
    for (const key of ['keyOf', 'clashOf', 'onChange', 'onResetAll'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  /** @param {any} groups what the host gave show, checked here */
  function checkGroups(groups) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A keyboard shortcut editor shows groups, ' + name);
    };
    if (!Array.isArray(groups)) needs('in a list');
    for (const group of groups) {
      if (typeof group.heading !== 'string') needs('each with a heading, a text');
      if (!Array.isArray(group.shortcuts)) needs('each with its shortcuts in a list');
      for (const s of group.shortcuts) {
        for (const key of ['name', 'description', 'icon'])
          if (typeof s[key] !== 'string') needs('each shortcut with ' + key + ', a text');
        for (const key of ['keys', 'originalKeys', 'fixedKeyHints'])
          if (!Array.isArray(s[key])) needs('each shortcut with ' + key + ', a list');
        if (typeof s.editable !== 'boolean') needs('each shortcut with editable, true or false');
        if (!s.editable && s.fixedKeyHints.length !== s.keys.length)
          needs('each shortcut not editable with a hint for each key');
      }
    }
  }

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeText = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"']/g, ch => ENTITIES[ch]);

  /** @param {KeyboardShortcutEditorOptions} options */
  function create(options) {
    checkInputs(options);
    const { texts } = options;
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'keyboardShortcutEditor';
    for (const [name, value] of Object.entries({
      ...options.colors,
      font: options.font,
      headingFont: options.headingFont,
      keyFont: options.keyFont,
      noteFont: options.noteFont,
      buttonFont: options.buttonFont,
      keyColumnWidth: options.keyColumnWidth + 'px',
      descriptionWidth: options.descriptionWidth + 'px',
      noteWidth: options.noteWidth + 'px'
    }))
      element.style.setProperty('--keyboardShortcutEditor-' + name, value);
    element.innerHTML =
      '<div class="keyboardShortcutEditorList"></div>' +
      '<p class="keyboardShortcutEditorNote" aria-live="polite"></p>' +
      '<button type="button" class="keyboardShortcutEditorResetAll" data-focus="resetAll"' +
      hint(texts.resetAllHint) +
      '>' +
      escapeText(texts.resetAll) +
      '</button>';
    options.parent.append(element);
    const list = /** @type {HTMLElement} */ (element.querySelector('.keyboardShortcutEditorList'));
    const note = /** @type {HTMLElement} */ (element.querySelector('.keyboardShortcutEditorNote'));
    const resetAllButton = /** @type {HTMLButtonElement} */ (
      element.querySelector('.keyboardShortcutEditorResetAll')
    );

    function hint(/** @type {string} */ text) {
      return text ? ' ' + options.hintAttribute + '="' + escapeText(text) + '"' : '';
    }
    /* A key as written, as shown ('Cmd+Z' on a Mac). */
    const shown = (/** @type {string} */ key) =>
      key.replace(/^Ctrl\+/, options.commandKeyText + '+');
    const isChanged = (/** @type {KeyboardShortcutEditorShortcut} */ s) =>
      s.editable && s.keys.join() !== s.originalKeys.join();

    /** @type {KeyboardShortcutEditorGroup[]} */
    let groups = [];
    /* The key waiting for a new one: { name, index } (its shortcut and which of its keys), or null. */
    /** @type {{ name: string, index: number } | null} */
    let waiting = null;
    const shortcutNamed = (/** @type {string} */ name) =>
      /** @type {KeyboardShortcutEditorShortcut} (a shortcut shown) */ (
        groups.flatMap(group => group.shortcuts).find(s => s.name === name)
      );

    const say = (/** @type {string} */ text) => (note.textContent = text);

    /* Fills the list, the key waiting marked; the focus stays on the button it was on. */
    function fill() {
      const focused = document.activeElement,
        focusedAt = element.contains(focused) ? focused?.getAttribute('data-focus') : null;
      /** @type {(s: KeyboardShortcutEditorShortcut, key: string, index: number) => string} */
      const keyButton = (s, key, index) => {
        const isWaiting = waiting && waiting.name === s.name && waiting.index === index;
        return (
          '<button type="button" class="keyboardShortcutEditorKey' +
          (isWaiting ? ' waiting' : '') +
          '" data-name="' +
          escapeText(s.name) +
          '" data-index="' +
          index +
          '" data-focus="key ' +
          escapeText(s.name) +
          ' ' +
          index +
          '" aria-label="' +
          escapeText(s.description + ': ' + shown(key)) +
          '"' +
          hint(texts.changeHint) +
          '>' +
          escapeText(isWaiting ? texts.waitingKey : shown(key)) +
          '</button>'
        );
      };
      /** @type {(s: KeyboardShortcutEditorShortcut, striped: boolean) => string} */
      const row = (s, striped) => {
        const originalKeys = s.originalKeys.map(shown).join(', ');
        return (
          '<tr data-name="' +
          escapeText(s.name) +
          '"' +
          (striped ? ' class="striped"' : '') +
          '><td class="keyboardShortcutEditorKeys">' +
          s.keys
            .map(
              (key, i) =>
                '<div>' +
                (s.editable
                  ? keyButton(s, key, i)
                  : '<kbd' + hint(s.fixedKeyHints[i]) + '>' + escapeText(shown(key)) + '</kbd>') +
                // two keys: one under the other, a comma after the first
                (i < s.keys.length - 1
                  ? '<span class="keyboardShortcutEditorComma">,</span>'
                  : '') +
                '</div>'
            )
            .join('') +
          '</td><td class="keyboardShortcutEditorIcon">' +
          s.icon +
          '</td><td class="keyboardShortcutEditorDescription">' +
          escapeText(s.description) +
          '</td><td>' +
          (isChanged(s)
            ? '<button type="button" class="keyboardShortcutEditorReset" data-name="' +
              escapeText(s.name) +
              '" data-focus="reset ' +
              escapeText(s.name) +
              '" aria-label="' +
              escapeText(texts.resetLabel(s.description, originalKeys)) +
              '"' +
              hint(texts.resetHint(originalKeys)) +
              '>' +
              options.resetIcon +
              '</button>'
            : '') +
          '</td></tr>'
        );
      };
      list.innerHTML = groups
        .map(
          group =>
            '<div class="keyboardShortcutEditorGroup"><table><tbody>' +
            '<tr class="keyboardShortcutEditorHeading"><th colspan="4">' +
            escapeText(group.heading) +
            '</th></tr>' +
            group.shortcuts.map((s, i) => row(s, i % 2 === 1)).join('') +
            '</tbody></table></div>'
        )
        .join('');
      resetAllButton.disabled = !groups.some(group => group.shortcuts.some(isChanged));
      if (focusedAt)
        /** @type {HTMLElement | null} */ (
          element.querySelector('[data-focus="' + focusedAt + '"]')
        )?.focus();
    }

    /** @param {KeyboardShortcutEditorGroup[]} newGroups */
    function show(newGroups) {
      checkGroups(newGroups);
      groups = newGroups;
      // a key waiting stays waiting only while its shortcut still has it
      const waited =
        waiting && groups.flatMap(group => group.shortcuts).find(s => s.name === waiting?.name);
      if (waiting && !(waited && waited.editable && waited.keys.length > waiting.index))
        waiting = null;
      fill();
    }

    /* Starts waiting for a new key for key `index` of the shortcut `name`. */
    function waitForKey(/** @type {string} */ name, /** @type {number} */ index) {
      waiting = { name, index };
      fill();
      const s = shortcutNamed(name);
      say(texts.waitingNote(s.description, shown(s.keys[index])));
    }
    function stopWaiting() {
      const wasWaiting = waiting !== null;
      waiting = null;
      if (wasWaiting) fill();
      say('');
    }

    /* The keys pressed while a key waits: they become it, unless another shortcut has them. */
    function takeKey(/** @type {string} */ key) {
      if (!waiting) return;
      const { name, index } = waiting,
        clash = options.clashOf(name, key);
      if (clash) {
        say(texts.clashNote(shown(key), clash));
        return;
      }
      const keys = [...shortcutNamed(name).keys];
      keys[index] = key;
      waiting = null;
      say('');
      // the same key twice in one shortcut is once
      options.onChange(
        name,
        keys.filter((each, i) => keys.indexOf(each) === i)
      );
    }

    /* Puts back the keys the shortcut `name` came with, unless another shortcut has one of them. */
    function reset(/** @type {string} */ name) {
      const keys = shortcutNamed(name).originalKeys;
      for (const key of keys) {
        const owner = options.clashOf(name, key);
        if (owner) {
          say(texts.resetClashNote(shown(key), owner));
          return;
        }
      }
      say('');
      options.onChange(name, [...keys]);
    }

    element.addEventListener('click', event => {
      const button = /** @type {Element} */ (event.target).closest('button');
      if (!button) {
        fill();
        say('');
        return;
      }
      const name = button.getAttribute('data-name');
      if (button.classList.contains('keyboardShortcutEditorKey') && name)
        waitForKey(name, Number(button.getAttribute('data-index')));
      else if (button.classList.contains('keyboardShortcutEditorReset') && name) reset(name);
      else if (button === resetAllButton) {
        waiting = null;
        say('');
        options.onResetAll();
      }
    });
    // while a key waits, the keys pressed are the new key's alone (before anything else hears
    // them), and the key let go after them too (Space would press the focused button again)
    let swallowKeyUp = false;
    window.addEventListener(
      'keydown',
      event => {
        if (!waiting) return;
        event.preventDefault();
        event.stopPropagation();
        const key = options.keyOf(event);
        if (!key) return;
        swallowKeyUp = true;
        if (key === 'Esc') stopWaiting();
        else takeKey(key);
      },
      true
    );
    window.addEventListener(
      'keyup',
      event => {
        if (!swallowKeyUp) return;
        swallowKeyUp = false;
        event.preventDefault();
        event.stopPropagation();
      },
      true
    );
    // a press anywhere but on the key waiting keeps its key; in the editor, the list is filled
    // again by the click (filled now, the button pressed would be gone before its click)
    window.addEventListener(
      'pointerdown',
      event => {
        if (!waiting) return;
        const target = /** @type {Element} */ (event.target);
        if (target.closest?.('.keyboardShortcutEditorKey.waiting')) return;
        if (element.contains(target)) waiting = null;
        else stopWaiting();
      },
      true
    );

    return { element, show, stopWaiting, isWaiting: () => waiting !== null };
  }

  return { create };
})();
