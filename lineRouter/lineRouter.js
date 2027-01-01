/* Line router: the one thing a host page uses. The router doesn't draw anything; it only does the
   math: given where lines start and end, it works out the points each runs through, and the page
   draws them however it likes (SVG paths, a canvas, a PDF). lineRouter.create(options) routes
   lines between ports at right angles, with few bends, on a grid: a line runs straight out of each
   end the way that end faces before it turns (straight sideways, along what is at the end, when
   nothing else is clear), never passes over another port (where it would look
   connected) and never runs along another line (where the two would look like one), moving a
   middle stretch aside a grid step at a time until it is clear. Lines routed together each keep
   off the ones before them (the newer line gives way). A line given corners (from a drag) runs
   through them instead. From the points: where lines run on top of each other, and the dots where
   lines leaving one port part. It needs no page (no element, no listener) and keeps nothing
   between calls. Like every module it is a block: it knows nothing of the page and takes
   everything as inputs, with no defaults.

   A point is { x, y }. An end of a line is { x, y, direction, box }: direction the way the line
   leaves it, { x: 1, y: 0 } (right), { x: 0, y: -1 } (up)…, or null to let the router choose; box
   what is at the end, to keep clear of, { x1, y1, x2, y2 }, or null when nothing is.

   options:
     gridSpacing    the grid's spacing: corners are put on grid lines
     straightOut    how far, at least, a line runs straight out of an end before it turns (less
                    between two ends facing each other too close for it: one grid step or more)
     maxShift       how many grid steps a stretch may move aside to get clear, each way
   returns:
     routeLines(lines, ports)  the points of each line, a Map by id: lines in the order they were
                    drawn, each { id, from, to, corners } (from and to its ends; corners a list of
                    points to run through, or null to route it), ports every point to keep off
                    (each line passes its own ends). Called again, it routes again only the lines
                    that changed or had something change in their way; the others keep the very
                    same list of points
     route(from, to)  the plain route between two ends, kept off nothing but what is at them
     routeAround(from, to, { ports, lines })  the route kept off these ports (but its own ends) and
                    these lines (each a list of points)
     throughCorners(from, corners, to)  the points of a line through its corners, the first and
                    last moved so it still leaves and reaches its ends straight
     nextCorner(from, corners, toward)  a line drawn corner by corner from the end `from`, with
                    these corners so far: where its next one goes for a pointer at `toward`,
                    straight across or straight down from the last; the first leaves the end
                    straight, or, for a point behind it, goes sideways clear of its box
     cornersWithTurns(from, corners, to)  the corners of a line drawn that way, with the turns
                    that leave the end `from` straight and reach the end `to` straight (null: it
                    ends at its last corner), going round the box of `to` when it comes from behind
     cleanPoints(points)  the points without repeats or corners on a straight run
     onPath(points, point)  whether the point lies on the line through the points
     overlaps(pointLists)  every place where two of these lines look joined, as [p, q] pairs: they may
                    only cross, each running straight on, so a stretch they share, or a point (p
                    and q the same) where one of them turns; not where one ends
     junctionDots(lines)  where to draw a dot where lines leaving one port part: lines
                    [{ points, fromEnd, toEnd }], fromEnd and toEnd naming the port at each end (as
                    the page likes: 'pump1.out'); a point for each pair of lines sharing a port
   Every option is required: a missing one is an error naming it. It has no stylesheet. */
// @ts-check
/** The options (above).
 * @typedef {object} LineRouterOptions
 * @property {number} gridSpacing
 * @property {number} straightOut
 * @property {number} maxShift */
/** A point.
 * @typedef {{ x: number, y: number }} LineRouterPoint */
/** A box.
 * @typedef {{ x1: number, y1: number, x2: number, y2: number }} LineRouterBox */
/** An end of a line: where it is, the way the line leaves it (null: the router chooses), and the
 * box of what is there (null: nothing).
 * @typedef {{ x: number, y: number, direction: LineRouterPoint | null, box: LineRouterBox | null }} LineRouterEnd */
/** A line to route (routeLines).
 * @typedef {{ id: string, from: LineRouterEnd, to: LineRouterEnd, corners: LineRouterPoint[] | null }} LineRouterLine */
/** A routed line for junctionDots: its points and the ports it joins, named as the page likes.
 * @typedef {{ points: LineRouterPoint[], fromEnd: string, toEnd: string }} LineRouterJoinedLine */
/** A step of a route being looked for (shortestRoute): where it is on the tracks, the way it goes there,
 * what the route costs so far and is to cost at least (`rank`: the lowest goes on first), how far it has run
 * straight, and whether it has turned.
 * @typedef {{ i: number, j: number, w: number, cost: number, rank: number, out: number, turned: boolean,
 *   before: LineRouterStep | null }} LineRouterStep */
/* Steps to go on from, given back the lowest in rank first, of those alike the first added. */
function lowestFirst() {
  /** @type {{ step: LineRouterStep, n: number }[]} a heap: none before those at 2k + 1 and 2k + 2 */
  const heap = [];
  let added = 0;
  const isBefore = (/** @type {number} */ a, /** @type {number} */ b) =>
      heap[a].step.rank < heap[b].step.rank ||
      (heap[a].step.rank === heap[b].step.rank && heap[a].n < heap[b].n),
    swap = (/** @type {number} */ a, /** @type {number} */ b) => {
      [heap[a], heap[b]] = [heap[b], heap[a]];
    };
  return {
    /** @param {LineRouterStep} step */
    add(step) {
      heap.push({ step, n: added++ });
      for (let k = heap.length - 1; k > 0;) {
        const above = (k - 1) >> 1;
        if (!isBefore(k, above)) break;
        swap(k, above);
        k = above;
      }
    },
    /** @returns {LineRouterStep | null} */
    next() {
      if (!heap.length) return null;
      swap(0, heap.length - 1);
      const first = /** @type {{ step: LineRouterStep }} (there is one) */ (heap.pop());
      for (let k = 0; ;) {
        let least = k;
        for (const below of [2 * k + 1, 2 * k + 2])
          if (below < heap.length && isBefore(below, least)) least = below;
        if (least === k) return first.step;
        swap(k, least);
        k = least;
      }
    }
  };
}

