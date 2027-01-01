/* Segments of lines being dragged across their run (diagramEditor.js): the line turns where a segment
   leaves the rest of it, and what its ends are at goes with it as far as it can: a free end any
   way, a junction out on the lines along the line that runs the way the segment goes. Each step is worked
   out from how things were at the start. */
// @ts-check
import { diagramJunctions } from './diagramJunctions.js';
import { diagramModel } from './diagramModel.js';
/** @import { DiagramEnd, DiagramLine, DiagramPoint, EditedDiagram, OpenDiagram } from './diagramModel.js' */

const { copyOfEnd, farEnd, idAt, isFreeEnd } = diagramModel;

/** What is dragged: segment `index` of a line (from its index-th point to the next), or, with none
 * pressed, only the way the segments run.
 * @typedef {{ lineId: string, index: number } | { isHorizontal: boolean }} DraggedSegment */
/** How far a junction slides one way along with a segment, and whether something is in the way beyond that.
 * @typedef {{ slides: number, blocked: boolean }} SlideWay */
/** The end of a line beside a segment: whether what is there goes with it (`goes`: a junction or the free
 * end), where it was, and how far, by the way the segment goes (back, up or left; on, down or right).
 * @typedef {DiagramPoint & { end: DiagramEnd, goes: boolean, back: SlideWay, on: SlideWay }} SegmentEnd */
/** A segment that moves: its line, the line's points at the start, with its ends doubled where the segment
 * touches them, which of those the segment starts at, and what its two ends do (null for one that
 * is not beside the line's end).
 * @typedef {{ lineId: string, index: number, pointsAtStart: DiagramPoint[],
 *   first: SegmentEnd | null, last: SegmentEnd | null }} MovedSegment */
/** A drag of segments under way, all across the same way, in the diagram `d`, whose junctions and lines
 * were those `atStart`.
 * @typedef {{ d: OpenDiagram, isHorizontal: boolean, segments: MovedSegment[],
 *   atStart: Pick<OpenDiagram, 'junctions' | 'lines' | 'contacts'> }} SegmentsMove */

/* A copy of a line that shares no place with it. */
/** @param {DiagramLine} line @returns {DiagramLine} */
const copyOf = line => ({ ...line, from: copyOfEnd(line.from), to: copyOfEnd(line.to) });
/** @param {DiagramPoint[]} points @param {number} index */
const runsAcross = (points, index) => Math.abs(points[index].y - points[index + 1].y) < 0.5;

/* Starts moving the segment `dragged`, if one is pressed, and with it each of the lines `lineIds`, by its
   longest segment that runs the same way (one with none stays). Null when there is none to move. */
/** @param {OpenDiagram} d @param {DraggedSegment} dragged @param {string[]} lineIds
 *  @returns {SegmentsMove | null} */
function start(d, dragged, lineIds) {
  const lineWith = (/** @type {string} */ id) => d.links().find(line => line.id === id),
    /** @type {MovedSegment[]} */
    segments = [];
  let isHorizontal = 'isHorizontal' in dragged && dragged.isHorizontal;
  if ('lineId' in dragged) {
    const line = lineWith(dragged.lineId),
      points = line && d.points(line);
    if (!line || !points) return null;
    isHorizontal = runsAcross(points, dragged.index);
    segments.push(movedSegment(d, line, points, dragged.index));
  }
  for (const id of lineIds) {
    const line = lineWith(id),
      points = d.options.router.cleanPoints((line && d.points(line)) ?? []),
      longest = longestSegment(points, isHorizontal);
    if (line && longest !== null) segments.push(movedSegment(d, line, points, longest));
  }
  if (!segments.length) return null;
  const { junctions, lines, contacts } = d;
  return { d, isHorizontal, segments, atStart: { junctions, lines, contacts } };
}

/* The index of the longest segment that runs across (`isHorizontal`) or up and down in a line's points;
   null when it has none. */
/** @param {DiagramPoint[]} points @param {boolean} isHorizontal @returns {number | null} */
function longestSegment(points, isHorizontal) {
  /** @type {number | null} */
  let longest = null,
    length = 0.5;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = Math.abs(points[i + 1].x - points[i].x),
      dy = Math.abs(points[i + 1].y - points[i].y);
    if (dx > dy !== isHorizontal || Math.max(dx, dy) <= length) continue;
    longest = i;
    length = Math.max(dx, dy);
  }
  return longest;
}

/* Segment `index` of a line, whose points now are `points`, as it is to move. */
/** @param {OpenDiagram} d @param {DiagramLine} line @param {DiagramPoint[]} points @param {number} index
 *  @returns {MovedSegment} */
function movedSegment(d, line, points, index) {
  const isHorizontal = runsAcross(points, index),
    touchesFirst = index === 0,
    touchesLast = index + 1 === points.length - 1,
    // where nothing runs across to it, at an end of the line or where the line runs back along itself, it
    // gets a corner, so that what is there stays
    needsCorner = (/** @type {number} */ beside) =>
      !points[beside] || !points[beside + 1] || runsAcross(points, beside) === isHorizontal,
    copyOfPoint = (/** @type {DiagramPoint} */ { x, y }) => ({ x, y }),
    upTo = points.slice(0, index + 1).map(copyOfPoint),
    after = points.slice(index + 1).map(copyOfPoint);
  if (needsCorner(index - 1)) upTo.push(copyOfPoint(points[index]));
  if (needsCorner(index + 1)) after.unshift(copyOfPoint(points[index + 1]));
  const pointsAtStart = [...upTo, ...after];
  index = upTo.length - 1;
  return {
    lineId: line.id,
    index,
    pointsAtStart,
    first: index === 1 ? segmentEnd(d, line, line.from, isHorizontal, touchesFirst) : null,
    last:
      index + 1 === pointsAtStart.length - 2
        ? segmentEnd(d, line, line.to, isHorizontal, touchesLast)
        : null
  };
}

