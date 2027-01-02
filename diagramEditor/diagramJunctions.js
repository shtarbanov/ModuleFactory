/* The junctions of a diagram (diagramEditor.js): the points where three or more lines meet, or two that
   look different (two alike become one line). Splitting a line at a place, making two lines one,
   and the diagram's lines and junctions left as they are kept after an action (tidy). */
// @ts-check
import { diagramModel } from './diagramModel.js';
/** @import { DiagramEnd, DiagramFixedEnd, DiagramJunction, DiagramLine, DiagramPoint, OpenDiagram, PlaceOnLine } from './diagramModel.js' */
/** @import { DiagramRoutes } from './diagramRoutes.js' */

const { SIDES, copyOfEnd, farEnd, goesRound, idAt, isFreeEnd, isSameEnd, isSamePoint, putCorners } =
  diagramModel;

/* Whether the ends `a` and `b`, at one place, are connected right there: by contacts. */
/** @param {OpenDiagram} d @param {DiagramEnd} a @param {DiagramEnd} b */
const areJoinedThere = (d, a, b) =>
  d.endsJoinedTo(a, d.links().filter(d.hasNoLength)).some(end => isSameEnd(end, b));

/* The line or contact joining the ends `a` and `b`, either way round. */
/** @param {OpenDiagram} d @param {DiagramEnd} a @param {DiagramEnd} b */
const linkBetween = (d, a, b) =>
  d
    .links()
    .find(
      ({ from, to }) =>
        (isSameEnd(from, a) && isSameEnd(to, b)) || (isSameEnd(from, b) && isSameEnd(to, a))
    );

/* Whether these lines look alike; a contact, which nobody sees, looks as any does. */
/** @param {OpenDiagram} d @param {DiagramLine[]} lines */
function lookAlike(d, lines) {
  const [first, ...others] = lines.filter(line => !d.hasNoLength(line));
  return others.every(line => d.options.looksAlike(first.looks, line.looks));
}

/* The port a junction is right on; null for one out on the lines. */
/** @param {OpenDiagram} d @param {string} id */
function portAtJunction(d, id) {
  for (const line of d.linksAt(id)) {
    const far = farEnd(line, id);
    if (d.isAtPort(far) && d.hasNoLength(line)) return far;
  }
  return null;
}

/* Puts each link where it belongs, after ends came together or went apart: what joins two right at
   each other is a contact, and the rest are lines. */
/** @param {OpenDiagram} d */
function sortLinks(d) {
  const all = d.links();
  d.lines = all.filter(link => !d.hasNoLength(link));
  d.contacts = all.filter(d.hasNoLength);
  for (const contact of d.contacts) contact.corners = null;
}

/* Drops the contacts from an end to itself, and those joining two ends another joins: what is left over
   when ends come together. A line that can be seen is never dropped. */
