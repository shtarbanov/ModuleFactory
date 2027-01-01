/* Moving boxes a grid step at a time, like pucks on a table (diagramEditor.js): one that touches
   another pushes it on, and that one what it touches. What was pushed goes back as far as it can as
   the way is clear again, up to where it was when the move began. A turn is a move too (turn), and so
   is putting something down (pushOut): what the boxes are then in is pushed out of them. The lines and
   junctions that go along are in diagramMovedLines.js. */
// @ts-check
import { diagramModel } from './diagramModel.js';
import { diagramMovedLines } from './diagramMovedLines.js';
/** @import { DiagramArea, DiagramBox, DiagramPoint, EditedDiagram, OpenDiagram } from './diagramModel.js' */
/** @import { DiagramBefore, DiagramTurn, Shift } from './diagramMovedLines.js' */
/** @import { DiagramRoutes } from './diagramRoutes.js' */

const { farEnd, idAt, isFreeEnd, isSamePoint, wayAlong } = diagramModel;

/** How a move goes: whether it pushes others; whether what it moves was nowhere before (just added,
 * or carried here over the others), so that what it is in already is in its way too; and the ids of
 * the lines moved themselves, whole.
 * @typedef {{ pushes: boolean, areNew: boolean, lineIds: string[] }} DiagramMoveOptions */
/** A move under way, of what has the `ids`, turned (`shift.turn`), if it is, and now by `shift` from
 * where it started: the diagram as it is now (`d`, put so only where its lines matter: isPut) and as it
 * was (`before`); the boxes' shapes there; how far each thing pushed is from its place (`pushed`); the
 * ids of the junctions that went `along` and of what is `turned`; and the pairs of boxes in each
 * other at the start, which are not in each other's way (isPairFree).
 * @typedef {{ d: OpenDiagram, routes: DiagramRoutes, ids: string[], pushes: boolean, shift: Shift,
 *   before: DiagramBefore, shapes: Map<string, DiagramArea[]>, pushed: Map<string, DiagramPoint>,
 *   along: Set<string>, turned: string[], isPut: boolean,
 *   isPairFree: (a: string, b: string) => boolean }} DiagramMove */
/** A diagram during a move, with the ids of all that the move has moved, and of what it has turned.
 * @typedef {EditedDiagram & { moved: string[], turned: string[] }} MovedDiagram */

const NOWHERE = { x: 0, y: 0 };

/* A box's shape where it is. */
/** @param {DiagramBox} box @returns {DiagramArea[]} */
const shapeOf = ({ x, y, shape }) =>
  shape.map(area => ({ x1: area.x1 + x, y1: area.y1 + y, x2: area.x2 + x, y2: area.y2 + y }));

/* Starts a move in the open diagram `d`. */
/** @param {OpenDiagram} d @param {DiagramRoutes} routes @param {string[]} ids
 *  @param {DiagramMoveOptions} options @returns {DiagramMove} */
function start(d, routes, ids, { pushes, areNew, lineIds }) {
  const shapes = new Map(d.boxes.map(box => [box.id, shapeOf(box)])),
    inPlace = new Map([...shapes].filter(([id]) => !areNew || !ids.includes(id)));
  /** @type {DiagramMove} */
  const move = {
    ...{ d, routes, ids, pushes, shapes, shift: NOWHERE, isPut: true, turned: [] },
    before: diagramMovedLines.snapshotOf(d, lineIds),
    pushed: new Map(),
    along: new Set(),
    isPairFree: (a, b) =>
      areInEachOther(inPlace.get(a) ?? [], inPlace.get(b) ?? [], NOWHERE, d.options.overlapAllowed)
  };
  routeThroughMoved(move);
  return move;
}

/* The ids of all that a move has moved: its own, those pushed away from their places, and the
   junctions that went along. */
/** @param {DiagramMove} move */
const movedIds = move => [...new Set([...move.ids, ...move.pushed.keys(), ...move.along])];

