/* Flow representation: the one thing a host page uses. flowRepresentation.create(options) shows a
   fluid's flow in a drawing, one frame at a time: draw(lines, stalls, seconds) draws the flow at
   that time, clear() takes it away. It knows nothing of where the flow comes from: the page says
   where fluid runs, how much and under what pressure, and calls draw for each frame. It has three
   looks, chosen with look (and setLook):
     spheres        spheres run along each line, faster where more flows and bigger where the
                    pressure is higher; where the flow has nowhere to go they stay and shake,
                    pressing toward the dead end
     coloredLines   each line is colored by its pressure, from pale to deep, with arrows inside it
                    (standing out from it) pointing the way the fluid runs; where it has nowhere
                    to go the line is dashed, with no arrows, and a bar marks the dead end.
                    Nothing moves, so a still picture shows it all
     movingDashes   dashes slide along each line the way the fluid runs, faster where more flows,
                    in the spheres' colors, fully solid, wider under pressure as the spheres
                    grow; where it has nowhere to go they shake toward its dead end as the
                    spheres do, and a bar marks the dead end. Each frame only moves the dashes
   On the suction side every look has its own color. Like every module it is a block: it knows
   nothing of the page and takes everything as inputs, with no defaults.

   options:
     overLayer   the SVG group the spheres are drawn in, over the drawing (its content is replaced
                 at each frame)
     underLayer  the SVG group the colored lines and the moving dashes are drawn in: over the
                 drawing's lines but under its symbols, so their outlines stay on top; may be
                 overLayer
     look        how the flow is shown first: 'spheres', 'coloredLines' or 'movingDashes'
     spheres     the spheres' look:
                   spacing         distance between spheres along a line
                   radius          a sphere's radius at the normal pressure (pressure level 1)
                   growthPerLevel  how much bigger a sphere is for each pressure level above 1, as a
                                   share of its radius (0.4: 40% bigger at level 2)
                   largest         the most a sphere grows, as a multiple of its radius
                   speed           distance a sphere runs in a second at a flow of 1
                   slowest         the slowest a sphere runs, as a multiple of speed
                   fastest         the fastest a sphere runs, as a multiple of speed
                   shakeDistance   how far a sphere with nowhere to go moves each way
                   shakeSpeed      how fast it shakes (radians a second)
                   firstDistance   how far from a dead end its nearest sphere sits
                   opacity         how solid a sphere and its ring are, from 0 (unseen) to 1
                                   (solid): below 1 the line under it shows through
     coloredLines   the colored lines' look:
                   width           the colored lines' width
                   palest          how much of the color a line at the normal pressure (level 1)
                                   has, the rest the background (0.35: 35%)
                   deepestLevel    the pressure level colored fully, and every level above it
                   arrowSpacing    distance between arrows along a line (each arrow, a
                                   triangle, fits inside the line: as wide as it, a little longer)
                   dash            the length of the dashes of a line with nowhere to go
                   deadEndSize     the length of the bar across a dead end (also for the moving
                                   dashes)
     movingDashes   the moving dashes' look (in the spheres' colors, fully solid; growing with
                 pressure and shaking as the spheres do, by spheres.growthPerLevel, largest,
                 shakeDistance and shakeSpeed):
                   width           the dashes' width at the normal pressure (pressure level 1)
                   dash            a dash's length
                   gap             the length of the gap between two dashes
                   speed           distance a dash runs in a second at a flow of 1
                   slowest         the slowest a dash runs, as a multiple of speed
                   fastest         the fastest a dash runs, as a multiple of speed
     colors      pressure (pushed along), suction (drawn along), background (the color under the
                 flow: the spheres' ring and the pale end of the colored lines); any CSS colors
     ringWidth   the width of the ring round each sphere, in the background color, setting it apart
                 from the lines; a CSS length ('0' for none)
   returns:
     draw(lines, stalls, seconds)  draws the flow at this time (seconds since the flow started; a
                 piece of line drawn the last time too runs on from where it was, so its flow
                 can change from one draw to the next without its spheres or dashes jumping):
                 lines   pieces of line the fluid runs along, each { start, end, len, startOffset,
                         flow, pressureLevel, suction }: start and end points { x, y }, len the
                         piece's length, startOffset how far along its whole path the piece
                         starts (so the spheres run on unbroken from one piece to the next), flow
                         how much runs (1 for one source), pressureLevel 1 or more, suction true
                         on the suction side
                 stalls  lines where the fluid presses with nowhere to go, each { points,
                         pressureLevel, suction, atStart, noEnd, closed }: points the line's
                         corners { x, y }, its dead end the last one, or the first when atStart;
                         noEnd true for a line with none; closed true where the dead end is
                         closed (a closed port, a full actuator), marked with a bar in the
                         colored lines and moving dashes, false where something else stops the
                         fluid (a pump that cannot push). Spheres are laid back from each dead end,
                         evenly spaced over every stalled line together, through corners and
                         junctions, each pressing toward its own dead end (worked out once for
                         each stalls list)
     clear()     takes the flow away
     setLook(look)  shows the flow with this look from the next draw: 'spheres', 'coloredLines'
                 or 'movingDashes'
     look()      the look it shows
     stallSpherePlaces(stalls)  where the spheres sit on these stalled lines, before shaking, each
                 { x, y, dx, dy, pressureLevel, suction }: (dx, dy) the direction, of length 1,
                 toward its dead end
   Every input is required: a missing one is an error naming it.
   Its stylesheet is flowRepresentation/flowRepresentation.css. */
