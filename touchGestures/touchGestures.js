/* Touch gestures: the one thing a host page uses. touchGestures.create(options) recognizes what
   fingers do on a surface and tells the page, which decides what each gesture means there (a
   menu, a box, a pan, a zoom). It follows only fingers (pointerType touch): a mouse or pen is
   left to the page. Every gesture is told the same in every browser:
     a hold      one finger still (within dragDistance) for holdTime: onHold, once; the
                 browser's own long press (its contextmenu event, which some browsers, as Safari
                 on iPhone, never send) is blocked on the surface while a finger is on it, so a
                 hold is never told twice; letting the finger go after a hold clicks nothing
                 (some browsers would send a mousedown and click where it was let go)
     a drag      one finger moved past dragDistance: onDragStart, once, saying whether it went
                 mostly sideways or up and down, whether it came after a hold, and whether it
                 came right after a tap
     a tap       one finger let go before moving dragDistance or being held: remembered, so the
                 next press within tapTime and tapDistance of it is "after a tap" (tap, then
                 drag; or a double tap, where the page compares what the two pressed): read with
                 afterTap(event) from the page's own pointerdown, which gives the tap's
                 pointerdown; the browser's own double-click that two taps make (its dblclick,
                 and the mouse events of the second tap, whose detail counts 2) is blocked on the
                 surface, so a page that answers a mouse's double-click and a finger's double
                 tap does it once
     a pinch     a second finger: the first finger's hold or tap is dropped, and onPinchStart,
                 onPinchMove (how far apart the fingers are, against the start), onPinchEnd tell
                 it; the fingers then hold, drag or tap nothing until they are let go
   It listens on the window, before the page (and other modules) see the events, so a page that
   keeps events from its surface still has its gestures told. It sets on surface the browser's
   touch-action (touchAction) and turns off its long-press callout and text selection there.
   Like every module it is a block: it knows nothing of the page and takes everything as inputs,
   with no defaults.

   options:
     surface         the element whose fingers are followed (and its descendants)
     touchAction     the CSS touch-action the surface gets: 'none' when the page pans and zooms
                     it, 'pan-y' to leave scrolling up and down to the browser
     holdTime        milliseconds a finger is held still before it is a hold
     dragDistance    pixels on the screen a finger moves before it is a drag (not a tap or hold)
     tapTime         milliseconds after a tap within which a press is after it
     tapDistance     pixels on the screen from a tap within which a press is after it
     onHold(down)    a finger was held still: down is its pointerdown event
     onDragStart(drag)  a finger began to drag: drag is { down (its pointerdown event), event (the
                     pointermove that made it a drag), sideways (true: mostly sideways; false:
                     up or down), afterHold, afterTap }
     onPinchStart(middle)  a second finger came down: middle is { x, y }, halfway between them on
                     the screen
     onPinchMove(pinch)  the fingers moved: pinch is { scale (their distance against the start's),
                     middle { x, y } }
     onPinchEnd()    a finger of the two was let go
   returns:
     afterTap(event)  the pointerdown event of the tap that the finger pressed in this
                     pointerdown event came right after (within tapTime and tapDistance), or null
                     (none, or a mouse or pen)
     fingerCount()   how many fingers are on the surface
   Every input is required: a missing one is an error naming it. */
