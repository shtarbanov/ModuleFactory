/* The lines and junctions of boxes being moved (diagramEditor.js): the diagram with some of it moved or
   turned, each its own way, always worked out from how it was before (snapshotOf, putMoved). A
   junction whose lines mostly lead to things moved alike moves as they do. For a box that sits on any
   other junction there is one rule, whatever is around it: its own line is taken off the lines it is
   joined to, and joined back to them where it is then simplest. Joining a line there, a port or
   another junction is no different, and every line that stays keeps its shape. */
// @ts-check
import { diagramJunctions } from './diagramJunctions.js';
import { diagramModel } from './diagramModel.js';
/** @import { DiagramBox, DiagramEnd, DiagramFixedEnd, DiagramJunction, DiagramLine, DiagramPoint, OpenDiagram, PlaceOnLine } from './diagramModel.js' */
/** @import { DiagramRoutes } from './diagramRoutes.js' */

const { copyOfEnd, farEnd, idAt, isFreeEnd, isSamePoint, nearestOnSegment, putCorners, wayAlong } =
  diagramModel;

/** A turn of a part of the diagram, or a mirroring of it: where it takes a point, and the boxes turned
 * as they are then (but for their places).
 * @typedef {{ at: (q: DiagramPoint) => DiagramPoint, boxes: DiagramBox[] }} DiagramTurn */
/** How something moves: turned with what else has the same `turn`, if any, then by (x, y).
 * @typedef {{ x: number, y: number, turn?: DiagramTurn }} Shift */
/** What joining a line back may add, the same at every step: the ids of a junction, of the second
 * piece of the line split there, and of a contact from the junction to a port.
 * @typedef {{ junctionId: string, pieceId: string, toPortId: string }} Additions */
/** A line as it was before a move: a copy, the corners it was drawn with, and whether it was a contact.
 * @typedef {{ line: DiagramLine, corners: DiagramPoint[], noLength: boolean }} LineBefore */
/** A diagram before a move: its boxes, junctions and links; where the first two were; what joining lines
 * back may add, by the id of the line joined back; and the ids of the lines moved themselves.
 * @typedef {{ boxes: DiagramBox[], junctions: DiagramJunction[], lines: LineBefore[],
 *   places: Map<string, DiagramPoint>, additions: Map<string, Additions>,
 *   movedLineIds: Set<string> }} DiagramBefore */
/** A box's line that is joined back: `own`, its port, the junction it sat on, and the lines it can be
 * joined to (all those joined there through junctions).
 * @typedef {{ own: DiagramLine, port: DiagramFixedEnd, junction: DiagramJunction,
 *   network: Set<DiagramLine>, additions: Additions }} RejoinedLine */
/** A place where a line can be joined: on `line`, or, with none, at the junction it was at.
 * @typedef {Omit<PlaceOnLine, 'at'> & { at: DiagramPoint, line: DiagramLine | null }} JoiningPlace */

/* A copy of a line that shares nothing with it. */
/** @param {DiagramLine} line @returns {DiagramLine} */
const copyOf = line => ({
  ...line,
  from: copyOfEnd(line.from),
  to: copyOfEnd(line.to),
  corners: line.corners && line.corners.map(({ x, y }) => ({ x, y }))
});

/* The diagram as it is now, before a move that moves the lines `lineIds` themselves too. */
/** @param {OpenDiagram} d @param {string[]} lineIds @returns {DiagramBefore} */
const snapshotOf = (d, lineIds) => ({
  boxes: d.boxes.map(box => ({ ...box })),
  junctions: d.junctions.map(junction => ({ ...junction })),
  lines: d.reading(() =>
    d.links().map(line => ({
      line: copyOf(line),
      corners: d.options.router.cleanPoints(d.points(line) ?? []).slice(1, -1),
      noLength: d.hasNoLength(line)
    }))
  ),
  places: new Map([...d.boxes, ...d.junctions].map(({ id, x, y }) => [id, { x, y }])),
  additions: new Map(),
  movedLineIds: new Set(lineIds)
});

