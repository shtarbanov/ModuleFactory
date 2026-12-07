/* Pointer input on the timeline: what a press does depends on what it lands on (a handle, a step's
   top, the + or −, the ruler, the scrollbar, empty space); then dragging, letting go, double-clicks,
   and the wheel, which zooms around the pointer or moves along the timeline. With fingers, a long
   press opens the right-click menu and two fingers pinch to zoom. */
const scheduleEditorPointer = (() => {
  const { clamp, snapToTenth } = scheduleEditorHelpers;
  const limits = () => scheduleEditorModel.limits();
  // two clicks on the same thing within this time make a double-click
  const DOUBLE_CLICK_MS = 400;
  // a finger held this long without moving more than LONG_PRESS_SLOP pixels opens the menu
  const LONG_PRESS_MS = 500,
    LONG_PRESS_SLOP = 8;
  // the drag under way, with what it holds and what it needs from the press; null when none
  let dragging = null;
  // a second click on the same thing ('delay', 'step 2') soon after the first; null (a click on nothing) starts over
  let lastClick = {};
  function isDoubleClick(target) {
    const now = performance.now(),
      double =
        target !== null && lastClick.target === target && now - lastClick.time < DOUBLE_CLICK_MS;
    lastClick = double || target === null ? {} : { target, time: now };
    return double;
  }
  const pointerPosition = event => scheduleEditorView.pointerPosition(event);
  const redraw = () => scheduleEditorActions.redraw();
  const wave = () => scheduleEditorView.elements().wave;

  // ---- fingers: a long press, and two fingers pinching ----
  // the fingers on the timeline, by pointer id: { clientX, clientY }
  const fingers = new Map();
  // a long press waiting to open the menu, and a pinch under way; null when none
  let longPress = null,
    pinching = null;
  function startLongPress(event, hit) {
    // the + and −, the Repeat box, the scrollbar and the end arrow have no menu
    if (['add', 'minus', 'repeat', 'scrollbar', 'goToEnd'].some(key => hit[key] !== undefined))
      return;
    const at = {
      clientX: event.clientX,
      clientY: event.clientY,
      target: event.target,
      pointerType: 'touch',
      preventDefault() {}
    };
    longPress = { at, timer: setTimeout(() => openMenuByLongPress(at), LONG_PRESS_MS) };
  }
  function cancelLongPress() {
    if (longPress) clearTimeout(longPress.timer);
    longPress = null;
  }
  // the press began a drag that has not moved: it is dropped, and the menu opens instead
  function openMenuByLongPress(at) {
    longPress = null;
    cancelDrag();
    lastClick = {};
    scheduleEditorMenus.openMenuAt(at);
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
  function startPinch() {
    cancelLongPress();
    cancelDrag();
    lastClick = {};
    const [a, b] = [...fingers.values()],
      T = scheduleEditorModel.timelineLength(),
      view = scheduleEditorView.view(),
      span = view ? view.span : T,
      start = view ? view.start : 0,
      mid = plotPoint((a.clientX + b.clientX) / 2);
    pinching = {
      distance: Math.max(20, Math.abs(a.clientX - b.clientX)),
      span,
      timeAtMiddle: start + (mid * span) / scheduleEditorView.plotWidth()
    };
  }
  // the time first under the fingers' middle stays under it, and the span shrinks as they spread
  function movePinch() {
    const [a, b] = [...fingers.values()],
      T = scheduleEditorModel.timelineLength(),
      pw = scheduleEditorView.plotWidth(),
      distance = Math.max(20, Math.abs(a.clientX - b.clientX)),
      span = clamp((pinching.span * pinching.distance) / distance, 0.3, Math.max(T, pinching.span)),
      start = pinching.timeAtMiddle - (plotPoint((a.clientX + b.clientX) / 2) * span) / pw;
    scheduleEditorView.setView({ span, start: clamp(start, 0, Math.max(0, T - span)) });
    scheduleEditorDrawing.draw();
  }

  // ---- pressing ----
  function press(event) {
    if (event.pointerType === 'touch') {
      fingers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
      wave().setPointerCapture(event.pointerId);
      if (fingers.size === 2) return startPinch();
      if (fingers.size > 2 || pinching) return;
    }
    // only the main button edits; the right button opens the menu
    if (event.button !== 0) return;
    const hit = scheduleEditorView.hitOf(event);
    if (event.pointerType === 'touch') startLongPress(event, hit);
    if (hit.delayArea !== undefined || hit.delayLabel !== undefined) pressDelayArea(event);
    else if (hit.goToEnd !== undefined) goToEnd();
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
  function pressDelayArea(event) {
    if (!isDoubleClick('delay')) return;
    event.preventDefault();
    scheduleEditorLengthTyping.open('delay');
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
    if (isDoubleClick('step ' + i)) {
      event.preventDefault();
      scheduleEditorLengthTyping.open(i);
      return;
    }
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
  // empty space: a double-click on a step's area types its length; a drag pans when zoomed in
  function pressEmpty(event) {
    const i = scheduleEditorView.stepAt(pointerPosition(event));
    if (isDoubleClick(i >= 0 ? 'step ' + i : null)) {
      event.preventDefault();
      scheduleEditorModel.select(i);
      scheduleEditorLengthTyping.open(i);
      return;
    }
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
    if (fingers.has(event.pointerId)) {
      fingers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
      if (pinching) return fingers.size === 2 && movePinch();
    }
    if (
      longPress &&
      Math.hypot(event.clientX - longPress.at.clientX, event.clientY - longPress.at.clientY) >
        LONG_PRESS_SLOP
    )
      cancelLongPress();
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
    cancelLongPress();
    fingers.delete(event.pointerId);
    // a pinch ends when the fingers are lifted; a finger left down does nothing until it is lifted too
    if (pinching) {
      if (!fingers.size) pinching = null;
      return;
    }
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
  function attach() {
    wave().addEventListener('pointerdown', press);
    wave().addEventListener('pointermove', move);
    wave().addEventListener('pointerup', release);
    wave().addEventListener('pointercancel', release);
    scheduleEditorView.timeline().addEventListener('wheel', wheel, { passive: false });
  }

  return { attach, drag: () => dragging };
})();
