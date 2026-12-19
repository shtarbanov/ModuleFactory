/* A sample of focus areas with a key router (focusAreaWithKeyRouter/): a drawing (a place) whose
   square the arrow keys move while it has the keys, a toolbar over it (a passing area) whose
   buttons the Left and Right keys move between, and a panel beside it (a place) taking no keys.
   A press on the drawing or the panel gives it the keys; a click on a toolbar button leaves them
   on the drawing, but Tab into the toolbar gives them to it, and Tab out gives them back. Each
   area's onKey gets the keys only while it has them. The line under it says who has the keys. */
// @ts-check
import { focusAreaWithKeyRouter } from '../focusAreaWithKeyRouter/focusAreaWithKeyRouter.js';
import { $ } from './pageHelpers.js';
const sampleDrawing = $('sampleFocusDrawing'),
  sampleToolbar = $('sampleFocusToolbar'),
  samplePanel = $('sampleFocusPanel'),
  sampleDot = $('sampleFocusDot');
export const sampleDotAt = { x: 20, y: 20 };
/** @type {Record<string, number[]>} */
const STEPS = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
/* The drawing's keys: the arrow keys move its square. */
/** @param {KeyboardEvent} event */
function drawingKey(event) {
  const step = STEPS[event.key];
  if (event.type !== 'keydown' || !step) return;
  event.preventDefault();
  sampleDotAt.x = Math.max(0, Math.min(180, sampleDotAt.x + step[0]));
  sampleDotAt.y = Math.max(40, Math.min(100, sampleDotAt.y + step[1]));
  sampleDot.style.translate = sampleDotAt.x + 'px ' + sampleDotAt.y + 'px';
}
/* The toolbar's keys: Left and Right go between its buttons. */
/** @param {KeyboardEvent} event */
function toolbarKey(event) {
  const step = STEPS[event.key];
  if (event.type !== 'keydown' || !step || !step[0]) return;
  event.preventDefault();
  const buttons = [...sampleToolbar.querySelectorAll('button')],
    at = buttons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
  buttons[(at + Math.sign(step[0]) + buttons.length) % buttons.length].focus();
}
export const sampleAreas = focusAreaWithKeyRouter.create({
  areas: [
    { id: 'drawing', element: sampleDrawing, passing: false, onKey: drawingKey },
    { id: 'toolbar', element: sampleToolbar, passing: true, onKey: toolbarKey },
    { id: 'panel', element: samplePanel, passing: false, onKey: () => {} }
  ],
  home: 'drawing',
  onChange: id => {
    $('focusAreaWithKeyRouterOutput').textContent = 'The keys go to: ' + id;
    for (const [element, name] of [
      [sampleDrawing, 'drawing'],
      [sampleToolbar, 'toolbar'],
      [samplePanel, 'panel']
    ])
      /** @type {HTMLElement} */ (element).classList.toggle('active', id === name);
  }
});
$('focusAreaWithKeyRouterOutput').textContent = 'The keys go to: drawing';
sampleDrawing.classList.add('active');
sampleToolbar.addEventListener('click', event => {
  const button = /** @type {Element} */ (event.target).closest('button');
  if (button) $('focusAreaWithKeyRouterOutput').textContent = 'Pressed ' + button.textContent;
});