/** @type {(a: Shift | undefined, b: Shift | undefined) => boolean} */
const isSameShift = (a, b) =>
  (a?.x || 0) === (b?.x || 0) && (a?.y || 0) === (b?.y || 0) && a?.turn === b?.turn;

/* Where a move takes a point. */
/** @type {(q: DiagramPoint, shift: Shift | undefined) => DiagramPoint} */
const shifted = (q, shift) => {
  const { x, y } = shift?.turn ? shift.turn.at(q) : q;
  return { x: x + (shift?.x || 0), y: y + (shift?.y || 0) };
};

/* ---- what goes along ---- */

/* What an end is at: a box (its id), also through the junction right on its port; else the junction or
   the free end itself. */
/** @param {OpenDiagram} d @param {DiagramEnd} end */
function heldBy(d, end) {
  const port = d.isMeeting(idAt(end)) ? diagramJunctions.portAtJunction(d, idAt(end)) : null;
  return port ? port[0] : idAt(end);
}

/* Whether these lines and junctions, all leading to things moved alike, go along whole: what is
   between two things moved alike does, and so does what is moved itself. What only leads from one
   thing round to it again (a loop) stays where it is, its ends stretching. */
/** @param {OpenDiagram} d @param {{ line: DiagramLine, end: DiagramEnd }[]} leads
 *  @param {DiagramBefore} before */
const goesWhole = (d, leads, { movedLineIds }) =>
  new Set(leads.map(({ line, end }) => (movedLineIds.has(line.id) ? line : heldBy(d, end)))).size >
  1;

/* Adds to `shifts` the junctions with more lines to things moved alike than to all others: they go
   along with those when they go whole (goesWhole), or when it is right on a port that does. */
/** @param {OpenDiagram} d @param {Map<string, Shift>} shifts @param {DiagramBefore} before */
function takeJunctionsAlong(d, shifts, before) {
  const junctions = d.junctions.filter(({ id }) => d.isMeeting(id));
  // (one taken along may take the next with it)
  for (let grew = true; grew;) {
    grew = false;
    for (const { id } of junctions) {
      if (shifts.has(id)) continue;
      const lines = d.linksAt(id),
        leads = lines.map(line => ({ line, end: farEnd(line, id) })),
        alike = (/** @type {Shift} */ shift) =>
          leads.filter(({ end }) => isSameShift(shift, shifts.get(idAt(end)))),
        most = leads
          .map(({ end }) => shifts.get(idAt(end)))
          .find(shift => shift && 2 * alike(shift).length > lines.length);
      if (!most) continue;
      const port = diagramJunctions.portAtJunction(d, id),
        goesWithPort = !!port && isSameShift(most, shifts.get(port[0]));
      if (!goesWithPort && !goesWhole(d, alike(most), before)) continue;
      shifts.set(id, most);
      grew = true;
    }
  }
}

/* ---- corners by a port that moves ---- */

/* The stretch of a line across the way out of the port it ends at (`end`), if it has one there: its
   corners, of the line's `corners` from that end on; how far `out` of the port it is (less than 0: the
   line runs back over the box), the way out, and how far out one as far on the other side of the
   box would be. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {DiagramPoint[]} corners */
function stretchAcross(d, end, corners) {
  const port = d.isMeeting(idAt(end)) ? diagramJunctions.portAtJunction(d, idAt(end)) : end,
    box = port && d.box(idAt(port)),
    way = port && d.facing(port);
  if (!port || !box || !way) return null;
  const alongWay = (/** @type {DiagramPoint} */ q) => q.x * way.x + q.y * way.y,
    place = alongWay(corners[0]),
    portPlace = alongWay(d.at(port)),
    turn = corners.findIndex(q => alongWay(q) !== place),
    across = corners.slice(0, turn < 0 ? corners.length : turn);
  // (a line that leaves the port sideways has none)
  if (across.length < 2) return null;
  return {
    across,
    way,
    out: place - portPlace,
    outMirrored: 2 * alongWay(box) - place - portPlace
  };
}

