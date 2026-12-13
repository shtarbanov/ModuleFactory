/* Schedule overview: the one thing a host page uses. scheduleOverview.create(options) makes a list
   of rows, one per thing that runs on a schedule, each with its label, a tag (whether it runs on
   its schedule now), its state now, and its schedule drawn as a step wave on one time axis shared
   by every row, the host's clock. A line marks now and moves as the host tells the time
   (showTime); once it reaches nowPosition across the plot, the axis moves on with it. What has
   gone by is shaded and drawn from what really happened (each row's past, from the host), what
   is to come from the schedule. A schedule that is not running is drawn muted, as it would run if
   started now; a row with no schedule shows nothing to come; one whose cycles are too short to tell apart (under 3 pixels) is drawn as one band, between
   the highest and lowest states it reaches, as are past states that lasted under 3 pixels.
   Dragging the axis stretches it like a video editor's
   ruler: the time grabbed stays under the pointer, dragging left shows more time; while it is
   held the axis does not move on (the line at now does), catching up with now when let go; a
   double-click on it shows secondsShown again. It only shows: the host edits and runs the
   schedules. Like every module it is a block: it knows nothing of the page and takes everything
   as inputs, with no defaults.

   options:
     id               the overview element's id
     parent           the element it is put in
     colors           text, mutedText (state texts, the axis, schedules not running), line (borders
                      and the axis), background (the plots), past (shading over what has gone by),
                      now (the line marking now), accent (the tag of a row running on its
                      schedule) and textOnAccent (its text); any CSS colors
     font             the CSS font family of all its text, for example 'system-ui, sans-serif'
     rowHeight        a row's height in pixels
     maxLabelWidth    the most width the rows' labels take, in pixels: they take only what the
                      widest needs
     secondsShown     the seconds the plot spans at first, and after a double-click on the axis
     secondsLimits    { min, max }: the fewest and most seconds the axis can be stretched to span
     nowPosition      how far across the plot (0 to 1) the line marking now stays once the axis
                      moves on with it
     emptyText        what it shows when it has no rows
     axisHint         the axis's hint, for example 'Drag to stretch the time axis'
     hintAttribute    the attribute that holds a hint: 'title', or the page's own
     onRowPress(key)  a row's label pressed, with the row's key
   returns:
     element          the overview element
     show(rows, now)  the rows, top to bottom, at time now (seconds on the host's clock): each
                      { key, label, labelHint, tag: { text, active }, stateText, states, schedule,
                      start, past }: states the schedule's states top to bottom, { name, color }
                      (color null for the rest state, drawn on the base line); schedule { delay,
                      steps: [{ state, seconds }], cycles, repeatForever }, or null for none
                      (nothing is drawn after now); start when it started
                      on the clock, or null when it is not running (drawn muted, from now); past
                      what really happened, [{ time, state }] in time order, each state lasting
                      from its time until the next one's or now (nothing is drawn before the
                      first)
     showTime(now)    the time now, moving the line (and the axis once the line reaches
                      nowPosition); a time before the axis's start brings the axis back to it
     secondsShown()   the seconds the plot spans now
     redraw()         draws it again
   Every input is required: a missing one is an error naming it.
   Its stylesheet is scheduleOverview/scheduleOverview.css. */
