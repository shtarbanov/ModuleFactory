/* Color picker: the one thing a host page uses. colorPicker.create(options) makes a grid of color
   swatches, under it, on one line, a title and other colors the host has in use, and a + at its end that opens the
   browser's own color picker for any color; and, when the host asks, a button for the color things
   usually have. The host puts its element where it likes (on the page,
   in a menu, in a toolbar's list) and calls show(use) each time it is seen, saying which color is
   the one in use and what to do with a color chosen. Like every module it is a block: it knows
   nothing of the page and takes everything as inputs, with no defaults.

   options:
     id              the element's id; the browser's picker belongs to an input, never seen, with
                     the id id + 'Input'
     inputParent     the element that input is put in: one that stays on the page while the
                     swatches are put away (document.body)
     colors          text (the + and the swatches' edges, faintly), mutedText (the title), accent
                     (the ring round the color in use); any CSS colors
     fontFamily      the title's font family, for example 'system-ui, sans-serif'
     hintAttribute   the attribute that holds a swatch's hint: 'title', or the page's own
     label           what the swatches are for screen readers ('Colors')
     columns         how many swatches a line of the grid has
     swatches        the grid's colors, line by line: { color, name }, the color '#rrggbb'
     otherTitle      the title over the other colors ('Custom')
     otherLabel      the name of the + ('Custom…')
     usualLabel      the name of the button for the usual color ('Default')
   returns:
     element         the swatches
     show(use)       shows them as use says, { inUse, usualColor, others, startColor, onChoose,
                     onOther, onTry, onTried }: inUse the color ringed, '#rrggbb', 'usual' for
                     the usual one (or anything else for none); usualColor what the usual color
                     looks like, a CSS color, on a button before the title of the other colors
                     (null: no such button); others more colors, '#rrggbb' (those in the grid are not repeated);
                     startColor the CSS color the browser's picker opens on;
                     onChoose(color) a swatch was chosen, ringed at once ('usual' for the
                     usual color);
                     onOther() the + was pressed, just before the browser's picker opens (to put
                     away a menu the swatches are in); then, as colors are tried in it,
                     onTry(color), the latest one at most once a frame (the picker reports every
                     small move of the mouse in it, more than a page can show), or onTry(null) back on the color it opened on (Escape there goes
                     back to it), and onTried() when it closes, or another use of it begins (some
                     browsers don't say when it closes on the color it opened on).
                     Shown again as they are, no swatch is replaced (one being pressed keeps its
                     click, one with the focus keeps it)
   The arrow keys move between the swatches: left and right one by one, round the ends, up and down
   to the nearest on the next line; Enter or Space chooses. These arrow keys go no further, every
   other key goes on to the page.
   Every input is required: a missing one is an error naming it.
   Its stylesheet is colorPicker/colorPicker.css. */
// @ts-check
/** The options (above).
 * @typedef {object} ColorPickerOptions
 * @property {string} id
 * @property {Element} inputParent
 * @property {{ text: string, mutedText: string, accent: string }} colors
 * @property {string} fontFamily
 * @property {string} hintAttribute
 * @property {string} label
 * @property {number} columns
 * @property {ColorPickerSwatch[]} swatches
 * @property {string} otherTitle
 * @property {string} otherLabel
 * @property {string} usualLabel */
/** A color of the grid (above).
 * @typedef {{ color: string, name: string }} ColorPickerSwatch */
/** What the swatches are shown for (above).
 * @typedef {object} ColorPickerUse
 * @property {string | null} inUse
 * @property {string | null} usualColor
 * @property {string[]} others
 * @property {string} startColor
 * @property {(color: string) => void} onChoose
 * @property {() => void} onOther
 * @property {(color: string | null) => void} onTry
 * @property {() => void} onTried */
