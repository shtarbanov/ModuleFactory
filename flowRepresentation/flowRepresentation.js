/* Flow representation: the one thing a host page uses. flowRepresentation.create(options) shows a
   fluid's flow in an SVG group, one frame at a time: draw(lines, stalls, seconds) draws the flow at
   that time, clear() takes it away. It knows nothing of where the flow comes from: the page says
   where fluid runs, how much and under what pressure, and calls draw for each frame. Its one look
   so far is balls: balls run along each line, faster where more flows and bigger where the
   pressure is higher, and where the flow has nowhere to go they stay and shake, pressing toward
   the dead end; on the suction side they have their own color. Like every module it is a block: it
   knows nothing of the page and takes everything as inputs, with no defaults.

   options:
     layer       the SVG group it draws in (its content is replaced at each frame)
     look        how the flow is shown: 'balls'
     balls       the balls' look:
                   spacing         distance between balls along a line
                   radius          a ball's radius at the normal pressure (pressure level 1)
                   growthPerLevel  how much bigger a ball is for each pressure level above 1, as a
                                   share of its radius (0.4: 40% bigger at level 2)
                   largest         the most a ball grows, as a multiple of its radius
                   speed           distance a ball runs in a second at a flow of 1
                   slowest         the slowest a ball runs, as a multiple of speed
                   fastest         the fastest a ball runs, as a multiple of speed
                   shakeDistance   how far a ball with nowhere to go moves each way
                   shakeSpeed      how fast it shakes (radians a second)
                   firstDistance   how far from a dead end its nearest ball sits
     colors      pressure (balls pushed along), suction (balls drawn along), ring (round each
                 ball, setting it apart from the lines); any CSS colors
     ringWidth   the ring's width, a CSS length ('0' for none)
   returns:
     draw(lines, stalls, seconds)  draws the flow at this time (seconds since the flow started):
                 lines   pieces of line the fluid runs along, each { start, end, len, startOffset,
                         flow, pressureLevel, suction }: start and end points { x, y }, len the
                         piece's length, startOffset how far along its whole path the piece
                         starts (so the balls run on unbroken from one piece to the next), flow
                         how much runs (1 for one source), pressureLevel 1 or more, suction true
                         on the suction side
                 stalls  lines where the fluid presses with nowhere to go, each { points,
                         pressureLevel, suction, atStart, noEnd }: points the line's corners
                         { x, y }, its dead end the last one, or the first when atStart; noEnd
                         true for a line with none. Balls are laid back from each dead end,
                         evenly spaced over every stalled line together, through corners and
                         junctions, each pressing toward its own dead end (worked out once for
                         each stalls list)
     clear()     takes the flow away
     stallBallPlaces(stalls)  where the balls sit on these stalled lines, before shaking, each
                 { x, y, dx, dy, pressureLevel, suction }: (dx, dy) the direction, of length 1,
                 toward its dead end
   Every input is required: a missing one is an error naming it.
   Its stylesheet is flowRepresentation/flowRepresentation.css. */