/* Pushes that stretch on ahead of the port, when the port, moved by `shift`, comes up to it. Turned
   away from it, the port has it on its other side, as far from the box: so four turns put it
   back. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {DiagramPoint[]} corners
 *  @param {Shift | undefined} shift */
function pushCorners(d, end, corners, shift) {
  const stretch = shift && stretchAcross(d, end, corners);
  if (!stretch) return;
  const { across, way, out, outMirrored } = stretch,
    { cornerRoom } = d.options,
    outBefore = out + shift.x * way.x + shift.y * way.y,
    isTurnedAway = !!shift.turn && out < 0,
    outNow = isTurnedAway
      ? Math.max(cornerRoom, outMirrored)
      : Math.min(cornerRoom, shift.turn ? out : outBefore);
  if (outNow <= Math.max(out, 0)) return;
  for (const q of across) {
    q.x += (outNow - out) * way.x;
    q.y += (outNow - out) * way.y;
  }
}

/* Whether a loop with these corners, its ends turned with their box, fits them better the other way
   round, each port at the side the other had: it then stays just as it was drawn. */
/** @param {OpenDiagram} d @param {DiagramLine} line @param {DiagramPoint[]} corners */
function fitsReversed(d, { from, to }, corners) {
  const back = corners.toReversed(),
    runsBack = (/** @type {DiagramEnd} */ end, /** @type {DiagramPoint[]} */ way) =>
      (stretchAcross(d, end, way)?.out ?? 0) < 0 ? 1 : 0;
  return (
    runsBack(from, back) + runsBack(to, corners) < runsBack(from, corners) + runsBack(to, back)
  );
}

/* Moves the corners of the lines: with both their ends, or pushed on by a port that comes up to them. */
/** @param {OpenDiagram} d @param {Map<string, Shift>} shifts @param {DiagramBefore} before */
function shiftCorners(d, shifts, before) {
  for (const line of d.lines) {
    if (!line.corners) continue;
    const ends = [line.from, line.to].map(end => ({ line, end })),
      [shift, other] = ends.map(({ end }) => shifts.get(idAt(end)));
    if (
      shift &&
      isSameShift(shift, other) &&
      (before.movedLineIds.has(line.id) || goesWhole(d, ends, before))
    )
      line.corners = line.corners.map(q => shifted(q, shift));
    else {
      if (shift?.turn && isSameShift(shift, other) && fitsReversed(d, line, line.corners))
        line.corners.reverse();
      pushCorners(d, line.from, line.corners, shift);
      pushCorners(d, line.to, line.corners.toReversed(), other);
    }
  }
}

/* Leaves to the router the lines whose corners no longer suit an end that turned: they would be drawn
   with more than they had. */
/** @param {OpenDiagram} d @param {LineBefore[]} lines @param {Map<string, Shift>} shifts */
function straightenTurned(d, lines, shifts) {
  for (const { line, corners } of lines) {
    const [a, b] = [line.from, line.to].map(end => shifts.get(idAt(end)));
    if (!line.corners || (!a?.turn && !b?.turn) || isSameShift(a, b)) continue;
    if (d.options.router.cleanPoints(d.points(line) ?? []).length - 2 > corners.length)
      line.corners = null;
  }
}

/* ---- lines joined back ---- */

/* The lines joined at `junction`, directly or through other junctions, but for `own`. */
/** @param {OpenDiagram} d @param {DiagramJunction} junction @param {DiagramLine} own
 *  @returns {Set<DiagramLine>} */
function networkAt(d, junction, own) {
  const network = /** @type {Set<DiagramLine>} */ (new Set()),
    ids = [junction.id];
  for (const id of ids)
    for (const line of d.linksAt(id)) {
      if (line === own) continue;
      network.add(line);
      const far = idAt(farEnd(line, id));
      if (d.junction(far) && !ids.includes(far)) ids.push(far);
    }
  return network;
}

/* The contacts between a box and a junction that no longer move alike: each is a line now. */
/** @param {OpenDiagram} d @param {LineBefore[]} lines @param {Map<string, Shift>} shifts
 *  @param {DiagramBefore} before @returns {RejoinedLine[]} */
