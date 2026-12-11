/* Box selection: the one thing a host page uses. boxSelection.create(options) draws the rectangle
   a person drags out to select things, as in CAD programs: dragged rightwards it is solid and
   selects what it encloses; dragged leftwards it is dashed, in its own color, and selects what it
   crosses. The page starts a box with start(event) from its own pointerdown, so the page decides
   which presses draw one (on the empty sheet, in a select mode); the module then follows that
   pointer until it is let go, drawing the box in an SVG layer once the pointer has moved
   dragDistance, and tells the page the box at each move. What a box selects is the page's: the
   module only says where the box is and which way it was dragged. Like every module it is a
   block: it knows nothing of the page and takes everything as inputs, with no defaults.

   To wire it up, the page:
     - calls start(event) from its pointerdown where a box may start (empty space, the right
       mode); for fingers, only where it wants a box rather than a pan or scroll (a press right
       after a tap, as the touchGestures module tells with afterTap);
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
     colors          enclosing (a box dragged rightwards), crossing (dragged leftwards); any CSS
                     colors
     onChange(box)   called at each move once the box is drawn: box is { x1, y1, x2, y2,
                     crossing }, in the layer's coordinates, with x1 ≤ x2 and y1 ≤ y2; crossing
                     is true when it was dragged leftwards
     onEnd(box)      called when the pointer is let go: the last box, or null for a press that
                     never moved dragDistance (a click)
   returns:
     element         the box, an SVG <rect> (hidden while no box is drawn)
     start(event)    starts a box from the page's pointerdown event
     cancel()        takes the box away without calling onEnd (a pinch began, say)
     isActive()      whether a box was started and not yet let go or canceled
     isDrawing()     whether a box is drawn: started, and moved dragDistance
   Every input is required: a missing one is an error naming it.
   Its stylesheet is boxSelection/boxSelection.css. */
export const boxSelection = (() => {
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

    return {
      element,
      start(event) {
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
