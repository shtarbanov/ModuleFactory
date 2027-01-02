/* The tilePanel tests' own helper: opens the page with the modules' samples (index.html) in a browser
   before a test file's tests (onSamplePage) and closes it after them, checking that no script failed. */
import assert from 'node:assert';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
/* The longest one step in the browser may take, as a test (test.mjs), and the
   longest opening or reloading the page may, in milliseconds. */
const STEP_TIME_LIMIT = 5000;
const OPEN_TIME_LIMIT = 8000;

/* Serves this folder on a free local port: { url, close }. */
const serve = () =>
  new Promise(resolve => {
    const server = createServer((request, response) => {
      const address = decodeURIComponent(request.url.split('?')[0]),
        file = path.join(ROOT, address.endsWith('/') ? address + 'index.html' : address);
      if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory())
        return response.writeHead(404).end();
      response.writeHead(200, {
        'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream'
      });
      createReadStream(file).pipe(response);
    });
    server.listen(0, '127.0.0.1', () =>
      resolve({
        url: `http://127.0.0.1:${server.address().port}/`,
        close: () => new Promise(done => server.close(done))
      })
    );
  });

/* Waits for two frames, so what the page does on its next frame is done. */
export const nextFrames = page =>
  page.evaluate(
    () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
  );

/* Runs fn(arg) in the page and returns its result. */
export const run = (page, fn, arg) => page.evaluate(fn, arg);

/* Waits until the page has loaded and its samples are made, then puts what `files` export on
   window, for the tests: each by its path from the page ('./fieldForm/fieldForm.js'), which the
   page's import map makes the very copy the page runs. */
async function sampleReady(page, files) {
  await page.waitForLoadState('load');
  await page.waitForFunction(
    () => !document.body.classList.contains('loading') && document.fonts.status === 'loaded'
  );
  await page.evaluate(async files => {
    for (const file of files)
      Object.assign(window, await import(new URL(file, location.href).href));
  }, files);
  await nextFrames(page);
}

/* Opens the samples' page for the tests of a file, with an empty browser storage, and gives the
   page to `opened` once it is ready, with what `files` export on window. `size` is the window's;
   with `touch`, on a touch screen, whose scroll bars take no room. The browser is the one
   test.mjs started (MODULES_BROWSER), else one started for this file. */
export function onSamplePage(files, opened, { size = { width: 1200, height: 800 }, touch } = {}) {
  let server, browser;
  const errors = [];
  test.before(
    async () => {
      server = await serve();
      browser = await (process.env.MODULES_BROWSER
        ? chromium.connect(process.env.MODULES_BROWSER)
        : chromium.launch());
      const context = await browser.newContext({
          viewport: size,
          hasTouch: !!touch,
          isMobile: !!touch
        }),
        page = await context.newPage();
      page.setDefaultTimeout(STEP_TIME_LIMIT);
      page.on('pageerror', error => errors.push(error.stack || error.message));
      await page.goto(server.url);
      await page.waitForFunction(() => !document.body.classList.contains('loading'));
      // the Module Inspector would cover the right of the page
      await page.click('#closeModuleInspector');
      await sampleReady(page, files);
      await opened(page);
    },
    { timeout: OPEN_TIME_LIMIT }
  );
  test.after(async () => {
    await browser?.close();
    await server?.close();
    assert.deepStrictEqual(errors, [], 'script errors on the page');
  });
}

/* Where the `n`th element of a selector is on the screen, scrolled into view: its middle { x, y },
   and its box. */
export const middleOf = (page, selector, n = 0) =>
  run(
    page,
    ([selector, n]) => {
      const element = document.querySelectorAll(selector)[n];
      element.scrollIntoView({ block: 'nearest' });
      const { left, top, width, height } = element.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2, left, top, width, height };
    },
    [selector, n]
  );

/* Drags with the mouse from one place on the screen to another, in a few steps as a person does. */
export async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/* A finger on a touch screen's page: touch(type, points) sends 'touchStart', 'touchMove' or
   'touchEnd' with a finger at each of the points. */
export async function fingersOn(page) {
  const screen = await page.context().newCDPSession(page);
  return (type, points = []) =>
    screen.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ x, y }, id) => ({ x, y, id }))
    });
}
