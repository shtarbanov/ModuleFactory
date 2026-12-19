/* Undo history: the one thing a host page uses. undoHistory.create(options) keeps the steps a
   person can undo and redo: before each change the host calls save(), which keeps the state as it
   is (read()), and undo() and redo() put a kept state back (write()). It knows nothing of what the
   state is (a document as JSON, an object, anything) and never copies it: read() gives what is
   kept. It needs no page (no element, no listener).

   Runs: a save with a label (a short text naming what the change is to: 'schedule of pump1')
   right after another save with the same label joins that step instead of making a new one, so
   a run of changes to one thing is one step; anything else between them (a save with another
   label or none, undo, redo, cancel, clear) ends the run.

   Notes: the host may note what each change was on the step it went into (note(value)), and
   read the notes of the steps that can be undone, by label (notes(label)): so a part of the page
   can undo its own changes one at a time, as new changes, while the history keeps one step for
   the run. A step keeps its notes through undo and redo, and loses them when it is dropped.

   Like every module it is a block: it knows nothing of the page and takes everything as inputs,
   with no defaults.

   options:
     limit       how many steps it keeps to undo; the oldest is dropped past it
     noteLimit   how many notes a step keeps; the oldest is dropped past it
     read()      the state as it is now, to keep
     write(state)  puts a kept state back
   returns:
     save(label)   keeps the state before a change: a new step, or with a label the same as the
                   last save's (and nothing else since) the same step; forgets what could be
                   redone. Returns whether it made a new step. label: a text, or null for none
     note(value)   adds a note to the step the last save made or joined
     notes(label)  the notes of the steps with this label that can be undone, oldest first
     undo(), redo()  put the state back a step, or forward again; each returns whether it moved
     canUndo(), canRedo()  whether there is a step to undo, or to redo
     cancel()      undoes the step the last save made and forgets it, as if the change had never
                   begun (a drag cut short); returns false, doing nothing, unless the last thing
                   done was a save that made a step
     clear()       forgets every step
   Every option is required: a missing one is an error naming it. It has no stylesheet. */
// @ts-check
/** The options (above), for states of type State.
 * @template State
 * @typedef {object} UndoHistoryOptions
 * @property {number} limit
 * @property {number} noteLimit
 * @property {() => State} read
 * @property {(state: State) => void} write */
/** A step: the state to put back, what the change was to, and what the host noted on it.
 * @template State
 * @typedef {{ state: State, label: string | null, notes: unknown[] }} UndoHistoryStep */
export const undoHistory = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('An undo history needs ' + name);
    };
    if (!options) needs('options');
    if (!(Number.isInteger(options.limit) && options.limit > 0))
      needs('limit, a whole number over 0');
    if (!(Number.isInteger(options.noteLimit) && options.noteLimit >= 0))
      needs('noteLimit, a whole number of 0 or more');
    if (typeof options.read !== 'function') needs('read, a function');
    if (typeof options.write !== 'function') needs('write, a function');
  }

  /**
   * @template State
   * @param {UndoHistoryOptions<State>} options */
  function create(options) {
    checkInputs(options);
    const { limit, noteLimit, read, write } = options;
    /** @type {UndoHistoryStep<State>[]} the steps to undo, the last the newest */
    const past = [];
    /** @type {UndoHistoryStep<State>[]} the steps to redo, the last the next */
    let future = [];
    // what the last thing done was: a save that made a step, one that joined the last step
    // (a run still going on), or anything else
    /** @type {'made' | 'joined' | null} */
    let lastSave = null;

    return {
      /** @param {string | null} label */
      save(label) {
        if (label !== null && typeof label !== 'string')
          throw new Error('An undo history saves with a label (a text) or null');
        future = [];
        const last = past.at(-1);
        if (label !== null && lastSave && last && last.label === label) {
          lastSave = 'joined';
          return false;
        }
        past.push({ state: read(), label, notes: [] });
        if (past.length > limit) past.shift();
        lastSave = 'made';
        return true;
      },
      /** @param {unknown} value */
      note(value) {
        const last = past.at(-1);
        if (!last || !lastSave) return;
        last.notes.push(value);
        if (last.notes.length > noteLimit) last.notes.shift();
      },
      /** @param {string} label */
      notes: label => past.filter(step => step.label === label).flatMap(step => step.notes),
      undo() {
        const step = past.pop();
        lastSave = null;
        if (!step) return false;
        future.push({ ...step, state: read() });
        write(step.state);
        return true;
      },
      redo() {
        const step = future.pop();
        lastSave = null;
        if (!step) return false;
        past.push({ ...step, state: read() });
        write(step.state);
        return true;
      },
      canUndo: () => past.length > 0,
      canRedo: () => future.length > 0,
      cancel() {
        const step = past.at(-1);
        if (lastSave !== 'made' || !step) return false;
        past.pop();
        lastSave = null;
        write(step.state);
        return true;
      },
      clear() {
        past.length = 0;
        future = [];
        lastSave = null;
      }
    };
  }

  return { create };
})();
