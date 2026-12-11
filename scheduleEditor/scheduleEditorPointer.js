/* Pointer input on the timeline: what a press does depends on what it lands on (a handle, a step's
   top, the + or −, the ruler, the scrollbar, empty space); then dragging, letting go, double-clicks,
   and the wheel, which zooms around the pointer or moves along the timeline. With fingers, a hold
   opens the right-click menu and two fingers pinch to zoom, as the host tells (fingerHeld,
   pinchStart, pinchMove, pinchEnd: from a touchGestures module on the timeline's drawing). */
import { scheduleEditorHelpers } from './scheduleEditorHelpers.js';
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorView } from './scheduleEditorView.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorLengthTyping } from './scheduleEditorLengthTyping.js';
import { scheduleEditorMenus } from './scheduleEditorMenus.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';

export const scheduleEditorPointer = (() => {
  const { clamp, snapToTenth } = scheduleEditorHelpers;
  const limits = () => scheduleEditorModel.limits();
  // the drag under way, with what it holds and what it needs from the press; null when none
  let dragging = null;
  // the host's afterTap(event): a finger's press right after a tap gives that tap's pointerdown
  let afterTap = null;
  const pointerPosition = event => scheduleEditorView.pointerPosition(event);
  const redraw = () => scheduleEditorActions.redraw();
  const wave = () => scheduleEditorView.elements().wave;

  // ---- fingers, as the host tells: a hold, and two fingers pinching ----
  // a pinch under way; null when none
  let pinching = null;
  // a finger held still: the drag it began is dropped, and the menu opens instead (the + and −,
  // the Repeat box, the scrollbar and the end arrow have none)
  function fingerHeld(down) {
    if (pinching) return;
    const hit = scheduleEditorView.hitOf(down);
    if (['add', 'minus', 'repeat', 'scrollbar', 'goToEnd'].some(key => hit[key] !== undefined))
      return;
    cancelDrag();
    scheduleEditorMenus.openMenuAt({
      clientX: down.clientX,
      clientY: down.clientY,
      target: down.target,
      pointerType: 'touch',
      preventDefault() {}
    });
  }
  // drops the drag under way and any change it made
  function cancelDrag() {
    if (!dragging) return;
    dragging = null;
    scheduleEditorModel.cancelEdit();
    scheduleEditorView.cancelFreeze();
    redraw();
  }
  // the time under a point, and how far into the plot the point is
  function plotPoint(clientX) {
    const left = scheduleEditorView.margin.left,
      pw = scheduleEditorView.plotWidth(),
      x = clientX - scheduleEditorView.timeline().getBoundingClientRect().left;
    return clamp(x, left, left + pw) - left;
  }
  // a second finger: what the first began is dropped; middle is the fingers' middle on the screen
  function pinchStart(middle) {
    cancelDrag();
    const T = scheduleEditorModel.timelineLength(),
      view = scheduleEditorView.view(),
      span = view ? view.span : T,
      start = view ? view.start : 0;
    pinching = {
      span,
      timeAtMiddle: start + (plotPoint(middle.x) * span) / scheduleEditorView.plotWidth()
    };
  }
  // the time first under the fingers' middle stays under it, and the span shrinks as they spread
  function pinchMove({ scale, middle }) {
    if (!pinching) return;
    const T = scheduleEditorModel.timelineLength(),
      pw = scheduleEditorView.plotWidth(),
      span = clamp(pinching.span / scale, 0.3, Math.max(T, pinching.span)),
      start = pinching.timeAtMiddle - (plotPoint(middle.x) * span) / pw;
    scheduleEditorView.setView({ span, start: clamp(start, 0, Math.max(0, T - span)) });
    scheduleEditorDrawing.draw();
  }
  function pinchEnd() {
    pinching = null;
  }

  // ---- double-clicks and double taps: typing a length ----
  // what a press hits besides a step or the delay
  const OTHER_PRESSES = [
    'goToEnd',
    'repeat',
    'scrollbar',
    'delayHandle',
    'edge',
    'minus',
    'add',
    'ruler'
  ];
  // what a press types the length of on a double-click: 'delay', a step's index (its top or its
  // area), or null (anything else)
  function lengthPressed(event) {
    const hit = scheduleEditorView.hitOf(event);
    if (hit.delayArea !== undefined || hit.delayLabel !== undefined) return 'delay';
    if (hit.stepTop !== undefined) return +hit.stepTop;
    if (OTHER_PRESSES.some(key => hit[key] !== undefined)) return null;
    const i = scheduleEditorView.stepAt(pointerPosition(event));
    return i >= 0 ? i : null;
  }
  // the second press of a double-click or double tap: what the first press began is dropped, and
  // the length pressed opens for typing
  function typeLengthPressed(event, which) {
    cancelDrag();
    event.preventDefault();
    if (which !== 'delay') scheduleEditorModel.select(which);
    scheduleEditorLengthTyping.open(which);
  }
  // a finger's double tap: the host's afterTap gives the tap before, which pressed the same length
  function isTimelineDoubleTap(event) {
    const tap = event.pointerType === 'touch' ? afterTap(event) : null;
    if (!tap) return false;
    const which = lengthPressed(event);
    return which !== null && lengthPressed(tap) === which;
  }
  // a mouse's or pen's double-click, as the browser counts presses: the second press's mousedown,
  // just after its pointerdown, has detail 2 (a host's touchGestures blocks those that taps make)
  function mouseDown(event) {
    if (event.detail !== 2) return;
    const which = lengthPressed(event);
    if (which !== null) typeLengthPressed(event, which);
  }

  // ---- pressing ----
  function press(event) {
    if (event.pointerType === 'touch') {
      wave().setPointerCapture(event.pointerId);
      // (a second finger is the pinch's)
      if (pinching) return;
    }
    // only the main button edits; the right button opens the menu
    if (event.button !== 0) return;
    if (isTimelineDoubleTap(event)) return typeLengthPressed(event, lengthPressed(event));
    const hit = scheduleEditorView.hitOf(event);
    // (the delay's area does nothing on one press: a double-click types its length)
    if (hit.delayArea !== undefined || hit.delayLabel !== undefined) return;
    if (hit.goToEnd !== undefined) goToEnd();
    else if (hit.repeat !== undefined) scheduleEditorMenus.toggleRepeatMenu();
    else if (hit.scrollbar !== undefined)
      startDrag(event, {
        scrollbar: true,
        pressX: pointerPosition(event).x,
        viewStartAtPress: scheduleEditorView.view().start
      });
    else if (hit.delayHandle !== undefined) pressDelayHandle(event);
    else if (hit.edge !== undefined) pressEdge(event, +hit.edge);
    else if (hit.minus !== undefined) pressMinus();
    else if (hit.add !== undefined) pressAdd(event);
    else if (hit.stepTop !== undefined) pressStepTop(event, +hit.stepTop);
    else if (hit.ruler !== undefined) pressRuler(event);
    else pressEmpty(event);
  }
  function startDrag(event, record) {
    dragging = record;
    wave().setPointerCapture(event.pointerId);
    redraw();
  }
  function goToEnd() {
    const view = scheduleEditorView.view();
    if (view)
      scheduleEditorView.setView({
        span: view.span,
        start: scheduleEditorModel.timelineLength() - view.span
      });
    scheduleEditorDrawing.draw();
  }
  function pressDelayHandle(event) {
    scheduleEditorModel.beginEdit();
    scheduleEditorView.freeze();
    startDrag(event, {
      delayHandle: true,
      scaleAtPress: scheduleEditorView.pixelsPerSecond(),
      pressX: pointerPosition(event).x,
      delayAtPress: scheduleEditorModel.delay()
    });
  }
  function pressEdge(event, i) {
    scheduleEditorModel.beginEdit();
    scheduleEditorView.freeze();
    startDrag(event, {
      edge: i,
      scaleAtPress: scheduleEditorView.pixelsPerSecond(),
      viewStartAtPress: scheduleEditorView.viewStart()
    });
  }
  function pressMinus() {
    scheduleEditorModel.beginEdit();
    scheduleEditorView.pinScale();
    const selected = scheduleEditorModel.selectedStep();
    scheduleEditorModel.removeStep(
      selected >= 0 ? selected : scheduleEditorModel.steps().length - 1
    );
    scheduleEditorActions.commit();
  }
  // the + adds a step in another state; a click makes it as long as the last step, a drag sets its length
  function pressAdd(event) {
    scheduleEditorModel.beginEdit();
    if (scheduleEditorView.isZoomedIn()) {
      scheduleEditorView.setView(null);
      scheduleEditorDrawing.draw();
    }
    const steps = scheduleEditorModel.steps(),
      last = steps[steps.length - 1];
    scheduleEditorModel.addStep(scheduleEditorModel.otherState(last.state), limits().stepMin);
    scheduleEditorView.freeze();
    startDrag(event, {
      edge: scheduleEditorModel.steps().length - 1,
      scaleAtPress: scheduleEditorView.pixelsPerSecond(),
      viewStartAtPress: scheduleEditorView.viewStart(),
      added: true,
      pressX: pointerPosition(event).x,
      lastLength: last.seconds
    });
  }
  function pressStepTop(event, i) {
    scheduleEditorModel.select(i);
    scheduleEditorModel.beginEdit();
    scheduleEditorView.freeze();
    startDrag(event, { stepTop: i, moved: false });
  }
  function pressRuler(event) {
    const view = scheduleEditorView.view(),
      start = view ? view.start : 0;
    startDrag(event, {
      ruler: true,
      viewStartAtPress: start,
      grabbedTime: Math.max(start + 0.05, scheduleEditorView.timeAt(pointerPosition(event).x))
    });
  }
  // empty space: a drag pans when zoomed in (a double-click on a step's area types its length)
  function pressEmpty(event) {
    scheduleEditorModel.select(-1);
    if (!scheduleEditorView.isZoomedIn()) return redraw();
    startDrag(event, {
      pan: true,
      pressX: pointerPosition(event).x,
      viewStartAtPress: scheduleEditorView.view().start
    });
  }

  // ---- dragging ----
  function move(event) {
    if (pinching) return;
    if (!dragging) return;
    const p = pointerPosition(event);
    dragging.pointer = p;
    // a click on the + adds a step as long as the last one; only a real drag sets its length
    if (dragging.added && Math.abs(p.x - dragging.pressX) < 4) return;
    if (dragging.ruler) stretchView(p);
    else if (dragging.pan) panView(p);
    else if (dragging.scrollbar) scrollView(p);
    else if (dragging.delayHandle) moveDelay(p);
    else if (dragging.edge !== undefined) moveEdge(p);
    else moveStepTop(p);
    scheduleEditorDrawing.draw();
  }
  function stretchView(p) {
    const span = clamp(
      ((dragging.grabbedTime - dragging.viewStartAtPress) * scheduleEditorView.plotWidth()) /
        Math.max(8, p.x - scheduleEditorView.margin.left),
      0.3,
      50 * scheduleEditorModel.timelineLength()
    );
    scheduleEditorView.setView({ span, start: dragging.viewStartAtPress });
  }
  // keeps the view's span and moves its start, within the timeline
  function moveViewTo(start) {
    const span = scheduleEditorView.view().span;
    scheduleEditorView.setView({
      span,
      start: clamp(start, 0, scheduleEditorModel.timelineLength() - span)
    });
  }
  function panView(p) {
    moveViewTo(
      dragging.viewStartAtPress - (p.x - dragging.pressX) / scheduleEditorView.pixelsPerSecond()
    );
  }
  function scrollView(p) {
    moveViewTo(
      dragging.viewStartAtPress +
        ((p.x - dragging.pressX) * scheduleEditorModel.timelineLength()) /
          scheduleEditorView.plotWidth()
    );
  }
  function moveDelay(p) {
    scheduleEditorModel.setDelay(
      clamp(
        snapToTenth(dragging.delayAtPress + (p.x - dragging.pressX) / dragging.scaleAtPress),
        0,
        limits().secondsMax
      )
    );
    scheduleEditorView.keepWholeTimelineShown(dragging.scaleAtPress);
  }
  function moveEdge(p) {
    dragging.added = false;
    const i = dragging.edge,
      t = snapToTenth(
        (p.x - scheduleEditorView.margin.left) / dragging.scaleAtPress +
          dragging.viewStartAtPress -
          scheduleEditorModel.stepStartTimes()[i]
      );
    // dragged back to its start: the step shrinks to nothing and goes when it is let go
    dragging.removing = scheduleEditorModel.steps().length > 1 && t < 0.05;
    scheduleEditorModel.setStepSeconds(
      i,
      dragging.removing ? 0 : clamp(t, limits().stepMin, limits().secondsMax)
    );
    scheduleEditorView.keepWholeTimelineShown(dragging.scaleAtPress);
  }
  // the top snaps to the nearest state; dragged out of the timeline, the step goes when it is let go
  function moveStepTop(p) {
    const { y, H } = scheduleEditorView.geometry();
    dragging.out = scheduleEditorModel.steps().length > 1 && (p.y < -24 || p.y > H + 24);
    if (dragging.out) return;
    const nearest = scheduleEditorModel
      .stateNames()
      .reduce((a, b) => (Math.abs(y(b) - p.y) < Math.abs(y(a) - p.y) ? b : a));
    if (nearest !== scheduleEditorModel.steps()[dragging.stepTop].state) {
      scheduleEditorModel.setStepState(dragging.stepTop, nearest);
      dragging.moved = true;
    }
  }
  // a finger or the button let go
  function release(event) {
    if (pinching) return;
    endDrag();
  }
  function endDrag() {
    if (!dragging) return;
    if (dragging.added) {
      scheduleEditorModel.setStepSeconds(dragging.edge, dragging.lastLength);
      scheduleEditorView.cancelFreeze();
      const view = scheduleEditorView.view();
      if (view && scheduleEditorView.overflows(view.span)) scheduleEditorView.setView(null);
    }
    if (dragging.out) scheduleEditorModel.removeStep(dragging.stepTop);
    else if (dragging.removing) scheduleEditorModel.removeStep(dragging.edge);
    else if (dragging.moved) scheduleEditorModel.mergeSameStates();
    scheduleEditorView.unfreeze();
    dragging = null;
    scheduleEditorActions.commit();
  }

  // ---- the wheel: zooms around the pointer; sideways (or with Shift) it moves along the timeline ----
  function wheel(event) {
    if (dragging) return;
    event.preventDefault();
    const T = scheduleEditorModel.timelineLength(),
      view = scheduleEditorView.view(),
      left = scheduleEditorView.margin.left,
      pw = scheduleEditorView.plotWidth(),
      intoPlot =
        clamp(
          event.clientX - scheduleEditorView.timeline().getBoundingClientRect().left,
          left,
          left + pw
        ) - left;
    let span = view ? view.span : T,
      start = view ? view.start : 0;
    const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX,
      dy = event.shiftKey ? 0 : event.deltaY;
    if (Math.abs(dy) >= Math.abs(dx)) {
      const k = event.deltaMode === 1 ? 40 : 1,
        timeUnderPointer = start + (intoPlot * span) / pw;
      span = clamp(span * Math.exp(dy * k * 0.0018), 0.3, Math.max(T, span));
      start = timeUnderPointer - (intoPlot * span) / pw;
    } else start += (dx * span) / pw;
    scheduleEditorView.setView({ span, start: clamp(start, 0, Math.max(0, T - span)) });
    scheduleEditorDrawing.draw();
  }

  // listens to the drawing that scheduleEditorView.build() made
  function attach(options) {
    afterTap = options.afterTap;
    wave().addEventListener('pointerdown', press);
    wave().addEventListener('mousedown', mouseDown);
    wave().addEventListener('pointermove', move);
    wave().addEventListener('pointerup', release);
    wave().addEventListener('pointercancel', release);
    scheduleEditorView.timeline().addEventListener('wheel', wheel, { passive: false });
  }

  return { attach, drag: () => dragging, fingerHeld, pinchStart, pinchMove, pinchEnd };
})();
