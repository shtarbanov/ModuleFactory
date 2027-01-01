/* A sample diagram editor (diagramEditor/): boxes joined by lines. Drag a box: what is shown while it
   moves is the diagram the editor gives for it there, and that one is kept when it is let go. Put on
   a line, a box goes into it; put with a port on another, the two connect; where three lines meet
   there is a dot. Double-click a box to remove it: its lines join. The editor draws nothing itself. */
// @ts-check
import { diagramEditor } from '../diagramEditor/diagramEditor.js';
import { lineRouter } from '../lineRouter/lineRouter.js';
import { $, pointInDrawing } from './pageHelpers.js';
/** @import { Diagram, DiagramBox } from '../diagramEditor/diagramModel.js' */
let sampleIdsMade = 0;
export const sampleDiagramEditor = diagramEditor.create({
  gridSpacing: 10,
  touchDistance: 8,
  joinDistance: 9.5,
  loosenedBy: 20,
  overlapAllowed: 5,
  cornerRoom: 20,
  cornerCost: 100,
  router: lineRouter.create({ gridSpacing: 10, straightOut: 16, maxShift: 8 }),
  looksAlike: (a, b) => a === b,
  joinedLooks: all => all[0],
  usualLooks: 'solid',
  newId: kind => kind + ' ' + ++sampleIdsMade
});
const sampleDiagramBehavior = /** @type {const} */ ({ reroute: true, onRemove: 'join' });
/* A box with a port on its left and one on its right. */
/** @type {(id: string, x: number, y: number) => DiagramBox} */
const sampleDiagramBox = (id, x, y) => {
  const area = { x1: -20, y1: -15, x2: 20, y2: 15 };
  return {
    id,
    x,
    y,
    outline: area,
    reach: area,
    shape: [area],
    ports: {
      left: { x: -30, y: 0, direction: { x: -1, y: 0 } },
      right: { x: 30, y: 0, direction: { x: 1, y: 0 } }
    }
  };
};
/** @type {Diagram} */
let sampleDiagram = {
  boxes: [
    sampleDiagramBox('A', 50, 50),
    sampleDiagramBox('B', 250, 50),
    sampleDiagramBox('C', 150, 140)
  ],
  junctions: [],
  lines: [{ id: 'AB', from: ['A', 'right'], to: ['B', 'left'], corners: null, looks: 'solid' }],
  contacts: [],
  through: [],
  apart: []
};
const sampleDiagramSvg = /** @type {SVGSVGElement} */ (
  /** @type {unknown} */ ($('sampleDiagramEditorDrawing'))
);
/* Draws a diagram: its lines, a dot at each junction, and its boxes with the stubs of their ports. */
function drawSampleDiagram(/** @type {Diagram} */ diagram) {
  const points = sampleDiagramEditor.linePoints(diagram),
    path = (/** @type {{ x: number, y: number }[]} */ all) =>
      '<polyline points="' + all.map(q => q.x + ',' + q.y).join(' ') + '"/>';
  sampleDiagramSvg.innerHTML =
    diagram.lines.map(line => path(points.get(line.id) ?? [])).join('') +
    diagram.junctions
      .map(q => '<circle class="sampleRouterDot" cx="' + q.x + '" cy="' + q.y + '" r="3"/>')
      .join('') +
    diagram.boxes
      .map(
        ({ id, x, y }) =>
          path([
            { x: x - 30, y },
            { x: x + 30, y }
          ]) +
          '<rect class="sampleRouterBox" data-id="' +
          id +
          '" x="' +
          (x - 20) +
          '" y="' +
          (y - 15) +
          '" width="40" height="30" rx="4"/>'
      )
      .join('');
  $('diagramEditorOutput').textContent =
    diagram.lines.length +
    (diagram.lines.length === 1 ? ' line, ' : ' lines, ') +
    diagram.junctions.length +
    (diagram.junctions.length === 1 ? ' junction' : ' junctions');
}
drawSampleDiagram(sampleDiagram);
/* Dragging a box, on the grid: each step starts from the diagram before. */
/** @type {{ id: string, dx: number, dy: number, after: Diagram } | null} */
let sampleDiagramDrag = null;
sampleDiagramSvg.addEventListener('pointerdown', event => {
  const id = /** @type {Element} */ (event.target).getAttribute('data-id'),
    box = sampleDiagram.boxes.find(each => each.id === id);
  if (!box) return;
  const q = pointInDrawing(sampleDiagramSvg, event);
  sampleDiagramDrag = { id: box.id, dx: box.x - q.x, dy: box.y - q.y, after: sampleDiagram };
  sampleDiagramSvg.setPointerCapture(event.pointerId);
});
sampleDiagramSvg.addEventListener('pointermove', event => {
  if (!sampleDiagramDrag) return;
  const { id, dx, dy } = sampleDiagramDrag,
    q = pointInDrawing(sampleDiagramSvg, event),
    onGrid = (/** @type {number} */ v) => Math.round(v / 10) * 10,
    moved = {
      ...sampleDiagram,
      boxes: sampleDiagram.boxes.map(box =>
        box.id === id ? { ...box, x: onGrid(q.x + dx), y: onGrid(q.y + dy) } : box
      )
    };
  sampleDiagramDrag.after = sampleDiagramEditor.connect(moved, [id], sampleDiagramBehavior);
  drawSampleDiagram(sampleDiagramDrag.after);
});
sampleDiagramSvg.addEventListener('pointerup', () => {
  if (sampleDiagramDrag) sampleDiagram = sampleDiagramDrag.after;
  sampleDiagramDrag = null;
});
sampleDiagramSvg.addEventListener('dblclick', event => {
  const q = pointInDrawing(sampleDiagramSvg, event),
    box = sampleDiagram.boxes.find(
      ({ x, y }) => Math.abs(x - q.x) <= 20 && Math.abs(y - q.y) <= 15
    );
  if (!box) return;
  sampleDiagram = sampleDiagramEditor.remove(sampleDiagram, [box.id], [], sampleDiagramBehavior);
  drawSampleDiagram(sampleDiagram);
});
