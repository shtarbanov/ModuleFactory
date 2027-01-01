/* Connecting and removing in a diagram (diagramEditor.js): what was placed, moved or drawn joins what it
   touches (connect), by one rule for a box's port, a line's free end and a junction, and for what
   they touch: another port, another junction or a line; and the opposite, a box taken out of its
   lines (remove). What a junction is, and how lines are split and joined, is in
   diagramJunctions.js. */
// @ts-check
import { diagramModel } from './diagramModel.js';
import { diagramJunctions } from './diagramJunctions.js';
/** @import { DiagramBox, DiagramEnd, DiagramFixedEnd, DiagramFreeEnd, DiagramJunction, DiagramLine, DiagramPoint, DiagramPortEnd, OpenDiagram, PlaceOnLine } from './diagramModel.js' */
/** @import { DiagramRoutes } from './diagramRoutes.js' */

const {
  SIDES,
  areaAround,
  copyOfEnd,
  distance,
  endsAt,
  farEnd,
  goesRound,
  idAt,
  isFreeEnd,
  isSameEnd,
  isSamePoint,
  isSquare,
  nearestPlace,
  pathFrom,
  pathLength,
  putCorners,
  reachInto
} = diagramModel;
const {
  areJoinedThere,
  endLinesAt,
  joinJunctions,
  joinLines,
  linkBetween,
  lookAlike,
  split,
  tidy
} = diagramJunctions;

/** The points each line ran through before something was done to it, by its id.
 * @typedef {Map<string, DiagramPoint[] | null>} LinePoints */
/** Where an end is on a line, and how far along it.
 * @typedef {PlaceOnLine & { end: DiagramEnd, line: DiagramLine, along: number }} TouchedPlace */
/** @typedef {ReturnType<typeof movedTogether>} MovedTogether */

/* ---- joining what touches ---- */

/** @param {OpenDiagram} d @param {DiagramEnd} a @param {DiagramEnd} b */
const isTouching = (d, a, b) => distance(d.at(a), d.at(b)) <= d.options.touchDistance;

/* What has these ids, moved together: isCarrying says whether a line runs to a box of them, and snapBy
   moves them (with the corners of the lines between them) so that a port is exactly on what it
   touches. Only the first snap moves them, since a second would take that port off again. */
/** @param {OpenDiagram} d @param {string[]} ids */
function movedTogether(d, ids) {
  const moved = new Set(ids);
  let snapped = false;
  return {
    /** @param {DiagramLine} line */
    isCarrying: line => SIDES.some(side => moved.has(idAt(line[side])) && d.isAtPort(line[side])),
    /** @param {number} dx @param {number} dy */
    snapBy(dx, dy) {
      if (snapped || (!dx && !dy)) return;
      snapped = true;
      for (const each of [...d.boxes, ...d.junctions, ...d.freeEnds(d.links())])
        if (moved.has(each.id)) {
          each.x += dx;
          each.y += dy;
        }
      for (const line of d.lines)
        if (moved.has(idAt(line.from)) && moved.has(idAt(line.to)))
          line.corners = line.corners && line.corners.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
    }
  };
}

/* Puts `end` at `at`: a junction or a free end alone, a box with all that moved with it. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {DiagramPoint} at @param {MovedTogether} moved */
function putEnd(d, end, at, moved) {
  if (d.isAtPort(end)) {
    const { x, y } = d.at(end);
    moved.snapBy(at.x - x, at.y - y);
    return;
  }
  const point = isFreeEnd(end)
    ? end
    : /** @type {DiagramJunction} (what else an end is at) */ (d.junction(end[0]));
  point.x = at.x;
  point.y = at.y;
}

/** @typedef {(a: DiagramEnd, b: DiagramEnd) => boolean} LeadsRound */
/* What is connected as the diagram is now, however far round: whether one end is to another
   (wereConnected); whether all that is connected still is when asked later (isAllConnected); and
   whether joining two ends would only lead round a box (leadsRound): one is a port of it (or a
   junction right on one), and the other is connected to another of its ports. Then they stay apart: what that port is connected to
   would come off it. A free end joins whatever it is put on. */
