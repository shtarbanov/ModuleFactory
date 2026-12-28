/* A sample symbol preview (symbolPreview/): a tank that fills and empties, its level drawn frame by
   frame and drops moving in the pipe, or a lamp that is off and on, each picked with a button. The
   line under it says which it shows and whether it plays. */
// @ts-check
import { symbolPreview } from '../symbolPreview/symbolPreview.js';
import { $ } from './pageHelpers.js';
/** @import { SymbolPreviewPicture } from '../symbolPreview/symbolPreview.js' */
const tank = (/** @type {number} */ level) =>
    `<rect x="-20" y="${20 - 40 * level}" width="40" height="${40 * level}" fill="var(--reverse)" opacity="0.5"/>` +
    '<path d="M-20 -20V20H20V-20M-50 10H-20" fill="none" stroke="currentColor" stroke-width="2"/>',
  // three drops running from one place in the pipe to another in 0.75 seconds
  drops =
    (/** @type {number} */ from, /** @type {number} */ to) =>
    (
      /** @type {SVGGElement} */ overLayer,
      /** @type {SVGGElement} */ underLayer,
      /** @type {number} */ seconds
    ) =>
      (overLayer.innerHTML = [0, 1, 2]
        .map(i => from + (to - from) * ((seconds / 0.75 + i / 3) % 1))
        .map(x => `<circle r="3" cx="${x.toFixed(1)}" cy="10" fill="var(--reverse)"/>`)
        .join('')),
  lamp = (/** @type {string} */ fill) =>
    `<circle r="16" fill="${fill}" stroke="currentColor" stroke-width="2"/>` +
    '<path d="M-6 16V24H6V16" fill="none" stroke="currentColor" stroke-width="2"/>';
/** @type {Record<string, SymbolPreviewPicture>} */
const PICTURES = {
  tank: {
    key: 'tank',
    viewBox: '-60 -30 120 60',
    backdrop: '',
    stages: [
      {
        seconds: 2,
        drawing: tank,
        motion: drops(-50, -20),
        label: (progress, playing) => (playing ? 'Filling' : `${Math.round(progress * 100)}% full`),
        highlighted: true
      },
      { seconds: 1, drawing: tank(1), motion: null, label: 'Full', highlighted: true },
      {
        seconds: 2,
        drawing: progress => tank(1 - progress),
        motion: drops(-20, -50),
        label: (progress, playing) =>
          playing ? 'Emptying' : `${Math.round((1 - progress) * 100)}% full`,
        highlighted: false
      },
      { seconds: 1, drawing: tank(0), motion: null, label: 'Empty', highlighted: false }
    ],
    restingStage: null,
    hasMotion: true
  },
  lamp: {
    key: 'lamp',
    viewBox: '-60 -30 120 60',
    backdrop: '',
    stages: [
      { seconds: 1.5, drawing: lamp('gold'), motion: null, label: 'On', highlighted: true },
      { seconds: 1.5, drawing: lamp('none'), motion: null, label: 'Off', highlighted: false }
    ],
    restingStage: 1,
    hasMotion: true
  }
};
let shown = 'tank';
const say = () =>
  ($('symbolPreviewOutput').textContent =
    `Shows the ${shown}, ` + (sampleSymbolPreview.isPlaying() ? 'playing.' : 'stopped.'));
export const sampleSymbolPreview = symbolPreview.create({
  playing: true,
  onPlayingChange: () => say(),
  playLabel: 'Play',
  stopLabel: 'Stop',
  playIcon: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  stopIcon:
    '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg>',
  hintAttribute: 'title',
  colors: {
    background: 'var(--bg)',
    line: 'var(--line)',
    text: 'var(--text)',
    label: 'var(--muted)',
    highlightedLabel: 'var(--accent)',
    play: 'var(--go)',
    stop: 'var(--stop)',
    buttonHover: 'var(--panel)'
  },
  labelFont: '600 12px system-ui, sans-serif'
});
$('sampleSymbolPreviewArea').append(sampleSymbolPreview.element);
sampleSymbolPreview.show(PICTURES[shown]);
say();
$('sampleSymbolPreviewPicture').addEventListener('click', event => {
  const button = /** @type {Element} */ (event.target).closest('button');
  if (!button) return;
  shown = button.dataset.picture || shown;
  for (const other of $('sampleSymbolPreviewPicture').querySelectorAll('button'))
    other.setAttribute('aria-pressed', String(other === button));
  sampleSymbolPreview.show(PICTURES[shown]);
  say();
});
