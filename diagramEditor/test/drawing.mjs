/* A drawing for the diagram editor's tests: boxes of a few kinds, joined by lines, edited as a page
   would with the editor and a line router, each edit giving the next diagram. It only keeps the
   diagram and hands it on; all that connects, moves and runs anywhere is the editor's work. Boxes
   are known by the names given them; a line's end is written 'P out' (a box and its port) or [x, y]. */
import { lineRouter } from '../../lineRouter/lineRouter.js';
import { diagramEditor } from '../diagramEditor.js';

const GRID = 10;
/* Each kind of box: its outline (left, top, right, bottom), from its place, and its ports, [x, y] and
   the way a line leaves each; `reach`, what lines keep clear of, when that is more. */
const KINDS = {
  pump: { outline: [-30, -22, 30, 22], ports: { in: [-30, 0, -1, 0], out: [30, 0, 1, 0] } },
  syringe: { outline: [-55, -15, 30, 15], ports: { out: [30, 0, 1, 0] } },
  valve: { outline: [-20, -18, 20, 10], ports: { a: [20, 0, 1, 0], p: [-20, 0, -1, 0] } },
  // (two ports side by side)
  threeWay: {
    outline: [-20, -58, 20, 32],
    reach: [-20, -58, 20, 50],
    ports: { a: [20, 0, 1, 0], p: [-20, 0, -1, 0], r: [-20, 10, -1, 0] }
  },
  check: { outline: [-20, -10, 20, 10], ports: { in: [-20, 0, -1, 0], out: [20, 0, 1, 0] } },
  throttle: { outline: [-20, -16, 20, 16], ports: { a: [20, 0, 1, 0], p: [-20, 0, -1, 0] } },
  meter: { outline: [-20, -14, 20, 14], ports: { in: [-20, 0, -1, 0], out: [20, 0, 1, 0] } },
  // (three ports on top)
  tank: {
    outline: [-30, -12, 30, 22],
    ports: { c: [0, -10, 0, -1], l: [-20, -10, 0, -1], r: [20, -10, 0, -1] }
  },
  // one port: on top of what it sits on, or at its left
  gauge: { outline: [-14, -24, 14, 20], ports: { p: [0, 20, 0, 1] } },
  chamber: { outline: [-14, -26, 14, 30], ports: { p: [0, 30, 0, 1] } },
  bender: { outline: [-30, -14, 42, 40], ports: { p: [-30, 0, -1, 0] } },
  bellows: { outline: [-30, -12, 52, 12], ports: { p: [-30, 0, -1, 0] } },
  ring: { outline: [-30, -19, 27, 19], ports: { p: [-30, 0, -1, 0] } }
};
/* How far a port's stub reaches into its box, and half its thickness. */
const STUB = 10,
  HALF_STUB = 3;

/* A point of a box's own drawing, mirrored and turned. */
function turnedPoint(x, y, { rotation, flip }) {
  if (flip) x = -x;
  const [across, down] = [
    [x, y],
    [-y, x],
    [-x, -y],
    [y, -x]
  ][rotation / 90];
  return { x: across + 0, y: down + 0 };
}
function turnedArea([x1, y1, x2, y2], how) {
  const [a, b] = [turnedPoint(x1, y1, how), turnedPoint(x2, y2, how)];
  return {
    x1: Math.min(a.x, b.x),
    y1: Math.min(a.y, b.y),
    x2: Math.max(a.x, b.x),
    y2: Math.max(a.y, b.y)
  };
}
/* A box of this kind as the editor takes it. Its shape is its body and a thin stub at each port, so
   that ports can meet. */
export function boxOf({ id, kind, x, y, rotation = 0, flip = false }) {
  const how = { rotation, flip },
    { outline, reach = outline, ports } = KINDS[kind],
    body = [...outline],
    stubs = [];
  for (const [px, py, dx, dy] of Object.values(ports)) {
    const [ix, iy] = [px - dx * STUB, py - dy * STUB],
      [sx, sy] = [Math.abs(dy) * HALF_STUB, Math.abs(dx) * HALF_STUB];
    stubs.push([
      Math.min(px, ix) - sx,
      Math.min(py, iy) - sy,
      Math.max(px, ix) + sx,
      Math.max(py, iy) + sy
    ]);
    if (dx > 0) body[2] = ix;
    if (dx < 0) body[0] = ix;
    if (dy > 0) body[3] = iy;
    if (dy < 0) body[1] = iy;
  }
  return {
    ...{ id, x, y },
    outline: turnedArea(outline, how),
    reach: turnedArea(reach, how),
    shape: [body, ...stubs].map(area => turnedArea(area, how)),
    ports: Object.fromEntries(
      Object.entries(ports).map(([port, [px, py, dx, dy]]) => [
        port,
        { ...turnedPoint(px, py, how), direction: turnedPoint(dx, dy, how) }
      ])
    )
  };
}