// @ts-check
/** The options (above).
 * @typedef {object} FlowRepresentationOptions
 * @property {SVGGElement} overLayer
 * @property {SVGGElement} underLayer
 * @property {FlowRepresentationLook} look
 * @property {{ spacing: number, radius: number, growthPerLevel: number, largest: number, speed: number, slowest: number, fastest: number, shakeDistance: number, shakeSpeed: number, firstDistance: number, opacity: number }} spheres
 * @property {{ width: number, palest: number, deepestLevel: number, arrowSpacing: number, dash: number, deadEndSize: number }} coloredLines
 * @property {{ width: number, dash: number, gap: number, speed: number, slowest: number, fastest: number }} movingDashes
 * @property {{ pressure: string, suction: string, background: string }} colors
 * @property {string} ringWidth */
/** How the flow is shown (above).
 * @typedef {'spheres' | 'coloredLines' | 'movingDashes'} FlowRepresentationLook */
/** A point in the drawing.
 * @typedef {{ x: number, y: number }} FlowRepresentationPoint */
/** A piece of line the fluid runs along (draw's lines, above).
 * @typedef {object} FlowRepresentationLine
 * @property {FlowRepresentationPoint} start
 * @property {FlowRepresentationPoint} end
 * @property {number} len
 * @property {number} startOffset
 * @property {number} flow
 * @property {number} pressureLevel
 * @property {boolean} suction */
/** A line where the fluid presses with nowhere to go (draw's stalls, above).
 * @typedef {object} FlowRepresentationStall
 * @property {FlowRepresentationPoint[]} points
 * @property {number} pressureLevel
 * @property {boolean} suction
 * @property {boolean} atStart
 * @property {boolean} noEnd
 * @property {boolean} closed */
/** Where a sphere sits on stalled lines, before shaking, and toward its dead end (dx, dy).
 * @typedef {{ x: number, y: number, dx: number, dy: number, pressureLevel: number, suction: boolean }} FlowRepresentationStallSphere */
/** A piece of the stalled lines, cut at every corner (layStallSpheres).
 * @typedef {{ fromPoint: FlowRepresentationPoint, toPoint: FlowRepresentationPoint, fromKey: string, toKey: string, pressureLevel: number, suction: boolean, done: boolean }} FlowRepresentationPiece */
