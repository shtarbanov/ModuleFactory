/* Keyboard shortcuts: the one thing a host page uses. keyboardShortcuts.create(options) runs the
   page's commands from the keys pressed, from one table of shortcuts, which also gives the text of
   each key to show beside a command (in a menu) and the list for a help page
   (keyboardShortcuts.list, which needs no page around it). A person may change a shortcut's keys
   (setKeys, with keyboardShortcuts.keyOf(event) to read the keys pressed): a key belongs to one
   shortcut, so a key another shortcut has is refused (clashOf says whose). Keys typed into a field
   are left to the field, but those of shortcuts meant to work everywhere; in the fields the page names, Ctrl
   shortcuts still work (a slider's arrow keys move it, Ctrl+Z still undoes). Like every module it
   is a block: it knows nothing of the page and takes everything as inputs, with no defaults.

   A key is written as on a keyboard, with its modifiers first: 'R', 'Shift+R', 'Ctrl+Shift+Z',
   'F2', 'Del', 'Backspace', 'Esc', 'Space', 'Enter', 'Tab', 'Up', 'Down', 'Left', 'Right', 'Plus'
   (the + key). Ctrl is Ctrl or Cmd (on a Mac), and shown as the page says (commandKeyText); a key
   matches only with exactly its modifiers (Ctrl+R is not R).

   It listens to nothing itself: the page hands it each key (keydown, keyup), with the area of the
   page that has the keys (a keyRouter's), and it runs only the shortcuts of that
   area.

   options:
     shortcuts       the table, in order; each key in one shortcut only. Each is { name, keys,
                     description, run(event), release(event), everywhere, editable, areas }: name
                     to find it by; areas the names of the areas it works in (['sheet']), or null
                     for one that works whatever area has the keys (Ctrl+S); keys its keys, the first the one shown; the description for a help page;
                     run(event, area) when one of its keys is pressed, with the area it was handed
                     with (to act on what that area shows), or null for a shortcut only listed
                     (one the browser carries out, Ctrl+C); run returns false to let the key go on
                     to the browser (nothing to do now). Once an editable shortcut ran, the browser
                     does nothing more with its key (its keys may be any, Ctrl+R or F5 among them);
                     a shortcut not editable calls event.preventDefault() itself when the browser
                     should not act; release(event) when the key that ran it is let go
                     or the page loses the keys (Space held to pan), or null; everywhere true for a
                     shortcut that also works while typing in a field (Ctrl+S); editable false for
                     one whose keys a person may not change (one the browser carries out, or a key
                     other parts of the page also answer, Esc)
     changedKeys     keys to start with in place of the table's, { name: keys }: a person's, kept
                     from before (those keysThatFit gives), or {} for none; an error as setKeys
     typingFields    a CSS selector of where keys are typed, left alone ('input, textarea, select')
     commandKeyFields  a CSS selector of the typing fields where Ctrl shortcuts still work
                     ('input[type=range]'), or '' for none
     commandKeyText  how Ctrl is shown: 'Ctrl', or 'Cmd' on a Mac
     onRun(name, event)  after a shortcut ran (a page that shows or counts them)
   returns:
     keydown(event, area)  a key pressed while area `area` has the keys (a name, or null for none):
                     runs the shortcut it is of, if that shortcut works there
     keyup(event)    a key let go: a shortcut held by it is released
     textFor(name)   the first key of the shortcut `name` as shown, 'Ctrl+Z' or 'Cmd+Z' (for a
                     menu)
     keysOf(name)    the keys of the shortcut `name` now, as written ('Ctrl+Z')
     setKeys(changes)  gives shortcuts new keys, all at once: changes is { name: keys, … }, keys a
                     list as in the table; an error, changing nothing, for a shortcut not editable,
                     a key not written as one, or a key two shortcuts would have
     changedKeys()   the keys now that are not the table's, { name: keys } ({} when all are), to
                     keep and start with again
     resetKeys()     gives every shortcut the table's keys again
     clashOf(name, key)  the name of the other shortcut having the key `key` now, or null
     list()          the shortcuts as they are now, for a help page: [{ name, keys (each as
                     shown), description, editable }]
   keyboardShortcuts.list(shortcuts, commandKeyText): the same list from a table alone, for a page
   that only shows it (a help page). keyboardShortcuts.keyOf(event): the key a keydown event is, as
   written ('Ctrl+Shift+Z'), or null for a modifier pressed alone (to read a new key for setKeys).
   A letter or digit key is the letter or digit on it, whatever it types with Option or Shift
   ('Alt+R', not 'Alt+®'; 'Shift+1', not 'Shift+!'), in keyOf and when matching alike.
   keyboardShortcuts.keysThatFit(shortcuts, keys): which of a person's keys, kept from before
   (whatever was kept: { name: keys }, or anything else for none), still fit a table, without an
   error: { keys (those that do, for changedKeys), dropped (the names of the shortcuts whose don't:
   keys not a list of keys, a key not written as one, or one another shortcut now has), shortcuts
   (the table with the keys that fit) }. As few as it can are dropped: one shortcut's when that is
   enough, else each is kept in turn while it fits. Names not in the table, or not editable, are
   left out.
   Every input is required: a missing one is an error naming it.
   It has no stylesheet. */
