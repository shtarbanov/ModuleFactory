/* Diagram editor: the one thing a host page uses. The editor has nothing to see; it only does the
   work: given a diagram (boxes with ports, joined by lines) and an action, it gives back the diagram as
   it is after the action. diagramEditor.create(options) makes one. What touches connects: a box
   put down on a line goes into it, a line's end put on a port, a line or another end joins it; where
   three lines meet, or two that look different, there is a junction, and two that look alike are
   one line; a box removed can leave its lines joined; and a box moved pushes those it touches on, its
   lines and junctions going along; and segments of lines dragged, junctions sliding with them. It also says where every line runs, with the
   host's line router. It never changes the diagram it is given, so a page can show what an action
   would lead to, and use that very diagram once it is done. It needs no page (no element, no
   listener). Like every module it is a block: it knows nothing of the page and takes everything as
   inputs, with no defaults.

   A diagram is { boxes, junctions, lines, contacts, through, apart }:
     boxes      [{ id, x, y, outline, reach, shape, ports }]: outline the box as it is now, to tell what is
                inside it, and reach what lines keep clear of, each { x1, y1, x2, y2 }; shape a list of
                such areas, which push others and are pushed by theirs; ports by name,
                each { x, y, direction }, direction the way a line leaves it, { x: 1, y: 0 } (right),
                { x: 0, y: -1 } (up)…, or null. All of these are from the box's place, x and y
     junctions  [{ id, x, y }], the points where lines meet
     lines      [{ id, from, to, corners, looks }] in the order they were drawn: a newer one gives way.
                corners is a list of points to run through, or null for the router to find the way;
                looks is the host's own, and only handed on. An end (from, to) is at a box's port, [box id,
                port name], at a junction, [junction id], or in the open, { id, x, y }
     contacts   lines too, joining ends right at each other: they have no length and are not to be
                drawn, but become lines once those are moved apart
     through    the ids of what lines may run over the ports of: what is being moved
     apart      the ids of what is held over the diagram, which nothing joins by itself
   No two things have the same id, free ends neither.

   options:
     gridSpacing    the grid's spacing, for where lines are joined
     touchDistance  how close an end is to what it touches
     joinDistance   how close to a line's end something has to be to join that end, not the line
     loosenedBy     how far from a junction that is removed its lines end
     overlapAllowed how far two boxes' shapes may be in each other before one pushes the other
     cornerRoom     how far a port that moves keeps its line's first corner ahead of it, and a line runs
                    out of a port before it turns off with a segment dragged
     cornerCost     the length a corner counts for where a moved box's line is joined back to others
     router         a line router (the lineRouter module's create(), or one with the same functions)
     looksAlike(a, b)    whether two lines with these looks can be one line
     joinedLooks(all)    the looks for a contact that stands for lines with these looks
     usualLooks     the looks for a contact that joins two ports
     newId(kind)    a new id, for a 'line', a 'junction' or a 'freeEnd'
   returns:
     linePoints(diagram)  the points each line and contact runs through, a Map by id: null for one that
                    ends at nothing. Kept until asked for a diagram whose lines may run differently
     overlaps(diagram)  every place where the diagram looks connected and is not, as [p, q] points, a
                    stretch, or p and q the same:
                    lines that meet otherwise than crossing, each running straight on, or run over a
                    port, or ends at one place not joined
     lineEnd(diagram, end)  this end as the line router takes it: { x, y, direction, box }
     and the actions, each giving back the diagram after it, with `joined`, the places where it joined
     something; behavior is { reroute, onRemove }: reroute, whether a line that changes is routed anew
     (true) or keeps the path it had, and onRemove as for remove():
     connect(diagram, ids, behavior)  boxes, junctions and free ends with these ids were placed or moved:
                    they connect to what they touch, and so do the lines with corners that went along
     layLine(diagram, lineId, pointsBefore, behavior)  a line was drawn through corners, or dragged or
                    given them: it joins all it runs over and the lines it runs along. pointsBefore:
                    linePoints() of the diagram before, or null
     connectLoose(diagram, behavior)  free ends and unused ports right on something connect to it, as in a
                    diagram just opened
     remove(diagram, ids, lineIds, behavior)  removes boxes, junctions and lines. onRemove says what
                    becomes of a box's other lines: 'join' leaves what it joined joined, 'delete' removes
                    them too, and 'keep' leaves them, ending where the box was
     tidy(diagram)  leaves the lines as the editor keeps them: a junction wherever a port has more lines,
                    and none where only two that look alike meet
     mergeAt(diagram, junctionIds, keptId)  the two lines that meet alone at each of these junctions
                    become one, if they look alike: the one with the id keptId, if it is one of them (or null)
     and a move, made in steps, since what was pushed goes back only as the way clears:
     startMove(diagram, ids, { pushes, areNew, lineIds })  a move of the boxes, junctions and free ends
                    with these ids, and of the lines lineIds whole: whether they push others, and
                    whether they were nowhere before, so that what they are in now is in their way too.
                    The page keeps it and gives it to each of these, which give back the diagram then, with
                    `moved`, the ids of all that moved, and `turned`, of what is turned (then connect() joins
                    what moved, once it is put down):
     moveTo(move, dx, dy)  on to this far from where it started, in whole grid steps
     turn(move, { at, boxes })  turned where it started: at(point) is where a point goes, and boxes the
                    boxes turned, as they are then. A second turn holds the first
     pushOut(move)  what the boxes are in is pushed out of them, the shortest way
     startSegments(diagram, dragged, lineIds)  a drag of segments of lines, across their run: dragged is the one
                    pressed, { lineId, index } (from the line's index-th point to the next), or, with
                    none, { isHorizontal }; with it goes each of the lines lineIds, by its longest
                    segment that runs the same way. The page keeps it, as it does a move: its isHorizontal
                    says which way they run, its segments the lines that move, each by its lineId. Null when none does
     moveSegments(drag, offset)  on to this far across from where it started, in whole grid steps (then layLine()
                    joins each of those lines, once it is let go)
   Every option is required: a missing one is an error naming it. It has no stylesheet. */
