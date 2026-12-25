/* A sample pan and zoom view (panZoomView/): a box with a drawing that a press drags around, the
   wheel or a pinch zooms (the pinch recognized by a touchGestures module and passed on), and Fit
   shows whole; the right button pans too, and a right-click that did not move is said, as a page
   would open its menu. What changed is said above. */
// @ts-check
import { panZoomView } from '../panZoomView/panZoomView.js';
import { touchGestures } from '../touchGestures/touchGestures.js';
import { $, keepInMiddle } from './pageHelpers.js';
export const samplePanZoomBox = { x1: -120, y1: -70, x2: 120, y2: 70 };
$('samplePanZoom').innerHTML =
  '<svg aria-hidden="true"><g id="samplePanZoomContent">' +
  '<rect x="-120" y="-70" width="240" height="140" rx="10"/>' +
  '<circle cx="-60" cy="0" r="30"/><rect x="20" y="-30" width="60" height="60"/>' +
  '<path d="M-120 0H120M0 -70V70"/></g></svg>' +
  '<button id="samplePanZoomFit" type="button">Fit</button>';
// the drawing the sample zooms, which the page has
const samplePanZoomSurface = /** @type {SVGSVGElement} */ ($('samplePanZoom').querySelector('svg'));
export const samplePanZoom = panZoomView.create({
  surface: samplePanZoomSurface,
  content: $('samplePanZoomContent'),
  start: { x: 150, y: 90, zoom: 1 },
  minZoom: 0.25,
  maxZoom: 4,
  wheelSpeed: 0.0015,
  pinchWheelSpeed: 0.01,
  fitMargin: 16,
  fitMaxZoom: 2,
  panningClass: 'panning',
  moveDistance: 3,
  fingerMoveDistance: 6,
  onChange: view =>
    ($('panZoomViewOutput').textContent =
      'View: x ' +
      Math.round(view.x) +
      ', y ' +
      Math.round(view.y) +
      ', zoom ' +
      view.zoom.toFixed(2)),
  onPanEnd: moved =>
    moved || ($('panZoomViewOutput').textContent = 'A press on the drawing, not moved'),
  onMenu: ({ target }) =>
    ($('panZoomViewOutput').textContent = 'A right-click on <' + target.tagName + '>')
});
export const samplePanZoomTouchGestures = touchGestures.create({
  surface: samplePanZoomSurface,
  touchAction: 'none',
  holdTime: 500,
  dragDistance: 6,
  tapTime: 400,
  tapDistance: 30,
  onHold: () => {},
  onDragStart: () => {},
  onPinchStart: middle => samplePanZoom.pinchStart(middle),
  onPinchMove: pinch => samplePanZoom.pinchMove(pinch),
  onPinchEnd: () => samplePanZoom.pinchEnd()
});
samplePanZoomSurface.addEventListener('pointerdown', event => {
  // (a second finger is the pinch's, not a pan of its own)
  if (samplePanZoomTouchGestures.fingerCount() > 1) return;
  samplePanZoom.startPan(event);
});
$('samplePanZoomFit').addEventListener('click', () => samplePanZoom.fit(samplePanZoomBox));
// drawn for 300 pixels: moved to the middle of the width its tile has
keepInMiddle($('samplePanZoom'), samplePanZoom, 270, 300);
