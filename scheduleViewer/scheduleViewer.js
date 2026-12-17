/* Schedule viewer: the one thing a host page uses. scheduleViewer.create(options) makes a
   timeline like a video editor's: one track per thing that runs on a schedule, its label at the
   track's left, under a ruler of the host's clock (in timecode) shared by every track. Each
   step in a state other than the rest state is a box from near the track's bottom up to its top
   in its state's color, open along its bottom, labeled with the state's title and its length
   when they fit; the rest state during the schedule's cycles is a zero line along its bottom,
   a delay a dashed one. A playhead marks now, with its handle on the ruler, and moves as the
   host tells the time (showTime); once it reaches nowPosition across the tracks, the ruler moves
   on with it. What has gone by is shaded and drawn from what really happened (each track's
   past, from the host), what is to come from the schedule. A schedule that is not running is
   drawn muted, as it would run if started now, and so is what its track really did; a track
   with no schedule shows its state now going on, and its rest state as a zero line before now
   too. Cycles too short to tell apart (under 3 pixels) are drawn as one band, as are past states
   that lasted under 3 pixels.
   A click on the ruler, or dragging the playhead (its handle, or its line over any track), moves
   the playhead to a time: the host is asked to set its clock there (onSeek), and the axis stays
   put; moved right of nowPosition, the playhead stays there as the axis moves on with it, until
   the button left of the ruler. Dragging the ruler elsewhere stretches it like a video
   editor's ruler: the time grabbed stays under the pointer, dragging left shows more time; while
   it is held the axis does not move on (the line at now does), catching up with now when let
   go. The wheel over the ruler or the tracks works as on the schedule editor's timeline: up and
   down zoom around the pointer, sideways (or with Shift) move along the time; moved back from
   now, the ruler stays there until moved forward to now again (over the labels the wheel scrolls
   the tracks). A button left of the ruler shows secondsShown again, following now; it is off
   while that is what it shows. It only shows: the host edits and runs the schedules and keeps
   the clock. Like every module it is a block: it knows nothing of the page and takes everything
   as inputs, with no defaults.

   options:
     id               the viewer element's id
     parent           the element it is put in
     colors           text, mutedText (the axis, schedules not running), line (borders
                      and the axis), background (the plots), past (shading over what has gone by)
                      and now (the line marking now); any CSS colors
     font             the CSS font family of all its text, for example 'system-ui, sans-serif'
     rowHeight        a row's height in pixels
     maxLabelWidth    the most width the rows' labels take, in pixels: they take only what the
                      widest needs
     secondsShown     the seconds the plot spans at first
     secondsLimits    { min, max }: the fewest and most seconds the axis can be stretched to span
     nowPosition      how far across the plot (0 to 1) the line marking now stays once the axis
                      moves on with it (moved further right by the user, it stays where it was
                      moved to)
     emptyText        what it shows when it has no rows
     axisHint         the axis's hint, for example 'Drag to stretch the time axis'
     playheadHint     the hint over the playhead's handle and its line over the tracks, for
                      example 'Drag to move the playhead'
     fitTimeIcon        the icon of the button left of the ruler: SVG markup (the host trusts it),
                      drawn 14 pixels square, its lines in the text's color
     fitTimeLabel       that button's name, for screen readers, for example 'Reset'
     fitTimeHint        its hint, for example 'Show 20 seconds again'
     hintAttribute    the attribute that holds a hint: 'title', or the page's own
     onRowPress(key)  a row pressed, its label or its track (a click there that does not drag the
                      playhead), with the row's key
     onSeek(time)     the playhead moved to a time on the ruler (seconds on the host's clock, 0 or
                      more): the host sets its clock there and shows the rows at that time
   returns:
     element          the viewer element
     show(rows, now)  the rows, top to bottom, at time now (seconds on the host's clock): each
                      { key, label, labelHint, states, state, schedule, start, past }:
                      states the schedule's states, { name, title, color } (color null for the
                      rest state); state the name of its state now; schedule { delay, steps:
                      [{ state, seconds }], cycles, repeatForever }, or null for none (its state
                      now goes on after now; a schedule that ends leaves the rest state going
                      on, a zero line); start when it started on the clock, or null when it
                      is not running (drawn muted, from now, and its past muted too); past what
                      really happened, [{ time, state }] in time order, each state lasting from
                      its time until the next one's or now (nothing is drawn before the first; a
                      rest state is a zero line where it falls in the running schedule's cycles
                      or after them, or everywhere with no schedule)
     showTime(now)    the time now, moving the line (and the axis once the line reaches
                      nowPosition); a time earlier than the last and before the axis's start (the
                      clock went back) brings the axis back to it
     secondsShown()   the seconds the plot spans now
     showSeconds(seconds)  the plot spans that many seconds (kept within secondsLimits)
     redraw()         draws it again
     movePlayheadBy(seconds)  the playhead moved that many seconds on (back when negative, not
                      before 0), as dragging it does: onSeek is asked to move the clock there
     sizeToRows(fits)    true: as tall as its axis and all its rows, up to its parent's max-height,
                      past which its rows scroll (for a parent as tall as what is in it); false:
                      as tall as its parent, as it is at first
     rowElement(key)  the row element with that key, or null when there is none (for a window
                      beside it, say)
   Every input is required: a missing one is an error naming it.
   Its stylesheet is scheduleViewer/scheduleViewer.css. */
