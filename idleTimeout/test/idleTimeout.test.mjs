/* The idle timeout module, on its sample: what counts as activity, and its Keep running button,
   hide the countdown and start the idle time again. Told the time (updateAt), so nothing waits. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForIdleTimeout.js'], async opened => {
  page = opened;
});

const NOTICE = '#sampleIdleTimeout';
/* Whether the countdown shows, and its seconds, this many seconds after `since`. */
const after = seconds =>
  run(
    page,
    ms => {
      sampleIdleTimeout.updateAt(window.testStart + ms);
      const notice = document.getElementById('sampleIdleTimeout');
      return [notice.checkVisibility(), notice.querySelector('.idleTimeoutSeconds').textContent];
    },
    seconds * 1000
  );
const startNow = () => run(page, () => (window.testStart = Date.now()));

test('activity, or Keep running, hides the countdown and starts the idle time again', async () => {
  await run(page, () => sampleIdleTimeout.start());
  await startNow();
  // (idle for 3 s, then counting down from 10)
  assert.deepStrictEqual(await after(6.5), [true, '7']);
  await page.keyboard.press('Shift');
  await startNow();
  assert.strictEqual((await after(0))[0], false, 'a key');
  assert.strictEqual((await after(2.5))[0], false);
  assert.strictEqual((await after(3.5))[0], true);
  await run(page, () => document.querySelector('#sampleIdleTimeout button').click());
  await startNow();
  assert.strictEqual((await after(2.5))[0], false, 'Keep running');
  await run(page, () => sampleIdleTimeout.stop());
  assert.strictEqual(await page.locator(NOTICE).isVisible(), false);
});

test('the countdown over, it says so once and stops watching', async () => {
  await run(page, () => sampleIdleTimeout.start());
  await startNow();
  assert.deepStrictEqual(await after(12.5), [true, '1']);
  assert.strictEqual((await after(13.5))[0], false);
  assert.match(await page.textContent('#idleTimeoutOutput'), /^Timed out/);
  assert.strictEqual(await run(page, () => sampleIdleTimeout.isWatching()), false);
});