/** @param {DiagramMove} move */
function routeThroughMoved(move) {
  move.d.through = new Set(movedIds(move));
}

/* Puts the diagram as the move has it now, unless it is so already. */
/** @param {DiagramMove} move */
function put(move) {
  if (move.isPut) return;
  move.isPut = true;
  const shifts = /** @type {Map<string, Shift>} */ (new Map(move.pushed));
  for (const id of move.ids) shifts.set(id, move.shift);
  const { along, turned } = diagramMovedLines.putMoved(move.d, move.routes, move.before, shifts);
  for (const id of along) move.along.add(id);
  move.turned = turned;
  routeThroughMoved(move);
}

/* Moves on to (dx, dy) from where it started (whole grid steps), straight there from where it is. */
/** @param {DiagramMove} move @param {number} dx @param {number} dy */
function moveTo(move, dx, dy) {
  const shiftTo = (/** @type {number} */ x, /** @type {number} */ y) => {
    move.shift = { ...move.shift, x, y };
    move.isPut = false;
  };
  if (move.pushes)
    for (const step of stepsBetween(move, move.shift, { x: dx, y: dy })) {
      push(move, step);
      shiftTo(move.shift.x + step.x, move.shift.y + step.y);
      letBack(move);
    }
  shiftTo(dx, dy);
  put(move);
}

/* Turns what a move that is where it started moves (once more, when `turned` holds the turn it has),
   and pushes what it is then in out of it, if it pushes. */
/** @param {DiagramMove} move @param {DiagramTurn} turning */
function turn(move, turning) {
  move.shift = { ...move.shift, turn: turning };
  move.isPut = false;
  put(move);
  for (const box of move.d.boxes)
    if (move.ids.includes(box.id)) move.shapes.set(box.id, shapeOf(box));
  if (move.pushes) pushOut(move);
}

/* Pushes what the boxes of a move are in out of them, each the shortest way; one pushed again (out of
   the way of another, it may come to be in one of them) goes on, never back. */
/** @param {DiagramMove} move */
function pushOut(move) {
  const { gridSpacing } = move.d.options,
    isInOwn = (/** @type {string} */ id, /** @type {DiagramPoint} */ offset) =>
      inTheWay(move, id, offset).some(other => move.ids.includes(other)),
    others = [...move.shapes.keys()].filter(id => !move.ids.includes(id)),
    nextIn = () => others.find(id => isInOwn(id, offsetOf(move, id)));
  // (it ends by itself but for boxes pushing each other to and fro)
  let tries = 3 * others.length;
  for (let id = nextIn(); id && tries; id = nextIn(), tries--) {
    const pushed = offsetOf(move, id),
      // (every way out ends, the shapes being finite)
      waysOut = [
        { x: gridSpacing, y: 0 },
        { x: -gridSpacing, y: 0 },
        { x: 0, y: gridSpacing },
        { x: 0, y: -gridSpacing }
      ]
        .filter(step => step.x * pushed.x + step.y * pushed.y >= 0)
        .map(step => {
          let count = 0,
            at = pushed;
          for (; isInOwn(id, at); count++) at = sum(at, step);
          return { step, count };
        }),
      { step, count } = waysOut.reduce((a, b) => (b.count < a.count ? b : a));
    for (let i = 0; i < count; i++) {
      push(move, step, [id]);
      move.isPut = false;
    }
  }
  put(move);
}

/* The grid steps, each along one axis, that go straight from one offset to another. */
/** @param {DiagramMove} move @param {DiagramPoint} from @param {DiagramPoint} to
 *  @returns {DiagramPoint[]} */
function stepsBetween({ d }, from, to) {
  const { gridSpacing } = d.options,
    across = Math.round((to.x - from.x) / gridSpacing),
    down = Math.round((to.y - from.y) / gridSpacing),
    countX = Math.abs(across),
    countY = Math.abs(down),
    /** @type {DiagramPoint[]} */
    steps = [];
  for (let i = 0, j = 0; i < countX || j < countY;) {
    if (j >= countY || (i < countX && (i + 0.5) * countY <= (j + 0.5) * countX)) {
      steps.push({ x: Math.sign(across) * gridSpacing, y: 0 });
      i++;
    } else {
      steps.push({ x: 0, y: Math.sign(down) * gridSpacing });
      j++;
    }
  }
  return steps;
}

