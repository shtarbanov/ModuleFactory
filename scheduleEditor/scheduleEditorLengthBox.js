/* Typing an exact length in place: a box over a step's or the delay's number, opened by a
   double-click or by Set length… / Set delay… in the right-click menu. */
const scheduleEditorLengthBox = (() => {
  const { clamp, formatSeconds } = scheduleEditorHelpers;
  let input = null;
  // which: a step's index, or 'delay'
  function open(which) {
    const { y, base } = scheduleEditorView.geometry(),
      steps = scheduleEditorModel.steps(),
      isDelay = which === 'delay',
      seconds = isDelay ? scheduleEditorModel.delay() : steps[which].seconds,
      start = isDelay ? 0 : scheduleEditorModel.stepStartTimes()[which],
      x = scheduleEditorView.X(start + seconds / 2),
      ly = isDelay ? base : y(steps[which].state);
    // in place: the box sits exactly on the number, in its color, and the number hides under it
    const layout = scheduleEditorDrawing.lengthLayout(
        seconds,
        seconds * scheduleEditorView.pixelsPerSecond(),
        isDelay ? 'delay' : ''
      ),
      lift = layout === 'full' ? (isDelay ? 11 : 5) : 0;
    const color =
      isDelay || scheduleEditorModel.stateColor(steps[which].state) === 'none'
        ? 'var(--scheduleEditorMutedText)'
        : scheduleEditorModel.stateColor(steps[which].state);
    Object.assign(input.style, {
      left: clamp(x, 20, scheduleEditorView.timeline().clientWidth - 20) + 'px',
      top: scheduleEditorView.lengthLabelY(ly) - lift + 'px',
      color
    });
    input.dataset.which = which;
    const { stepMin, secondsMax } = scheduleEditorModel.limits();
    input.min = isDelay ? 0 : stepMin;
    input.max = secondsMax;
    input.value = formatSeconds(seconds);
    fitWidth();
    input.hidden = false;
    input.focus();
    input.select();
  }
  function fitWidth() {
    input.style.width =
      Math.max(22, Math.ceil(scheduleEditorView.textWidth(input.value || '0', '600 12px')) + 10) +
      'px';
  }
  // apply: keep what was typed (Enter, a click elsewhere); otherwise drop it (Escape)
  function close(apply) {
    if (input.hidden) return;
    input.hidden = true;
    const which = input.dataset.which,
      v = Math.round(+input.value * 100) / 100;
    if (!apply || input.value === '' || !(v >= 0)) return;
    scheduleEditorActions.editKeepingScale(() => {
      const { stepMin, secondsMax } = scheduleEditorModel.limits();
      if (which === 'delay') scheduleEditorModel.setDelay(Math.min(secondsMax, v));
      else scheduleEditorModel.setStepSeconds(+which, clamp(v, stepMin, secondsMax));
    });
  }
  // listens to the box that scheduleEditorView.build() made
  function attach() {
    input = scheduleEditorView.elements().lengthInput;
    input.addEventListener('input', fitWidth);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        close(true);
      } else if (event.key === 'Escape') {
        // used here: the host's own Escape (closing its window) is left alone
        event.preventDefault();
        event.stopPropagation();
        close(false);
      }
    });
    input.addEventListener('blur', () => close(true));
  }

  return { attach, open, close };
})();
