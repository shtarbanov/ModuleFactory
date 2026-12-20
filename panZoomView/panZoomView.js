/* Pan and zoom view: the one thing a host page uses. panZoomView.create(options) shows a drawing
   (content) inside an area (surface) that can be panned and zoomed: the wheel zooms about the
   pointer (a trackpad pinch, which sends Ctrl+wheel, faster), a drag pans once the page starts it
   with startPan(event), from its own pointerdown, so the page decides which presses pan (a mode,
   a held key, the middle button), and two fingers zoom and pan as the page passes their pinch on
   (pinchStart, pinchMove, pinchEnd: from the touchGestures module, say, which recognizes it).
   The right button can pan too and still open the page's menu: some systems ask for the menu on the
   press (macOS, Linux), others on letting go (Windows); either way onMenu is called once the button
   is let go without moving, and not at all when it panned.
   While it pans it takes the pointer's events, so the page sees none of them. The view is { x, y, zoom }:
   where the content's origin is in the surface, in pixels, and its scale. Like every module it is
   a block: it knows nothing of the page and takes everything as inputs, with no defaults.

   options:
     surface        the element that takes the pointer and the wheel
     content        the element moved and scaled: an SVG element gets a transform attribute,
                    any other a CSS transform
     start          the first view, { x, y, zoom }
     minZoom        the smallest zoom
     maxZoom        the largest zoom
     wheelSpeed     how much one pixel of wheel turns zooms, for example 0.0015
     pinchWheelSpeed  the same for a trackpad pinch (Ctrl+wheel), for example 0.01
     fitMargin      pixels left around the content by fit()
     fitMaxZoom     the largest zoom fit() uses
     panningClass   a class the surface has while a drag pans
     moveDistance   pixels a mouse or pen moves before a pan moves the view (before, it is a
                    press that did not move), for example 3
     fingerMoveDistance  the same for a finger, which trembles more: for example a touchGestures
                    module's dragDistance, so that what it calls a tap does not pan
     onChange(view)          called after every change of the view
     onPanEnd(moved, event)  called when a pan started by startPan() ends; moved is false for a
                             press that did not move (not called for the right button's:
                             that is a right-click, onMenu's)
     onMenu(at)              called when a menu is asked for on the surface (a right-click, or the
                             keyboard's menu key; the browser's own menu never opens there), but
                             for a right button that panned: at is { target (the element in the
                             surface under the pointer when it was asked for), clientX, clientY }
   returns:
     view()         the view now, a copy: { x, y, zoom }
     setView(view)  moves to view { x, y, zoom }, the zoom kept within its limits
     zoomAt(x, y, factor)  zooms by factor about the surface point (x, y), which stays put
     fit(box)       shows box { x1, y1, x2, y2 } of the content in the middle (null: the origin
                    in the middle at zoom 1)
     bringIntoView(x, y, margin)  moves content point (x, y) to the middle, at the same zoom,
                    unless it already shows more than margin pixels inside the surface's edges
     startPan(event)  starts a pan from the page's pointerdown event
     pinchStart(middle)  starts a pinch with the fingers' middle { x, y } on the screen (a pan
                    going on stops)
     pinchMove(pinch)  zooms and pans as the pinch moved: pinch is { scale (the fingers' distance
                    against the start's), middle { x, y } on the screen }
     pinchEnd()     ends the pinch
     cancelPan()    stops a pan started by startPan() where it is, without calling onPanEnd (the
                    page opened a menu under the finger, say); the pointer then moves nothing
     isMoving()     whether a pan has moved or a pinch is on
     pointerToContent(event)  where a pointer event is in the content
     contentToScreen(x, y)  where content point (x, y) is on the screen
     surfaceCenter()  the content point in the middle of the surface
   Every input is required: a missing one is an error naming it. It has no stylesheet. */
// @ts-check
/** The options (above).
 * @typedef {object} PanZoomViewOptions
 * @property {HTMLElement | SVGElement} surface
 * @property {HTMLElement | SVGElement} content
 * @property {PanZoomViewView} start
 * @property {number} minZoom
 * @property {number} maxZoom
 * @property {number} wheelSpeed
 * @property {number} pinchWheelSpeed
 * @property {number} fitMargin
 * @property {number} fitMaxZoom
 * @property {string} panningClass
 * @property {number} moveDistance
 * @property {number} fingerMoveDistance
 * @property {(view: PanZoomViewView) => void} onChange
 * @property {(moved: boolean, event: PointerEvent) => void} onPanEnd
 * @property {(at: PanZoomViewMenuPlace) => void} onMenu */
/** Where a menu is asked for: what is under the pointer, and the pointer's place on the screen.
 * @typedef {{ target: Element, clientX: number, clientY: number }} PanZoomViewMenuPlace */
