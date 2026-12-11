/* Schedule editor: what follows an edit. The drawing is made again, and the host's onChange gets
   the new schedule when an edit changed it. */
import { scheduleEditorModel } from './scheduleEditorModel.js';
import { scheduleEditorView } from './scheduleEditorView.js';
import { scheduleEditorDrawing } from './scheduleEditorDrawing.js';

export const scheduleEditorActions = (() => {
  let onChange = () => {};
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
  function edit(change) {
    scheduleEditorModel.beginEdit();
    change();
    commit();
  }
  // an edit done at once that keeps the axis scale
  function editKeepingScale(change) {
    scheduleEditorModel.beginEdit();
    scheduleEditorView.keepScaleWhile(change);
    commit();
  }
  return { setHost, redraw, commit, edit, editKeepingScale };
})();
