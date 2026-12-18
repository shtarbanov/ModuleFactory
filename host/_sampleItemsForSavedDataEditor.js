/* A sample saved data editor (savedDataEditor/): four made-up items a page might keep (a drawing
   as JSON, a theme, a size, one not saved yet), each in a box to change. A line under it counts
   the changes as they are typed; Save lists what would be saved (nothing is), Start again shows
   the items as they were. */
// @ts-check
import { savedDataEditor } from '../savedDataEditor/savedDataEditor.js';
import { $ } from './pageHelpers.js';
export const SAMPLE_SAVED_ITEMS = [
  {
    key: 'sample-drawing',
    title: 'Drawing',
    details: 'Its shapes and its name.',
    value: JSON.stringify({ shapes: [{ kind: 'circle', x: 40, y: 30 }], name: 'mine' })
  },
  { key: 'sample-theme', title: 'Theme', details: 'Light or dark.', value: 'dark' },
  { key: 'sample-size', title: 'Icon size', details: '', value: '32' },
  {
    key: 'sample-order',
    title: 'Shape order',
    details: 'Your order of the shapes in the list.',
    value: null
  }
];
export const sampleSavedDataEditor = savedDataEditor.create({
  id: 'sampleSavedDataEditor',
  parent: $('sampleSavedDataEditorArea'),
  colors: {
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    line: 'var(--line)',
    fieldBackground: 'var(--bg)',
    accent: 'var(--accent)',
    danger: 'var(--stop)'
  },
  font: '14px/1.45 system-ui, sans-serif',
  codeFont: '12px/1.4 ui-monospace, Menlo, monospace',
  titleWidth: 110,
  narrowWidth: 560,
  keyLabel: 'Key',
  valueLabel: 'Value',
  jsonText: 'JSON',
  emptyText: 'Not saved',
  changedText: 'changed',
  invalidText: error => 'Not valid JSON: ' + error,
  onChange: (count, invalid) =>
    ($('savedDataEditorOutput').textContent =
      (count ? count + ' changed' : 'Nothing changed') + (invalid ? ', not valid JSON' : ''))
});
sampleSavedDataEditor.show(SAMPLE_SAVED_ITEMS);
$('saveSampleSavedData').addEventListener('click', () => {
  const output = $('savedDataEditorOutput');
  if (sampleSavedDataEditor.invalid().length) output.textContent = 'Not saved: fix the JSON first';
  else
    output.textContent =
      'Would save: ' +
      (sampleSavedDataEditor
        .changes()
        .map(change => change.key + ' = ' + (change.value ?? '(removed)'))
        .join(', ') || 'nothing');
});
$('resetSampleSavedData').addEventListener('click', () =>
  sampleSavedDataEditor.show(SAMPLE_SAVED_ITEMS)
);
