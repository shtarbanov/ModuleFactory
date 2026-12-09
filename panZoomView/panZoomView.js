/* Pan and zoom view: the one thing a host page uses. panZoomView.create(options) shows a drawing
   (content) inside an area (surface) that can be panned and zoomed: the wheel zooms about the
   pointer (a trackpad pinch, which sends Ctrl+wheel, faster), two fingers pinch to zoom and pan,
   and a drag pans once the page starts it with startPan(event), from its own pointerdown, so the
   page decides which presses pan (a mode, a held key, the middle button). While it pans or
   pinches it takes the pointer's events, so the page sees none of them. The view is { x, y, zoom }:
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
     onChange(view)          called after every change of the view
     onPinchStart()          called when a second finger starts a pinch: the page drops what the
                             first finger began
     onPanEnd(moved, event)  called when a pan started by startPan() ends; moved is false for a
                             press that did not move
   returns:
     view()         the view now, a copy: { x, y, zoom }
     setView(view)  moves to view { x, y, zoom }, the zoom kept within its limits
     zoomAt(x, y, factor)  zooms by factor about the surface point (x, y), which stays put
     fit(box)       shows box { x1, y1, x2, y2 } of the content in the middle (null: the origin
                    in the middle at zoom 1)
     startPan(event)  starts a pan from the page's pointerdown event
     cancelPan()    stops a pan started by startPan() where it is, without calling onPanEnd (the
                    page opened a menu under the finger, say); the pointer then moves nothing
     isMoving()     whether a pan has moved or a pinch is on
     pointerToContent(event)  where a pointer event is in the content
     contentToScreen(x, y)  where content point (x, y) is on the screen
     surfaceCenter()  the content point in the middle of the surface
   Every input is required: a missing one is an error naming it. It has no stylesheet. */
const panZoomView = (() => {
  // pixels a pan's pointer moves before the press counts as moved
  const MOVE_THRESHOLD = 3;

  function checkInputs(options) {
    const needs = name => {
      throw new Error('A pan and zoom view needs ' + name);
    };
    for (const key of ['surface', 'content'])
      if (!(options[key] instanceof Element)) needs(key + ', an element');
    const start = options.start;
    if (!(start && [start.x, start.y, start.zoom].every(Number.isFinite) && start.zoom > 0))
      needs('start, { x, y, zoom }');
    for (const key of ['minZoom', 'maxZoom', 'wheelSpeed', 'pinchWheelSpeed', 'fitMaxZoom'])
      if (!(options[key] > 0)) needs(key + ', a number above 0');
    if (!(options.fitMargin >= 0)) needs('fitMargin, in pixels');
    if (!(typeof options.panningClass === 'string' && options.panningClass))
      needs('panningClass, a text');
    for (const key of ['onChange', 'onPinchStart', 'onPanEnd'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  function create(options) {
    checkInputs(options);
    const { surface, content } = options;
    const limited = zoom => Math.min(options.maxZoom, Math.max(options.minZoom, zoom));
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
    function setView({ x, y, zoom }) {
      view = { x, y, zoom: limited(zoom) };
      apply();
    }
    function zoomAt(mx, my, factor) {
      const zoom = limited(view.zoom * factor);
      setView({
        x: mx - ((mx - view.x) * zoom) / view.zoom,
        y: my - ((my - view.y) * zoom) / view.zoom,
        zoom
      });
    }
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

    /* The wheel */
    surface.addEventListener(
      'wheel',
      event => {
        event.preventDefault();
        const r = surface.getBoundingClientRect(),
          speed = event.ctrlKey ? options.pinchWheelSpeed : options.wheelSpeed;
        zoomAt(event.clientX - r.left, event.clientY - r.top, Math.exp(-event.deltaY * speed));
      },
      { passive: false }
    );

    /* A pan started by the page, and a pinch of two fingers. Listening in the capture phase,
       it sees the pointer before the page does, and keeps from the page what it handles. */
    let pan = null,
      pinch = null;
    const touches = new Map();
    const capture = event => {
      try {
        surface.setPointerCapture(event.pointerId);
      } catch {
        // a pointer already gone cannot be captured
      }
    };
    const surfacePoint = (x, y) => {
      const r = surface.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    function startPan(event) {
      pan = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        viewAtStart: { ...view },
        moved: false
      };
      surface.classList.add(options.panningClass);
      capture(event);
    }
    function endPan(event) {
      const ended = pan;
      pan = null;
      surface.classList.remove(options.panningClass);
      options.onPanEnd(ended.moved, event);
    }
    function startPinch() {
      const [a, b] = [...touches.values()];
      if (pan) {
        pan = null;
        surface.classList.remove(options.panningClass);
      }
      pinch = {
        startDistance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        startMidpoint: surfacePoint((a.x + b.x) / 2, (a.y + b.y) / 2),
        viewAtStart: { ...view }
      };
      options.onPinchStart();
    }
    function movePinch() {
      const [a, b] = [...touches.values()],
        middle = surfacePoint((a.x + b.x) / 2, (a.y + b.y) / 2),
        start = pinch.viewAtStart,
        zoom = limited((start.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.startDistance);
      setView({
        x: middle.x - ((pinch.startMidpoint.x - start.x) * zoom) / start.zoom,
        y: middle.y - ((pinch.startMidpoint.y - start.y) * zoom) / start.zoom,
        zoom
      });
    }
    const keepFromPage = event => event.stopImmediatePropagation();

    surface.addEventListener(
      'pointerdown',
      event => {
        if (event.pointerType !== 'touch') return;
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size === 2) {
          capture(event);
          startPinch();
        }
        if (touches.size >= 2) keepFromPage(event);
      },
      true
    );
    surface.addEventListener(
      'pointermove',
      event => {
        if (touches.has(event.pointerId))
          touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch && touches.has(event.pointerId)) {
          if (touches.size >= 2) movePinch();
          return keepFromPage(event);
        }
        if (!pan || event.pointerId !== pan.pointerId) return;
        const dx = event.clientX - pan.startX,
          dy = event.clientY - pan.startY;
        if (Math.hypot(dx, dy) > MOVE_THRESHOLD) pan.moved = true;
        const start = pan.viewAtStart;
        setView({ x: start.x + dx, y: start.y + dy, zoom: start.zoom });
        keepFromPage(event);
      },
      true
    );
    function pointerEnded(event) {
      const wasTouch = touches.delete(event.pointerId);
      if (pinch && wasTouch) {
        if (touches.size < 2) pinch = null;
        return keepFromPage(event);
      }
      if (pan && event.pointerId === pan.pointerId) {
        endPan(event);
        keepFromPage(event);
      }
    }
    surface.addEventListener('pointerup', pointerEnded, true);
    surface.addEventListener('pointercancel', pointerEnded, true);

    apply();

    return {
      view: () => ({ ...view }),
      setView,
      zoomAt,
      fit,
      startPan,
      cancelPan() {
        if (!pan) return;
        pan = null;
        surface.classList.remove(options.panningClass);
      },
      isMoving: () => !!pinch || !!(pan && pan.moved),
      pointerToContent(event) {
        const point = surfacePoint(event.clientX, event.clientY);
        return { x: (point.x - view.x) / view.zoom, y: (point.y - view.y) / view.zoom };
      },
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
