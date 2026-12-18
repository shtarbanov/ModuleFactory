/* A sample keyboard shortcut editor (keyboardShortcutEditor/): two groups of made-up shortcuts,
   their keys kept here (no keys run anything). Press a key to change it: a key another shortcut has
   is refused, the line under the list saying whose; Esc keeps it. A changed shortcut has a button
   putting its keys back, and Reset all puts back every one. The Escape row's key can't be changed.
   Every change is told below it. Keys are read with keyboardShortcuts.keyOf (keyboardShortcuts/). */
// @ts-check
import { keyboardShortcutEditor } from '../keyboardShortcutEditor/keyboardShortcutEditor.js';
import { keyboardShortcuts } from '../keyboardShortcuts/keyboardShortcuts.js';
import { $, icon } from './pageHelpers.js';
/** @import { KeyboardShortcutEditorGroup } from '../keyboardShortcutEditor/keyboardShortcutEditor.js' */
export const SAMPLE_EDITOR_SHORTCUTS = [
  {
    group: 'Files',
    name: 'save',
    description: 'Save',
    icon: icon('<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>'),
    keys: ['Ctrl+S'],
    editable: true
  },
  {
    group: 'Files',
    name: 'open',
    description: 'Open a file',
    icon: icon('<path d="M3 7h6l2 2h10v10H3z"/>'),
    keys: ['Ctrl+O'],
    editable: true
  },
  {
    group: 'Editing',
    name: 'undo',
    description: 'Undo',
    icon: icon('<path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    keys: ['Ctrl+Z'],
    editable: true
  },
  {
    group: 'Editing',
    name: 'redo',
    description: 'Redo',
    icon: icon('<path d="m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"/>'),
    keys: ['Ctrl+Y', 'Ctrl+Shift+Z'],
    editable: true
  },
  {
    group: 'Editing',
    name: 'cancel',
    description: 'Cancel, close a menu',
    icon: '',
    keys: ['Esc'],
    editable: false
  }
];
/* Each shortcut's keys now, by name. */
/** @type {Record<string, string[]>} */
export let sampleEditorKeys = {};
export const resetSampleEditorKeys = () =>
  (sampleEditorKeys = Object.fromEntries(SAMPLE_EDITOR_SHORTCUTS.map(s => [s.name, s.keys])));
resetSampleEditorKeys();
/* The groups, as the editor shows them. */
export function sampleEditorGroups() {
  /** @type {KeyboardShortcutEditorGroup[]} */
  const groups = [];
  for (const s of SAMPLE_EDITOR_SHORTCUTS) {
    const shortcut = {
      name: s.name,
      description: s.description,
      icon: s.icon,
      keys: sampleEditorKeys[s.name],
      originalKeys: s.keys,
      editable: s.editable,
      fixedKeyHints: s.editable ? [] : s.keys.map(key => key + " can't be changed")
    };
    const group = groups.find(each => each.heading === s.group);
    if (group) group.shortcuts.push(shortcut);
    else groups.push({ heading: s.group, shortcuts: [shortcut] });
  }
  return groups;
}
export const sampleEditorSaid = (/** @type {string} */ text) =>
  ($('keyboardShortcutEditorOutput').textContent = text);
export const sampleKeyboardShortcutEditor = keyboardShortcutEditor.create({
  id: 'sampleKeyboardShortcutEditor',
  parent: $('sampleKeyboardShortcutEditorArea'),
  hintAttribute: 'title',
  colors: {
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    line: 'var(--line)',
    surface: 'var(--bg)',
    stripe: 'var(--panel)',
    hover: 'var(--panel)',
    accent: 'var(--accent)'
  },
  font: '13px/1.35 system-ui, sans-serif',
  headingFont: '600 12px system-ui, sans-serif',
  keyFont: '12px system-ui, sans-serif',
  noteFont: '12px/1.35 system-ui, sans-serif',
  buttonFont: '500 13px system-ui, sans-serif',
  keyColumnWidth: 104,
  descriptionWidth: 230,
  noteWidth: 300,
  commandKeyText: /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl',
  resetIcon: icon('<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/>'),
  texts: {
    waitingKey: 'Press keys…',
    changeHint: 'Click to change this key',
    resetHint: keys => 'Back to ' + keys,
    resetLabel: (description, keys) => description + ': back to ' + keys,
    resetAll: 'Reset all',
    resetAllHint: 'Every shortcut back to the keys it came with',
    waitingNote: (description, key) =>
      'Press the new key for ' + description + '. Esc: keep ' + key,
    clashNote: (key, description) => key + ' is already ' + description + '. Press another, or Esc',
    resetClashNote: (key, description) =>
      key + ' belongs to ' + description + ' now: change that one first'
  },
  keyOf: event => keyboardShortcuts.keyOf(event),
  clashOf(name, key) {
    const owner = SAMPLE_EDITOR_SHORTCUTS.find(
      s => s.name !== name && sampleEditorKeys[s.name].includes(key)
    );
    return owner ? owner.description : null;
  },
  onChange(name, keys) {
    sampleEditorKeys[name] = keys;
    sampleKeyboardShortcutEditor.show(sampleEditorGroups());
    sampleEditorSaid(name + ': ' + keys.join(', '));
  },
  onResetAll() {
    resetSampleEditorKeys();
    sampleKeyboardShortcutEditor.show(sampleEditorGroups());
    sampleEditorSaid('Every shortcut put back');
  }
});
sampleKeyboardShortcutEditor.show(sampleEditorGroups());
