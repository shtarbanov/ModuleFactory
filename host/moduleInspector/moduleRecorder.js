/* Module recorder: the part of the Module Inspector (moduleInspector.js) that watches the modules,
   without changing them. It wraps each module's entry function (create, the demo player's loop),
   on the modules' own objects, so the page loads it before the samples, and records each time a module is
   made: what it was given, what it returned, and where the page made it. It tells which modules
   an action on the page engages, and keeps the errors on the page (a sample that stopped).
   returns:
     MODULES                the modules watched, each { name, entry }
     recordsOf(name)        each time module `name` was made: { inputs: [[key, value, fromOptions]],
                            outputs: [[key, value]], calledFrom: { file, line }, error }
     unwatched(name)        module `name`'s own entry function, for the Module Inspector's own use:
                            what it makes is not the page's, so not recorded
     pageErrors()           the errors on the page, as texts ('file:line message')
     ownFunctions(name)     the functions of module `name` itself besides its entry function, called
                            without making one (windowBeside.tab), each [key, function]
     isInput(key)           whether a function a module returns, named key, changes it
     parameterNames(func)   the names of a function's parameters
     isOptions(value)       whether a value is a plain object (an options object)
     whenMade(callback)     callback(name) once module `name` is made, or (null) on an error
     whenEngaged(callback)  callback(names) with the modules an action on the page engages */
// @ts-check
import { scheduleEditor } from '../../scheduleEditor/scheduleEditor.js';
import { windowBeside } from '../../windowBeside/windowBeside.js';
import { windowModal } from '../../windowModal/windowModal.js';
import { rightClickMenu } from '../../rightClickMenu/rightClickMenu.js';
import { colorPicker } from '../../colorPicker/colorPicker.js';
import { contextualToolbar } from '../../contextualToolbar/contextualToolbar.js';
import { tilePanel } from '../../tilePanel/tilePanel.js';
import { tooltips } from '../../tooltips/tooltips.js';
import { toastMessage } from '../../toastMessage/toastMessage.js';
import { idleTimeout } from '../../idleTimeout/idleTimeout.js';
import { cardGallery } from '../../cardGallery/cardGallery.js';
import { savedDataEditor } from '../../savedDataEditor/savedDataEditor.js';
import { browserStorage } from '../../browserStorage/browserStorage.js';
import { fileDrop } from '../../fileDrop/fileDrop.js';
import { iconToolbar } from '../../iconToolbar/iconToolbar.js';
import { panZoomView } from '../../panZoomView/panZoomView.js';
import { gridSurface } from '../../gridSurface/gridSurface.js';
import { lineRouter } from '../../lineRouter/lineRouter.js';
import { diagramEditor } from '../../diagramEditor/diagramEditor.js';
import { undoHistory } from '../../undoHistory/undoHistory.js';
import { sidePanel } from '../../sidePanel/sidePanel.js';
import { boxSelection } from '../../boxSelection/boxSelection.js';
import { touchGestures } from '../../touchGestures/touchGestures.js';
import { textBox } from '../../textBox/textBox.js';
import { keyRouter } from '../../keyRouter/keyRouter.js';
import { keyboardShortcuts } from '../../keyboardShortcuts/keyboardShortcuts.js';
import { keyboardShortcutEditor } from '../../keyboardShortcutEditor/keyboardShortcutEditor.js';
import { fieldForm } from '../../fieldForm/fieldForm.js';
import { flowVisualization } from '../../flowVisualization/flowVisualization.js';
import { symbolPreview } from '../../symbolPreview/symbolPreview.js';
import { scheduleViewer } from '../../scheduleViewer/scheduleViewer.js';
import { newVersionNotice } from '../../newVersionNotice/newVersionNotice.js';
import { demoPlayer } from '../../demoPlayer/demoPlayer.js';
/** Each time a module was made (recordsOf, above).
 * @typedef {object} ModuleRecord
 * @property {[string, any, boolean][]} inputs
 * @property {[string, any][]} outputs
 * @property {{ file: string, line: number } | null} calledFrom
 * @property {any} [error] what making it threw, any value */