/** @param {OpenDiagram} d */
function connections(d) {
  /** @type {Map<string, DiagramEnd[]>} the ends connected to each, by its name */
  const connected = new Map(),
    nameOf = (/** @type {DiagramEnd} */ end) => (isFreeEnd(end) ? end.id : end.join());
  for (const { from, to } of d.links()) {
    const [one, other] = [from, to].map(end => connected.get(nameOf(end)) ?? [end]);
    if (one === other) continue;
    const all = [...one, ...other];
    for (const end of all) connected.set(nameOf(end), all);
  }
  /** @type {Map<string, DiagramEnd[]>} the ports each junction is right on */
  const portsOf = new Map(
    d.junctions.map(({ id }) => [
      id,
      d
        .linksAt(id)
        .filter(d.hasNoLength)
        .map(line => farEnd(line, id))
        .filter(d.isAtPort)
    ])
  );
  const leadsTo = (/** @type {DiagramEnd} */ end, /** @type {DiagramEnd} */ far) =>
    (portsOf.get(idAt(end)) ?? [end]).some(
      port =>
        d.isAtPort(port) &&
        (connected.get(nameOf(far)) ?? [far]).some(
          other => idAt(other) === idAt(port) && !isSameEnd(other, port)
        )
    );
  return {
    /** @type {LeadsRound} */
    leadsRound: (a, b) => ![a, b].some(isFreeEnd) && (leadsTo(a, b) || leadsTo(b, a)),
    /** @param {DiagramEnd} a @param {DiagramEnd} b */
    wereConnected: (a, b) => !!connected.get(nameOf(a))?.some(end => isSameEnd(end, b)),
    /* Whether all the ports that were connected still are, as the diagram is when asked: also through
       those of the boxes `goneIn` that none of them is a port of (a box gone into a line). */
    /** @param {string[]} goneIn */
    isAllConnected: goneIn =>
      [...new Set(connected.values())].every(group => {
        const ports = group.filter(d.isAtPort),
          between = goneIn.filter(id => !ports.some(port => port[0] === id));
        if (ports.length < 2) return true;
        const reached = new Set([nameOf(ports[0])]),
          from = /** @type {DiagramEnd[]} */ ([ports[0]]);
        for (const end of from)
          for (const other of [
            ...d.endsJoinedTo(end),
            ...(between.includes(idAt(end)) ? d.endsOf(idAt(end)) : [])
          ]) {
            if (!d.isAtPort(other) || reached.has(nameOf(other))) continue;
            reached.add(nameOf(other));
            from.push(other);
          }
        return ports.every(port => reached.has(nameOf(port)));
      })
  };
}

/* Joins two ends at one place: the line of a free end, or the lines of one of two junctions, end at
   the other instead, two free ends at a new junction; else a contact joins them. Returns the end that is
   there for `end` now. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {DiagramEnd} other @returns {DiagramEnd} */
function joinEnds(d, end, other) {
  d.noteJoined(d.at(other));
  if (isFreeEnd(end) || isFreeEnd(other)) {
    const stays = !isFreeEnd(other) ? other : !isFreeEnd(end) ? end : d.addJunction(end);
    for (const each of [end, other]) if (isFreeEnd(each)) endLinesAt(d, each, stays);
    return isFreeEnd(end) && isFreeEnd(other) ? stays : end;
  }
  if (d.isAtJunction(end) && d.isAtJunction(other)) joinJunctions(d, end, other);
  else
    d.contacts.push({
      id: d.options.newId('line'),
      from: copyOfEnd(end),
      to: copyOfEnd(other),
      corners: null,
      looks: d.options.usualLooks
    });
  return end;
}

/* Joins `end` to every port, junction and free end it touches: to junctions first, each joining it to all
   that meet there. Returns the end that is there now: itself, or, of a free end joined to another,
   the junction where they meet. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {MovedTogether} moved
 *  @param {LeadsRound} leadsRound @returns {DiagramEnd} */
function joinTouchingEnds(d, end, moved, leadsRound) {
  const others = [
    ...d.junctions.flatMap(({ id }) => d.endsOf(id)),
    ...d.freeEnds(),
    ...d.boxes.flatMap(({ id }) => d.endsOf(id))
  ].filter(other => idAt(other) !== idAt(end));
  for (const other of others) {
    // (either may be gone, joined to the last)
    if (!d.isThere(end)) return end;
    if (!d.isThere(other) || !isTouching(d, end, other)) continue;
    if (areJoinedThere(d, end, other) || leadsRound(end, other)) continue;
    // (joined by a line already; one with corners that is let go of there is closed, a loop)
    const line = linkBetween(d, end, other);
    if (line && !(line.corners && d.freeEnds([line]).length)) continue;
    putEnd(d, end, d.at(other), moved);
    end = joinEnds(d, end, other);
  }
  return end;
}

/* Where `end` is on a line, the nearest one it touches: not one of its own, nor one that moved with a
   box. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {MovedTogether} moved
 *  @returns {TouchedPlace | null} */