export const scheduleOverview = (() => {
  const COLORS = [
    'text',
    'mutedText',
    'line',
    'background',
    'past',
    'now',
    'accent',
    'textOnAccent'
  ];
  function checkInputs(options) {
    const needs = name => {
      throw new Error('A schedule overview needs ' + name);
    };
    for (const key of ['id', 'font', 'emptyText', 'axisHint', 'hintAttribute'])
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
    if (typeof options.onRowPress !== 'function') needs('onRowPress, a function');
  }
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const escapeText = text =>
    String(text).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
    );
  const formatSeconds = v => String(Math.round(v * 100) / 100);
  // tick spacing in seconds, at least minSpacing
  const tickSpacing = minSpacing =>
    [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].find(
      v => v >= minSpacing
    ) || 7200;

  /* The steps of a schedule that started at `start`, laid out on the clock between `from` and
     `to`: [{ begin, end, state }], state null for its delay. */
  function stepsOnClock(schedule, start, from, to) {
    const out = [],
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

  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'scheduleOverview';
    for (const [name, value] of Object.entries({
      ...options.colors,
      font: options.font,
      'row-height': options.rowHeight + 'px',
      'max-label-width': options.maxLabelWidth + 'px'
    }))
      element.style.setProperty(
        '--scheduleOverview-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    element.innerHTML =
      '<div class="scheduleOverviewHead"><span></span><svg class="scheduleOverviewAxis"></svg></div>' +
      '<div class="scheduleOverviewRows"></div>' +
      `<p class="scheduleOverviewEmpty">${escapeText(options.emptyText)}</p>`;
    options.parent.append(element);
    const axis = element.querySelector('.scheduleOverviewAxis'),
      rowsElement = element.querySelector('.scheduleOverviewRows'),
      emptyElement = element.querySelector('.scheduleOverviewEmpty');
    axis.setAttribute(options.hintAttribute, options.axisHint);

    let rows = [],
      now = 0,
      // the clock time at the plot's left edge, and the seconds it spans
      viewStart = 0,
      span = options.secondsShown,
      // the axis being dragged: the time grabbed
      grabbed = null;

    const plotWidth = () => axis.clientWidth;
    // where time t is drawn, in the width read once for each drawing (read here, a width would
    // make the browser lay the page out again after each change)
    let drawnWidth = 0;
    const X = t => ((t - viewStart) / span) * drawnWidth;

    /* The axis moves on with now once now reaches nowPosition, and comes back when now is before
       its start (the clock started again), never starting before 0. While the axis is held it
       stays where it is, so the time grabbed stays under the pointer. */
    function follow() {
      if (grabbed !== null) return;
      const behind = now - options.nowPosition * span;
      viewStart = now < viewStart ? Math.max(0, behind) : Math.max(viewStart, behind);
    }

    function rowMarkup(row) {
      return (
        `<div class="scheduleOverviewRow" data-key="${escapeText(row.key)}">` +
        `<button type="button" class="scheduleOverviewLabel"><span class="scheduleOverviewName"></span>` +
        '<span class="scheduleOverviewTag"></span><span class="scheduleOverviewState"></span></button>' +
        '<svg class="scheduleOverviewPlot"></svg></div>'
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
        const rowElement = rowsElement.children[i],
          tag = rowElement.querySelector('.scheduleOverviewTag');
        rowElement.querySelector('.scheduleOverviewName').textContent = row.label;
        rowElement
          .querySelector('.scheduleOverviewLabel')
          .setAttribute(options.hintAttribute, row.labelHint);
        tag.textContent = row.tag.text;
        tag.classList.toggle('active', !!row.tag.active);
        rowElement.querySelector('.scheduleOverviewState').textContent = row.stateText;
      });
    }

    function drawAxis(width, height) {
      const spacing = tickSpacing((60 / width) * span);
      let out = `<line x1="0" y1="${height - 0.5}" x2="${width}" y2="${height - 0.5}" class="scheduleOverviewAxisLine"/>`;
      for (let t = Math.ceil(viewStart / spacing - 1e-9) * spacing; X(t) <= width; t += spacing) {
        const x = X(t);
        out +=
          `<line x1="${x}" y1="${height - 6}" x2="${x}" y2="${height}" class="scheduleOverviewAxisLine"/>` +
          `<text x="${x + 3}" y="${height - 8}">${formatSeconds(t)} s</text>`;
      }
      const nowX = X(now);
      if (nowX >= 0 && nowX <= width)
        out +=
          `<rect x="0" y="0" width="${nowX}" height="${height}" class="scheduleOverviewPast"/>` +
          `<path d="M${nowX - 5} ${height - 7} h10 l-5 7z" class="scheduleOverviewNowMark"/>`;
      axis.innerHTML = out;
    }

    function drawRow(row, svg, width, height) {
      const top = 8,
        bottom = height - 6,
        n = row.states.length,
        rest = row.states.find(state => state.color === null),
        restIndex = rest ? row.states.indexOf(rest) : n - 1,
        // a state the row does not list (none should be) is drawn on the base line
        y = name => {
          const i = row.states.findIndex(state => state.name === name);
          return n > 1 ? top + ((i < 0 ? restIndex : i) * (bottom - top)) / (n - 1) : bottom;
        },
        base = y(rest ? rest.name : ''),
        color = name => (row.states.find(state => state.name === name) || {}).color || null,
        running = row.start !== null,
        start = running ? row.start : now,
        // the schedule is drawn from now on, the past from the record
        from = Math.max(viewStart, now),
        to = viewStart + span,
        // no schedule: nothing to come
        schedule = row.schedule || { delay: 0, steps: [], cycles: 0, repeatForever: false },
        period = schedule.steps.reduce((sum, step) => sum + step.seconds, 0),
        // cycles narrower than 3 pixels are drawn as one band: their steps can't be told apart
        dense = period > 0 && (period / span) * width < 3,
        steps = stepsOnClock(dense ? { ...schedule, steps: [] } : schedule, start, from, to),
        clipX = x => clamp(x, -2, width + 2);
      let fills = '',
        delays = '',
        wave = '';
      for (const step of steps) {
        const a = clipX(X(Math.max(step.begin, from))),
          b = clipX(X(step.end));
        if (step.state === null) {
          delays += `<line x1="${a}" y1="${base}" x2="${b}" y2="${base}" class="scheduleOverviewDelay"/>`;
          continue;
        }
        const level = y(step.state),
          fill = color(step.state);
        if (fill)
          fills += `<rect x="${a}" y="${Math.min(level, base)}" width="${Math.max(0, b - a)}" height="${Math.abs(base - level)}" style="fill:${fill}"/>`;
        wave += `${wave ? 'L' : 'M'}${a} ${base}V${level}H${b}V${base}`;
      }
      if (dense) {
        const firstCycle = start + schedule.delay,
          lastEnd = schedule.repeatForever ? Infinity : firstCycle + schedule.cycles * period,
          a = clipX(X(Math.max(firstCycle, from))),
          b = clipX(X(Math.min(lastEnd, to))),
          levels = [base, ...schedule.steps.map(step => y(step.state))],
          high = Math.min(...levels),
          low = Math.max(...levels),
          fill = schedule.steps.map(step => color(step.state)).find(c => c);
        if (b > a)
          fills += `<rect x="${a}" y="${high}" width="${b - a}" height="${low - high}" class="scheduleOverviewDense"${fill ? ` style="fill:${fill}"` : ''}/>`;
      }
      const nowX = X(now),
        past = pastMarkup(row.past, y, base, color, clipX);
      svg.innerHTML =
        (nowX > 0
          ? `<rect x="0" y="0" width="${clamp(nowX, 0, width)}" height="${height}" class="scheduleOverviewPast"/>`
          : '') +
        `<line x1="0" y1="${base}" x2="${width}" y2="${base}" class="scheduleOverviewBase"/>` +
        past +
        `<g class="scheduleOverviewSteps${running ? '' : ' notRunning'}">${fills}${delays}` +
        (wave ? `<path d="${wave}" class="scheduleOverviewWave"/>` : '') +
        '</g>' +
        (nowX >= 0 && nowX <= width
          ? `<line x1="${nowX}" y1="0" x2="${nowX}" y2="${height}" class="scheduleOverviewNow"/>`
          : '');
    }

    /* What really happened, in view: each state from its time to the next one's (or now), as the
       schedule's steps are drawn; states lasting under 3 pixels together are one band between the
       highest and lowest they reach. y, color and clipX as in drawRow. */
    function pastMarkup(past, y, base, color, clipX) {
      const end = Math.min(now, viewStart + span);
      // the first state still lasting at the plot's left edge
      let lo = 0,
        hi = past.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (past[mid].time <= viewStart) lo = mid;
        else hi = mid - 1;
      }
      let fills = '',
        wave = '',
        band = null;
      const endBand = () => {
        if (band && band.b > band.a)
          fills += `<rect x="${band.a}" y="${band.high}" width="${band.b - band.a}" height="${band.low - band.high}" class="scheduleOverviewDense"${band.fill ? ` style="fill:${band.fill}"` : ''}/>`;
        band = null;
      };
      for (let i = lo; i < past.length && past[i].time < end; i++) {
        const begin = Math.max(past[i].time, viewStart),
          stop = Math.min(i + 1 < past.length ? past[i + 1].time : now, end);
        if (!(stop > begin)) continue;
        const a = clipX(X(begin)),
          b = clipX(X(stop)),
          state = past[i].state,
          level = y(state),
          fill = color(state);
        if (b - a < 3) {
          if (!band) band = { a, b, high: base, low: base, fill: null };
          band.b = b;
          band.high = Math.min(band.high, level);
          band.low = Math.max(band.low, level);
          band.fill = band.fill || fill;
          continue;
        }
        endBand();
        if (fill)
          fills += `<rect x="${a}" y="${Math.min(level, base)}" width="${b - a}" height="${Math.abs(base - level)}" style="fill:${fill}"/>`;
        wave += `${wave ? 'L' : 'M'}${a} ${base}V${level}H${b}V${base}`;
      }
      endBand();
      return (
        `<g class="scheduleOverviewSteps">${fills}` +
        (wave ? `<path d="${wave}" class="scheduleOverviewWave"/>` : '') +
        '</g>'
      );
    }

    /* Every size is read before anything is drawn: a size read after a change would make the
       browser lay the page out again, for each row. */
    function draw() {
      const width = plotWidth();
      // nothing to draw while it is not shown (it has no width)
      if (!width) return;
      drawnWidth = width;
      const plots = [...rowsElement.querySelectorAll('.scheduleOverviewPlot')],
        axisHeight = axis.clientHeight,
        plotHeight = plots.length ? plots[0].clientHeight : 0;
      drawAxis(width, axisHeight);
      rows.forEach((row, i) => drawRow(row, plots[i], width, plotHeight));
    }

    rowsElement.addEventListener('click', event => {
      const label = event.target.closest('.scheduleOverviewLabel');
      if (label) options.onRowPress(label.parentElement.dataset.key);
    });

    // dragging the axis stretches it: the time grabbed stays under the pointer
    const pointerX = event => event.clientX - axis.getBoundingClientRect().left;
    axis.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const t = viewStart + (pointerX(event) / plotWidth()) * span;
      if (!(t - viewStart > 1e-6)) return;
      event.preventDefault();
      grabbed = t;
      axis.setPointerCapture(event.pointerId);
      axis.classList.add('stretching');
    });
    axis.addEventListener('pointermove', event => {
      if (grabbed === null) return;
      const x = Math.max(1, pointerX(event));
      span = clamp(
        ((grabbed - viewStart) * plotWidth()) / x,
        options.secondsLimits.min,
        options.secondsLimits.max
      );
      follow();
      draw();
    });
    // let go: the axis catches up with now
    const release = () => {
      if (grabbed === null) return;
      grabbed = null;
      axis.classList.remove('stretching');
      follow();
      draw();
    };
    axis.addEventListener('pointerup', release);
    axis.addEventListener('pointercancel', release);
    axis.addEventListener('dblclick', () => {
      span = options.secondsShown;
      follow();
      draw();
    });
    new ResizeObserver(draw).observe(axis);

    return {
      element,
      show(newRows, time) {
        rows = newRows;
        now = time;
        follow();
        buildRows();
        draw();
      },
      showTime(time) {
        now = time;
        follow();
        draw();
      },
      secondsShown: () => span,
      redraw: draw
    };
  }

  return { create };
})();