// each module watched, by its name (a new module goes here, and in moduleSwitches.js); any module,
// its entry function replaced below, so of any type here
/** @type {Record<string, any>} */
export const MODULE_OBJECTS = {
  scheduleEditor,
  windowBeside,
  windowModal,
  rightClickMenu,
  colorPicker,
  contextualToolbar,
  tilePanel,
  tooltips,
  toastMessage,
  idleTimeout,
  cardGallery,
  savedDataEditor,
  browserStorage,
  fileDrop,
  iconToolbar,
  panZoomView,
  gridSurface,
  lineRouter,
  diagramEditor,
  undoHistory,
  sidePanel,
  boxSelection,
  touchGestures,
  textBox,
  keyRouter,
  keyboardShortcuts,
  keyboardShortcutEditor,
  fieldForm,
  flowVisualization,
  symbolPreview,
  scheduleViewer,
  newVersionNotice,
  demoPlayer
};
export const moduleRecorder = (() => {
  const MODULES = Object.keys(MODULE_OBJECTS).map(name => ({
    name,
    entry: name === 'demoPlayer' ? 'loop' : 'create'
  }));

  /** @type {Record<string, ModuleRecord[]>} */
  const made = Object.fromEntries(MODULES.map(m => [m.name, []]));
  /** @type {(name: string | null) => void} */
  let onMade = () => {};
  /** @type {(names: string[]) => void} */
  let onEngaged = () => {};

  /* The names of a function's parameters, from its source: create(container, options), or the
     one name of an arrow without brackets (view => …) */
  /** @param {Function} func */
  function parameterNames(func) {
    const source = func.toString(),
      single = source.match(/^(?:async\s+)?([\w$]+)\s*=>/);
    if (single) return [single[1]];
    return (source.match(/\(([^)]*)\)/) || ['', ''])[1]
      .split(',')
      .map(part => part.split('=')[0].trim())
      .filter(Boolean);
  }
  const isOptions = (/** @type {any} */ value) =>
    !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

  /* A returned function named by an action (open, setView, showDetails) changes the module: an
     input. So does one the page passes keys and fingers on with (PASSED_ON), and the like, but
     calling it is not engaging with the module: the page passes it every key. Any other (isOpen,
     view, pointerToContent, button) is a question it answers. */
  const ACTION =
    /^(open|close|show|hide|set|fit|start|stop|zoom|load|redraw|draw|place|scroll|move|add|remove|clear|reset|play|pause|toggle|update|run|select|focus|save|forget|write|undo|redo|cancel|note)([A-Z]|$)/;
  const PASSED_ON =
    /^(keydown|keyup|pinch|fingerHeld|fingerDragged|detach|attach|activate|leave|bring|sizeTo|pick|check)([A-Z]|$)/;
  const isInput = (/** @type {string} */ key) => ACTION.test(key) || PASSED_ON.test(key);

  /* The inputs of one call: an options object key by key, any other argument by its name (the
     third item says which). */
  /** @param {string[]} names @param {any[]} args @returns {[string, any, boolean][]} */
  const inputsOf = (names, args) =>
    args.flatMap((arg, i) =>
      isOptions(arg) && i === args.length - 1
        ? Object.entries(arg).map(
            ([key, value]) => /** @type {[string, any, boolean]} */ ([key, value, true])
          )
        : [/** @type {[string, any, boolean]} */ ([names[i] || 'argument ' + (i + 1), arg, false])]
    );
  /* The outputs: what the returned object holds, or the value returned. */
  /** @param {any} result @returns {[string, any][]} */
  const outputsOf = result => (isOptions(result) ? Object.entries(result) : [['returns', result]]);

  /* Where the page made a module: the first script in the call's stack that is not this one,
     as { file, line }, the file relative to the page. */
  const pageFolder = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  /** @param {unknown} stack */
  function callSite(stack) {
    for (const text of String(stack).split('\n').slice(1)) {
      const found = text.match(/((?:https?|file):\/\/[^\s()]+):(\d+):\d+\)?\s*$/);
      if (!found) continue;
      const url = found[1].replace(/\?.*$/, ''); // without the page's version
      if (!url || /moduleRecorder\.js$/.test(url)) continue;
      return {
        file: url.startsWith(pageFolder) ? url.slice(pageFolder.length) : url,
        line: Number(found[2])
      };
    }
    return null;
  }

  /* The modules engaged with: on a press, click, double-click, key, wheel or right-click on the page (not on the
     Module Inspector), every module the action involves: the one with the innermost element
     around the event's target, and those the page made, or changed with one of their inputs,
     while it answered the event (but closing or hiding one, which a press elsewhere does). A
     press on the page's own control (in no module) engages only the modules it makes or shows
     (none of their elements seen before, one after): the Message button the modal window, but a
     component type the schedule editor window loads none, open or not. The window's Undo button engages
     the window and the editor in it. The events of one action that come before it is told (a
     quick click's press and click) are one action, at the first one's target; a press, key or
     wheel starts the next one, telling the one before at once (two quick actions on a busy page
     are two). A module's elements
     are those it was given (but the page's own it is put in or only lays out, which hold others'
     elements: a parent, the side panel's container and area), those it returns, and those added to the page while its own functions ran; an element
     keeps the first module that had it. A key also engages the modules that called one of the
     page's callbacks (on…) while answering it. */
  const ENGAGING_EVENTS = ['pointerdown', 'click', 'dblclick', 'keydown', 'wheel', 'contextmenu'];
  // the events that start an action (the others follow a press: its click, double-click, menu)
  const STARTING_EVENTS = ['pointerdown', 'keydown', 'wheel'];
  // the options naming elements of the page's that a module is put in or lays out, not its own
  const PAGE_ELEMENTS = ['parent', 'container', 'area'];
  const NOT_ENGAGING = /^(close|hide)([A-Z]|$)/;
  const elementOwners = /** @type {Map<Element, string>} */ (new Map()); // element → module name
  /** @type {{ name: string, shows: boolean }[] | null} */
  let changed = null; // the modules changed while the page answers an event: { name, shows }
  // a module changed while an event is answered (when changed is a list)
  const noteChange = (/** @type {string} */ name, /** @type {boolean} */ shows) =>
    /** @type {{ name: string, shows: boolean }[]} */ (changed).push({ name, shows });
  // true only while the event is being answered (not while a timer, an animation, runs meanwhile)
  let answering = false;
  // whether the event answered is a key (a key engages the modules that answered it, below)
  let keyAction = false;
  /* The page's callbacks a module was given (options named on…): when the module calls one while
     a key is answered, the key engaged it (keyboard shortcuts have no element to press). */
  const CALLBACK = /^on[A-Z]/;
  const withCallbacksWatched = (
    /** @type {string} */ name,
    /** @type {Record<string, any>} */ options
  ) =>
    Object.fromEntries(
      Object.entries(options).map(([key, value]) => [
        key,
        CALLBACK.test(key) && typeof value === 'function'
          ? /** @this {any} @param {any[]} args */ function (...args) {
              if (answering && keyAction) noteChange(name, true);
              return value.apply(this, args);
            }
          : value
      ])
    );
  const addedNodes = new MutationObserver(() => {});
  addedNodes.observe(document.documentElement, { childList: true, subtree: true });
  const own = (/** @type {string} */ name, /** @type {unknown} */ element) => {
    if (
      element instanceof Element &&
      element !== document.body &&
      element !== document.documentElement &&
      !elementOwners.has(element)
    )
      elementOwners.set(element, name);
  };
  const seen = (/** @type {Element} */ element) => element.isConnected && element.checkVisibility();
  const isSeen = (/** @type {string} */ name) =>
    [...elementOwners].some(([element, owner]) => owner === name && seen(element));
  /* A module's function, wrapped: what it adds to the page is the module's, and when it changes
     the module (`changes`), the module is noted as changed, and whether that showed it: making
     it (`makes`), or none of its elements seen before and one after. */
  /** @param {string} name @param {Function} func @param {boolean} changes */
  function watched(name, func, changes, makes = false) {
    return /** @this {any} @param {any[]} args */ function (...args) {
      const noted = changes && answering,
        seenBefore = noted && !makes && isSeen(name);
      addedNodes.takeRecords();
      try {
        return func.apply(this, args);
      } finally {
        for (const record of addedNodes.takeRecords())
          for (const node of record.addedNodes) own(name, node);
        if (noted) noteChange(name, makes || (!seenBefore && isSeen(name)));
      }
    };
  }
  /** @type {Element | null} */
  let actionTarget = null; // the target of the action not yet told
  let actionTimer = 0;
  /* Tells the action being answered: the modules it engaged. */
  function tellAction() {
    clearTimeout(actionTimer);
    answering = false;
    const owner = ownerAround(/** @type {Element} (set with changed) */ (actionTarget)),
      // on the page's own control, only the modules it made or showed
      counted = /** @type {{ name: string, shows: boolean }[]} (an action is being answered) */ (
        changed
      )
        .filter(change => owner || change.shows)
        .map(change => change.name),
      engaged = /** @type {string[]} (the names, without a missing owner) */ ([
        ...new Set([owner, ...counted].filter(Boolean))
      ]);
    changed = null;
    actionTarget = null;
    if (engaged.length) onEngaged(engaged);
  }
  const ownerAround = (/** @type {Element} */ target) => {
    for (
      let element = /** @type {Element | null} */ (target);
      element;
      element = element.parentElement
    )
      if (elementOwners.has(element)) return elementOwners.get(element);
    return null;
  };
  for (const type of ENGAGING_EVENTS) {
    window.addEventListener(
      type,
      event => {
        const target = event.target instanceof Element ? event.target : null;
        if (
          !target ||
          // (a tile's title and help button pick its module themselves: moduleSwitches.js)
          target.closest(
            '#moduleInspector, #showModuleInspector, .moduleBlocksDetails, .floatingWindow, .sampleTitle, .sampleHelp'
          )
        )
          return;
        // the events of one action (a press, then its click) arriving before it is told, one
        // action; a new press, key or wheel tells the one before first
        if (changed && STARTING_EVENTS.includes(type)) tellAction();
        answering = true;
        keyAction = type === 'keydown';
        if (changed) return;
        changed = [];
        actionTarget = target;
        actionTimer = setTimeout(tellAction);
      },
      true
    );
    // the event has reached the window again: answered (the timeout above ends it otherwise)
    window.addEventListener(type, () => (answering = false));
  }

  /** @type {string[]} */
  const errors = [];
  window.addEventListener('error', event => {
    const where = callSite('\n(' + event.filename + ':' + event.lineno + ':' + event.colno + ')');
    errors.push((where ? where.file + ':' + where.line + ' ' : '') + event.message);
    onMade(null);
  });

  /** @type {Record<string, Function>} each module's entry function, before it is replaced */
  const originals = {};
  for (const { name, entry } of MODULES) {
    // its entry function is replaced on the module's own object, which every importer shares
    const module = MODULE_OBJECTS[name];
    if (typeof module[entry] !== 'function') continue;
    const original = module[entry],
      names = parameterNames(original);
    originals[name] = original;
    module[entry] = watched(
      name,
      (/** @type {any[]} */ ...args) => {
        const calledFrom = callSite(new Error().stack);
        for (const arg of args)
          for (const [key, value] of isOptions(arg) ? Object.entries(arg) : [['', arg]])
            if (!PAGE_ELEMENTS.includes(key)) own(name, value);
        /** @type {any} what the module returned */
        let result;
        try {
          result = original(
            ...args.map(arg => (isOptions(arg) ? withCallbacksWatched(name, arg) : arg))
          );
        } catch (error) {
          // made with an error: what it was given, and the error, still recorded
          made[name].push({ inputs: inputsOf(names, args), outputs: [], calledFrom, error });
          onMade(name);
          throw error;
        }
        made[name].push({ inputs: inputsOf(names, args), outputs: outputsOf(result), calledFrom });
        if (isOptions(result))
          for (const [key, value] of Object.entries(result)) {
            own(name, value);
            if (typeof value === 'function')
              result[key] = watched(name, value, ACTION.test(key) && !NOT_ENGAGING.test(key));
          }
        else own(name, result);
        onMade(name);
        return result;
      },
      true,
      true
    );
  }

  return {
    MODULES,
    recordsOf: (/** @type {string} */ name) => made[name],
    unwatched: (/** @type {string} */ name) => originals[name],
    ownFunctions: (/** @type {string} */ name) =>
      /** @type {[string, Function][]} */ (
        Object.entries(MODULE_OBJECTS[name]).filter(
          ([key, value]) => typeof value === 'function' && key !== 'create' && key !== 'loop'
        )
      ),
    pageErrors: () => errors,
    isInput,
    parameterNames,
    isOptions,
    whenMade: (/** @type {(name: string | null) => void} */ callback) => (onMade = callback),
    whenEngaged: (/** @type {(names: string[]) => void} */ callback) => (onEngaged = callback)
  };
})();