function touchedPlace(d, end, moved) {
  if (!d.isThere(end)) return null;
  const own = d.linksAtEnd(end),
    { gridSpacing, touchDistance } = d.options,
    snap = (/** @type {number} */ v) => Math.round(v / gridSpacing) * gridSpacing;
  // (a port right at a junction: the junction is what joins)
  if (
    d.isAtPort(end) &&
    own.some(line => d.hasNoLength(line) && d.isAtJunction(farEnd(line, end[0])))
  )
    return null;
  /** @type {{ line: DiagramLine, hit: NonNullable<ReturnType<typeof nearestPlace>> } | null} */
  let nearest = null;
  for (const line of d.lines) {
    if (own.includes(line) || moved.isCarrying(line)) continue;
    const hit = nearestPlace(d.points(line), d.at(end), touchDistance);
    if (hit && (!nearest || hit.away < nearest.hit.away)) nearest = { line, hit };
  }
  if (!nearest) return null;
  const { line, hit } = nearest,
    { points, segment, along } = hit,
    [u, v] = [points[segment - 1], points[segment]],
    // on a corner of the line when it is that close to one, else on the grid along the line
    corner = points.slice(1, -1).find(q => distance(q, hit.at) <= gridSpacing / 2),
    at =
      corner ??
      (Math.abs(v.y - u.y) < 0.5 ? { x: snap(hit.at.x), y: v.y } : { x: v.x, y: snap(hit.at.y) });
  return { end, line, at, along, points, segment };
}

/* Joins an end to the line it is on, split there at a junction; or to the end of that line, when it is
   too close to it for a junction of its own. A box moved along the line its own line leads to is
   joined to it where it is now instead. The pieces of the lines split are kept in `pieces`, each
   with its points, and in each of `kinds` that the line is in. */
/** @param {OpenDiagram} d @param {TouchedPlace} place @param {MovedTogether} moved
 *  @param {LeadsRound} leadsRound @param {Map<DiagramLine, DiagramPoint[]>} pieces
 *  @param {Set<DiagramLine>[]} kinds */
function joinAtPlace(d, { end, line, at, points, segment }, moved, leadsRound, pieces, kinds) {
  if (!d.isThere(end) || SIDES.some(side => leadsRound(end, line[side]))) return;
  const own = d.linksAtEnd(end),
    // (it may have been split farther on, at the last place on it)
    lineEnd = [line.from, line.to].find(
      other => distance(at, d.at(other)) < d.options.joinDistance
    );
  if (lineEnd && (areJoinedThere(d, end, lineEnd) || linkBetween(d, end, lineEnd))) return;
  if (
    d.isAtPort(end) &&
    own.length === 1 &&
    d.endsJoinedTo(end).some(joined => isSameEnd(joined, line.from))
  )
    d.keepLinks(other => other !== own[0]);
  if (lineEnd) {
    putEnd(d, end, d.at(lineEnd), moved);
    joinEnds(d, end, lineEnd);
    return;
  }
  putEnd(d, end, at, moved);
  // the junction it is split at: this one, or a new one that the port or the free end joins
  const isNew = d.isAtPort(end) || isFreeEnd(end),
    junction = isNew ? d.addJunction(at) : end;
  if (isNew) joinEnds(d, end, junction);
  else d.noteJoined(at);
  // (split farther on already, at the last place on it, it has its first points left)
  const left = pieces.get(line) ?? points,
    piece = split(d, line, { at, points: left, segment }, junction);
  pieces.set(line, [...left.slice(0, segment), at]);
  pieces.set(piece, [at, ...left.slice(segment)]);
  for (const kind of kinds) if (kind.has(line)) kind.add(piece);
}

/* The lines from `line`, whose `side` is at `port`, one after another, that run to another port of its
   box or to a free end inside it: the line alone, or several that meet, two by two, inside the box.
   `between` names what they run between. Null when they lead elsewhere, or the two ports were connected
   before (wereConnected). */
/** @param {OpenDiagram} d @param {DiagramLine} line @param {'from' | 'to'} side
 *  @param {DiagramPortEnd} port @param {(end: DiagramEnd) => DiagramPortEnd[]} portsAt the ports
 *  connected right at an end
 *  @param {(a: DiagramEnd, b: DiagramEnd) => boolean} wereConnected
 *  @returns {{ lines: DiagramLine[], between: string } | null} */
function runInside(d, line, side, port, portsAt, wereConnected) {
  const { x, y, outline } = /** @type {DiagramBox} (the port's) */ (d.box(port[0])),
    isInside = (/** @type {DiagramEnd} */ end) =>
      reachInto(areaAround([d.at(end)]), {
        x1: x + outline.x1,
        y1: y + outline.y1,
        x2: x + outline.x2,
        y2: y + outline.y2
      }) > 0,
    lines = [line];
  let far = line[side === 'from' ? 'to' : 'from'];
  while (true) {
    const other = portsAt(far).find(([id, name]) => id === port[0] && name !== port[1]);
    if (other && wereConnected(port, other)) return null;
    if (other) return { lines, between: [port, other].map(String).sort().join() };
    if (!isInside(far)) return null;
    if (isFreeEnd(far)) return { lines, between: String(port) + ' ' + lines[0].id };
    const at = idAt(far),
      [next, ...more] = d.linksAt(at).filter(each => !lines.includes(each));
    if (d.isAtPort(far) || !next || more.length || d.hasNoLength(next)) return null;
    lines.push(next);
    far = farEnd(next, at);
  }
}

