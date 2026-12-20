/* Drawing the timeline: the step wave with its lengths, handles and delay, the time axis, the
   scrollbar or Period mark, the Repeat box and Runtime, the + and − buttons, and the run marker.
   Each part is a small function of the frame (`f`) that returns SVG. */
// @ts-check
import { scheduleEditorNumbers } from './scheduleEditorNumbers.js';
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorLayout } from './scheduleEditorLayout.js';
/** @import { ScheduleEditorOptions } from './scheduleEditor.js' */
/** @import { ScheduleEditorView } from './scheduleEditorLayout.js' */
/** @import { ScheduleEditorDrag } from './scheduleEditorPointer.js' */

export const scheduleEditorDrawing = (() => {
  const { EPSILON, clamp, formatSeconds } = scheduleEditorNumbers;
  const textWidth = (/** @type {string} */ text, /** @type {string} */ font) =>
    scheduleEditorLayout.textWidth(text, font);
  // the time the run is at on the timeline, or null when not running
  /** @type {number | null} */
  let runTimelineTime = null;
  // the host is told when Fit can be used
  /** @type {(canFit: boolean) => void} */
  let onViewChange = () => {};
  // what the drawing reads of the parts that use it, given by setHost (scheduleEditor.js): the
  // drag under way (scheduleEditorPointer.js's) and whether the Repeat dropdown is open
  // (scheduleEditorMenus.js's)
  /** @type {() => ScheduleEditorDrag | null} */
  let drag;
  /** @type {() => boolean} */
  let isRepeatMenuOpen;
  /**
   * @param {ScheduleEditorOptions} options
   * @param {{ drag: () => ScheduleEditorDrag | null, isRepeatMenuOpen: () => boolean }} parts */
  function setHost(options, parts) {
    onViewChange = options.onViewChange || (() => {});
    drag = parts.drag;
    isRepeatMenuOpen = parts.isRepeatMenuOpen;
  }
  /* How a length fits a width: 'full' (the number, with "sec" and the note on lines under it),
     'number' (just the number, at the same height) or 'none'. */
  /** @param {number} seconds @param {number} width @param {string} note */
  function lengthLayout(seconds, width, note) {
    const numberWidth = textWidth(formatSeconds(seconds), '600 12px');
    const wordsWidth = Math.max(textWidth('sec', '10px'), note ? textWidth(note, '10px') : 0);
    if (Math.max(numberWidth, wordsWidth) + 4 <= width) return 'full';
    return numberWidth + 4 <= width ? 'number' : 'none';
  }
  /** @param {number} seconds @param {number} width @param {number} x @param {number} y @param {string} [note] */
  function lengthText(seconds, width, x, y, note) {
    const layout = lengthLayout(seconds, width, note || '');
    if (layout === 'none') return '';
    const number = `<tspan x="${x}" y="${y - (note ? 11 : 5)}">${formatSeconds(seconds)}</tspan>`;
    if (layout === 'number') return number;
    const small = (/** @type {string} */ text) =>
      `<tspan x="${x}" dy="11" style="font-size:10px;font-weight:400">${text}</tspan>`;
    return number + small('sec') + (note ? small(note) : '');
  }
  /** @param {Frame} f @param {number} x @param {number} cy */
  function removeLabel(f, x, cy) {
    const cx = clamp(x, f.margin.left + 34, f.W - 34);
    return `<g pointer-events="none"><rect x="${cx - 32}" y="${cy - 10}" width="64" height="20" rx="4" fill="var(--scheduleEditorRemove)"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" style="fill:var(--scheduleEditorTextOnColor);font-weight:600">Remove</text></g>`;
  }

  // what every part of the drawing needs: sizes, state heights, time to x, the schedule, the drag and the run
  /** @typedef {ReturnType<typeof frame>} Frame */
  function frame() {
    const { W, H, y, base } = scheduleEditorLayout.geometry(),
      margin = scheduleEditorLayout.margin,
      T = scheduleEditorModel.timelineLength(),
      X = scheduleEditorLayout.X,
      edgeX = margin.left + scheduleEditorLayout.plotWidth();
    return {
      W,
      H,
      y,
      base,
      T,
      X,
      margin,
      edgeX,
      endShown: X(T) <= edgeX + 1,
      rulerY: H - margin.bottom + 6,
      pixelsPerSecond: scheduleEditorLayout.pixelsPerSecond(),
      viewStart: scheduleEditorLayout.viewStart(),
      steps: scheduleEditorModel.steps(),
      delay: scheduleEditorModel.delay(),
      startTimes: scheduleEditorModel.stepStartTimes(),
      selectedStep: scheduleEditorModel.selectedStep(),
      drag: drag(),
      runTimelineTime
    };
  }
  function draw() {
    // nothing to draw while the window is closed (it has no width)
    if (!scheduleEditorLayout.timeline().clientWidth) return;
    scheduleEditorLayout.fitLeftMargin();
    scheduleEditorLayout.updateScale();
    onViewChange(scheduleEditorLayout.canFit());
    const f = frame();
    const clipped =
      background(f) +
      rulerLine(f) +
      stepFills(f) +
      delayArea(f) +
      wavePath(f) +
      stepLengthsAndTops(f) +
      delayLengthAndHandle(f) +
      edgeHandles(f) +
      removeOutline(f) +
      runMarker(f);
    const unclipped =
      ticks(f) +
      rulerGrip(f) +
      axisLabels(f) +
      scrollbarOrPeriod(f) +
      goToEndArrow(f) +
      repeatBox(f) +
      endButtons(f) +
      removeTag(f);
    const m = f.margin;
    scheduleEditorLayout.elements().wave.innerHTML = `<defs><pattern id="scheduleEditorWaitHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--scheduleEditorSurface)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--scheduleEditorMutedText)" stroke-opacity=".35" stroke-width="1.5"/></pattern><clipPath id="scheduleEditorPlot"><rect x="${m.left - 8}" y="0" width="${f.endShown ? f.W - m.left + 8 : f.edgeX - m.left + 8}" height="${f.H - 12}"/></clipPath></defs><g clip-path="url(#scheduleEditorPlot)">${clipped}</g>${unclipped}`;
  }

  /** @param {Frame} f */
  function background(f) {
    const zoomed = scheduleEditorLayout.isZoomedIn();
    return `<rect x="${f.margin.left - 8}" y="0" width="${f.W}" height="${f.H}" fill="transparent" style="cursor:${zoomed ? (f.drag && f.drag.pan ? 'grabbing' : 'grab') : 'default'}"><title>${zoomed ? '[Drag] - go back or forward in time\n[Scroll] - zoom in or out\n[Shift]+[Scroll] - go back or forward in time' : '[Scroll] - zoom in'}</title></rect>`;
  }
  /** @param {Frame} f */
  function rulerLine(f) {
    return `<line x1="${f.X(0)}" y1="${f.rulerY}" x2="${Math.max(f.X(f.T), f.edgeX)}" y2="${f.rulerY}" stroke="var(--scheduleEditorLine)"/>`;
  }
  // tick marks at least 38 px apart, on round numbers of seconds
  /** @param {Frame} f */
  function ticks(f) {
    const minSpacing = 38 / f.pixelsPerSecond,
      spacing =
        [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30, 60, 120].find(v => v >= minSpacing) || 300;
    let out = '';
    for (
      let t = Math.max(0, Math.floor(f.viewStart / spacing + EPSILON) * spacing);
      f.X(t) <= f.edgeX + 1;
      t += spacing
    ) {
      const x = f.X(t);
      if (x < f.margin.left - 12) continue;
      out += `<line x1="${x}" y1="${f.rulerY}" x2="${x}" y2="${f.rulerY + 5}" stroke="var(--scheduleEditorLine)"/><text x="${x}" y="${f.rulerY + 18}" text-anchor="middle">${formatSeconds(t)}</text>`;
    }
    return out;
  }
  // the time axis is a stretchy ruler: the time you grab stays under the pointer, so dragging left shows more time to the right
  /** @param {Frame} f */
  function rulerGrip(f) {
    if (scheduleEditorLayout.isFrozen()) return '';
    return `<rect data-ruler="1" x="${f.margin.left - 6}" y="${f.rulerY - 6}" width="${f.edgeX - f.margin.left + 12}" height="30" fill="transparent" style="cursor:${f.drag && f.drag.ruler ? 'grabbing' : 'grab'}"><title>[Drag] - see more or less time\n[Scroll] - zoom in or out\n[Shift]+[Scroll] - go back or forward in time</title></rect>`;
  }
  // each state's title, right-aligned beside its level: one line, or two centered on the level
  const STATE_LINE_HEIGHT = 12;
  /** @param {Frame} f @param {number} x @param {string} state */
  function stateLabel(f, x, state) {
    const lines = scheduleEditorModel.stateTitleLines(state),
      firstY = f.y(state) + 4 - ((lines.length - 1) * STATE_LINE_HEIGHT) / 2;
    return (
      `<text data-state-label="${state}" text-anchor="end">` +
      lines
        .map((line, i) => `<tspan x="${x}" y="${firstY + i * STATE_LINE_HEIGHT}">${line}</tspan>`)
        .join('') +
      '</text>'
    );
  }
  /** @param {Frame} f */
  function axisLabels(f) {
    const x = f.margin.left - 10;
    return (
      scheduleEditorModel
        .stateNames()
        .map(state => stateLabel(f, x, state))
        .join('') + `<text x="${x}" y="${f.rulerY + 18}" text-anchor="end">sec</text>`
    );
  }
  // zoomed in: a scrollbar; otherwise a bracket marking the period, the part that repeats.
  // While dragging on the whole timeline it stays whole, so no scrollbar until a real zoom.
  /** @param {Frame} f */
  function scrollbarOrPeriod(f) {
    const plotWidth = scheduleEditorLayout.plotWidth();
    if (scheduleEditorLayout.isZoomedIn() && !scheduleEditorLayout.isFrozenWhole()) {
      const view = /** @type {ScheduleEditorView} (zoomed in, so there is one) */ (
        scheduleEditorLayout.view()
      );
      const a = f.margin.left + (view.start / f.T) * plotWidth,
        w = Math.max(24, (view.span / f.T) * plotWidth);
      return `<g class="scrollbar${f.drag && f.drag.scrollbar ? ' on' : ''}"><rect x="${a}" y="${f.H - 6}" width="${w}" height="4" rx="2"/><rect data-scrollbar="1" x="${a}" y="${f.H - 13}" width="${w}" height="13" fill="transparent" style="cursor:grab"><title>Drag to scroll</title></rect></g>`;
    }
    if (!(f.T > 0)) return '';
    const a = Math.max(f.margin.left, f.X(f.delay)),
      b = Math.min(f.X(f.T), f.edgeX),
      cy = f.H - 8,
      mid = (a + b) / 2;
    const cycleLength = formatSeconds(scheduleEditorModel.period()) + ' sec',
      label = ['Period (' + cycleLength + ')', cycleLength].find(
        t => textWidth(t, '10px') + 20 <= b - a
      ),
      half = label ? textWidth(label, '10px') / 2 + 4 : 0;
    return `<g class="periodMark" pointer-events="none"><path d="M${a} ${cy - 3}v6M${a} ${cy}H${b}M${b} ${cy - 3}v6"/>${label ? `<rect x="${mid - half}" y="${cy - 6}" width="${2 * half}" height="12" fill="var(--scheduleEditorSurface)"/><text x="${mid}" y="${cy + 3.5}" text-anchor="middle">${label}</text>` : ''}</g>`;
  }
  // each step's area in its state's color, and the outline of the selected step
  /** @param {Frame} f */
  function stepFills(f) {
    return f.steps
      .map((x, i) => {
        const a = f.X(f.startTimes[i]),
          w = x.seconds * f.pixelsPerSecond,
          ly = f.y(x.state),
          c = scheduleEditorModel.stateColor(x.state);
        let out = '';
        if (c !== 'none')
          out += `<rect x="${a}" y="${Math.min(ly, f.base)}" width="${w}" height="${Math.abs(f.base - ly)}" fill="${c}" fill-opacity="${i === f.selectedStep ? 0.32 : 0.16}" pointer-events="none"/>`;
        if (i === f.selectedStep && !(f.drag && f.drag.edge >= 0))
          out += `<rect x="${a + 1}" y="${f.margin.top - 14}" width="${Math.max(0, w - 2)}" height="${f.H - f.margin.bottom - f.margin.top + 20}" rx="4" fill="none" stroke="var(--scheduleEditorAccent)"/>`;
        return out;
      })
      .join('');
  }
  // the delay: striped, waits once before the first cycle
  /** @param {Frame} f */
  function delayArea(f) {
    if (!(f.delay > 0)) return '';
    const width = f.delay * f.pixelsPerSecond,
      height = f.H - f.margin.bottom - f.margin.top + 10;
    return (
      `<rect x="${f.X(0)}" y="${f.margin.top - 4}" width="${width}" height="${height}" fill="url(#scheduleEditorWaitHatch)"/>` +
      `<line x1="${f.X(0)}" y1="${f.base}" x2="${f.X(f.delay)}" y2="${f.base}" stroke="var(--scheduleEditorMutedText)" stroke-opacity=".4" stroke-width="2"/>` +
      `<rect data-delay-area="1" x="${f.X(0)}" y="${f.margin.top - 4}" width="${width}" height="${height}" fill="transparent"><title>Wait once, before the first cycle.&#10;Double-click to type its length</title></rect>`
    );
  }
  /** @param {Frame} f */
  function wavePath(f) {
    let d = `M${f.X(f.delay)} ${f.base}`;
    f.steps.forEach((x, i) => {
      if (x.seconds > 0) d += ` V${f.y(x.state)} H${f.X(f.startTimes[i] + x.seconds)}`;
    });
    d += ` V${f.base}`;
    return `<path d="${d}" fill="none" stroke="var(--scheduleEditorText)" stroke-width="2" stroke-linejoin="round" pointer-events="none"/>`;
  }
  // each step's length, and its top, which drags up or down to change its state
  /** @param {Frame} f */
  function stepLengthsAndTops(f) {
    return f.steps
      .map((x, i) => {
        const a = f.X(f.startTimes[i]),
          w = x.seconds * f.pixelsPerSecond,
          ly = f.y(x.state),
          color =
            scheduleEditorModel.stateColor(x.state) === 'none'
              ? 'var(--scheduleEditorMutedText)'
              : scheduleEditorModel.stateColor(x.state),
          label = lengthText(x.seconds, w, a + w / 2, scheduleEditorLayout.lengthLabelY(ly) + 4);
        return (
          (label
            ? `<text text-anchor="middle" style="font-weight:600;font-size:12px;fill:${color}">${label}</text>`
            : '') +
          `<g class="stepTop${f.drag && f.drag.stepTop === i ? ' on' : ''}"><line x1="${a}" y1="${ly}" x2="${a + w}" y2="${ly}" stroke="transparent" stroke-width="3" stroke-linecap="round" pointer-events="none"/><rect data-step-top="${i}" x="${a + 5}" y="${ly - 16}" width="${Math.max(0, w - 10)}" height="32" fill="transparent" style="cursor:ns-resize"><title>Drag up or down to change</title></rect></g>`
        );
      })
      .join('');
  }
  // a handle that drags sideways: the end of a step, or the end of the delay
  /** @param {Frame} f @param {number} x @param {boolean | null} on @param {string} idleLineColor @param {string} hitAttribute @param {string} title */
  function handle(f, x, on, idleLineColor, hitAttribute, title) {
    const color = on ? 'var(--scheduleEditorAccent)' : 'var(--scheduleEditorMutedText)',
      m = f.margin;
    return (
      `<g class="handle${on ? ' on' : ''}"><line x1="${x}" y1="${m.top - 12}" x2="${x}" y2="${f.rulerY}" stroke="${on ? 'var(--scheduleEditorAccent)' : idleLineColor}" stroke-opacity="${on ? 1 : 0.35}" stroke-width="1.2" pointer-events="none"/>` +
      `<circle cx="${x}" cy="${m.top - 6}" r="3.5" fill="var(--scheduleEditorSurface)" stroke="${color}" stroke-width="1.2" pointer-events="none"/>` +
      `<rect ${hitAttribute} x="${x - 8}" y="${m.top - 22}" width="16" height="${f.H - m.bottom - m.top + 28}" fill="transparent" style="cursor:ew-resize"><title>${title}</title></rect></g>`
    );
  }
  /** @param {Frame} f */
  function delayLengthAndHandle(f) {
    const x = f.X(f.delay),
      width = f.delay * f.pixelsPerSecond,
      cx = (f.X(0) + x) / 2,
      cy = scheduleEditorLayout.lengthLabelY(f.base);
    let label = '';
    if (lengthLayout(f.delay, width, 'delay') === 'full')
      label = `<text data-delay-label="1" text-anchor="middle" style="font-weight:600;font-size:12px;fill:var(--scheduleEditorMutedText);cursor:text">${lengthText(f.delay, width, cx, cy + 4, 'delay')}<title>Double-click to type the delay</title></text>`;
    // too narrow for the words across: "delay" runs upward instead
    else if (width >= 12)
      label = `<rect x="${cx - 19}" y="${cy - 7}" width="38" height="14" rx="3" transform="rotate(-90 ${cx} ${cy})" fill="var(--scheduleEditorSurface)" pointer-events="none"/><text data-delay-label="1" x="${cx}" y="${cy + 4}" transform="rotate(-90 ${cx} ${cy})" text-anchor="middle" style="font-size:11px;font-weight:600;fill:var(--scheduleEditorText);cursor:text">delay<title>Double-click to type the delay</title></text>`;
    return (
      label +
      handle(
        f,
        x,
        f.drag && f.drag.delayHandle,
        'var(--scheduleEditorMutedText)',
        'data-delay-handle="1"',
        f.delay > 0 ? 'Drag to change the delay' : 'Drag to add a delay'
      )
    );
  }
  // the end of each step; only the last one shows its line when idle
  /** @param {Frame} f */
  function edgeHandles(f) {
    return f.startTimes
      .map((a, i) =>
        handle(
          f,
          f.X(a + f.steps[i].seconds),
          f.drag && f.drag.edge === i,
          i === f.steps.length - 1 ? 'var(--scheduleEditorMutedText)' : 'transparent',
          `data-edge="${i}"`,
          'Drag to change the length'
        )
      )
      .join('');
  }
  /** @param {Frame} f */
  function goToEndArrow(f) {
    if (f.endShown) return '';
    return `<g style="cursor:pointer"><path d="M${f.edgeX + 2} ${f.rulerY - 9}l7 5-7 5z" fill="var(--scheduleEditorText)"/><rect data-go-to-end="1" x="${f.edgeX - 6}" y="${f.rulerY - 14}" width="22" height="20" fill="transparent"><title>Go to the end</title></rect></g>`;
  }
  // the Repeat dropdown and the Runtime under it; the Start button sits between them
  /** @param {Frame} f */
  function repeatBox(f) {
    const forever = scheduleEditorModel.repeatForever(),
      repeatCount = scheduleEditorModel.cycles(),
      text = forever ? '∞' : '×' + repeatCount;
    const bw = Math.ceil(Math.max(textWidth('×20', '600 12px'), textWidth(text, '600 12px'))) + 20,
      bx = f.W - 1 - bw,
      by = f.rulerY - 60,
      runtime = formatSeconds(scheduleEditorModel.runLength()) + ' sec';
    Object.assign(scheduleEditorLayout.elements().runButton.style, {
      left: bx + 'px',
      top: by + 27 + 'px',
      width: bw + 'px',
      height: '28px'
    });
    return `<g class="repeat${isRepeatMenuOpen() ? ' on' : ''}"><text class="repeatLabel" x="${bx}" y="${by - 4}" style="font-size:11px">Repeat</text><rect class="repeatBox" x="${bx}" y="${by}" width="${bw}" height="19" rx="4"/><text x="${bx + 3 + (bw - 17) / 2}" y="${by + 13.5}" text-anchor="middle" style="font-size:12px;font-weight:600">${text}</text><path d="M${f.W - 12} ${by + 8}l3 3 3-3" fill="none" stroke-width="1.4"/><rect data-repeat="1" x="${bx}" y="${by}" width="${bw}" height="19" fill="transparent" style="cursor:pointer"><title>${forever ? 'Repeats forever' : 'Repeats ' + repeatCount + ' times, ' + runtime + ' in all'}</title></rect><text class="repeatLabel" y="${f.rulerY + 7}" style="font-size:10px"><tspan x="${bx}">Runtime</tspan><tspan x="${bx}" dy="11" style="fill:var(--scheduleEditorText)">${forever ? '∞' : runtime}</tspan></text></g>`;
  }
  // the plus sits right of the last handle and adds a step; the minus under it removes the selected step, or the last one
  /** @param {Frame} f */
  function endButtons(f) {
    const last = f.steps.length - 1,
      hx = f.X(f.startTimes[last] + f.steps[last].seconds),
      x = hx + 13,
      cy = f.margin.top - 6,
      my = cy + 24,
      which = f.selectedStep >= 0 ? 'the selected step' : 'the last step';
    if (hx > f.edgeX + 1) return '';
    let out = `<g class="endButton"><circle cx="${x}" cy="${cy}" r="6" fill="var(--scheduleEditorSurface)" stroke="var(--scheduleEditorAccent)" stroke-width="1.3"/><path d="M${x - 3} ${cy}h6M${x} ${cy - 3}v6" stroke="var(--scheduleEditorAccent)" stroke-width="1.5"/>${f.drag ? '' : `<circle data-add="1" cx="${x}" cy="${cy}" r="9" fill="transparent" style="cursor:copy"><title>Add a step</title></circle>`}</g>`;
    if (f.steps.length > 1)
      out += `<g class="endButton"><circle cx="${x}" cy="${my}" r="6" fill="var(--scheduleEditorSurface)" stroke="var(--scheduleEditorRemove)" stroke-width="1.3"/><path d="M${x - 3} ${my}h6" stroke="var(--scheduleEditorRemove)" stroke-width="1.5"/>${f.drag ? '' : `<circle data-minus="1" cx="${x}" cy="${my}" r="8" fill="transparent" style="cursor:pointer"><title>Remove ${which}</title></circle>`}</g>`;
    return out;
  }
  // a step dragged out of the timeline, which goes when it is let go
  /** @param {Frame} f */
  function removeOutline(f) {
    if (!(f.drag && f.drag.out)) return '';
    const a = f.X(f.startTimes[f.drag.stepTop]),
      w = f.steps[f.drag.stepTop].seconds * f.pixelsPerSecond;
    return `<rect x="${a}" y="${f.margin.top - 14}" width="${w}" height="${f.H - f.margin.bottom - f.margin.top + 20}" rx="4" fill="var(--scheduleEditorRemove)" fill-opacity=".14" stroke="var(--scheduleEditorRemove)"/>`;
  }
  // "Remove" by the pointer while a step is dragged out or shrunk to nothing
  /** @param {Frame} f */
  function removeTag(f) {
    const dragged = f.drag;
    if (!dragged || !(dragged.out || dragged.removing)) return '';
    if (dragged.pointer) return removeLabel(f, dragged.pointer.x, dragged.pointer.y - 24);
    if (dragged.out) {
      const a = f.X(f.startTimes[dragged.stepTop]),
        w = f.steps[dragged.stepTop].seconds * f.pixelsPerSecond;
      return removeLabel(f, a + w / 2, (f.margin.top + f.H - f.margin.bottom) / 2);
    }
    return removeLabel(
      f,
      f.X(f.startTimes[dragged.edge] + f.steps[dragged.edge].seconds),
      f.H - f.margin.bottom - 20
    );
  }
  /** @param {Frame} f */
  function runMarker(f) {
    if (f.runTimelineTime === null) return '';
    const x = f.X(f.runTimelineTime),
      top = f.margin.top;
    return `<line x1="${x}" y1="${top - 16}" x2="${x}" y2="${f.rulerY}" stroke="var(--scheduleEditorAccent)" stroke-width="2"/><path d="M${x - 5} ${top - 20} h10 l-5 6z" fill="var(--scheduleEditorAccent)"/>`;
  }

  // the run is at this time on the timeline (null: not running)
  /** @param {number | null} timelineTime */
  function showRunTime(timelineTime) {
    runTimelineTime = timelineTime;
    draw();
  }
  return { draw, lengthLayout, setHost, showRunTime };
})();
