/* The schedule viewer module, on its sample: its ruler in timecode, dragged, zoomed by the wheel
   and moved sideways, following the playhead or staying where it was put; the hints over the ruler
   and the playhead. */
import assert from 'node:assert';
import test from 'node:test';
import { middleOf, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForScheduleViewer.js'], async opened => {
  page = opened;
});

const AXIS = '#sampleScheduleViewer .scheduleViewerAxis';
/* The sample as it starts: its clock at 0, 20 seconds across following the playhead. */
test.beforeEach(() =>
  run(page, () => {
    sampleScheduleViewer.element.scrollIntoView({ block: 'center' });
    document.getElementById('resetSampleClock').click();
    const fit = sampleScheduleViewer.element.querySelector('.scheduleViewerFitTime');
    if (!fit.disabled) fit.click();
  })
);
const axisBox = () => middleOf(page, AXIS);
const showTime = time => run(page, time => sampleScheduleViewer.showTime(time), time);
/* The time at x pixels into the axis, from two ticks' times (as 1:05 or 0:02.5) and places (a
   label's x is its tick's, but the last's, moved in when there is no room). */
const timeAt = x =>
  run(
    page,
    ([axis, x]) => {
      const [a, b] = [...document.querySelectorAll(axis + ' text')].slice(1, 3).map(t => {
        const [minutes, seconds] = t.textContent.split(':').map(Number);
        return { t: minutes * 60 + seconds, x: +(t.getAttribute('x') || 0) };
      });
      return a.t + ((x - a.x) * (b.t - a.t)) / (b.x - a.x);
    },
    [AXIS, x]
  );

test('the time grabbed on the axis stays under the pointer while the clock moves on; let go, the axis moves on with now', async () => {
  await showTime(30);
  const axis = await axisBox(),
    x = axis.width / 2,
    grabbed = await timeAt(x);
  await page.mouse.move(axis.x, axis.y);
  await page.mouse.down();
  await page.mouse.move(axis.x + 60, axis.y, { steps: 3 });
  // the clock moves on while the axis is held
  for (const t of [32, 36, 40]) await showTime(t);
  assert.ok(Math.abs((await timeAt(x + 60)) - grabbed) < 0.3, 'the grabbed time stays');
  await page.mouse.up();
  // let go, the axis moves on with now again: now at three quarters of it
  await showTime(44);
  assert.ok(Math.abs((await timeAt(axis.width * 0.75)) - 44) < 0.3, 'caught up with now');
});

test('the wheel zooms around the pointer; sideways it moves back in time, where the ruler stays', async () => {
  await showTime(30);
  const axis = await axisBox(),
    x = axis.width * 0.4,
    under = await timeAt(x);
  // over a track, below the ruler
  await page.mouse.move(axis.left + x, axis.top + axis.height + 20);
  await page.mouse.wheel(0, 200);
  const secondsShown = () => run(page, () => sampleScheduleViewer.secondsShown());
  await page.waitForFunction(() => sampleScheduleViewer.secondsShown() > 20);
  assert.ok(Math.abs((await timeAt(x)) - under) < 0.3, 'the time under the pointer stays');
  // sideways, back in time: the ruler stays there as the clock moves on
  await page.mouse.wheel(-300, 0);
  const back = await timeAt(x);
  assert.ok(back < under, 'moved back in time');
  await showTime(31);
  assert.ok(Math.abs((await timeAt(x)) - back) < 0.3, 'it stays where it was moved');
  // the button left of the ruler: 20 seconds again, now at three quarters, and then off
  const fitTime = '#sampleScheduleViewer .scheduleViewerFitTime';
  assert.strictEqual(await page.isDisabled(fitTime), false);
  await page.click(fitTime);
  assert.strictEqual(await secondsShown(), 20);
  assert.ok(Math.abs((await timeAt(axis.width * 0.75)) - 31) < 0.3, 'following the playhead');
  assert.strictEqual(await page.isDisabled(fitTime), true, 'off while it shows that');
});