/* How far what has this id is from its place now. */
/** @param {DiagramMove} move @param {string} id @returns {DiagramPoint} */
const offsetOf = (move, id) =>
  move.ids.includes(id) ? move.shift : (move.pushed.get(id) ?? NOWHERE);

/** @type {(a: DiagramPoint, b: DiagramPoint) => DiagramPoint} */
const sum = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });

/* Whether two shapes are in each other, more than `allowed` both ways, the first moved on by
   `offset`. */
/** @param {DiagramArea[]} a @param {DiagramArea[]} b @param {DiagramPoint} offset
 *  @param {number} allowed */
const areInEachOther = (a, b, { x, y }, allowed) =>
  a.some(p =>
    b.some(
      q =>
        Math.min(p.x2 + x, q.x2) - Math.max(p.x1 + x, q.x1) > allowed &&
        Math.min(p.y2 + y, q.y2) - Math.max(p.y1 + y, q.y1) > allowed
    )
  );

/* The ids of the boxes that the one with this id would go into, `offset` from its place. */
/** @param {DiagramMove} move @param {string} id @param {DiagramPoint} offset @returns {string[]} */
function inTheWay(move, id, offset) {
  const shape = move.shapes.get(id),
    { overlapAllowed } = move.d.options;
  if (!shape) return [];
  return [...move.shapes].flatMap(([other, otherShape]) => {
    if (other === id || (move.ids.includes(id) && move.ids.includes(other))) return [];
    const { x, y } = offsetOf(move, other),
      from = { x: offset.x - x, y: offset.y - y };
    return areInEachOther(shape, otherShape, from, overlapAllowed) && !move.isPairFree(id, other)
      ? [other]
      : [];
  });
}

/* Pushes on what a step of the things `first` (the move's own; or others, pushed out of those, which
   stay) would go into, what that would, and so on; and the junctions it slides along their line
   (junctionsPushedBy), with what sits on them. */
/** @param {DiagramMove} move @param {DiagramPoint} step @param {string[]} [first] */
function push(move, step, first = move.ids) {
  const pushers = [...first],
    stepped = new Set(pushers),
    add = (/** @type {string} */ id) => {
      if (stepped.has(id) || move.ids.includes(id)) return;
      stepped.add(id);
      pushers.push(id);
    };
  for (const id of pushers) {
    for (const other of inTheWay(move, id, sum(offsetOf(move, id), step))) add(other);
    for (const junction of junctionsPushedBy(move, id, step, stepped)) {
      add(junction);
      for (const other of sittingOn(move, junction)) add(other);
    }
  }
  for (const id of pushers)
    if (!move.ids.includes(id)) move.pushed.set(id, sum(offsetOf(move, id), step));
}

/* Whether a port of the box with this id, or the junction with it, is now where another junction is. */
/** @param {DiagramMove} move @param {string} id @returns {boolean} */
function isAtJunction(move, id) {
  const place = move.before.places.get(id);
  if (!place) return false;
  const now = sum(place, offsetOf(move, id)),
    ports = Object.values(move.d.box(id)?.ports ?? { itself: NOWHERE });
  return move.before.junctions.some(other => {
    if (other.id === id) return false;
    const at = sum(other, offsetOf(move, other.id));
    return ports.some(port => isSamePoint(at, sum(now, port)));
  });
}

/* The ids of the boxes with a port right at the junction with this id. */
/** @param {DiagramMove} move @param {string} id @returns {string[]} */
const sittingOn = ({ d }, id) =>
  d.linksAt(id).flatMap(line => {
    const far = idAt(farEnd(line, id));
    return d.box(far) && d.hasNoLength(line) ? [far] : [];
  });