export const colorPicker = (() => {
  // what the usual color is called, in place of a '#rrggbb'
  const USUAL = 'usual';
  const COLOR_KEYS = /** @type {const} */ (['text', 'mutedText', 'accent']);
  const PLUS = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 5v8M5 9h8"/></svg>';

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A color picker needs ' + name);
    };
    for (const key of [
      'id',
      'fontFamily',
      'hintAttribute',
      'label',
      'otherTitle',
      'otherLabel',
      'usualLabel'
    ])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.inputParent instanceof Element)) needs('inputParent, an element');
    for (const key of COLOR_KEYS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (!(options.columns >= 1)) needs('columns, a number');
    if (!Array.isArray(options.swatches)) needs('swatches, a list of { color, name }');
  }
  /** @param {any} use what the host gave, checked here */
  function checkUse(use) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('colorPicker.show() needs ' + name);
    };
    if (use.inUse !== null && typeof use.inUse !== 'string') needs('inUse, a color or null');
    if (use.usualColor !== null && typeof use.usualColor !== 'string')
      needs('usualColor, a CSS color or null');
    if (!Array.isArray(use.others)) needs('others, a list of colors');
    if (typeof use.startColor !== 'string') needs('startColor, a CSS color');
    for (const key of ['onChoose', 'onOther', 'onTry', 'onTried'])
      if (typeof use[key] !== 'function') needs(key + ', a function');
  }

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const escapeText = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"]/g, ch => ENTITIES[ch]);
  const attribute = (/** @type {string} */ name, /** @type {unknown} */ value) =>
    ' ' + name + '="' + escapeText(value) + '"';
  const isSameColor = (/** @type {string} */ a, /** @type {string | null} */ b) =>
    a.toLowerCase() === b?.toLowerCase();

  /** @param {ColorPickerOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'colorPicker';
    element.setAttribute('role', 'radiogroup');
    element.setAttribute('aria-label', options.label);
    element.style.setProperty('--colorPicker-text', options.colors.text);
    element.style.setProperty('--colorPicker-muted-text', options.colors.mutedText);
    element.style.setProperty('--colorPicker-accent', options.colors.accent);
    element.style.setProperty('--colorPicker-columns', String(options.columns));
    element.style.fontFamily = options.fontFamily;

    // the input the browser's picker belongs to, kept where the page was last pressed: the picker
    // opens there
    const input = document.createElement('input');
    input.type = 'color';
    input.id = options.id + 'Input';
    input.className = 'colorPickerInput';
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    options.inputParent.append(input);
    addEventListener(
      'pointerdown',
      event => {
        input.style.left = event.clientX + 'px';
        input.style.top = event.clientY + 'px';
      },
      true
    );

    let use = /** @type {ColorPickerUse | null} */ (null),
      // what the element was last filled with
      markup = '',
      // the use the browser's picker is open for, and the color it opened on
      trying = /** @type {{ use: ColorPickerUse, startColor: string } | null} */ (null),
      // the frame that tells the color tried last, asked for and not come yet (0: none)
      tellingFrame = 0;

    const swatchMarkup = (/** @type {ColorPickerSwatch} */ { color, name }) =>
      '<button type="button" role="radio"' +
      attribute('data-color', color) +
      attribute('aria-label', name) +
      attribute(options.hintAttribute, name) +
      attribute('style', '--colorPicker-swatch:' + color) +
      '></button>';
    const usualMarkup = (/** @type {string} */ color) =>
      '<button type="button" role="radio" class="colorPickerUsual"' +
      attribute('data-color', USUAL) +
      attribute('style', '--colorPicker-swatch:' + color) +
      '>' +
      escapeText(options.usualLabel) +
      '</button>';
    /* Rings the color in use. */
    function ringInUse() {
      for (const b of swatchButtons())
        if (b.dataset.color)
          b.setAttribute('aria-checked', String(isSameColor(b.dataset.color, use?.inUse ?? null)));
    }
    /** @param {ColorPickerUse} newUse */
    function show(newUse) {
      checkUse(newUse);
      use = { ...newUse };
      const others = newUse.others.filter(
        (color, i, all) =>
          !options.swatches.some(swatch => isSameColor(swatch.color, color)) &&
          all.findIndex(other => isSameColor(other, color)) === i
      );
      const now =
        options.swatches.map(swatchMarkup).join('') +
        '<div class="colorPickerOthers">' +
        (newUse.usualColor === null ? '' : usualMarkup(newUse.usualColor)) +
        '<span>' +
        escapeText(options.otherTitle) +
        '</span>' +
        others.map(color => swatchMarkup({ color, name: color })).join('') +
        '<button type="button" class="colorPickerOther"' +
        attribute('aria-label', options.otherLabel) +
        attribute(options.hintAttribute, options.otherLabel) +
        '>' +
        PLUS +
        '</button></div>';
      if (now !== markup) element.innerHTML = markup = now;
      ringInUse();
    }
    const swatchButtons = () =>
      /** @type {HTMLButtonElement[]} */ ([...element.querySelectorAll('button')]);

    /* `color`, any CSS color the page knows, as '#rrggbb' (what the input takes): as painted. */
    /** @param {string} color */
    function asHex(color) {
      input.style.color = color;
      const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      if (!paint) return '#000000';
      paint.fillStyle = getComputedStyle(input).color;
      paint.fillRect(0, 0, 1, 1);
      const [red, green, blue] = paint.getImageData(0, 0, 1, 1).data;
      return '#' + [red, green, blue].map(part => part.toString(16).padStart(2, '0')).join('');
    }
    /* Tells the host the color tried last. */
    function tellTried() {
      cancelAnimationFrame(tellingFrame);
      tellingFrame = 0;
      trying?.use.onTry(input.value === trying.startColor ? null : input.value);
    }
    function endTrying() {
      if (tellingFrame) tellTried();
      const ended = trying;
      trying = null;
      ended?.use.onTried();
    }
    function openBrowserPicker() {
      endTrying();
      const asked = /** @type {ColorPickerUse} (shown) */ (use);
      input.value = asHex(asked.startColor);
      trying = { use: asked, startColor: input.value };
      asked.onOther();
      input.click();
    }
    input.addEventListener('input', () => {
      if (trying) tellingFrame ||= requestAnimationFrame(tellTried);
    });
    input.addEventListener('change', endTrying);

    element.addEventListener('click', event => {
      const b = /** @type {Element} (a click in it) */ (event.target).closest('button');
      if (!b || !use) return;
      if (!b.dataset.color) return openBrowserPicker();
      endTrying();
      use.inUse = b.dataset.color;
      ringInUse();
      use.onChoose(b.dataset.color);
    });
    /* The swatch an arrow key goes to from `b`: null for any other key. */
    /** @param {HTMLButtonElement} b @param {string} key */
    function swatchBeside(b, key) {
      const all = swatchButtons(),
        i = all.indexOf(b);
      if (key === 'ArrowRight') return all[(i + 1) % all.length];
      if (key === 'ArrowLeft') return all[(i - 1 + all.length) % all.length];
      if (key !== 'ArrowDown' && key !== 'ArrowUp') return null;
      const way = key === 'ArrowDown' ? 1 : -1,
        beyond = all.filter(other => (other.offsetTop - b.offsetTop) * way > 0),
        line = Math.min(...beyond.map(other => other.offsetTop * way)) * way,
        away = (/** @type {HTMLElement} */ other) => Math.abs(other.offsetLeft - b.offsetLeft);
      return (
        beyond.filter(other => other.offsetTop === line).sort((a, c) => away(a) - away(c))[0] ?? b
      );
    }
    element.addEventListener('keydown', event => {
      const b = event.target,
        beside = b instanceof HTMLButtonElement ? swatchBeside(b, event.key) : null;
      if (!beside) return;
      event.preventDefault();
      event.stopPropagation();
      beside.focus();
    });

    return { element, show };
  }
  return { create };
})();
