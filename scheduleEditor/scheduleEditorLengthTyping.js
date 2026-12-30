/* Typing an exact length in place: the host's box for typing in place (options.textBox) over a
   step's or the delay's number, opened by a double-click or by Set length… / Set delay… in the
   right-click menu. */
// @ts-check
import { scheduleEditorNumbers } from './scheduleEditorNumbers.js';
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorLayout } from './scheduleEditorLayout.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';
/** @import { ScheduleEditorOptions } from './scheduleEditor.js' */

export const scheduleEditorLengthTyping = (() => {
  const { clamp, formatSeconds } = scheduleEditorNumbers;
  /** @type {ScheduleEditorOptions['textBox'] | null} */
  let textBox = null;
  // the host's box (attach, first)
  const box = () => /** @type {ScheduleEditorOptions['textBox']} */ (textBox);
  // which: a step's index, or 'delay'
  /** @param {number | 'delay'} which */
  function open(which) {
    const { y, base } = scheduleEditorLayout.geometry(),
      steps = scheduleEditorModel.steps(),
      isDelay = which === 'delay',
      seconds = isDelay ? scheduleEditorModel.delay() : steps[which].seconds,
      start = isDelay ? 0 : scheduleEditorModel.stepStartTimes()[which],
      x = scheduleEditorLayout.X(start + seconds / 2),
      ly = isDelay ? base : y(steps[which].state);
    // in place: the box sits exactly on the number, in its color, covering it
    const layout = scheduleEditorDrawing.lengthLayout(
        seconds,
        seconds * scheduleEditorLayout.pixelsPerSecond(),
        isDelay ? 'delay' : ''
      ),
      lift = layout === 'full' ? (isDelay ? 11 : 5) : 0;
    const timeline = scheduleEditorLayout.timeline(),
      // the box is the host's, outside the editor, so the editor's own color is read here
      color =
        isDelay || scheduleEditorModel.stateColor(steps[which].state) === 'none'
          ? getComputedStyle(timeline).getPropertyValue('--scheduleEditorMutedText')
          : scheduleEditorModel.stateColor(steps[which].state),
      timelineBox = timeline.getBoundingClientRect();
    box().open({
      x: timelineBox.left + clamp(x, 20, timeline.clientWidth - 20),
      y: timelineBox.top + scheduleEditorLayout.lengthLabelY(ly) - lift,
      anchor: 'middle',
      text: formatSeconds(seconds),
      fontSize: 12,
      // the number's own font: the host's family, semibold
      fontFamily: scheduleEditorLayout.fontFamily(),
      fontWeight: 600,
      fontStyle: 'normal',
      color,
      minWidth: 22,
      wrapWidth: null,
      hide: [],
      onDone(text) {
        const v = Math.round(Number(text) * 100) / 100;
        if (text === null || text === '' || !(v >= 0)) return;
        scheduleEditorActions.editKeepingScale(() => {
          const { stepMin, secondsMax } = scheduleEditorModel.limits();
          if (isDelay) scheduleEditorModel.setDelay(Math.min(secondsMax, v));
          else scheduleEditorModel.setStepSeconds(which, clamp(v, stepMin, secondsMax));
        });
      }
    });
  }
  // apply: keep what was typed (Enter, a click elsewhere); otherwise drop it (Escape)
  const close = (/** @type {boolean} */ apply) => box().close(apply);
  // the host's box for typing in place (options.textBox)
  /** @param {ScheduleEditorOptions} options */
  function attach(options) {
    textBox = options.textBox;
  }

  return { attach, open, close };
})();