const linesToRejoin = (d, lines, shifts, before) =>
  lines.flatMap(({ line: own, noLength }) => {
    const ids = [own.from, own.to].map(idAt);
    if (!noLength || isSameShift(shifts.get(ids[0]), shifts.get(ids[1]))) return [];
    const junction = d.junction(ids.find(d.isMeeting) ?? '');
    if (!junction) return [];
    let additions = before.additions.get(own.id);
    if (!additions) {
      const { newId } = d.options;
      additions = {
        junctionId: newId('junction'),
        pieceId: newId('line'),
        toPortId: newId('line')
      };
      before.additions.set(own.id, additions);
    }
    const port = farEnd(own, junction.id);
    if (isFreeEnd(port)) return [];
    return [{ own, port, junction, network: networkAt(d, junction, own), additions }];
  });

/* The ways lines with these points run on from the point `at`. */
/** @param {{ points: DiagramPoint[] }[]} shapes @param {DiagramPoint} at @returns {DiagramPoint[]} */
const waysOn = (shapes, at) =>
  shapes.flatMap(({ points }) =>
    points
      .slice(1)
      .flatMap((v, k) =>
        nearestOnSegment(points[k], v, at).away < 0.5
          ? [points[k], v].flatMap(q => wayAlong([at, q]) ?? [])
          : []
      )
  );

/** @type {(value: number, a: number, b: number) => number} */
const within = (value, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), value));

/* The place on the lines of the network that makes the simplest line from the moving port: few corners
   and a short way (leaving the lines a way none of them runs), the nearest to where it was joined of
   places as good. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {RejoinedLine} rejoined
 *  @returns {JoiningPlace} */
function simplestPlace(d, routes, { port, junction, network }) {
  const { gridSpacing, cornerCost, router } = d.options,
    snap = (/** @type {number} */ v) => Math.round(v / gridSpacing) * gridSpacing,
    from = d.at(port),
    size = d.box(port[0])?.reach,
    reach = size
      ? Math.ceil(Math.max(size.x2 - size.x1, size.y2 - size.y1) / 2 / gridSpacing) + 2
      : 0,
    there = new Set(d.links()),
    shapes = d.reading(() =>
      [...network]
        .filter(line => there.has(line))
        .map(line => ({ line, points: router.cleanPoints(d.points(line) ?? []) }))
    );
  const costOf = (/** @type {DiagramPoint} */ at) => {
    if (isSamePoint(at, from)) return 0;
    const { corners, length } = routes.bestRouteSize(d, at, waysOn(shapes, at), port);
    return length + corners * cornerCost;
  };
  /* The least a route from there can cost: straight across and down, with a corner between. */
  const leastCostOf = (/** @type {DiagramPoint} */ at) => {
    const dx = Math.abs(at.x - from.x),
      dy = Math.abs(at.y - from.y);
    return dx + dy + (Math.min(dx, dy) > 0.5 ? cornerCost : 0);
  };
  const wayFromStart = (/** @type {DiagramPoint} */ at) =>
    Math.abs(at.x - junction.x) + Math.abs(at.y - junction.y);
  /** @type {{ place: JoiningPlace, least: number, cost: number }[]} */
  const candidates = [],
    add = (/** @type {JoiningPlace} */ place) =>
      candidates.push({ place, least: leastCostOf(place.at), cost: Infinity });
  // (the junction itself, when it is still one)
  const where = { x: junction.x, y: junction.y };
  if (d.junctions.includes(junction)) add({ at: where, line: null, points: [], segment: 0 });
  for (const { line, points } of shapes) {
    // (between two ports that touch: one point)
    if (points.length === 1) points.push(points[0]);
    for (let segment = 1; segment < points.length; segment++) {
      const u = points[segment - 1],
        v = points[segment],
        { point, share } = nearestOnSegment(u, v, from),
        isAcross = Math.abs(u.y - v.y) < 0.5;
      // the nearest to the port, and those beside it, out past the box
      for (let k = -reach; k <= reach; k++) {
        const isEnd = k === 0 && (share === 0 || share === 1),
          // on the grid along it, as far as its ends
          { x, y } = isEnd
            ? point
            : isAcross
              ? { x: within(snap(point.x) + k * gridSpacing, u.x, v.x), y: u.y }
              : { x: u.x, y: within(snap(point.y) + k * gridSpacing, u.y, v.y) };
        add({ at: { x, y }, line, points, segment });
      }
    }
  }
  // those that may cost least first, until no other can cost as little
  let lowest = Infinity;
  for (const each of [...candidates].sort((a, b) => a.least - b.least)) {
    if (each.least >= lowest + 0.5) break;
    each.cost = costOf(each.place.at);
    lowest = Math.min(lowest, each.cost);
  }
  /** @type {JoiningPlace} */
  let best = { at: where, line: null, points: [], segment: 0 },
    bestCost = Infinity;
  for (const { place, cost } of candidates)
    if (
      cost < bestCost - 0.5 ||
      (cost < bestCost + 0.5 && wayFromStart(place.at) < wayFromStart(best.at) - 0.5)
    ) {
      best = place;
      bestCost = cost;
    }
  return best;
}