/* Where two lines now run over the same stretch, between the same two places they are joined at, only one
   of them stays: of a line not split and a piece of one the line, so none goes whole; of two
   pieces the one just laid. `drawn` has the points of the lines not split. */
/** @param {OpenDiagram} d @param {Map<DiagramLine, DiagramPoint[]>} pieces
 *  @param {Map<DiagramLine, DiagramPoint[]>} drawn @param {Set<DiagramLine>} laid */
function dropDoubled(d, pieces, drawn, laid) {
  /** @type {Set<DiagramLine>} */
  const doubled = new Set(),
    pathOf = (/** @type {DiagramLine} */ line) =>
      d.options.router
        .cleanPoints(pieces.get(line) ?? drawn.get(line) ?? [])
        .map(({ x, y }) => x + ',' + y),
    still = d.links();
  // (those just laid last, so the others go)
  for (const piece of [...pieces.keys()].sort((a, b) => +laid.has(a) - +laid.has(b))) {
    const path = pathOf(piece),
      ways = [path.join(' '), path.toReversed().join(' ')];
    const isDoubled = still.some(
      line =>
        line !== piece &&
        !doubled.has(line) &&
        [line.from, line.to].every(end => endsAt(piece, idAt(end))) &&
        ways.includes(pathOf(line).join(' '))
    );
    if (isDoubled && still.includes(piece)) doubled.add(piece);
  }
  d.keepLinks(line => !doubled.has(line));
}

/* Joins what has these ids, just placed or moved (boxes, junctions, free ends), to what it touches: each
   port or point to a port or a point it is on, else to the line it is on, which is split there. A box
   with two ports on one line, or on two that meet inside it, goes into it: what ran between them
   goes (runInside), and so does what is left of a line that ended loose inside it, past its port.
   Then leaves the lines as they are kept (tidy). The lines `laid`, just drawn or dragged into their
   corners, keep them where they are split, rerouted or not. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {string[]} ids
 *  @param {DiagramLine[]} [laid] */
function joinTouching(d, routes, ids, laid = []) {
  const moved = movedTogether(d, ids),
    { leadsRound, wereConnected, isAllConnected } = connections(d),
    /** @type {Map<DiagramLine, DiagramPoint[]>} */
    pieces = new Map(),
    // (the pieces of `laid` that keep their corners: a line the router draws has none)
    keeping = new Set(laid.filter(line => line.corners)),
    laidPieces = new Set(laid);
  // ports first, then points
  const isBox = (/** @type {string} */ id) => !!d.box(id),
    ends = [...ids.filter(isBox), ...ids.filter(id => !isBox(id))]
      .flatMap(d.endsOf)
      .map(end => joinTouchingEnds(d, end, moved, leadsRound));
  // all places found on the lines as drawn, before any is split: from the far end of each line back
  const { places, drawn } = d.reading(() => ({
    places: ends.flatMap(end => touchedPlace(d, end, moved) ?? []),
    drawn: new Map(d.lines.map(line => [line, d.points(line) ?? []]))
  }));
  places.sort((a, b) => b.along - a.along);
  for (const place of places)
    joinAtPlace(d, place, moved, leadsRound, pieces, [keeping, laidPieces]);
  const portsAt = (/** @type {DiagramEnd} */ end) =>
    ends.filter(d.isAtPort).filter(port => areJoinedThere(d, end, port));
  // of the ways between two ports of one box only the shortest goes: a loop's other one stays
  /** @type {Map<string, { lines: DiagramLine[], length: number }>} */
  const inside = new Map();
  for (const line of pieces.keys())
    for (const side of SIDES)
      for (const port of portsAt(line[side])) {
        const run = runInside(d, line, side, port, portsAt, wereConnected);
        if (!run) continue;
        const length = pathLength(
            run.lines.flatMap(each => pieces.get(each) ?? d.points(each) ?? [])
          ),
          last = inside.get(run.between);
        if (!last || length < last.length) inside.set(run.between, { lines: run.lines, length });
      }
  // (but where something would come apart)
  for (const { lines } of inside.values()) {
    const { lines: linesNow, contacts } = d;
    d.keepLinks(line => !lines.includes(line));
    if (!isAllConnected(ids.filter(isBox))) Object.assign(d, { lines: linesNow, contacts });
  }
  dropDoubled(d, pieces, drawn, laidPieces);
  // the pieces of a split line keep their parts of its path only when not rerouted
  if (d.behavior.reroute)
    for (const piece of pieces.keys()) if (!keeping.has(piece)) putCorners(piece, null);
  // and what was laid loses the corners on a straight run, now that it is joined
  for (const line of keeping)
    putCorners(line, d.options.router.cleanPoints(d.points(line) ?? []).slice(1, -1));
  tidy(d, routes);
}

