/* A sample of keyboard shortcuts (keyboardShortcuts/): R and Shift+R turn the square, holding B
   marks it while held, Ctrl+K (Cmd+K on a Mac) puts it back. Typed into the text field, R and B
   are only letters, but Ctrl+K still works there. The table under it is the module's list, and a
   line says which shortcut ran. */
import { keyboardShortcuts } from '../keyboardShortcuts/keyboardShortcuts.js';
import { $ } from './pageHelpers.js';
export const sampleSquare = $('sampleShortcutSquare');
export let sampleTurn = 0;
export const turnSampleSquare = by => {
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
    everywhere: false
  },
  {
    name: 'turnLeft',
    keys: ['Shift+R'],
    description: 'Turn the square left',
    run: () => turnSampleSquare(-90),
    release: null,
    everywhere: false
  },
  {
    name: 'mark',
    keys: ['B'],
    description: 'Mark the square while held',
    run: () => sampleSquare.classList.add('marked'),
    release: () => sampleSquare.classList.remove('marked'),
    everywhere: false
  },
  {
    name: 'reset',
    keys: ['Ctrl+K'],
    description: 'Put the square back, also while typing',
    run(event) {
      event.preventDefault();
      resetSampleSquare();
    },
    release: null,
    everywhere: true
  }
];
export const sampleOnMac = /Mac|iPhone|iPad/.test(navigator.platform);
export const sampleShortcuts = keyboardShortcuts.create({
  target: document,
  shortcuts: SAMPLE_SHORTCUTS,
  typingFields: 'input, textarea, select',
  commandKeyFields: 'input[type=range]',
  commandKeyText: sampleOnMac ? 'Cmd' : 'Ctrl',
  onRun: name => {
    $('keyboardShortcutsOutput').textContent =
      'Ran ' + name + ' (' + sampleShortcuts.textFor(name) + ')';
  }
});
$('sampleShortcutList').innerHTML = sampleShortcuts
  .list()
  .map(
    shortcut =>
      '<tr><td>' +
      shortcut.keys.map(key => '<kbd>' + key + '</kbd>').join(' or ') +
      '</td><td>' +
      shortcut.description +
      '</td></tr>'
  )
  .join('');