// @ts-check
import { diagramConnecting } from './diagramConnecting.js';
import { diagramJunctions } from './diagramJunctions.js';
import { diagramMoves } from './diagramMoves.js';
import { diagramModel } from './diagramModel.js';
import { diagramSegments } from './diagramSegments.js';
import { diagramRoutes } from './diagramRoutes.js';
/** @import { Diagram, DiagramArea, DiagramBehavior, DiagramEnd, DiagramLine, DiagramPoint, EditedDiagram, OpenDiagram } from './diagramModel.js' */
/** @import { LinePoints } from './diagramConnecting.js' */
/** @import { DiagramTurn } from './diagramMovedLines.js' */
/** @import { DiagramMove, DiagramMoveOptions, MovedDiagram } from './diagramMoves.js' */
/** @import { DraggedSegment, SegmentsMove } from './diagramSegments.js' */

/** An end of a line, as the router takes it.
 * @typedef {DiagramPoint & { direction: DiagramPoint | null, box: DiagramArea | null }} RouterEnd */
/** What the editor uses of a line router.
 * @typedef {object} DiagramRouter
 * @property {(lines: { id: string, from: RouterEnd, to: RouterEnd, corners: DiagramPoint[] | null }[],
 *   ports: DiagramPoint[]) => Map<string, DiagramPoint[]>} routeLines
 * @property {(from: RouterEnd, to: RouterEnd) => DiagramPoint[]} route
 * @property {(from: DiagramPoint, corners: DiagramPoint[], to: DiagramPoint) => DiagramPoint[]} throughCorners
 * @property {(points: DiagramPoint[]) => DiagramPoint[]} cleanPoints
 * @property {(points: DiagramPoint[], point: DiagramPoint) => boolean} onPath
 * @property {(lines: DiagramPoint[][]) => DiagramPoint[][]} overlaps */
/** The options (above).
 * @typedef {object} DiagramEditorOptions
 * @property {number} gridSpacing
 * @property {number} touchDistance
 * @property {number} joinDistance
 * @property {number} loosenedBy
 * @property {number} overlapAllowed
 * @property {number} cornerRoom
 * @property {number} cornerCost
 * @property {DiagramRouter} router
 * @property {(a: any, b: any) => boolean} looksAlike
 * @property {(all: any[]) => any} joinedLooks
 * @property {any} usualLooks
 * @property {(kind: 'line' | 'junction' | 'freeEnd') => string} newId */