/* ---- lines running along each other ---- */

/** @type {(side: 'from' | 'to') => 'from' | 'to'} */
const otherOf = side => (side === 'from' ? 'to' : 'from');

/* How far two lines run together from their first points, the same place: where they part (`at`) and the
   points of each after it; null when not for the distance a junction needs. */
/** @param {DiagramPoint[]} a @param {DiagramPoint[]} b @param {number} least
 *  @returns {{ at: DiagramPoint, rest: DiagramPoint[], theirRest: DiagramPoint[] } | null} */
function sharedRun(a, b, least) {
  if (a.length < 2 || b.length < 2 || !isSamePoint(a[0], b[0])) return null;
  let at = a[0],
    i = 1,
    j = 1,
    length = 0;
  while (i < a.length && j < b.length) {
    const [toA, toB] = [a[i], b[j]].map(q => ({ x: q.x - at.x, y: q.y - at.y })),
      [farA, farB] = [toA, toB].map(({ x, y }) => Math.hypot(x, y));
    // (not the same way on)
    if (Math.hypot(toA.x / farA - toB.x / farB, toA.y / farA - toB.y / farB) > 0.01) break;
    at = farA < farB ? a[i] : b[j];
    length += Math.min(farA, farB);
    if (farA <= farB + 0.5) i++;
    if (farB <= farA + 0.5) j++;
  }
  return length < least ? null : { at, rest: a.slice(i), theirRest: b.slice(j) };
}

/* The port or junction lines can meet at where `end` is: itself, or a new junction that a free end's line
   ends at. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @returns {DiagramFixedEnd} */
function meetingEnd(d, end) {
  if (!isFreeEnd(end)) return end;
  const junction = d.addJunction(end);
  endLinesAt(d, end, junction);
  return junction;
}

/* Makes `line` start, on this side, at `end` instead, running through `points` from there on; one the
   router draws stays so. */
/** @param {DiagramLine} line @param {'from' | 'to'} side @param {DiagramFixedEnd} end
 *  @param {DiagramPoint[]} points */
function shorten(line, side, end, points) {
  line[side] = copyOfEnd(end);
  const corners = points.slice(1, -1);
  if (line.corners) putCorners(line, side === 'from' ? corners : corners.toReversed());
}

/* The first of joinAlongside's joins there is to make with one of `pieces`, which a new one is added to
   when it is split; false when there is none. `left` has the places each line's ends have left: none goes
   back to one (the router may take a line, shortened, along the same one again). */
/** @param {OpenDiagram} d @param {DiagramLine[]} pieces @param {Map<DiagramLine, DiagramPoint[]>} left
 *  @param {LinePoints} [pointsBefore] */
function joinOneAlongside(d, pieces, left, pointsBefore) {
  const hasLeft = (/** @type {DiagramLine} */ line, /** @type {DiagramPoint} */ place) =>
    (left.get(line) ?? []).some(other => isSamePoint(other, place));
  const pointsOn = (
    /** @type {DiagramPoint[] | null} */ points,
    /** @type {'from' | 'to'} */ side
  ) => {
    const clean = d.options.router.cleanPoints(points ?? []);
    return side === 'from' ? clean : clean.toReversed();
  };
  for (const line of pieces)
    for (const side of SIDES) {
      const end = line[side],
        points = pointsOn(d.points(line), side);
      if (isFreeEnd(end)) continue;
      for (const other of d.lines.filter(each => endsAt(each, end[0]))) {
        const otherSide = SIDES.find(each => isSameEnd(other[each], end));
        if (pieces.includes(other) || !otherSide) continue;
        for (const drawn of [d.points(other), pointsBefore?.get(other.id) ?? null]) {
          const theirs = pointsOn(drawn, otherSide),
            shared = sharedRun(points, theirs, d.options.joinDistance);
          if (!shared) continue;
          const { at, rest, theirRest } = shared,
            far = line[otherOf(side)],
            theirFar = other[otherOf(otherSide)];
          // (it had another end before)
          if (!isSamePoint(theirs[theirs.length - 1], d.at(theirFar))) continue;
          const isWhole = !rest.length && !theirRest.length,
            shortened = theirRest.length ? other : line;
          if (!isWhole) {
            if (hasLeft(shortened, at)) continue;
            const { x, y } = points[0];
            left.set(shortened, [...(left.get(shortened) ?? []), { x, y }]);
          }
          if (isWhole) {
            // the whole of both: the one laid stays
            if (!isSameEnd(far, theirFar) && !isFreeEnd(theirFar)) continue;
            d.keepLinks(each => each !== other);
          } else if (!theirRest.length) {
            shorten(line, side, meetingEnd(d, theirFar), [at, ...rest]);
          } else {
            const junction = rest.length ? d.addJunction(at) : meetingEnd(d, far);
            if (rest.length) d.noteJoined(at);
            shorten(other, otherSide, junction, [at, ...theirRest]);
            if (rest.length) {
              const run = /** @type {DiagramPoint[]} (it has points) */ (d.points(line)),
                segment = nearestPlace(run, at, 0.5)?.segment ?? 1;
              pieces.push(split(d, line, { at, points: run, segment }, junction));
            }
          }
          return true;
        }
      }
    }
  return false;
}

