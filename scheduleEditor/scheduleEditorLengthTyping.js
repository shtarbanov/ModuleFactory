/* Typing an exact length in place: the host's box for typing in place (options.textBox) over a
   step's or the delay's number, opened by a double-click or by Set length… / Set delay… in the
   right-click menu. */
import { scheduleEditorHelpers } from './scheduleEditorHelpers.js';
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorView } from './scheduleEditorView.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
import { scheduleEditorActions } from './scheduleEditorActions.js';

export const scheduleEditorLengthTyping = (() => {
  const { clamp, formatSeconds } = scheduleEditorHelpers;
  let textBox = null;
  // which: a step's index, or 'delay'
  function open(which) {
    const { y, base } = scheduleEditorView.geometry(),
      steps = scheduleEditorModel.steps(),
      isDelay = which === 'delay',
      seconds = isDelay ? scheduleEditorModel.delay() : steps[which].seconds,
      start = isDelay ? 0 : scheduleEditorModel.stepStartTimes()[which],
      x = scheduleEditorView.X(start + seconds / 2),
      ly = isDelay ? base : y(steps[which].state);
    // in place: the box sits exactly on the number, in its color, covering it
    const layout = scheduleEditorDrawing.lengthLayout(
        seconds,
        seconds * scheduleEditorView.pixelsPerSecond(),
        isDelay ? 'delay' : ''
      ),
      lift = layout === 'full' ? (isDelay ? 11 : 5) : 0;
    const timeline = scheduleEditorView.timeline(),
      // the box is the host's, outside the editor, so the editor's own color is read here
      color =
        isDelay || scheduleEditorModel.stateColor(steps[which].state) === 'none'
          ? getComputedStyle(timeline).getPropertyValue('--scheduleEditorMutedText')
          : scheduleEditorModel.stateColor(steps[which].state),
      box = timeline.getBoundingClientRect();
    textBox.open({
      x: box.left + clamp(x, 20, timeline.clientWidth - 20),
      y: box.top + scheduleEditorView.lengthLabelY(ly) - lift,
      anchor: 'middle',
      text: formatSeconds(seconds),
      fontSize: 12,
      color,
      minWidth: 22,
      hide: [],
      onDone(text) {
        const v = Math.round(+text * 100) / 100;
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
  const close = apply => textBox.close(apply);
  // the host's box for typing in place (options.textBox)
  function attach(options) {
    textBox = options.textBox;
  }

  return { attach, open, close };
})();
