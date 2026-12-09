/* A sample of touch gestures (touchGestures/): an area to touch, with a line under it saying the
   last gesture recognized there: a hold, a drag (sideways or up and down, after a hold or a tap),
   a pinch and how far it has spread. Fingers only: on a computer, try it in the browser's device
   mode. */
const sampleTouchArea = $('sampleTouchGesturesArea');
const sayGesture = text => ($('touchGesturesOutput').textContent = text);
const sampleTouchGestures = touchGestures.create({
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
  if (sampleTouchGestures.afterTap(event)) sayGesture('A press right after a tap');
});
