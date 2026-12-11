/* Keyboard shortcuts: the one thing a host page uses. keyboardShortcuts.create(options) runs the
   page's commands from the keys pressed, from one table of shortcuts, which also gives the text of
   each key to show beside a command (in a menu) and the list for a help page
   (keyboardShortcuts.list, which needs no page around it). Keys typed into a field are left to the
   field, but those of shortcuts meant to work everywhere; in the fields the page names, Ctrl
   shortcuts still work (a slider's arrow keys move it, Ctrl+Z still undoes). Like every module it
   is a block: it knows nothing of the page and takes everything as inputs, with no defaults.

   A key is written as on a keyboard, with its modifiers first: 'R', 'Shift+R', 'Ctrl+Shift+Z',
   'F2', 'Del', 'Backspace', 'Esc', 'Space', 'Enter', 'Tab', 'Up', 'Down', 'Left', 'Right'. Ctrl
   is Ctrl or Cmd (on a Mac), and shown as the page says (commandKeyText); a key matches only with
   exactly its modifiers (Ctrl+R is not R).

   options:
     target          the element taking the keys (the document)
     shortcuts       the table, in order; a key runs the first shortcut with that key whose run does
                     not return false. Each is { name, keys, description, run(event), release(event),
                     everywhere }: name to find it by; keys its keys, the first the one shown; the
                     description for a help page; run(event) when one of its keys is pressed, or
                     null for a shortcut only listed (one the browser carries out, Ctrl+C); run
                     returns false to let the key go on (nothing to do now) and calls
                     event.preventDefault() itself when the browser should not act; release(event)
                     when the key that ran it is let go or the page loses the keys (Space held
                     to pan), or null; everywhere
                     true for a shortcut that also works while typing in a field (Ctrl+S)
     typingFields    a CSS selector of where keys are typed, left alone ('input, textarea, select')
     commandKeyFields  a CSS selector of the typing fields where Ctrl shortcuts still work
                     ('input[type=range]'), or '' for none
     commandKeyText  how Ctrl is shown: 'Ctrl', or 'Cmd' on a Mac
     onRun(name, event)  after a shortcut ran (a page that shows or counts them)
   returns:
     textFor(name)   the first key of the shortcut `name` as shown, 'Ctrl+Z' or 'Cmd+Z' (for a
                     menu)
     list()          the table for a help page: [{ name, keys (each as shown), description }]
   keyboardShortcuts.list(shortcuts, commandKeyText): the same list from a table alone, for a page
   that only shows it (a help page). Every input is required: a missing one is an error naming it.
   It has no stylesheet. */