// @ts-check
/** The options (above).
 * @typedef {object} ScheduleViewerOptions
 * @property {string} id
 * @property {Element} parent
 * @property {{ text: string, mutedText: string, line: string, background: string, past: string, now: string }} colors
 * @property {string} font
 * @property {number} rowHeight
 * @property {number} maxLabelWidth
 * @property {number} secondsShown
 * @property {{ min: number, max: number }} secondsLimits
 * @property {number} nowPosition
 * @property {string} emptyText
 * @property {string} axisHint
 * @property {string} playheadHint
 * @property {string} fitTimeIcon
 * @property {string} fitTimeLabel
 * @property {string} fitTimeHint
 * @property {string} hintAttribute
 * @property {(key: string) => void} onRowPress
 * @property {(time: number) => void} onSeek */
/** One of a schedule's states (color null for the rest state).
 * @typedef {{ name: string, title: string, color: string | null }} ScheduleViewerState */
/** A schedule: its delay, then its steps for some cycles or forever.
 * @typedef {object} ScheduleViewerSchedule
 * @property {number} delay
 * @property {{ state: string, seconds: number }[]} steps
 * @property {number} cycles
 * @property {boolean} repeatForever */
/** A state the track really went into, at a time on the host's clock.
 * @typedef {{ time: number, state: string }} ScheduleViewerPastState */
/** A row: one thing that runs on a schedule (show, above).
 * @typedef {object} ScheduleViewerRow
 * @property {string} key
 * @property {string} label
 * @property {string} labelHint
 * @property {ScheduleViewerState[]} states
 * @property {string} state
 * @property {ScheduleViewerSchedule | null} schedule
 * @property {number | null} start
 * @property {ScheduleViewerPastState[]} past */
