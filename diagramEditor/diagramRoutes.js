/* Where the lines of a diagram run (diagramEditor.js): each line's ends are given to the line router
   (the editor's `router` option), leaving a box the way its port faces, and a junction each its own
   way: right, up, left or down while there are enough, chosen for all its lines together so that they
   have the fewest corners, then are shortest (waysOf). What was worked out last is kept, and used
   again until something in the diagram changes. */
// @ts-check
import { diagramModel } from './diagramModel.js';
/** @import { DiagramArea, DiagramEnd, DiagramLine, DiagramPoint, OpenDiagram } from './diagramModel.js' */
/** @import { DiagramEditorOptions } from './diagramEditor.js' */

const {
  areaAround,
  distance,
  endsAt,
  idAt,
  isFreeEnd,
  isSameEnd,
  isSamePoint,
  nearestPlace,
  pathLength,
  reachInto,
  wayAlong
} = diagramModel;

/** An end as the router takes it: where it is, the way the line leaves it (null: any), and what is
 * there to keep clear of.
 * @typedef {DiagramPoint & { direction: DiagramPoint | null, box: DiagramArea | null }} RouterEnd */
/** The size of a route.
 * @typedef {{ corners: number, length: number }} RouteSize */
/** A line at a junction: the way it leaves when that is settled (`fixed`: a box right there, or a
 * line with corners), else the end it runs to.
 * @typedef {{ fixed: DiagramPoint | null } | { to: RouterEnd }} Leg */
/** @typedef {ReturnType<typeof create>} DiagramRoutes */
/** The ways a line leaves the junctions at its ends.
 * @typedef {{ from?: DiagramPoint | null, to?: DiagramPoint | null }} LineWays */

/* The four ways a line can leave a junction. */
const WAYS = [
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: -1, y: 0 },
  { x: 0, y: 1 }
];
/* What a line costs that leaves a junction the way another does, and for each corner; a length costs
   itself. And how many corners more a route counts that finds no way but through a box. */
const COST_OF_SHARED_WAY = 1e7,
  COST_OF_CORNER = 1000,
  CORNERS_OF_NO_WAY = 10;
/* How many route sizes are kept. */
const MOST_SIZES = 20000;
/* How far a stretch over a port goes each way from it. */
const OVER_PORT = 5;

