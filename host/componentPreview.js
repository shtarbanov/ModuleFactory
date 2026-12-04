/* The selected component beside the window: its symbol, colored by its state during a run (the
   syringe's plunger moves with its fill), and the status line under it. */
const componentPreview = (() => {
  function drawSymbol(state) {
    const typeKey = sampleSchedule.typeKey(),
      c = state ? sampleSchedule.stateColor(state) : 'none',
      on = c !== 'none',
      stroke = 'var(--text)',
      fill = `fill="${on ? c : 'var(--bg)'}" fill-opacity="${on ? 0.3 : 1}"`;
    let s = '';
    if (typeKey === 'pump' || typeKey === 'pumpReversible') {
      s += `<circle cx="75" cy="75" r="40" ${fill} stroke="${stroke}" stroke-width="2.5"/>`;
      s += `<path d="M75 37 L58 63 H92Z" fill="${stroke}"/>`;
      if (typeKey === 'pumpReversible') s += `<path d="M75 113 L58 87 H92Z" fill="${stroke}"/>`;
      s += `<path d="M75 10v25M75 115v16" stroke="${stroke}" stroke-width="2.5"/>`;
    } else if (typeKey === 'valve') {
      s += `<rect x="40" y="50" width="70" height="50" ${fill} stroke="${stroke}" stroke-width="2.5"/>`;
      s +=
        state === 'closed'
          ? `<path d="M55 75h40M75 62v26" stroke="${stroke}" stroke-width="2.5"/>`
          : `<path d="M48 75h48m-8-6 8 6-8 6" stroke="${stroke}" stroke-width="2.5" fill="none"/>`;
      s += `<path d="M10 75h30M110 75h30" stroke="${stroke}" stroke-width="2.5"/>`;
    } else {
      // the plunger sits left when the syringe is full and moves right as it pushes
      const p = scheduleRun.isRunning()
        ? 40 + 50 * (1 - sampleSchedule.syringeFill(sampleSchedule.runPosition(scheduleRun.time())))
        : 55;
      s += `<rect x="30" y="55" width="80" height="40" rx="3" ${fill} stroke="${stroke}" stroke-width="2.5"/>`;
      s += `<path d="M110 75h30" stroke="${stroke}" stroke-width="2.5"/>`;
      s += `<path d="M${p} 58v34M${p} 75H8" stroke="${stroke}" stroke-width="3"/>`;
    }
    s += `<text x="75" y="146" text-anchor="middle" style="font:600 13px Inter,sans-serif;fill:var(--text)">${sampleSchedule.componentType().label}</text>`;
    $('componentSymbol').innerHTML = s;
  }

  // the status and the symbol for now: off, waiting out the delay, or the step under way
  function show() {
    const status = $('status'),
      label = sampleSchedule.componentType().label;
    if (!scheduleRun.isRunning()) {
      status.innerHTML =
        `${label} is selected.<br>Its schedule is off.` +
        (scheduleWindow.isOpen() ? '' : '<br>Click Schedule to open its window.');
      drawSymbol(null);
      return;
    }
    const time = scheduleRun.time(),
      schedule = sampleSchedule.schedule(),
      { cycle, waiting, cycleTime, timelineTime } = sampleSchedule.runPosition(time);
    if (waiting) {
      status.innerHTML = `<b style="color:var(--text)">Waiting</b><br>steps start in ${(schedule.delay - timelineTime).toFixed(1)} s`;
      drawSymbol(null);
      return;
    }
    const steps = schedule.steps,
      i = sampleSchedule.stepInCycle(cycleTime);
    status.innerHTML = `<b style="color:var(--text)">${sampleSchedule.stateTitle(steps[i].state)}</b> · step ${i + 1} of ${steps.length}<br>cycle ${cycle + 1}${schedule.repeatForever ? '' : ' of ' + schedule.cycles} · ${time.toFixed(1)} s`;
    drawSymbol(steps[i].state);
  }

  return { show };
})();
