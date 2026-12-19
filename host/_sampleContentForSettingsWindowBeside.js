/* A sample window below a button (windowBeside/ with placement 'below'): the Settings button opens
   it, with a body as tall as its sample text, which More adds to; a press in it makes it active,
   one outside not. On a screen 480 pixels wide or less it opens over the page (coverWidth). */
// @ts-check
import { windowBeside } from '../windowBeside/windowBeside.js';
import { $, icon } from './pageHelpers.js';
export const windowBelow = windowBeside.create({
  id: 'windowBelow',
  parent: document.body,
  placement: 'below',
  coverWidth: 480,
  title: 'Settings',
  showTitle: false,
  buttons: [
    {
      name: 'more',
      label: 'More',
      hint: 'Add a line',
      icon: icon('<path d="M12 5v14M5 12h14"/>'),
      onClick: () => {
        windowBelow.body.insertAdjacentHTML('beforeend', '<p>Another line of sample text.</p>');
        windowBelow.place();
      }
    },
    {
      name: 'close',
      label: 'Close',
      hint: 'Close',
      icon: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
      onClick: () => windowBelow.close()
    }
  ],
  hintAttribute: 'title',
  resizeLabel: 'Resize the window',
  resizeHint: 'Drag to resize (double-click: original size)',
  size: { width: 260, bodyHeight: 'content' },
  minSize: { width: 'content', bodyHeight: 60 },
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    shadow: 'var(--shadow)'
  },
  titleFont: '600 14px system-ui, sans-serif',
  onResize: () => {},
  // the window pressed is active; a press outside it (below) makes it not
  onPress: () => windowBelow.setActive(true),
  onClose: () => $('openWindowBelow').setAttribute('aria-expanded', 'false'),
  staysOpenFor: () => false,
  onDragDetach: null
});
windowBelow.body.innerHTML =
  '<p>A window below its button, as tall as what is in it.</p><p>More adds a line.</p>';
$('openWindowBelow').addEventListener('click', () => {
  if (windowBelow.isOpen()) return windowBelow.close();
  windowBelow.open(() => $('openWindowBelow'));
  $('openWindowBelow').setAttribute('aria-expanded', 'true');
});

/* A press outside the active window makes it no longer active (as a host page says which is);
   only then, so that other presses leave the window untouched (the Module Inspector). */
document.addEventListener(
  'pointerdown',
  event => {
    if (windowBelow.isActive() && !event.composedPath().includes(windowBelow.element))
      windowBelow.setActive(false);
  },
  true
);
// the sample has no router: a key with the focus in the window, or nowhere, is handed to it
// (Escape closing one window, Tab going through it as if it sat after its button); Tab on its
// button goes into it
addEventListener('keydown', event => {
  const focused = document.activeElement;
  if (event.defaultPrevented || !windowBelow.isOpen()) return;
  if (!focused || focused === document.body || windowBelow.element.contains(focused))
    windowBelow.keydown(event);
  else windowBelow.tabFromButton(event);
});
