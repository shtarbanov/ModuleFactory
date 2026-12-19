/* A sample of focus areas (focusAreas/): a drawing (a place) whose square the arrow keys move
   while it has the keys, a toolbar over it (a passing area) whose buttons the Left and Right keys
   move between, and a panel beside it (a place). A press on the drawing or the panel gives it the
   keys; a click on a toolbar button leaves them on the drawing, but Tab into the toolbar gives
   them to it, and Tab out gives them back. The line under it says who has the keys. Keys pressed
   in another part of the page (a field, another sample) are left to it. */
// @ts-check
import { focusAreas } from '../focusAreas/focusAreas.js';
import { $ } from './pageHelpers.js';
const sampleDrawing = $('sampleFocusDrawing'),
  sampleToolbar = $('sampleFocusToolbar'),
  samplePanel = $('sampleFocusPanel'),
  sampleDot = $('sampleFocusDot');
export const sampleAreas = focusAreas.create({
  areas: [
    { id: 'drawing', element: sampleDrawing, passing: false },
    { id: 'toolbar', element: sampleToolbar, passing: true },
    { id: 'panel', element: samplePanel, passing: false }
  ],
  home: 'drawing',
  onChange: id => {
    $('focusAreasOutput').textContent = 'The keys go to: ' + id;
    for (const [element, name] of [
      [sampleDrawing, 'drawing'],
      [sampleToolbar, 'toolbar'],
      [samplePanel, 'panel']
    ])
      /** @type {HTMLElement} */ (element).classList.toggle('active', id === name);
  }
});
$('focusAreasOutput').textContent = 'The keys go to: drawing';
sampleDrawing.classList.add('active');
export const sampleDotAt = { x: 20, y: 20 };
addEventListener('keydown', event => {
  const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[
    event.key
  ];
  // a key for another part of the page (a field, a slider of another sample) is left to it: the
  // sample takes only keys pressed with nothing focused, or in its own areas
  const target = /** @type {Element} */ (event.target);
  if (!step || (target !== document.body && !sampleAreas.areaOf(target))) return;
  const area = sampleAreas.active();
  if (area === 'drawing') {
    event.preventDefault();
    sampleDotAt.x = Math.max(0, Math.min(180, sampleDotAt.x + step[0]));
    sampleDotAt.y = Math.max(40, Math.min(100, sampleDotAt.y + step[1]));
    sampleDot.style.translate = sampleDotAt.x + 'px ' + sampleDotAt.y + 'px';
  } else if (area === 'toolbar' && step[0]) {
    event.preventDefault();
    const buttons = [...sampleToolbar.querySelectorAll('button')],
      at = buttons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    buttons[(at + Math.sign(step[0]) + buttons.length) % buttons.length].focus();
  }
});
sampleToolbar.addEventListener('click', event => {
  const button = /** @type {Element} */ (event.target).closest('button');
  if (button) $('focusAreasOutput').textContent = 'Pressed ' + button.textContent;
});
