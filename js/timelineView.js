/* The timeline's view: its margins, which seconds are in view and at what scale, and the geometry
   that turns states and seconds into positions and pointer positions back into steps. */
const timelineView = (() => {
  const margin = { left: 64, right: 66, top: 22, bottom: 44 };
  // the seconds in view ({ span, start }) when zoomed in or kept at a scale; null fits the whole timeline
  let view = null,
    viewStart = 0,
    pixelsPerSecond = 1,
    frozenView = null;
  const plotWidth = () => timeline.clientWidth - margin.left - margin.right;
  // zoomed in: part of the timeline is out of view
  const isZoomedIn = () => !!view && view.span < schedule.timelineLength() - EPSILON;
  const isWholeTimelineShown = () => !isZoomedIn();
  // the timeline is longer than a view this many seconds wide
  const overflows = (span) => schedule.timelineLength() > span + EPSILON;
  // time on the timeline to x, and back
  const X = (t) => margin.left + (t - viewStart) * pixelsPerSecond;
  const timeAt = (x) => (x - margin.left) / pixelsPerSecond + viewStart;
  function setView(newView) {
    view = newView;
  }

  // during a drag the scale stays put, so the pointer and what it holds stay together
  function freeze() {
    frozenView = { pixelsPerSecond, viewStart, whole: isWholeTimelineShown() };
  }
  // ...unless the whole timeline was shown: then it shrinks to keep all of it in view
  function keepWholeTimelineShown(scaleAtPress) {
    if (frozenView.whole)
      frozenView = {
        pixelsPerSecond: Math.min(
          scaleAtPress,
          plotWidth() / Math.max(MIN_STEP, schedule.timelineLength()),
        ),
        viewStart: 0,
        whole: true,
      };
  }
  // after the drag the frozen scale stays, except that a whole timeline that no longer fits is fit again
  function unfreeze() {
    if (frozenView) {
      const span = plotWidth() / frozenView.pixelsPerSecond;
      view = frozenView.whole && overflows(span) ? null : { span, start: frozenView.viewStart };
    }
    frozenView = null;
  }
  function cancelFreeze() {
    frozenView = null;
  }
  // edits keep the axis scale; a whole timeline is refit only when it no longer fits
  function keepScaleWhile(change) {
    const span = view ? view.span : plotWidth() / pixelsPerSecond,
      whole = isWholeTimelineShown();
    change();
    if (whole) view = overflows(span) ? null : { span, start: 0 };
  }
  // the scale shown now stays, even when the timeline gets shorter
  function pinScale() {
    if (!view) view = { span: plotWidth() / pixelsPerSecond, start: 0 };
  }
  // Fit within view would change something
  function canFit() {
    const T = schedule.timelineLength();
    return !!view && !(Math.abs(view.span - T) < 1e-6 && view.start < 1e-6);
  }
  // the scale: frozen during a drag, else the zoomed view, else the whole timeline
  function updateScale() {
    const T = schedule.timelineLength();
    if (view && !frozenView) view.start = clamp(view.start, 0, Math.max(0, T - view.span));
    if (frozenView) {
      pixelsPerSecond = frozenView.pixelsPerSecond;
      viewStart = frozenView.viewStart;
    } else if (view) {
      pixelsPerSecond = plotWidth() / view.span;
      viewStart = view.start;
    } else {
      pixelsPerSecond = plotWidth() / T;
      viewStart = 0;
    }
  }
  // the left margin fits the longest state name (On, Forward…)
  function fitLeftMargin() {
    margin.left =
      Math.ceil(Math.max(...schedule.componentType().states.map((l) => textWidth(l, '11px')))) + 16;
  }

  // the timeline's size, each state's height (y), and the rest state's (base)
  function geometry() {
    const W = timeline.clientWidth,
      H = timeline.clientHeight,
      L = schedule.componentType().states,
      n = L.length;
    const y = (s) => margin.top + (L.indexOf(s) * (H - margin.top - margin.bottom - 12)) / (n - 1);
    const base = y(schedule.componentType().rest);
    return { W, H, y, base };
  }
  // where a length shows: in the middle of the step's area; a rest step (or the delay) uses the empty band above or below its line
  function lengthLabelY(ly) {
    const { y, base } = geometry(),
      L = schedule.componentType().states,
      top = y(L[0]),
      bottom = y(L[L.length - 1]);
    if (ly !== base) return (ly + base) / 2;
    if (base === bottom) return (top + base) / 2;
    if (base === top) return (base + bottom) / 2;
    return base - 19;
  }

  function pointerPosition(event) {
    const r = wave.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  // the step whose area is under a point, or -1
  function stepAt({ x, y }) {
    if (!(y > margin.top - 16 && y < timeline.clientHeight - margin.bottom + 6)) return -1;
    return schedule.stepAtTime(timeAt(x));
  }
  // what the pointer is on: the element's data- attributes, or its text's when it is one line of a text (the delay's number)
  const hitOf = (event) => (event.target.closest('text') || event.target).dataset || {};

  return {
    margin,
    view: () => view,
    viewStart: () => viewStart,
    pixelsPerSecond: () => pixelsPerSecond,
    isFrozen: () => !!frozenView,
    isFrozenWhole: () => !!frozenView && frozenView.whole,
    plotWidth,
    isZoomedIn,
    overflows,
    X,
    timeAt,
    setView,
    freeze,
    keepWholeTimelineShown,
    unfreeze,
    cancelFreeze,
    keepScaleWhile,
    pinScale,
    canFit,
    updateScale,
    fitLeftMargin,
    geometry,
    lengthLabelY,
    pointerPosition,
    stepAt,
    hitOf,
  };
})();
