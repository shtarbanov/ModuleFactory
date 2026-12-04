/* Schedule editor: number helpers shared by its files. The editor is reached only
   through `scheduleEditor` (scheduleEditor.js); every other global it has starts with
   scheduleEditor, so it can share a page with other code. */
const scheduleEditorHelpers = {
  // slack when comparing times, for rounding errors
  EPSILON: 1e-9,
  clamp: (x, min, max) => Math.max(min, Math.min(max, x)),
  formatSeconds: (v) => String(Math.round(v * 100) / 100),
  snapToTenth: (v) => Math.round(v * 10) / 10,
};