/* Joins `laid`, a line just laid, to the lines it runs along from an end they share (at a port or a
   junction), up to where they part: one line stays on that stretch, the one laid unless the other ends
   there, and they meet at its end. `pointsBefore` has the points of the lines before it was laid: one
   the router draws has made room for it. Returns the pieces `laid` is in now. */
/** @param {OpenDiagram} d @param {DiagramLine} laid @param {LinePoints} [pointsBefore] */
function joinAlongside(d, laid, pointsBefore) {
  const pieces = [laid],
    left = new Map();
  while (joinOneAlongside(d, pieces, left, pointsBefore));
  return pieces.filter(line => d.links().includes(line));
}

/* What `line`, just laid, may join, by id: the junctions and free ends at its ends, and all that has a
   port on it or is a junction or a free end on it, but the boxes it runs between. */
/** @param {OpenDiagram} d @param {DiagramLine} line */
function touchedBy(d, line) {
  const points = d.points(line),
    isOnLine = (/** @type {DiagramEnd} */ end) => !!nearestPlace(points, d.at(end), 0.5);
  return [...d.boxes.filter(({ id }) => !endsAt(line, id)), ...d.junctions, ...d.freeEnds()]
    .filter(({ id }) => d.endsOf(id).some(isOnLine))
    .map(({ id }) => id);
}

/* ---- the actions ---- */

/* Joins the free line ends, and the ports that nothing is joined to, that lie right on a line, a port or
   a junction: they look joined. The lines keep their corners. Ports that have a line are left as
   they are: another line may run over one, when it finds no other way. What is apart joins
   nothing. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes */
function connectLoose(d, routes) {
  const loosePorts = () =>
      d.boxes.flatMap(({ id }) => d.endsOf(id)).filter(end => !d.linksAtEnd(end).length),
    countLoose = () => d.freeEnds().length + loosePorts().length,
    isLooseOn = (/** @type {DiagramEnd} */ end) =>
      !d.linksAtEnd(end).length && routes.isOnSomething(d, end);
  // again as long as some join: the lines routed again by that may run over others
  let loose;
  do {
    loose = countLoose();
    for (const { id } of d.boxes)
      if (!d.apart.has(id) && d.endsOf(id).some(isLooseOn)) joinTouching(d, routes, [id], d.lines);
    for (const end of d.freeEnds())
      if (d.isThere(end) && !d.apart.has(end.id) && routes.isOnSomething(d, end))
        joinTouching(d, routes, [end.id], d.lines);
  } while (countLoose() < loose);
}

/* Joins what has these ids, lines running through it meanwhile, so that it can be dropped into one;
   then the lines with corners of their own that went along join what they are now over. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {string[]} ids
 *  @param {DiagramLine} [laid] @param {LinePoints} [pointsBefore] */
function connectMoved(d, routes, ids, laid, pointsBefore) {
  // (only what moved: what a line is laid over stays, and the other lines keep off it)
  d.through = new Set(laid ? [] : ids);
  joinTouching(d, routes, ids, laid && joinAlongside(d, laid, pointsBefore));
  d.through = new Set();
  if (laid) return;
  const carried = d
    .links()
    .filter(line => line.corners && SIDES.some(side => ids.includes(idAt(line[side]))));
  for (const line of carried)
    if (d.links().includes(line))
      connectMoved(
        d,
        routes,
        touchedBy(d, line).filter(id => !ids.includes(id)),
        line
      );
}

/* Connects what has these ids, placed or moved, to what it touches; a line laid (`laid`: drawn, or dragged
   into its corners) too to the lines it runs along; and then what lies loose on something. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {string[]} ids
 *  @param {DiagramLine} [laid] @param {LinePoints} [pointsBefore] */
function connect(d, routes, ids, laid, pointsBefore) {
  connectMoved(d, routes, ids, laid, pointsBefore);
  // (lines routed again by themselves may now run over a port nothing is joined to: it looks joined)
  connectLoose(d, routes);
}

