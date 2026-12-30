/* Text editing in place: the one thing a host page uses. textBox.create(options) makes a
   box for typing a new value over text on the screen, a label or a number, in that text's place
   and size: the box grows with what is typed, from where the text is anchored (its start, middle
   or end). Enter or a press elsewhere keeps what was typed, Escape drops it (in a box of several
   lines Shift+Enter starts a new line, the box growing down); the Enter
   and Escape it uses go no further, and every other key goes on to the page as from any field, so
   a host's shortcuts should leave alone the keys typed in fields but for those meant to work there
   too (Ctrl+S, say). The page opens it with open(place), saying where, what text and what to do
   with the result; the text's own elements can be hidden while the box is over them. Like every
   module it is a block: it knows nothing of the page and takes everything as inputs, with no
   defaults.

   options:
     parent          the element the box is put in; it is placed on the screen (position fixed),
                     so put it where a press on it counts as inside the page's window
     id              the box's id
     type            'text', 'number' (no spin buttons), or 'lines' (text of several lines, left
                     as typed: a <textarea>)
     ariaLabel       what the box is for, read by screen readers ('Label', 'Length in seconds')
     lineHeight      the height of a line of the box as a multiple of the font size
     padding         pixels between the text and the box's border, on its left and right
     borderWidth     the border's width in pixels
     colors          background, border; any CSS colors
     zIndex          the box's z-index, above what it covers
   returns:
     element         the box, an <input>, or a <textarea> for 'lines' (hidden while closed)
     open(place)     opens the box (closing one already open, keeping what was typed): place is
                     { x, y, anchor, text, fontSize, fontFamily, fontWeight, fontStyle, color,
                     minWidth, wrapWidth, hide, onDone(text) }: x and
                     y are where the text is on the screen (client pixels), x at its anchor
                     ('start', 'middle' or 'end') and y at its middle (its first line's, for
                     'lines', each line lined up at the anchor); text is the text to change;
                     fontSize in pixels; fontFamily, fontWeight and fontStyle ('normal' or
                     'italic') the text's font, so the box matches it ('system-ui, sans-serif',
                     500, 'normal'); color the text's color; minWidth the narrowest the box
                     gets, in pixels; wrapWidth the width in pixels that the text wraps in, for
                     'lines': the box is that wide, growing down (null: as wide as its lines);
                     hide the elements to hide while it is open (the text, its
                     outline; [] for none); onDone(text) is called once when it closes, with what
                     was typed, or null when it was dropped (Escape)
     close(keep)     closes it, keeping what was typed when keep is true
     isOpen()        whether it is open
   Every input is required: a missing one is an error naming it.
   Its stylesheet is textBox/textBox.css. */
// @ts-check
/** The options (above).
 * @typedef {object} TextBoxOptions
 * @property {Element} parent
 * @property {string} id
 * @property {'text' | 'number' | 'lines'} type
 * @property {string} ariaLabel
 * @property {number} lineHeight
 * @property {number} padding
 * @property {number} borderWidth
 * @property {{ background: string, border: string }} colors
 * @property {number} zIndex */
/** Where open() puts the box, and what it does with the result (above).
 * @typedef {object} TextBoxPlace
 * @property {number} x
 * @property {number} y
 * @property {'start' | 'middle' | 'end'} anchor
 * @property {string} text
 * @property {number} fontSize
 * @property {string} fontFamily
 * @property {number} fontWeight
 * @property {'normal' | 'italic'} fontStyle
 * @property {string} color
 * @property {number} minWidth
 * @property {number | null} wrapWidth
 * @property {(HTMLElement | SVGElement)[]} hide
 * @property {(text: string | null) => void} onDone */