/** @param {OpenDiagram} d */
function dropRedundantContacts(d) {
  const seen = new Set();
  d.keepLinks(line => {
    // (a free end is one line's alone)
    if (!d.hasNoLength(line) || d.freeEnds([line]).length) return true;
    const names = [line.from, line.to].map(String).sort(),
      key = names.join('|');
    if (names[0] === names[1] || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* Makes a junction wherever a port has two lines or more: a point there, joined to the port by a
   contact, that the lines end at instead. When the port already touches a junction, that one takes
   them. */
/** @param {OpenDiagram} d */
function makeJunctions(d) {
  for (const box of d.boxes)
    for (const end of d.endsOf(box.id)) {
      const lines = d.linksAtEnd(end);
      if (lines.length < 2 && !lines.some(goesRound)) continue;
      const there = lines.find(line => d.hasNoLength(line) && d.isAtJunction(farEnd(line, box.id))),
        junction = there
          ? /** @type {DiagramFixedEnd} (a junction) */ (farEnd(there, box.id))
          : d.addJunction(d.at(end));
      if (!there)
        d.contacts.push({
          id: d.options.newId('line'),
          from: copyOfEnd(end),
          to: junction,
          corners: null,
          looks: d.options.joinedLooks(lines.map(line => line.looks))
        });
      for (const line of lines)
        if (line !== there)
          for (const side of SIDES)
            if (isSameEnd(line[side], end)) line[side] = copyOfEnd(junction);
    }
  dropRedundantContacts(d);
}

/* Ends the lines that end at `end` at `stays` instead. */
/** @param {OpenDiagram} d @param {DiagramEnd} end @param {DiagramFixedEnd} stays */
function endLinesAt(d, end, stays) {
  for (const line of d.linksAtEnd(end))
    for (const side of SIDES) if (isSameEnd(line[side], end)) line[side] = copyOfEnd(stays);
}

/* Makes the junctions at `a` and `b`, at one place, one: the one with more lines takes the other's. */
/** @param {OpenDiagram} d @param {DiagramFixedEnd} a @param {DiagramFixedEnd} b */
function joinJunctions(d, a, b) {
  const [goes, stays] = d.linksAtEnd(a).length > d.linksAtEnd(b).length ? [b, a] : [a, b];
  endLinesAt(d, goes, stays);
  d.junctions = d.junctions.filter(({ id }) => id !== goes[0]);
}

/* One junction at a place: two that a contact joins become one. */
/** @param {OpenDiagram} d */
function joinTouchingJunctions(d) {
  for (const { from, to } of [...d.contacts])
    if (!isFreeEnd(from) && !isFreeEnd(to) && from[0] !== to[0])
      if (d.isAtJunction(from) && d.isAtJunction(to)) joinJunctions(d, from, to);
  dropRedundantContacts(d);
}

/* Splits `line` at a place on it: it ends at `end` (what is there), and a new line like it,
   returned, goes on from there. Each keeps its part of the line's shape. */
/** @param {OpenDiagram} d @param {DiagramLine} line @param {PlaceOnLine} place
 *  @param {DiagramFixedEnd} end @param {string} [pieceId] @returns {DiagramLine} */
function split(d, line, { at, points, segment }, end, pieceId = d.options.newId('line')) {
  const piece = { ...line, id: pieceId, from: copyOfEnd(end), to: line.to },
    before = points.slice(1, segment),
    after = points.slice(segment, -1);
  // (no corner right at the split)
  while (before.length && isSamePoint(before[before.length - 1], at)) before.pop();
  while (after.length && isSamePoint(after[0], at)) after.shift();
  line.to = copyOfEnd(end);
  putCorners(line, before);
  putCorners(piece, after);
  d.lines.splice(d.lines.indexOf(line) + 1, 0, piece);
  return piece;
}

/* Makes two lines that meet at what has the id `at` one, from the far end of the first to the far end of
   the second, in the shape they are drawn in, through the point `through` between its ports (null when
   they meet at one point); left to the router when neither had corners and one is a contact. It
   is the first, or the one that is a line. Returned, or null, changing nothing, when the two look
   different or one goes round to `at` itself. Two that run between the same two ends become one that
   goes round. */
/** @param {OpenDiagram} d @param {DiagramLine} first @param {DiagramLine} second @param {string} at
 *  @param {DiagramPoint | null} through @returns {DiagramLine | null} */
function joinLines(d, first, second, at, through) {
  const a = farEnd(first, at),
    b = farEnd(second, at);
  if (!lookAlike(d, [first, second])) return null;
  if (idAt(a) === at || idAt(b) === at) return null;
  const before = d.pointsFrom(first, at),
    after = d.pointsFrom(second, at);
  if (!before || !after) return null;
  const points = d.options.router.cleanPoints([
    ...before.reverse(),
    ...(through ? [through] : []),
    ...after
  ]);
  if (isSameEnd(a, b) && points.length < 4) return null;
  const touches = d.hasNoLength(first) || d.hasNoLength(second),
    [kept, gone] = d.hasNoLength(first) ? [second, first] : [first, second];
  kept.from = a;
  kept.to = b;
  putCorners(kept, touches && !first.corners && !second.corners ? null : points.slice(1, -1));
  d.keepLinks(line => line !== gone);
  return kept;
}

/* Two lines meeting at `junction` alone become one line, with the point an ordinary corner: `kept`, when
   it is one of them. Returns whether they did (joinLines: not when they look different). */
/** @param {OpenDiagram} d @param {DiagramJunction} junction @param {DiagramLine} [kept] */
function mergeAt(d, junction, kept) {
  const lines = d.linksAt(junction.id);
  if (lines[1] === kept) lines.reverse();
  if (lines.length !== 2 || !joinLines(d, lines[0], lines[1], junction.id, null)) return false;
  d.junctions = d.junctions.filter(other => other !== junction);
  return true;
}

/* Opens up a line that goes round and runs back over itself, as one closed by dragging an end back to
   the other does: it goes to its farthest corner one way and back another, each way as a line of its own
   is routed. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {DiagramLine} line */
function openUp(d, routes, line) {
  // (cleaned, one that only goes out and back would be nothing)
  const points = d.points(line) ?? [],
    at = points[0];
  if (points.length < 2 || !routes.runsOverItself(points)) return;
  const away = points.map(q => Math.abs(q.x - at.x) + Math.abs(q.y - at.y)),
    segment = away.indexOf(Math.max(...away)),
    end = d.addJunction(points[segment]),
    back = split(d, line, { at: points[segment], points, segment }, end);
  for (const each of [line, back]) putCorners(each, null);
  mergeAt(d, /** @type {DiagramJunction} (just added) */ (d.junction(end[0])), line);
}

/* A junction only one line ends at is none: the line has a free end there. One without lines goes. */
/** @param {OpenDiagram} d */
function freeLoneJunctions(d) {
  for (const junction of d.junctions) {
    const [lineEnd, ...others] = d.lineEndsAt(junction.id);
    if (others.length) continue;
    if (lineEnd) lineEnd.line[lineEnd.side] = d.newFreeEnd(junction);
    d.junctions = d.junctions.filter(other => other !== junction);
  }
}

/* Leaves the diagram's lines as they are kept, after an action: no contact twice, nor from an end to
   itself; lines at one port meeting at a junction there, one at each place; two lines left at a
   junction one line when they look alike, one that goes round open (openUp); and no junction without
   a line, or with one that only touches a port. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes */
function tidy(d, routes) {
  dropRedundantContacts(d);
  makeJunctions(d);
  joinTouchingJunctions(d);
  // (what goes may leave others with nothing to keep them apart)
  const count = () => d.links().length + d.junctions.length;
  for (let before = Infinity; count() < before;) {
    before = count();
    for (const junction of d.junctions) mergeAt(d, junction);
    freeLoneJunctions(d);
    d.keepLinks(line => !d.hasNoLength(line) || !d.freeEnds([line]).length);
    dropRedundantContacts(d);
  }
  sortLinks(d);
  for (const line of d.lines.filter(goesRound)) openUp(d, routes, line);
}

export const diagramJunctions = {
  areJoinedThere,
  endLinesAt,
  joinJunctions,
  joinLines,
  linkBetween,
  lookAlike,
  mergeAt,
  portAtJunction,
  sortLinks,
  split,
  tidy
};