/** @param {DiagramEditorOptions} options */
function create({ router, gridSpacing }) {
  /** @type {{ signature: string, points: Map<string, DiagramPoint[] | null> } | null} */
  let last = null,
    /** @type {OpenDiagram | null} the diagram being read, its routes worked out */
    beingRead = null;
  /** @type {Map<string, RouteSize>} */
  const sizes = new Map();

  /* A line's end as the router takes it; null when what it is at is not in the diagram. */
  /** @param {OpenDiagram} d @param {DiagramEnd} end @returns {RouterEnd | null} */
  function routerEnd(d, end) {
    const at = d.placeOf(end);
    if (!at) return null;
    const { x, y } = at,
      direction = d.facing(end),
      box = isFreeEnd(end) ? undefined : d.box(end[0]);
    if (!box) return { x, y, direction: null, box: null };
    const area = {
      x1: box.x + box.reach.x1,
      y1: box.y + box.reach.y1,
      x2: box.x + box.reach.x2,
      y2: box.y + box.reach.y2
    };
    // (a port inside it: it ends there, so that a line can leave)
    if (direction && direction.x > 0) area.x2 = Math.min(area.x2, x);
    if (direction && direction.x < 0) area.x1 = Math.max(area.x1, x);
    if (direction && direction.y > 0) area.y2 = Math.min(area.y2, y);
    if (direction && direction.y < 0) area.y1 = Math.max(area.y1, y);
    return { x, y, direction, box: area };
  }

  /* The size of the route from the point `at`, leaving it along `way`, to the end `to`, any stretch
     gone over twice counted twice. Kept by where they are from each other: it is the same anywhere on the
     grid, and a drag asks for the same ones at every step. */
  /** @param {DiagramPoint} at @param {DiagramPoint} way @param {RouterEnd} to @returns {RouteSize} */
  function routeSize(at, way, to) {
    const { direction, box } = to,
      left = Math.floor(to.x / gridSpacing) * gridSpacing,
      top = Math.floor(to.y / gridSpacing) * gridSpacing,
      key = [
        ...[at.x - left, at.y - top, way.x, way.y, to.x - left, to.y - top],
        ...(direction ? [direction.x, direction.y] : ['any']),
        ...(box ? [box.x1 - left, box.y1 - top, box.x2 - left, box.y2 - top] : [])
      ].join();
    let size = sizes.get(key);
    if (!size) {
      const route = router.route({ x: at.x, y: at.y, direction: way, box: null }, to),
        isThrough =
          !!box && route.some((q, k) => reachInto(areaAround([route[k - 1] || q, q]), box) > 0.5);
      size = {
        corners: router.cleanPoints(route).length - 2 + (isThrough ? CORNERS_OF_NO_WAY : 0),
        length: pathLength(route)
      };
      if (sizes.size >= MOST_SIZES) sizes.clear();
      sizes.set(key, size);
    }
    return size;
  }

  /* The size of the best route from the point `at` to `end`, leaving a way not among `taken` while there
     is one. */
  /** @param {OpenDiagram} d @param {DiagramPoint} at @param {DiagramPoint[]} taken
   *  @param {DiagramEnd} end @returns {RouteSize} */
  function bestRouteSize(d, at, taken, end) {
    const to = /** @type {RouterEnd} (one in the diagram) */ (routerEnd(d, end)),
      free = WAYS.filter(way => !taken.some(t => t.x === way.x && t.y === way.y));
    return (free.length ? free : WAYS)
      .map(way => routeSize(at, way, to))
      .reduce((a, b) =>
        b.corners < a.corners || (b.corners === a.corners && b.length < a.length) ? b : a
      );
  }

  /* `line` as a leg of the junction at `at`, which its `side` ends at. */
  /** @param {OpenDiagram} d @param {{ line: DiagramLine, side: 'from' | 'to' }} lineEnd
   *  @param {DiagramPoint} at @returns {Leg} */
  function legOf(d, { line, side }, at) {
    const end = side === 'from' ? line.to : line.from,
      to = routerEnd(d, end);
    if (!to) return { fixed: null };
    if (line.corners) {
      const corners = side === 'from' ? line.corners : line.corners.toReversed();
      return { fixed: wayAlong([at, ...router.throughCorners(at, corners, to)]) };
    }
    if (!isSamePoint(to, at)) return { to };
    // a box right at the junction: the way into it
    const facing = d.facing(end);
    return { fixed: facing && { x: -facing.x, y: -facing.y } };
  }

  /* The ways the legs of the junction at `at` leave it: each a way of its own while there are enough,
     chosen together so that the lines have the fewest corners, then are shortest. Null for a leg
     that sets off no way. */
  /** @param {DiagramPoint} at @param {Leg[]} legs @returns {(DiagramPoint | null)[]} */
  function waysOf(at, legs) {
    const taken = WAYS.map(() => 0);
    for (const leg of legs)
      if ('fixed' in leg && leg.fixed) {
        const { x, y } = leg.fixed;
        taken[WAYS.findIndex(way => way.x === x && way.y === y)]++;
      }
    /** @type {{ i: number, costs: number[] }[]} */
    const free = [];
    legs.forEach((leg, i) => {
      if (!('to' in leg)) return;
      const dx = leg.to.x - at.x,
        dy = leg.to.y - at.y;
      free.push({
        i,
        costs: WAYS.map(way => {
          const { corners, length } = routeSize(at, way, leg.to),
            // alike otherwise, the way it has farther to go
            across = way.x ? Math.abs(dx) < Math.abs(dy) : Math.abs(dy) <= Math.abs(dx);
          return corners * COST_OF_CORNER + length + (across ? 1 : 0);
        })
      });
    });
    // each leg's way tried with every way of the others, giving up on what already costs more (a
    // junction with very many lines: each leg in turn takes its best)
    let least = Infinity;
    /** @type {number[]} */
    let best = [];
    const tryFrom = (
      /** @type {number} */ n,
      /** @type {number[]} */ chosen,
      /** @type {number} */ cost
    ) => {
      if (cost >= least) return;
      if (n === free.length) {
        least = cost;
        best = chosen.slice();
        return;
      }
      const costOf = (/** @type {number} */ k) =>
          free[n].costs[k] + (taken[k] ? COST_OF_SHARED_WAY : 0),
        ways = [0, 1, 2, 3].sort((a, b) => costOf(a) - costOf(b));
      for (const k of free.length > 5 ? ways.slice(0, 1) : ways) {
        const more = costOf(k);
        taken[k]++;
        chosen[n] = k;
        tryFrom(n + 1, chosen, cost + more);
        taken[k]--;
      }
    };
    tryFrom(0, [], 0);
    /** @type {(DiagramPoint | null)[]} */
    const ways = legs.map(leg => ('fixed' in leg ? leg.fixed : null));
    free.forEach(({ i }, n) => {
      ways[i] = WAYS[best[n]];
    });
    return ways;
  }

  /* The ways the lines leave the junctions they meet at, by line id. */
  /** @param {OpenDiagram} d */
  function junctionWays(d) {
    /** @type {Map<string, LineWays>} */
    const given = new Map();
    for (const junction of d.junctions) {
      const lineEnds = d.lineEndsAt(junction.id);
      if (lineEnds.length < 2) continue;
      const ways = waysOf(
        junction,
        lineEnds.map(lineEnd => legOf(d, lineEnd, junction))
      );
      lineEnds.forEach(({ line, side }, i) => {
        given.set(line.id, { ...given.get(line.id), [side]: ways[i] });
      });
    }
    return given;
  }

  /* Every port, junction and free end, with where it is: what lines keep off, each passing its own ends;
     but those of what they may run through. */
  /** @param {OpenDiagram} d */
  const keptOff = d =>
    [...d.boxes, ...d.junctions, ...d.freeEnds()]
      .filter(({ id }) => !d.through.has(id))
      .flatMap(({ id }) => d.endsOf(id).map(end => ({ end, at: d.at(end) })));

  /* What tells two diagrams apart whose lines may run differently. */
  /** @param {OpenDiagram} d */
  function signatureOf(d) {
    const nameOf = (/** @type {DiagramEnd} */ end) =>
      isFreeEnd(end) ? { x: end.x, y: end.y } : end;
    return JSON.stringify([
      d.boxes.map(({ id, x, y, reach, ports }) => [id, x, y, reach, ports]),
      d.junctions,
      d.links().map(({ id, from, to, corners }) => [id, nameOf(from), nameOf(to), corners]),
      [...d.through]
    ]);
  }

  /* The points of every line and contact, by id: null for one whose end is at nothing. They are routed
     together, in the order the lines were drawn, so that each keeps off those before it. */
  /** @param {OpenDiagram} d */
  function pointsOfAll(d) {
    if (last && beingRead === d) return last.points;
    const signature = signatureOf(d);
    if (last?.signature === signature) return last.points;
    const ways = junctionWays(d),
      all = d.links(),
      given = all.flatMap(line => {
        const from = routerEnd(d, line.from),
          to = routerEnd(d, line.to),
          way = ways.get(line.id);
        if (!from || !to) return [];
        return [
          {
            id: line.id,
            from: { ...from, direction: way?.from ?? from.direction },
            to: { ...to, direction: way?.to ?? to.direction },
            corners: line.corners
          }
        ];
      }),
      routed = router.routeLines(
        given,
        keptOff(d).map(({ at }) => at)
      );
    last = { signature, points: new Map(all.map(({ id }) => [id, routed.get(id) ?? null])) };
    return last.points;
  }

  /* Runs `read`, which changes nothing in the diagram, its routes worked out once for it. */
  /** @template T @param {OpenDiagram} d @param {() => T} read @returns {T} */
  function reading(d, read) {
    if (beingRead) return read();
    pointsOfAll(d);
    beingRead = d;
    try {
      return read();
    } finally {
      beingRead = null;
    }
  }

  /* The places where ends lie on each other without being connected, there or elsewhere. */
  /** @param {OpenDiagram} d */
  function placesOfUnconnectedEnds(d) {
    /** @type {Map<string, { end: DiagramEnd, at: DiagramPoint }[]>} */
    const byPlace = new Map();
    for (const each of keptOff(d)) {
      const key = each.at.x + ',' + each.at.y;
      byPlace.set(key, [...(byPlace.get(key) ?? []), each]);
    }
    return [...byPlace.values()].flatMap(([first, ...others]) => {
      if (!others.length) return [];
      const joined = d.endsJoinedTo(first.end);
      return others.every(({ end }) => joined.some(other => isSameEnd(other, end)))
        ? []
        : [first.at];
    });
  }

  /* The stretches of a line that are over a port, a junction or a free end not at its own ends. */
  /** @param {DiagramPoint[]} points @param {DiagramPoint[]} ports @returns {DiagramPoint[][]} */
  function stretchesOverPorts(points, ports) {
    const ends = [points[0], points[points.length - 1]],
      around = areaAround(points),
      towards = (/** @type {DiagramPoint} */ q, /** @type {DiagramPoint} */ to) => {
        const length = distance(q, to),
          part = length ? Math.min(1, OVER_PORT / length) : 0;
        return { x: q.x + (to.x - q.x) * part, y: q.y + (to.y - q.y) * part };
      };
    return ports.flatMap(q => {
      // (most are nowhere near)
      if (reachInto(around, areaAround([q])) < -1) return [];
      if (ends.some(end => isSamePoint(end, q))) return [];
      const i = points.findIndex((p, k) => k > 0 && router.onPath([points[k - 1], p], q));
      return i > 0 ? [[towards(q, points[i - 1]), towards(q, points[i])]] : [];
    });
  }

  return {
    pointsOfAll,
    reading,
    bestRouteSize,
    /** @param {OpenDiagram} d @param {DiagramEnd} end */
    routerEnd,
    /* The points of a line of the diagram. */
    /** @param {OpenDiagram} d @param {DiagramLine} line @returns {DiagramPoint[] | null} */
    pointsOf: (d, line) => pointsOfAll(d).get(line.id) ?? null,
    /* Whether the line through these points runs back over itself anywhere. */
    /** @param {DiagramPoint[]} points */
    runsOverItself: points =>
      router.overlaps(points.slice(1).map((q, i) => [points[i], q])).length > 0,
    /* Every stretch where the diagram looks connected and is not: lines that meet otherwise than crossing,
       each running straight on, a line over a port or an end it does not end at, or ends at one place that
       are not connected. A place that is only a point is a short stretch across it. */
    /** @param {OpenDiagram} d @returns {DiagramPoint[][]} */
    overlaps: d =>
      reading(d, () => {
        const all = [...pointsOfAll(d).values()].filter(points => points !== null),
          ports = keptOff(d).map(({ at }) => at);
        return [
          ...router.overlaps(all),
          ...all.flatMap(points => stretchesOverPorts(points, ports)),
          ...placesOfUnconnectedEnds(d).map(at => [at, at])
        ].map(([p, q]) =>
          isSamePoint(p, q)
            ? [
                { x: p.x - OVER_PORT, y: p.y },
                { x: p.x + OVER_PORT, y: p.y }
              ]
            : [p, q]
        );
      }),
    /* Whether an end is right on a link that does not end there, or on another end. */
    /** @param {OpenDiagram} d @param {DiagramEnd} end */
    isOnSomething: (d, end) =>
      reading(
        d,
        () =>
          d
            .links()
            .some(
              line => !endsAt(line, idAt(end)) && nearestPlace(d.points(line), d.at(end), 0.5)
            ) ||
          [...d.boxes, ...d.junctions, ...d.freeEnds()].some(
            ({ id }) =>
              id !== idAt(end) && d.endsOf(id).some(other => isSamePoint(d.at(other), d.at(end)))
          )
      )
  };
}

export const diagramRoutes = { create };
