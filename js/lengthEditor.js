/* Typing an exact length in place: a box over a step's or the delay's number, opened by a
   double-click or by Set length… / Set delay… in the right-click menu. */
const lengthEditor = (() => {
  const input = $('lengthInput');
  // which: a step's index, or 'delay'
  function open(which) {
    const { y, base } = timelineView.geometry(),
      steps = schedule.steps(),
      isDelay = which === 'delay',
      seconds = isDelay ? schedule.delay() : steps[which].seconds,
      start = isDelay ? 0 : schedule.stepStartTimes()[which],
      x = timelineView.X(start + seconds / 2),
      ly = isDelay ? base : y(steps[which].state);
    // in place: the box sits exactly on the number, in its color, and the number hides under it
    const layout = timelineDrawing.lengthLayout(
        seconds,
        seconds * timelineView.pixelsPerSecond(),
        isDelay ? 'delay' : '',
      ),
      lift = layout === 'full' ? (isDelay ? 11 : 5) : 0;
    const color =
      isDelay || schedule.stateColor(steps[which].state) === 'none'
        ? 'var(--muted)'
        : schedule.stateColor(steps[which].state);
    Object.assign(input.style, {
      left: clamp(x, 20, timeline.clientWidth - 20) + 'px',
      top: timelineView.lengthLabelY(ly) - lift + 'px',
      color,
    });
    input.dataset.which = which;
    input.min = isDelay ? 0 : MIN_STEP;
    input.value = formatSeconds(seconds);
    fitWidth();
    input.hidden = false;
    input.focus();
    input.select();
  }
  function fitWidth() {
    input.style.width =
      Math.max(22, Math.ceil(textWidth(input.value || '0', '600 12px')) + 10) + 'px';
  }
  // apply: keep what was typed (Enter, a click elsewhere); otherwise drop it (Escape)
  function close(apply) {
    if (input.hidden) return;
    input.hidden = true;
    const which = input.dataset.which,
      v = Math.round(+input.value * 100) / 100;
    if (!apply || input.value === '' || !(v >= 0)) return;
    scheduleWindow.editKeepingScale(() => {
      if (which === 'delay') schedule.setDelay(Math.min(MAX_SECONDS, v));
      else schedule.setStepSeconds(+which, clamp(v, MIN_STEP, MAX_SECONDS));
    });
  }
  input.addEventListener('input', fitWidth);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      close(false);
    }
  });
  input.addEventListener('blur', () => close(true));

  return { open, close };
})();
