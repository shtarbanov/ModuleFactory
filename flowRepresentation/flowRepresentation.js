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
                 stalls  where the fluid presses with nowhere to go, each { x, y, dx, dy,
                         pressureLevel, suction }: a point and the direction (dx, dy, of length 1)
                         toward the dead end
     clear()     takes the flow away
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
    'shakeSpeed'
  ];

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

    function draw(lines, stalls, seconds) {
      let markup = '';
      for (const line of lines) markup += lineBalls(line, seconds);
      // all together, each pressing toward its dead end and back
      const shake = balls.shakeDistance * Math.sin(seconds * balls.shakeSpeed);
      for (const stall of stalls)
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

    return { draw, clear };
  }

  return { create };
})();
