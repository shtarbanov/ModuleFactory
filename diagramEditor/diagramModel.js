/* The diagram the diagram editor (diagramEditor.js) works on: a copy of the one it was given
   (diagramModel.open), what finds things in it (its links, its ends, where they are), and the
   geometry the other scripts share. The types of all of it are here. */
// @ts-check
/** A point.
 * @typedef {{ x: number, y: number }} DiagramPoint */
/** A rectangle.
 * @typedef {{ x1: number, y1: number, x2: number, y2: number }} DiagramArea */
/** A port of a box: where it is from the box's place, and the way it faces (null: no way).
 * @typedef {DiagramPoint & { direction: DiagramPoint | null }} DiagramPort */
/** A box: its place, and, all from there, its ports, its outline as it is, and its reach (the area
 * lines keep clear of), and its shape, the areas others are pushed by.
 * @typedef {{ id: string, x: number, y: number, outline: DiagramArea, reach: DiagramArea,
 *   shape: DiagramArea[],
 *   ports: Record<string, DiagramPort> }} DiagramBox */
/** A point where lines meet.
 * @typedef {{ id: string, x: number, y: number }} DiagramJunction */
/** An end of a line in the open: a place of its own, with an id.
 * @typedef {{ id: string, x: number, y: number }} DiagramFreeEnd */
/** An end of a line: at a box's port, [box id, port name]; at a junction, [junction id]; or free.
 * @typedef {[string, string]} DiagramPortEnd */
/** @typedef {[string, string] | [string]} DiagramFixedEnd */
/** @typedef {DiagramFixedEnd | DiagramFreeEnd} DiagramEnd */
/** A line: its ends, the corners it runs through (null: the router finds its way), and its looks,
 * which are the host's own.
 * @typedef {{ id: string, from: DiagramEnd, to: DiagramEnd, corners: DiagramPoint[] | null,
 *   looks: any }} DiagramLine */
/** A diagram: its boxes, its junctions, its lines in the order they were drawn, and its contacts,
 * which join ends right at each other (lines of no length, never drawn). Lines may run over the
 * ports of what is in `through` (ids: what is being moved), and nothing joins what is in `apart`
 * by itself (ids: what is held over the diagram).
 * @typedef {{ boxes: DiagramBox[], junctions: DiagramJunction[], lines: DiagramLine[],
 *   contacts: DiagramLine[], through: string[], apart: string[] }} Diagram */
/** A diagram after an action, and the places where the action joined something.
 * @typedef {Diagram & { joined: DiagramPoint[] }} EditedDiagram */
/** What an action does to the lines: whether a line that changes is routed anew (else it keeps the
 * path it had), and what becomes of the lines of a box removed.
 * @typedef {{ reroute: boolean, onRemove: 'join' | 'delete' | 'keep' }} DiagramBehavior */
/** A place along a line: the point, the points of the line, and the one after it among them.
 * @typedef {{ at: DiagramPoint, points: DiagramPoint[], segment: number }} PlaceOnLine */
/** What works out where the lines of an open diagram run (diagramRoutes.js); `any` is an OpenDiagram, whose
 * type comes from open(), which takes this.
 * @typedef {object} RoutesOfOpen
 * @property {(d: any, line: DiagramLine) => DiagramPoint[] | null} pointsOf
 * @property {<T>(d: any, read: () => T) => T} reading */
/** @typedef {import('./diagramEditor.js').DiagramEditorOptions} DiagramEditorOptions */
/** The diagram being worked on.
 * @typedef {ReturnType<typeof open>} OpenDiagram */

const SIDES = /** @type {const} */ (['from', 'to']);

/* ---- geometry ---- */

/* Whether two points are one. */
/** @type {(a: DiagramPoint | null | undefined, b: DiagramPoint | null | undefined) => boolean} */
const isSamePoint = (a, b) => !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) < 0.5;
/** @type {(a: DiagramPoint, b: DiagramPoint) => number} */
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** @param {DiagramPoint[]} points */
const pathLength = points =>
  points.reduce((length, q, i) => (i ? length + distance(q, points[i - 1]) : 0), 0);
