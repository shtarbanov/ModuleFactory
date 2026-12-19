/* A sample tile panel (tilePanel/) beside the bare page, the panel of the sample side panel
   (_sampleOptionsForSidePanel.js), with shapes for tiles: click one for its details (a large
   drawing that can be dragged out too), Enter or Space adds it, drag it among its section to
   rearrange (a finger: held first, or sideways), or past the panel's edge onto the page, where it
   is put down; a line at the bottom of
   the panel says what happened. */
// @ts-check
import { tilePanel } from '../tilePanel/tilePanel.js';
import { touchGestures } from '../touchGestures/touchGestures.js';
import { $ } from './pageHelpers.js';
export const sampleShape = (
  /** @type {string} */ key,
  /** @type {string} */ title,
  /** @type {string} */ drawing
) => ({
  key,
  title,
  label: 'Add ' + title,
  drawing: '<g class="sampleShape">' + drawing + '</g>',
  viewBox: '-14 -14 28 28'
});
export const SAMPLE_SECTIONS = [
  {
    title: 'Round',
    tiles: [
      sampleShape('circle', 'Circle', '<circle r="10"/>'),
      sampleShape('ring', 'Ring', '<circle r="10"/><circle r="5"/>'),
      sampleShape('dot', 'Dot', '<circle r="4"/>')
    ]
  },
  {
    title: 'Straight',
    tiles: [
      sampleShape('square', 'Square', '<rect x="-9" y="-9" width="18" height="18"/>'),
      sampleShape('triangle', 'Triangle', '<path d="M0 -10L10 8H-10Z"/>'),
      sampleShape('cross', 'Cross', '<path d="M-9 -9L9 9M9 -9L-9 9"/>')
    ]
  }
];
export const sampleTiles = Object.fromEntries(
  SAMPLE_SECTIONS.flatMap(s => s.tiles).map(t => [t.key, t])
);
// what was last done, in a line at the bottom of the panel (made once the panel is)
export const said = (/** @type {string} */ text) => {
  $('tilePanelOutput').textContent = text;
};
// a shape following the pointer while a tile is dragged out, put down where it is let go
/** @type {HTMLElement | null} */
export let draggedShape = null;
// the shape dragged out, while a tile is
const dragged = () => /** @type {HTMLElement} (a tile is dragged out) */ (draggedShape);
export const placeShape = (/** @type {HTMLElement} */ shape, /** @type {PointerEvent} */ event) => {
  shape.style.left = event.clientX - 14 + 'px';
  shape.style.top = event.clientY - 14 + 'px';
};
/** @param {string} key */
export function showSampleTileDetails(key) {
  const tile = sampleTiles[key];
  sampleTilePanel.setPicked(key);
  sampleTilePanel.showDetails(true);
  sampleTilePanel.details.innerHTML =
    '<b>' +
    tile.title +
    '</b><svg class="sampleTileDetailsDrawing" viewBox="' +
    tile.viewBox +
    '" data-tile-panel-drag-out="' +
    key +
    '">' +
    tile.drawing +
    '</svg><span>Drag the drawing out too.</span>';
}
// pixels a press on a tile moves before it is a drag, for the mouse and the fingers alike
export const SAMPLE_TILE_DRAG_DISTANCE = 6;
export const sampleTilePanel = tilePanel.create($('sampleTilePanel'), {
  sections: SAMPLE_SECTIONS,
  hintAttribute: 'title',
  colors: {
    background: 'var(--panel)',
    tileBackground: 'var(--bg)',
    line: 'var(--line)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    accent: 'var(--accent)',
    divider: 'var(--line)',
    detailsBackground: 'var(--bg)',
    dragSurface: 'var(--pop)',
    shadow: 'var(--shadow)'
  },
  fontFamily: 'system-ui, sans-serif',
  tileSize: 48,
  dragDistance: SAMPLE_TILE_DRAG_DISTANCE,
  detailsId: 'sampleTileDetails',
  detailsHeight: 160,
  detailsMinColumns: 3,
  // _sampleOptionsForSidePanel.js sets it from the panel's side
  detailsWiderToward: 'right',
  detailsMinHeight: 100,
  splitterLabel: 'Resize the details',
  splitterHint: 'Drag to resize',
  onPick(key) {
    showSampleTileDetails(key);
    said('Picked: ' + key);
  },
  onAdd: key => said('Added: ' + key),
  onReorder: (sectionIndex, keys) =>
    said('Rearranged ' + SAMPLE_SECTIONS[sectionIndex].title + ': ' + keys.join(', ')),
  onDragOutStart(key, event) {
    const shape = (draggedShape = document.createElement('div'));
    shape.className = 'sampleDroppedShape';
    shape.innerHTML =
      '<svg viewBox="' + sampleTiles[key].viewBox + '">' + sampleTiles[key].drawing + '</svg>';
    document.body.append(shape);
    placeShape(shape, event);
    said('Dragging out: ' + key);
  },
  onDragOutMove: event => placeShape(dragged(), event),
  onDragOutEnd(event) {
    const panel = sampleTilePanel.element.getBoundingClientRect(),
      outside = event.clientX < panel.left || event.clientX > panel.right;
    if (event.type === 'pointercancel' || !outside) dragged().remove();
    said(outside ? 'Put down on the page' : 'Let go over the panel: nothing put down');
    draggedShape = null;
  },
  onDetailsResize: height => said('Details: ' + height + ' px high')
  // nothing else on the page takes the arrow keys from a focused tile of the sample
});
// a finger held on a tile, or dragged sideways, drags it (recognized by a touchGestures module)
touchGestures.create({
  surface: $('sampleTilePanel'),
  touchAction: 'pan-y',
  holdTime: 350,
  dragDistance: SAMPLE_TILE_DRAG_DISTANCE,
  tapTime: 400,
  tapDistance: 30,
  onHold: down => sampleTilePanel.fingerHeld(down),
  onDragStart: drag => sampleTilePanel.fingerDragged(drag),
  onPinchStart: () => {},
  onPinchMove: () => {},
  onPinchEnd: () => {}
});
export const tilePanelOutput = document.createElement('p');
tilePanelOutput.className = 'sampleOutput';
tilePanelOutput.id = 'tilePanelOutput';
sampleTilePanel.element.append(tilePanelOutput);
// the sample has no router: every key in the panel is handed to it
sampleTilePanel.element.addEventListener('keydown', event => sampleTilePanel.keydown(event));
