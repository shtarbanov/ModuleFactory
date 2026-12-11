/* The bare page's tooltips (tooltips/): every hint on the page, the modules' included (they are
   given 'title' as their hint attribute), shows as the app shows it; a tile reached with the
   keyboard shows its hint too. */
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
  colors: { background: 'var(--text)', text: 'var(--bg)' },
  font: '500 12px/1.3 system-ui, sans-serif'
});
