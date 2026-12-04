/* Pointer input on the timeline: what a press does depends on what it lands on (a handle, a step's
   top, the + or −, the ruler, the scrollbar, empty space); then dragging, letting go, double-clicks,
   and the wheel, which zooms around the pointer or moves along the timeline. */
const timelinePointer = (() => {
  // two clicks on the same thing within this time make a double-click
  const DOUBLE_CLICK_MS = 400;
  // the drag under way, with what it holds and what it needs from the press; null when none
  let drag = null;
  // a second click on the same thing ('delay', 'step 2') soon after the first; null (a click on nothing) starts over
  let lastClick = {};
  function isDoubleClick(target) {
    const now = performance.now(),
      double =
        target !== null && lastClick.target === target && now - lastClick.time < DOUBLE_CLICK_MS;
    lastClick = double || target === null ? {} : { target, time: now };
    return double;
  }
  const pointerPosition = (event) => timelineView.pointerPosition(event);
  const render = () => scheduleWindow.render();

  // ---- pressing ----
  wave.addEventListener('pointerdown', (event) => {
    // only the main button edits; the right button opens the menu
    if (event.button !== 0) return;
    const hit = timelineView.hitOf(event);
    if (hit.delayArea !== undefined || hit.delayLabel !== undefined) pressDelayArea(event);
    else if (hit.goToEnd !== undefined) goToEnd();
    else if (hit.repeat !== undefined) scheduleMenus.toggleRepeatMenu();
    else if (hit.scrollbar !== undefined)
      startDrag(event, {
        scrollbar: true,
        pressX: pointerPosition(event).x,
        viewStartAtPress: timelineView.view().start,
      });
    else if (hit.delayHandle !== undefined) pressDelayHandle(event);
    else if (hit.edge !== undefined) pressEdge(event, +hit.edge);
    else if (hit.minus !== undefined) pressMinus();
    else if (hit.add !== undefined) pressAdd(event);
    else if (hit.stepTop !== undefined) pressStepTop(event, +hit.stepTop);
    else if (hit.ruler !== undefined) pressRuler(event);
    else pressEmpty(event);
  });
  function startDrag(event, record) {
    drag = record;
    wave.setPointerCapture(event.pointerId);
    render();
  }
  function pressDelayArea(event) {
    if (!isDoubleClick('delay')) return;
    event.preventDefault();
    lengthEditor.open('delay');
  }
  function goToEnd() {
    const view = timelineView.view();
    if (view)
      timelineView.setView({ span: view.span, start: schedule.timelineLength() - view.span });
    timelineDrawing.draw();
  }
  function pressDelayHandle(event) {
    schedule.rememberForUndo();
    timelineView.freeze();
    startDrag(event, {
      delayHandle: true,
      scaleAtPress: timelineView.pixelsPerSecond(),
      pressX: pointerPosition(event).x,
      delayAtPress: schedule.delay(),
    });
  }
  function pressEdge(event, i) {
    schedule.rememberForUndo();
    timelineView.freeze();
    startDrag(event, {
      edge: i,
      scaleAtPress: timelineView.pixelsPerSecond(),
      viewStartAtPress: timelineView.viewStart(),
    });
  }
  function pressMinus() {
    schedule.rememberForUndo();
    timelineView.pinScale();
    const selected = schedule.selectedStep();
    schedule.removeStep(selected >= 0 ? selected : schedule.steps().length - 1);
    render();
  }
  // the + adds a step in another state; a click makes it as long as the last step, a drag sets its length
  function pressAdd(event) {
    schedule.rememberForUndo();
    if (timelineView.isZoomedIn()) {
      timelineView.setView(null);
      timelineDrawing.draw();
    }
    const steps = schedule.steps(),
      last = steps[steps.length - 1];
    schedule.addStep(schedule.otherState(last.state), MIN_STEP);
    timelineView.freeze();
    startDrag(event, {
      edge: schedule.steps().length - 1,
      scaleAtPress: timelineView.pixelsPerSecond(),
      viewStartAtPress: timelineView.viewStart(),
      added: true,
      pressX: pointerPosition(event).x,
      lastLength: last.seconds,
    });
  }
  function pressStepTop(event, i) {
    schedule.select(i);
    if (isDoubleClick('step ' + i)) {
      event.preventDefault();
      lengthEditor.open(i);
      return;
    }
    schedule.rememberForUndo();
    timelineView.freeze();
    startDrag(event, { stepTop: i, moved: false });
  }
  function pressRuler(event) {
    const view = timelineView.view(),
      start = view ? view.start : 0;
    startDrag(event, {
      ruler: true,
      viewStartAtPress: start,
      grabbedTime: Math.max(start + 0.05, timelineView.timeAt(pointerPosition(event).x)),
    });
  }
  // empty space: a double-click on a step's area types its length; a drag pans when zoomed in
  function pressEmpty(event) {
    const i = timelineView.stepAt(pointerPosition(event));
    if (isDoubleClick(i >= 0 ? 'step ' + i : null)) {
      event.preventDefault();
      schedule.select(i);
      lengthEditor.open(i);
      return;
    }
    schedule.select(-1);
    if (!timelineView.isZoomedIn()) return render();
    startDrag(event, {
      pan: true,
      pressX: pointerPosition(event).x,
      viewStartAtPress: timelineView.view().start,
    });
  }

  // ---- dragging ----
  wave.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const p = pointerPosition(event);
    drag.pointer = p;
    // a click on the + adds a step as long as the last one; only a real drag sets its length
    if (drag.added && Math.abs(p.x - drag.pressX) < 4) return;
    if (drag.ruler) stretchView(p);
    else if (drag.pan) panView(p);
    else if (drag.scrollbar) scrollView(p);
    else if (drag.delayHandle) moveDelay(p);
    else if (drag.edge !== undefined) moveEdge(p);
    else moveStepTop(p);
    timelineDrawing.draw();
  });
  function stretchView(p) {
    const span = clamp(
      ((drag.grabbedTime - drag.viewStartAtPress) * timelineView.plotWidth()) /
        Math.max(8, p.x - timelineView.margin.left),
      0.3,
      50 * schedule.timelineLength(),
    );
    timelineView.setView({ span, start: drag.viewStartAtPress });
  }
  // keeps the view's span and moves its start, within the timeline
  function moveViewTo(start) {
    const span = timelineView.view().span;
    timelineView.setView({ span, start: clamp(start, 0, schedule.timelineLength() - span) });
  }
  function panView(p) {
    moveViewTo(drag.viewStartAtPress - (p.x - drag.pressX) / timelineView.pixelsPerSecond());
  }
  function scrollView(p) {
    moveViewTo(
      drag.viewStartAtPress +
        ((p.x - drag.pressX) * schedule.timelineLength()) / timelineView.plotWidth(),
    );
  }
  function moveDelay(p) {
    schedule.setDelay(
      clamp(
        snapToTenth(drag.delayAtPress + (p.x - drag.pressX) / drag.scaleAtPress),
        0,
        MAX_SECONDS,
      ),
    );
    timelineView.keepWholeTimelineShown(drag.scaleAtPress);
  }
  function moveEdge(p) {
    drag.added = false;
    const i = drag.edge,
      t = snapToTenth(
        (p.x - timelineView.margin.left) / drag.scaleAtPress +
          drag.viewStartAtPress -
          schedule.stepStartTimes()[i],
      );
    // dragged back to its start: the step shrinks to nothing and goes when it is let go
    drag.removing = schedule.steps().length > 1 && t < 0.05;
    schedule.setStepSeconds(i, drag.removing ? 0 : clamp(t, MIN_STEP, MAX_SECONDS));
    timelineView.keepWholeTimelineShown(drag.scaleAtPress);
  }
  // the top snaps to the nearest state; dragged out of the timeline, the step goes when it is let go
  function moveStepTop(p) {
    const { y, H } = timelineView.geometry();
    drag.out = schedule.steps().length > 1 && (p.y < -24 || p.y > H + 24);
    if (drag.out) return;
    const nearest = schedule
      .componentType()
      .states.reduce((a, b) => (Math.abs(y(b) - p.y) < Math.abs(y(a) - p.y) ? b : a));
    if (nearest !== schedule.steps()[drag.stepTop].state) {
      schedule.setStepState(drag.stepTop, nearest);
      drag.moved = true;
    }
  }
  function endDrag() {
    if (!drag) return;
    if (drag.added) {
      schedule.setStepSeconds(drag.edge, drag.lastLength);
      timelineView.cancelFreeze();
      const view = timelineView.view();
      if (view && timelineView.overflows(view.span)) timelineView.setView(null);
    }
    if (drag.out) schedule.removeStep(drag.stepTop);
    else if (drag.removing) schedule.removeStep(drag.edge);
    else if (drag.moved) schedule.mergeSameStates();
    timelineView.unfreeze();
    drag = null;
    schedule.forgetIfUnchanged();
    render();
  }
  wave.addEventListener('pointerup', endDrag);
  wave.addEventListener('pointercancel', endDrag);

  // ---- the wheel: zooms around the pointer; sideways (or with Shift) it moves along the timeline ----
  timeline.addEventListener(
    'wheel',
    (event) => {
      if (drag) return;
      event.preventDefault();
      const T = schedule.timelineLength(),
        view = timelineView.view(),
        left = timelineView.margin.left,
        pw = timelineView.plotWidth(),
        intoPlot =
          clamp(event.clientX - timeline.getBoundingClientRect().left, left, left + pw) - left;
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
      timelineView.setView({ span, start: clamp(start, 0, Math.max(0, T - span)) });
      timelineDrawing.draw();
    },
    { passive: false },
  );

  return { drag: () => drag };
})();
