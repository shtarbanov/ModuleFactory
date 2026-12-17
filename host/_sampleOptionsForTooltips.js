/* The bare page's tooltips (tooltips/): every hint on the page, the modules' included (they are
   given 'title' as their hint attribute), shows as the app shows it; a tile reached with the
   keyboard shows its hint too; a tile's hint has a picture above it, a ring growing, and shows
   above the tile. */
// @ts-check
import { tooltips } from '../tooltips/tooltips.js';
export const pageTooltips = tooltips.create({
  id: 'pageTooltip',
  parent: document.body,
  attribute: 'data-hint',
  readTitles: true,
  noHintsInside: '',
  hintOnFocus: '.tilePanelTile',
  delay: 350,
  againWithin: 600,
  picture: element =>
    element.matches('.tilePanelTile')
      ? '<svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor"><circle cx="20" cy="20" r="6"><animate attributeName="r" values="4;16;4" dur="2s" repeatCount="indefinite"/></circle></svg>'
      : '',
  above: '.tilePanelTile',
  colors: { background: 'var(--text)', text: 'var(--bg)' },
  font: '500 12px/1.3 system-ui, sans-serif'
});
