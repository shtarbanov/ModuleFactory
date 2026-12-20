/* Pointer input on the timeline: what a press does depends on what it lands on (a handle, a step's
   top, the + or −, the ruler, the scrollbar, empty space); then dragging, letting go, double-clicks,
   and the wheel, which zooms around the pointer or moves along the timeline. With fingers, a hold
   opens the right-click menu and two fingers pinch to zoom, as the host tells (fingerHeld,
   pinchStart, pinchMove, pinchEnd: from a touchGestures module on the timeline's drawing). */
// @ts-check
import { scheduleEditorNumbers } from './scheduleEditorNumbers.js';
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorLayout } from './scheduleEditorLayout.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorLengthTyping } from './scheduleEditorLengthTyping.js';
import { scheduleEditorMenus } from './scheduleEditorMenus.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';
/** @import { ScheduleEditorOptions, ScheduleEditorPoint } from './scheduleEditor.js' */
/** @import { ScheduleEditorView, ScheduleEditorPress } from './scheduleEditorLayout.js' */
/** A drag under way: what it holds (an edge or a step's top: its index, -1 for none; or one of the
   others, true) and what it needs from the press.
 * @typedef {object} ScheduleEditorDrag
 * @property {boolean} scrollbar
 * @property {boolean} ruler
 * @property {boolean} pan
 * @property {boolean} delayHandle
 * @property {number} edge
 * @property {number} stepTop
 * @property {boolean} added a step added by the +, as long as the last one until really dragged
 * @property {boolean} moved a step's top moved to another state
 * @property {boolean} removing an edge dragged back to its step's start
 * @property {boolean} out a step's top dragged out of the timeline
 * @property {number} pressX
 * @property {number} viewStartAtPress
 * @property {number} scaleAtPress
 * @property {number} delayAtPress
 * @property {number} lastLength
 * @property {number} grabbedTime
 * @property {{ x: number, y: number } | null} pointer where it is now, once it moved */