const flowRepresentation = (() => {
  const LOOKS = ['balls'];
  const BALL_SETTINGS = [
    'spacing',
    'radius',
    'growthPerLevel',
    'largest',
    'speed',
    'slowest',
    'fastest',
    'shakeDistance',
    'shakeSpeed',
    'firstDistance'
  ];

  /* Where the shaking balls sit on lines under pressure with no flow, worked out for all of them
     together, so they are evenly spaced however those lines were split up: from each dead end the
     balls are laid back along the lines every `spacing` (the first `firstDistance` from the dead
     end), on through corners and junctions, each line only once. Each ball shakes along its line
     toward the dead end it was laid from: { x, y, dx, dy, pressureLevel, suction }. */
  function layStallBalls(stalled, spacing, firstDistance) {
    const key = q => q.x.toFixed(1) + ',' + q.y.toFixed(1),
      cornersByKey = new Map();
    for (const p of stalled) for (const q of p.points) cornersByKey.set(key(q), q);
    // The lines cut into pieces at every corner of any of them, each once:
    // { fromPoint, toPoint, fromKey, toKey (the points' keys), pressureLevel,
    // suction, done (balls laid) }.
    const pieces = new Map(),
      piecesAt = new Map(); // point key -> pieces touching it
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
              piecesAt.get(pointKey).push(piece);
            }
          }
          piece.pressureLevel = Math.max(piece.pressureLevel, p.pressureLevel || 1);
          piece.suction = piece.suction && !!p.suction; // red wins where red and blue meet
        }
      }
    // Dead ends to lay balls back from; then any loose end left over.
    const starts = [];
    for (const p of stalled)
      if (!p.noEnd && p.points.length > 1)
        starts.push(key(p.atStart ? p.points[0] : p.points.at(-1)));
    const balls = [],
      near = q => balls.some(b => Math.hypot(b.x - q.x, b.y - q.y) < spacing * 0.55),
      junctions = []; // [point key, distance to the next ball] where a walk stopped
    // Walks from point key startKey over pieces not yet laid, stopping at junctions (a
    // splitter), so each branch's balls press toward that branch's own dead end.
    const walk = (startKey, startDistance) => {
      const stack = [[startKey, startDistance]];
      while (stack.length) {
        const [pointKey, nextDistance] = stack.pop();
        for (const piece of piecesAt.get(pointKey) || []) {
          if (piece.done) continue;
          piece.done = true;
          const [a, b, farKey] =
              piece.fromKey === pointKey
                ? [piece.fromPoint, piece.toPoint, piece.toKey]
                : [piece.toPoint, piece.fromPoint, piece.fromKey],
            L = Math.hypot(b.x - a.x, b.y - a.y),
            ux = (b.x - a.x) / L,
            uy = (b.y - a.y) / L;
          let d = nextDistance;
          for (; d < L - 1e-6; d += spacing) {
            const q = { x: a.x + ux * d, y: a.y + uy * d };
            if (!near(q))
              balls.push({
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
    while (junctions.length) walk(...junctions.shift());
    // Lines left with no dead end: from their loose ends.
    for (const [pointKey, touching] of piecesAt)
      if (touching.length === 1) {
        walk(pointKey, firstDistance);
        while (junctions.length) walk(...junctions.shift());
      }
    return balls;
  }

  function checkInputs(options) {
    const needs = name => {
      throw new Error('A flow representation needs ' + name);
    };
    if (!(options.layer instanceof SVGGElement)) needs('layer, an SVG group');
    if (!LOOKS.includes(options.look)) needs('look, one of ' + LOOKS.join(', '));
    for (const key of BALL_SETTINGS)
      if (!(options.balls && Number.isFinite(options.balls[key]) && options.balls[key] >= 0))
        needs('balls.' + key + ', a number');
    for (const key of ['pressure', 'suction', 'ring'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (typeof options.ringWidth !== 'string') needs('ringWidth, a CSS length');
  }

  function create(options) {
    checkInputs(options);
    const { layer, balls } = options;
    layer.classList.add('flowRepresentation');
    for (const [name, value] of Object.entries({
      pressure: options.colors.pressure,
      suction: options.colors.suction,
      ring: options.colors.ring,
      ringWidth: options.ringWidth
    }))
      layer.style.setProperty('--flowRepresentation-' + name, value);

    // a ball's radius at this pressure level
    const ballRadius = pressureLevel =>
      (
        balls.radius *
        Math.min(balls.largest, 1 + balls.growthPerLevel * ((pressureLevel || 1) - 1))
      ).toFixed(2);
    const ball = (x, y, pressureLevel, suction) =>
      '<circle' +
      (suction ? ' class="suction"' : '') +
      ' cx="' +
      x.toFixed(1) +
      '" cy="' +
      y.toFixed(1) +
      '" r="' +
      ballRadius(pressureLevel) +
      '"/>';

    /* The balls along one piece of line: evenly spaced, run on by how much flows. */
    function lineBalls(line, seconds) {
      const speed = balls.speed * Math.min(balls.fastest, Math.max(balls.slowest, line.flow)),
        spacing = balls.spacing,
        phase = (seconds * speed) % spacing;
      let markup = '';
      for (
        let d = (((phase - line.startOffset) % spacing) + spacing) % spacing;
        d < line.len;
        d += spacing
      ) {
        const f = d / line.len;
        markup += ball(
          line.start.x + (line.end.x - line.start.x) * f,
          line.start.y + (line.end.y - line.start.y) * f,
          line.pressureLevel,
          line.suction
        );
      }
      return markup;
    }

    // the balls laid on each stalls list, kept while the list is drawn again
    const laidStalls = new WeakMap();
    function stallBallPlaces(stalls) {
      if (!laidStalls.has(stalls))
        laidStalls.set(stalls, layStallBalls(stalls, balls.spacing, balls.firstDistance));
      return laidStalls.get(stalls);
    }

    function draw(lines, stalls, seconds) {
      let markup = '';
      for (const line of lines) markup += lineBalls(line, seconds);
      // all together, each pressing toward its dead end and back
      const shake = balls.shakeDistance * Math.sin(seconds * balls.shakeSpeed);
      for (const stall of stallBallPlaces(stalls))
        markup += ball(
          stall.x + stall.dx * shake,
          stall.y + stall.dy * shake,
          stall.pressureLevel,
          stall.suction
        );
      layer.innerHTML = markup;
    }
    function clear() {
      layer.innerHTML = '';
    }

    return { draw, clear, stallBallPlaces };
  }

  return { create };
})();