export const textBox = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A text box needs ' + name);
    };
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of ['id', 'ariaLabel'])
      if (typeof options[key] !== 'string' || !options[key]) needs(key + ', a string');
    if (!['text', 'number', 'lines'].includes(options.type))
      needs("type, 'text', 'number' or 'lines'");
    for (const key of ['lineHeight', 'padding', 'borderWidth', 'zIndex'])
      if (!(typeof options[key] === 'number' && options[key] >= 0)) needs(key + ', a number');
    for (const key of ['background', 'border'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }
  /** @param {any} place what the host gave, checked here */
  function checkPlace(place) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('textBox.open() needs ' + name);
    };
    for (const key of ['x', 'y', 'fontSize', 'fontWeight', 'minWidth'])
      if (!(typeof place[key] === 'number' && isFinite(place[key]))) needs(key + ', a number');
    if (place.wrapWidth !== null && !(typeof place.wrapWidth === 'number' && place.wrapWidth > 0))
      needs('wrapWidth, a number or null');
    if (!['start', 'middle', 'end'].includes(place.anchor))
      needs("anchor, 'start', 'middle' or 'end'");
    if (typeof place.text !== 'string') needs('text, a string');
    if (!(typeof place.fontFamily === 'string' && place.fontFamily)) needs('fontFamily, a text');
    if (!['normal', 'italic'].includes(place.fontStyle)) needs("fontStyle, 'normal' or 'italic'");
    if (typeof place.color !== 'string') needs('color, a CSS color');
    if (!Array.isArray(place.hide)) needs('hide, a list of elements');
    if (typeof place.onDone !== 'function') needs('onDone, a function');
  }

  /** @param {TextBoxOptions} options */
  function create(options) {
    checkInputs(options);
    const { padding, borderWidth } = options;
    const lines = options.type === 'lines',
      element = lines ? document.createElement('textarea') : document.createElement('input');
    element.className = 'textBox';
    element.id = options.id;
    if (element instanceof HTMLInputElement) {
      element.type = options.type;
      if (options.type === 'number') element.step = 'any';
    } else element.rows = 1;
    element.setAttribute('aria-label', options.ariaLabel);
    element.setAttribute('autocomplete', 'off');
    element.spellcheck = false;
    element.hidden = true;
    Object.assign(element.style, {
      padding: '0 ' + padding + 'px',
      borderWidth: borderWidth + 'px',
      background: options.colors.background,
      borderColor: options.colors.border,
      zIndex: String(options.zIndex)
    });
    options.parent.append(element);
    // a 2D context is always given for a new canvas
    const measure = /** @type {CanvasRenderingContext2D} */ (
      document.createElement('canvas').getContext('2d')
    );

    // the box open: where it is anchored, its place, and what was hidden under it
    /** @type {TextBoxPlace | null} */
    let open = null;

    // a line's height in pixels, inside the border
    let linePixels = 0;
    /* Makes the box as wide as its widest line (and, for 'lines', as tall as its lines), from
       where it is anchored. */
    function fitSize() {
      if (!open) return;
      const typed = element.value.split('\n'),
        textWidth =
          Math.ceil(Math.max(...typed.map(line => measure.measureText(line || '0').width))) + 2,
        { x, anchor, wrapWidth } = open,
        edges = 2 * (padding + borderWidth),
        // (a pixel more, or a line that just fits would wrap)
        width = wrapWidth ? wrapWidth + edges + 1 : Math.max(textWidth + edges, open.minWidth);
      element.style.width = width + 'px';
      if (lines) {
        // (as tall as its text wrapped, told once it is no taller than a line)
        if (wrapWidth) element.style.height = linePixels + 2 * borderWidth + 'px';
        const height = wrapWidth ? element.scrollHeight : typed.length * linePixels;
        element.style.height = height + 2 * borderWidth + 'px';
      }
      element.style.left =
        (anchor === 'start'
          ? x - padding - borderWidth
          : anchor === 'end'
            ? x - width + padding + borderWidth
            : x - width / 2) + 'px';
    }
    /** @param {boolean} keep */
    function close(keep) {
      if (!open) return;
      const closing = open;
      open = null;
      const text = element.value;
      element.hidden = true;
      for (const hidden of closing.hide) hidden.style.visibility = '';
      closing.onDone(keep ? text : null);
    }

    element.addEventListener('input', () => open && fitSize());
    element.addEventListener('keydown', (/** @type {KeyboardEvent} */ event) => {
      const keeps = event.key === 'Enter' && !(lines && event.shiftKey);
      if (!keeps && event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close(keeps);
    });
    element.addEventListener('blur', () => close(true));

    return {
      element,
      open(/** @type {TextBoxPlace} */ place) {
        checkPlace(place);
        close(true);
        open = { ...place };
        linePixels = Math.round(place.fontSize * options.lineHeight);
        const height = linePixels + 2 * borderWidth;
        measure.font = `${place.fontStyle} ${place.fontWeight} ${place.fontSize}px ${place.fontFamily}`;
        Object.assign(element.style, {
          fontFamily: place.fontFamily,
          fontWeight: String(place.fontWeight),
          fontStyle: place.fontStyle,
          fontSize: place.fontSize + 'px',
          height: height + 'px',
          lineHeight: linePixels + 'px',
          top: place.y - height / 2 + 'px',
          color: place.color,
          textAlign: { start: 'left', middle: 'center', end: 'right' }[place.anchor]
        });
        element.classList.toggle('textBoxWraps', lines && place.wrapWidth !== null);
        element.value = place.text;
        element.hidden = false;
        fitSize();
        for (const hidden of place.hide) hidden.style.visibility = 'hidden';
        element.focus();
        element.select();
      },
      close,
      isOpen: () => !!open
    };
  }

  return { create };
})();