/* The ids of the junctions joined to what has this id that a step moves it on past: right at its port
   facing that way, their line going on ahead to something that does not move too. */
/** @param {DiagramMove} move @param {string} id @param {DiagramPoint} step
 *  @param {Set<string>} stepped @returns {string[]} */
function junctionsPushedBy(move, id, step, stepped) {
  if (!isAtJunction(move, id)) return [];
  put(move);
  const { d } = move;
  if (!d.box(id) && !d.isMeeting(id)) return [];
  return d.linksAt(id).flatMap(line => {
    if (!d.hasNoLength(line)) return [];
    const far = idAt(farEnd(line, id));
    if (!d.isMeeting(far) || stepped.has(far)) return [];
    if (d.box(id)) {
      const facing = d.facing(farEnd(line, far));
      if (!facing || facing.x * step.x + facing.y * step.y <= 0) return [];
    }
    return goesOnAlong(move, far, step, stepped, id) ? [far] : [];
  });
}

/* Whether the junction with this id, that what has the id `pusher` is right at, goes on with it: a line
   leaves it the way of the step, or something else right at it is moving too. */
/** @param {DiagramMove} move @param {string} id @param {DiagramPoint} step
 *  @param {Set<string>} stepped @param {string} pusher */
const goesOnAlong = ({ d }, id, step, stepped, pusher) =>
  d.linksAt(id).some(line => {
    const far = idAt(farEnd(line, id));
    if (stepped.has(far)) return far !== pusher && d.hasNoLength(line);
    const points = d.pointsFrom(line, id) ?? [],
      way = points.length ? wayAlong(points) : null;
    return !!way && way.x * step.x + way.y * step.y > 0;
  });

/* Lets what was pushed go back toward its place: all of it when the move is back where it started;
   else each box whose way there the move's own leave clear; and the others a step at a time, as far
   as nothing is in their way. */
/** @param {DiagramMove} move */
function letBack(move) {
  const { d } = move;
  if (!move.pushed.size) return;
  if (!move.shift.x && !move.shift.y) {
    move.pushed.clear();
    return;
  }
  if ([...move.pushed.keys()].some(d.junction)) put(move);
  for (const id of goingStraightBack(move)) move.pushed.delete(id);
  const { gridSpacing } = d.options;
  for (let went = true; went;) {
    went = false;
    for (const [id, offset] of [...move.pushed]) {
      if (!move.pushed.has(id) || sitsOnPushed(move, id)) continue;
      const together = d.junction(id)
        ? [id, ...sittingOn(move, id).filter(each => goesWith(move, each, id))]
        : [id];
      for (const step of [
        { x: -Math.sign(offset.x) * gridSpacing, y: 0 },
        { x: 0, y: -Math.sign(offset.y) * gridSpacing }
      ]) {
        if ((!step.x && !step.y) || !canGo(move, together, step)) continue;
        for (const each of together) {
          const to = sum(offsetOf(move, each), step);
          if (to.x || to.y) move.pushed.set(each, to);
          else move.pushed.delete(each);
        }
        move.isPut = false;
        went = true;
        break;
      }
    }
  }
}

/* The ids of the boxes pushed that can all be back at their places at once: with a way there, across
   and down or down and across, that the move's own boxes are not in, and none of those that stay
   pushed there. */
/** @param {DiagramMove} move @returns {Set<string>} */
function goingStraightBack(move) {
  const isClear = (/** @type {string} */ id, /** @type {DiagramPoint} */ offset) =>
      !inTheWay(move, id, offset).some(other => move.ids.includes(other)),
    hasClearWay = (/** @type {string} */ id, /** @type {DiagramPoint} */ { x, y }) => {
      const isWayClear = (/** @type {DiagramPoint} */ corner) => {
        let at = { x, y };
        return [...stepsBetween(move, at, corner), ...stepsBetween(move, corner, NOWHERE)].every(
          step => {
            at = sum(at, step);
            return isClear(id, at);
          }
        );
      };
      return isWayClear({ x, y: 0 }) || isWayClear({ x: 0, y });
    },
    back = new Set(
      [...move.pushed]
        .filter(([id, at]) => !move.d.junction(id) && hasClearWay(id, at))
        .map(([id]) => id)
    );
  // (those left where they were pushed may be at another's place)
  for (let fewer = true; fewer;) {
    fewer = false;
    for (const id of back)
      if (
        sitsOnPushed(move, id) ||
        inTheWay(move, id, NOWHERE).some(other => move.pushed.has(other) && !back.has(other))
      ) {
        back.delete(id);
        fewer = true;
      }
  }
  return back;
}

