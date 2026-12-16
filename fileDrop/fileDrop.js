/* File drop: the one thing a host page uses. fileDrop.create(options) lets a person bring a file
   from their computer into the page two ways: the browser's file picker, opened with open() (from
   the page's own button or key), and dropping a file on an area of the page. While a file is held over the area, the area is outlined
   with a short label. Either way the page is given the file (the first one, when several come).
   Like every module it is a block: it knows nothing of the page and takes everything as inputs,
   with no defaults.

   options:
     area          the element a file can be dropped on
     accept        the file types the picker offers, as for an input's accept: '.json,text/plain'
     label         the text shown on the area while a file is held over it
     colors        line (the outline), background (over the area), text (the label),
                   labelBackground (behind the label, so it reads over what the area shows),
                   shadow (under the label); any CSS colors
     font          the label's CSS font, for example '600 15px system-ui, sans-serif'
     onFile(file)  a file picked or dropped: a File, to read with file.text()
   returns:
     open()        opens the file picker (from the page's button, or a keyboard shortcut)
     isHeldOver()  whether a file is held over the area now
   Every input is required: a missing one is an error naming it.
   Its stylesheet is fileDrop/fileDrop.css. */
// @ts-check
/** The options (above).
 * @typedef {object} FileDropOptions
 * @property {HTMLElement} area
 * @property {string} accept
 * @property {string} label
 * @property {{ line: string, background: string, text: string, labelBackground: string, shadow: string }} colors
 * @property {string} font
 * @property {(file: File) => void} onFile */
export const fileDrop = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A file drop needs ' + name);
    };
    if (!(options.area instanceof Element)) needs('area, an element');
    for (const key of ['accept', 'label', 'font'])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    for (const key of ['line', 'background', 'text', 'labelBackground', 'shadow'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (typeof options.onFile !== 'function') needs('onFile, a function');
  }

  const holdsFiles = (/** @type {DragEvent} */ event) =>
    !!event.dataTransfer && [...event.dataTransfer.types].includes('Files');

  /** @param {FileDropOptions} options */
  function create(options) {
    checkInputs(options);
    const { area } = options;

    // the file picker: a hidden input, emptied before each opening so the same file counts again
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = options.accept;
    input.hidden = true;
    area.append(input);
    function open() {
      input.value = '';
      input.click();
    }
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (file) options.onFile(file);
    });

    // the outline over the area while a file is held over it, placed over the area's box
    const outline = document.createElement('div');
    outline.className = 'fileDropOutline';
    const label = document.createElement('span');
    label.className = 'fileDropLabel';
    label.textContent = options.label;
    outline.append(label);
    outline.hidden = true;
    for (const [name, value] of Object.entries(options.colors))
      outline.style.setProperty(
        '--fileDrop-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    outline.style.font = options.font;
    document.body.append(outline);
    /** @param {boolean} shown */
    function showOutline(shown) {
      if (shown) {
        const box = area.getBoundingClientRect();
        Object.assign(outline.style, {
          left: box.left + 'px',
          top: box.top + 'px',
          width: box.width + 'px',
          height: box.height + 'px'
        });
      }
      outline.hidden = !shown;
    }
    function isHeldOver() {
      return !outline.hidden;
    }

    // entering and leaving the area's children come in pairs: held over while more came in
    let entered = 0;
    area.addEventListener('dragenter', event => {
      if (!holdsFiles(event)) return;
      entered++;
      showOutline(true);
    });
    area.addEventListener('dragleave', event => {
      if (!holdsFiles(event)) return;
      entered = Math.max(0, entered - 1);
      if (!entered) showOutline(false);
    });
    area.addEventListener('dragover', event => {
      if (!holdsFiles(event)) return;
      event.preventDefault();
      // holdsFiles: it has a dataTransfer
      /** @type {DataTransfer} */ (event.dataTransfer).dropEffect = 'copy';
      if (!isHeldOver()) showOutline(true);
    });
    area.addEventListener('drop', event => {
      entered = 0;
      showOutline(false);
      const file = event.dataTransfer && event.dataTransfer.files[0];
      if (!file) return;
      event.preventDefault();
      options.onFile(file);
    });
    // a drag ended elsewhere (Escape, or dropped outside the page)
    window.addEventListener('dragend', () => {
      entered = 0;
      showOutline(false);
    });

    return { open, isHeldOver };
  }

  return { create };
})();