// @ts-check
/** The options (above).
 * @typedef {object} KeyboardShortcutsOptions
 * @property {KeyboardShortcutsShortcut[]} shortcuts
 * @property {Record<string, string[]>} changedKeys
 * @property {string} typingFields
 * @property {string} commandKeyFields
 * @property {string} commandKeyText
 * @property {(name: string, event: KeyboardEvent) => void} onRun */
/** A shortcut of the table (above).
 * @typedef {object} KeyboardShortcutsShortcut
 * @property {string} name
 * @property {string[]} keys
 * @property {string} description
 * @property {((event: KeyboardEvent, area: string | null) => boolean | void) | null} run
 * @property {((event: Event) => void) | null} release
 * @property {boolean} everywhere
 * @property {boolean} editable
 * @property {string[] | null} areas */
/** A shortcut as listed for a help page (list).
 * @typedef {{ name: string, keys: string[], description: string, editable: boolean }} KeyboardShortcutsListed */
/** A key as written, taken apart: its modifiers and its key, as pressedKey gives it.
 * @typedef {{ ctrl: boolean, shift: boolean, alt: boolean, key: string }} KeyboardShortcutsKeyParts */
export const keyboardShortcuts = (() => {
  // the names written in a key, and the event.key each stands for (lowercase)
  /** @type {Record<string, string>} */
  const KEY_NAMES = {
    del: 'delete',
    esc: 'escape',
    space: ' ',
    up: 'arrowup',
    down: 'arrowdown',
    left: 'arrowleft',
    right: 'arrowright',
    plus: '+'
  };
  // the keys pressed alone that are no key of their own: modifiers, and keys still being composed
  const NOT_KEYS = ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Dead', 'Process'];
  NOT_KEYS.push('Unidentified', 'Fn', 'OS');
  const MODIFIERS = ['ctrl', 'shift', 'alt'];

  /* The key a keydown or keyup event is, lowercased, without its modifiers: event.key, but for a
     letter or digit key typing something else (Option+R typing ® on a Mac, Shift+1 typing !, a
     letter of another alphabet, or an accent begun) the letter or digit on the key (event.code:
     'r', '1'). */
  /** @param {KeyboardEvent} event */
  function pressedKey(event) {
    const key = event.key.toLowerCase(),
      onKey = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(event.code || '');
    // a dead key too: Option+E starting an accent on a Mac
    if (onKey && (key === 'dead' || (key.length === 1 && !/[a-z0-9]/.test(key))))
      return (onKey[1] || onKey[2]).toLowerCase();
    return key;
  }
  /* A key as written ('Ctrl+Shift+Z') → { ctrl, shift, alt, key }, key as pressedKey gives it;
     null for text that is not a key. */
  /** @param {string} written @returns {KeyboardShortcutsKeyParts | null} */
  function keyParts(written) {
    const parts = written.split('+'),
      main = /** @type {string} (split gives one part at least) */ (parts.pop()).toLowerCase(),
      modifiers = parts.map(part => part.toLowerCase());
    if (!main || modifiers.some(m => !MODIFIERS.includes(m))) return null;
    return {
      ctrl: modifiers.includes('ctrl'),
      shift: modifiers.includes('shift'),
      alt: modifiers.includes('alt'),
      key: KEY_NAMES[main] || main
    };
  }
  /* keyParts, an error for text that is not a key. */
  /** @param {string} written */
  function parseKey(written) {
    const parts = keyParts(written);
    if (!parts) throw new Error('Keyboard shortcuts: "' + written + '" is not a key');
    return parts;
  }
  // one text for a key however it is written ('ctrl+shift+z' and 'Ctrl+Shift+Z' alike)
  const keyId = (/** @type {string} */ written) => {
    const p = parseKey(written);
    return (p.ctrl ? 'c' : '') + (p.shift ? 's' : '') + (p.alt ? 'a' : '') + '+' + p.key;
  };
  /* The key a keydown event is, as written, or null for a modifier alone. */
  /** @param {KeyboardEvent} event */
  function keyOf(event) {
    const lower = pressedKey(event);
    if (NOT_KEYS.includes(event.key) && lower === event.key.toLowerCase()) return null;
    const named = Object.keys(KEY_NAMES).find(name => KEY_NAMES[name] === lower),
      main = named
        ? named[0].toUpperCase() + named.slice(1)
        : lower.length === 1
          ? lower.toUpperCase()
          : event.key;
    return (
      (event.ctrlKey || event.metaKey ? 'Ctrl+' : '') +
      (event.shiftKey ? 'Shift+' : '') +
      (event.altKey ? 'Alt+' : '') +
      main
    );
  }
  /* What is wrong with the keys of `shortcuts` (a shortcut's keys not a list of keys, a key not
     written as one, or a key two shortcuts share), or '' when nothing is. */
  /** @param {{ name: string, keys: any }[]} shortcuts keys to try, not yet checked */
  function keysProblem(shortcuts) {
    const owners = /** @type {Map<string, string>} */ (new Map());
    for (const s of shortcuts) {
      if (
        !Array.isArray(s.keys) ||
        !s.keys.length ||
        s.keys.some((/** @type {unknown} */ k) => typeof k !== 'string')
      )
        return 'the keys of "' + s.name + '" are not a list of keys';
      for (const key of s.keys) {
        if (!keyParts(key)) return '"' + key + '" is not a key';
        const id = keyId(key),
          owner = owners.get(id);
        if (owner && owner !== s.name)
          return key + ' is a key of both "' + owner + '" and "' + s.name + '"';
        owners.set(id, s.name);
      }
    }
    return '';
  }
  /* The keys two shortcuts of `shortcuts` share: an error naming the first. */
  /** @param {{ name: string, keys: string[] }[]} shortcuts */
  function checkOneShortcutEach(shortcuts) {
    const problem = keysProblem(shortcuts);
    if (problem) throw new Error('Keyboard shortcuts: ' + problem);
  }
  /* The keys of `kept` that fit `shortcuts`, and the names of those that don't (above). */
  /** @param {KeyboardShortcutsShortcut[]} shortcuts @param {any} kept as it was kept, not checked */
  function keysThatFit(shortcuts, kept) {
    checkShortcuts(shortcuts);
    const given = kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {},
      names = shortcuts.filter(s => s.editable && Object.hasOwn(given, s.name)).map(s => s.name);
    const tableWith = (/** @type {string[]} */ keep) =>
        shortcuts.map(s => (keep.includes(s.name) ? { ...s, keys: given[s.name] } : s)),
      fits = (/** @type {string[]} */ keep) => keysProblem(tableWith(keep)) === '';
    let keep = names;
    if (!fits(keep)) {
      const oneOut = names.find(name => fits(names.filter(each => each !== name)));
      if (oneOut) keep = names.filter(each => each !== oneOut);
      else {
        keep = [];
        for (const name of names) if (fits([...keep, name])) keep.push(name);
      }
    }
    return {
      keys: /** @type {Record<string, string[]>} */ (
        Object.fromEntries(keep.map(name => [name, given[name]]))
      ),
      dropped: names.filter(name => !keep.includes(name)),
      shortcuts: tableWith(keep)
    };
  }
  // a key as shown: Ctrl as the page calls it (Ctrl comes first, before any other modifier)
  const shownKey = (/** @type {string} */ written, /** @type {string} */ commandKeyText) =>
    written.replace(/^Ctrl\+/, commandKeyText + '+');
  /** @param {any} shortcuts what the host gave, checked here */
  function checkShortcuts(shortcuts) {
    const needs = (/** @type {string} */ text) => {
      throw new Error('Keyboard shortcuts need ' + text);
    };
    if (!Array.isArray(shortcuts)) needs('shortcuts, a list');
    for (const s of shortcuts) {
      const which = 'shortcut ' + (s && s.name ? '"' + s.name + '"' : 'without a name');
      if (!s || typeof s.name !== 'string' || !s.name) needs('a name for every shortcut');
      if (
        !Array.isArray(s.keys) ||
        !s.keys.length ||
        s.keys.some((/** @type {unknown} */ k) => typeof k !== 'string')
      )
        needs('keys for ' + which);
      s.keys.forEach(parseKey);
      if (typeof s.description !== 'string') needs('a description for ' + which);
      for (const key of ['run', 'release'])
        if (s[key] !== null && typeof s[key] !== 'function')
          needs(key + ' for ' + which + ', a function or null');
      if (typeof s.everywhere !== 'boolean') needs('everywhere for ' + which + ', true or false');
      if (typeof s.editable !== 'boolean') needs('editable for ' + which + ', true or false');
      if (
        s.areas !== null &&
        !(
          Array.isArray(s.areas) &&
          s.areas.every((/** @type {unknown} */ a) => typeof a === 'string')
        )
      )
        needs('areas for ' + which + ', a list of area names or null');
    }
    checkOneShortcutEach(shortcuts);
  }
  /** @param {KeyboardShortcutsShortcut[]} shortcuts @param {string} commandKeyText @returns {KeyboardShortcutsListed[]} */
  function list(shortcuts, commandKeyText) {
    checkShortcuts(shortcuts);
    if (typeof commandKeyText !== 'string' || !commandKeyText)
      throw new Error('Keyboard shortcuts need commandKeyText');
    return shortcuts.map(s => ({
      name: s.name,
      keys: s.keys.map(k => shownKey(k, commandKeyText)),
      description: s.description,
      editable: s.editable
    }));
  }

  /** @param {KeyboardShortcutsOptions} options */
  function create(options) {
    const needs = (/** @type {string} */ text) => {
      throw new Error('Keyboard shortcuts need ' + text);
    };
    checkShortcuts(options.shortcuts);
    if (!options.changedKeys || typeof options.changedKeys !== 'object')
      needs('changedKeys, { name: keys }');
    if (typeof options.typingFields !== 'string' || !options.typingFields)
      needs('typingFields, a CSS selector');
    if (typeof options.commandKeyFields !== 'string')
      needs("commandKeyFields, a CSS selector or ''");
    if (typeof options.commandKeyText !== 'string' || !options.commandKeyText)
      needs("commandKeyText, 'Ctrl' or 'Cmd'");
    if (typeof options.onRun !== 'function') needs('onRun, a function');
    // each shortcut with its keys now (keys and parsed), which setKeys changes, and the table's
    const shortcuts = options.shortcuts.map(s => ({
      ...s,
      keys: [...s.keys],
      tableKeys: [...s.keys],
      parsed: s.keys.map(parseKey)
    }));
    const shortcutNamed = (/** @type {string} */ name) => {
      const s = shortcuts.find(item => item.name === name);
      if (!s) throw new Error('Keyboard shortcuts: no shortcut named "' + name + '"');
      return s;
    };
    // the keys held that ran a shortcut with a release: pressedKey → the shortcut
    const held = /** @type {Map<string, (typeof shortcuts)[number]>} */ (new Map());

    const matches = (
      /** @type {KeyboardShortcutsKeyParts} */ parsed,
      /** @type {KeyboardEvent} */ event
    ) =>
      parsed.key === pressedKey(event) &&
      parsed.ctrl === (event.ctrlKey || event.metaKey) &&
      parsed.shift === event.shiftKey &&
      parsed.alt === event.altKey;
    /** @param {KeyboardEvent} event @param {boolean} commandKey */
    function typingIn(event, commandKey) {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !target.closest(options.typingFields)) return false;
      return !(commandKey && options.commandKeyFields && target.matches(options.commandKeyFields));
    }
    /** @param {KeyboardEvent} event @param {string | null} area */
    function keydown(event, area) {
      const key = pressedKey(event);
      if (held.has(key)) {
        // a held key repeating: still its shortcut's, run once
        event.preventDefault();
        return;
      }
      const typing = typingIn(event, event.ctrlKey || event.metaKey);
      for (const s of shortcuts) {
        if (!s.run || (typing && !s.everywhere) || !s.parsed.some(p => matches(p, event))) continue;
        if (s.areas && !(area !== null && s.areas.includes(area))) continue;
        if (s.run(event, area) === false) continue;
        if (s.editable) event.preventDefault();
        if (s.release) held.set(key, s);
        options.onRun(s.name, event);
        return;
      }
    }
    /** @param {KeyboardEvent} event */
    function keyup(event) {
      const key = pressedKey(event),
        s = held.get(key);
      if (!s) return;
      held.delete(key);
      // held only with a release
      s.release?.(event);
    }
    // the page left (another window, a dialog) with a key held: it is let go, so its key works again
    window.addEventListener('blur', event => {
      for (const s of held.values()) s.release?.(event);
      held.clear();
    });

    /** @param {Record<string, string[]>} changes */
    function setKeys(changes) {
      const changed = shortcuts.map(s => {
        if (!Object.hasOwn(changes, s.name)) return s;
        const keys = changes[s.name];
        if (!s.editable)
          throw new Error('Keyboard shortcuts: the keys of "' + s.name + '" are not editable');
        if (!Array.isArray(keys) || !keys.length || keys.some(k => typeof k !== 'string'))
          throw new Error('Keyboard shortcuts: keys for "' + s.name + '" are a list of keys');
        keys.forEach(parseKey);
        return { ...s, keys: [...keys] };
      });
      for (const name of Object.keys(changes)) shortcutNamed(name);
      checkOneShortcutEach(changed);
      changed.forEach((s, i) => {
        shortcuts[i].keys = s.keys;
        shortcuts[i].parsed = s.keys.map(parseKey);
      });
    }
    setKeys(options.changedKeys);

    return {
      keydown,
      keyup,
      textFor: (/** @type {string} */ name) =>
        shownKey(shortcutNamed(name).keys[0], options.commandKeyText),
      keysOf: (/** @type {string} */ name) => [...shortcutNamed(name).keys],
      setKeys,
      /** @param {string} name @param {string} key */
      clashOf(name, key) {
        shortcutNamed(name);
        const id = keyId(key),
          other = shortcuts.find(s => s.name !== name && s.keys.some(k => keyId(k) === id));
        return other ? other.name : null;
      },
      changedKeys: () =>
        /** @type {Record<string, string[]>} */ (
          Object.fromEntries(
            shortcuts
              .filter(s => s.keys.join() !== s.tableKeys.join())
              .map(s => [s.name, [...s.keys]])
          )
        ),
      resetKeys: () =>
        setKeys(
          Object.fromEntries(shortcuts.filter(s => s.editable).map(s => [s.name, s.tableKeys]))
        ),
      list: () => list(shortcuts, options.commandKeyText)
    };
  }

  return { create, list, keyOf, keysThatFit };
})();
