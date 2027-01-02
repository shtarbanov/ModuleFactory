/* The schedule viewer module, on its sample: the playhead moved by a click on the ruler or dragged,
   and rows pressed. */
import assert from 'node:assert';
import test from 'node:test';
import { drag, middleOf, onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForScheduleViewer.js'], async opened => {
  page = opened;
});
test.beforeEach(() =>
  run(page, () => {
    sampleScheduleViewer.element.scrollIntoView({ block: 'center' });
    document.getElementById('resetSampleClock').click();
    sampleScheduleViewer.showSeconds(20);
    document.getElementById('scheduleViewerOutput').textContent = '';
  })
);

const PLOT = '#sampleScheduleViewer .scheduleViewerRow .scheduleViewerPlot';
const said = () => page.textContent('#scheduleViewerOutput');
/* The time the playhead was said to be moved to. */
const movedTo = async () => parseFloat((await said()).replace('Playhead moved to ', ''));

test('a click on the ruler moves the playhead there; dragged, by its handle or its line over a track, it moves on, without stretching', async () => {
  const axis = await middleOf(page, '#sampleScheduleViewer .scheduleViewerAxis'),
    y = axis.top + axis.height - 4,
    // 20 seconds shown from 0
    xOf = seconds => axis.left + (axis.width * seconds) / 20;
  const isAt = async seconds => {
    const time = await movedTo();
    assert.ok(Math.abs(time - seconds) < 0.15, `at ${time}, not ${seconds}`);
  };
  await page.mouse.click(xOf(5.5), y);
  await isAt(5.5);
  await drag(page, { x: xOf(5.5), y }, { x: xOf(7.5), y });
  await isAt(7.5);
  const track = await middleOf(page, PLOT);
  await drag(page, { x: xOf(7.5), y: track.y }, { x: xOf(3), y: track.y });
  await isAt(3);
  assert.strictEqual(await run(page, () => sampleScheduleViewer.secondsShown()), 20);
});

test("a press on a row's track, or Enter on its label, presses the row; dragging the playhead's line there does not", async () => {
  // the third row, whose schedule is stopped
  const track = await middleOf(page, PLOT, 2);
  await page.mouse.click(track.x, track.y);
  assert.match(await said(), /: started at 0.0 s$/);
  await page.focus('#sampleScheduleViewer .scheduleViewerRow:nth-child(3) .scheduleViewerLabel');
  await page.keyboard.press('Enter');
  assert.match(await said(), /: stopped$/);
  await drag(
    page,
    { x: track.left + 1, y: track.y },
    { x: track.left + track.width / 4, y: track.y }
  );
  assert.match(await said(), /^Playhead moved to/);
});

test('a press on what a track draws presses the row though the track is drawn again before it is let go', async () => {
  const { x, y } = await middleOf(page, PLOT);
  const onDrawing = await run(
    page,
    ([x, y]) => !document.elementFromPoint(x, y).matches('.scheduleViewerPlot'),
    [x, y]
  );
  assert.ok(onDrawing, 'nothing drawn under the pointer');
  await page.mouse.move(x, y);
  await page.mouse.down();
  // as the clock running does
  await run(page, () => {
    sampleScheduleViewer.showSeconds(19);
    sampleScheduleViewer.showSeconds(20);
  });
  await page.mouse.up();
  assert.match(await said(), /: stopped$/);
});
