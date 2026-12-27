/* A sample line router (lineRouter/): three boxes, the left one's port joined to the two on the
   right, the lines drawn here from the points the router works out (it draws nothing itself), with
   a dot where the two lines part. Drag a box: the lines are routed again, keeping off the other
   ports and each other. */
// @ts-check
import { lineRouter } from '../lineRouter/lineRouter.js';
import { $, pointInDrawing } from './pageHelpers.js';
export const sampleLineRouter = lineRouter.create({
  gridSpacing: 10,
  straightOut: 16,
  maxShift: 8
});
/** @type {Record<string, { x: number, y: number, ports: Record<string, number[]> }>} */
export const SAMPLE_ROUTER_BOXES = {
  pump: { x: 60, y: 90, ports: { out: [30, 0, 1, 0] } },
  upper: { x: 230, y: 40, ports: { in: [-30, 0, -1, 0] } },
  lower: { x: 230, y: 140, ports: { in: [-30, 0, -1, 0], out: [30, 0, 1, 0] } }
};
export const SAMPLE_ROUTER_LINES = [
  { id: 'toUpper', from: ['pump', 'out'], to: ['upper', 'in'] },
  { id: 'toLower', from: ['pump', 'out'], to: ['lower', 'in'] }
];
const sampleRouterSvg = /** @type {SVGSVGElement} */ (/** @type {unknown} */ (
  $('sampleLineRouterDrawing')
));
/* An end of a line at port `port` of box `name`. */
const sampleEnd = (/** @type {string[]} */ [name, port]) => {
  const box = SAMPLE_ROUTER_BOXES[name],
    [dx, dy, ex, ey] = box.ports[port];
  return {
    x: box.x + dx,
    y: box.y + dy,
    direction: { x: ex, y: ey },
    // (as the boxes are drawn)
    box: { x1: box.x - 30, y1: box.y - 15, x2: box.x + 30, y2: box.y + 15 }
  };
};
export function drawSampleLines() {
  const ports = Object.keys(SAMPLE_ROUTER_BOXES).flatMap(name =>
    Object.keys(SAMPLE_ROUTER_BOXES[name].ports).map(port => sampleEnd([name, port]))
  );
  const routed = sampleLineRouter.routeLines(
    SAMPLE_ROUTER_LINES.map(line => ({
      id: line.id,
      from: sampleEnd(line.from),
      to: sampleEnd(line.to),
      corners: null
    })),
    ports
  );
  const dots = sampleLineRouter.junctionDots(
    SAMPLE_ROUTER_LINES.map(line => ({
      points: /** @type {{ x: number, y: number }[]} */ (routed.get(line.id)),
      fromEnd: line.from.join('.'),
      toEnd: line.to.join('.')
    }))
  );
  sampleRouterSvg.innerHTML =
    [...routed.values()]
      .map(points => '<polyline points="' + points.map(p => p.x + ',' + p.y).join(' ') + '"/>')
      .join('') +
    dots
      .map(p => '<circle class="sampleRouterDot" cx="' + p.x + '" cy="' + p.y + '" r="3"/>')
      .join('') +
    Object.entries(SAMPLE_ROUTER_BOXES)
      .map(
        ([name, box]) =>
          '<rect class="sampleRouterBox" data-name="' +
          name +
          '" x="' +
          (box.x - 30) +
          '" y="' +
          (box.y - 15) +
          '" width="60" height="30" rx="4"/>'
      )
      .join('');
  $('lineRouterOutput').textContent =
    [...routed.values()].map(points => points.length - 2 + ' corners').join(', ') +
    '; ' +
    dots.length +
    ' junction dot' +
    (dots.length === 1 ? '' : 's');
}
drawSampleLines();
/* Dragging a box, snapped to the grid. */
/** @type {{ name: string, dx: number, dy: number } | null} */
let sampleRouterDrag = null;
const sampleRouterPoint = (/** @type {PointerEvent} */ event) =>
  pointInDrawing(sampleRouterSvg, event);
sampleRouterSvg.addEventListener('pointerdown', event => {
  const target = /** @type {Element} */ (event.target);
  const name = target.getAttribute('data-name');
  if (!name) return;
  const p = sampleRouterPoint(event),
    box = SAMPLE_ROUTER_BOXES[name];
  sampleRouterDrag = { name, dx: box.x - p.x, dy: box.y - p.y };
  sampleRouterSvg.setPointerCapture(event.pointerId);
});
sampleRouterSvg.addEventListener('pointermove', event => {
  if (!sampleRouterDrag) return;
  const p = sampleRouterPoint(event),
    box = SAMPLE_ROUTER_BOXES[sampleRouterDrag.name];
  box.x = Math.round((p.x + sampleRouterDrag.dx) / 10) * 10;
  box.y = Math.round((p.y + sampleRouterDrag.dy) / 10) * 10;
  drawSampleLines();
});
sampleRouterSvg.addEventListener('pointerup', () => (sampleRouterDrag = null));
