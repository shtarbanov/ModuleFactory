/* Schedule editor: what follows an edit. The drawing is made again, and the host's onChange gets
   the new schedule when an edit changed it. */
// @ts-check
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorLayout } from './scheduleEditorLayout.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';
/** @import { ScheduleEditorOptions } from './scheduleEditor.js' */
/** @import { ScheduleEditorSchedule } from './scheduleEditorModel.js' */

export const scheduleEditorActions = (() => {
  /** @type {(schedule: ScheduleEditorSchedule) => void} */
  let onChange = () => {};
  /** @param {ScheduleEditorOptions} options */
  function setHost(options) {
    onChange = options.onChange || (() => {});
  }
  function redraw() {
    scheduleEditorDrawing.draw();
  }
  // ends an edit begun with scheduleEditorModel.beginEdit(); the host hears of it if it changed something
  function commit() {
    const changed = scheduleEditorModel.endEdit();
    redraw();
    if (changed) onChange(scheduleEditorModel.copy());
  }
  // an edit done at once
  /** @param {() => void} change */
  function edit(change) {
    scheduleEditorModel.beginEdit();
    change();
    commit();
  }
  // an edit done at once that keeps the axis scale
  /** @param {() => void} change */
  function editKeepingScale(change) {
    scheduleEditorModel.beginEdit();
    scheduleEditorLayout.keepScaleWhile(change);
    commit();
  }
  return { setHost, redraw, commit, edit, editKeepingScale };
})();