/* The area round these points. */
/** @param {DiagramPoint[]} points @returns {DiagramArea} */
const areaAround = points => ({
  x1: Math.min(...points.map(q => q.x)),
  y1: Math.min(...points.map(q => q.y)),
  x2: Math.max(...points.map(q => q.x)),
  y2: Math.max(...points.map(q => q.y))
});
/* How far two areas reach into each other: below 0, how far apart they are. */
/** @type {(a: DiagramArea, b: DiagramArea) => number} */
const reachInto = (a, b) => Math.min(a.x2 - b.x1, b.x2 - a.x1, a.y2 - b.y1, b.y2 - a.y1);
/* The way, of the four, that leads most from the first of these points to the next; null when they
   are all at one place. */
/** @param {DiagramPoint[]} points @returns {DiagramPoint | null} */
function wayAlong(points) {
  const next = points.find(q => !isSamePoint(q, points[0]));
  if (!next) return null;
  const dx = next.x - points[0].x,
    dy = next.y - points[0].y;
  return Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
}
/* Whether every stretch through these points runs across or up and down. */
/** @param {DiagramPoint[]} points */
const isSquare = points =>
  points.every(
    (q, i) => !i || Math.abs(q.x - points[i - 1].x) < 0.5 || Math.abs(q.y - points[i - 1].y) < 0.5
  );
/* The place on the stretch from u to v nearest to q: the `point`, its `share` of the stretch (0 to 1),
   how far `away` from q it is, and the stretch's `length`. */
/** @param {DiagramPoint} u @param {DiagramPoint} v @param {DiagramPoint} q */
function nearestOnSegment(u, v, q) {
  const length = distance(u, v),
    share = length
      ? Math.max(
          0,
          Math.min(1, ((q.x - u.x) * (v.x - u.x) + (q.y - u.y) * (v.y - u.y)) / (length * length))
        )
      : 0,
    point = { x: u.x + (v.x - u.x) * share, y: u.y + (v.y - u.y) * share };
  return { point, share, length, away: distance(point, q) };
}

/* The place on the line through these points nearest to q, no farther than `most` from it: the
   point `at`, the `segment` it is on (to points[segment]), how far `along` the line it is and how
   far `away` from q; null when there is none. */
/** @param {DiagramPoint[] | null} points @param {DiagramPoint} q @param {number} most */
function nearestPlace(points, q, most) {
  /** @type {(PlaceOnLine & { along: number, away: number }) | null} */
  let best = null,
    along = 0;
  if (!points) return null;
  for (let segment = 1; segment < points.length; segment++) {
    const { point, share, length, away } = nearestOnSegment(
      points[segment - 1],
      points[segment],
      q
    );
    if (length && away <= most && (!best || away < best.away))
      best = { at: point, segment, points, away, along: along + share * length };
    along += length;
  }
  return best;
}
/* What is left of the way through these points past this distance along it. */
/** @param {DiagramPoint[]} points @param {number} length @returns {DiagramPoint[]} */
function pathFrom(points, length) {
  let left = length;
  for (let i = 1; i < points.length; i++) {
    const [u, v] = [points[i - 1], points[i]],
      size = distance(u, v);
    if (size > left) {
      const part = left / size;
      return [{ x: u.x + (v.x - u.x) * part, y: u.y + (v.y - u.y) * part }, ...points.slice(i)];
    }
    left -= size;
  }
  return [];
}

/* ---- ends ---- */

/** @param {DiagramEnd} end @returns {end is DiagramFreeEnd} */
const isFreeEnd = end => !Array.isArray(end);
/* The id of what an end is at: a box, a junction, or the free end itself. */
/** @param {DiagramEnd} end */
const idAt = end => (isFreeEnd(end) ? end.id : end[0]);
/** @type {(a: DiagramEnd, b: DiagramEnd) => boolean} */
const isSameEnd = (a, b) =>
  idAt(a) === idAt(b) && (isFreeEnd(a) ? undefined : a[1]) === (isFreeEnd(b) ? undefined : b[1]);
/** @type {(end: DiagramEnd) => DiagramEnd} */
const copyOfEnd = end =>
  isFreeEnd(end) ? { id: end.id, x: end.x, y: end.y } : /** @type {DiagramFixedEnd} */ ([...end]);
