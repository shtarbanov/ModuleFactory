/* A sample side panel (sidePanel/): a panel of squares beside an area, in a box. Drag the splitter
   to snap the panel to whole columns of squares, nearly shut to collapse it, double-click it to
   open or collapse it, or use its arrow keys; Left and Right move the panel to that side. A line
   under the box says what happened. */
const SAMPLE_SQUARE = 24,
  SAMPLE_GAP = 6,
  SAMPLE_PADDING = 6;
$('sampleSidePanelPanel').innerHTML = '<span class="sampleSquare"></span>'.repeat(12);
const sidePanelSaid = text => {
  $('sidePanelOutput').textContent = text;
};
const sampleSidePanel = sidePanel.create({
  container: $('sampleSidePanelBox'),
  panel: $('sampleSidePanelPanel'),
  area: $('sampleSidePanelArea'),
  splitterId: 'sampleSidePanelSplitter',
  splitterLabel: 'Resize the panel',
  splitterHint: 'Drag to resize · double-click to collapse',
  hintAttribute: 'title',
  side: 'left',
  width: 96,
  collapsed: false,
  minWidth: 36,
  maxWidth: 300,
  collapsedWidth: 12,
  collapseBelow: 28,
  splitterWidth: 2,
  // a panel of n columns: n squares and the gaps between them, inside its padding
  columnWidth: () => SAMPLE_SQUARE + SAMPLE_GAP,
  edgeWidth: () => 2 * SAMPLE_PADDING - SAMPLE_GAP,
  colors: { line: 'var(--line)', active: 'var(--accent)' },
  onResize: (width, collapsed) =>
    sidePanelSaid(
      collapsed
        ? 'Collapsed (opens at ' + width + ' px)'
        : width + ' px: ' + sampleSidePanel.columns() + ' columns'
    )
});
function showSampleSide() {
  for (const button of $('sidePanelSidePicker').querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.dataset.side === sampleSidePanel.side()));
}
$('sidePanelSidePicker').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const moved = sampleSidePanel.setSide(button.dataset.side);
  showSampleSide();
  sidePanelSaid('Panel on the ' + button.dataset.side + '; the area moved ' + moved + ' px');
});
showSampleSide();
