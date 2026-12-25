/* A sample grid surface (gridSurface/): a dotted drawing area with two layers, a square under a
   circle, panned by a drag and zoomed by the wheel (a panZoomView module, its view given to the
   surface so the dots follow it). Zoomed out, the dots thin out; panned far, they never end. The
   line under it says the view and how far apart the dots drawn are. */
// @ts-check
import { gridSurface } from '../gridSurface/gridSurface.js';
import { panZoomView } from '../panZoomView/panZoomView.js';
import { $, keepInMiddle } from './pageHelpers.js';
export const sampleGridSurface = gridSurface.create({
  id: 'sampleGridSurface',
  contentId: 'sampleGridSurfaceContent',
  parent: $('sampleGridSurfaceArea'),
  label: 'Sample drawing on a dotted grid',
  role: 'application',
  layers: ['sampleGridSurfaceSquares', 'sampleGridSurfaceCircles'],
  gridSpacing: 10,
  dotRadius: 0.9,
  minDotRadius: 0.6,
  minDotSpacing: 8,
  colors: { background: 'var(--bg)', dot: 'var(--line)' }
});
sampleGridSurface.layer('sampleGridSurfaceSquares').innerHTML =
  '<rect x="-40" y="-40" width="80" height="80" rx="6"/>';
sampleGridSurface.layer('sampleGridSurfaceCircles').innerHTML = '<circle cx="30" cy="20" r="30"/>';
export const sampleGridSurfacePanZoom = panZoomView.create({
  surface: sampleGridSurface.element,
  content: sampleGridSurface.content,
  start: { x: 150, y: 90, zoom: 1 },
  minZoom: 0.1,
  maxZoom: 4,
  wheelSpeed: 0.0015,
  pinchWheelSpeed: 0.01,
  fitMargin: 16,
  fitMaxZoom: 2,
  panningClass: 'panning',
  moveDistance: 3,
  fingerMoveDistance: 6,
  onChange: view => {
    sampleGridSurface.setView(view);
    $('gridSurfaceOutput').textContent =
      'View: x ' +
      Math.round(view.x) +
      ', y ' +
      Math.round(view.y) +
      ', zoom ' +
      view.zoom.toFixed(2) +
      '; a dot every ' +
      sampleGridSurface.dotStep() +
      ' grid spaces';
  },
  onPanEnd: () => {},
  onMenu: () => {}
});
sampleGridSurface.element.addEventListener('pointerdown', event => {
  if (event.button === 0 || event.button === 1) sampleGridSurfacePanZoom.startPan(event);
});
// drawn for 300 pixels: moved to the middle of the width its tile has
keepInMiddle($('sampleGridSurfaceArea'), sampleGridSurfacePanZoom, 200, 300);
