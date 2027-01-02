/* The new version notice module, on its sample, the server answering with the same page or a newer
   one: nothing for the same, a notice for a newer one until Not now, Reload loading the page again
   and its version not offered again; and on a narrow page its buttons below its text. */
import assert from 'node:assert';
import test from 'node:test';
import { OPEN_TIME_LIMIT, onSamplePage, run, sampleReady } from './samplePage.mjs';

let page;
const FILES = ['./host/_sampleOptionsForNewVersionNotice.js'];
onSamplePage(FILES, async opened => {
  page = opened;
});

const NOTICE = '#sampleNewVersionNotice';
const isShown = () => page.locator(NOTICE).isVisible();
/* The page's tab coming back into view, and the server's answer to the notice's question. */
const comeBack = () =>
  run(page, async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    await sampleNewVersionNotice.check();
  });
/* Runs fn with the server giving a newer page to who asks for it (not to a page loading). */
const withNewerPage = async fn => {
  const answers = new Set();
  const answer = async route => {
    const response = await route.fetch(),
      body = (await response.text())
        .replace(/\?v=[0-9a-f]+/, '?v=0000beef')
        .replace(/(id="versionNumber">)[^<]*/, '$19.99.99.9');
    await route.fulfill({ response, body });
  };
  const asked = route => {
    if (route.request().resourceType() !== 'fetch') return route.continue();
    const answered = answer(route).finally(() => answers.delete(answered));
    answers.add(answered);
    return answered;
  };
  const PAGE = url => url.pathname === '/';
  await page.route(PAGE, asked);
  try {
    await fn();
  } finally {
    // (coming back can ask twice, and only the second is waited for there)
    await Promise.all(answers);
    await page.unroute(PAGE);
  }
};

test('the same page on the server is no new version, and shows no notice', async () => {
  await comeBack();
  assert.strictEqual(await isShown(), false);
});

test('a newer page is announced, reloading nothing by itself; Not now hides it until you come back', () =>
  withNewerPage(async () => {
    await run(page, () => (window.notReloaded = true));
    await comeBack();
    assert.strictEqual(await isShown(), true, 'the notice shows');
    assert.match(await page.textContent(NOTICE + ' .newVersionNoticeText'), /9\.99\.99\.9/);
    await page.waitForTimeout(300);
    assert.strictEqual(await run(page, () => window.notReloaded), true, 'not reloaded');
    await page.click(NOTICE + ' .newVersionNoticeLater');
    assert.strictEqual(await isShown(), false, 'Not now hides it');
    await comeBack();
    assert.strictEqual(await isShown(), true, 'coming back shows it again');
  }));

test('on a narrow page the text takes one line, its buttons below it', async () => {
  await page.setViewportSize({ width: 375, height: 700 });
  const sizes = await run(page, () => {
    const notice = document.getElementById('sampleNewVersionNotice'),
      text = notice.querySelector('.newVersionNoticeText');
    text.textContent = 'New version available (6.12.15.99)';
    notice.hidden = false;
    const words = text.getBoundingClientRect(),
      buttons = notice.querySelector('.newVersionNoticeButtons').getBoundingClientRect(),
      box = notice.getBoundingClientRect();
    notice.hidden = true;
    return {
      lines: Math.round(words.height / parseFloat(getComputedStyle(text).lineHeight)),
      buttonsBelow: buttons.top >= words.bottom - 1,
      fits: box.left >= 0 && box.right <= innerWidth
    };
  });
  await page.setViewportSize({ width: 1200, height: 800 });
  assert.deepStrictEqual(sizes, { lines: 1, buttonsBelow: true, fits: true });
});

test(
  'Reload loads the page again, and its version is not offered again',
  { timeout: OPEN_TIME_LIMIT },
  () =>
    withNewerPage(async () => {
      await run(page, () => (window.notReloaded = true));
      await comeBack();
      await Promise.all([page.waitForEvent('load'), page.click(NOTICE + ' .newVersionNoticeNow')]);
      await sampleReady(page, FILES);
      assert.strictEqual(await run(page, () => window.notReloaded), undefined, 'reloaded');
      // (the page loaded is the old one, as from a browser's cache)
      await comeBack();
      assert.strictEqual(await isShown(), false, 'not offered again');
    })
);
