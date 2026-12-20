/* A sample side panel (sidePanel/): the page beside the sample tile panel
   (_sampleTilesForTilePanel.js), as the app holds its components panel beside the sheet. Drag the
   line between them to snap the panel to whole columns of tiles (one at least),
   double-click it to open or collapse it, or use its arrow keys; Left and Right in the sidePanel
   section move the panel to that side. A line there says what happened. With the tile panel off,
   the panel is empty. */
// @ts-check
import { sidePanel } from '../sidePanel/sidePanel.js';
import { moduleSwitches } from './moduleInspector/moduleSwitches.js';
import { $ } from './pageHelpers.js';
// the size of the tile panel's tiles, as its sample makes them
export const SAMPLE_TILE_SIZE = 48;
// whether the tile panel's sample ran (its checklist box on)
export const sampleTilesShown = moduleSwitches.isOn('tilePanel');
// the tile panel its sample made (it runs before this one), when it ran
export const sampleTilePanel = sampleTilesShown
  ? (await import('./_sampleTilesForTilePanel.js')).sampleTilePanel
  : null;
// the tile panel, in what runs only when it was made
const tiles = () =>
  /** @type {NonNullable<typeof sampleTilePanel>} (its sample ran) */ (sampleTilePanel);
export const sidePanelSaid = (/** @type {string} */ text) => {
  $('sidePanelOutput').textContent = text;
};
export const sampleSidePanel = sidePanel.create({
  container: $('sampleSidePanel'),
  panel: $('sampleTilePanel'),
  area: $('samplePage'),
  splitterId: 'sampleSidePanelSplitter',
  splitterLabel: 'Resize the tile panel',
  splitterHint: 'Drag to resize · double-click to collapse',
  hintAttribute: 'title',
  side: 'left',
  width: 190,
  collapsed: false,
  minWidth: 60,
  maxWidth: 480,
  areaMinWidth: 160,
  collapsedWidth: 46,
  splitterWidth: 2,
  // a tile and the gap after it (the panel's reading)
  columnWidth: () => (sampleTilesShown ? tiles().columnWidth() : SAMPLE_TILE_SIZE),
  // the tiles' padding and scroll bar, less the gap after the last column (the panel's reading)
  edgeWidth: () => {
    if (!sampleTilesShown) return 2;
    return tiles().edgeWidth();
  },
  colors: { line: 'var(--line)', active: 'var(--accent)' },
  onResize(width, collapsed) {
    if (sampleTilesShown) tiles().setCollapsed(collapsed);
    sidePanelSaid(
      collapsed
        ? 'Collapsed (opens at ' + width + ' px)'
        : width + ' px: ' + sampleSidePanel.columns() + ' columns'
    );
  }
});
export function showSampleSide() {
  for (const button of $('sidePanelSidePicker').querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.dataset.side === sampleSidePanel.side()));
  // the tile panel's details stick out toward the page
  if (sampleTilesShown)
    tiles().setDetailsWiderToward(sampleSidePanel.side() === 'right' ? 'left' : 'right');
}
$('sidePanelSidePicker').addEventListener('click', event => {
  const button = /** @type {Element} */ (event.target).closest('button');
  if (!button) return;
  const moved = sampleSidePanel.setSide(
    /** @type {string} (a side's button) */ (button.dataset.side)
  );
  showSampleSide();
  sidePanelSaid('Panel on the ' + button.dataset.side + '; the page moved ' + moved + ' px');
});
showSampleSide();
