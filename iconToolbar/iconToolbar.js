/* Icon toolbar: the one thing a host page uses. iconToolbar.create(options) makes a bar of icon
   buttons across the top of a page, from a table: buttons, thin separators between groups, on/off buttons that change
   their icon, hint and color when on (Start and Stop), and toggle buttons, plain buttons shown
   pressed while on (a mode the next click uses). On a narrow screen the bar keeps one row:
   first the space between items narrows (down to a quarter), then the buttons shrink (down to
   minButtonSize), keeping their icons' size while there is room around them; narrower still, the main items wrap onto more rows, while the end items (such as Settings and Help) stay at the
   right end of the first row. Like every module it is a block: it knows nothing of the page and takes everything as
   inputs, with no defaults.

   options:
     id               the toolbar element's id
     parent           the element it is put in
     items            the main items, left to right, each one of:
                        { kind: 'button', id, label, icon, hint, onPress() }
                        { kind: 'separator' }
                        { kind: 'onOff', id, on, looks: { off: { label, icon, hint }, on: … },
                          onPress() }
                        { kind: 'toggle', id, label, icon, hint, on, onPress() }
                      id is the button's element id; label its accessible name; icon the inside
                      of a 24 by 24 SVG (paths, shapes); hint its hint. A button's onPress is
                      called when it is pressed; an on/off or toggle button's
                      onPress does not turn it on or off: the page answers with setOn (on is
                      true or false; looks, an on/off button's look for each). Other fields of an item (the
                      page's own, such as its help text) are left alone
     endItems         the items kept at the right end of the first row, as items
     hintAttribute    the attribute that holds hints: 'title', or the page's own ('data-tooltip')
     buttonSize       a button's width and height in pixels when the row has room
                      (setButtonSize changes it)
     minButtonSize    the smallest the buttons shrink to keep one row, in pixels
     colors           text, hover (a hovered button's background), accent (a hovered icon), line
                      (separators), offBackground and onBackground (an on/off button's, off and
                      on), onOffText; any CSS colors
     font             the toolbar's CSS font, for example '500 14px system-ui, sans-serif'
     buttonsTakeArrowKeys()  whether the toolbar has the keys now (the keyboard brought there):
                      then Left and Right on a button move to the one before or after it
                      (round the end), Home and End to the first and last, and go no further;
                      else they are left to the page
   returns:
     element          the toolbar element
     button(id)       a button's element, by id (to disable it, or set aria-expanded)
     setDisabled(id, disabled)  disables a button, or enables it again
     setOn(id, on)    turns an on/off button on or off (its look, hint and aria-pressed), or a
                      toggle button (shown pressed: aria-pressed)
     isOn(id)         whether an on/off or toggle button is on
     setButtonSize(pixels)  every button's size when the row has room
     buttonSize()     the buttons' size now, in pixels (smaller when shrunk to keep one row)
   Every input is required: a missing one is an error naming it.
   Its stylesheet is iconToolbar/iconToolbar.css. */
// @ts-check
/** The options (above).
 * @typedef {object} IconToolbarOptions
 * @property {string} id
 * @property {Element} parent
 * @property {IconToolbarItem[]} items
 * @property {IconToolbarItem[]} endItems
 * @property {string} hintAttribute
 * @property {number} buttonSize
 * @property {number} minButtonSize
 * @property {{ text: string, hover: string, accent: string, line: string, offBackground: string, onBackground: string, onOffText: string }} colors
 * @property {string} font
 * @property {() => boolean} buttonsTakeArrowKeys */
/** An item (options.items): which fields it has depends on its kind (above).
 * @typedef {object} IconToolbarItem
 * @property {'button' | 'separator' | 'onOff' | 'toggle'} kind
 * @property {string} [id]
 * @property {string} [label]
 * @property {string} [icon]
 * @property {string} [hint]
 * @property {boolean} [on]
 * @property {{ off: IconToolbarLook, on: IconToolbarLook }} [looks]
 * @property {() => void} [onPress] */
/** How a button looks: its accessible name, icon and hint.
 * @typedef {{ label: string, icon: string, hint: string }} IconToolbarLook */
