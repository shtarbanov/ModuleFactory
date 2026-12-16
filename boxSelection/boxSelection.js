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
// @ts-check
/** The options (above).
 * @typedef {object} BoxSelectionOptions
 * @property {Element} surface
 * @property {SVGElement} layer
 * @property {(event: PointerEvent) => { x: number, y: number }} pointToLayer
 * @property {number} dragDistance
 * @property {{ enclosing: string, crossing: string }} colors
 * @property {(box: BoxSelectionBox) => void} onChange
 * @property {(box: BoxSelectionBox | null) => void} onEnd */
/** A box, in the layer's coordinates (onChange, onEnd).
 * @typedef {{ x1: number, y1: number, x2: number, y2: number, crossing: boolean }} BoxSelectionBox */
export const boxSelection = (() => {
  const SVG = 'http://www.w3.org/2000/svg';

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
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

  /** @param {BoxSelectionOptions} options */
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
    /** @type {{ pointerId: number, clientX: number, clientY: number, start: { x: number, y: number }, box: BoxSelectionBox | null } | null} */
    let press = null;

    /** @param {{ x: number, y: number }} start @param {{ x: number, y: number }} point @returns {BoxSelectionBox} */
    const boxTo = (start, point) => ({
      x1: Math.min(start.x, point.x),
      y1: Math.min(start.y, point.y),
      x2: Math.max(start.x, point.x),
      y2: Math.max(start.y, point.y),
      crossing: point.x < start.x
    });
    /** @param {BoxSelectionBox} box */
    function draw(box) {
      element.setAttribute('x', String(box.x1));
      element.setAttribute('y', String(box.y1));
      element.setAttribute('width', String(box.x2 - box.x1));
      element.setAttribute('height', String(box.y2 - box.y1));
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
    // the handlers below are only added while a box is started (press is set)
    /** @param {PointerEvent} event */
    function move(event) {
      if (!press || event.pointerId !== press.pointerId) return;
      if (
        !press.box &&
        Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) <=
          options.dragDistance
      )
        return;
      press.box = boxTo(press.start, options.pointToLayer(event));
      draw(press.box);
      options.onChange(press.box);
    }
    /** @param {PointerEvent} event */
    function end(event) {
      const ended = press;
      if (!ended || event.pointerId !== ended.pointerId) return;
      stop();
      options.onEnd(ended.box || null);
    }

    return {
      element,
      /** @param {PointerEvent} event */
      start(event) {
        if (press) stop();
        press = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          start: options.pointToLayer(event),
          box: null
        };
        surface.setPointerCapture(event.pointerId);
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
