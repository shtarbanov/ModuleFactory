/* A sample of touch gestures (touchGestures/): an area to touch, with a line under it saying the
   last gesture recognized there: a hold, a drag (sideways or up and down, after a hold or a tap),
   a press right after a tap (a double tap when both pressed the same element), a pinch and how
   far it has spread. Fingers only: on a computer, try it in the browser's device mode, where a
   double tap makes no dblclick (a mouse's double-click says so). */
// @ts-check
import { touchGestures } from '../touchGestures/touchGestures.js';
import { $ } from './pageHelpers.js';
export const sampleTouchArea = $('sampleTouchGesturesArea');
export const sayGesture = (/** @type {string} */ text) =>
  ($('touchGesturesOutput').textContent = text);
export const sampleTouchGestures = touchGestures.create({
  surface: sampleTouchArea,
  touchAction: 'none',
  holdTime: 500,
  dragDistance: 8,
  tapTime: 400,
  tapDistance: 30,
  onHold: () => sayGesture('A hold'),
  onDragStart: drag =>
    sayGesture(
      'A drag ' +
        (drag.sideways ? 'sideways' : 'up or down') +
        (drag.afterHold ? ', after a hold' : '') +
        (drag.afterTap ? ', right after a tap' : '')
    ),
  onPinchStart: () => sayGesture('A pinch'),
  onPinchMove: pinch => sayGesture('A pinch: ×' + pinch.scale.toFixed(2)),
  onPinchEnd: () => sayGesture('The pinch ended')
});
sampleTouchArea.addEventListener('pointerdown', event => {
  const tap = sampleTouchGestures.afterTap(event);
  if (tap) sayGesture(tap.target === event.target ? 'A double tap' : 'A press right after a tap');
});
sampleTouchArea.addEventListener('dblclick', () => sayGesture("The browser's dblclick"));
