/* A sample card gallery (cardGallery/): five shapes as cards, each a drawing over its name and a
   line about it. A press picks one (again unpicks it), a double-click or Enter opens it, and the
   arrow keys pressed anywhere in the sample move the pick; a line under the gallery says what
   happened. */
// @ts-check
import { cardGallery } from '../cardGallery/cardGallery.js';
import { $ } from './pageHelpers.js';
export const sampleShapeDrawing = (/** @type {string} */ inner) =>
  '<svg viewBox="0 0 100 60" fill="none" stroke="currentColor" stroke-width="3">' +
  inner +
  '</svg>';
export const SAMPLE_GALLERY_CARDS = [
  {
    key: 'circle',
    title: 'Circle',
    text: 'Round, with no corners.',
    preview: sampleShapeDrawing('<circle cx="50" cy="30" r="22"/>')
  },
  {
    key: 'square',
    title: 'Square',
    text: 'Four equal sides.',
    preview: sampleShapeDrawing('<rect x="28" y="8" width="44" height="44"/>')
  },
  {
    key: 'triangle',
    title: 'Triangle',
    text: 'Three sides, three corners.',
    preview: sampleShapeDrawing('<path d="M50 8L74 52H26Z"/>')
  },
  {
    key: 'bar',
    title: 'Bar',
    text: 'Long and thin.',
    preview: sampleShapeDrawing('<rect x="10" y="24" width="80" height="12"/>')
  },
  {
    key: 'cross',
    title: 'Cross',
    text: 'Two lines meeting in the middle.',
    preview: sampleShapeDrawing('<path d="M30 10L70 50M70 10L30 50"/>')
  }
];
export const sampleCardGallery = cardGallery.create({
  id: 'sampleCardGallery',
  parent: $('sampleCardGalleryArea'),
  keyArea: $('cardGallerySample'),
  columns: 3,
  narrowColumns: 2,
  narrowWidth: 560,
  gap: 14,
  previewHeight: 90,
  colors: {
    surface: 'var(--bg)',
    line: 'var(--line)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    accent: 'var(--accent)',
    previewBackground: 'var(--panel)',
    pickedPreviewBackground: 'color-mix(in srgb, var(--accent) 10%, var(--panel))'
  },
  titleFont: '600 13.5px/1.45 system-ui, sans-serif',
  textFont: '12px/1.4 system-ui, sans-serif',
  onPick: key => ($('cardGalleryOutput').textContent = key ? 'Picked ' + key : 'None picked'),
  onOpen: key => ($('cardGalleryOutput').textContent = 'Opened ' + key)
});
sampleCardGallery.show(SAMPLE_GALLERY_CARDS);