/** A view: where the content's origin is in the surface, in pixels, and its scale.
 * @typedef {{ x: number, y: number, zoom: number }} PanZoomViewView */
/** A point, in pixels.
 * @typedef {{ x: number, y: number }} PanZoomViewPoint */
export const panZoomView = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A pan and zoom view needs ' + name);
    };
    for (const key of ['surface', 'content'])
      if (!(options[key] instanceof Element)) needs(key + ', an element');
    const start = options.start;
    if (!(start && [start.x, start.y, start.zoom].every(Number.isFinite) && start.zoom > 0))
      needs('start, { x, y, zoom }');
    for (const key of ['minZoom', 'maxZoom', 'wheelSpeed', 'pinchWheelSpeed', 'fitMaxZoom'])
      if (!(options[key] > 0)) needs(key + ', a number above 0');
    for (const key of ['fitMargin', 'moveDistance', 'fingerMoveDistance'])
      if (!(options[key] >= 0)) needs(key + ', in pixels');
    if (!(typeof options.panningClass === 'string' && options.panningClass))
      needs('panningClass, a text');
    for (const key of ['onChange', 'onPanEnd', 'onMenu'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  /** @param {PanZoomViewOptions} options */
  function create(options) {
    checkInputs(options);
    const { surface, content } = options;
    const limited = (/** @type {number} */ zoom) =>
      Math.min(options.maxZoom, Math.max(options.minZoom, zoom));
    let view = { ...options.start, zoom: limited(options.start.zoom) };

    function apply() {
      if (content instanceof SVGElement)
        content.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.zoom})`);
      else {
        content.style.transformOrigin = '0 0';
        content.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
      }
      options.onChange({ ...view });
    }
    /** @param {PanZoomViewView} view */
    function setView({ x, y, zoom }) {
      view = { x, y, zoom: limited(zoom) };
      apply();
    }
    /** @param {number} mx @param {number} my @param {number} factor */
    function zoomAt(mx, my, factor) {
      const zoom = limited(view.zoom * factor);
      setView({
        x: mx - ((mx - view.x) * zoom) / view.zoom,
        y: my - ((my - view.y) * zoom) / view.zoom,
        zoom
      });
    }
    /** @param {{ x1: number, y1: number, x2: number, y2: number } | null} box */
    function fit(box) {
      const r = surface.getBoundingClientRect();
      if (!box) return setView({ x: r.width / 2, y: r.height / 2, zoom: 1 });
      const margin = options.fitMargin,
        zoom = limited(
          Math.min(
            options.fitMaxZoom,
            (r.width - margin * 2) / Math.max(1, box.x2 - box.x1),
            (r.height - margin * 2) / Math.max(1, box.y2 - box.y1)
          )
        );
      setView({
        x: r.width / 2 - ((box.x1 + box.x2) / 2) * zoom,
        y: r.height / 2 - ((box.y1 + box.y2) / 2) * zoom,
        zoom
      });
    }
    /** @param {number} x @param {number} y @param {number} margin */
    function bringIntoView(x, y, margin) {
      const r = surface.getBoundingClientRect(),
        left = x * view.zoom,
        top = y * view.zoom,
        shows = (/** @type {number} */ at, /** @type {number} */ size) =>
          at > margin && at < size - margin;
      if (shows(view.x + left, r.width) && shows(view.y + top, r.height)) return;
      setView({ ...view, x: r.width / 2 - left, y: r.height / 2 - top });
    }

    /* The wheel */
    surface.addEventListener(
      'wheel',
      (/** @type {WheelEvent} */ event) => {
        event.preventDefault();
        const r = surface.getBoundingClientRect(),
          speed = event.ctrlKey ? options.pinchWheelSpeed : options.wheelSpeed;
        zoomAt(event.clientX - r.left, event.clientY - r.top, Math.exp(-event.deltaY * speed));
      },
      { passive: false }
    );

    /* A pan started by the page, and a pinch of two fingers. Listening in the capture phase,
       it sees the pointer before the page does, and keeps from the page what it handles. */
    /** @type {{ pointerId: number, startX: number, startY: number, moveDistance: number, viewAtStart: PanZoomViewView, moved: boolean } | null} */
    let pan = null;
    /** @type {{ startMiddle: PanZoomViewPoint, viewAtStart: PanZoomViewView } | null} */
    let pinch = null;
    /* The last press of the right button that started a pan, until its menu is dealt with: whether
       it was let go, whether it panned, and the menu asked for while it was held. */
    /** @type {{ ended: boolean, moved: boolean, menu: PanZoomViewMenuPlace | null } | null} */
    let rightPress = null;
    const capture = (/** @type {PointerEvent} */ event) =>
      surface.setPointerCapture(event.pointerId);
    const surfacePoint = (/** @type {number} */ x, /** @type {number} */ y) => {
      const r = surface.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    /** @param {PointerEvent} event */
    function startPan(event) {
      pan = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moveDistance:
          event.pointerType === 'touch' ? options.fingerMoveDistance : options.moveDistance,
        viewAtStart: { ...view },
        moved: false
      };
      rightPress = event.button === 2 ? { ended: false, moved: false, menu: null } : null;
      surface.classList.add(options.panningClass);
      capture(event);
    }
    function stopPan() {
      pan = null;
      surface.classList.remove(options.panningClass);
    }
    /** @param {PointerEvent} event */
    function endPan(event) {
      const ended = pan;
      if (!ended) return;
      stopPan();
      const right = rightPress;
      if (right) {
        right.ended = true;
        right.moved = ended.moved;
      }
      if (ended.moved || !right) options.onPanEnd(ended.moved, event);
      else if (right.menu) {
        rightPress = null;
        options.onMenu(right.menu);
      }
    }
    /** @param {PanZoomViewPoint} middle */
    function pinchStart(middle) {
      if (pan) stopPan();
      pinch = { startMiddle: surfacePoint(middle.x, middle.y), viewAtStart: { ...view } };
    }
    /** @param {{ scale: number, middle: PanZoomViewPoint }} pinch */
    function pinchMove({ scale, middle }) {
      if (!pinch) return;
      const start = pinch.viewAtStart,
        now = surfacePoint(middle.x, middle.y),
        zoom = limited(start.zoom * scale);
      setView({
        x: now.x - ((pinch.startMiddle.x - start.x) * zoom) / start.zoom,
        y: now.y - ((pinch.startMiddle.y - start.y) * zoom) / start.zoom,
        zoom
      });
    }
    const keepFromPage = (/** @type {Event} */ event) => event.stopImmediatePropagation();

    surface.addEventListener(
      'pointermove',
      (/** @type {PointerEvent} */ event) => {
        if (!pan || event.pointerId !== pan.pointerId) return;
        keepFromPage(event);
        // still until it goes past its distance; then the view follows from there, with no jump
        if (!pan.moved) {
          if (
            Math.hypot(event.clientX - pan.startX, event.clientY - pan.startY) <= pan.moveDistance
          )
            return;
          pan.moved = true;
          pan.startX = event.clientX;
          pan.startY = event.clientY;
        }
        const start = pan.viewAtStart;
        setView({
          x: start.x + event.clientX - pan.startX,
          y: start.y + event.clientY - pan.startY,
          zoom: start.zoom
        });
      },
      true
    );
    /** @param {PointerEvent} event */
    function pointerEnded(event) {
      if (pan && event.pointerId === pan.pointerId) {
        endPan(event);
        keepFromPage(event);
      }
    }
    // any other press: a menu asked for from here on is not the last right button's
    surface.addEventListener(
      'pointerdown',
      () => {
        if (!pan) rightPress = null;
      },
      true
    );
    surface.addEventListener('contextmenu', (/** @type {MouseEvent} */ event) => {
      event.preventDefault();
      // What is under the pointer now, not the event's target: the press may have drawn the content
      // again, replacing what it was on; the event then goes to the surface itself.
      const { clientX, clientY } = event,
        under = document.elementFromPoint(clientX, clientY),
        target = under && surface.contains(under) ? under : /** @type {Element} */ (event.target),
        right = rightPress;
      // the right button still held: the menu waits until it is let go
      if (right && !right.ended) {
        right.menu = { target, clientX, clientY };
        return;
      }
      rightPress = null;
      if (!right || !right.moved) options.onMenu({ target, clientX, clientY });
    });
    surface.addEventListener('pointerup', pointerEnded, true);
    surface.addEventListener('pointercancel', pointerEnded, true);
    apply();

    return {
      view: () => ({ ...view }),
      setView,
      zoomAt,
      fit,
      bringIntoView,
      startPan,
      cancelPan() {
        if (!pan) return;
        stopPan();
        if (rightPress) rightPress = { ended: true, moved: true, menu: null };
      },
      pinchStart,
      pinchMove,
      pinchEnd() {
        pinch = null;
      },
      isMoving: () => !!pinch || !!(pan && pan.moved),
      /** @param {{ clientX: number, clientY: number }} event */
      pointerToContent(event) {
        const point = surfacePoint(event.clientX, event.clientY);
        return { x: (point.x - view.x) / view.zoom, y: (point.y - view.y) / view.zoom };
      },
      /** @param {number} x @param {number} y */
      contentToScreen(x, y) {
        const r = surface.getBoundingClientRect();
        return { x: r.left + view.x + x * view.zoom, y: r.top + view.y + y * view.zoom };
      },
      surfaceCenter() {
        const r = surface.getBoundingClientRect();
        return { x: (r.width / 2 - view.x) / view.zoom, y: (r.height / 2 - view.y) / view.zoom };
      }
    };
  }

  return { create };
})();
