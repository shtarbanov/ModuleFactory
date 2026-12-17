/* Demo player: plays a demo of an interface over and over, with a drawn pointer that moves,
   presses, drags, clicks and scrolls by firing the same pointer, mouse and wheel events a person's
   hand would, so the real interface responds. It knows nothing of the page or of what a demo
   shows: each demo is a script of the pointer's actions. A module of PneumaticStudio_MODULES,
   made there and copied to PneumaticStudio by its developerScripts/copyModules.mjs. Its
   stylesheet is demoPlayer.css, beside it.

   demoPlayer.loop(area, demo, colors) plays demo in area (an element; the pointer is drawn in it,
   and points are pixels from its top left) until the page closes, drawing the pointer in colors
   (any CSS colors, all required): ink (the arrow, the hand's outline and the hint's background),
   outline (around the arrow, inside the hand, and the hint's text) and press (the ring while it
   presses). Each round:
     demo.start()          puts the interface back as it was (optional; may be async)
     the pointer starts near the bottom middle of area (at once in the first round, after a
                           moment in the next ones)
     await demo.play(pointer)
   pointer:
     move(point, ms)       glides to point ([x, y]), dragging when pressed (ms 650 by default)
     press(), release()    the button down and up where the pointer is
     click()               press and release, then a click, where the pointer is
     scroll(deltaY, count) count turns of the wheel where the pointer is (negative: up)
     hand(on)              shows a hand instead of the arrow (for dragging the view)
     hint(text)            a short label beside the pointer ('Scroll'), or none for ''
     spot(target, dy)      a point of an element (or the first one a selector finds): its
                           middle, or dy pixels below its top
     by(point, dx, dy)     point moved by dx and dy
     sleep(ms)             waits */
// @ts-check
/** A point, in pixels from the area's top left.
 * @typedef {[number, number]} DemoPlayerPoint */
/** A demo (loop): start() puts the interface back as it was, play(pointer) plays it.
 * @typedef {{ start?: () => void | Promise<void>, play: (pointer: DemoPlayerPointer) => Promise<void> }} DemoPlayerDemo */
/** The pointer's colors (loop).
 * @typedef {{ ink: string, outline: string, press: string }} DemoPlayerColors */
/** The drawn pointer a demo plays with (above).
 * @typedef {object} DemoPlayerPointer
 * @property {(point: DemoPlayerPoint) => void} placeAt
 * @property {(point: DemoPlayerPoint, ms?: number) => Promise<void>} move
 * @property {() => Promise<void>} press
 * @property {() => Promise<void>} release
 * @property {() => Promise<void>} click
 * @property {(deltaY: number, count: number) => Promise<void>} scroll
 * @property {(on: boolean) => void} hand
 * @property {(text: string) => void} hint
 * @property {(target: string | Element, dy?: number) => DemoPlayerPoint} spot
 * @property {(point: DemoPlayerPoint, dx: number, dy?: number) => DemoPlayerPoint} by
 * @property {(ms: number) => Promise<void>} sleep */
