/* Box selection: the one thing a host page uses. boxSelection.create(options) draws the rectangle
   a person drags out to select things, as in CAD programs: dragged rightwards it is solid and
   selects what it encloses; dragged leftwards it is dashed, in its own color, and selects what it
   crosses. The page starts a box with start(event) from its own pointerdown, so the page decides
   which presses draw one (on the empty sheet, in a select mode); the module then follows that
   pointer until it is let go, drawing the box in an SVG layer once the pointer has moved
   dragDistance, and tells the page the box at each move. A mouse or pen draws a box at once; a
   finger only after a tap there (a press let go without moving dragDistance), then a press within
   touchTapTime and touchTapDistance of it: tap, then drag. Any other finger is refused (start
   returns false), so a finger's drag stays free to pan or scroll, and the module watches it to
   see whether it was a tap. What a box selects is the page's: the module only says where the box
   is and which way it was dragged. Like every module it is a block: it knows nothing of the page
   and takes everything as inputs, with no defaults.

   To wire it up, the page:
     - calls start(event) from its pointerdown where a box may start (empty space, the right
       mode), and does something else when it returns false (a finger with no tap before: pan,
       say), or a finger's drag there does nothing;
     - turns the box into a selection in onChange and onEnd (and keeps or clears what was selected
       before, with Shift say);
     - calls cancel() when a second finger comes down (a pinch);
     - gives surface touch-action: none (in its own stylesheet), or the browser scrolls the page
       under a finger and cuts the box short.

   options:
     surface         the element taking the pointer while a box is drawn (it captures the pointer)
     layer           the SVG element the box is drawn in, a <g> in the drawing's coordinates
     pointToLayer(event)  where a pointer event is in the layer's coordinates, as { x, y }
     dragDistance    pixels on the screen a press must move before it draws a box
     touchTapTime    milliseconds after a finger's tap within which a press starts a box
     touchTapDistance  pixels on the screen from the tap within which a press starts a box
     colors          enclosing (a box dragged rightwards), crossing (dragged leftwards); any CSS
                     colors
     onChange(box)   called at each move once the box is drawn: box is { x1, y1, x2, y2,
                     crossing }, in the layer's coordinates, with x1 ≤ x2 and y1 ≤ y2; crossing
                     is true when it was dragged leftwards
     onEnd(box)      called when the pointer is let go: the last box, or null for a press that
                     never moved dragDistance (a click)
   returns:
     element         the box, an SVG <rect> (hidden while no box is drawn)
     start(event)    starts a box from the page's pointerdown event and returns true; for a
                     finger with no tap just before there, starts none and returns false
     cancel()        takes the box away without calling onEnd (a pinch began, say)
     isActive()      whether a box was started and not yet let go or canceled
     isDrawing()     whether a box is drawn: started, and moved dragDistance
   Every input is required: a missing one is an error naming it.
   Its stylesheet is boxSelection/boxSelection.css. */
const boxSelection = (() => {
  const SVG = 'http://www.w3.org/2000/svg';

  function checkInputs(options) {
    const needs = name => {
      throw new Error('A box selection needs ' + name);
    };
    if (!(options.surface instanceof Element)) needs('surface, an element');
    if (!(options.layer instanceof SVGElement)) needs('layer, an SVG element');
    for (const key of ['pointToLayer', 'onChange', 'onEnd'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
    if (!(options.dragDistance >= 0)) needs('dragDistance, in pixels');
    if (!(options.touchTapTime >= 0)) needs('touchTapTime, in milliseconds');
    if (!(options.touchTapDistance >= 0)) needs('touchTapDistance, in pixels');
    for (const key of ['enclosing', 'crossing'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  function create(options) {
    checkInputs(options);
    const { surface, layer } = options;
    const element = document.createElementNS(SVG, 'rect');
    element.setAttribute('class', 'boxSelection');
    element.style.setProperty('--boxSelection-enclosing', options.colors.enclosing);
    element.style.setProperty('--boxSelection-crossing', options.colors.crossing);
    element.style.display = 'none';
    layer.append(element);

    // the box being drawn: the pointer, where it was pressed (on the screen and in the layer)
    let press = null;

    const boxTo = point => ({
      x1: Math.min(press.start.x, point.x),
      y1: Math.min(press.start.y, point.y),
      x2: Math.max(press.start.x, point.x),
      y2: Math.max(press.start.y, point.y),
      crossing: point.x < press.start.x
    });
    function draw(box) {
      element.setAttribute('x', box.x1);
      element.setAttribute('y', box.y1);
      element.setAttribute('width', box.x2 - box.x1);
      element.setAttribute('height', box.y2 - box.y1);
      element.classList.toggle('crossing', box.crossing);
      element.style.display = '';
    }
    function stop() {
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerup', end);
      surface.removeEventListener('pointercancel', end);
      element.style.display = 'none';
      const ended = press;
      press = null;
      return ended;
    }
    function move(event) {
      if (event.pointerId !== press.pointerId) return;
      if (
        !press.box &&
        Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) <=
          options.dragDistance
      )
        return;
      press.box = boxTo(options.pointToLayer(event));
      draw(press.box);
      options.onChange(press.box);
    }
    function end(event) {
      if (event.pointerId !== press.pointerId) return;
      options.onEnd(stop().box || null);
    }

    /* A finger refused a box is watched, on the window before the page sees its events (a pan may
       keep them from the surface), until it is let go: one that never moved dragDistance was a
       tap, which lets the next press near it, soon after, draw a box. */
    let watched = null,
      lastTap = null;
    const afterTap = event =>
      !!lastTap &&
      performance.now() - lastTap.time <= options.touchTapTime &&
      Math.hypot(event.clientX - lastTap.clientX, event.clientY - lastTap.clientY) <=
        options.touchTapDistance;
    function watchMove(event) {
      if (
        event.pointerId === watched.pointerId &&
        Math.hypot(event.clientX - watched.clientX, event.clientY - watched.clientY) >
          options.dragDistance
      )
        watched.moved = true;
    }
    function watchEnd(event) {
      if (event.pointerId !== watched.pointerId) return;
      lastTap =
        event.type === 'pointerup' && !watched.moved
          ? { clientX: watched.clientX, clientY: watched.clientY, time: performance.now() }
          : null;
      stopWatching();
    }
    function stopWatching() {
      window.removeEventListener('pointermove', watchMove, true);
      window.removeEventListener('pointerup', watchEnd, true);
      window.removeEventListener('pointercancel', watchEnd, true);
      watched = null;
    }
    function watch(event) {
      if (watched) stopWatching();
      watched = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
      window.addEventListener('pointermove', watchMove, true);
      window.addEventListener('pointerup', watchEnd, true);
      window.addEventListener('pointercancel', watchEnd, true);
    }

    return {
      element,
      start(event) {
        if (event.pointerType === 'touch' && !afterTap(event)) {
          watch(event);
          return false;
        }
        lastTap = null;
        if (press) stop();
        press = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          start: options.pointToLayer(event),
          box: null
        };
        try {
          surface.setPointerCapture(event.pointerId);
        } catch {
          // (a pointer the page made up, in a test, cannot be captured)
        }
        surface.addEventListener('pointermove', move);
        surface.addEventListener('pointerup', end);
        surface.addEventListener('pointercancel', end);
        return true;
      },
      cancel() {
        if (press) stop();
      },
      isActive: () => !!press,
      isDrawing: () => !!(press && press.box)
    };
  }

  return { create };
})();
