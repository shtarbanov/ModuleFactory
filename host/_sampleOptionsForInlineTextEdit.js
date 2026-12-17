/* A sample of text editing in place (inlineTextEdit/): a drawing with a label (P1) anchored at its
   start and a length in seconds in its middle. Double-click either to type over it: the label in a
   text box, the length in a number box. Enter or a press elsewhere keeps it, Escape drops it; a
   line under the drawing says what happened. */
// @ts-check
import { inlineTextEdit } from '../inlineTextEdit/inlineTextEdit.js';
import { $ } from './pageHelpers.js';
export const sampleTextDrawing = $('sampleInlineTextEditDrawing');
sampleTextDrawing.innerHTML =
  '<text id="sampleLabel" x="40" y="45" text-anchor="start">P1</text>' +
  '<text id="sampleLength" class="sampleLength" x="200" y="80" text-anchor="middle">2.5</text>';
/** @param {string} id @param {'text' | 'number'} type @param {string} ariaLabel @param {number} fontWeight */
export const sampleTextBox = (id, type, ariaLabel, fontWeight) =>
  inlineTextEdit.create({
    parent: document.body,
    id,
    type,
    ariaLabel,
    fontFamily: 'system-ui, sans-serif',
    fontWeight,
    lineHeight: 1.3,
    padding: 4,
    borderWidth: 1,
    colors: { background: 'var(--bg)', border: 'var(--accent)' },
    zIndex: 25
  });
export const sampleLabelBox = sampleTextBox('sampleLabelBox', 'text', 'Label', 500),
  sampleLengthBox = sampleTextBox('sampleLengthBox', 'number', 'Length in seconds', 600);
export const inlineTextEditSaid = (/** @type {string} */ text) => {
  $('inlineTextEditOutput').textContent = text;
};
/* Opens `box` over the text element, anchored where the text is. */
/**
 * @param {ReturnType<typeof sampleTextBox>} box @param {SVGTextElement} textElement
 * @param {'start' | 'middle'} anchor @param {number} fontSize @param {string} color @param {number} minWidth
 */
export function editSampleText(box, textElement, anchor, fontSize, color, minWidth) {
  const r = textElement.getBoundingClientRect();
  box.open({
    x: anchor === 'start' ? r.left : r.left + r.width / 2,
    y: r.top + r.height / 2,
    anchor,
    text: textElement.textContent ?? '',
    fontSize,
    color,
    minWidth,
    hide: [textElement],
    onDone(text) {
      if (text === null) return inlineTextEditSaid('Dropped (Escape)');
      textElement.textContent = text.trim() || textElement.textContent;
      inlineTextEditSaid('Kept: ' + textElement.textContent);
    }
  });
}
sampleTextDrawing.addEventListener('dblclick', event => {
  // what was double-clicked: one of the texts (by its id) or the drawing
  const target = /** @type {SVGTextElement} */ (event.target);
  if (target.id === 'sampleLabel')
    editSampleText(sampleLabelBox, target, 'start', 16, 'var(--text)', 58);
  else if (target.id === 'sampleLength')
    editSampleText(sampleLengthBox, target, 'middle', 12, 'var(--accent)', 22);
});