const pointOf = ([x, y]) => ({ x, y });
const isPort = end => end.length === 2;
const isOpen = end => !Array.isArray(end);
const textOf = ({ x, y }) => x + ',' + y;
/* The path as text, 'x,y x,y', from whichever of its ends comes first. */
const pathText = points => {
  const path = points.map(textOf);
  return [path.join(' '), path.toReversed().join(' ')].sort()[0];
};

/* Whole numbers below n that look random, the same for the same seed. */
export const randomFrom = seed => n => {
  seed = (seed * 48271) % 2147483647;
  return Math.floor((seed / 2147483647) * n);
};

/* An empty drawing; reroute and onRemove are the editor's behavior. */
export function drawing({ reroute = true, onRemove = 'join' } = {}) {
  let made = 0,
    diagram = { boxes: [], junctions: [], lines: [], contacts: [], through: [], apart: [] };
  const newId = kind => kind + ++made,
    router = lineRouter.create({ gridSpacing: GRID, straightOut: 16, maxShift: 8 }),
    editor = diagramEditor.create({
      gridSpacing: GRID,
      touchDistance: 8,
      joinDistance: 9.5,
      loosenedBy: 20,
      overlapAllowed: 5,
      cornerRoom: 20,
      cornerCost: 100,
      router,
      looksAlike: (a, b) => a === b,
      joinedLooks: all => (all.every(looks => looks === all[0]) ? all[0] : 'plain'),
      usualLooks: 'plain',
      newId
    }),
    /** What each box is: its kind, and how it is turned. */
    kept = new Map(),
    behavior = { reroute, onRemove };

  const links = () => [...diagram.lines, ...diagram.contacts],
    lineOf = id => diagram.lines.find(line => line.id === id),
    place = end => {
      if (isOpen(end)) return end;
      const at = [...diagram.boxes, ...diagram.junctions].find(({ id }) => id === end[0]);
      if (!isPort(end)) return at;
      const { x, y } = at.ports[end[1]];
      return { x: at.x + x, y: at.y + y };
    },
    carrierOf = end => (isOpen(end) ? end.id : end[0]),
    isSameEnd = (a, b) =>
      isOpen(a) || isOpen(b) ? isOpen(a) && isOpen(b) && a.id === b.id : String(a) === String(b),
    linksAt = id => links().filter(({ from, to }) => [from, to].some(end => carrierOf(end) === id)),
    points = line => editor.linePoints(diagram).get(line.id),
    clean = line => router.cleanPoints(points(line)),
    openEnds = () => links().flatMap(({ from, to }) => [from, to].filter(isOpen)),
    openEndAt = ([x, y]) => openEnds().find(end => end.x === x && end.y === y),
    hasNoLength = line => !line.corners && textOf(place(line.from)) === textOf(place(line.to));

  /* Keeps what the editor gave back: nothing is moving any more. */
  function keep({ boxes, junctions, lines, contacts }) {
    diagram = { boxes, junctions, lines, contacts, through: [], apart: [] };
    const ids = new Set(boxes.map(({ id }) => id));
    for (const id of kept.keys()) if (!ids.has(id)) kept.delete(id);
  }
  /* The end written so: a port, or a place of its own in the open. */
  const endFrom = end =>
    typeof end === 'string' ? end.split(' ') : { id: newId('end'), ...pointOf(end) };
  /* What a move is of: boxes by name, open ends by their places, the rest by its id. */
  const idsOf = names => names.map(name => (Array.isArray(name) ? openEndAt(name).id : name));
  /* With the lines moved whole go their open ends, and the junctions only they meet at. */
  const withEndsOf = (ids, lineIds) => {
    const goes = link =>
        lineIds.includes(link.id) ||
        (hasNoLength(link) && [link.from, link.to].some(end => ids.includes(carrierOf(end)))),
      along = diagram.lines
        .filter(({ id }) => lineIds.includes(id))
        .flatMap(({ from, to }) => [from, to])
        .filter(end => isOpen(end) || (!isPort(end) && linksAt(end[0]).every(goes)));
    return [...new Set([...ids, ...along.map(carrierOf)])];
  };

  /* The turn of things whose middles are at `places`, about the middle of them all. */
  function turnAbout(way, places) {
    const middle = axis => {
        const all = places.map(at => at[axis]);
        return (Math.min(...all) + Math.max(...all)) / 2;
      },
      [cx, cy] = [middle('x'), middle('y')];
    if (way === 'flip')
      return {
        at: q => ({ x: 2 * cx - q.x, y: q.y }),
        how: ({ rotation, flip }) => ({ rotation: (360 - rotation) % 360, flip: !flip })
      };
    if (way === 'flipVertical')
      return {
        at: q => ({ x: q.x, y: 2 * cy - q.y }),
        how: ({ rotation, flip }) => ({ rotation: (540 - rotation) % 360, flip: !flip })
      };
    const by = way === 'rotateRight' ? 1 : -1;
    return {
      at: q => ({ x: cx - by * (q.y - cy), y: cy + by * (q.x - cx) }),
      how: ({ rotation, flip }) => ({ rotation: (rotation + by * 90 + 360) % 360, flip })
    };
  }

  /* A move of these, in steps, until it is let go, when what moved connects. */
  function drag(names, { lineIds = [], pushes = true } = {}) {
    const ids = withEndsOf(idsOf(names), lineIds),
      start = diagram,
      move = editor.startMove(start, ids, { pushes, areNew: false, lineIds });
    let now = null,
      turned = null,
      at = [0, 0];
    const show = given => {
      now = given;
      diagram = { ...given, through: given.moved, apart: pushes ? [] : ids };
    };
    return {
      to(dx, dy) {
        at = [dx, dy];
        show(editor.moveTo(move, dx, dy));
      },
      turn(way) {
        const [dx, dy] = at,
          startHow = id => turned?.hows.get(id) ?? kept.get(id);
        show(editor.moveTo(move, 0, 0));
        const boxes = now.boxes.filter(({ id }) => ids.includes(id)),
          turn = turnAbout(way, [...boxes, ...openEnds().filter(({ id }) => ids.includes(id))]),
          hows = new Map(
            boxes.map(({ id }) => [id, { ...kept.get(id), ...turn.how(startHow(id)) }])
          ),
          before = turned?.at ?? (q => q);
        turned = { at: q => turn.at(before(q)), hows };
        show(
          editor.turn(move, {
            at: turned.at,
            boxes: boxes.map(({ id }) => {
              const { x, y } = start.boxes.find(box => box.id === id);
              return boxOf({ id, x, y, ...hows.get(id) });
            })
          })
        );
        if (dx || dy) show(editor.moveTo(move, dx, dy));
      },
      moved: () => now.moved,
      /* What letting go here would lead to, without doing it: the diagram it would be. */
      wouldBe: () => editor.connect(diagram, now.moved, behavior),
      letGo() {
        if (!now) return;
        if (!pushes) return putDown(ids);
        keep(editor.connect(diagram, now.moved, behavior));
        for (const [id, how] of turned?.hows ?? []) kept.set(id, how);
      },
      cancel: () => void (diagram = start)
    };
  }
  /* What was nowhere before pushes what it is in aside, and connects. */
  function putDown(ids) {
    const move = editor.startMove(diagram, ids, { pushes: true, areNew: true, lineIds: [] }),
      out = editor.pushOut(move);
    keep(editor.connect({ ...out, through: out.moved }, out.moved, behavior));
  }

  const draw = {
    editor,
    router,
    behavior,
    diagram: () => diagram,
    clear() {
      keep({ boxes: [], junctions: [], lines: [], contacts: [] });
    },

    /* A new box, put down at (x, y). */
    add(kind, id, x, y, { rotation = 0, flip = false } = {}) {
      kept.set(id, { kind, rotation, flip });
      const box = boxOf({ id, kind, x, y, rotation, flip });
      diagram = { ...diagram, boxes: [...diagram.boxes, box] };
      putDown([id]);
    },
    /* A box that is there already, as in a diagram just opened: it pushes and joins nothing. */
    place(kind, id, x, y, { rotation = 0, flip = false } = {}) {
      kept.set(id, { kind, rotation, flip });
      const box = boxOf({ id, kind, x, y, rotation, flip });
      diagram = { ...diagram, boxes: [...diagram.boxes, box] };
    },
    /* The diagram just opened with these lines, [from, to, corners]: those ending at one place in the
       open meet there, and what lies right on something connects to it. */
    open(lines) {
      const places = lines.flatMap(([from, to]) => [from, to]).map(String),
        points = new Map();
      const end = at => {
        if (typeof at === 'string' || places.filter(each => each === String(at)).length < 2)
          return endFrom(at);
        if (!points.has(String(at)))
          points.set(String(at), { id: newId('junction'), ...pointOf(at) });
        return [points.get(String(at)).id];
      };
      const given = lines.map(([from, to, corners]) => ({
        ...{ id: newId('line'), from: end(from), to: end(to), looks: 'plain' },
        corners: corners?.map(pointOf) ?? null
      }));
      diagram = { ...diagram, junctions: [...points.values()], lines: given };
      keep(editor.tidy(diagram));
      keep(editor.connectLoose(diagram, behavior));
    },
    /* Connects these where they are, once more. */
    connect: names => keep(editor.connect(diagram, idsOf(names), behavior)),
    /* A new line, through these corners if given, joined to what it is on; its id, or null when there is
       one between those two ports already. Carried on from an open end, or to one, it looks as the line
       there. */
    line(fromText, toText, { corners = null, looks = null } = {}) {
      const [from, to] = [endFrom(fromText), endFrom(toText)];
      if (draw.areNextTo(from, to)) return null;
      const before = editor.linePoints(diagram),
        id = newId('line'),
        carriedOn = [from, to]
          .filter(isOpen)
          .flatMap(end =>
            links().filter(line =>
              [line.from, line.to].some(
                at => isOpen(at) && Math.hypot(at.x - end.x, at.y - end.y) <= 8
              )
            )
          )[0],
        line = {
          ...{ id, from, to, corners: corners?.map(pointOf) ?? null },
          looks: looks ?? carriedOn?.looks ?? 'plain'
        };
      diagram = { ...diagram, lines: [...diagram.lines, line] };
      keep(
        corners
          ? editor.layLine(diagram, id, before, behavior)
          : editor.connect(diagram, [from, to].filter(isOpen).map(carrierOf), behavior)
      );
      return id;
    },
    /* Whether a line runs between these two ports, or from what is right at one to the other. */
    areNextTo(from, to) {
      const isAt = (end, at) =>
        isSameEnd(end, at) ||
        joinedBy(end, links().filter(hasNoLength)).some(e => isSameEnd(e, at));
      return links().some(
        line =>
          (isAt(line.from, from) && isAt(line.to, to)) ||
          (isAt(line.from, to) && isAt(line.to, from))
      );
    },
    /* Gives a line corners of its own: as laid there by hand, joining what it runs over, or (`joins`
       false) only so. */
    setCorners(id, corners, { joins = true } = {}) {
      const before = editor.linePoints(diagram),
        given = {
          ...diagram,
          lines: diagram.lines.map(line =>
            line.id === id ? { ...line, corners: corners.map(pointOf) } : line
          )
        };
      if (joins) keep(editor.layLine(given, id, before, behavior));
      else diagram = given;
    },
    /* Gives a line other looks: it becomes one with those it meets alone that look so too. */
    setLooks(id, looks) {
      diagram = {
        ...diagram,
        lines: diagram.lines.map(line => (line.id === id ? { ...line, looks } : line))
      };
      for (let merged = true; merged;) {
        const line = lineOf(id),
          at = line
            ? [line.from, line.to].filter(end => !isOpen(end) && !isPort(end)).map(carrierOf)
            : [];
        keep(editor.mergeAt(diagram, at, id));
        merged = at.some(point => !diagram.junctions.some(each => each.id === point));
      }
    },

    drag,
    /* Moved by this much in one go, and let go. */
    move(names, dx, dy, how) {
      const moving = drag(names, how);
      moving.to(dx, dy);
      moving.letGo();
    },
    /* A box moved to a place, from where it is. */
    put(name, x, y) {
      const box = draw.box(name);
      draw.move([name], x - box.x, y - box.y);
    },
    turn(names, way, how) {
      const moving = drag(names, how);
      moving.turn(way);
      moving.letGo();
    },
    /* A drag of a segment of a line (from its index-th point on), others with it by their longest. */
    dragSegment(id, index, others = []) {
      const before = editor.linePoints(diagram),
        start = diagram,
        moving = editor.startSegments(start, { lineId: id, index }, others),
        laid = () => {
          let at = { ...diagram, joined: [] };
          for (const { lineId } of moving.segments)
            if (at.lines.some(line => line.id === lineId)) {
              const next = editor.layLine(at, lineId, before, behavior);
              at = { ...next, joined: [...at.joined, ...next.joined] };
            }
          return at;
        };
      return {
        isHorizontal: moving.isHorizontal,
        by: offset => void (diagram = editor.moveSegments(moving, offset)),
        wouldBe: laid,
        letGo: () => keep(laid())
      };
    },
    /* Dragged by this much, and let go. */
    moveSegment(id, index, offset, others) {
      const moving = draw.dragSegment(id, index, others);
      moving.by(offset);
      moving.letGo();
    },
    remove(ids, lineIds = [], changes = {}) {
      keep(editor.remove(diagram, ids, lineIds, { ...behavior, ...changes }));
    },

    box: name => diagram.boxes.find(({ id }) => id === name),
    /* A box's place, and how it is turned. */
    at: name => [draw.box(name).x, draw.box(name).y],
    turned: name => kept.get(name).rotation,
    portAt: (name, port) => {
      const { x, y } = place([name, port]);
      return [x, y];
    },
    lineOf,
    lines: () => diagram.lines,
    links,
    openEnds: () => openEnds().map(({ x, y }) => [x, y]),
    /* Each line and contact by what it joins, as 'E p - P out'; a junction or an open end by its place. */
    ends: () =>
      links()
        .map(({ from, to }) =>
          [from, to]
            .map(end => (!isOpen(end) && isPort(end) ? end.join(' ') : textOf(place(end))))
            .sort()
            .join(' - ')
        )
        .sort(),
    /* The line that ends at this box (its first). */
    lineAt: name => linksAt(name)[0]?.id,
    isJoined: name => linksAt(name).length > 0,
    /* Each junction: where, and how many lines and contacts meet there. */
    junctions: () =>
      diagram.junctions
        .map(({ id, x, y }) => [x, y, linksAt(id).length])
        .sort((a, b) => a[0] - b[0]),
    /* Each junction with the ways its lines leave it, or its boxes lie, as compass letters. */
    arms: () =>
      diagram.junctions.map(({ id, x, y }) => {
        const ways = linksAt(id).flatMap(line =>
          ['from', 'to']
            .filter(side => carrierOf(line[side]) === id)
            .map(side => {
              const far = line[side === 'from' ? 'to' : 'from'];
              if (hasNoLength(line)) {
                const { direction } = draw.box(far[0]).ports[far[1]];
                return { x: -direction.x, y: -direction.y };
              }
              const path = clean(line);
              const [here, next] = side === 'from' ? path : path.toReversed();
              return { x: Math.sign(next.x - here.x), y: Math.sign(next.y - here.y) };
            })
        );
        const has = (dx, dy) => ways.some(way => way.x === dx && way.y === dy);
        return [
          x,
          y,
          (has(0, -1) ? 'N' : '') +
            (has(1, 0) ? 'E' : '') +
            (has(0, 1) ? 'S' : '') +
            (has(-1, 0) ? 'W' : '')
        ];
      }),
    points: id =>
      points(lineOf(id) ?? links().find(line => line.id === id)).map(({ x, y }) => [x, y]),
    /* The path of a line from its start, and all the lines' paths, sorted, whichever way they run. */
    path: id => clean(lineOf(id)).map(textOf).join(' '),
    paths: () => diagram.lines.map(line => pathText(clean(line))).sort(),
    overlaps: () => editor.overlaps(diagram),
    hasNoLength: id => hasNoLength(links().find(line => line.id === id)),
    looks: () => diagram.lines.map(({ looks }) => looks).sort(),
    joinedTo: text =>
      joinedBy(endFrom(text), links())
        .filter(isJoinedPort)
        .map(end => end.join(' ')),
    joinedToEnd: end =>
      joinedBy(end, links())
        .filter(isJoinedPort)
        .map(each => each.join(' ')),
    /* The ports in groups, those connected together. */
    groups() {
      const seen = new Set(),
        all = [];
      for (const { id, ports } of diagram.boxes)
        for (const port of Object.keys(ports)) {
          if (seen.has(id + ' ' + port)) continue;
          const group = draw.joinedTo(id + ' ' + port);
          group.forEach(name => seen.add(name));
          all.push(group);
        }
      return all;
    }
  };
  const isJoinedPort = end => !isOpen(end) && isPort(end);
  /* All the ends joined to this one by `by`, one after another, itself too. */
  function joinedBy(end, by) {
    const joined = [end];
    for (const at of joined)
      for (const { from, to } of by)
        if (isSameEnd(from, at) || isSameEnd(to, at))
          for (const other of [from, to])
            if (!joined.some(known => isSameEnd(known, other))) joined.push(other);
    return joined;
  }
  return draw;
}

/* A drawing with these lines: [from, to, { corners, looks }]. */
export function drawingOf(lines, how) {
  const draw = drawing(how);
  for (const line of lines) draw.line(...line);
  return draw;
}