export const keyboardShortcuts = (() => {
  // the names written in a key, and the event.key each stands for (lowercase)
  const KEY_NAMES = {
    del: 'delete',
    esc: 'escape',
    space: ' ',
    up: 'arrowup',
    down: 'arrowdown',
    left: 'arrowleft',
    right: 'arrowright'
  };
  const MODIFIERS = ['ctrl', 'shift', 'alt'];

  /* A key as written ('Ctrl+Shift+Z') → { ctrl, shift, alt, key }, key as event.key lowercased. */
  function parseKey(written) {
    const parts = written.split('+'),
      main = parts.pop().toLowerCase(),
      modifiers = parts.map(part => part.toLowerCase());
    if (!main || modifiers.some(m => !MODIFIERS.includes(m)))
      throw new Error('Keyboard shortcuts: "' + written + '" is not a key');
    return {
      ctrl: modifiers.includes('ctrl'),
      shift: modifiers.includes('shift'),
      alt: modifiers.includes('alt'),
      key: KEY_NAMES[main] || main
    };
  }
  // a key as shown: Ctrl as the page calls it (Ctrl comes first, before any other modifier)
  const shownKey = (written, commandKeyText) => written.replace(/^Ctrl\+/, commandKeyText + '+');
  function checkShortcuts(shortcuts) {
    const needs = text => {
      throw new Error('Keyboard shortcuts need ' + text);
    };
    if (!Array.isArray(shortcuts)) needs('shortcuts, a list');
    for (const s of shortcuts) {
      const which = 'shortcut ' + (s && s.name ? '"' + s.name + '"' : 'without a name');
      if (!s || typeof s.name !== 'string' || !s.name) needs('a name for every shortcut');
      if (!Array.isArray(s.keys) || !s.keys.length || s.keys.some(k => typeof k !== 'string'))
        needs('keys for ' + which);
      s.keys.forEach(parseKey);
      if (typeof s.description !== 'string') needs('a description for ' + which);
      for (const key of ['run', 'release'])
        if (s[key] !== null && typeof s[key] !== 'function')
          needs(key + ' for ' + which + ', a function or null');
      if (typeof s.everywhere !== 'boolean') needs('everywhere for ' + which + ', true or false');
    }
  }
  function list(shortcuts, commandKeyText) {
    checkShortcuts(shortcuts);
    if (typeof commandKeyText !== 'string' || !commandKeyText)
      throw new Error('Keyboard shortcuts need commandKeyText');
    return shortcuts.map(s => ({
      name: s.name,
      keys: s.keys.map(k => shownKey(k, commandKeyText)),
      description: s.description
    }));
  }

  function create(options) {
    const needs = text => {
      throw new Error('Keyboard shortcuts need ' + text);
    };
    if (!(options.target instanceof EventTarget)) needs('target, an element or the document');
    checkShortcuts(options.shortcuts);
    if (typeof options.typingFields !== 'string' || !options.typingFields)
      needs('typingFields, a CSS selector');
    if (typeof options.commandKeyFields !== 'string')
      needs("commandKeyFields, a CSS selector or ''");
    if (typeof options.commandKeyText !== 'string' || !options.commandKeyText)
      needs("commandKeyText, 'Ctrl' or 'Cmd'");
    if (typeof options.onRun !== 'function') needs('onRun, a function');
    const shortcuts = options.shortcuts.map(s => ({ ...s, parsed: s.keys.map(parseKey) }));
    // the keys held that ran a shortcut with a release: event.key lowercased → the shortcut
    const held = new Map();

    const matches = (parsed, event) =>
      parsed.key === event.key.toLowerCase() &&
      parsed.ctrl === (event.ctrlKey || event.metaKey) &&
      parsed.shift === event.shiftKey &&
      parsed.alt === event.altKey;
    function typingIn(event, commandKey) {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !target.closest(options.typingFields)) return false;
      return !(commandKey && options.commandKeyFields && target.matches(options.commandKeyFields));
    }
    options.target.addEventListener('keydown', event => {
      const key = event.key.toLowerCase();
      if (held.has(key)) {
        // a held key repeating: still its shortcut's, run once
        event.preventDefault();
        return;
      }
      const typing = typingIn(event, event.ctrlKey || event.metaKey);
      for (const s of shortcuts) {
        if (!s.run || (typing && !s.everywhere) || !s.parsed.some(p => matches(p, event))) continue;
        if (s.run(event) === false) continue;
        if (s.release) held.set(key, s);
        options.onRun(s.name, event);
        return;
      }
    });
    options.target.addEventListener('keyup', event => {
      const key = event.key.toLowerCase(),
        s = held.get(key);
      if (!s) return;
      held.delete(key);
      s.release(event);
    });
    // the page left (another window, a dialog) with a key held: it is let go, so its key works again
    window.addEventListener('blur', event => {
      for (const s of held.values()) s.release(event);
      held.clear();
    });

    return {
      textFor(name) {
        const s = shortcuts.find(item => item.name === name);
        if (!s) throw new Error('Keyboard shortcuts: no shortcut named "' + name + '"');
        return shownKey(s.keys[0], options.commandKeyText);
      },
      list: () => list(options.shortcuts, options.commandKeyText)
    };
  }

  return { create, list };
})();