/* Whether two things pushed are as far from their places. */
/** @param {DiagramMove} move @param {string} a @param {string} b */
const goesWith = (move, a, b) => {
  const one = move.pushed.get(a),
    other = move.pushed.get(b);
  return !!one && !!other && one.x === other.x && one.y === other.y;
};

/* Whether the box with this id sits on a junction pushed with it: it goes back with that. */
/** @param {DiagramMove} move @param {string} id */
const sitsOnPushed = (move, id) =>
  !move.d.junction(id) &&
  move.d.linksAt(id).some(line => {
    const far = idAt(farEnd(line, id));
    return move.d.hasNoLength(line) && !!move.d.junction(far) && goesWith(move, id, far);
  });

/* The ports joined to the junction with this id, straight or through junctions only lent to the lines
   for the move, each with where it is now and the way it faces. */
/** @param {DiagramMove} move @param {string} id @param {Set<string>} [seen]
 *  @returns {{ at: DiagramPoint, facing: DiagramPoint }[]} */
function portsJoinedTo(move, id, seen = new Set()) {
  const { d } = move;
  seen.add(id);
  return d.linksAt(id).flatMap(line => {
    const end = farEnd(line, id),
      far = idAt(end);
    if (isFreeEnd(end) || seen.has(far)) return [];
    if (d.junction(far))
      return move.along.has(far) && !move.pushed.has(far) ? portsJoinedTo(move, far, seen) : [];
    const facing = d.facing(end),
      port = d.box(far)?.ports[end[1] ?? ''],
      place = move.before.places.get(far);
    if (!facing || !port || !place) return [];
    return [{ at: sum(sum(place, offsetOf(move, far)), port), facing }];
  });
}

/* Whether these (ids, together) can go a step: no box is in their way, and a junction does not go
   behind a port it is straight out from, nor past a junction beside it. */
/** @param {DiagramMove} move @param {string[]} together @param {DiagramPoint} step */
const canGo = (move, together, step) =>
  together.every(id => {
    const { d, before, pushed } = move,
      offset = sum(offsetOf(move, id), step),
      place = before.places.get(id);
    if (inTheWay(move, id, offset).some(other => !together.includes(other))) return false;
    if (!d.junction(id) || !place) return true;
    const to = sum(place, offset),
      along = (/** @type {DiagramPoint} */ from, /** @type {DiagramPoint} */ way) =>
        Math.abs((to.x - from.x) * way.y - (to.y - from.y) * way.x) < 0.5
          ? (to.x - from.x) * way.x + (to.y - from.y) * way.y
          : 0;
    if (portsJoinedTo(move, id).some(({ at, facing }) => along(at, facing) < -0.5)) return false;
    return [...pushed.keys()].every(other => {
      const from = before.places.get(other);
      if (other === id || !from || !d.junction(other)) return true;
      if (!d.linksAt(id).some(line => idAt(farEnd(line, id)) === other)) return true;
      const way = { x: Math.sign(place.x - from.x), y: Math.sign(place.y - from.y) };
      return along(sum(from, offsetOf(move, other)), way) > -0.5;
    });
  });

/* The diagram as a move has it now. */
/** @param {DiagramMove} move @returns {MovedDiagram} */
const resultOf = move => ({ ...move.d.result(), moved: movedIds(move), turned: move.turned });

export const diagramMoves = { moveTo, pushOut, resultOf, start, turn };