/* The junction where lines can end at `place`: the one there, or a new one, on the port there or
   splitting the line, whose second piece is then returned too. */
/** @param {OpenDiagram} d @param {JoiningPlace} place @param {RejoinedLine} rejoined
 *  @returns {{ end: [string], line: DiagramLine | null, piece: DiagramLine | null }} */
function joinAt(d, { at, line, points, segment }, { own, junction, additions }) {
  if (!line) return { end: [junction.id], line, piece: null };
  // the junction again, when its other lines are one line now
  const there = d.junctions.includes(junction)
    ? { id: additions.junctionId, x: 0, y: 0 }
    : junction;
  there.x = at.x;
  there.y = at.y;
  /** @type {[string]} */
  const end = [there.id];
  for (const side of diagramModel.SIDES) {
    if (!isSamePoint(at, side === 'from' ? points[0] : points[points.length - 1])) continue;
    const lineEnd = line[side];
    if (!isFreeEnd(lineEnd) && d.junction(lineEnd[0]))
      return { end: [lineEnd[0]], line, piece: null };
    line[side] = copyOfEnd(end);
    d.junctions.push(there);
    if (isFreeEnd(lineEnd)) {
      // (it carries that line on: they are one)
      own.looks = line.looks;
      return { end, line, piece: null };
    }
    const toPort = {
      id: additions.toPortId,
      from: lineEnd,
      to: copyOfEnd(end),
      corners: null,
      looks: line.looks
    };
    d.contacts.push(toPort);
    return { end, line, piece: toPort };
  }
  d.junctions.push(there);
  const piece = diagramJunctions.split(d, line, { at, points, segment }, end, additions.pieceId);
  return { end, line, piece };
}

/* Whether `line` stays when what has these ids moves. */
/** @type {(line: DiagramLine, moving: Set<string>) => boolean} */
const staysAmong = (line, moving) => !moving.has(idAt(line.from)) && !moving.has(idAt(line.to));

/* Makes the lines at `junction` one line, when it is left with two that look alike: one drawn by the
   router when both were. */
/** @param {OpenDiagram} d @param {DiagramJunction} junction @param {Set<DiagramLine>} automatic
 *  @param {Set<string>} moving */
function mergeLinesAt(d, junction, automatic, moving) {
  const lines = d.linksAt(junction.id),
    all = lines.every(line => automatic.has(line));
  if (!diagramJunctions.mergeAt(d, junction)) return;
  for (const line of lines) {
    if (!all) automatic.delete(line);
    else if (!staysAmong(line, moving)) putCorners(line, null);
  }
}

/* Leaves the lines in `automatic` to the router again: those that move, and of those that stay the
   ones it draws in the shape they are held in. */
