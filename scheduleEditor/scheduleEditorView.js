/* Schedule editor: its elements (built by build()), the timeline's margins, which seconds are in
   view and at what scale, and the geometry that turns states and seconds into positions and
   pointer positions back into steps. */
import { scheduleEditorHelpers } from './scheduleEditorHelpers.js';
import { scheduleEditorModel } from './scheduleEditorModel.js';

export const scheduleEditorView = (() => {
  const { EPSILON, clamp } = scheduleEditorHelpers;
  // the editor's elements, found once build() has made them; the host's font family and touch target
  let elements = null,
    fontFamily = '',
    touchTarget = 0;
  const markup = (tag, attributes, content = '') => `<${tag} ${attributes}>${content}</${tag}>`;
  const repeatChoice = (attribute, text) => markup('button', `type="button" ${attribute}`, text);
  // the colors the host gives; each one is a CSS variable on the editor, --scheduleEditorText…
  const COLOR_KEYS = [
    'text',
    'mutedText',
    'line',
    'surface',
    'surfaceLine',
    'inputBackground',
    'accent',
    'textOnAccent',
    'textOnColor',
    'remove',
    'start',
    'stop',
    'shadow'
  ];
  const colorVariable = key => '--scheduleEditor' + key[0].toUpperCase() + key.slice(1);
  // the host's colors, height, font family, touch target, menu and Start button (see scheduleEditor.js)
  function checkInputs(options) {
    const colors = options.colors;
    for (const key of COLOR_KEYS)
      if (!(colors && typeof colors[key] === 'string' && colors[key]))
        throw new Error('The schedule editor needs colors.' + key);
    if (!(options.height > 0)) throw new Error('The schedule editor needs height, in pixels');
    if (!(typeof options.fontFamily === 'string' && options.fontFamily))
      throw new Error('The schedule editor needs fontFamily');
    if (typeof options.afterTap !== 'function')
      throw new Error('The schedule editor needs afterTap, a function');
    if (!(options.touchTarget >= 0))
      throw new Error('The schedule editor needs touchTarget, in pixels');
    const run = options.runButton;
    for (const key of ['startLabel', 'stopLabel', 'startHint', 'stopHint', 'hintAttribute'])
      if (!(run && typeof run[key] === 'string'))
        throw new Error('The schedule editor needs runButton.' + key + ', a text');
    if (typeof options.onRunPress !== 'function')
      throw new Error('The schedule editor needs onRunPress, a function');
    const textBox = options.textBox;
    if (!(textBox && typeof textBox.open === 'function' && typeof textBox.close === 'function'))
      throw new Error('The schedule editor needs textBox, with open(place) and close(keep)');
    const menu = options.menu;
    if (!(menu && typeof menu.open === 'function' && typeof menu.close === 'function'))
      throw new Error('The schedule editor needs menu, with open(x, y, entries) and close()');
  }
  // the timeline's height, in pixels (a ResizeObserver in scheduleEditor.js draws it again)
  function setHeight(height, timelineElement = timeline()) {
    if (!(height > 0)) throw new Error('The schedule editor needs height, in pixels');
    timelineElement.style.height = height + 'px';
  }
  /* Puts the editor's elements in container: the timeline with its drawing (an SVG), the Repeat
     dropdown and the Start button; options as checkInputs() takes. */
  function build(container, options) {
    container.innerHTML = markup(
      'div',
      'class="scheduleEditor"',
      markup(
        'div',
        'class="timeline"',
        markup('svg', 'class="wave" role="img" aria-label="One cycle of the schedule"') +
          markup(
            'div',
            'class="popupMenu repeatMenu" role="listbox" aria-label="Repeat" hidden',
            repeatChoice('data-repeat-count="10"', '×10') +
              repeatChoice('data-repeat-count="20"', '×20') +
              repeatChoice('data-repeat-custom="1"', 'Custom…') +
              '<input class="repeatInput" type="text" inputmode="numeric"' +
              ' aria-label="Repeat count" hidden>' +
              repeatChoice('data-repeat-count="0"', '∞ Forever')
          ) +
          markup('button', 'type="button" class="runButton"')
      )
    );
    const find = selector => container.querySelector(selector);
    const root = find('.scheduleEditor');
    for (const key of COLOR_KEYS) root.style.setProperty(colorVariable(key), options.colors[key]);
    root.style.fontFamily = fontFamily = options.fontFamily;
    touchTarget = options.touchTarget;
    setHeight(options.height, find('.timeline'));
    elements = {
      timeline: find('.timeline'),
      wave: find('.wave'),
      repeatMenu: find('.repeatMenu'),
      repeatCustom: find('[data-repeat-custom]'),
      repeatInput: find('.repeatInput'),
      runButton: find('.runButton')
    };
    elements.runButton.addEventListener('click', () => options.onRunPress());
  }
  const timeline = () => elements.timeline;
  // the width of a text in pixels in the host's font family; font is its size and weight ('600 12px')
  const textMeasure = document.createElement('canvas').getContext('2d');
  function textWidth(text, font) {
    textMeasure.font = font + ' ' + fontFamily;
    return textMeasure.measureText(text).width;
  }

  const margin = { left: 64, right: 66, top: 22, bottom: 44 };
  // the seconds in view ({ span, start }) when zoomed in or kept at a scale; null fits the whole timeline
  let view = null,
    viewStart = 0,
    pixelsPerSecond = 1,
    frozenView = null;
  const plotWidth = () => timeline().clientWidth - margin.left - margin.right;
  // zoomed in: part of the timeline is out of view
  const isZoomedIn = () => !!view && view.span < scheduleEditorModel.timelineLength() - EPSILON;
  const isWholeTimelineShown = () => !isZoomedIn();
  // the timeline is longer than a view this many seconds wide
  const overflows = span => scheduleEditorModel.timelineLength() > span + EPSILON;
  // time on the timeline to x, and back
  const X = t => margin.left + (t - viewStart) * pixelsPerSecond;
  const timeAt = x => (x - margin.left) / pixelsPerSecond + viewStart;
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
          plotWidth() /
            Math.max(scheduleEditorModel.limits().stepMin, scheduleEditorModel.timelineLength())
        ),
        viewStart: 0,
        whole: true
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
    const T = scheduleEditorModel.timelineLength();
    return !!view && !(Math.abs(view.span - T) < 1e-6 && view.start < 1e-6);
  }
  // the scale: frozen during a drag, else the zoomed view, else the whole timeline
  function updateScale() {
    const T = scheduleEditorModel.timelineLength();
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
  // the left margin fits the longest line of the state titles (On, Forward, On: / open…)
  function fitLeftMargin() {
    const lines = scheduleEditorModel.stateNames().flatMap(scheduleEditorModel.stateTitleLines);
    margin.left = Math.ceil(Math.max(...lines.map(l => textWidth(l, '11px')))) + 16;
  }

  // the timeline's size, each state's height (y), and the rest state's (base)
  function geometry() {
    const W = timeline().clientWidth,
      H = timeline().clientHeight,
      L = scheduleEditorModel.stateNames(),
      n = L.length;
    const y = s => margin.top + (L.indexOf(s) * (H - margin.top - margin.bottom - 12)) / (n - 1);
    const base = y(scheduleEditorModel.restState());
    return { W, H, y, base };
  }
  // where a length shows: in the middle of the step's area; a rest step (or the delay) uses the empty band above or below its line
  function lengthLabelY(ly) {
    const { y, base } = geometry(),
      L = scheduleEditorModel.stateNames(),
      top = y(L[0]),
      bottom = y(L[L.length - 1]);
    if (ly !== base) return (ly + base) / 2;
    if (base === bottom) return (top + base) / 2;
    if (base === top) return (base + bottom) / 2;
    return base - 19;
  }

  function pointerPosition(event) {
    const r = elements.wave.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  // the step whose area is under a point, or -1
  function stepAt({ x, y }) {
    if (!(y > margin.top - 16 && y < timeline().clientHeight - margin.bottom + 6)) return -1;
    return scheduleEditorModel.stepAtTime(timeAt(x));
  }
  // what can be pressed in the drawing, by its data- attribute
  const PRESSABLE =
    '[data-edge],[data-step-top],[data-delay-handle],[data-delay-area],[data-delay-label],' +
    '[data-add],[data-minus],[data-repeat],[data-scrollbar],[data-go-to-end],[data-ruler]';
  /* What a press is on: the element's data- attributes, or its text's when it is one line of a
     text (the delay's number). A finger is hit within the host's touch target: each thing counts
     as at least that wide and tall, and of those under the finger the one whose middle line is
     nearest wins (a handle's center line, a step top's level), the smallest on a tie. */
  function hitOf(event) {
    const pressed = (event.target.closest('text') || event.target).dataset || {};
    if (event.pointerType !== 'touch') return pressed;
    let best = null;
    for (const element of elements.wave.querySelectorAll(PRESSABLE)) {
      const r = element.getBoundingClientRect(),
        growX = Math.max(0, touchTarget - r.width) / 2,
        growY = Math.max(0, touchTarget - r.height) / 2;
      const { clientX: x, clientY: y } = event;
      if (x < r.left - growX || x > r.right + growX || y < r.top - growY || y > r.bottom + growY)
        continue;
      // the middle line: the box shrunk by half its shorter side from every edge
      const inset = Math.min(r.width, r.height) / 2,
        distance = Math.hypot(
          Math.max(r.left + inset - x, 0, x - (r.right - inset)),
          Math.max(r.top + inset - y, 0, y - (r.bottom - inset))
        ),
        area = r.width * r.height;
      if (!best || distance < best.distance || (distance === best.distance && area < best.area))
        best = { distance, area, element };
    }
    return best ? best.element.dataset : pressed;
  }

  return {
    setHeight,
    build,
    checkInputs,
    // the editor's elements: timeline, wave, repeatMenu, repeatCustom, repeatInput,
    // runButton
    elements: () => elements,
    timeline,
    textWidth,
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
    hitOf
  };
})();