export const touchGestures = (() => {
  function checkInputs(options) {
    const needs = name => {
      throw new Error('Touch gestures need ' + name);
    };
    if (!(options.surface instanceof Element)) needs('surface, an element');
    if (typeof options.touchAction !== 'string') needs('touchAction, a CSS touch-action');
    for (const key of ['holdTime', 'tapTime'])
      if (!(options[key] >= 0)) needs(key + ', in milliseconds');
    for (const key of ['dragDistance', 'tapDistance'])
      if (!(options[key] >= 0)) needs(key + ', in pixels');
    for (const key of ['onHold', 'onDragStart', 'onPinchStart', 'onPinchMove', 'onPinchEnd'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  function create(options) {
    checkInputs(options);
    const { surface } = options;
    surface.style.touchAction = options.touchAction;
    surface.style.webkitTouchCallout = 'none';
    surface.style.webkitUserSelect = 'none';
    surface.style.userSelect = 'none';

    // the fingers on the surface, by pointer: where each was pressed and is, and what it did
    const fingers = new Map();
    let lastTap = null,
      pinch = null;
    const pointOf = event => ({ x: event.clientX, y: event.clientY });
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const middleOf = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const twoFingers = () => [...fingers.values()].slice(0, 2).map(finger => finger.at);

    function press(event) {
      if (event.pointerType !== 'touch' || !surface.contains(event.target)) return;
      const at = pointOf(event),
        finger = {
          down: event,
          start: at,
          at,
          moved: false,
          held: false,
          pinched: false,
          afterTap:
            lastTap &&
            performance.now() - lastTap.time <= options.tapTime &&
            distance(at, lastTap) <= options.tapDistance
              ? lastTap.down
              : null
        };
      lastTap = null;
      fingers.set(event.pointerId, finger);
      if (fingers.size === 2) return startPinch();
      if (fingers.size > 2 || pinch) return (finger.pinched = true);
      finger.timer = setTimeout(() => {
        if (finger.moved || finger.pinched || fingers.get(event.pointerId) !== finger) return;
        finger.held = true;
        options.onHold(finger.down);
      }, options.holdTime);
    }
    function move(event) {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      finger.at = pointOf(event);
      if (pinch) {
        if (fingers.size >= 2) {
          const [a, b] = twoFingers();
          options.onPinchMove({
            scale: distance(a, b) / pinch.startDistance,
            middle: middleOf(a, b)
          });
        }
        return;
      }
      if (
        finger.moved ||
        finger.pinched ||
        distance(finger.at, finger.start) <= options.dragDistance
      )
        return;
      finger.moved = true;
      clearTimeout(finger.timer);
      options.onDragStart({
        down: finger.down,
        event,
        sideways: Math.abs(finger.at.x - finger.start.x) > Math.abs(finger.at.y - finger.start.y),
        afterHold: finger.held,
        afterTap: !!finger.afterTap
      });
    }
    function end(event) {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      clearTimeout(finger.timer);
      fingers.delete(event.pointerId);
      fingerLiftedAt = performance.now();
      if (finger.held) heldFingerLiftedAt = fingerLiftedAt;
      if (pinch && fingers.size < 2) {
        pinch = null;
        options.onPinchEnd();
      }
      if (
        event.type === 'pointerup' &&
        !finger.moved &&
        !finger.held &&
        !finger.pinched &&
        !fingers.size
      )
        lastTap = { ...finger.start, down: finger.down, time: performance.now() };
    }
    function startPinch() {
      for (const finger of fingers.values()) {
        clearTimeout(finger.timer);
        finger.pinched = true;
      }
      const [a, b] = twoFingers();
      pinch = { startDistance: distance(a, b) || 1 };
      options.onPinchStart(middleOf(a, b));
    }
    // a held finger let go: the mouse events the browser makes of it (a mousedown, mouseup and
    // click where it was let go, just after) do nothing
    const LIFT_EVENTS_TIME = 500;
    let heldFingerLiftedAt = -Infinity;
    function swallowLiftEvent(event) {
      if (performance.now() - heldFingerLiftedAt > LIFT_EVENTS_TIME) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.type === 'click') heldFingerLiftedAt = -Infinity;
    }
    // the browser's own double-click that taps make (a mouse's is left to the page): its dblclick
    // and the second tap's mouse events (detail 2); a double tap is told by afterTap
    let fingerLiftedAt = -Infinity;
    function blockTapDoubleClick(event) {
      if (
        (event.type !== 'dblclick' && event.detail < 2) ||
        performance.now() - fingerLiftedAt > LIFT_EVENTS_TIME ||
        !surface.contains(event.target)
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    // the browser's own long press, while a finger is on the surface: holds are told by onHold
    function blockLongPress(event) {
      if (fingers.size && surface.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }

    window.addEventListener('pointerdown', press, true);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    window.addEventListener('contextmenu', blockLongPress, true);
    for (const type of ['mousedown', 'mouseup', 'click', 'dblclick'])
      window.addEventListener(type, blockTapDoubleClick, true);
    for (const type of ['mousedown', 'mouseup', 'click'])
      window.addEventListener(type, swallowLiftEvent, true);

    return {
      afterTap: event => (fingers.get(event.pointerId) || {}).afterTap || null,
      fingerCount: () => fingers.size
    };
  }

  return { create };
})();