/** A stretch across or up and down: where it is (`at`, its y or x), and from where to where along it.
 * @typedef {{ at: number, lo: number, hi: number }} Stretch */

export const lineRouter = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A line router needs ' + name);
    };
    if (!options) needs('options');
    if (!(Number.isFinite(options.gridSpacing) && options.gridSpacing > 0))
      needs('gridSpacing, a number over 0');
    if (!(Number.isFinite(options.straightOut) && options.straightOut >= 0))
      needs('straightOut, a number of 0 or more');
    if (!(Number.isInteger(options.maxShift) && options.maxShift >= 0))
      needs('maxShift, a whole number of 0 or more');
  }

  /* The point of an end, without its direction. */
  const pointOf = (/** @type {LineRouterPoint} */ p) => ({ x: p.x, y: p.y });

  /* Points p without repeats, or corners that lie on a straight run. */
  /** @param {LineRouterPoint[]} p @returns {LineRouterPoint[]} */
  function cleanPoints(p) {
    /** @type {LineRouterPoint[]} */
    const o = [];
    for (const q of p) {
      const l = o.at(-1);
      if (l && Math.abs(l.x - q.x) < 0.5 && Math.abs(l.y - q.y) < 0.5) continue;
      o.push(q);
    }
    for (let i = 1; i < o.length - 1;) {
      const a = o[i - 1],
        b = o[i],
        c = o[i + 1];
      if (
        (Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5) ||
        (Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5)
      )
        o.splice(i, 1);
      else i++;
    }
    return o;
  }

  /* The ends of a line through points p, and where it turns between them, back too: none twice, nor any it
     only runs on past. */
  /** @param {LineRouterPoint[]} p @returns {LineRouterPoint[]} */
  function straightRuns(p) {
    const isSame = (/** @type {LineRouterPoint} */ q, /** @type {LineRouterPoint} */ other) =>
        Math.hypot(q.x - other.x, q.y - other.y) < 0.5,
      /** @type {LineRouterPoint[]} */
      o = [];
    for (const q of p.slice(0, -1)) if (!o.length || !isSame(q, o[o.length - 1])) o.push(q);
    for (const end of p.slice(-1)) {
      while (o.length > 1 && isSame(o[o.length - 1], end)) o.pop();
      o.push(end);
    }
    return o.filter((q, i) => {
      const [a, b] = [o[i - 1], o[i + 1]];
      if (!a || !b) return true;
      const isStraight =
        (Math.abs(a.x - q.x) < 0.5 && Math.abs(q.x - b.x) < 0.5) ||
        (Math.abs(a.y - q.y) < 0.5 && Math.abs(q.y - b.y) < 0.5);
      return !isStraight || (q.x - a.x) * (b.x - q.x) + (q.y - a.y) * (b.y - q.y) < 0;
    });
  }

  /* A box around nothing yet, and `box` grown to hold these points too. */
  /** @returns {LineRouterBox} */
  const noBox = () => ({ x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity });
  /** @param {LineRouterBox} box @param {LineRouterPoint[]} points */
  function growBox(box, points) {
    for (const { x, y } of points) {
      box.x1 = Math.min(box.x1, x);
      box.y1 = Math.min(box.y1, y);
      box.x2 = Math.max(box.x2, x);
      box.y2 = Math.max(box.y2, y);
    }
    return box;
  }
  /** @param {LineRouterPoint[]} a @param {LineRouterPoint[]} b */
  const isSamePath = (a, b) =>
    a.length === b.length && a.every((q, i) => q.x === b[i].x && q.y === b[i].y);

  /* Whether point q lies on the line through pts. */
  /** @param {LineRouterPoint[]} pts @param {LineRouterPoint} q */
  function onPath(pts, q) {
    for (let i = 1; i < pts.length; i++) {
      const u = pts[i - 1],
        v = pts[i];
      if (
        Math.abs((v.x - u.x) * (q.y - u.y) - (v.y - u.y) * (q.x - u.x)) < 0.5 &&
        q.x >= Math.min(u.x, v.x) - 0.5 &&
        q.x <= Math.max(u.x, v.x) + 0.5 &&
        q.y >= Math.min(u.y, v.y) - 0.5 &&
        q.y <= Math.max(u.y, v.y) + 0.5
      )
        return true;
    }
    return false;
  }

  /* The stretch two straight segments share, if they lie on the same track and overlap by more
     than a point; else null. */
  /**
   * @param {LineRouterPoint} p
   * @param {LineRouterPoint} q
   * @param {LineRouterPoint} u
   * @param {LineRouterPoint} v
   * @returns {LineRouterPoint[] | null} */
  function overlapOf(p, q, u, v) {
    if (Math.abs(p.y - q.y) < 0.5 && Math.abs(u.y - v.y) < 0.5 && Math.abs(p.y - u.y) < 0.5) {
      const lo = Math.max(Math.min(p.x, q.x), Math.min(u.x, v.x)),
        hi = Math.min(Math.max(p.x, q.x), Math.max(u.x, v.x));
      return hi - lo > 0.5
        ? [
            { x: lo, y: p.y },
            { x: hi, y: p.y }
          ]
        : null;
    }
    if (Math.abs(p.x - q.x) < 0.5 && Math.abs(u.x - v.x) < 0.5 && Math.abs(p.x - u.x) < 0.5) {
      const lo = Math.max(Math.min(p.y, q.y), Math.min(u.y, v.y)),
        hi = Math.min(Math.max(p.y, q.y), Math.max(u.y, v.y));
      return hi - lo > 0.5
        ? [
            { x: p.x, y: lo },
            { x: p.x, y: hi }
          ]
        : null;
    }
    return null;
  }

  /* Whether a line runs on past the point q, not only ends there. */
  /** @param {LineRouterPoint[]} line @param {LineRouterPoint} q */
  const runsPast = (line, q) =>
    onPath(line, q) && ![line[0], line[line.length - 1]].some(end => onPath([end, end], q));

  /* Where two lines look joined: two lines may only cross, each running straight on, so this is all
     else they share, as [p, q] pairs: a stretch of the same track, or a point (p and q the same) where
     one of them turns. Where one ends is not counted: an end is joined or not, whatever runs there.
     The lines are given by where they turn (straightRuns). */
  /** @param {LineRouterPoint[]} a @param {LineRouterPoint[]} b @returns {LineRouterPoint[][]} */
  function sharedPlaces(a, b) {
    const out = [];
    for (let i = 1; i < a.length; i++)
      for (let j = 1; j < b.length; j++) {
        const s = overlapOf(a[i - 1], a[i], b[j - 1], b[j]);
        if (s) out.push(s);
      }
    for (const [line, other] of [
      [a, b],
      [b, a]
    ])
      for (const corner of line.slice(1, -1))
        if (runsPast(other, corner) && !out.some(s => onPath(s, corner)))
          out.push([corner, corner]);
    return out;
  }

  /* Every place where two of these lines look joined (sharedPlaces). */
  /** @param {LineRouterPoint[][]} all @returns {LineRouterPoint[][]} */
  function overlaps(all) {
    /** @type {LineRouterPoint[][]} */
    const out = [],
      lines = all.map(straightRuns);
    for (let i = 0; i < lines.length; i++)
      for (let j = 0; j < i; j++) out.push(...sharedPlaces(lines[i], lines[j]));
    return out;
  }

  /* The points of a line from A to B through its corners r, the first and last corners moved so
     the line still leaves A and reaches B straight. */
  /** @param {LineRouterPoint} A @param {LineRouterPoint[]} r @param {LineRouterPoint} B */
  function throughCorners(A, r, B) {
    A = pointOf(A);
    B = pointOf(B);
    const m = r.map(pointOf),
      n = m.length;
    if (n === 1) {
      const q = m[0],
        c1 = { x: B.x, y: A.y },
        c2 = { x: A.x, y: B.y };
      m[0] = Math.hypot(q.x - c1.x, q.y - c1.y) <= Math.hypot(q.x - c2.x, q.y - c2.y) ? c1 : c2;
      return [A, m[0], B];
    }
    // Which way the first and last stretches run, read before either end moves (with two
    // corners they are the same stretch).
    const firstFlat = Math.abs(m[0].y - m[1].y) < 0.5,
      lastFlat = Math.abs(m[n - 1].y - m[n - 2].y) < 0.5;
    if (firstFlat) m[0].x = A.x;
    else m[0].y = A.y;
    if (lastFlat) m[n - 1].x = B.x;
    else m[n - 1].y = B.y;
    return [A, ...m, B];
  }

  /* Where to draw the dots where lines branch: at each port with two or more lines, the point
     where each pair of them parts. */
  /** @param {LineRouterJoinedLine[]} lines @returns {LineRouterPoint[]} */
  function junctionDots(lines) {
    /** @type {Map<string, LineRouterPoint[][]>} */
    const pathsAtPort = new Map();
    for (const line of lines) {
      const pts = line.points;
      if (!pts || pts.length < 2) continue;
      for (const reversed of [false, true]) {
        const k = reversed ? line.toEnd : line.fromEnd;
        const paths = pathsAtPort.get(k) || [];
        paths.push(reversed ? pts.slice().reverse() : pts);
        pathsAtPort.set(k, paths);
      }
    }
    /* The point `distance` along the path through `points`. */
    /** @param {LineRouterPoint[]} points @param {number} distance */
    const pointAlong = (points, distance) => {
      let acc = 0;
      for (let i = 1; i < points.length; i++) {
        const L = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
        if (acc + L >= distance) {
          const t = L ? (distance - acc) / L : 0;
          return {
            x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
            y: points[i - 1].y + (points[i].y - points[i - 1].y) * t
          };
        }
        acc += L;
      }
      return /** @type {LineRouterPoint} (a path has points) */ (points.at(-1));
    };
    /** @param {LineRouterPoint[]} P */
    const len = P => {
      let a = 0;
      for (let i = 1; i < P.length; i++) a += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
      return a;
    };
    /** @type {Map<string, LineRouterPoint>} */
    const out = new Map();
    for (const paths of pathsAtPort.values()) {
      if (paths.length < 2) continue;
      for (let x = 0; x < paths.length; x++)
        for (let y = x + 1; y < paths.length; y++) {
          const A = paths[x],
            B = paths[y],
            m = Math.min(len(A), len(B));
          // How far the two lines run together from the port.
          let sharedLength = 0;
          for (let t = 0.5; t <= m; t += 0.5) {
            const p = pointAlong(A, t),
              q = pointAlong(B, t);
            if (Math.hypot(p.x - q.x, p.y - q.y) > 0.3) break;
            sharedLength = t;
          }
          const q = pointAlong(A, sharedLength);
          out.set(Math.round(q.x * 2) + ',' + Math.round(q.y * 2), q);
        }
    }
    return [...out.values()];
  }

  /** @param {LineRouterOptions} options */
  function create(options) {
    checkInputs(options);
    const { gridSpacing, straightOut, maxShift } = options;
    /* The grid line nearest v. */
    const snapToGrid = (/** @type {number} */ v) => Math.round(v / gridSpacing) * gridSpacing;
    /* Coordinate v moved along way d (1, -1, or 0 for not moving) at least straightOut, to a grid
       line: where a line leaving an end at v turns, on the grid even when the end is not. */
    /** @type {(v: number, d: number) => number} */
    const outTo = (v, d) =>
      d > 0
        ? Math.ceil((v + straightOut) / gridSpacing) * gridSpacing
        : d < 0
          ? Math.floor((v - straightOut) / gridSpacing) * gridSpacing
          : v;
    /* The grid line nearest halfway between u and v. */
    const middleOf = (/** @type {number} */ u, /** @type {number} */ v) => snapToGrid((u + v) / 2);

    /* The way from p to q, along one axis: a step. */
    const stepOf = (/** @type {LineRouterPoint} */ p, /** @type {LineRouterPoint} */ q) => ({
      x: Math.sign(q.x - p.x),
      y: Math.sign(q.y - p.y)
    });

    /* Whether a line turns right round on the way, along where it has just been. */
    const doublesBack = (/** @type {LineRouterPoint[]} */ pts) =>
      pts.some((q, i) => {
        if (i < 1 || i > pts.length - 2) return false;
        let k = i + 1;
        while (k < pts.length - 1 && pts[k].x === q.x && pts[k].y === q.y) k++;
        const p = pts[i - 1],
          n = pts[k];
        return (q.x - p.x) * (n.x - q.x) + (q.y - p.y) * (n.y - q.y) < -0.5;
      });

    /* Whether the straight stretch from p to q runs through a box (along its edge does not). */
    /** @param {LineRouterPoint} p @param {LineRouterPoint} q @param {LineRouterBox | null} box */
    const runsThrough = (p, q, box) =>
      !!box &&
      Math.max(p.x, q.x) > box.x1 + 0.5 &&
      Math.min(p.x, q.x) < box.x2 - 0.5 &&
      Math.max(p.y, q.y) > box.y1 + 0.5 &&
      Math.min(p.y, q.y) < box.y2 - 0.5;

    /* The plain route between two ends, kept off nothing but what is at them: the usual shape
       (usualRoute) when it sets off from both ends the way they face (or straight sideways, along
       what is there), never doubles back and runs through neither one's box; else the shortest of the fewest corners that does so. */
    /** @param {LineRouterEnd} from @param {LineRouterEnd} to @returns {LineRouterPoint[]} */
    function plainRoute(from, to) {
      const a = pointOf(from),
        b = pointOf(to),
        usual = usualRoute(a, from.direction, b, to.direction);
      if (Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5) return usual;
      const points = cleanPoints(usual),
        // (sideways only along what is at the end)
        setsOff = (/** @type {LineRouterEnd} */ end, /** @type {LineRouterPoint} */ next) =>
          !end.direction || ahead(end, end.direction, next) > (end.box ? -0.5 : 0.5),
        isClear =
          setsOff(from, usual[1]) &&
          setsOff(to, usual[usual.length - 2]) &&
          !doublesBack(usual) &&
          points.every(
            (q, i) =>
              !i ||
              (!runsThrough(points[i - 1], q, from.box) && !runsThrough(points[i - 1], q, to.box))
          );
      return isClear ? usual : shortestRoute(from, to) || usual;
    }

    /* The shortest route of the fewest corners between two ends, leaving and reaching them the
       way they face, straight out for straightOut when it can, and round what is at them; null
       when there is none (one end is inside what is at the other). Clear of what else is
       `inTheWay`, or with `throughAll`, when there is no such way, through the least of it. With `sideways` it may also leave and reach
       them straight sideways, along what is there, rather than the way they face. */
    /**
     * @param {LineRouterEnd} from
     * @param {LineRouterEnd} to
     * @param {InTheWay} [inTheWay]
     * @param {{ sideways?: boolean, throughAll?: boolean }} [how]
     * @returns {LineRouterPoint[] | null} */
    function shortestRoute(from, to, inTheWay, { sideways = false, throughAll = false } = {}) {
      const ends = [from, to],
        boxes = ends.flatMap(end => end.box ?? []),
        edges = boxes.map(({ x1, y1, x2, y2 }) => ({
          x1: x1 - 1,
          y1: y1 - 1,
          x2: x2 + 1,
          y2: y2 + 1
        }));
      // the tracks it may run along: through the ends, out from them, between, and round the boxes
      const tracks = (/** @type {'x' | 'y'} */ axis) => {
        const values = ends.flatMap(end => [
          end[axis],
          outTo(end[axis], 1),
          outTo(end[axis], -1),
          ...(end.box
            ? [
                Math.floor(end.box[axis === 'x' ? 'x1' : 'y1'] / gridSpacing - 0.5) * gridSpacing,
                Math.ceil(end.box[axis === 'x' ? 'x2' : 'y2'] / gridSpacing + 0.5) * gridSpacing
              ]
            : [])
        ]);
        values.push(middleOf(from[axis], to[axis]));
        // (and beside each of them, to get past what is in the way)
        const all = inTheWay
          ? values.flatMap(v => [v, snapToGrid(v - gridSpacing), snapToGrid(v + gridSpacing)])
          : values;
        return [...new Set(all)].sort((p, q) => p - q);
      };
      const xs = tracks('x'),
        ys = tracks('y'),
        ways = [
          { x: 1, y: 0 },
          { x: 0, y: -1 },
          { x: -1, y: 0 },
          { x: 0, y: 1 }
        ],
        // (the way an end faces, or, `sideways`, any but back into it)
        isWay = (/** @type {LineRouterPoint | null} */ d, /** @type {number} */ w) =>
          !d || ways[w].x * d.x + ways[w].y * d.y > (sideways ? -0.5 : 0.5);
      // what a corner costs against length, and one closer to an end than straightOut or a
      // stretch right along a box
      const cornerCost = 1000,
        shortCost = 100;
      const goalI = xs.indexOf(to.x),
        goalJ = ys.indexOf(to.y);
      // what is in the way of the stretches and the turns looked at, by their places on the tracks and the way
      // gone to them (kept in `inTheWay`: a line looked for again has the same tracks)
      const { stretches, turns } = inTheWay?.known ?? { stretches: new Map(), turns: new Map() },
        keyOf = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ w) =>
          (i * ys.length + j) * 4 + w;
      /* What is in the way of the stretch of the tracks that goes to (i, j) the way w: 0 for nothing, Infinity
         when it cannot be gone along (also one off the tracks). */
      const harmOf = (
        /** @type {number} */ i,
        /** @type {number} */ j,
        /** @type {number} */ w
      ) => {
        const key = keyOf(i, j, w);
        let harm = stretches.get(key);
        if (harm === undefined) {
          const p = { x: xs[i - ways[w].x], y: ys[j - ways[w].y] },
            q = { x: xs[i], y: ys[j] };
          harm =
            [p.x, p.y, q.x, q.y].includes(/** @type {any} */ (undefined)) ||
            boxes.some(box => runsThrough(p, q, box))
              ? Infinity
              : (inTheWay?.ofStretch(p, q) ?? 0);
          stretches.set(key, harm);
        }
        return harm && !throughAll ? Infinity : harm;
      };
      /* What is in the way of turning at (i, j). */
      const turnHarmAt = (/** @type {number} */ i, /** @type {number} */ j) => {
        const key = keyOf(i, j, 0);
        let harm = turns.get(key);
        if (harm === undefined) {
          harm = inTheWay?.ofTurn({ x: xs[i], y: ys[j] }) ?? 0;
          turns.set(key, harm);
        }
        return harm;
      };
      // (an end closed on every side: there is no way, without looking any farther)
      const startI = xs.indexOf(from.x),
        startJ = ys.indexOf(from.y),
        leaves = [0, 1, 2, 3].filter(
          w =>
            isWay(from.direction, w) && harmOf(startI + ways[w].x, startJ + ways[w].y, w) < Infinity
        ),
        leastAtGoal = Math.min(
          ...[0, 1, 2, 3]
            .filter(w => isWay(to.direction && { x: -to.direction.x, y: -to.direction.y }, w))
            .map(w => harmOf(goalI, goalJ, w))
        );
      if (!leaves.length || leastAtGoal === Infinity) return null;
      /* The least it still costs to the goal from a point gone to the way w: the distance, and a corner
         unless the goal is straight ahead, two when it is behind. */
      const costLeft = (/** @type {LineRouterPoint} */ q, /** @type {number} */ w) => {
        const dx = to.x - q.x,
          dy = to.y - q.y,
          ahead = dx * ways[w].x + dy * ways[w].y,
          aside = Math.abs(dx * ways[w].y) + Math.abs(dy * ways[w].x);
        return Math.abs(dx) + Math.abs(dy) + (ahead < 0 ? 2 : aside ? 1 : 0) * cornerCost;
      };
      /* Goes on from step to step until the goal: the cheapest first, or, `isStraightThere`, those that may cost
         least in the end, which is there sooner. None that costs more than `most` is followed. */
      const lookFor = (/** @type {boolean} */ isStraightThere, /** @type {number} */ most) => {
        const open = lowestFirst();
        for (const w of [0, 1, 2, 3].filter(way => isWay(from.direction, way)))
          open.add({
            i: xs.indexOf(from.x),
            j: ys.indexOf(from.y),
            w,
            ...{ cost: 0, rank: 0 },
            out: 0,
            turned: false,
            before: null
          });
        // the steps gone on from, and what the cheapest yet to each costs
        const settled = new Set(),
          /** @type {Map<number, number>} */
          costs = new Map();
        // (the cheapest way to the goal yet)
        let goalCost = most;
        for (let at = open.next(); at; at = open.next()) {
          const key = keyOf(at.i, at.j, at.w);
          if (settled.has(key)) continue;
          settled.add(key);
          if (at.i === goalI && at.j === goalJ) {
            return at;
          }
          const p = { x: xs[at.i], y: ys[at.j] },
            step = at;
          ways.forEach((way, w) => {
            const isTurn = w !== step.w;
            // never back, nor turning where it starts
            if ((w + 2) % 4 === step.w || (isTurn && !step.before)) return;
            const turnHarm = isTurn ? turnHarmAt(step.i, step.j) : 0;
            if (turnHarm && !throughAll) return;
            const i = step.i + way.x,
              j = step.j + way.y;
            if (i < 0 || j < 0 || i >= xs.length || j >= ys.length) return;
            const next = keyOf(i, j, w);
            if (settled.has(next)) return;
            const q = { x: xs[i], y: ys[j] },
              length = Math.abs(q.x - p.x) + Math.abs(q.y - p.y),
              isGoal = i === goalI && j === goalJ;
            if (isGoal && !isWay(to.direction && { x: -to.direction.x, y: -to.direction.y }, w))
              return;
            if (q.x === from.x && q.y === from.y) return;
            const harm = harmOf(i, j, w) + turnHarm;
            if (harm === Infinity) return;
            const isAlongBox =
              !!step.before && !isGoal && edges.some(edge => runsThrough(p, q, edge));
            // (`out`: how far it has run straight, since the start or the last corner)
            const cost =
              step.cost +
              length +
              harm +
              (isTurn ? cornerCost : 0) +
              (isAlongBox ? shortCost : 0) +
              (isTurn && !step.turned && step.out < straightOut ? shortCost : 0) +
              (isGoal && (isTurn ? 0 : step.out) + length < straightOut && step.before
                ? shortCost
                : 0);
            const least = cost + costLeft(q, w) + (isGoal ? 0 : leastAtGoal);
            if (cost >= (costs.get(next) ?? Infinity) || least > goalCost) return;
            if (isGoal) goalCost = cost;
            costs.set(next, cost);
            open.add({
              ...{ i, j, w, cost, rank: isStraightThere ? least : cost },
              out: (isTurn ? 0 : step.out) + length,
              turned: step.turned || isTurn,
              before: step
            });
          });
        }
        return null;
      };
      // (what the best costs, then, of those that cost that, the one the cheapest-first way comes to)
      const best = lookFor(true, Infinity),
        found = best && !throughAll ? lookFor(false, best.cost + 1e-6) : best;
      if (!found) return null;
      /** @type {LineRouterPoint[]} */
      const points = [];
      for (let step = /** @type {LineRouterStep | null} */ (found); step; step = step.before)
        points.unshift({ x: xs[step.i], y: ys[step.j] });
      return cleanPoints(points);
    }

    /* The usual route from a to b (leaving a along da, arriving at b along db, either may be
       null): straight when they line up, else turning at right angles, with a short stretch
       straight out of an end when the line must first leave it before turning. Its corners are on
       the grid, but where they line up with an end that is not. */
    /**
     * @param {LineRouterPoint} a
     * @param {LineRouterPoint | null} da
     * @param {LineRouterPoint} b
     * @param {LineRouterPoint | null} db
     * @returns {LineRouterPoint[]} */
    function usualRoute(a, da, b, db) {
      if (Math.abs(a.x - b.x) < 0.5 || Math.abs(a.y - b.y) < 0.5) return [a, b];
      /** @param {LineRouterPoint} p @param {LineRouterPoint} q */
      const g = (p, q) =>
        Math.abs(q.x - p.x) >= Math.abs(q.y - p.y)
          ? { x: Math.sign(q.x - p.x), y: 0 }
          : { x: 0, y: Math.sign(q.y - p.y) };
      da = da || g(a, b);
      db = db || g(b, a);
      if (da.y !== 0) {
        const tp = (/** @type {LineRouterPoint} */ p) => ({ x: p.y, y: p.x });
        return usualRoute(tp(a), tp(da), tp(b), tp(db)).map(tp);
      }
      if (db.x === 0) {
        const c = { x: b.x, y: a.y };
        if ((c.x - a.x) * da.x > 0 && (b.y - c.y) * db.y < 0) return [a, c, b];
        const a1 = { x: outTo(a.x, da.x), y: a.y },
          b1 = { x: b.x, y: outTo(b.y, db.y) };
        return [a, a1, { x: a1.x, y: b1.y }, b1, b];
      }
      const a1 = { x: outTo(a.x, da.x), y: a.y },
        b1 = { x: outTo(b.x, db.x), y: b.y };
      // Ends facing each other: one step across between them, also when they are too close to run
      // straightOut from both (going out past each other would double the line back on itself).
      const facing = da.x === -db.x,
        closeButClear = (b.x - a.x) * da.x >= 2 * gridSpacing;
      if (facing && (closeButClear || (b1.x - a1.x) * da.x >= 0)) {
        const mx = middleOf(a.x, b.x);
        return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
      }
      if (da.x === db.x) {
        const mx = da.x > 0 ? Math.max(a1.x, b1.x) : Math.min(a1.x, b1.x);
        return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
      }
      const my = middleOf(a.y, b.y);
      return [a, a1, { x: a1.x, y: my }, { x: b1.x, y: my }, b1, b];
    }

    /* The route from `from` to `to` kept off the ports (but its own ends) and off the lines: a
       line may cross a line, but not pass over a port or run along a line. If the plain route
       does, one of its middle stretches is moved sideways a grid step at a time until it is clear.
       A straight or single-bend line has no middle stretch, so it is first given the longer
       shape, which does. When none is clear: the shortest route that is, one leaving or reaching
       its ends sideways last. */
    /**
     * @param {LineRouterEnd} from
     * @param {LineRouterEnd} to
     * @param {{ ports: LineRouterPoint[], lines: LineRouterPoint[][] }} keepOff
     * @returns {LineRouterPoint[]} */
    const routeAround = (from, to, keepOff) => routeAndReach(from, to, keepOff).points;

    /** What is in the way of a stretch across or up and down, and of a turn at a point: 0 for nothing, more the
     * worse it is; and what was found of those looked at while a way is looked for (shortestRoute).
     * @typedef {{ ofStretch: (p: LineRouterPoint, q: LineRouterPoint) => number,
     *   ofTurn: (q: LineRouterPoint) => number,
     *   known: { stretches: Map<number, number>, turns: Map<number, number> } }} InTheWay */
    /* What these ports and lines (straightRuns) are in the way of. `reach` grows by all that is asked about. A
       port is worst, which a line over it may be joined to; then a stretch along a line; then a turn where
       another line is, which it may only cross running straight on. Each is worse than any way round. */
    /** @param {LineRouterPoint[]} ports @param {LineRouterPoint[][]} lines @param {LineRouterBox} reach
     *  @returns {InTheWay} */
    function whatIsInTheWay(ports, lines, reach) {
      const overPort = 1e9,
        alongLine = 1e7,
        turnOnLine = 1e5,
        across = /** @type {Stretch[]} */ ([]),
        down = /** @type {Stretch[]} */ ([]);
      for (const l of lines)
        for (let i = 1; i < l.length; i++) {
          const [u, v] = [l[i - 1], l[i]];
          if (Math.abs(u.y - v.y) < 0.5)
            across.push({ at: u.y, lo: Math.min(u.x, v.x), hi: Math.max(u.x, v.x) });
          if (Math.abs(u.x - v.x) < 0.5)
            down.push({ at: u.x, lo: Math.min(u.y, v.y), hi: Math.max(u.y, v.y) });
        }
      return {
        known: { stretches: new Map(), turns: new Map() },
        ofStretch(p, q) {
          const isAcross = Math.abs(p.y - q.y) < Math.abs(p.x - q.x),
            at = isAcross ? p.y : p.x,
            lo = isAcross ? Math.min(p.x, q.x) : Math.min(p.y, q.y),
            hi = isAcross ? Math.max(p.x, q.x) : Math.max(p.y, q.y);
          let harm = 0;
          growBox(reach, [p, q]);
          for (const port of ports) {
            const along = isAcross ? port.x : port.y,
              off = Math.abs((isAcross ? port.y : port.x) - at);
            if (off < 0.5 && off * (hi - lo) < 0.5 && along >= lo - 0.5 && along <= hi + 0.5)
              harm += overPort;
          }
          for (const stretch of isAcross ? across : down)
            if (
              Math.abs(stretch.at - at) < 0.5 &&
              Math.min(hi, stretch.hi) - Math.max(lo, stretch.lo) > 0.5
            )
              harm += alongLine;
          return harm;
        },
        ofTurn(q) {
          growBox(reach, [q]);
          return lines.some(line => runsPast(line, q)) ? turnOnLine : 0;
        }
      };
    }

    /* That route, and its reach: the box around every way it was tried along. What is in the way
       outside it makes no difference to the route. */
    /**
     * @param {LineRouterEnd} from
     * @param {LineRouterEnd} to
     * @param {{ ports: LineRouterPoint[], lines: LineRouterPoint[][] }} keepOff
     * @returns {{ points: LineRouterPoint[], reach: LineRouterBox }} */
    function routeAndReach(from, to, keepOff) {
      const reach = noBox(),
        points = routeKeptOff(from, to, keepOff, reach);
      return { points, reach };
    }
    /** @param {LineRouterEnd} from @param {LineRouterEnd} to @param {{ ports: LineRouterPoint[], lines: LineRouterPoint[][] }} keepOff @param {LineRouterBox} reach grown by each way tried */
    function routeKeptOff(from, to, keepOff, reach) {
      const a = pointOf(from),
        b = pointOf(to),
        da = from.direction,
        db = to.direction;
      const first = plainRoute(from, to);
      const others = keepOff.ports.filter(
        q => (q.x !== a.x || q.y !== a.y) && (q.x !== b.x || q.y !== b.y)
      );
      const inTheWay = whatIsInTheWay(others, keepOff.lines.map(straightRuns), reach),
        blocked = (/** @type {LineRouterPoint[]} */ pts) =>
          pts.some((q, i) => i > 0 && inTheWay.ofStretch(pts[i - 1], q) > 0) ||
          cleanPoints(pts)
            .slice(1, -1)
            .some(q => inTheWay.ofTurn(q) > 0);
      if (!blocked(first)) return first;
      const isThroughEnd = (/** @type {LineRouterPoint[]} */ pts) =>
        pts.some((q, i) => i && [from, to].some(({ box }) => runsThrough(pts[i - 1], q, box)));
      const shapes = [first];
      // The longer shape: out of each end along its way out, then across between.
      const sa = da || stepOf(a, first[1]),
        sb = db || stepOf(b, first[first.length - 2]);
      const a1 = { x: outTo(a.x, sa.x), y: outTo(a.y, sa.y) },
        b1 = { x: outTo(b.x, sb.x), y: outTo(b.y, sb.y) };
      if (sa.x && sb.x) shapes.push([a, a1, { x: a1.x, y: a.y }, { x: b1.x, y: a.y }, b1, b]);
      else if (sa.y && sb.y) shapes.push([a, a1, { x: a.x, y: a1.y }, { x: a.x, y: b1.y }, b1, b]);
      else if (sa.x) shapes.push([a, a1, { x: a1.x, y: b1.y }, b1, b]);
      else shapes.push([a, a1, { x: b1.x, y: a1.y }, b1, b]);
      for (const pts of shapes) {
        const out = stepOf(pts[0], pts[1]),
          inn = stepOf(pts[pts.length - 1], pts[pts.length - 2]);
        for (let k = 1; k <= maxShift; k++)
          for (const d of [k * gridSpacing, -k * gridSpacing])
            for (let i = 1; i + 2 < pts.length; i++) {
              const across = Math.abs(pts[i].y - pts[i + 1].y) < 0.5;
              // (one of no length is a corner: moving it would slant the stretch beside it)
              if (across && Math.abs(pts[i].x - pts[i + 1].x) < 0.5) continue;
              const t = pts.map((q, j) =>
                j === i || j === i + 1
                  ? across
                    ? { x: q.x, y: q.y + d }
                    : { x: q.x + d, y: q.y }
                  : q
              );
              // Still leaving and entering the ends the same way.
              const o = stepOf(t[0], t[1]),
                n = stepOf(t[t.length - 1], t[t.length - 2]);
              if (o.x !== out.x || o.y !== out.y || n.x !== inn.x || n.y !== inn.y) continue;
              if (!doublesBack(t) && !isThroughEnd(t) && !blocked(t)) return t;
            }
      }
      return (
        shortestRoute(from, to, inTheWay) ||
        shortestRoute(from, to, inTheWay, { sideways: true }) ||
        shortestRoute(from, to, inTheWay, { throughAll: true }) ||
        first
      );
    }

    /* The point straight across or straight down from `last`, toward q, whichever is nearer q. */
    /** @param {LineRouterPoint} last @param {LineRouterPoint} q */
    const squareTo = (last, q) =>
      Math.abs(q.x - last.x) >= Math.abs(q.y - last.y)
        ? { x: q.x, y: last.y }
        : { x: last.x, y: q.y };

    /* The way out of an end facing `direction`: the point one grid step straight out from it. */
    /** @param {LineRouterEnd} end @param {LineRouterPoint} direction the end's */
    const wayOut = (end, direction) => ({
      x: end.x + direction.x * gridSpacing,
      y: end.y + direction.y * gridSpacing
    });

    /* The box to keep clear of at an end: just the end itself when nothing is there. */
    const boxOf = (/** @type {LineRouterEnd} */ { x, y, box }) =>
      box || { x1: x, y1: y, x2: x, y2: y };

    /* How far q is ahead of p along direction d (negative: behind it). */
    /** @param {LineRouterPoint} p @param {LineRouterPoint} d @param {LineRouterPoint} q */
    const ahead = (p, d, q) => (q.x - p.x) * d.x + (q.y - p.y) * d.y;

    /* Whether q is straight out from an end facing d. */
    /** @param {LineRouterPoint} end @param {LineRouterPoint} d @param {LineRouterPoint} q */
    const straightAhead = (end, d, q) =>
      ahead(end, d, q) > 0 && Math.abs((q.x - end.x) * d.y - (q.y - end.y) * d.x) < 0.5;

    /* Coordinate v, moved clear of the band low..high (plus a grid step) when it falls inside it,
       to the side of `middle` that v is on. */
    /** @param {number} v @param {number} low @param {number} high @param {number} middle */
    function clearOf(v, low, high, middle) {
      if (v <= low - gridSpacing || v >= high + gridSpacing) return v;
      return v >= middle
        ? Math.ceil((high + gridSpacing / 2) / gridSpacing) * gridSpacing
        : Math.floor((low - gridSpacing / 2) / gridSpacing) * gridSpacing;
    }

    /** @param {LineRouterEnd} from @param {LineRouterPoint[]} corners @param {LineRouterPoint} toward @returns {LineRouterPoint} */
    function nextCorner(from, corners, toward) {
      const last = corners.at(-1),
        d = from.direction;
      if (last) return squareTo(last, toward);
      if (!d) return squareTo(from, toward);
      const out = wayOut(from, d);
      if (ahead(out, d, toward) >= 0) return squareTo(out, toward);
      const box = boxOf(from);
      return d.x
        ? { x: out.x, y: clearOf(toward.y, box.y1, box.y2, from.y) }
        : { x: clearOf(toward.x, box.x1, box.x2, from.x), y: out.y };
    }

    /** @param {LineRouterEnd} from @param {LineRouterPoint[]} corners @param {LineRouterEnd | null} to @returns {LineRouterPoint[]} */
    function cornersWithTurns(from, corners, to) {
      const turned = corners.map(pointOf);
      if (from.direction && turned.length && !straightAhead(from, from.direction, turned[0]))
        turned.unshift(wayOut(from, from.direction));
      const last = turned.at(-1) || pointOf(from);
      if (to && to.direction && !straightAhead(to, to.direction, last)) {
        const d = to.direction,
          out = wayOut(to, d),
          box = boxOf(to),
          behind = ahead(out, d, last) < 0;
        if (d.x) {
          const y = behind ? clearOf(last.y, box.y1, box.y2, to.y) : last.y;
          turned.push({ x: last.x, y }, { x: out.x, y });
        } else {
          const x = behind ? clearOf(last.x, box.x1, box.x2, to.x) : last.x;
          turned.push({ x, y: last.y }, { x, y: out.y });
        }
        turned.push(out);
      }
      // without repeated points
      return turned.filter((q, i) => {
        const before = i ? turned[i - 1] : from;
        return q.x !== before.x || q.y !== before.y;
      });
    }

    /** A route worked out: what was given of its line (as text), where it runs, its reach (routeAndReach) and
     * what was there in the way then (nearIn).
     * @typedef {{ given: string, points: LineRouterPoint[], reach: LineRouterBox, near: string }} KnownRoute */
    /* The routes last used of each line, by its id, the newest first: a page trying things out goes back
       and forth between the same few. */
    let known = /** @type {Map<string, KnownRoute[]>} */ (new Map());
    const mostKnown = 8;

    /* The ports and the stretches of lines in a route's reach, as text: nothing else makes a difference
       to it. */
    /** @param {LineRouterBox} reach @param {LineRouterPoint[]} ports @param {LineRouterPoint[][]} lines */
    function nearIn(reach, ports, lines) {
      let near = '';
      for (const { x, y } of ports)
        if (x >= reach.x1 - 1 && x <= reach.x2 + 1 && y >= reach.y1 - 1 && y <= reach.y2 + 1)
          near += x + ',' + y + ' ';
      for (const points of lines)
        for (let i = 1; i < points.length; i++) {
          const [u, v] = [points[i - 1], points[i]];
          if (
            Math.min(u.x, v.x) <= reach.x2 + 1 &&
            Math.max(u.x, v.x) >= reach.x1 - 1 &&
            Math.min(u.y, v.y) <= reach.y2 + 1 &&
            Math.max(u.y, v.y) >= reach.y1 - 1
          )
            near += u.x + ',' + u.y + '-' + v.x + ',' + v.y + ' ';
        }
      return near;
    }

    /* Routes the lines, each kept off the ports and the lines before it. A route known with the same in
       its reach is used again. */
    /** @param {LineRouterLine[]} lines @param {LineRouterPoint[]} ports */
    function routeLines(lines, ports) {
      /** @type {typeof known} */
      const nowKnown = new Map(),
        /** @type {LineRouterPoint[][]} */
        before = [];
      for (const { id, from, to, corners } of lines) {
        const given = JSON.stringify([from, to, corners]),
          routes = known.get(id) ?? [];
        let route = routes.find(
          each => each.given === given && each.near === nearIn(each.reach, ports, before)
        );
        if (!route) {
          const { points: through, reach } =
            corners && corners.length
              ? // (its own corners: nothing makes a difference to it)
                { points: throughCorners(from, corners, to), reach: noBox() }
              : routeAndReach(from, to, { ports, lines: before });
          // (each of its stretches whole, none of no length: one is taken hold of to drag it)
          const points = straightRuns(through);
          // (the same way as it ran before: the same list)
          const same = routes.find(each => isSamePath(each.points, points));
          route = {
            ...{ given, reach, points: same?.points ?? points },
            near: nearIn(reach, ports, before)
          };
        }
        nowKnown.set(id, [route, ...routes.filter(each => each !== route)].slice(0, mostKnown));
        before.push(route.points);
      }
      known = nowKnown;
      return new Map(lines.map(({ id }, i) => [id, before[i]]));
    }

    return {
      routeLines,
      /** @param {LineRouterEnd} from @param {LineRouterEnd} to */
      route: plainRoute,
      routeAround,
      throughCorners,
      nextCorner,
      cornersWithTurns,
      cleanPoints,
      onPath,
      overlaps,
      junctionDots
    };
  }

  return { create };
})();