test('the ruler has its hint and the playhead its own, over the ruler and over a track', async () => {
  // the hints as the module sets them, the page's tooltips moving them from title as they show
  const hintOf = selector =>
    run(
      page,
      selector => {
        const element = document.querySelector(selector);
        return element.getAttribute('title') ?? element.getAttribute('data-hint');
      },
      selector
    );
  const PLOT = '#sampleScheduleViewer .scheduleViewerRow .scheduleViewerPlot';
  const axis = await axisBox(),
    track = await middleOf(page, PLOT);
  // the playhead is at 0 s, the plot's left edge
  await page.mouse.move(axis.x, axis.y);
  assert.match(await hintOf(AXIS), /^\[Click\] - move the playhead here/);
  await page.mouse.move(axis.left + 2, axis.y);
  assert.match(await hintOf(AXIS), /^\[Drag\] - move the playhead/);
  await page.mouse.move(track.left + 2, track.y);
  assert.match(await hintOf(PLOT), /^\[Drag\] - move the playhead/);
  await page.mouse.move(track.x, track.y);
  assert.ok(!(await hintOf(PLOT)), 'none on the rest of the track');
  await page.mouse.move(0, 0);
});

test('moving the playhead right of three quarters leaves the ruler put; running on, the playhead stays there', async () => {
  const axis = await axisBox();
  // where the playhead is, 0 to 1 across the ruler
  const playheadAt = () =>
    run(
      page,
      axis => {
        const mark = document
            .querySelector('#sampleScheduleViewer .scheduleViewerNowMark')
            .getBoundingClientRect(),
          ruler = document.querySelector(axis).getBoundingClientRect();
        return (mark.left + mark.width / 2 - ruler.left) / ruler.width;
      },
      AXIS
    );
  const at = async (place, what) => {
    const now = await playheadAt();
    assert.ok(Math.abs(now - place) < 0.02, `${what}: ${now}`);
  };
  // a click at 0.9 across (18 s of 20): the playhead goes there, the ruler stays from 0
  await page.mouse.click(axis.left + axis.width * 0.9, axis.top + axis.height - 4);
  await at(0.9, 'clicked');
  await run(page, () => sampleScheduleViewer.movePlayheadBy(1));
  await at(0.95, 'moved 1 s on');
  // the clock running on: the ruler moves on with the playhead where it was put
  await showTime(24);
  await at(0.95, 'running');
  await page.click('#sampleScheduleViewer .scheduleViewerFitTime');
  await at(0.75, 'the button left of the ruler');
});

test('the ruler reads in timecode, as a video editor writes it, each label centered over its tick, the last moved in only to stay in the viewer', async () => {
  const { ruler, places } = await run(
    page,
    axis => {
      const box = document.querySelector(axis).getBoundingClientRect(),
        viewerRight = sampleScheduleViewer.element.getBoundingClientRect().right,
        texts = [...document.querySelectorAll(axis + ' text')],
        // where each label is beside its tick (at its time on the axis)
        places = texts.map(t => {
          const r = t.getBoundingClientRect(),
            [minutes, seconds] = t.textContent.split(':').map(Number),
            tick = box.left + ((minutes * 60 + seconds) / 20) * box.width;
          if (Math.abs((r.left + r.right) / 2 - tick) < 1) return 'centered';
          return r.right <= viewerRight + 0.5 && (r.left + r.right) / 2 < tick
            ? 'moved in'
            : 'wrong';
        });
      return { ruler: texts.map(t => t.textContent), places };
    },
    AXIS
  );
  assert.strictEqual(ruler[0], '0:00');
  assert.strictEqual(ruler.at(-1), '0:20', 'the end of the 20 seconds is labeled');
  assert.deepStrictEqual(
    places.slice(0, -1).filter(place => place !== 'centered'),
    [],
    'every label but the last is centered over its tick, the first too'
  );
  assert.notStrictEqual(places.at(-1), 'wrong', 'the last stays in the viewer');
  assert.ok(
    ruler.every(label => /^\d+:\d\d(\.\d)?$/.test(label)),
    ruler.join(' ')
  );
});