export const diagramEditor = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A diagram editor needs ' + name);
    };
    if (!options) needs('options');
    for (const name of [
      'gridSpacing',
      'touchDistance',
      'joinDistance',
      'loosenedBy',
      'overlapAllowed',
      'cornerRoom',
      'cornerCost'
    ])
      if (!(Number.isFinite(options[name]) && options[name] > 0)) needs(name);
    for (const name of ['looksAlike', 'joinedLooks', 'newId'])
      if (typeof options[name] !== 'function') needs(name + '()');
    if (typeof options.router?.routeLines !== 'function') needs('router');
    if (options.usualLooks === undefined) needs('usualLooks');
  }

  /** @param {DiagramEditorOptions} options */
  function create(options) {
    checkInputs(options);
    const routes = diagramRoutes.create(options);
    /** @param {Diagram} diagram @param {DiagramBehavior} [behavior] */
    const open = (diagram, behavior) => diagramModel.open(diagram, options, routes, behavior);
    /* The diagram after `work` is done on a copy of it. */
    /** @param {Diagram} diagram @param {DiagramBehavior | undefined} behavior
     *  @param {(d: OpenDiagram) => void} work @returns {EditedDiagram} */
    function after(diagram, behavior, work) {
      const d = open(diagram, behavior);
      work(d);
      return d.result();
    }
    /* The line of `d` with this id. */
    /** @param {OpenDiagram} d @param {string} id @returns {DiagramLine} */
    function lineOf(d, id) {
      const line = d.links().find(link => link.id === id);
      if (!line) throw new Error('The diagram has no line ' + id);
      return line;
    }
    return {
      /** @param {Diagram} diagram @returns {LinePoints} */
      linePoints: diagram => routes.pointsOfAll(open(diagram)),
      /** @param {Diagram} diagram */
      overlaps: diagram => routes.overlaps(open(diagram)),
      /** @param {Diagram} diagram @param {DiagramEnd} end */
      lineEnd: (diagram, end) => routes.routerEnd(open(diagram), end),
      /** @param {Diagram} diagram @param {string[]} ids @param {DiagramBehavior} behavior */
      connect: (diagram, ids, behavior) =>
        after(diagram, behavior, d => diagramConnecting.connect(d, routes, ids)),
      /** @param {Diagram} diagram @param {string} lineId @param {LinePoints | null} pointsBefore
       *  @param {DiagramBehavior} behavior */
      layLine: (diagram, lineId, pointsBefore, behavior) =>
        after(diagram, behavior, d => {
          const line = lineOf(d, lineId);
          diagramConnecting.connect(
            d,
            routes,
            diagramConnecting.touchedBy(d, line),
            line,
            pointsBefore ?? undefined
          );
        }),
      /** @param {Diagram} diagram @param {DiagramBehavior} behavior */
      connectLoose: (diagram, behavior) =>
        after(diagram, behavior, d => diagramConnecting.connectLoose(d, routes)),
      /** @param {Diagram} diagram @param {string[]} ids @param {string[]} lineIds
       *  @param {DiagramBehavior} behavior */
      remove: (diagram, ids, lineIds, behavior) =>
        after(diagram, behavior, d => diagramConnecting.remove(d, routes, ids, lineIds)),
      /** @param {Diagram} diagram */
      tidy: diagram => after(diagram, undefined, d => diagramJunctions.tidy(d, routes)),
      /** @param {Diagram} diagram @param {string[]} junctionIds @param {string | null} keptId */
      mergeAt: (diagram, junctionIds, keptId) =>
        after(diagram, undefined, d => {
          for (const id of junctionIds) {
            const junction = d.junction(id);
            if (junction)
              diagramJunctions.mergeAt(
                d,
                junction,
                d.links().find(link => link.id === keptId)
              );
          }
        }),
      /** @param {Diagram} diagram @param {string[]} ids @param {DiagramMoveOptions} how
       *  @returns {DiagramMove} */
      startMove: (diagram, ids, how) => diagramMoves.start(open(diagram), routes, ids, how),
      /** @param {DiagramMove} move @param {number} dx @param {number} dy @returns {MovedDiagram} */
      moveTo(move, dx, dy) {
        diagramMoves.moveTo(move, dx, dy);
        return diagramMoves.resultOf(move);
      },
      /** @param {DiagramMove} move @param {DiagramTurn} turning @returns {MovedDiagram} */
      turn(move, turning) {
        diagramMoves.turn(move, turning);
        return diagramMoves.resultOf(move);
      },
      /** @param {DiagramMove} move @returns {MovedDiagram} */
      pushOut(move) {
        diagramMoves.pushOut(move);
        return diagramMoves.resultOf(move);
      },
      /** @param {Diagram} diagram @param {DraggedSegment} dragged @param {string[]} lineIds
       *  @returns {SegmentsMove | null} */
      startSegments: (diagram, dragged, lineIds) =>
        diagramSegments.start(open(diagram), dragged, lineIds),
      /** @param {SegmentsMove} drag @param {number} offset @returns {EditedDiagram} */
      moveSegments: (drag, offset) => diagramSegments.moveTo(drag, offset)
    };
  }
  return { create };
})();
