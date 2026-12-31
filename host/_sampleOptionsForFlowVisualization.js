/* A sample flow visualization (flowVisualization/): a few lines in a drawing, with the flow shown
   on them while Start has been pressed: one pump's flow splitting in two (the spheres slow down
   after the split, and are bigger on the branch under more pressure), a suction line (blue) and a
   line closed at its end, where the spheres stay and shake; the branch down is drawn thicker, and the flow on it wider. Spheres, Colored lines (colored by
   pressure, with arrows; the closed line dashed) and Moving dashes choose the look. The page
   runs the frames; the module only draws each one. */
// @ts-check
import { flowVisualization } from '../flowVisualization/flowVisualization.js';
import { $ } from './pageHelpers.js';
/** @import { FlowVisualizationLook } from '../flowVisualization/flowVisualization.js' */
export const SAMPLE_FLOW_LINES = [
  { start: { x: 20, y: 30 }, end: { x: 150, y: 30 }, flow: 1, pressureLevel: 1, suction: false },
  { start: { x: 150, y: 30 }, end: { x: 280, y: 30 }, flow: 0.5, pressureLevel: 1, suction: false },
  { start: { x: 150, y: 30 }, end: { x: 150, y: 90 }, flow: 0.5, pressureLevel: 2, suction: false },
  { start: { x: 20, y: 90 }, end: { x: 110, y: 90 }, flow: 1, pressureLevel: 1, suction: true }
].map(line => ({
  ...line,
  len: Math.hypot(line.end.x - line.start.x, line.end.y - line.start.y),
  // the branch down is a thicker line
  widthAdded: line.end.x === 150 && line.start.x === 150 ? 4 : 0,
  // the pieces after the split go on from where the first one ends
  startOffset: line.start.x === 150 ? 130 : 0
}));
// the closed line, from (190, 140) to its dead end at (280, 140)
export const SAMPLE_FLOW_STALLS = [
  {
    points: [
      { x: 190, y: 140 },
      { x: 280, y: 140 }
    ],
    pressureLevel: 2.5,
    suction: false,
    atStart: false,
    noEnd: false,
    widthAdded: 0
  }
];
$('sampleFlowDrawing').innerHTML =
  '<g class="sampleFlowLines">' +
  SAMPLE_FLOW_LINES.map(
    line =>
      '<path d="M' +
      line.start.x +
      ' ' +
      line.start.y +
      'L' +
      line.end.x +
      ' ' +
      line.end.y +
      '"' +
      (line.widthAdded ? ' style="stroke-width:' + (2 + line.widthAdded) + '"' : '') +
      '/>'
  ).join('') +
  '<path d="M190 140H280M280 132V148"/></g><g id="sampleFlowLayer"></g>';
// the sample has no parts drawn over its lines: the colored lines go in the same group

export const sampleFlow = flowVisualization.create({
  overLayer: /** @type {SVGGElement} */ (document.querySelector('#sampleFlowLayer')),
  underLayer: /** @type {SVGGElement} */ (document.querySelector('#sampleFlowLayer')),
  look: 'spheres',
  spheres: {
    spacing: 16,
    radius: 2.6,
    growthPerLevel: 0.4,
    largest: 2,
    speed: 45,
    slowest: 0.3,
    fastest: 3,
    shakeDistance: 1.5,
    shakeSpeed: 30,
    firstDistance: 4,
    opacity: 0.8
  },
  coloredLines: {
    width: 4,
    palest: 0.35,
    deepestLevel: 3,
    arrowSpacing: 20,
    dash: 4
  },
  movingDashes: { width: 3, dash: 8, gap: 6, speed: 30, slowest: 0.3, fastest: 3 },
  colors: { pressure: '#e2553f', suction: '#3d8fd8', background: 'var(--bg)' },
  ringWidth: '0'
});

export let sampleFlowFrame = 0,
  sampleFlowStart = 0;
/** @param {number} time */
export function drawSampleFlow(time) {
  sampleFlow.draw(SAMPLE_FLOW_LINES, SAMPLE_FLOW_STALLS, (time - sampleFlowStart) / 1000);
  sampleFlowFrame = requestAnimationFrame(drawSampleFlow);
}
/** @param {boolean} on */
export function runSampleFlow(on) {
  cancelAnimationFrame(sampleFlowFrame);
  if (on) {
    sampleFlowStart = performance.now();
    sampleFlowFrame = requestAnimationFrame(drawSampleFlow);
  } else sampleFlow.clear();
  $('flowVisualizationOutput').textContent = on ? 'Flowing' : 'Stopped: the flow is cleared';
}
export const showSampleFlowLook = () => {
  for (const button of $('sampleFlowLook').querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.dataset.look === sampleFlow.look()));
};
$('sampleFlowLook').addEventListener('click', event => {
  const button = /** @type {Element} */ (event.target).closest('button');
  if (!button) return;
  sampleFlow.setLook(/** @type {FlowVisualizationLook} (a look's button) */ (button.dataset.look));
  showSampleFlowLook();
});
showSampleFlowLook();
$('startSampleFlow').addEventListener('click', () => runSampleFlow(true));
$('stopSampleFlow').addEventListener('click', () => runSampleFlow(false));
