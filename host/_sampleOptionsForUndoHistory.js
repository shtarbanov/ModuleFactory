/* A sample undo history (undoHistory/): a text box whose typing is kept in runs, each run one
   step (its label 'typing'), and Upper case, a change of another kind (no label), which ends the
   run; Undo, Redo and Cancel, and how many steps there are each way. */
// @ts-check
import { undoHistory } from '../undoHistory/undoHistory.js';
import { $ } from './pageHelpers.js';
const sampleUndoText = /** @type {HTMLTextAreaElement} */ ($('sampleUndoText'));
// the text as last kept: what the history reads before a change
let sampleUndoKept = sampleUndoText.value;
export const sampleUndoHistory = undoHistory.create({
  limit: 50,
  noteLimit: 10,
  read: () => sampleUndoKept,
  write: text => {
    sampleUndoKept = text;
    sampleUndoText.value = text;
  }
});
/* How many steps there are to undo and redo, and which buttons can be used. */
function showSampleUndoSteps() {
  $('sampleUndoButton').toggleAttribute('disabled', !sampleUndoHistory.canUndo());
  $('sampleRedoButton').toggleAttribute('disabled', !sampleUndoHistory.canRedo());
  $('undoHistoryOutput').textContent =
    (sampleUndoHistory.canUndo() ? 'Steps to undo' : 'Nothing to undo') +
    '; ' +
    (sampleUndoHistory.canRedo() ? 'steps to redo' : 'nothing to redo') +
    '; typing edits noted on the steps to undo: ' +
    sampleUndoHistory.notes('typing').length;
}
sampleUndoText.addEventListener('input', () => {
  sampleUndoHistory.save('typing');
  sampleUndoHistory.note(sampleUndoText.value);
  sampleUndoKept = sampleUndoText.value;
  showSampleUndoSteps();
});
$('sampleUndoButton').addEventListener('click', () => {
  sampleUndoHistory.undo();
  showSampleUndoSteps();
});
$('sampleRedoButton').addEventListener('click', () => {
  sampleUndoHistory.redo();
  showSampleUndoSteps();
});
// another kind of change, a step of its own: the next typing starts a new run
$('sampleUndoUpperCase').addEventListener('click', () => {
  sampleUndoHistory.save(null);
  sampleUndoKept = sampleUndoText.value = sampleUndoText.value.toUpperCase();
  showSampleUndoSteps();
});
$('sampleUndoCancel').addEventListener('click', () => {
  sampleUndoHistory.cancel();
  showSampleUndoSteps();
});
showSampleUndoSteps();