/* What the end of a line at `end` does as the segment beside it moves. A free end the segment reaches
   (`touches`) goes with it, any way. A junction out on the lines slides along the line that runs the
   way the segment goes, as far as that line's first corner, or a grid step before what it runs
   straight to. A junction on a port, and a port, stay. */
/** @param {OpenDiagram} d @param {DiagramLine} line @param {DiagramEnd} end @param {boolean} isHorizontal
 *  @param {boolean} touches @returns {SegmentEnd | null} */
function segmentEnd(d, line, end, isHorizontal, touches) {
  const place = d.placeOf(end);
  if (!place) return null;
  const { x, y } = place;
  if (isFreeEnd(end)) {
    const way = { slides: touches ? Infinity : 0, blocked: false };
    return { end, goes: touches, x, y, back: way, on: way };
  }
  const axis = isHorizontal ? 'y' : 'x',
    facing = d.facing(end),
    // a port the segment runs straight out of: the line leaves it so before it turns
    leavesPort = touches && !!facing && Math.abs(facing[axis]) < 0.5,
    back = { slides: 0, blocked: leavesPort },
    on = { slides: 0, blocked: leavesPort },
    id = idAt(end),
    goes = d.isMeeting(id),
    isOnPort = goes && !!diagramJunctions.portAtJunction(d, id),
    { gridSpacing, router } = d.options;
  for (const other of goes ? d.linksAt(id) : []) {
    if (other === line) continue;
    if (d.hasNoLength(other)) {
      // (the box is where its port faces away from)
      const way = d.facing(farEnd(other, id))?.[axis] ?? 0;
      if (way > 0.5) back.blocked = true;
      if (way < -0.5) on.blocked = true;
      continue;
    }
    const points = router.cleanPoints(d.pointsFrom(other, id) ?? []);
    if (points.length < 2) continue;
    const length = points[1][axis] - points[0][axis];
    if (Math.abs(length) < 0.5) continue;
    const side = length < 0 ? back : on,
      runsToEnd = points.length === 2;
    if (isOnPort || runsToEnd) side.blocked = true;
    if (!isOnPort)
      side.slides = runsToEnd
        ? Math.max(0, Math.ceil(Math.abs(length) / gridSpacing - 1) * gridSpacing)
        : Math.abs(length);
  }
  return { end, goes, x, y, back, on };
}

/* Puts the segments `offset` across their run from where they started (whole grid steps). */
/** @param {SegmentsMove} move @param {number} offset @returns {EditedDiagram} */
function moveTo({ d, isHorizontal, segments, atStart }, offset) {
  d.junctions = atStart.junctions.map(junction => ({ ...junction }));
  d.lines = atStart.lines.map(copyOf);
  d.contacts = atStart.contacts.map(copyOf);
  for (const segment of segments) putSegment(d, segment, isHorizontal, offset);
  return d.result();
}

/** @param {OpenDiagram} d @param {MovedSegment} segment @param {boolean} isHorizontal
 *  @param {number} offset */
function putSegment(d, { lineId, index, pointsAtStart, first, last }, isHorizontal, offset) {
  const line = /** @type {DiagramLine} (it was there at the start) */ (
      d.links().find(({ id }) => id === lineId)
    ),
    points = pointsAtStart.map(q => ({ ...q })),
    { cornerRoom } = d.options,
    axis = isHorizontal ? 'y' : 'x',
    along = isHorizontal ? 'x' : 'y',
    place = points[index][axis] + offset,
    way = Math.sign(points[index + 1][along] - points[index][along]),
    hasRoom = Math.abs(points[index + 1][along] - points[index][along]) > 2 * cornerRoom;
  points[index][axis] = place;
  points[index + 1][axis] = place;
  /* Slides what is at an end; the corners the line needs there when something is in the way, running
     out `outward` (1 or -1) before it turns. */
  const cornersAt = (/** @type {SegmentEnd | null} */ beside, /** @type {number} */ outward) => {
    if (!beside) return null;
    const { end, goes, back, on } = beside,
      gap = place - beside[axis],
      { slides, blocked } = gap < 0 ? back : on,
      slid = Math.min(Math.abs(gap), slides),
      endPlace = beside[axis] + Math.sign(gap) * slid,
      there = isFreeEnd(end)
        ? [line.from, line.to].filter(isFreeEnd).find(({ id }) => id === end.id)
        : d.junction(idAt(end));
    if (goes && there && (back.slides || on.slides)) there[axis] = endPlace;
    if (!blocked || !hasRoom || Math.abs(gap) - slid < 0.5) return null;
    const out = { x: beside.x, y: beside.y };
    out[along] += outward * cornerRoom;
    return [
      { ...out, [axis]: endPlace },
      { ...out, [axis]: place }
    ];
  };
  const atLast = cornersAt(last, -way),
    atFirst = cornersAt(first, way);
  if (atLast) points.splice(index + 1, 1, atLast[1], atLast[0]);
  if (atFirst) points.splice(index, 1, ...atFirst);
  line.corners = points.slice(1, -1);
}

export const diagramSegments = { moveTo, start };
