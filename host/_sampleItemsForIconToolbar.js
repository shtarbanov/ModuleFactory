/* A sample icon toolbar (iconToolbar/): New, Open and Save; Undo and Redo; a Select and Pan choice;
   Start, an on/off button that the page turns on and off when pressed; Settings and Help at the
   end. The box around it can be dragged narrower (its bottom right corner): to keep one row the
   space between items narrows, then the buttons shrink, down to 24 pixels; narrower still the main
   items wrap while Settings and Help stay on the first row. Smaller and Larger change the buttons'
   size; Redo is disabled until Undo is pressed. Each item carries its own action; a line under it
   says what was pressed. */
import { iconToolbar } from '../iconToolbar/iconToolbar.js';
import { $ } from './pageHelpers.js';
export const SAMPLE_BUTTON_SIZES = [32, 36, 40, 44, 48];
export let sampleButtonSize = 2;
export const showSamplePress = text => ($('iconToolbarOutput').textContent = text);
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
      kind: 'choice',
      id: 'sampleMode',
      label: 'Cursor mode',
      chosen: 'select',
      buttons: [
        {
          value: 'select',
          label: 'Select mode',
          icon: '<path d="M6 3l12 7.5-5.5 1.3L10 17.5z"/><path d="M13 12l4 6"/>',
          hint: 'Select'
        },
        {
          value: 'pan',
          label: 'Pan mode',
          icon: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-4.6-2.2L3.6 16a1.5 1.5 0 0 1 2.3-1.9L8 16"/>',
          hint: 'Pan'
        }
      ],
      onChoose: value => showSamplePress('Chose ' + value)
    },
    { kind: 'separator' },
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
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    line: 'var(--line)',
    choiceBackground: 'var(--panel)',
    chosenBackground: 'var(--bg)',
    offBackground: 'var(--go)',
    onBackground: 'var(--stop)',
    onOffText: '#fff'
  },
  font: '500 14px system-ui, sans-serif'
});
sampleIconToolbar.setDisabled('sampleRedo', true);
export const changeSampleButtonSize = step => {
  sampleButtonSize = Math.min(SAMPLE_BUTTON_SIZES.length - 1, Math.max(0, sampleButtonSize + step));
  sampleIconToolbar.setButtonSize(SAMPLE_BUTTON_SIZES[sampleButtonSize]);
  $('sampleSmallerButtons').disabled = sampleButtonSize === 0;
  $('sampleLargerButtons').disabled = sampleButtonSize === SAMPLE_BUTTON_SIZES.length - 1;
};
$('sampleSmallerButtons').addEventListener('click', () => changeSampleButtonSize(-1));
$('sampleLargerButtons').addEventListener('click', () => changeSampleButtonSize(1));