export const flowRepresentation = (() => {
  /** @type {FlowRepresentationLook[]} */
  const LOOKS = ['spheres', 'coloredLines', 'movingDashes'];
  const MOVING_DASH_SETTINGS = ['width', 'dash', 'gap', 'speed', 'slowest', 'fastest'];
  const COLORED_LINE_SETTINGS = [
    'width',
    'palest',
    'deepestLevel',
    'arrowSpacing',
    'dash',
    'deadEndSize'
  ];
  const SPHERE_SETTINGS = [
    'spacing',
    'radius',
    'growthPerLevel',
    'largest',
    'speed',
    'slowest',
    'fastest',
    'shakeDistance',
    'shakeSpeed',
    'firstDistance',
    'opacity'
  ];

  /* Where the shaking spheres sit on lines under pressure with no flow, worked out for all of them
     together, so they are evenly spaced however those lines were split up: from each dead end the
     spheres are laid back along the lines every `spacing` (the first `firstDistance` from the dead
     end), on through corners and junctions, each line only once. Each sphere shakes along its line
     toward the dead end it was laid from: { x, y, dx, dy, pressureLevel, suction }. */
  /** @param {FlowRepresentationStall[]} stalled @param {number} spacing @param {number} firstDistance */
  function layStallSpheres(stalled, spacing, firstDistance) {
    const key = (/** @type {FlowRepresentationPoint} */ q) => q.x.toFixed(1) + ',' + q.y.toFixed(1),
      cornersByKey = /** @type {Map<string, FlowRepresentationPoint>} */ (new Map());
    for (const p of stalled) for (const q of p.points) cornersByKey.set(key(q), q);
    // The lines cut into pieces at every corner of any of them, each once:
    // { fromPoint, toPoint, fromKey, toKey (the points' keys), pressureLevel,
    // suction, done (spheres laid) }.
    const pieces = /** @type {Map<string, FlowRepresentationPiece>} */ (new Map()),
      piecesAt = /** @type {Map<string, FlowRepresentationPiece[]>} */ (new Map()); // point key -> pieces touching it
    for (const p of stalled)
      for (let i = 1; i < p.points.length; i++) {
        const a = p.points[i - 1],
          b = p.points[i],
          dx = b.x - a.x,
          dy = b.y - a.y,
          L2 = dx * dx + dy * dy;
        if (L2 < 1e-4) continue;
        const cuts = [0, 1];
        for (const v of cornersByKey.values()) {
          const t = ((v.x - a.x) * dx + (v.y - a.y) * dy) / L2;
          if (
            t > 1e-6 &&
            t < 1 - 1e-6 &&
            Math.abs((v.x - a.x) * dy - (v.y - a.y) * dx) < 0.05 * Math.sqrt(L2)
          )
            cuts.push(t);
        }
        cuts.sort((x, y) => x - y);
        for (let j = 1; j < cuts.length; j++) {
          if (cuts[j] - cuts[j - 1] < 1e-6) continue;
          const fromPoint = { x: a.x + dx * cuts[j - 1], y: a.y + dy * cuts[j - 1] },
            toPoint = { x: a.x + dx * cuts[j], y: a.y + dy * cuts[j] },
            fromKey = key(fromPoint),
            toKey = key(toPoint),
            pieceKey = fromKey < toKey ? fromKey + '|' + toKey : toKey + '|' + fromKey;
          let piece = pieces.get(pieceKey);
          if (!piece) {
            piece = {
              fromPoint,
              toPoint,
              fromKey,
              toKey,
              pressureLevel: p.pressureLevel || 1,
              suction: !!p.suction,
              done: false
            };
            pieces.set(pieceKey, piece);
            for (const pointKey of [fromKey, toKey]) {
              if (!piecesAt.has(pointKey)) piecesAt.set(pointKey, []);
              /** @type {FlowRepresentationPiece[]} (set just above) */ (
                piecesAt.get(pointKey)
              ).push(piece);
            }
          }
          piece.pressureLevel = Math.max(piece.pressureLevel, p.pressureLevel || 1);
          piece.suction = piece.suction && !!p.suction; // red wins where red and blue meet
        }
      }
    // Dead ends to lay spheres back from; then any loose end left over.
    const starts = /** @type {string[]} */ ([]);
    for (const p of stalled)
      if (!p.noEnd && p.points.length > 1)
        starts.push(key(p.atStart ? p.points[0] : p.points[p.points.length - 1]));
    const spheres = /** @type {FlowRepresentationStallSphere[]} */ ([]),
      near = (/** @type {FlowRepresentationPoint} */ q) =>
        spheres.some(b => Math.hypot(b.x - q.x, b.y - q.y) < spacing * 0.55),
      junctions = /** @type {[string, number][]} */ ([]); // [point key, distance to the next sphere] where a walk stopped
    // Walks from point key startKey over pieces not yet laid, stopping at junctions (a
    // splitter), so each branch's spheres press toward that branch's own dead end.
    const walk = (/** @type {string} */ startKey, /** @type {number} */ startDistance) => {
      const stack = /** @type {[string, number][]} */ ([[startKey, startDistance]]);
      while (stack.length) {
        const [pointKey, nextDistance] = /** @type {[string, number]} (not empty) */ (stack.pop());
        for (const piece of piecesAt.get(pointKey) || []) {
          if (piece.done) continue;
          piece.done = true;
          const [a, b, farKey] =
              /** @type {[FlowRepresentationPoint, FlowRepresentationPoint, string]} */ (
                piece.fromKey === pointKey
                  ? [piece.fromPoint, piece.toPoint, piece.toKey]
                  : [piece.toPoint, piece.fromPoint, piece.fromKey]
              ),
            L = Math.hypot(b.x - a.x, b.y - a.y),
            ux = (b.x - a.x) / L,
            uy = (b.y - a.y) / L;
          let d = nextDistance;
          for (; d < L - 1e-6; d += spacing) {
            const q = { x: a.x + ux * d, y: a.y + uy * d };
            if (!near(q))
              spheres.push({
                ...q,
                dx: -ux,
                dy: -uy,
                pressureLevel: piece.pressureLevel,
                suction: piece.suction
              });
          }
          if ((piecesAt.get(farKey) || []).length > 2) junctions.push([farKey, d - L]);
          else stack.push([farKey, d - L]);
        }
      }
    };
    for (const deadEnd of starts) walk(deadEnd, firstDistance);
    // Then the lines between junctions and the pump, from the junctions back.
    // the next junction (there is one while junctions has length)
    const nextJunction = () => /** @type {[string, number]} */ (junctions.shift());
    while (junctions.length) walk(...nextJunction());
    // Lines left with no dead end: from their loose ends.
    for (const [pointKey, touching] of piecesAt)
      if (touching.length === 1) {
        walk(pointKey, firstDistance);
        while (junctions.length) walk(...nextJunction());
      }
    return spheres;
  }

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A flow representation needs ' + name);
    };
    for (const key of ['overLayer', 'underLayer'])
      if (!(options[key] instanceof SVGGElement)) needs(key + ', an SVG group');
    if (!LOOKS.includes(options.look)) needs('look, one of ' + LOOKS.join(', '));
    for (const key of SPHERE_SETTINGS)
      if (!(options.spheres && Number.isFinite(options.spheres[key]) && options.spheres[key] >= 0))
        needs('spheres.' + key + ', a number');
    if (!(options.spheres.opacity <= 1)) needs('spheres.opacity, from 0 to 1');
    for (const key of COLORED_LINE_SETTINGS)
      if (!(
        options.coloredLines &&
        Number.isFinite(options.coloredLines[key]) &&
        options.coloredLines[key] >= 0
      ))
        needs('coloredLines.' + key + ', a number');
    for (const key of MOVING_DASH_SETTINGS)
      if (!(
        options.movingDashes &&
        Number.isFinite(options.movingDashes[key]) &&
        options.movingDashes[key] >= 0
      ))
        needs('movingDashes.' + key + ', a number');
    for (const key of ['pressure', 'suction', 'background'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (typeof options.ringWidth !== 'string') needs('ringWidth, a CSS length');
  }

  /** @param {FlowRepresentationOptions} options */
  function create(options) {
    checkInputs(options);
    const { overLayer, underLayer, spheres, coloredLines, movingDashes } = options;
    // an arrow's half width (the line's) and its length
    const arrowHalfWidth = coloredLines.width / 2,
      arrowLength = coloredLines.width * 1.3;
    let look = options.look;
    for (const layer of [overLayer, underLayer]) layer.classList.add('flowRepresentation');
    for (const [name, value] of Object.entries({
      pressure: options.colors.pressure,
      suction: options.colors.suction,
      background: options.colors.background,
      ringWidth: options.ringWidth,
      sphereOpacity: String(spheres.opacity),
      lineWidth: coloredLines.width + 'px',
      dash: coloredLines.dash + 'px',
      dashWidth: movingDashes.width + 'px',
      movingDash: movingDashes.dash + 'px',
      movingGap: movingDashes.gap + 'px'
    }))
      for (const layer of [overLayer, underLayer])
        layer.style.setProperty('--flowRepresentation-' + name, value);

    /* How far the flow has run along a piece of line by this time, at this speed: on from where
       it was at the last draw, so a piece whose flow changes speeds up or slows down without a
       jump; a piece not drawn before (or after time went back) as if it had always run at this
       speed. Kept for the pieces drawn at the last draw, by where they are. */
    /** @typedef {Map<string, { distance: number, seconds: number }>} DistancesRun */
    let runFrom = /** @type {DistancesRun} */ (new Map()),
      runTo = /** @type {DistancesRun} */ (new Map());
    /** @param {FlowRepresentationLine} line @param {number} seconds @param {number} speed */
    function distanceRun(line, seconds, speed) {
      const key = [line.start.x, line.start.y, line.end.x, line.end.y, line.suction].join(),
        last = runFrom.get(key),
        distance =
          last && seconds >= last.seconds
            ? last.distance + (seconds - last.seconds) * speed
            : seconds * speed;
      runTo.set(key, { distance, seconds });
      return distance;
    }
    // after a draw: what it ran to is where the next draw runs on from
    function keepDistancesRun() {
      runFrom = runTo;
      runTo = new Map();
    }

    // how much a sphere (or a moving dash's width) grows at this pressure level
    const growth = (/** @type {number} */ pressureLevel) =>
      Math.min(spheres.largest, 1 + spheres.growthPerLevel * ((pressureLevel || 1) - 1));
    // a sphere's radius at this pressure level
    const sphereRadius = (/** @type {number} */ pressureLevel) =>
      (spheres.radius * growth(pressureLevel)).toFixed(2);
    const sphere = (
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ pressureLevel,
      /** @type {boolean} */ suction
    ) =>
      '<circle' +
      (suction ? ' class="suction"' : '') +
      ' cx="' +
      x.toFixed(1) +
      '" cy="' +
      y.toFixed(1) +
      '" r="' +
      sphereRadius(pressureLevel) +
      '"/>';

    /* The spheres along one piece of line: evenly spaced, run on by how much flows. */
    /** @param {FlowRepresentationLine} line @param {number} seconds */
    function lineSpheres(line, seconds) {
      const speed = spheres.speed * Math.min(spheres.fastest, Math.max(spheres.slowest, line.flow)),
        spacing = spheres.spacing,
        phase = distanceRun(line, seconds, speed) % spacing;
      let markup = '';
      for (
        let d = (((phase - line.startOffset) % spacing) + spacing) % spacing;
        d < line.len;
        d += spacing
      ) {
        const f = d / line.len;
        markup += sphere(
          line.start.x + (line.end.x - line.start.x) * f,
          line.start.y + (line.end.y - line.start.y) * f,
          line.pressureLevel,
          line.suction
        );
      }
      return markup;
    }

    // the spheres laid on each stalls list, kept while the list is drawn again
    const laidStalls =
      /** @type {WeakMap<FlowRepresentationStall[], FlowRepresentationStallSphere[]>} */ (
        new WeakMap()
      );
    /** @param {FlowRepresentationStall[]} stalls */
    function stallSpherePlaces(stalls) {
      if (!laidStalls.has(stalls))
        laidStalls.set(stalls, layStallSpheres(stalls, spheres.spacing, spheres.firstDistance));
      return /** @type {FlowRepresentationStallSphere[]} (set just above) */ (
        laidStalls.get(stalls)
      );
    }

    /** @param {FlowRepresentationLine[]} lines @param {FlowRepresentationStall[]} stalls @param {number} seconds */
    function drawSpheres(lines, stalls, seconds) {
      let markup = '';
      for (const line of lines) markup += lineSpheres(line, seconds);
      // all together, each pressing toward its dead end and back
      const shake = spheres.shakeDistance * Math.sin(seconds * spheres.shakeSpeed);
      for (const stall of stallSpherePlaces(stalls))
        markup += sphere(
          stall.x + stall.dx * shake,
          stall.y + stall.dy * shake,
          stall.pressureLevel,
          stall.suction
        );
      return markup;
    }

    /* Colored lines: a line's color by its pressure, from palest at level 1 to full at
       deepestLevel (in steps of 5%, so few colors are made), mixed with the background. */
    const point = (/** @type {FlowRepresentationPoint} */ q) =>
      q.x.toFixed(1) + ' ' + q.y.toFixed(1);
    const colorName = (/** @type {boolean} */ suction) =>
      'var(--flowRepresentation-' + (suction ? 'suction' : 'pressure') + ')';
    /** @param {number} pressureLevel */
    function lineShare(pressureLevel) {
      const deepness = Math.min(
          1,
          Math.max(0, ((pressureLevel || 1) - 1) / Math.max(1e-9, coloredLines.deepestLevel - 1))
        ),
        share = coloredLines.palest + (1 - coloredLines.palest) * deepness;
      return Math.round(share * 20) * 5;
    }
    /** @param {number} pressureLevel @param {boolean} suction */
    function lineColor(pressureLevel, suction) {
      const percent = lineShare(pressureLevel);
      return (
        'color-mix(in srgb, ' +
        colorName(suction) +
        ' ' +
        percent +
        '%, var(--flowRepresentation-background))'
      );
    }
    const strokeStyle = (/** @type {string} */ color) => ' style="stroke:' + color + '"';
    /* An arrow's color, standing out on its line: the full color on a pale line, the background
       on a deep one. */
    const arrowColor = (/** @type {number} */ pressureLevel, /** @type {boolean} */ suction) =>
      lineShare(pressureLevel) < 65 ? colorName(suction) : 'var(--flowRepresentation-background)';
    /* An arrow (a filled triangle) at q pointing along (ux, uy), centered on q, inside the line:
       as wide as the line and a little longer. */
    /** @param {FlowRepresentationPoint} q @param {number} ux @param {number} uy @param {string} color */
    function arrow(q, ux, uy, color) {
      const half = arrowHalfWidth,
        tip = { x: q.x + (ux * arrowLength) / 2, y: q.y + (uy * arrowLength) / 2 },
        back = { x: q.x - (ux * arrowLength) / 2, y: q.y - (uy * arrowLength) / 2 };
      return (
        '<path class="flowArrow" d="M' +
        point({ x: back.x - uy * half, y: back.y + ux * half }) +
        'L' +
        point(tip) +
        'L' +
        point({ x: back.x + uy * half, y: back.y - ux * half }) +
        'Z" style="fill:' +
        color +
        '"/>'
      );
    }
    /* The arrows along one piece of line: every arrowSpacing along its whole path (startOffset),
       so they keep their spacing from piece to piece; one that would stick out past the piece's
       end (at a corner or junction) is moved in to fit, and a piece too short for any gets one in
       its middle if it has room. */
    /** @param {FlowRepresentationLine} line */
    function lineArrows(line) {
      const spacing = coloredLines.arrowSpacing,
        half = arrowLength / 2,
        ux = (line.end.x - line.start.x) / line.len,
        uy = (line.end.y - line.start.y) / line.len,
        at = (/** @type {number} */ d) => ({ x: line.start.x + ux * d, y: line.start.y + uy * d }),
        places = /** @type {number[]} */ ([]);
      for (
        let d = (((spacing / 2 - line.startOffset) % spacing) + spacing) % spacing;
        d < line.len;
        d += spacing
      )
        if (line.len >= arrowLength) places.push(Math.min(Math.max(d, half), line.len - half));
      if (!places.length && line.len >= 4 * half) places.push(line.len / 2);
      const color = arrowColor(line.pressureLevel, line.suction);
      return places.map(d => arrow(at(d), ux, uy, color)).join('');
    }
    /* A bar across a stalled line's dead end. */
    /** @param {FlowRepresentationStall} stall */
    function deadEnd(stall) {
      const points = stall.atStart ? [...stall.points].reverse() : stall.points,
        end = points[points.length - 1],
        before = points[points.length - 2],
        length = Math.hypot(end.x - before.x, end.y - before.y);
      if (length < 1e-6) return '';
      const half = coloredLines.deadEndSize / 2,
        nx = -(end.y - before.y) / length,
        ny = (end.x - before.x) / length;
      return (
        '<path class="flowDeadEnd" d="M' +
        point({ x: end.x + nx * half, y: end.y + ny * half }) +
        'L' +
        point({ x: end.x - nx * half, y: end.y - ny * half }) +
        '"' +
        strokeStyle(colorName(stall.suction)) +
        '/>'
      );
    }
    /** @param {FlowRepresentationLine[]} lines @param {FlowRepresentationStall[]} stalls */
    function drawColoredLines(lines, stalls) {
      // the stalled lines under the moving ones, the higher pressure over the lower
      const byLevel = [...stalls].sort((a, b) => a.pressureLevel - b.pressureLevel);
      let markup = '';
      for (const stall of byLevel)
        if (stall.points.length > 1)
          markup +=
            '<path class="flowLine stalled" d="M' +
            stall.points.map(point).join('L') +
            '"' +
            strokeStyle(lineColor(stall.pressureLevel, stall.suction)) +
            '/>';
      for (const line of lines)
        markup +=
          '<path class="flowLine" d="M' +
          point(line.start) +
          'L' +
          point(line.end) +
          '"' +
          strokeStyle(lineColor(line.pressureLevel, line.suction)) +
          '/>';
      for (const line of lines) if (line.len > 0) markup += lineArrows(line);
      for (const stall of byLevel)
        if (stall.closed && !stall.noEnd && stall.points.length > 1) markup += deadEnd(stall);
      return markup;
    }

    /* Moving dashes: each line once, wider under pressure as the spheres grow; on a line with
       nowhere to go they shake toward its dead end as the spheres do. The moving ones (the lines'
       paths, in order) and the shaking ones are only slid along at each frame. */
    const dashStyle = (/** @type {number} */ pressureLevel, /** @type {boolean} */ suction) =>
      ' style="stroke:' +
      colorName(suction) +
      ';stroke-width:' +
      (movingDashes.width * growth(pressureLevel)).toFixed(2) +
      'px"';
    /** @param {FlowRepresentationLine[]} lines @param {FlowRepresentationStall[]} stalls */
    function drawMovingDashes(lines, stalls) {
      const byLevel = [...stalls].sort((a, b) => a.pressureLevel - b.pressureLevel);
      let markup = '';
      for (const stall of byLevel)
        if (stall.points.length > 1)
          markup +=
            '<path class="flowDashes stalled' +
            (stall.atStart ? ' atStart' : '') +
            '" d="M' +
            stall.points.map(point).join('L') +
            '"' +
            dashStyle(stall.pressureLevel, stall.suction) +
            '/>';
      for (const line of lines)
        markup +=
          '<path class="flowDashes moving" d="M' +
          point(line.start) +
          'L' +
          point(line.end) +
          '"' +
          dashStyle(line.pressureLevel, line.suction) +
          '/>';
      for (const stall of byLevel)
        if (stall.closed && !stall.noEnd && stall.points.length > 1) markup += deadEnd(stall);
      return markup;
    }
    /* Where a line's dashes are at this time: the pattern runs on along the whole path (from
       startOffset), forward by how much flows. */
    const dashPeriod = movingDashes.dash + movingDashes.gap;
    /** @param {FlowRepresentationLine} line @param {number} seconds */
    function dashOffset(line, seconds) {
      const speed =
          movingDashes.speed *
          Math.min(movingDashes.fastest, Math.max(movingDashes.slowest, line.flow)),
        offset = (line.startOffset - distanceRun(line, seconds, speed)) % dashPeriod;
      return (offset + dashPeriod) % dashPeriod;
    }

    // what was drawn last: colored lines do not move, so they are drawn again only when it
    // changes, and moving dashes are only slid along (movingPaths, one for each line)
    /** @type {{ look: FlowRepresentationLook, lines: FlowRepresentationLine[], stalls: FlowRepresentationStall[] } | null} */
    let drawn = null,
      movingPaths = /** @type {SVGPathElement[]} */ ([]),
      stalledPaths = /** @type {SVGPathElement[]} */ ([]);
    const sameAsDrawn = (
      /** @type {FlowRepresentationLine[]} */ lines,
      /** @type {FlowRepresentationStall[]} */ stalls
    ) => drawn && drawn.look === look && drawn.lines === lines && drawn.stalls === stalls;
    /** @param {FlowRepresentationLine[]} lines @param {FlowRepresentationStall[]} stalls @param {number} seconds */
    function draw(lines, stalls, seconds) {
      if (look === 'coloredLines') {
        if (sameAsDrawn(lines, stalls)) return;
        if (underLayer !== overLayer) overLayer.innerHTML = '';
        underLayer.innerHTML = drawColoredLines(lines, stalls);
      } else if (look === 'movingDashes') {
        if (!sameAsDrawn(lines, stalls)) {
          if (underLayer !== overLayer) overLayer.innerHTML = '';
          underLayer.innerHTML = drawMovingDashes(lines, stalls);
          // the paths just drawn
          const paths = (/** @type {string} */ selector) => [
            .../** @type {NodeListOf<SVGPathElement>} */ (underLayer.querySelectorAll(selector))
          ];
          movingPaths = paths('.flowDashes.moving');
          stalledPaths = paths('.flowDashes.stalled');
        }
        lines.forEach((line, i) =>
          movingPaths[i].style.setProperty(
            'stroke-dashoffset',
            dashOffset(line, seconds).toFixed(1)
          )
        );
        // pressing toward the dead end (forward, or back for one at the start) and back
        const shake = spheres.shakeDistance * Math.sin(seconds * spheres.shakeSpeed);
        for (const path of stalledPaths)
          path.style.setProperty(
            'stroke-dashoffset',
            (path.classList.contains('atStart') ? shake : -shake).toFixed(2)
          );
      } else {
        if (underLayer !== overLayer) underLayer.innerHTML = '';
        overLayer.innerHTML = drawSpheres(lines, stalls, seconds);
      }
      drawn = { look, lines, stalls };
      keepDistancesRun();
    }
    function clear() {
      overLayer.innerHTML = underLayer.innerHTML = '';
      drawn = null;
      runFrom = new Map();
    }
    /** @param {FlowRepresentationLook} newLook */
    function setLook(newLook) {
      if (!LOOKS.includes(newLook))
        throw new Error('A flow representation looks like one of ' + LOOKS.join(', '));
      look = newLook;
    }

    return { draw, clear, setLook, look: () => look, stallSpherePlaces };
  }

  return { create };
})();
