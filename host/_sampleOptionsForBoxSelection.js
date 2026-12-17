/* A sample box selection (boxSelection/): a drawing of shapes in a box. Drag rightwards over
   it to select the shapes the box encloses, leftwards to select those it crosses; a click on the
   empty drawing selects nothing. The selected shapes are marked, and a line under the drawing
   says what the box selected. */
// @ts-check
import { boxSelection } from '../boxSelection/boxSelection.js';
import { $ } from './pageHelpers.js';
/** @import { BoxSelectionBox } from '../boxSelection/boxSelection.js' */
export const SAMPLE_SELECTABLE_SHAPES = [
  { name: 'circle', x1: 30, y1: 30, x2: 80, y2: 80, drawing: '<circle cx="55" cy="55" r="25"/>' },
  {
    name: 'square',
    x1: 130,
    y1: 40,
    x2: 180,
    y2: 90,
    drawing: '<rect x="130" y="40" width="50" height="50"/>'
  },
  {
    name: 'triangle',
    x1: 220,
    y1: 90,
    x2: 280,
    y2: 150,
    drawing: '<path d="M250 90L280 150H220Z"/>'
  },
  {
    name: 'bar',
    x1: 40,
    y1: 130,
    x2: 170,
    y2: 150,
    drawing: '<rect x="40" y="130" width="130" height="20"/>'
  }
];
export const sampleSelectionDrawing = $('sampleBoxSelectionDrawing');
sampleSelectionDrawing.innerHTML =
  SAMPLE_SELECTABLE_SHAPES.map(
    shape => '<g class="sampleSelectable" data-shape="' + shape.name + '">' + shape.drawing + '</g>'
  ).join('') + '<g id="sampleBoxSelectionLayer"></g>';
/** @param {string[]} names */
export function markSampleSelection(names) {
  for (const shape of /** @type {NodeListOf<SVGGElement>} */ (
    sampleSelectionDrawing.querySelectorAll('.sampleSelectable')
  ))
    shape.classList.toggle('selected', names.includes(/** @type {string} */ (shape.dataset.shape)));
}
// what a box selects: the shapes inside it, or (crossing) those it touches
export const sampleShapesIn = (/** @type {BoxSelectionBox} */ box) =>
  SAMPLE_SELECTABLE_SHAPES.filter(s =>
    box.crossing
      ? s.x2 >= box.x1 && s.x1 <= box.x2 && s.y2 >= box.y1 && s.y1 <= box.y2
      : s.x1 >= box.x1 && s.x2 <= box.x2 && s.y1 >= box.y1 && s.y2 <= box.y2
  ).map(s => s.name);
export const sampleBoxSelection = boxSelection.create({
  surface: sampleSelectionDrawing,
  layer: /** @type {SVGGElement} */ (document.querySelector('#sampleBoxSelectionLayer')),
  pointToLayer(event) {
    const box = sampleSelectionDrawing.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  },
  dragDistance: 3,
  colors: { enclosing: 'var(--accent)', crossing: 'var(--go)' },
  onChange: box => markSampleSelection(sampleShapesIn(box)),
  onEnd(box) {
    const names = box ? sampleShapesIn(box) : [];
    markSampleSelection(names);
    $('boxSelectionOutput').textContent = box
      ? (box.crossing ? 'Crossing: ' : 'Enclosing: ') + (names.join(', ') || 'nothing')
      : 'A click: nothing selected';
  }
});
sampleSelectionDrawing.addEventListener('pointerdown', event => {
  if (event.button === 0) sampleBoxSelection.start(event);
});
