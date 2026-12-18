/* A sample field form (fieldForm/): a few settings and a valve's properties, one row of each kind:
   icon choices apart (the theme, with a switch after them), text choices joined in a bar (the
   valve), two menu entries with icons close together and a danger button. The theme buttons change the page's theme, and the switch makes it follow the system; the valve's choice changes the note under it; a
   flow outside 0.1 to 20 is refused and put back; every change and press is told below it. */
// @ts-check
import { fieldForm } from '../fieldForm/fieldForm.js';
import { $, icon } from './pageHelpers.js';
export const sampleFieldFormSaid = (/** @type {string} */ text) =>
  ($('fieldFormOutput').textContent = text);
/** @type {Record<string, string>} */
export const SAMPLE_VALVE_NOTES = {
  NC: 'Closed until it is switched on: a lost signal stops the flow.',
  NO: 'Open until it is switched on: a lost signal lets the flow through.'
};
export const sampleFieldForm = fieldForm.create({
  id: 'sampleFieldForm',
  parent: $('fieldFormSample'),
  hintAttribute: 'title',
  colors: {
    text: 'var(--text)',
    title: 'var(--text)',
    mutedText: 'var(--muted)',
    line: 'var(--line)',
    surface: 'var(--bg)',
    selected: 'var(--panel)',
    accent: 'var(--accent)',
    onAccent: '#fff',
    danger: 'var(--stop)'
  },
  font: '13px system-ui, sans-serif',
  titleFont: '14px system-ui, sans-serif',
  headingFont: '600 12px system-ui, sans-serif',
  choiceFont: '500 13px system-ui, sans-serif',
  buttonFont: '500 14px system-ui, sans-serif',
  rowGap: 8,
  sectionGap: 16,
  alignedTitleWidth: 72,
  onChange(name, value) {
    if (name === 'theme') {
      document.documentElement.dataset.theme = String(value);
      sampleFieldForm.setValue('systemTheme', false);
    }
    if (name === 'systemTheme') {
      if (value) delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = String(sampleFieldForm.shownValue('theme'));
    }
    if (name === 'valve') sampleFieldForm.setNote('valve', SAMPLE_VALVE_NOTES[String(value)]);
    if (name === 'flow' && !(Number(value) >= 0.1 && Number(value) <= 20)) {
      sampleFieldForm.setValue('flow', 2);
      return sampleFieldFormSaid('Flow ' + value + ' refused: from 0.1 to 20 L/min');
    }
    sampleFieldFormSaid('Changed: ' + name + ' = ' + value);
  },
  onPress: name => sampleFieldFormSaid('Pressed: ' + name),
  onHelp: name => sampleFieldFormSaid('Help asked: ' + name)
});
sampleFieldForm.show([
  {
    heading: 'Appearance',
    line: false,
    rows: [
      {
        name: 'theme',
        kind: 'choice',
        title: 'Theme',
        place: 'below',
        value: 'light',
        iconSize: 22,
        titlesUnderIcons: true,
        choices: [
          {
            value: 'light',
            title: 'Light',
            icon: icon('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>'),
            hint: 'Light'
          },
          {
            value: 'dark',
            title: 'Dark',
            icon: icon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
            hint: 'Dark'
          }
        ]
      },
      {
        name: 'systemTheme',
        kind: 'toggle',
        title: 'Use system theme',
        place: 'after',
        value: true
      },
      {
        name: 'size',
        kind: 'slider',
        title: 'Size',
        place: 'aligned',
        value: 60,
        steps: [
          { value: 40, title: 'S' },
          { value: 60, title: 'M' },
          { value: 88, title: 'L' }
        ]
      },
      { name: 'spheres', kind: 'toggle', title: 'Show flow spheres', place: 'beside', value: true }
    ]
  },
  {
    heading: 'Simulation',
    line: true,
    rows: [
      {
        name: 'model',
        kind: 'radio',
        title: 'Model',
        place: 'below',
        value: 'ideal',
        help: 'What the models do',
        choices: [
          { value: 'ideal', title: 'Ideal' },
          { value: 'real', title: 'Real', hint: 'Not available yet', disabled: true }
        ]
      }
    ]
  },
  {
    heading: 'Valve V1',
    line: true,
    rows: [
      {
        name: 'valve',
        kind: 'choice',
        title: 'At rest',
        hint: 'How the valve is when not switched',
        place: 'below',
        value: 'NC',
        choices: [
          { value: 'NC', title: 'Normally closed', icon: null },
          { value: 'NO', title: 'Normally open', icon: null }
        ],
        note: SAMPLE_VALVE_NOTES.NC
      },
      {
        name: 'flow',
        kind: 'number',
        title: 'Flow',
        place: 'below',
        value: 2,
        min: 0.1,
        max: 20,
        step: 'any',
        unit: 'L/min'
      }
    ]
  },
  {
    heading: null,
    line: true,
    rows: [
      {
        name: 'more',
        kind: 'button',
        title: 'Keyboard shortcuts',
        look: 'menu',
        icon: icon(
          '<rect x="3" y="6" width="18" height="12" rx="2"/>' +
            '<path d="M7 10.5h.01M10.3 10.5h.01M13.7 10.5h.01M17 10.5h.01M8 14.5h8"/>'
        ),
        iconSize: 18
      },
      {
        name: 'saved',
        kind: 'button',
        title: 'Saved data',
        look: 'menu',
        icon: icon(
          '<ellipse cx="12" cy="6" rx="7" ry="3"/>' +
            '<path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>'
        ),
        iconSize: 18
      },
      { name: 'clear', kind: 'button', title: 'Clear saved data…', look: 'danger', icon: null }
    ]
  }
]);
