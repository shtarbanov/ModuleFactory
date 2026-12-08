/* A sample side panel (sidePanel/): the page beside the sample tile panel
   (_sampleTilesForTilePanel.js), as the app holds its components panel beside the sheet. Drag the
   line between them to snap the panel to whole columns of tiles, nearly shut to collapse it,
   double-click it to open or collapse it, or use its arrow keys; Left and Right in the sidePanel
   section move the panel to that side. A line there says what happened. With the tile panel off,
   the panel is empty. */
// the tile panel's tiles and the gap between them, as its sample makes them
const SAMPLE_TILE_SIZE = 48,
  SAMPLE_TILE_GAP = 6;
// whether the tile panel's sample ran (its checklist box on)
const sampleTilesShown = moduleSwitches.isOn('tilePanel');
const sidePanelSaid = text => {
  $('sidePanelOutput').textContent = text;
};
const sampleSidePanel = sidePanel.create({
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
  collapseBelow: 56,
  splitterWidth: 2,
  columnWidth: () => SAMPLE_TILE_SIZE + SAMPLE_TILE_GAP,
  // the tiles' padding and scroll bar, less the gap after the last column
  edgeWidth: () => {
    if (!sampleTilesShown) return 2;
    const tiles = sampleTilePanel.tilesElement;
    return 8 + tiles.offsetWidth - tiles.clientWidth - SAMPLE_TILE_GAP;
  },
  colors: { line: 'var(--line)', active: 'var(--accent)' },
  onResize(width, collapsed) {
    if (sampleTilesShown) sampleTilePanel.setCollapsed(collapsed);
    sidePanelSaid(
      collapsed
        ? 'Collapsed (opens at ' + width + ' px)'
        : width + ' px: ' + sampleSidePanel.columns() + ' columns'
    );
  }
});
function showSampleSide() {
  for (const button of $('sidePanelSidePicker').querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.dataset.side === sampleSidePanel.side()));
  // the tile panel's details stick out toward the page
  if (sampleTilesShown)
    sampleTilePanel.setDetailsWiderToward(sampleSidePanel.side() === 'right' ? 'left' : 'right');
}
$('sidePanelSidePicker').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const moved = sampleSidePanel.setSide(button.dataset.side);
  showSampleSide();
  sidePanelSaid('Panel on the ' + button.dataset.side + '; the page moved ' + moved + ' px');
});
showSampleSide();