export const scheduleEditorPointer = (() => {
  const { clamp, snapToTenth } = scheduleEditorNumbers;
  const limits = () => scheduleEditorModel.limits();
  // the drag under way, with what it holds and what it needs from the press; null when none
  /** @type {ScheduleEditorDrag | null} */
  let dragging = null;
  // the drag under way, in what is called only while there is one
  const held = () => /** @type {ScheduleEditorDrag} (a drag is under way) */ (dragging);
  // a drag holding what fields say, with nothing else
  /** @param {Partial<ScheduleEditorDrag>} fields @returns {ScheduleEditorDrag} */
  const newDrag = fields => ({
    scrollbar: false,
    ruler: false,
    pan: false,
    delayHandle: false,
    edge: -1,
    stepTop: -1,
    added: false,
    moved: false,
    removing: false,
    out: false,
    pressX: 0,
    viewStartAtPress: 0,
    scaleAtPress: 0,
    delayAtPress: 0,
    lastLength: 0,
    grabbedTime: 0,
    pointer: null,
    ...fields
  });
  // the host's afterTap(event): a finger's press right after a tap gives that tap's pointerdown
  /** @type {ScheduleEditorOptions['afterTap'] | null} */
  let afterTap = null;
  const pointerPosition = (/** @type {{ clientX: number, clientY: number }} */ event) =>
    scheduleEditorLayout.pointerPosition(event);
  // the view while zoomed in, which there is then
  const shownView = () =>
    /** @type {ScheduleEditorView} (zoomed in, so there is one) */ (scheduleEditorLayout.view());
  const redraw = () => scheduleEditorActions.redraw();
  const wave = () => scheduleEditorLayout.elements().wave;

  // ---- fingers, as the host tells: a hold, and two fingers pinching ----
  // a pinch under way; null when none
  /** @type {{ span: number, timeAtMiddle: number } | null} */
  let pinching = null;
  // a finger held still: the drag it began is dropped, and the menu opens instead (the + and −,
  // the Repeat box, the scrollbar and the end arrow have none)
  /** @param {PointerEvent} down */
  function fingerHeld(down) {
    if (pinching) return;
    const hit = scheduleEditorLayout.hitOf(down);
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
    scheduleEditorLayout.cancelFreeze();
    redraw();
  }
  // the time under a point, and how far into the plot the point is
  /** @param {number} clientX */
  function plotPoint(clientX) {
    const left = scheduleEditorLayout.margin.left,
      pw = scheduleEditorLayout.plotWidth(),
      x = clientX - scheduleEditorLayout.timeline().getBoundingClientRect().left;
    return clamp(x, left, left + pw) - left;
  }
  // a second finger: what the first began is dropped; middle is the fingers' middle on the screen
  /** @param {ScheduleEditorPoint} middle */
  function pinchStart(middle) {
    cancelDrag();
    const T = scheduleEditorModel.timelineLength(),
      view = scheduleEditorLayout.view(),
      span = view ? view.span : T,
      start = view ? view.start : 0;
    pinching = {
      span,
      timeAtMiddle: start + (plotPoint(middle.x) * span) / scheduleEditorLayout.plotWidth()
    };
  }
  // the time first under the fingers' middle stays under it, and the span shrinks as they spread
  /** @param {{ scale: number, middle: ScheduleEditorPoint }} pinch */
  function pinchMove({ scale, middle }) {
    if (!pinching) return;
    const T = scheduleEditorModel.timelineLength(),
      pw = scheduleEditorLayout.plotWidth(),
      span = clamp(pinching.span / scale, 0.3, Math.max(T, pinching.span)),
      start = pinching.timeAtMiddle - (plotPoint(middle.x) * span) / pw;
    scheduleEditorLayout.setView({ span, start: clamp(start, 0, Math.max(0, T - span)) });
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
  /** @param {ScheduleEditorPress} event @returns {number | 'delay' | null} */
  function lengthPressed(event) {
    const hit = scheduleEditorLayout.hitOf(event);
    if (hit.delayArea !== undefined || hit.delayLabel !== undefined) return 'delay';
    if (hit.stepTop !== undefined) return +hit.stepTop;
    if (OTHER_PRESSES.some(key => hit[key] !== undefined)) return null;
    const i = scheduleEditorLayout.stepAt(pointerPosition(event));
    return i >= 0 ? i : null;
  }
  // the second press of a double-click or double tap: what the first press began is dropped, and
  // the length pressed opens for typing
  /** @param {Event} event @param {number | 'delay'} which */
  function typeLengthPressed(event, which) {
    cancelDrag();
    event.preventDefault();
    if (which !== 'delay') scheduleEditorModel.select(which);
    scheduleEditorLengthTyping.open(which);
  }
  // a finger's double tap: the host's afterTap gives the tap before, which pressed the same length
  /** @param {PointerEvent} event */
  function isTimelineDoubleTap(event) {
    const tap =
      event.pointerType === 'touch'
        ? /** @type {ScheduleEditorOptions['afterTap']} (set by attach) */ (afterTap)(event)
        : null;
    if (!tap) return false;
    const which = lengthPressed(event);
    return which !== null && lengthPressed(tap) === which;
  }
  // a mouse's or pen's double-click, as the browser counts presses: the second press's mousedown,
  // just after its pointerdown, has detail 2 (a host's touchGestures blocks those that taps make)
  /** @param {MouseEvent} event */
  function mouseDown(event) {
    if (event.detail !== 2) return;
    const which = lengthPressed(event);
    if (which !== null) typeLengthPressed(event, which);
  }

  // ---- pressing ----
  /** @param {PointerEvent} event */
  function press(event) {
    if (event.pointerType === 'touch') {
      wave().setPointerCapture(event.pointerId);
      // (a second finger is the pinch's)
      if (pinching) return;
    }
    // only the main button edits; the right button opens the menu
    if (event.button !== 0) return;
    if (isTimelineDoubleTap(event))
      return typeLengthPressed(
        event,
        /** @type {number | 'delay'} (a double tap is on a length) */ (lengthPressed(event))
      );
    const hit = scheduleEditorLayout.hitOf(event);
    // (the delay's area does nothing on one press: a double-click types its length)
    if (hit.delayArea !== undefined || hit.delayLabel !== undefined) return;
    if (hit.goToEnd !== undefined) goToEnd();
    else if (hit.repeat !== undefined) scheduleEditorMenus.toggleRepeatMenu();
    else if (hit.scrollbar !== undefined)
      startDrag(event, {
        scrollbar: true,
        pressX: pointerPosition(event).x,
        viewStartAtPress: shownView().start
      });
    else if (hit.delayHandle !== undefined) pressDelayHandle(event);
    else if (hit.edge !== undefined) pressEdge(event, +hit.edge);
    else if (hit.minus !== undefined) pressMinus();
    else if (hit.add !== undefined) pressAdd(event);
    else if (hit.stepTop !== undefined) pressStepTop(event, +hit.stepTop);
    else if (hit.ruler !== undefined) pressRuler(event);
    else pressEmpty(event);
  }
  /** @param {PointerEvent} event @param {Partial<ScheduleEditorDrag>} record */
  function startDrag(event, record) {
    dragging = newDrag(record);
    wave().setPointerCapture(event.pointerId);
    redraw();
  }
  function goToEnd() {
    const view = scheduleEditorLayout.view();
    if (view)
      scheduleEditorLayout.setView({
        span: view.span,
        start: scheduleEditorModel.timelineLength() - view.span
      });
    scheduleEditorDrawing.draw();
  }
  /** @param {PointerEvent} event */
  function pressDelayHandle(event) {
    scheduleEditorModel.beginEdit();
    scheduleEditorLayout.freeze();
    startDrag(event, {
      delayHandle: true,
      scaleAtPress: scheduleEditorLayout.pixelsPerSecond(),
      pressX: pointerPosition(event).x,
      delayAtPress: scheduleEditorModel.delay()
    });
  }
  /** @param {PointerEvent} event @param {number} i */
  function pressEdge(event, i) {
    scheduleEditorModel.beginEdit();
    scheduleEditorLayout.freeze();
    startDrag(event, {
      edge: i,
      scaleAtPress: scheduleEditorLayout.pixelsPerSecond(),
      viewStartAtPress: scheduleEditorLayout.viewStart()
    });
  }
  function pressMinus() {
    scheduleEditorModel.beginEdit();
    scheduleEditorLayout.pinScale();
    const selected = scheduleEditorModel.selectedStep();
    scheduleEditorModel.removeStep(
      selected >= 0 ? selected : scheduleEditorModel.steps().length - 1
    );
    scheduleEditorActions.commit();
  }
  // the + adds a step in another state; a click makes it as long as the last step, a drag sets its length
  /** @param {PointerEvent} event */
  function pressAdd(event) {
    scheduleEditorModel.beginEdit();
    if (scheduleEditorLayout.isZoomedIn()) {
      scheduleEditorLayout.setView(null);
      scheduleEditorDrawing.draw();
    }
    const steps = scheduleEditorModel.steps(),
      last = steps[steps.length - 1];
    scheduleEditorModel.addStep(scheduleEditorModel.otherState(last.state), limits().stepMin);
    scheduleEditorLayout.freeze();
    startDrag(event, {
      edge: scheduleEditorModel.steps().length - 1,
      scaleAtPress: scheduleEditorLayout.pixelsPerSecond(),
      viewStartAtPress: scheduleEditorLayout.viewStart(),
      added: true,
      pressX: pointerPosition(event).x,
      lastLength: last.seconds
    });
  }
  /** @param {PointerEvent} event @param {number} i */
  function pressStepTop(event, i) {
    scheduleEditorModel.select(i);
    scheduleEditorModel.beginEdit();
    scheduleEditorLayout.freeze();
    startDrag(event, { stepTop: i, moved: false });
  }
  /** @param {PointerEvent} event */
  function pressRuler(event) {
    const view = scheduleEditorLayout.view(),
      start = view ? view.start : 0;
    startDrag(event, {
      ruler: true,
      viewStartAtPress: start,
      grabbedTime: Math.max(start + 0.05, scheduleEditorLayout.timeAt(pointerPosition(event).x))
    });
  }
  // empty space: a drag pans when zoomed in (a double-click on a step's area types its length)
  /** @param {PointerEvent} event */
  function pressEmpty(event) {
    scheduleEditorModel.select(-1);
    if (!scheduleEditorLayout.isZoomedIn()) return redraw();
    startDrag(event, {
      pan: true,
      pressX: pointerPosition(event).x,
      viewStartAtPress: shownView().start
    });
  }

  // ---- dragging ----
  /** @param {PointerEvent} event */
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
    else if (dragging.edge >= 0) moveEdge(p);
    else moveStepTop(p);
    scheduleEditorDrawing.draw();
  }
  /** @typedef {{ x: number, y: number }} Place where the pointer is on the drawing */
  /** @param {Place} p */
  function stretchView(p) {
    const d = held();
    const span = clamp(
      ((d.grabbedTime - d.viewStartAtPress) * scheduleEditorLayout.plotWidth()) /
        Math.max(8, p.x - scheduleEditorLayout.margin.left),
      0.3,
      50 * scheduleEditorModel.timelineLength()
    );
    scheduleEditorLayout.setView({ span, start: d.viewStartAtPress });
  }
  // keeps the view's span and moves its start, within the timeline
  /** @param {number} start */
  function moveViewTo(start) {
    const span = shownView().span;
    scheduleEditorLayout.setView({
      span,
      start: clamp(start, 0, scheduleEditorModel.timelineLength() - span)
    });
  }
  /** @param {Place} p */
  function panView(p) {
    const d = held();
    moveViewTo(d.viewStartAtPress - (p.x - d.pressX) / scheduleEditorLayout.pixelsPerSecond());
  }
  /** @param {Place} p */
  function scrollView(p) {
    const d = held();
    moveViewTo(
      d.viewStartAtPress +
        ((p.x - d.pressX) * scheduleEditorModel.timelineLength()) / scheduleEditorLayout.plotWidth()
    );
  }
  /** @param {Place} p */
  function moveDelay(p) {
    const d = held();
    scheduleEditorModel.setDelay(
      clamp(snapToTenth(d.delayAtPress + (p.x - d.pressX) / d.scaleAtPress), 0, limits().secondsMax)
    );
    scheduleEditorLayout.keepWholeTimelineShown(d.scaleAtPress);
  }
  /** @param {Place} p */
  function moveEdge(p) {
    const d = held();
    d.added = false;
    const i = d.edge,
      t = snapToTenth(
        (p.x - scheduleEditorLayout.margin.left) / d.scaleAtPress +
          d.viewStartAtPress -
          scheduleEditorModel.stepStartTimes()[i]
      );
    // dragged back to its start: the step shrinks to nothing and goes when it is let go
    d.removing = scheduleEditorModel.steps().length > 1 && t < 0.05;
    scheduleEditorModel.setStepSeconds(
      i,
      d.removing ? 0 : clamp(t, limits().stepMin, limits().secondsMax)
    );
    scheduleEditorLayout.keepWholeTimelineShown(d.scaleAtPress);
  }
  // the top snaps to the nearest state; dragged out of the timeline, the step goes when it is let go
  /** @param {Place} p */
  function moveStepTop(p) {
    const d = held();
    const { y, H } = scheduleEditorLayout.geometry();
    d.out = scheduleEditorModel.steps().length > 1 && (p.y < -24 || p.y > H + 24);
    if (d.out) return;
    const nearest = scheduleEditorModel
      .stateNames()
      .reduce((a, b) => (Math.abs(y(b) - p.y) < Math.abs(y(a) - p.y) ? b : a));
    if (nearest !== scheduleEditorModel.steps()[d.stepTop].state) {
      scheduleEditorModel.setStepState(d.stepTop, nearest);
      d.moved = true;
    }
  }
  // a finger or the button let go
  /** @param {PointerEvent} event */
  function release(event) {
    if (pinching) return;
    endDrag();
  }
  function endDrag() {
    if (!dragging) return;
    if (dragging.added) {
      scheduleEditorModel.setStepSeconds(dragging.edge, dragging.lastLength);
      scheduleEditorLayout.cancelFreeze();
      const view = scheduleEditorLayout.view();
      if (view && scheduleEditorLayout.overflows(view.span)) scheduleEditorLayout.setView(null);
    }
    if (dragging.out) scheduleEditorModel.removeStep(dragging.stepTop);
    else if (dragging.removing) scheduleEditorModel.removeStep(dragging.edge);
    else if (dragging.moved) scheduleEditorModel.mergeSameStates();
    scheduleEditorLayout.unfreeze();
    dragging = null;
    scheduleEditorActions.commit();
  }

  // ---- the wheel: zooms around the pointer; sideways (or with Shift) it moves along the timeline ----
  /** @param {WheelEvent} event */
  function wheel(event) {
    if (dragging) return;
    event.preventDefault();
    const T = scheduleEditorModel.timelineLength(),
      view = scheduleEditorLayout.view(),
      left = scheduleEditorLayout.margin.left,
      pw = scheduleEditorLayout.plotWidth(),
      intoPlot =
        clamp(
          event.clientX - scheduleEditorLayout.timeline().getBoundingClientRect().left,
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
    scheduleEditorLayout.setView({ span, start: clamp(start, 0, Math.max(0, T - span)) });
    scheduleEditorDrawing.draw();
  }

  // listens to the drawing that scheduleEditorLayout.build() made
  /** @param {ScheduleEditorOptions} options */
  function attach(options) {
    afterTap = options.afterTap;
    wave().addEventListener('pointerdown', press);
    wave().addEventListener('mousedown', mouseDown);
    wave().addEventListener('pointermove', move);
    wave().addEventListener('pointerup', release);
    wave().addEventListener('pointercancel', release);
    scheduleEditorLayout.timeline().addEventListener('wheel', wheel, { passive: false });
  }

  return { attach, drag: () => dragging, fingerHeld, pinchStart, pinchMove, pinchEnd };
})();
