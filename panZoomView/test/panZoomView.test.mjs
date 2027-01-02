/* The pan and zoom view module, on the page: bringing a point of the drawing into view, and the
   right button panning or asking for the page's menu, whether the system asks on the press or on
   letting go. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(
  ['./host/_sampleOptionsForPanZoomView.js', './panZoomView/panZoomView.js'],
  async opened => {
    page = opened;
  }
);

test('a point is moved to the middle only when off the surface or within the margin of its edge, the zoom kept', async () => {
  const seen = await run(page, () => {
    const svg = document.querySelector('#samplePanZoom svg'),
      { width, height } = svg.getBoundingClientRect(),
      margin = 20,
      before = samplePanZoom.view();
    // content point `at`, shown `left`, `top` pixels from the surface's corner, then brought into view
    const places = (left, top, zoom) => {
      const at = { x: 30, y: -10 };
      samplePanZoom.setView({ x: left - at.x * zoom, y: top - at.y * zoom, zoom });
      samplePanZoom.bringIntoView(at.x, at.y, margin);
      const box = svg.getBoundingClientRect(),
        now = samplePanZoom.contentToScreen(at.x, at.y),
        near = (a, b) => Math.abs(a - b) < 0.01,
        shownAt = (x, y) => near(now.x - box.left, x) && near(now.y - box.top, y);
      const where = shownAt(left, top)
        ? 'stayed'
        : shownAt(width / 2, height / 2)
          ? 'middle'
          : 'elsewhere';
      return [where, samplePanZoom.view().zoom];
    };
    const result = {
      inView: places(margin + 1, margin + 1, 1),
      nearLeft: places(margin - 1, height / 3, 1),
      nearRight: places(width - margin + 1, height / 3, 1),
      nearTop: places(width / 3, margin - 1, 1),
      nearBottom: places(width / 3, height - margin + 1, 1),
      offScreen: places(-500, height + 500, 1),
      inViewZoomed: places(width / 3, height / 3, 2),
      offScreenZoomed: places(width + 500, -500, 2)
    };
    samplePanZoom.setView(before);
    return result;
  });
  assert.deepStrictEqual(seen, {
    inView: ['stayed', 1],
    nearLeft: ['middle', 1],
    nearRight: ['middle', 1],
    nearTop: ['middle', 1],
    nearBottom: ['middle', 1],
    offScreen: ['middle', 1],
    inViewZoomed: ['stayed', 2],
    offScreenZoomed: ['middle', 2]
  });
});

/* What a view made for the test is told, its menu asked for on the press (as macOS and Linux do) or
   on letting go (as Windows does): each step a name of `does`, below. */
const told = steps =>
  run(
    page,
    steps => {
      const surface = document.createElement('div');
      surface.style.cssText =
        'position: fixed; left: 0; top: 0; width: 300px; height: 200px; z-index: 999999';
      surface.innerHTML = '<div style="width: 100px; height: 100px"></div>';
      document.body.append(surface);
      // (events made by a script have no pointer to capture)
      surface.setPointerCapture = () => {};
      const said = [];
      const view = panZoomView.create({
        surface,
        content: surface.firstChild,
        start: { x: 0, y: 0, zoom: 1 },
        minZoom: 1,
        maxZoom: 1,
        wheelSpeed: 1,
        pinchWheelSpeed: 1,
        fitMargin: 0,
        fitMaxZoom: 1,
        panningClass: 'panning',
        moveDistance: 3,
        fingerMoveDistance: 6,
        onChange: () => {},
        onPanEnd: moved => said.push(moved ? 'panned' : 'pressed'),
        onMenu: at =>
          said.push(['menu', at.target === surface.firstChild, at.clientX, at.clientY].join(' '))
      });
      surface.addEventListener('pointerdown', event => view.startPan(event));
      const pointer = (type, button, x) =>
          surface.dispatchEvent(
            new PointerEvent(type, { bubbles: true, pointerId: 1, button, clientX: x, clientY: 20 })
          ),
        does = {
          rightDown: () => pointer('pointerdown', 2, 20),
          rightUp: () => pointer('pointerup', 2, 20),
          leftDown: () => pointer('pointerdown', 0, 20),
          leftUp: () => pointer('pointerup', 0, 20),
          move: () => pointer('pointermove', -1, 60),
          cancel: () => view.cancelPan(),
          // given to the surface, as when the press drew what is under the pointer again
          menu: () => {
            const event = new MouseEvent('contextmenu', {
              cancelable: true,
              clientX: 20,
              clientY: 20
            });
            surface.dispatchEvent(event);
            if (!event.defaultPrevented) said.push("the browser's menu");
          }
        };
      for (const step of steps) {
        does[step]();
        said.push(step);
      }
      surface.remove();
      // what was said at each step, the steps where nothing was left out
      return said.filter((text, i) => !steps.includes(text) || (i && !steps.includes(said[i - 1])));
    },
    steps
  );
const MENU = 'menu true 20 20';

test('a right-click asks for the menu once let go, whichever way the system asks', async () => {
  assert.deepStrictEqual(await told(['rightDown', 'rightUp', 'menu']), [MENU, 'menu']);
  assert.deepStrictEqual(await told(['rightDown', 'menu', 'rightUp']), [MENU, 'rightUp']);
});

test('the right button panning asks for no menu, also when the system asks twice, and the next one asked for opens', async () => {
  const panned = ['panned', 'rightUp'];
  assert.deepStrictEqual(await told(['rightDown', 'move', 'rightUp', 'menu']), panned);
  assert.deepStrictEqual(await told(['rightDown', 'menu', 'move', 'rightUp']), panned);
  assert.deepStrictEqual(await told(['rightDown', 'menu', 'move', 'rightUp', 'menu']), panned);
  assert.deepStrictEqual(await told(['rightDown', 'move', 'rightUp', 'menu', 'menu']), [
    ...panned,
    MENU,
    'menu'
  ]);
});

test('a pan the page stops asks for no menu, and another button asks for one only by itself', async () => {
  assert.deepStrictEqual(await told(['rightDown', 'cancel', 'rightUp', 'menu']), []);
  assert.deepStrictEqual(await told(['leftDown', 'leftUp', 'menu']), [
    'pressed',
    'leftUp',
    MENU,
    'menu'
  ]);
});