export const iconToolbar = (() => {
  const KINDS = ['button', 'separator', 'onOff', 'toggle'];
  // the least space between items, as a part of the full space, before the buttons shrink
  const LEAST_SPACING = 0.25;
  // an icon is this part of the button the host asked for, and at most ICON_MOST of a shrunk one
  const ICON_PART = 0.62,
    ICON_MOST = 0.75;

  /** @param {any} item what the host gave, checked here @param {(name: string) => never} needs @param {string} where */
  function checkItem(item, needs, where) {
    const texts = (
      /** @type {any} */ object,
      /** @type {string[]} */ keys,
      /** @type {string} */ what
    ) => {
      for (const key of keys)
        if (!(object && typeof object[key] === 'string')) needs(what + '.' + key + ', a text');
    };
    if (!item || !KINDS.includes(item.kind)) needs(where + '.kind, one of ' + KINDS.join(', '));
    if (item.kind === 'separator') return;
    texts(item, ['id'], where);
    if (typeof item.onPress !== 'function') needs(where + '.onPress, a function');
    if (item.kind === 'button' || item.kind === 'toggle')
      texts(item, ['label', 'icon', 'hint'], where);
    if ((item.kind === 'onOff' || item.kind === 'toggle') && typeof item.on !== 'boolean')
      needs(where + '.on, true or false');
    if (item.kind === 'onOff') {
      texts(item.looks && item.looks.off, ['label', 'icon', 'hint'], where + '.looks.off');
      texts(item.looks && item.looks.on, ['label', 'icon', 'hint'], where + '.looks.on');
    }
  }

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('An icon toolbar needs ' + name);
    };
    for (const key of ['id', 'hintAttribute', 'font'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (typeof options.buttonsTakeArrowKeys !== 'function')
      needs('buttonsTakeArrowKeys, a function');
    for (const key of ['items', 'endItems']) {
      if (!Array.isArray(options[key])) needs(key + ', a list');
      options[key].forEach((/** @type {any} */ item, /** @type {number} */ i) =>
        checkItem(item, needs, key + '[' + i + ']')
      );
    }
    if (!(options.buttonSize > 0)) needs('buttonSize, in pixels');
    if (!(options.minButtonSize > 0 && options.minButtonSize <= options.buttonSize))
      needs('minButtonSize, in pixels, at most buttonSize');
    for (const key of [
      'text',
      'hover',
      'accent',
      'line',
      'offBackground',
      'onBackground',
      'onOffText'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escaped = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"']/g, c => ENTITIES[c]);
  const iconMarkup = (/** @type {string} */ inside) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + inside + '</svg>';

  /* A button or on/off button with every field its kind needs (checkInputs made sure of them). */
  const full = (/** @type {IconToolbarItem} */ item) =>
    /** @type {Required<IconToolbarItem>} (checked) */ (item);

  /** @param {IconToolbarOptions} options */
  function create(options) {
    checkInputs(options);
    const hint = (/** @type {string} */ text) =>
      ' ' + options.hintAttribute + '="' + escaped(text) + '"';
    const buttonMarkup = (/** @type {string} */ attributes, /** @type {IconToolbarLook} */ look) =>
      '<button type="button" class="iconToolbarButton"' +
      attributes +
      ' aria-label="' +
      escaped(look.label) +
      '"' +
      hint(look.hint) +
      '>' +
      iconMarkup(look.icon) +
      '</button>';
    const itemMarkup = (/** @type {IconToolbarItem} */ given) => {
      if (given.kind === 'separator') return '<span class="iconToolbarSeparator"></span>';
      const item = full(given);
      if (item.kind === 'button') return buttonMarkup(' id="' + escaped(item.id) + '"', item);
      if (item.kind === 'toggle')
        return buttonMarkup(
          ' id="' + escaped(item.id) + '" data-toggle aria-pressed="' + item.on + '"',
          item
        );
      return buttonMarkup(
        ' id="' + escaped(item.id) + '" data-on-off aria-pressed="' + item.on + '"',
        item.looks[item.on ? 'on' : 'off']
      );
    };
    const groupMarkup = (/** @type {IconToolbarItem[]} */ items, /** @type {string} */ className) =>
      '<div class="' + className + '">' + items.map(itemMarkup).join('') + '</div>';

    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'iconToolbar';
    element.setAttribute('role', 'toolbar');
    element.innerHTML =
      groupMarkup(options.items, 'iconToolbarMain') +
      groupMarkup(options.endItems, 'iconToolbarEnd');
    for (const [name, value] of Object.entries(options.colors))
      element.style.setProperty(
        '--iconToolbar-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    element.style.font = options.font;
    options.parent.append(element);

    // the items by id, each with its own onPress
    const itemsById = Object.fromEntries(
      [...options.items, ...options.endItems]
        .filter(item => item.kind !== 'separator')
        .map(item => [full(item).id, full(item)])
    );

    /** @param {string} id */
    function button(id) {
      return /** @type {HTMLButtonElement | null} */ (element.querySelector('#' + CSS.escape(id)));
    }
    // one of its own buttons, by id (the host names only those)
    const own = (/** @type {string} */ id) =>
      /** @type {HTMLButtonElement} (one of its buttons) */ (button(id));
    /** @param {string} id @param {boolean} disabled */
    function setDisabled(id, disabled) {
      own(id).disabled = disabled;
    }
    /** @param {string} id @param {boolean} on */
    function setOn(id, on) {
      const b = own(id);
      b.setAttribute('aria-pressed', String(on));
      if (itemsById[id].kind === 'toggle') return;
      const look = itemsById[id].looks[on ? 'on' : 'off'];
      b.setAttribute('aria-label', look.label);
      b.setAttribute(options.hintAttribute, look.hint);
      b.innerHTML = iconMarkup(look.icon);
    }
    /** @param {string} id */
    function isOn(id) {
      return own(id).getAttribute('aria-pressed') === 'true';
    }
    /* The buttons' size and the space between items: the size asked for and the full space when
       one row has room for every item; else the space narrows, down to LEAST_SPACING of it, then
       the buttons shrink, down to minButtonSize. */
    let roomySize = options.buttonSize,
      size = 0,
      fittedWidth = -1;
    const showLook = (/** @type {number} */ pixels, /** @type {number} */ spacing) => {
      size = pixels;
      element.style.setProperty('--iconToolbar-button-size', pixels + 'px');
      // a shrunk button keeps its icon's size and loses the space around it
      element.style.setProperty(
        '--iconToolbar-icon-size',
        Math.min(roomySize * ICON_PART, pixels * ICON_MOST) + 'px'
      );
      element.style.setProperty('--iconToolbar-spacing', String(spacing));
    };
    const sideMargins = (/** @type {Element} */ item) => {
      const style = getComputedStyle(item);
      return parseFloat(style.marginLeft) + parseFloat(style.marginRight);
    };
    // the width the items take side by side in one row
    const groupWidth = (/** @type {Element} */ group) =>
      [...group.children].reduce(
        (sum, item) => sum + item.getBoundingClientRect().width + sideMargins(item),
        parseFloat(getComputedStyle(group).columnGap) * Math.max(0, group.children.length - 1)
      );
    const rowWidth = () =>
      [...element.children].reduce(
        (sum, group) => sum + groupWidth(group),
        parseFloat(getComputedStyle(element).columnGap)
      );
    function fit() {
      fittedWidth = element.clientWidth;
      showLook(roomySize, 1);
      const fullSpace = rowWidth();
      if (fullSpace <= fittedWidth) return;
      showLook(roomySize, LEAST_SPACING);
      const leastSpace = rowWidth();
      // the width shrinks in proportion to the space: the space that just fits
      if (leastSpace <= fittedWidth) {
        const part = (fullSpace - fittedWidth) / (fullSpace - leastSpace);
        showLook(roomySize, Math.max(LEAST_SPACING, 1 - (1 - LEAST_SPACING) * part - 0.01));
        return;
      }
      // the width grows with the size, nearly in proportion: a few steps settle it
      for (let step = 0; step < 4 && size > options.minButtonSize; step++) {
        const needed = rowWidth();
        if (needed <= fittedWidth) break;
        showLook(
          Math.max(
            options.minButtonSize,
            Math.min(size - 1, Math.floor((size * fittedWidth) / needed))
          ),
          LEAST_SPACING
        );
      }
    }
    /** @param {number} pixels */
    function setButtonSize(pixels) {
      roomySize = pixels;
      fit();
    }
    fit();
    // only a change of width is fitted again (a new size changes the height)
    new ResizeObserver(() => {
      if (element.clientWidth !== fittedWidth) fit();
    }).observe(element);

    element.addEventListener('click', event => {
      const b = /** @type {HTMLButtonElement | null} */ (
        /** @type {Element} (a click in the toolbar) */ (event.target).closest('.iconToolbarButton')
      );
      if (!b || b.disabled) return;
      itemsById[b.id].onPress();
    });
    // Left, Right, Home and End between the buttons shown, while the toolbar has the keys
    element.addEventListener('keydown', event => {
      const here = /** @type {Element} (a key in the toolbar) */ (event.target).closest(
        '.iconToolbarButton'
      );
      if (
        !(here instanceof HTMLButtonElement) ||
        !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) ||
        !options.buttonsTakeArrowKeys()
      )
        return;
      const all = /** @type {HTMLButtonElement[]} */ ([
        ...element.querySelectorAll('.iconToolbarButton')
      ]).filter(b => (!b.disabled && b.getClientRects().length) || b === here);
      event.preventDefault();
      event.stopPropagation();
      const at = all.indexOf(here),
        step = event.key === 'ArrowRight' ? 1 : -1,
        to =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? all.length - 1
              : (at + step + all.length) % all.length;
      all[to]?.focus();
    });

    return {
      element,
      button,
      setDisabled,
      setOn,
      isOn,
      setButtonSize,
      buttonSize: () => size
    };
  }

  return { create };
})();