/* Whether a line ends at what has this id. */
/** @type {(line: DiagramLine, id: string) => boolean} */
const endsAt = (line, id) => idAt(line.from) === id || idAt(line.to) === id;
/* The end of a line that is not there. */
/** @type {(line: DiagramLine, id: string) => DiagramEnd} */
const farEnd = (line, id) => (idAt(line.from) === id ? line.to : line.from);
/* Whether a line goes from a place round to it again. */
/** @param {DiagramLine} line */
const goesRound = ({ from, to }) => !isFreeEnd(from) && isSameEnd(from, to);
/* Gives a line these corners, or, with none, leaves it to the router; one that goes round keeps those
   it has (without them it would be nothing). */
/** @param {DiagramLine} line @param {DiagramPoint[] | null} corners */
function putCorners(line, corners) {
  if (corners && corners.length) line.corners = corners.map(({ x, y }) => ({ x, y }));
  else if (!goesRound(line)) line.corners = null;
}

/* ---- the diagram ---- */

/* A copy of a diagram to work on, with what finds things in it. `routes` works out where its lines
   run (diagramRoutes.js). */
/** @param {Diagram} diagram @param {DiagramEditorOptions} options @param {RoutesOfOpen} routes
 *  @param {DiagramBehavior} [behavior] */
