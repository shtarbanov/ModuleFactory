/* A sample icon toolbar (iconToolbar/): New, Open and Save; Undo and Redo; Add text, a toggle
   button, and Start, an on/off button, each turned on and off by the page when pressed; Settings
   and Help at the end. The box around it can
   be dragged narrower (its bottom right corner): to keep one row the space between items narrows,
   then the buttons shrink, down to 24 pixels; narrower still the main items wrap while Settings and
   Help stay on the first row. Smaller and Larger change the buttons' size
   (Smaller from the size they have, shrunk or not), and the line says it; Redo is disabled until
   Undo is pressed. Each item carries its own action; a line under it says what was pressed. */
// @ts-check
import { iconToolbar } from '../iconToolbar/iconToolbar.js';
import { $ } from './pageHelpers.js';
/** @import { IconToolbarItem } from '../iconToolbar/iconToolbar.js' */
export const SAMPLE_BUTTON_SIZES = [24, 28, 32, 36, 40, 44, 48];
export let sampleButtonSize = 4;
export const showSamplePress = (/** @type {string} */ text) =>
  ($('iconToolbarOutput').textContent = text);
/** @param {string} id @param {string} label @param {string} icon @param {() => void} [onPress] @returns {IconToolbarItem} */
export const sampleToolbarButton = (
  id,
  label,
  icon,
  onPress = () => showSamplePress('Pressed ' + label)
) => ({
  kind: 'button',
  id,
  label,
  icon,
  hint: label,
  onPress
});
export const sampleIconToolbar = iconToolbar.create({
  id: 'sampleIconToolbar',
  parent: $('sampleIconToolbarBox'),
  items: [
    sampleToolbarButton(
      'sampleNew',
      'New sheet',
      '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>'
    ),
    sampleToolbarButton(
      'sampleOpen',
      'Open file',
      '<path d="M3 19V5a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v3"/><path d="M3 19l2.5-8h17L20 19z"/>'
    ),
    sampleToolbarButton(
      'sampleSave',
      'Save file',
      '<path d="M6 3h10l3 3v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>'
    ),
    { kind: 'separator' },
    sampleToolbarButton(
      'sampleUndo',
      'Undo',
      '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
      () => {
        sampleIconToolbar.setDisabled('sampleRedo', false);
        showSamplePress('Pressed Undo: Redo is enabled');
      }
    ),
    sampleToolbarButton(
      'sampleRedo',
      'Redo',
      '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
      () => {
        sampleIconToolbar.setDisabled('sampleRedo', true);
        showSamplePress('Pressed Redo: Redo is disabled');
      }
    ),
    { kind: 'separator' },
    {
      kind: 'toggle',
      id: 'sampleAddText',
      label: 'Add text',
      icon: '<path d="M5 6V4h12v2M11 4v15M8.5 19h5"/><path d="M17 14h4M19 12v4"/>',
      hint: 'Add text',
      on: false,
      onPress: () => {
        sampleIconToolbar.setOn('sampleAddText', !sampleIconToolbar.isOn('sampleAddText'));
        showSamplePress(
          'Pressed Add text: ' + (sampleIconToolbar.isOn('sampleAddText') ? 'on' : 'off')
        );
      }
    },
    {
      kind: 'onOff',
      id: 'sampleStart',
      on: false,
      looks: {
        off: {
          label: 'Start',
          icon: '<path d="M6 3.5v17l15-8.5z" style="fill:currentColor"/>',
          hint: 'Start'
        },
        on: {
          label: 'Stop',
          icon: '<rect x="4.5" y="4.5" width="15" height="15" rx="2" style="fill:currentColor"/>',
          hint: 'Stop'
        }
      },
      onPress: () => {
        sampleIconToolbar.setOn('sampleStart', !sampleIconToolbar.isOn('sampleStart'));
        showSamplePress('Pressed Start: ' + (sampleIconToolbar.isOn('sampleStart') ? 'on' : 'off'));
      }
    }
  ],
  endItems: [
    sampleToolbarButton(
      'sampleSettings',
      'Settings',
      '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'
    ),
    sampleToolbarButton(
      'sampleHelp',
      'Help',
      '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17.3v.2"/>'
    )
  ],
  hintAttribute: 'title',
  buttonSize: SAMPLE_BUTTON_SIZES[sampleButtonSize],
  minButtonSize: 24,
  colors: {
    text: 'var(--text)',
    hover: 'var(--bg)',
    accent: 'var(--accent)',
    line: 'var(--line)',
    offBackground: 'var(--go)',
    onBackground: 'var(--stop)',
    onOffText: '#fff'
  },
  font: '500 14px system-ui, sans-serif'
  // nothing else on the page takes the arrow keys from a focused button of the sample
});
sampleIconToolbar.setDisabled('sampleRedo', true);
// the buttons beside it, which the page has
const pageButton = (/** @type {string} */ id) => /** @type {HTMLButtonElement} */ ($(id));
export const changeSampleButtonSize = (/** @type {number} */ step) => {
  // shrunk to keep one row, the buttons go to the next size below the one they have
  if (step < 0)
    while (
      sampleButtonSize > 1 &&
      SAMPLE_BUTTON_SIZES[sampleButtonSize - 1] >= sampleIconToolbar.buttonSize()
    )
      sampleButtonSize--;
  sampleButtonSize = Math.min(SAMPLE_BUTTON_SIZES.length - 1, Math.max(0, sampleButtonSize + step));
  const size = SAMPLE_BUTTON_SIZES[sampleButtonSize];
  sampleIconToolbar.setButtonSize(size);
  const shown = Math.round(sampleIconToolbar.buttonSize());
  showSamplePress(`Buttons: ${shown} pixels` + (shown < size ? ', the largest that fit' : ''));
  pageButton('sampleSmallerButtons').disabled = sampleButtonSize === 0;
  pageButton('sampleLargerButtons').disabled = sampleButtonSize === SAMPLE_BUTTON_SIZES.length - 1;
};
$('sampleSmallerButtons').addEventListener('click', () => changeSampleButtonSize(-1));
$('sampleLargerButtons').addEventListener('click', () => changeSampleButtonSize(1));
// the sample has no router: every key in the toolbar is handed to it
sampleIconToolbar.element.addEventListener('keydown', event => sampleIconToolbar.keydown(event));
