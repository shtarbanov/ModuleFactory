/* A sample undo history (undoHistory/): a text box whose typing is kept in runs, each run one
   step (its label 'typing'), and Upper case, a change of another kind (no label), which ends the
   run; Undo, Redo and Cancel. A slider is a thing with an undo of its own (its label 'size', each
   change noted): its two buttons undo and redo the size alone, whatever was typed since. */
// @ts-check
import { undoHistory } from '../undoHistory/undoHistory.js';
import { $ } from './pageHelpers.js';
const sampleUndoText = /** @type {HTMLTextAreaElement} */ ($('sampleUndoText'));
const sampleUndoSize = /** @type {HTMLInputElement} */ ($('sampleUndoSize'));
// the text and its size as last kept: what the history reads before a change
let sampleUndoKept = { text: sampleUndoText.value, size: sampleUndoSize.value };
/* Keeps and shows `kept`, the text and its size. */
/** @param {{ text: string, size: string }} kept */
function putSampleUndo(kept) {
  sampleUndoKept = kept;
  if (sampleUndoText.value !== kept.text) sampleUndoText.value = kept.text;
  sampleUndoSize.value = kept.size;
  sampleUndoText.style.fontSize = kept.size + 'px';
}
export const sampleUndoHistory = undoHistory.create({
  limit: 50,
  noteLimit: 10,
  read: () => sampleUndoKept,
  write: kept => putSampleUndo(kept)
});
/* How many steps there are to undo and redo, and which buttons can be used. */
function showSampleUndoSteps() {
  $('sampleUndoButton').toggleAttribute('disabled', !sampleUndoHistory.canUndo());
  $('sampleRedoButton').toggleAttribute('disabled', !sampleUndoHistory.canRedo());
  $('sampleUndoSizeButton').toggleAttribute('disabled', !sampleUndoHistory.changeToUndo('size'));
  $('sampleRedoSizeButton').toggleAttribute('disabled', !sampleUndoHistory.changeToRedo('size'));
  $('undoHistoryOutput').textContent =
    (sampleUndoHistory.canUndo() ? 'Steps to undo' : 'Nothing to undo') +
    '; ' +
    (sampleUndoHistory.canRedo() ? 'steps to redo' : 'nothing to redo') +
    '; size ' +
    sampleUndoKept.size;
}
sampleUndoText.addEventListener('input', () => {
  sampleUndoHistory.save('typing');
  putSampleUndo({ ...sampleUndoKept, text: sampleUndoText.value });
  showSampleUndoSteps();
});
// the size, let go of at a new value: noted, so its own buttons can undo and redo it
sampleUndoSize.addEventListener('change', () => {
  const change = { before: sampleUndoKept.size, after: sampleUndoSize.value };
  sampleUndoHistory.save('size');
  sampleUndoHistory.note(change);
  putSampleUndo({ ...sampleUndoKept, size: change.after });
  showSampleUndoSteps();
});
/* Puts back the size before the change undoChange gave, or after the one redoChange gave. */
/** @param {unknown} change @param {'before' | 'after'} which */
function putSampleSize(change, which) {
  if (change)
    putSampleUndo({
      ...sampleUndoKept,
      size: /** @type {{ before: string, after: string }} (as noted) */ (change)[which]
    });
  showSampleUndoSteps();
}
$('sampleUndoSizeButton').addEventListener('click', () =>
  putSampleSize(sampleUndoHistory.undoChange('size'), 'before')
);
$('sampleRedoSizeButton').addEventListener('click', () =>
  putSampleSize(sampleUndoHistory.redoChange('size'), 'after')
);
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
  putSampleUndo({ ...sampleUndoKept, text: sampleUndoText.value.toUpperCase() });
  showSampleUndoSteps();
});
$('sampleUndoCancel').addEventListener('click', () => {
  sampleUndoHistory.cancel();
  showSampleUndoSteps();
});
showSampleUndoSteps();