export const demoPlayer = (() => {
  const POINTER_ID = 1,
    sleep = (/** @type {number} */ ms) =>
      /** @type {Promise<void>} */ (new Promise(done => setTimeout(done, ms))),
    nextFrame = () => new Promise(done => requestAnimationFrame(done));
  const POINTER_DRAWING =
    '<i></i>' +
    '<svg class="arrow" viewBox="0 0 10 14"><path d="M0 0V11.5L3 8.8L5.2 13.4L7 12.6L4.8 8.1H8.8Z"/></svg>' +
    '<svg class="hand open" viewBox="0 0 24 24"><path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>' +
    '<svg class="hand grab" viewBox="0 0 24 24"><path d="M18 11.5V9a2 2 0 0 0-4 0v1.4M14 10V8a2 2 0 0 0-4 0v2M10 9.9V9a2 2 0 0 0-4 0v5M6 14a2 2 0 0 0-4 0M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0"/></svg>' +
    '<b></b>';

  /* Pointer capture for the drawn pointer, as the browser keeps it for a real one: an element
     that captures it gets its moves and its release. */
  /** @type {Element | null} */
  let captured = null;
  function takeOverPointerCapture() {
    const own = {
      set: Element.prototype.setPointerCapture,
      release: Element.prototype.releasePointerCapture,
      has: Element.prototype.hasPointerCapture
    };
    /** @this {Element} @param {number} pointerId */
    Element.prototype.setPointerCapture = function (pointerId) {
      if (pointerId === POINTER_ID) captured = this;
      else own.set.call(this, pointerId);
    };
    /** @this {Element} @param {number} pointerId */
    Element.prototype.releasePointerCapture = function (pointerId) {
      if (pointerId !== POINTER_ID) own.release.call(this, pointerId);
      else if (captured === this) captured = null;
    };
    /** @this {Element} @param {number} pointerId */
    Element.prototype.hasPointerCapture = function (pointerId) {
      return pointerId === POINTER_ID ? captured === this : own.has.call(this, pointerId);
    };
  }

  const COLOR_KEYS = /** @type {const} */ (['ink', 'outline', 'press']);
  /** @param {HTMLElement} area @param {DemoPlayerColors} colors @returns {DemoPlayerPointer} */
  function makePointer(area, colors) {
    const drawing = document.createElement('div');
    drawing.className = 'demoPointer';
    for (const key of COLOR_KEYS) drawing.style.setProperty('--demoPlayer-' + key, colors[key]);
    drawing.innerHTML = POINTER_DRAWING;
    area.append(drawing);
    let x = 0,
      y = 0,
      pressed = false;
    const draw = () => {
      drawing.style.transform = `translate(${x}px,${y}px)`;
      drawing.classList.toggle('down', pressed);
    };
    const client = () => {
      const box = area.getBoundingClientRect();
      return { clientX: box.left + x, clientY: box.top + y };
    };
    const under = () => {
      const { clientX, clientY } = client();
      return document.elementFromPoint(clientX, clientY) || area;
    };
    const fire = (/** @type {string} */ type, /** @type {Element} */ target) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: POINTER_ID,
          pointerType: 'mouse',
          isPrimary: true,
          button: type === 'pointermove' ? -1 : 0,
          buttons: pressed ? 1 : 0,
          ...client()
        })
      );
    /** @type {DemoPlayerPointer} */
    const pointer = {
      // where the pointer is, without moving it there (each round's start)
      placeAt([px, py]) {
        x = px;
        y = py;
        pressed = false;
        captured = null;
        draw();
      },
      async move([tx, ty], ms = 650) {
        const x0 = x,
          y0 = y,
          t0 = performance.now();
        for (;;) {
          const k = Math.min(1, (performance.now() - t0) / ms),
            eased = k * k * (3 - 2 * k);
          x = x0 + (tx - x0) * eased;
          y = y0 + (ty - y0) * eased;
          draw();
          fire('pointermove', (pressed && captured) || under());
          if (k >= 1) return;
          await nextFrame();
        }
      },
      async press() {
        pressed = true;
        draw();
        fire('pointerdown', under());
        await sleep(160);
      },
      async release() {
        pressed = false;
        draw();
        const target = captured || under();
        captured = null;
        fire('pointerup', target);
        await sleep(160);
      },
      async click() {
        await pointer.press();
        await pointer.release();
        under().dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...client() })
        );
      },
      async scroll(deltaY, count) {
        for (let i = 0; i < count; i++) {
          under().dispatchEvent(
            new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, ...client() })
          );
          await sleep(70);
        }
      },
      hand: on => drawing.classList.toggle('hand', on),
      hint(text) {
        /** @type {HTMLElement} (made with the drawing) */ (
          drawing.querySelector('b')
        ).textContent = text || '';
      },
      spot(target, dy) {
        const element = /** @type {Element} (the demo's: there) */ (
            typeof target === 'string' ? document.querySelector(target) : target
          ),
          r = element.getBoundingClientRect(),
          box = area.getBoundingClientRect();
        return [
          r.left + r.width / 2 - box.left,
          dy === undefined ? r.top + r.height / 2 - box.top : r.top - box.top + dy
        ];
      },
      by: ([px, py], dx, dy = 0) => [px + dx, py + dy],
      sleep
    };
    return pointer;
  }

  /** @param {HTMLElement} area @param {DemoPlayerDemo} demo @param {DemoPlayerColors} colors */
  async function loop(area, demo, colors) {
    for (const key of COLOR_KEYS)
      if (!(colors && typeof colors[key] === 'string' && colors[key]))
        throw new Error('The demo player needs colors.' + key);
    takeOverPointerCapture();
    const pointer = makePointer(area, colors);
    for (let round = 0; ; round++) {
      if (demo.start) await demo.start();
      pointer.hand(false);
      pointer.hint('');
      pointer.placeAt([area.clientWidth * 0.5, area.clientHeight - 24]);
      // the first round moves at once; later ones show the fresh start for a moment
      if (round) await sleep(600);
      await demo.play(pointer);
      await sleep(1400);
    }
  }

  return { loop };
})();