/* Gives `line`, left where a box was taken out, its route: the router's when lines are rerouted; else the
   path it had, `points` (with right angles only, as every line has; else the router's). */
/** @param {OpenDiagram} d @param {DiagramLine} line @param {DiagramPoint[]} points */
function keepPath(d, line, points) {
  const keeps = !d.behavior.reroute && isSquare(points);
  putCorners(line, keeps ? d.options.router.cleanPoints(points).slice(1, -1) : null);
}

/* Puts a junction where a box is, in its place, that `lines`, all from it, end at instead; one from it
   round to it again at both ends. */
/** @param {OpenDiagram} d @param {DiagramBox} box @param {DiagramLine[]} lines */
function meetInPlaceOf(d, box, lines) {
  const at = { x: box.x, y: box.y },
    paths = lines.map(line => d.points(line) ?? []),
    junction = d.addJunction(at);
  d.boxes = d.boxes.filter(other => other !== box);
  lines.forEach((line, i) => {
    const [isFrom, isTo] = [line.from, line.to].map(end => idAt(end) === box.id);
    if (isFrom) line.from = copyOfEnd(junction);
    if (isTo) line.to = copyOfEnd(junction);
    const path = [...(isFrom ? [at] : []), ...paths[i], ...(isTo ? [at] : [])];
    if (isFrom && isTo) putCorners(line, d.options.router.cleanPoints(path).slice(1, -1));
    else keepPath(d, line, path);
  });
}

/* Takes what has this id, a box or a junction, out of its lines, the opposite of dropping it on a line, so
   that what it joined stays joined. More than two lines, or two that look different, meet at a
   junction where a box was, each keeping its id and looks (meetInPlaceOf); two become one line from
   the far end of one to the far end of the other, running as they did through where it was (routed
   anew when neither had corners), and it goes, so that routes worked out after it do not keep off it.
   Lines going away anyway (goingAway), contacts of it with itself and contacts with what another of
   them leads to are not counted; with more than two left, those ending in the open go when two
   others are left to join. Returns whether it was: not with fewer than two lines, nor a junction of
   more. */
/** @param {OpenDiagram} d @param {string} id @param {(line: DiagramLine) => boolean} goingAway */
function takeOut(d, id, goingAway) {
  const box = d.box(id),
    place = box ?? /** @type {DiagramJunction} (one or the other) */ (d.junction(id)),
    onIt = (/** @type {DiagramEnd} */ end) => idAt(end) === id;
  let lines = d
    .links()
    .filter(line => onIt(line.from) !== onIt(line.to) && !goingAway(line))
    .filter(
      (line, i, all) =>
        !d.hasNoLength(line) ||
        all.findIndex(other => isSameEnd(farEnd(other, id), farEnd(line, id))) === i
    );
  const dangling = new Set(lines.filter(line => isFreeEnd(farEnd(line, id))));
  if (lines.length > 2 && lines.length - dangling.size >= 2) {
    d.keepLinks(line => !dangling.has(line));
    lines = lines.filter(line => !dangling.has(line));
  }
  // a loop from one of its ports round to another closes where it was
  const loops = d
    .links()
    .filter(line => onIt(line.from) && onIt(line.to) && !d.hasNoLength(line) && !goingAway(line));
  const meet = lines.length > 2 || (lines.length === 2 && !lookAlike(d, lines)) || loops.length > 0;
  if (meet && box) {
    meetInPlaceOf(d, box, [...lines, ...loops]);
    return true;
  }
  if (lines.length !== 2) return false;
  // The joined line runs the way they did: from the one running into it, through its middle (between its
  // ports), and out.
  const [first, second] = onIt(lines[0].to) ? lines : [lines[1], lines[0]],
    joined = joinLines(d, first, second, id, { x: place.x, y: place.y });
  if (!joined) return false;
  joined.id = d.options.newId('line');
  keepPath(d, joined, d.points(joined) ?? []);
  d.boxes = d.boxes.filter(other => other.id !== id);
  d.junctions = d.junctions.filter(other => other.id !== id);
  return true;
}

/* Ends each line at a junction (being removed) that `stays` loose, back along its path by loosenedBy, or
   as far as leaves it a grid step long; one with no room for that is left, to go with the junction.
   The rest of each line stays where it was. Returns the ids of the new ends. */