function open(diagram, options, routes, behavior = { reroute: true, onRemove: 'join' }) {
  const copyOf = (/** @type {DiagramLine} */ line) => ({
    ...line,
    from: copyOfEnd(line.from),
    to: copyOfEnd(line.to)
  });
  const content = {
    options,
    behavior,
    boxes: diagram.boxes.map(box => ({ ...box })),
    junctions: diagram.junctions.map(junction => ({ ...junction })),
    lines: diagram.lines.map(copyOf),
    contacts: diagram.contacts.map(copyOf),
    through: new Set(diagram.through),
    apart: new Set(diagram.apart),
    /** @type {Map<string, DiagramPoint>} where things were joined */
    joined: new Map()
  };

  /** @param {string} id */
  const box = id => content.boxes.find(each => each.id === id);
  /** @param {string} id */
  const junction = id => content.junctions.find(each => each.id === id);
  /* The lines and the contacts. */
  const links = () => [...content.lines, ...content.contacts];
  /** @param {(link: DiagramLine) => boolean} keep */
  function keepLinks(keep) {
    content.lines = content.lines.filter(keep);
    content.contacts = content.contacts.filter(keep);
  }
  /** @param {string} id */
  const linksAt = id => links().filter(link => endsAt(link, id));
  /** @param {DiagramEnd} end */
  const linksAtEnd = end =>
    links().filter(({ from, to }) => isSameEnd(from, end) || isSameEnd(to, end));
  /* The links at a junction or box, one that goes round to it once for each of its ends. */
  /** @param {string} id */
  const lineEndsAt = id =>
    linksAt(id).flatMap(line =>
      SIDES.filter(side => idAt(line[side]) === id).map(side => ({ line, side }))
    );
  /* The free ends of these lines (all the diagram's when none are given). */
  const freeEnds = (lines = content.lines) =>
    lines.flatMap(({ from, to }) => [from, to].filter(isFreeEnd));
  /* The ends joined to `end` by these links, one after another, itself included. */
  /** @param {DiagramEnd} end */
  function endsJoinedTo(end, among = links()) {
    const joined = [end];
    for (const at of joined)
      for (const { from, to } of among)
        if (isSameEnd(from, at) || isSameEnd(to, at))
          for (const other of [from, to])
            if (!joined.some(known => isSameEnd(known, other))) joined.push(other);
    return joined;
  }
  /* Where an end is; null when what it is at is not in the diagram. */
  /** @param {DiagramEnd} end @returns {DiagramPoint | null} */
  function placeOf(end) {
    if (isFreeEnd(end)) return end;
    const there = box(end[0]);
    if (!there) return junction(end[0]) ?? null;
    const port = there.ports[/** @type {string} (a box's end names its port) */ (end[1])];
    return { x: there.x + port.x, y: there.y + port.y };
  }
  /* The same, of an end known to be in the diagram. */
  /** @param {DiagramEnd} end */
  const at = end => /** @type {DiagramPoint} (it is there) */ (placeOf(end));
  /* The way a port faces; null for no way, and for a junction or a free end. */
  /** @param {DiagramEnd} end */
  const facing = end =>
    isFreeEnd(end) ? null : (box(end[0])?.ports[end[1] ?? '']?.direction ?? null);
  /* Whether an end is at a box's port, or at a junction. */
  /** @param {DiagramEnd} end @returns {end is DiagramPortEnd} */
  const isAtPort = end => !isFreeEnd(end) && !!box(end[0]);
  /** @param {DiagramEnd} end */
  const isAtJunction = end => !isFreeEnd(end) && !!junction(end[0]);
  /* Whether what has this id is a junction lines meet at: the ends of two or more. */
  /** @param {string} id */
  const isMeeting = id => !!junction(id) && lineEndsAt(id).length >= 2;
  /* Whether what an end is at is still in the diagram. */
  /** @param {DiagramEnd} end */
  const isThere = end => (isFreeEnd(end) ? linksAt(end.id).length > 0 : !!placeOf(end));
  /* The end or ends of what has this id: a box's ports, a junction, a free end. */
  /** @param {string} id @returns {DiagramEnd[]} */
  function endsOf(id) {
    const there = box(id);
    if (there) return Object.keys(there.ports).map(port => [id, port]);
    if (junction(id)) return [[id]];
    return freeEnds(links()).filter(end => end.id === id);
  }
  /* Whether a link joins two things right at each other: it has no corners to go round by, or only such
     as lead out and straight back. */
  /** @param {DiagramLine} line */
  function hasNoLength({ from, to, corners }) {
    const [start, end] = [placeOf(from), placeOf(to)];
    if (!isSamePoint(start, end)) return false;
    return (
      !corners ||
      !start ||
      !end ||
      options.router.cleanPoints([start, ...corners, end]).every(q => isSamePoint(q, start))
    );
  }
  /* The points a line runs through, and the same from its end at what has this id. */
  /** @param {DiagramLine} line */
  const points = line => routes.pointsOf(d, line);
  /** @param {DiagramLine} line @param {string} id */
  function pointsFrom(line, id) {
    const all = points(line);
    return all && (idAt(line.from) === id ? all.slice() : all.toReversed());
  }
  /* Runs `read`, which changes nothing: where the lines run is worked out once for it. */
  /** @template T @param {() => T} read @returns {T} */
  const reading = read => routes.reading(d, read);
  /* Adds a junction at a place. Returns its end. */
  /** @param {DiagramPoint} place @returns {[string]} */
  function addJunction({ x, y }) {
    const id = options.newId('junction');
    content.junctions.push({ id, x, y });
    return [id];
  }
  /** @param {DiagramPoint} place @returns {DiagramFreeEnd} */
  const newFreeEnd = ({ x, y }) => ({ id: options.newId('freeEnd'), x, y });
  /** @param {DiagramPoint} place */
  function noteJoined({ x, y }) {
    content.joined.set(x + ',' + y, { x, y });
  }
  /* The diagram as it is now. */
  /** @returns {EditedDiagram} */
  const result = () => ({
    boxes: content.boxes,
    junctions: content.junctions,
    lines: content.lines,
    contacts: content.contacts,
    through: [...content.through],
    apart: [...content.apart],
    joined: [...content.joined.values()]
  });
  const d = Object.assign(content, {
    box,
    junction,
    links,
    keepLinks,
    linksAt,
    linksAtEnd,
    lineEndsAt,
    freeEnds,
    endsJoinedTo,
    placeOf,
    at,
    facing,
    isAtPort,
    isAtJunction,
    isMeeting,
    isThere,
    endsOf,
    hasNoLength,
    points,
    pointsFrom,
    reading,
    addJunction,
    newFreeEnd,
    noteJoined,
    result
  });
  return d;
}

export const diagramModel = {
  SIDES,
  isSamePoint,
  distance,
  pathLength,
  areaAround,
  reachInto,
  wayAlong,
  isSquare,
  nearestOnSegment,
  nearestPlace,
  pathFrom,
  isFreeEnd,
  idAt,
  isSameEnd,
  copyOfEnd,
  endsAt,
  farEnd,
  goesRound,
  putCorners,
  open
};