export const scheduleViewer = (() => {
  // the width of the boxes' edges and the zero line, in pixels (as the stylesheet draws them)
  const EDGE = 1.5;
  const COLORS = /** @type {const} */ (['text', 'mutedText', 'line', 'background', 'past', 'now']);
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A schedule viewer needs ' + name);
    };
    for (const key of [
      'id',
      'font',
      'emptyText',
      'axisHint',
      'playheadHint',
      'fitTimeIcon',
      'fitTimeLabel',
      'fitTimeHint',
      'hintAttribute'
    ])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of ['rowHeight', 'maxLabelWidth', 'secondsShown'])
      if (!(options[key] > 0)) needs(key + ', a number above 0');
    const limits = options.secondsLimits;
    if (!(limits && limits.min > 0 && limits.max >= limits.min))
      needs('secondsLimits, { min, max } above 0');
    if (!(options.secondsShown >= limits.min && options.secondsShown <= limits.max))
      needs('secondsShown within secondsLimits');
    if (!(options.nowPosition > 0 && options.nowPosition <= 1)) needs('nowPosition, 0 to 1');
    for (const key of COLORS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['onRowPress', 'onSeek'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }
  const clamp = (/** @type {number} */ x, /** @type {number} */ min, /** @type {number} */ max) =>
    Math.max(min, Math.min(max, x));
  const formatSeconds = (/** @type {number} */ v) => String(Math.round(v * 100) / 100);
  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const escapeText = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"]/g, c => ENTITIES[c]);
  // a time on the ruler, as a video editor writes it: 1:05, or 0:02.5 between whole seconds
  const timecode = (/** @type {number} */ t) => {
    const tenths = Math.round(t * 10),
      minutes = Math.floor(tenths / 600),
      seconds = (tenths % 600) / 10;
    return minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
  };
  // tick spacing in seconds, at least minSpacing
  const tickSpacing = (/** @type {number} */ minSpacing) =>
    [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].find(
      v => v >= minSpacing
    ) || 7200;

  /* The steps of a schedule that started at `start`, laid out on the clock between `from` and
     `to`: [{ begin, end, state }], state null for its delay. */
  /** @param {ScheduleViewerSchedule} schedule @param {number} start @param {number} from @param {number} to */
  function stepsOnClock(schedule, start, from, to) {
    const out = /** @type {{ begin: number, end: number, state: string | null }[]} */ ([]),
      period = schedule.steps.reduce((sum, step) => sum + step.seconds, 0),
      firstCycle = start + schedule.delay;
    if (schedule.delay > 0 && start < to && firstCycle > from)
      out.push({ begin: start, end: firstCycle, state: null });
    if (!(period > 0)) return out;
    const cycles = schedule.repeatForever ? Infinity : schedule.cycles;
    for (
      let k = Math.max(0, Math.floor((from - firstCycle) / period));
      k < cycles && firstCycle + k * period < to && out.length < 5000;
      k++
    ) {
      let begin = firstCycle + k * period;
      for (const step of schedule.steps) {
        const end = begin + step.seconds;
        if (end > from && begin < to) out.push({ begin, end, state: step.state });
        begin = end;
      }
    }
    return out;
  }

  /** @param {ScheduleViewerOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'scheduleViewer';
    for (const [name, value] of Object.entries({
      ...options.colors,
      font: options.font,
      'row-height': options.rowHeight + 'px',
      'max-label-width': options.maxLabelWidth + 'px'
    }))
      element.style.setProperty(
        '--scheduleViewer-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    element.innerHTML =
      `<div class="scheduleViewerHead"><span class="scheduleViewerCorner"><button type="button" class="scheduleViewerFitTime" aria-label="${escapeText(options.fitTimeLabel)}">${options.fitTimeIcon}</button></span><svg class="scheduleViewerAxis"></svg></div>` +
      '<div class="scheduleViewerRows"></div>' +
      `<p class="scheduleViewerEmpty">${escapeText(options.emptyText)}</p>`;
    options.parent.append(element);
    // its parts, made just above
    const axis = /** @type {SVGSVGElement} */ (element.querySelector('.scheduleViewerAxis')),
      rowsElement = /** @type {HTMLElement} */ (element.querySelector('.scheduleViewerRows')),
      emptyElement = /** @type {HTMLElement} */ (element.querySelector('.scheduleViewerEmpty'));
    axis.setAttribute(options.hintAttribute, options.axisHint);
    const fitTimeButton = /** @type {HTMLButtonElement} */ (
      element.querySelector('.scheduleViewerFitTime')
    );
    fitTimeButton.setAttribute(options.hintAttribute, options.fitTimeHint);

    /** @typedef {{ x: number, seeking: boolean, time: number, moved: boolean, plot?: Element }} Press */
    let rows = /** @type {ScheduleViewerRow[]} */ ([]),
      now = 0,
      // the clock time at the plot's left edge, and the seconds it spans
      viewStart = 0,
      span = options.secondsShown,
      // the axis being dragged to stretch it: the time grabbed
      grabbed = /** @type {number | null} */ (null),
      // a press on the axis: where it began (x), whether it holds the playhead (seeking), and for
      // one that does not, the time under it and whether it has moved far enough to stretch; on
      // the playhead's line over a track, also that track's plot
      press = /** @type {Press | null} */ (null),
      // the wheel moved the axis back from now, where it stays (follow)
      lookingBack = false,
      // how far across the plot (0 to 1) the line at now stays once the axis moves on with it:
      // nowPosition, or where the playhead was moved to right of it (moving it leaves the axis
      // put), until the button left of the ruler or the clock going back before the axis
      followAt = options.nowPosition;

    const plotWidth = () => axis.clientWidth;
    // where time t is drawn, in the width read once for each drawing (read here, a width would
    // make the browser lay the page out again after each change)
    let drawnWidth = 0;
    const X = (/** @type {number} */ t) => ((t - viewStart) / span) * drawnWidth;

    /* The axis moves on with now once now reaches nowPosition, and comes back when now is before
       its start (the clock went back), never starting before 0. While the axis is held it stays
       where it is, so the time grabbed stays under the pointer; moved back from now with the
       wheel, it stays there until moved forward to now again. */
    function follow(clockWentBack = false) {
      if (grabbed !== null || (press && press.seeking)) return;
      if (clockWentBack && now < viewStart) {
        followAt = options.nowPosition;
        viewStart = Math.max(0, now - followAt * span);
        lookingBack = false;
        return;
      }
      const behind = now - followAt * span;
      // moved back with the wheel: it stays there until moved forward to now again
      if (lookingBack && viewStart < behind) return;
      lookingBack = false;
      viewStart = Math.max(viewStart, behind);
    }

    /** @param {ScheduleViewerRow} row */
    function rowMarkup(row) {
      return (
        `<div class="scheduleViewerRow" data-key="${escapeText(row.key)}">` +
        `<button type="button" class="scheduleViewerLabel"><span class="scheduleViewerName"></span></button>` +
        '<svg class="scheduleViewerPlot"></svg></div>'
      );
    }
    // the rows' elements, made again only when the rows are others
    function buildRows() {
      const keys = rows.map(row => row.key).join('\n');
      if (rowsElement.dataset.keys !== keys) {
        rowsElement.dataset.keys = keys;
        rowsElement.innerHTML = rows.map(rowMarkup).join('');
      }
      emptyElement.hidden = rows.length > 0;
      rows.forEach((row, i) => {
        // the row's parts, made by rowMarkup
        const rowElement = rowsElement.children[i],
          part = (/** @type {string} */ selector) =>
            /** @type {Element} */ (rowElement.querySelector(selector));
        part('.scheduleViewerName').textContent = row.label;
        part('.scheduleViewerLabel').setAttribute(options.hintAttribute, row.labelHint);
      });
    }

    // what has gone by, left of now at x nowX, shaded across a plot or the axis
    const pastShade = (
      /** @type {number} */ nowX,
      /** @type {number} */ width,
      /** @type {number} */ height
    ) =>
      nowX > 0
        ? `<rect x="0" y="0" width="${clamp(nowX, 0, width)}" height="${height}" class="scheduleViewerPast"/>`
        : '';

    /* The ruler: a labeled tick for each major spacing (timecode, as 1:05 or 0:02.5, centered over
       it, past the ruler's ends where the parent has room: room.left and room.right, in pixels;
       moved in just enough where it has not), four
       small ticks between, the past shaded, and the playhead's handle at now. */
    /** @param {number} width @param {number} height @param {{ left: number, right: number }} room */
    function drawAxis(width, height, room) {
      const spacing = tickSpacing((64 / width) * span),
        minor = spacing / (String(spacing)[0] === '2' ? 4 : 5);
      let out = `<line x1="0" y1="${height - 0.5}" x2="${width}" y2="${height - 0.5}" class="scheduleViewerAxisLine"/>`;
      const nowX = X(now);
      out += pastShade(nowX, width, height);
      const perMajor = Math.round(spacing / minor);
      // the last tick may be at the right edge itself (0:20 of 20 seconds)
      for (let i = Math.ceil(viewStart / minor - 1e-9); X(i * minor) <= width + 0.5; i++) {
        const t = i * minor,
          x = X(t),
          major = i % perMajor === 0;
        out += `<line x1="${x}" y1="${height - (major ? 10 : 4)}" x2="${x}" y2="${height}" class="scheduleViewerAxisLine"/>`;
        if (major) {
          const label = timecode(t),
            half = labelWidth(label) / 2 + 1,
            at = clamp(x, half - room.left, width + room.right - half);
          out += `<text x="${at}" y="${height - 12}" text-anchor="middle">${label}</text>`;
        }
      }
      if (nowX >= -5 && nowX <= width + 5)
        out +=
          `<line x1="${nowX}" y1="${height - 4}" x2="${nowX}" y2="${height}" class="scheduleViewerNow"/>` +
          `<path d="M${nowX - 4.5} ${height - 10} h9 v5 l-4.5 4.5 l-4.5 -4.5z" class="scheduleViewerNowMark"/>`;
      axis.innerHTML = out;
    }

    /* A box from x a to b, from top down height, in color fill: filled, with an edge on its top
       and sides but none along its bottom. */
    /** @param {number} a @param {number} b @param {number} top @param {number} height @param {string} fill @param {string} extraClass */
    function boxMarkup(a, b, top, height, fill, extraClass) {
      const width = Math.max(0, b - a),
        bottom = top + height;
      // its sides stop at the square where a zero line may meet them, filled by half (cornerJoin)
      return (
        `<g class="scheduleViewerStep${extraClass}" style="--step-color:${fill}">` +
        `<rect x="${a}" y="${top}" width="${width}" height="${height}"/>` +
        `<path d="M${a} ${bottom - EDGE / 2}V${top}H${a + width}V${bottom - EDGE / 2}" class="scheduleViewerStepEdge"/>` +
        `<path d="${cornerJoin(a, bottom, 'box', 'left')}${cornerJoin(a + width, bottom, 'box', 'right')}" class="scheduleViewerStepCorner"/></g>`
      );
    }

    /* A box's side and a zero line meet in a square EDGE wide, centered at (x, y), cut corner to
       corner at 45 degrees like a picture frame: the box's half (its side comes down into it) or
       the zero line's (it comes in from the side), at a box's left or right side, as a path. */
    /** @param {number} x @param {number} y @param {'box' | 'zero'} half @param {'left' | 'right'} side */
    function cornerJoin(x, y, half, side) {
      const h = EDGE / 2,
        [left, right, up, down] = [x - h, x + h, y - h, y + h];
      // at a box's left side the cut runs from its upper left to its lower right, at its right
      // side from its upper right to its lower left; the box keeps the half above the cut
      if (side === 'left')
        return half === 'box'
          ? `M${left} ${up}H${right}V${down}Z`
          : `M${left} ${up}V${down}H${right}Z`;
      return half === 'box'
        ? `M${right} ${up}H${left}V${down}Z`
        : `M${right} ${up}V${down}H${left}Z`;
    }

    /* A step from x a to b: a box half a pixel in from each end (so steps side by side do not
       touch), from near the track's bottom up to its top in its state's color, labeled with the
       state's title and its length (seconds, null for none) when they fit, else the title alone,
       else nothing. */
    /** @param {number} stepA @param {number} stepB @param {number} top @param {number} height @param {string} fill @param {string} title @param {number | null} seconds */
    function stepMarkup(stepA, stepB, top, height, fill, title, seconds) {
      const a = stepA + 0.5,
        b = stepB - 0.5,
        width = b - a,
        full = seconds === null ? title : `${title} · ${formatSeconds(seconds)} s`,
        fits = (/** @type {string} */ text) => text.length * 6.2 + 10 <= width,
        text = fits(full) ? full : fits(title) ? title : '';
      return (
        boxMarkup(a, b, top, height, fill, '') +
        (text
          ? `<text x="${a + 5}" y="${top + height / 2}" class="scheduleViewerStepText">${escapeText(text)}</text>`
          : '')
      );
    }

    /** @param {ScheduleViewerRow} row @param {Element} svg @param {number} width @param {number} height */
    function drawRow(row, svg, width, height) {
      const top = 6,
        bottom = height - 6,
        laneHeight = bottom - top,
        state = (/** @type {string} */ name) => row.states.find(s => s.name === name) || null,
        color = (/** @type {string} */ name) => state(name)?.color || null,
        title = (/** @type {string} */ name) => (state(name) || { title: name }).title,
        running = row.start !== null,
        start = row.start ?? now,
        // the schedule is drawn from now on, the past from the record
        from = Math.max(viewStart, now),
        to = viewStart + span,
        // no schedule: nothing to come but the state it is in
        schedule = row.schedule || { delay: 0, steps: [], cycles: 0, repeatForever: false },
        period = schedule.steps.reduce((sum, step) => sum + step.seconds, 0),
        // cycles narrower than 3 pixels are drawn as one band: their steps can't be told apart
        dense = period > 0 && (period / span) * width < 3,
        steps = stepsOnClock(dense ? { ...schedule, steps: [] } : schedule, start, from, to),
        clipX = (/** @type {number} */ x) => clamp(x, -2, width + 2),
        // the schedule's cycles, on the clock: drawn as one band when dense; the past's rest
        // states in them are a zero line while it runs (with no schedule, all of them are), but
        // for slivers under 3 pixels (a state recorded a step after the schedule switched it)
        cyclesFrom = start + schedule.delay,
        cyclesTo = schedule.repeatForever ? Infinity : cyclesFrom + schedule.cycles * period,
        // a zero line for a step from x a to b: it runs between the squares where it meets the
        // sides of the boxes beside it (half a pixel in from the steps' ends), and fills its half
        // of each
        zeroMarkup = (/** @type {number} */ a, /** @type {number} */ b) =>
          `<line x1="${a - 0.5 + EDGE / 2}" y1="${bottom}" x2="${b + 0.5 - EDGE / 2}" y2="${bottom}" class="scheduleViewerZero"/>` +
          `<path d="${cornerJoin(a - 0.5, bottom, 'zero', 'right')}${cornerJoin(b + 0.5, bottom, 'zero', 'left')}" class="scheduleViewerZeroCorner"/>`,
        zeroLine = (/** @type {number} */ begin, /** @type {number} */ end) => {
          if (!row.schedule) {
            const a = clipX(X(begin)),
              b = clipX(X(end));
            return b - a >= 3 ? zeroMarkup(a, b) : '';
          }
          // in its cycles, and after them (it rests once it ends)
          const a = clipX(X(Math.max(begin, cyclesFrom))),
            b = clipX(X(end));
          return running && period > 0 && b - a >= 3 ? zeroMarkup(a, b) : '';
        };
      let marks = '';
      for (const step of steps) {
        const a = clipX(X(Math.max(step.begin, from))),
          b = clipX(X(step.end));
        if (step.state === null) {
          marks += `<line x1="${a}" y1="${bottom}" x2="${b}" y2="${bottom}" class="scheduleViewerDelay"/>`;
          continue;
        }
        const fill = color(step.state);
        if (!fill) marks += zeroMarkup(a, b);
        else
          marks += stepMarkup(
            a,
            b,
            top,
            laneHeight,
            fill,
            title(step.state),
            step.end - step.begin
          );
      }
      // with no schedule its state now goes on, labeled with the state alone (it has no end), its
      // right end past the plot's edge; the rest state as a zero line
      if (!row.schedule && to > from) {
        const a = clipX(X(from)),
          b = clipX(X(to) + 3),
          fill = color(row.state);
        marks += fill
          ? stepMarkup(a, b, top, laneHeight, fill, title(row.state), null)
          : zeroMarkup(a, b);
      }
      // a running schedule that ends in view: the rest state goes on after it, a zero line to
      // past the plot's edge
      if (row.schedule && running && cyclesTo < to) {
        const a = clipX(X(Math.max(cyclesTo, from))),
          b = clipX(X(to) + 3);
        if (b > a) marks += zeroMarkup(a, b);
      }
      if (dense) {
        const a = clipX(X(Math.max(cyclesFrom, from))),
          b = clipX(X(Math.min(cyclesTo, to))),
          fill = schedule.steps.map(step => color(step.state)).find(c => c);
        if (b > a && fill) marks += boxMarkup(a, b, top, laneHeight, fill, ' scheduleViewerDense');
      }
      const nowX = X(now),
        past = pastMarkup(row.past, top, laneHeight, color, title, clipX, zeroLine);
      svg.innerHTML =
        pastShade(nowX, width, height) +
        // a row whose schedule is not running is muted, what it did too
        `<g class="scheduleViewerSteps scheduleViewerPastSteps${running ? '' : ' notRunning'}">${past}</g>` +
        `<g class="scheduleViewerSteps${running ? '' : ' notRunning'}">${marks}</g>` +
        (nowX >= 0 && nowX <= width
          ? `<line x1="${nowX}" y1="0" x2="${nowX}" y2="${height}" class="scheduleViewerNow"/>`
          : '');
    }

    /* What really happened, in view: each state from its time to the next one's (or now) as a
       step, a rest state the zero line zeroLine(begin, end) draws; states lasting under 3 pixels
       together are one band. As in drawRow. */
    /**
     * @param {ScheduleViewerPastState[]} past @param {number} top @param {number} laneHeight
     * @param {(name: string) => string | null} color @param {(name: string) => string} title
     * @param {(x: number) => number} clipX @param {(begin: number, end: number) => string} zeroLine
     */
    function pastMarkup(past, top, laneHeight, color, title, clipX, zeroLine) {
      const end = Math.min(now, viewStart + span);
      // the first state still lasting at the plot's left edge
      let lo = 0,
        hi = past.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (past[mid].time <= viewStart) lo = mid;
        else hi = mid - 1;
      }
      let marks = '',
        band = /** @type {{ a: number, b: number, fill: string | null } | null} */ (null);
      const endBand = () => {
        if (band && band.b > band.a && band.fill)
          marks += boxMarkup(band.a, band.b, top, laneHeight, band.fill, ' scheduleViewerDense');
        band = null;
      };
      for (let i = lo; i < past.length && past[i].time < end; i++) {
        const begin = Math.max(past[i].time, viewStart),
          stop = Math.min(i + 1 < past.length ? past[i + 1].time : now, end);
        if (!(stop > begin)) continue;
        const a = clipX(X(begin)),
          b = clipX(X(stop)),
          state = past[i].state,
          fill = color(state);
        if (b - a < 3) {
          if (!band) band = { a, b, fill: null };
          band.b = b;
          band.fill = band.fill || fill;
          continue;
        }
        endBand();
        if (!fill) marks += zeroLine(begin, stop);
        // a state still lasting at now has no length yet: its title alone
        else
          marks += stepMarkup(
            a,
            b,
            top,
            laneHeight,
            fill,
            title(state),
            i + 1 < past.length ? past[i + 1].time - past[i].time : null
          );
      }
      endBand();
      return marks;
    }

    // a ruler label's width in pixels (its 10px font, as the stylesheet sets it), measured without
    // laying the page out
    const measure = /** @type {CanvasRenderingContext2D} (a canvas has one) */ (
      document.createElement('canvas').getContext('2d')
    );
    measure.font = '10px ' + options.font;
    const labelWidth = (/** @type {string} */ text) => measure.measureText(text).width;

    /* Every size is read before anything is drawn: a size read after a change would make the
       browser lay the page out again, for each row. */
    function draw() {
      const width = plotWidth();
      // nothing to draw while it is not shown (it has no width)
      if (!width) return;
      drawnWidth = width;
      const plots = [...rowsElement.querySelectorAll('.scheduleViewerPlot')],
        axisHeight = axis.clientHeight,
        // the room for ruler labels past the axis's ends, inside the parent (which may clip)
        parentBox = options.parent.getBoundingClientRect(),
        axisBox = axis.getBoundingClientRect(),
        parentLeft = parentBox.left + options.parent.clientLeft,
        room = {
          left: Math.max(0, axisBox.left - parentLeft),
          right: Math.max(0, parentLeft + options.parent.clientWidth - axisBox.right)
        },
        // a track's height, the same for every row
        plotHeight = plots.length
          ? /** @type {HTMLElement} (its row) */ (plots[0].parentElement).clientHeight
          : 0;
      drawAxis(width, axisHeight, room);
      fitTimeButton.disabled =
        span === options.secondsShown &&
        viewStart === followingStart() &&
        followAt === options.nowPosition;
      rows.forEach((row, i) => drawRow(row, plots[i], width, plotHeight));
    }

    /* A row pressed: the pointer let go over the row it went down on, unless it dragged the
       playhead's line. Not its click: while the host's clock runs, each show() draws the tracks
       again, so the shape the pointer went down on is gone when it is let go, and the browser
       sends no click. A click with no pointer (Enter or Space on a label) presses its row. */
    /** @type {HTMLElement | null} */
    let pressedRow = null;
    // the element an event in the viewer is on
    const targetOf = (/** @type {Event} */ event) => /** @type {Element} */ (event.target);
    const rowAt = (/** @type {Event} */ event) =>
      /** @type {HTMLElement | null} (a row is a div) */ (
        targetOf(event).closest('.scheduleViewerRow')
      );
    // a row's key (every row has one)
    const keyOf = (/** @type {HTMLElement} */ row) => /** @type {string} */ (row.dataset.key);
    rowsElement.addEventListener('pointerup', event => {
      const row = rowAt(event);
      if (row && row === pressedRow) options.onRowPress(keyOf(row));
      pressedRow = null;
    });
    rowsElement.addEventListener('click', event => {
      const row = rowAt(event);
      if (row && event.detail === 0) options.onRowPress(keyOf(row));
    });

    /* A press on the playhead's handle drags the playhead; a press elsewhere on the axis moves it
       there when let go without moving, or stretches the axis once it moves 3 pixels: the time
       grabbed stays under the pointer. */
    const pointerX = (/** @type {MouseEvent} */ event) =>
      event.clientX - axis.getBoundingClientRect().left;
    const timeAt = (/** @type {number} */ x) =>
      viewStart + (clamp(x, 0, plotWidth()) / plotWidth()) * span;
    const onPlayhead = (/** @type {number} */ x) => Math.abs(x - X(now)) <= 8;
    /* The playhead moved to a time, by the user: the axis stays put, the line at now staying where
       it was moved to while the axis moves on with it (followAt), up to the plot's right edge. */
    /** @param {number} time */
    function seekTo(time) {
      time = Math.max(0, time);
      followAt = clamp((time - viewStart) / span, options.nowPosition, 1);
      options.onSeek(time);
    }
    const seek = (/** @type {number} */ x) => seekTo(timeAt(x));
    /* The axis or a plot with the pointer over the playhead or not: its cursor (the class
       overPlayhead) and its hint, the playhead's there, else offHint (null for none). */
    /** @param {Element} target @param {boolean} over @param {string | null} offHint */
    function markPlayhead(target, over, offHint) {
      target.classList.toggle('overPlayhead', over);
      const hint = over ? options.playheadHint : offHint;
      if (hint) target.setAttribute(options.hintAttribute, hint);
      else target.removeAttribute(options.hintAttribute);
    }
    axis.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const x = pointerX(event);
      event.preventDefault();
      axis.setPointerCapture(event.pointerId);
      press = { x, seeking: onPlayhead(x), time: timeAt(x), moved: false };
      if (press.seeking) axis.classList.add('seeking');
    });
    axis.addEventListener('pointermove', event => {
      const x = pointerX(event);
      if (!press) return markPlayhead(axis, onPlayhead(x), options.axisHint);
      if (press.seeking) return seek(x);
      if (!press.moved) {
        if (Math.abs(x - press.x) < 3 || !(press.time - viewStart > 1e-6)) return;
        press.moved = true;
        grabbed = press.time;
        axis.classList.add('stretching');
      }
      const held = /** @type {number} (set once the press moved) */ (grabbed);
      span = clamp(
        ((held - viewStart) * plotWidth()) / Math.max(1, x),
        options.secondsLimits.min,
        options.secondsLimits.max
      );
      follow();
      draw();
    });
    // let go: a press that did not move moves the playhead there; the axis catches up with now
    const release = (/** @type {boolean} */ cancelled) => {
      if (!press) return;
      const clicked = !press.seeking && !press.moved && !cancelled,
        x = press.x;
      press = null;
      grabbed = null;
      axis.classList.remove('stretching', 'seeking');
      if (clicked) seek(x);
      follow();
      draw();
    };
    axis.addEventListener('pointerup', () => release(false));
    axis.addEventListener('pointercancel', () => release(true));
    axis.addEventListener('pointerleave', () => markPlayhead(axis, false, options.axisHint));

    /* Over the tracks, a press on the playhead's line drags the playhead, as its handle does. The
       tracks share the axis's columns, so a pointer's x is read against the axis. */
    rowsElement.addEventListener('pointerdown', event => {
      const plot = targetOf(event).closest('.scheduleViewerPlot'),
        x = pointerX(event);
      pressedRow = null;
      if (event.button !== 0) return;
      if (!plot || !onPlayhead(x)) {
        pressedRow = rowAt(event);
        return;
      }
      event.preventDefault();
      plot.setPointerCapture(event.pointerId);
      press = { x, seeking: true, time: timeAt(x), moved: false, plot };
      plot.classList.add('seeking');
    });
    rowsElement.addEventListener('pointermove', event => {
      const x = pointerX(event);
      if (press && press.plot) return seek(x);
      const plot = targetOf(event).closest('.scheduleViewerPlot');
      // the playhead's line has its hint; the rest of the track none
      if (plot) markPlayhead(plot, onPlayhead(x), null);
    });
    const releasePlot = (/** @type {boolean} */ cancelled) => {
      if (!press || !press.plot) return;
      press.plot.classList.remove('seeking');
      release(cancelled);
    };
    rowsElement.addEventListener('pointerup', () => releasePlot(false));
    rowsElement.addEventListener('pointercancel', () => releasePlot(true));
    // leaving a track (not just moving within it)
    rowsElement.addEventListener('pointerout', event => {
      const plot = targetOf(event).closest('.scheduleViewerPlot');
      if (plot && !plot.contains(/** @type {Node | null} */ (event.relatedTarget)))
        markPlayhead(plot, false, null);
    });
    // where the axis starts while it follows now
    const followingStart = () => Math.max(0, now - options.nowPosition * span);
    // the button left of the ruler: secondsShown again, following now
    fitTimeButton.addEventListener('click', () => {
      span = options.secondsShown;
      lookingBack = false;
      followAt = options.nowPosition;
      viewStart = followingStart();
      draw();
    });

    /* The wheel over the axis or the tracks, as on the schedule editor's timeline: up and down
       zoom around the pointer, sideways (or with Shift) move along the time. Over the labels it
       scrolls the rows as usual. */
    /** @param {WheelEvent} event */
    function wheel(event) {
      if (press || targetOf(event).closest('.scheduleViewerLabel')) return;
      const width = plotWidth();
      if (!width) return;
      event.preventDefault();
      const into = clamp(pointerX(event), 0, width),
        lines = event.deltaMode === 1 ? 40 : 1,
        dx = (event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX) * lines,
        dy = (event.shiftKey ? 0 : event.deltaY) * lines;
      if (Math.abs(dy) >= Math.abs(dx)) {
        const timeUnderPointer = viewStart + (into / width) * span;
        span = clamp(
          span * Math.exp(dy * 0.0018),
          options.secondsLimits.min,
          options.secondsLimits.max
        );
        viewStart = Math.max(0, timeUnderPointer - (into / width) * span);
      } else viewStart = Math.max(0, viewStart + (dx / width) * span);
      lookingBack = true;
      follow();
      draw();
    }
    element.addEventListener('wheel', wheel, { passive: false });

    /** @param {number} time */
    function showTime(time) {
      const wentBack = time < now;
      now = time;
      follow(wentBack);
      draw();
    }
    new ResizeObserver(draw).observe(axis);

    return {
      element,
      /** @param {ScheduleViewerRow[]} newRows @param {number} time */
      show(newRows, time) {
        rows = newRows;
        buildRows();
        showTime(time);
      },
      showTime,
      secondsShown: () => span,
      /** @param {number} seconds */
      showSeconds(seconds) {
        span = clamp(seconds, options.secondsLimits.min, options.secondsLimits.max);
        follow();
        draw();
      },
      redraw: draw,
      movePlayheadBy: (/** @type {number} */ seconds) => seekTo(now + seconds),
      sizeToRows: (/** @type {boolean} */ fits) => element.classList.toggle('sizedToRows', fits),
      rowElement: (/** @type {string} */ key) =>
        [...rowsElement.children].find(
          row => row instanceof HTMLElement && row.dataset.key === key
        ) || null
    };
  }

  return { create };
})();