/** @param {OpenDiagram} d @param {DiagramJunction} junction @param {(line: DiagramLine) => boolean} stays */
function loosenFrom(d, junction, stays) {
  const { gridSpacing, loosenedBy, router } = d.options,
    { id } = junction;
  // one that goes round ends there twice: one end is let go first, right there
  for (const line of d.linksAt(id).filter(goesRound))
    if (stays(line)) line.to = d.newFreeEnd(junction);
  // all paths as they are now, before any line changes
  const cut = d
    .linksAt(id)
    .filter(stays)
    .map(line => {
      const path = d.pointsFrom(line, id) ?? [],
        steps = Math.round(pathLength(path) / gridSpacing),
        back = Math.min(loosenedBy, (steps - 1) * gridSpacing);
      return { line, path: back > 0 ? pathFrom(path, back) : [] };
    })
    .filter(({ path }) => path.length > 1);
  const ends = cut.map(({ line, path }) => {
    const loose = d.newFreeEnd(path[0]);
    line[idAt(line.from) === id ? 'from' : 'to'] = loose;
    return loose.id;
  });
  cut.forEach(({ line, path }, i) => {
    const corners = router.cleanPoints(path).slice(1, -1);
    if (idAt(line.from) !== ends[i]) corners.reverse();
    const hadCorners = !!line.corners;
    putCorners(line, null);
    // (one the router drew stays so where that runs the same way)
    const now = router.cleanPoints(d.points(line) ?? []).slice(1, -1);
    if (
      hadCorners ||
      now.length !== corners.length ||
      !now.every((q, k) => isSamePoint(q, corners[k]))
    )
      putCorners(line, corners);
  });
  return ends;
}

/* Removes the boxes, junctions and lines with these ids. What becomes of their other lines is
   behavior.onRemove's: 'join', what a box joined stays joined (takeOut); 'delete', its lines go with
   it; 'keep', they stay, each ending loose where its port was (one between two boxes removed goes). A
   junction's lines go only with 'delete': else they stay, each ending loose a little way from it
   (loosenFrom), or, with 'join' and all but two removed too, become one. A junction left with two
   lines that look alike is one no longer: they become one line, whatever the behavior. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {string[]} ids @param {string[]} lineIds */
function remove(d, routes, ids, lineIds) {
  const removed = new Set(ids),
    lines = new Set(lineIds),
    { onRemove } = d.behavior,
    boxes = ids.filter(id => d.box(id)),
    junctions = ids.filter(id => d.lineEndsAt(id).length >= 2 && d.junction(id)),
    /** @type {string[]} */
    looseEnds = [];
  if (onRemove === 'join') {
    // A line goes anyway when it is removed, or runs to something removed with no other line (a box
    // removed with the junction it hangs from). Each joins its other lines, one after another, so a run
    // joins up.
    const goesAway = (/** @type {string} */ id) => (/** @type {DiagramLine} */ line) => {
      if (lines.has(line.id)) return true;
      const far = idAt(farEnd(line, id));
      return far !== id && removed.has(far) && d.linksAt(far).length === 1;
    };
    for (const id of boxes) takeOut(d, id, goesAway(id));
    for (const id of junctions)
      if (d.linksAt(id).filter(line => !goesAway(id)(line)).length === 2)
        takeOut(d, id, goesAway(id));
  } else if (onRemove === 'keep') {
    // A line with one end on a box removed, or both on the same one, ends loose there, at its port.
    for (const line of d.lines) {
      const [fromGone, toGone] = [line.from, line.to].map(
          end => boxes.find(id => id === idAt(end)) ?? null
        ),
        gone = fromGone ?? toGone;
      if (lines.has(line.id) || !gone || (fromGone && toGone && fromGone !== toGone)) continue;
      for (const side of SIDES) {
        if (idAt(line[side]) !== gone) continue;
        const loose = d.newFreeEnd(d.at(line[side]));
        looseEnds.push(loose.id);
        line[side] = loose;
      }
    }
  }
  if (onRemove !== 'delete')
    for (const id of junctions) {
      const junction = d.junction(id);
      if (junction)
        looseEnds.push(
          ...loosenFrom(
            d,
            junction,
            line => !lines.has(line.id) && (goesRound(line) || !removed.has(idAt(farEnd(line, id))))
          )
        );
    }
  const goes = (/** @type {DiagramLine} */ line) =>
    lines.has(line.id) || SIDES.some(side => removed.has(idAt(line[side])));
  // The junctions left in the diagram that lose a line here
  const losing = new Set(
    d
      .links()
      .filter(goes)
      .flatMap(line => [idAt(line.from), idAt(line.to)])
      .filter(id => !removed.has(id))
  );
  d.boxes = d.boxes.filter(({ id }) => !removed.has(id));
  d.junctions = d.junctions.filter(({ id }) => !removed.has(id));
  d.keepLinks(line => !goes(line));
  for (const id of losing)
    if (d.junction(id) && d.linksAt(id).length === 2) takeOut(d, id, () => false);
  connect(d, routes, looseEnds);
}

export const diagramConnecting = { connect, connectLoose, remove, touchedBy };
