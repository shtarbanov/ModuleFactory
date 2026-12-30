/* A sample of text editing in place (textBox/): a drawing with a label (P1) anchored at its
   start, a length in seconds in its middle and a note of two lines. Double-click one to type over
   it: the label in a text box, the length in a number box, the note in a box of several lines
   (Shift+Enter starts a new line there). Enter or a press elsewhere keeps it, Escape
   drops it; a line under the drawing says what happened. */
// @ts-check
import { textBox } from '../textBox/textBox.js';
import { $ } from './pageHelpers.js';
export const sampleTextDrawing = $('sampleTextBoxDrawing');
sampleTextDrawing.innerHTML =
  '<text id="sampleLabel" x="40" y="45" text-anchor="start">P1</text>' +
  '<text id="sampleLength" class="sampleLength" x="200" y="80" text-anchor="middle">2.5</text>' +
  '<text id="sampleNote" class="sampleNote" x="160" y="30" text-anchor="start"></text>';
/* Shows `text` in the note, a line in each of its tspans. */
const showSampleNote = (/** @type {string} */ text) => {
  $('sampleNote').innerHTML = text
    .split('\n')
    .map((line, i) => `<tspan x="160" dy="${i ? 15 : 0}">${line.replace(/[<&]/g, '')}</tspan>`)
    .join('');
};
showSampleNote('A note\nof two lines');
/** @param {string} id @param {'text' | 'number' | 'lines'} type @param {string} ariaLabel */
export const sampleTextBox = (id, type, ariaLabel) =>
  textBox.create({
    parent: document.body,
    id,
    type,
    ariaLabel,
    lineHeight: 1.3,
    padding: 4,
    borderWidth: 1,
    colors: { background: 'var(--bg)', border: 'var(--accent)' },
    zIndex: 25
  });
export const sampleLabelBox = sampleTextBox('sampleLabelBox', 'text', 'Label'),
  sampleLengthBox = sampleTextBox('sampleLengthBox', 'number', 'Length in seconds'),
  sampleNoteBox = sampleTextBox('sampleNoteBox', 'lines', 'Note');
export const textBoxSaid = (/** @type {string} */ text) => {
  $('textBoxOutput').textContent = text;
};
/* Opens `box` over the text element, anchored where the text is. */
/**
 * @param {ReturnType<typeof sampleTextBox>} box @param {SVGTextElement} textElement
 * @param {'start' | 'middle'} anchor @param {number} fontSize @param {number} fontWeight its weight, as drawn
 * @param {string} color @param {number} minWidth
 */
export function editSampleText(box, textElement, anchor, fontSize, fontWeight, color, minWidth) {
  const r = textElement.getBoundingClientRect();
  box.open({
    x: anchor === 'start' ? r.left : r.left + r.width / 2,
    y: r.top + r.height / 2,
    anchor,
    text: textElement.textContent ?? '',
    fontSize,
    fontFamily: 'system-ui, sans-serif',
    fontWeight,
    fontStyle: 'normal',
    color,
    minWidth,
    wrapWidth: null,
    hide: [textElement],
    onDone(text) {
      if (text === null) return textBoxSaid('Dropped (Escape)');
      textElement.textContent = text.trim() || textElement.textContent;
      textBoxSaid('Kept: ' + textElement.textContent);
    }
  });
}
sampleTextDrawing.addEventListener('dblclick', event => {
  // what was double-clicked: one of the texts (by its id) or the drawing
  const target = /** @type {SVGTextElement} */ (event.target),
    note = /** @type {SVGTextElement} */ (/** @type {unknown} */ ($('sampleNote')));
  if (note.contains(target)) {
    const r = note.getBoundingClientRect(),
      lines = [...note.children].map(line => line.textContent).join('\n');
    sampleNoteBox.open({
      x: r.left,
      y: r.top + 15 / 2,
      anchor: 'start',
      text: lines,
      fontSize: 12,
      fontFamily: 'system-ui, sans-serif',
      fontWeight: 400,
      fontStyle: 'normal',
      color: 'var(--text)',
      minWidth: 60,
      wrapWidth: null,
      hide: [note],
      onDone(text) {
        if (text === null) return textBoxSaid('Dropped (Escape)');
        if (text.trim()) showSampleNote(text);
        textBoxSaid('Kept: ' + text.split('\n').length + ' lines');
      }
    });
  } else if (target.id === 'sampleLabel')
    editSampleText(sampleLabelBox, target, 'start', 16, 500, 'var(--text)', 58);
  else if (target.id === 'sampleLength')
    editSampleText(sampleLengthBox, target, 'middle', 12, 600, 'var(--accent)', 22);
});