/** @param {OpenDiagram} d @param {Set<DiagramLine>} automatic @param {Set<string>} moving */
function leaveToRouter(d, automatic, moving) {
  const shapeOf = (/** @type {DiagramLine} */ line) =>
      d.options.router.cleanPoints(d.points(line) ?? []),
    held = d.reading(() =>
      d
        .links()
        .filter(line => line.corners && automatic.has(line))
        .map(line => {
          const shape = shapeOf(line);
          return { line, corners: shape.slice(1, -1), shape: JSON.stringify(shape) };
        })
    );
  for (const { line } of held) putCorners(line, null);
  let left = held.filter(({ line }) => staysAmong(line, moving));
  // (one held again may change how the router draws the next)
  for (let changed = true; changed;) {
    const drawnElsewise = d.reading(() =>
      left.filter(({ line, shape }) => JSON.stringify(shapeOf(line)) !== shape)
    );
    for (const { line, corners } of drawnElsewise) putCorners(line, corners);
    left = left.filter(each => !drawnElsewise.includes(each));
    changed = drawnElsewise.length > 0;
  }
}

/* Takes these lines off, makes the junctions left with two lines that look alike one line again, and
   joins them back. `moving`: the ids of what moves; the lines that stay keep their shape. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {LineBefore[]} lines
 *  @param {RejoinedLine[]} rejoined @param {Set<string>} moving */
function rejoin(d, routes, lines, rejoined, moving) {
  // held in the shape they are drawn in, those the router draws too
  const automatic = new Set(d.links().filter(line => !line.corners));
  for (const { line, corners, noLength } of lines)
    if (!noLength && staysAmong(line, moving)) putCorners(line, corners);
  const owns = new Set(rejoined.map(({ own }) => own));
  d.keepLinks(line => !owns.has(line));
  for (const junction of new Set(rejoined.map(each => each.junction)))
    mergeLinesAt(d, junction, automatic, moving);
  for (const each of rejoined) {
    const { own, port } = each,
      { line, piece, end } = joinAt(d, simplestPlace(d, routes, each), each);
    if (line && piece) {
      for (const { network } of rejoined) if (network.has(line)) network.add(piece);
      if (automatic.has(line)) automatic.add(piece);
    }
    own.from = copyOfEnd(port);
    own.to = end;
    own.corners = null;
    d.lines.push(own);
  }
  leaveToRouter(d, automatic, moving);
}

/* Puts the diagram as it is with what has these ids moved from `before`, each as `shifts` says, and its
   lines and junctions with it. Returns the ids of the junctions that went along or that lines were
   joined at (`along`), and of all that was turned. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {DiagramBefore} before
 *  @param {Map<string, Shift>} shifts */
function putMoved(d, routes, before, shifts) {
  // all as before
  const lines = before.lines.map(each => ({ ...each, line: copyOf(each.line) }));
  d.boxes = before.boxes;
  d.junctions = before.junctions;
  d.lines = lines.map(({ line }) => line);
  d.contacts = [];
  const all = new Map([...shifts].filter(([, { x, y, turn }]) => x || y || turn));
  takeJunctionsAlong(d, all, before);
  d.boxes = before.boxes.map(box => {
    const shift = all.get(box.id),
      turned = shift?.turn?.boxes.find(({ id }) => id === box.id);
    return { ...(turned ?? box), ...shifted(box, shift) };
  });
  d.junctions = before.junctions.map(({ id, x, y }) => ({ id, ...shifted({ x, y }, all.get(id)) }));
  for (const end of d.freeEnds()) Object.assign(end, shifted(end, all.get(end.id)));
  shiftCorners(d, all, before);
  straightenTurned(d, lines, all);
  const rejoined = linesToRejoin(d, lines, all, before);
  if (rejoined.length) rejoin(d, routes, lines, rejoined, new Set(all.keys()));
  diagramJunctions.sortLinks(d);
  return {
    along: [
      // (only junctions are taken along)
      ...[...all.keys()].filter(id => !shifts.has(id)),
      ...rejoined.flatMap(({ junction, additions }) => [junction.id, additions.junctionId])
    ],
    turned: [...all].flatMap(([id, { turn }]) => (turn ? [id] : []))
  };
}

export const diagramMovedLines = { putMoved, snapshotOf };
