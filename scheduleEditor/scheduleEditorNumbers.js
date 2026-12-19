/* Schedule editor: number helpers shared by its files. The editor is reached only
   through `scheduleEditor` (scheduleEditor.js), and its demos through `scheduleEditorDemos`;
   its other files are imported by its own files only. */
// @ts-check
export const scheduleEditorNumbers = {
  // slack when comparing times, for rounding errors
  EPSILON: 1e-9,
  clamp: (/** @type {number} */ x, /** @type {number} */ min, /** @type {number} */ max) =>
    Math.max(min, Math.min(max, x)),
  formatSeconds: (/** @type {number} */ v) => String(Math.round(v * 100) / 100),
  snapToTenth: (/** @type {number} */ v) => Math.round(v * 10) / 10
};
