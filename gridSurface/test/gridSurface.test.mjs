/* The grid surface module, on the page: a surface made there first in its parent, its layers in
   order; the dots following the view and thinning out zoomed out, never under their smallest
   radius; the grid still covering the whole surface after a view far away; the inputs it refuses;
   and the page's sample panned by a drag. */
/* global testSurface */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/pageHelpers.js', './gridSurface/gridSurface.js'], async opened => {
  page = opened;
});

/* Makes a surface of 300 by 200 pixels in a new box on the page, with these options changed, and
   keeps it as window.testSurface. */
const makeSurface = (changed = {}) =>
  run(
    page,
    changed => {
      document.getElementById('testSurfaceBox')?.remove();
      const box = document.createElement('div');
      box.id = 'testSurfaceBox';
      box.style.cssText = 'position: relative; width: 300px; height: 200px';
      box.innerHTML = '<button id="testSurfaceButton">Over the drawing</button>';
      document.body.prepend(box);
      window.testSurface = gridSurface.create({
        id: 'testSurface',
        contentId: 'testSurfaceContent',
        parent: box,
        label: 'A test drawing',
        role: 'application',
        layers: ['testBottom', 'testTop'],
        gridSpacing: 10,
        dotRadius: 0.9,
        minDotRadius: 0.6,
        minDotSpacing: 8,
        colors: { background: 'white', dot: 'gray' },
        ...changed
      });
    },
    changed
  );
/* The surface's dots now: how far apart they are drawn in drawing units, their radius in drawing
   units, and the pattern's transform. */
const dots = () =>
  run(page, () => {
    const pattern = document.getElementById('testSurfaceGrid');
    return {
      apart: +pattern.getAttribute('width'),
      radius: +pattern.querySelector('circle').getAttribute('r'),
      transform: pattern.getAttribute('patternTransform'),
      step: testSurface.dotStep()
    };
  });

test('the surface goes first in its parent, its layers in order in its content', async () => {
  await makeSurface();
  const made = await run(page, () => {
    const svg = testSurface.element;
    return {
      first: svg.parentElement.firstElementChild === svg,
      id: svg.id,
      label: svg.getAttribute('aria-label'),
      role: svg.getAttribute('role'),
      children: [...svg.children].map(child => child.tagName),
      content: testSurface.content.id,
      layers: [...testSurface.content.children].map(child => child.id),
      layer: testSurface.layer('testTop') === testSurface.content.lastElementChild,
      size: [svg.getBoundingClientRect().width, svg.getBoundingClientRect().height],
      touchAction: getComputedStyle(svg).touchAction
    };
  });
  assert.deepStrictEqual(made, {
    first: true,
    id: 'testSurface',
    label: 'A test drawing',
    role: 'application',
    children: ['defs', 'rect', 'g'],
    content: 'testSurfaceContent',
    layers: ['testBottom', 'testTop'],
    layer: true,
    size: [300, 200],
    touchAction: 'none'
  });
  await assert.rejects(
    run(page, () => testSurface.layer('nothing')),
    /no layer "nothing"/
  );
});

test('the dots follow the view, thinning out zoomed out, never under their smallest radius', async () => {
  await makeSurface();
  const at = view => run(page, view => testSurface.setView(view), view).then(dots);
  assert.deepStrictEqual(await at({ x: 40, y: 30, zoom: 1 }), {
    apart: 10,
    radius: 0.9,
    transform: 'translate(40 30) scale(1)',
    step: 1
  });
  // 10 units at 0.25 are 2.5 pixels: every 5th dot (12.5 pixels), each 0.6 pixels at least
  const quarter = await at({ x: 0, y: 0, zoom: 0.25 });
  assert.deepStrictEqual([quarter.apart, quarter.step, quarter.radius], [50, 5, 2.4]);
  const tenth = await at({ x: 0, y: 0, zoom: 0.1 });
  assert.deepStrictEqual([tenth.apart, tenth.step], [100, 10]);
  assert.strictEqual((await at({ x: 0, y: 0, zoom: 4 })).step, 1);
});

test('the grid still covers the whole surface after a view far away', async () => {
  await makeSurface();
  const covered = await run(page, () => {
    testSurface.setView({ x: -5e6, y: 3e6, zoom: 0.5 });
    const surface = testSurface.element.getBoundingClientRect(),
      grid = testSurface.element.querySelector('rect').getBoundingClientRect();
    return [grid.width === surface.width, grid.height === surface.height];
  });
  assert.deepStrictEqual(covered, [true, true]);
});

test('a missing input, or two layers with one id, is an error naming it', async () => {
  await assert.rejects(makeSurface({ minDotRadius: undefined }), /needs minDotRadius/);
  await assert.rejects(makeSurface({ colors: { background: 'white' } }), /needs colors\.dot/);
  await assert.rejects(makeSurface({ layers: ['a', 'a'] }), /two layers have the same id/);
  await makeSurface();
  await assert.rejects(
    run(page, () => testSurface.setView({ x: 0, y: 0, zoom: 0 })),
    /a view is \{ x, y, zoom \}/
  );
});

test("the page's sample pans with a drag, its dots following", async () => {
  const box = await run(page, () => {
    const area = $('sampleGridSurfaceArea');
    area.scrollIntoView({ block: 'center' });
    const r = area.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const before = await run(page, () => $('gridSurfaceOutput').textContent);
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 20, { steps: 5 });
  await page.mouse.up();
  const after = await run(page, () => ({
    said: $('gridSurfaceOutput').textContent,
    transform: $('sampleGridSurfaceGrid').getAttribute('patternTransform')
  }));
  const viewSaid = said =>
    said
      .match(/^View: x (\d+), y (\d+), zoom 1\.00/)
      .slice(1)
      .map(Number);
  assert.match(before, /^View: x \d+, y \d+, zoom 1\.00; a dot every 1 grid spaces$/);
  const [startX, startY] = viewSaid(before);
  // (the pan starts once the drag passes the pan and zoom view's move distance)
  const [x, y] = viewSaid(after.said);
  assert.ok(x > startX + 20 && y > startY + 10, 'panned right and down: ' + after.said);
  // (the page says the view rounded)
  const dotsAt = after.transform.match(/^translate\((\S+) (\S+)\) scale\(1\)$/).slice(1);
  assert.deepStrictEqual(
    dotsAt.map(at => Math.round(+at)),
    [x, y]
  );
});
