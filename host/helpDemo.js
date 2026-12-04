/* Help demos: with ?demo=N the page shows only the timeline and plays one action over and over,
   with a drawn pointer firing scripted pointer events. help.html shows each demo in a frame. */
function playHelpDemo(n) {
  const editor = scheduleWindow.editor,
    { timeline, wave } = editor.elements(),
    steps = () => sampleSchedule.schedule().steps;
  document.documentElement.classList.add('demo');
  wave.setPointerCapture = () => {};
  const pointer = document.createElement('div');
  pointer.className = 'democursor';
  pointer.innerHTML =
    '<i></i><svg class="arrow" viewBox="0 0 10 14"><path d="M0 0V11.5L3 8.8L5.2 13.4L7 12.6L4.8 8.1H8.8Z"/></svg><svg class="hand open" viewBox="0 0 24 24"><path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg><svg class="hand grab" viewBox="0 0 24 24"><path d="M18 11.5V9a2 2 0 0 0-4 0v1.4M14 10V8a2 2 0 0 0-4 0v2M10 9.9V9a2 2 0 0 0-4 0v5M6 14a2 2 0 0 0-4 0M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0"/></svg><b></b>';
  timeline.append(pointer);
  let x = 0,
    y = 0,
    pressed = false;
  const place = () => {
    pointer.style.transform = `translate(${x}px,${y}px)`;
    pointer.classList.toggle('down', pressed);
  };
  const handCursor = (on) => pointer.classList.toggle('hand', on),
    hint = (text) => {
      pointer.querySelector('b').textContent = text || '';
    };
  const client = () => {
    const b = timeline.getBoundingClientRect();
    return { clientX: b.left + x, clientY: b.top + y };
  };
  const fire = (el, type) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: pressed ? 1 : 0,
        ...client(),
      }),
    );
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    nextFrame = () => new Promise((r) => requestAnimationFrame(r));
  const spot = (selector, dy) => {
    const r = document.querySelector(selector).getBoundingClientRect(),
      b = timeline.getBoundingClientRect();
    return [
      r.left + r.width / 2 - b.left,
      dy === undefined ? r.top + r.height / 2 - b.top : r.top - b.top + dy,
    ];
  };
  async function move([tx, ty], ms = 650) {
    const x0 = x,
      y0 = y,
      t0 = performance.now();
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / ms),
        e = k * k * (3 - 2 * k);
      x = x0 + (tx - x0) * e;
      y = y0 + (ty - y0) * e;
      place();
      if (pressed) fire(wave, 'pointermove');
      if (k >= 1) return;
      await nextFrame();
    }
  }
  async function press() {
    pressed = true;
    place();
    const c = client();
    fire(document.elementFromPoint(c.clientX, c.clientY) || wave, 'pointerdown');
    await sleep(160);
  }
  async function release() {
    pressed = false;
    place();
    fire(wave, 'pointerup');
    await sleep(160);
  }
  async function click(selector) {
    await move(spot(selector));
    await press();
    document.querySelector(selector).click();
    await release();
  }
  async function wheel(dy, count) {
    for (let i = 0; i < count; i++) {
      timeline.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: dy,
          ...client(),
        }),
      );
      await sleep(70);
    }
  }
  const by = ([a, b], dx, dy = 0) => [a + dx, b + dy];
  const edge = (i) => spot(`[data-edge="${i}"]`, 16);
  const PLAYS = [
    async () => {
      await move(edge(0));
      await press();
      await move(by(edge(0), 50), 1100);
      await sleep(300);
      await move(by(edge(0), -40), 1100);
      await release();
    },
    async () => {
      const top = spot('[data-step-top="1"]'),
        { y } = editor.layout(),
        here = steps()[1].state,
        target = steps()[0].state;
      await move(top);
      await press();
      for (const state of [
        ...sampleSchedule
          .componentType()
          .states.map((s) => s.name)
          .filter((l) => l !== here && l !== target),
        target,
      ]) {
        await move([top[0], y(state)], 800);
        await sleep(350);
      }
      await sleep(400);
      await release();
    },
    async () => {
      await move(spot('.endButton [data-add]'));
      await press();
      await release();
      await sleep(1000);
      const plus = spot('.endButton [data-add]');
      await move(plus);
      await press();
      await move(by(plus, 45), 1100);
      await release();
    },
    async () => {
      const i = steps().length > 2 ? 2 : 0,
        start = i ? edge(i - 1) : spot('[data-delay-handle]', 16);
      await move(edge(i));
      await press();
      await move(by(start, i ? -4 : 2), 1100);
      await sleep(700);
      await release();
    },
    async () => {
      await move(spot('[data-delay-handle]', 16));
      await press();
      await move(by(spot('[data-delay-handle]', 16), 55), 1100);
      await release();
      await sleep(1500);
    },
    async () => {
      const { margin, plotWidth, base } = editor.layout(),
        middle = [margin.left + plotWidth * 0.45, (margin.top + base) / 2];
      await move(middle);
      hint('Scroll');
      await wheel(-40, 14);
      hint('');
      await sleep(300);
      handCursor(true);
      await sleep(300);
      await press();
      await move(by(middle, -90), 1200);
      await release();
      await sleep(300);
      handCursor(false);
      hint('Scroll');
      await wheel(40, 14);
      hint('');
    },
    async () => {
      await move(spot('[data-repeat]'));
      await press();
      await release();
      await sleep(500);
      await click('.repeatMenu [data-repeat-count="0"]');
      await sleep(500);
      await click('#startStop');
      await sleep(2600);
      await click('#startStop');
    },
  ];
  const demoTypeKey = new URLSearchParams(location.search).get('type');
  (async () => {
    for (;;) {
      handCursor(false);
      scheduleWindow.setComponentType(COMPONENT_TYPES[demoTypeKey] ? demoTypeKey : 'pump');
      editor.closePopups();
      x = timeline.clientWidth * 0.5;
      y = timeline.clientHeight - 24;
      place();
      await sleep(600);
      await PLAYS[n]();
      await sleep(1400);
    }
  })();
}
