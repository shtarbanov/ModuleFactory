/* A sample of keyboard shortcuts (keyboardShortcuts/): R and Shift+R turn the square, holding B
   marks it while held, Ctrl+K (Cmd+K on a Mac) puts it back. Typed into the text field, R and B
   are only letters, but Ctrl+K still works there. The table under it is the module's list, and a
   line says which shortcut ran. Pressing a key in the list waits for a new key for that shortcut
   (Esc: keep it); a key another shortcut has is refused, the line saying whose. */
// @ts-check
import { keyboardShortcuts } from '../keyboardShortcuts/keyboardShortcuts.js';
import { $ } from './pageHelpers.js';
export const sampleSquare = $('sampleShortcutSquare');
export let sampleTurn = 0;
export const turnSampleSquare = (/** @type {number} */ by) => {
  sampleTurn += by;
  sampleSquare.style.transform = 'rotate(' + sampleTurn + 'deg)';
};
export const resetSampleSquare = () => turnSampleSquare(-sampleTurn);
export const SAMPLE_SHORTCUTS = [
  {
    name: 'turnRight',
    keys: ['R'],
    description: 'Turn the square right',
    run: () => turnSampleSquare(90),
    release: null,
    everywhere: false,
    editable: true,
    areas: null
  },
  {
    name: 'turnLeft',
    keys: ['Shift+R'],
    description: 'Turn the square left',
    run: () => turnSampleSquare(-90),
    release: null,
    everywhere: false,
    editable: true,
    areas: null
  },
  {
    name: 'mark',
    keys: ['B'],
    description: 'Mark the square while held',
    run: () => sampleSquare.classList.add('marked'),
    release: () => sampleSquare.classList.remove('marked'),
    everywhere: false,
    editable: true,
    areas: null
  },
  {
    name: 'reset',
    keys: ['Ctrl+K'],
    description: 'Put the square back, also while typing',
    run: () => resetSampleSquare(),
    release: null,
    everywhere: true,
    editable: true,
    areas: null
  }
];
export const sampleOnMac = /Mac|iPhone|iPad/.test(navigator.platform);
export const sampleShortcuts = keyboardShortcuts.create({
  shortcuts: SAMPLE_SHORTCUTS,
  changedKeys: {},
  typingFields: 'input, textarea, select',
  commandKeyFields: 'input[type=range]',
  commandKeyText: sampleOnMac ? 'Cmd' : 'Ctrl',
  onRun: name => {
    $('keyboardShortcutsOutput').textContent =
      'Ran ' + name + ' (' + sampleShortcuts.textFor(name) + ')';
  }
});
// the page hands it every key (the sample has one area, so its shortcuts work anywhere: null)
document.addEventListener('keydown', event => sampleShortcuts.keydown(event, null));
document.addEventListener('keyup', event => sampleShortcuts.keyup(event));
/* Fills the list: each shortcut's keys, a button that waits for a new key. */
function showSampleList() {
  $('sampleShortcutList').innerHTML = sampleShortcuts
    .list()
    .map(
      shortcut =>
        '<tr><td><button type="button" data-name="' +
        shortcut.name +
        '">' +
        shortcut.keys.map(key => '<kbd>' + key + '</kbd>').join(' or ') +
        '</button></td><td>' +
        shortcut.description +
        '</td></tr>'
    )
    .join('');
}
showSampleList();
// the shortcut waiting for a new key, or null
/** @type {string | null} */
let sampleWaiting = null;
$('sampleShortcutList').addEventListener('click', event => {
  const button = /** @type {Element} */ (event.target).closest('button');
  if (!button) return;
  sampleWaiting = button.getAttribute('data-name');
  button.textContent = 'Press a key…';
});
window.addEventListener(
  'keydown',
  event => {
    if (!sampleWaiting) return;
    event.preventDefault();
    event.stopPropagation();
    const key = keyboardShortcuts.keyOf(event);
    if (!key) return;
    const name = sampleWaiting,
      clash = key === 'Esc' ? null : sampleShortcuts.clashOf(name, key);
    sampleWaiting = null;
    if (clash) $('keyboardShortcutsOutput').textContent = key + ' is ' + clash + "'s key";
    else if (key !== 'Esc') sampleShortcuts.setKeys({ [name]: [key] });
    showSampleList();
  },
  true
);
