/* Icon toolbar: the one thing a host page uses. iconToolbar.create(options) makes a bar of icon
   buttons across the top of a page, from a table: buttons, thin separators between groups, a group
   of buttons of which one is chosen (modes such as Select and Pan), and on/off buttons that change
   their icon, hint and color when on (Start and Stop). On a narrow screen the bar keeps one row:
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
                        { kind: 'choice', id, label, chosen, buttons: [{ value, label, icon, hint }],
                          onChoose(value) }
                        { kind: 'onOff', id, on, looks: { off: { label, icon, hint }, on: … },
                          onPress() }
                      id is the button's (or group's) element id; label its accessible name;
                      icon the inside of a 24 by 24 SVG (paths, shapes); hint its hint. A
                      button's onPress is called when it is pressed; a choice's onChoose with
                      the value of the button pressed, once it is chosen; an on/off button's
                      onPress does not turn it on or off: the page answers with setOn (on is
                      true or false, looks the look for each). Other fields of an item (the
                      page's own, such as its help text) are left alone
     endItems         the items kept at the right end of the first row, as items
     hintAttribute    the attribute that holds hints: 'title', or the page's own ('data-tooltip')
     buttonSize       a button's width and height in pixels when the row has room
                      (setButtonSize changes it)
     minButtonSize    the smallest the buttons shrink to keep one row, in pixels
     colors           text, hover (a hovered button's background), accent (a hovered icon and the
                      chosen button's icon), line (separators, the chosen button's outline),
                      choiceBackground (behind a choice group), chosenBackground, offBackground and
                      onBackground (an on/off button's, off and on), onOffText; any CSS colors
     font             the toolbar's CSS font, for example '500 14px system-ui, sans-serif'
   returns:
     element          the toolbar element
     button(id)       a button's element, by id (to disable it, or set aria-expanded)
     setDisabled(id, disabled)  disables a button, or enables it again
     setChosen(id, value)  chooses a choice group's button, without calling onChoose
     chosen(id)       a choice group's chosen value
     setOn(id, on)    turns an on/off button on or off: its look, hint and aria-pressed
     isOn(id)         whether an on/off button is on
     setButtonSize(pixels)  every button's size when the row has room
     buttonSize()     the buttons' size now, in pixels (smaller when shrunk to keep one row)
   Every input is required: a missing one is an error naming it.
   Its stylesheet is iconToolbar/iconToolbar.css. */
export const iconToolbar = (() => {
  const KINDS = ['button', 'separator', 'choice', 'onOff'];
  // the least space between items, as a part of the full space, before the buttons shrink
  const LEAST_SPACING = 0.25;
  // an icon is this part of the button the host asked for, and at most ICON_MOST of a shrunk one
  const ICON_PART = 0.62,
    ICON_MOST = 0.75;

  function checkItem(item, needs, where) {
    const texts = (object, keys, what) => {
      for (const key of keys)
        if (!(object && typeof object[key] === 'string')) needs(what + '.' + key + ', a text');
    };
    if (!item || !KINDS.includes(item.kind)) needs(where + '.kind, one of ' + KINDS.join(', '));
    if (item.kind === 'separator') return;
    texts(item, ['id'], where);
    const action = item.kind === 'choice' ? 'onChoose' : 'onPress';
    if (typeof item[action] !== 'function') needs(where + '.' + action + ', a function');
    if (item.kind === 'button') texts(item, ['label', 'icon', 'hint'], where);
    if (item.kind === 'choice') {
      texts(item, ['label'], where);
      if (!Array.isArray(item.buttons) || !item.buttons.length) needs(where + '.buttons, a list');
      item.buttons.forEach((b, i) =>
        texts(b, ['value', 'label', 'icon', 'hint'], where + '.buttons[' + i + ']')
      );
      if (!item.buttons.some(b => b.value === item.chosen)) needs(where + '.chosen, a value');
    }
    if (item.kind === 'onOff') {
      if (typeof item.on !== 'boolean') needs(where + '.on, true or false');
      texts(item.looks && item.looks.off, ['label', 'icon', 'hint'], where + '.looks.off');
      texts(item.looks && item.looks.on, ['label', 'icon', 'hint'], where + '.looks.on');
    }
  }

  function checkInputs(options) {
    const needs = name => {
      throw new Error('An icon toolbar needs ' + name);
    };
    for (const key of ['id', 'hintAttribute', 'font'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of ['items', 'endItems']) {
      if (!Array.isArray(options[key])) needs(key + ', a list');
      options[key].forEach((item, i) => checkItem(item, needs, key + '[' + i + ']'));
    }
    if (!(options.buttonSize > 0)) needs('buttonSize, in pixels');
    if (!(options.minButtonSize > 0 && options.minButtonSize <= options.buttonSize))
      needs('minButtonSize, in pixels, at most buttonSize');
    for (const key of [
      'text',
      'hover',
      'accent',
      'line',
      'choiceBackground',
      'chosenBackground',
      'offBackground',
      'onBackground',
      'onOffText'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  const escaped = text =>
    String(text).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const iconMarkup = inside => '<svg viewBox="0 0 24 24" aria-hidden="true">' + inside + '</svg>';

  function create(options) {
    checkInputs(options);
    const hint = text => ' ' + options.hintAttribute + '="' + escaped(text) + '"';
    const buttonMarkup = (attributes, look) =>
      '<button type="button" class="iconToolbarButton"' +
      attributes +
      ' aria-label="' +
      escaped(look.label) +
      '"' +
      hint(look.hint) +
      '>' +
      iconMarkup(look.icon) +
      '</button>';
    const itemMarkup = item => {
      if (item.kind === 'separator') return '<span class="iconToolbarSeparator"></span>';
      if (item.kind === 'button') return buttonMarkup(' id="' + escaped(item.id) + '"', item);
      if (item.kind === 'onOff')
        return buttonMarkup(
          ' id="' + escaped(item.id) + '" data-on-off aria-pressed="' + item.on + '"',
          item.looks[item.on ? 'on' : 'off']
        );
      return (
        '<div class="iconToolbarChoice" role="group" id="' +
        escaped(item.id) +
        '" aria-label="' +
        escaped(item.label) +
        '">' +
        item.buttons
          .map(b =>
            buttonMarkup(
              ' data-value="' +
                escaped(b.value) +
                '" aria-pressed="' +
                (b.value === item.chosen) +
                '"',
              b
            )
          )
          .join('') +
        '</div>'
      );
    };
    const groupMarkup = (items, className) =>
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

    // the items by id, each with its own onPress or onChoose
    const itemsById = Object.fromEntries(
      [...options.items, ...options.endItems]
        .filter(item => item.kind !== 'separator')
        .map(item => [item.id, item])
    );
    const groupOf = id => {
      const group = element.querySelector('#' + CSS.escape(id) + '.iconToolbarChoice');
      if (!group) throw new Error('No choice group ' + id + ' in the icon toolbar');
      return group;
    };

    function button(id) {
      return element.querySelector('#' + CSS.escape(id));
    }
    function setDisabled(id, disabled) {
      button(id).disabled = disabled;
    }
    function setChosen(id, value) {
      for (const b of groupOf(id).querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(b.dataset.value === value));
    }
    function chosen(id) {
      const b = groupOf(id).querySelector('button[aria-pressed="true"]');
      return b ? b.dataset.value : '';
    }
    function setOn(id, on) {
      const look = itemsById[id].looks[on ? 'on' : 'off'],
        b = button(id);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', look.label);
      b.setAttribute(options.hintAttribute, look.hint);
      b.innerHTML = iconMarkup(look.icon);
    }
    function isOn(id) {
      return button(id).getAttribute('aria-pressed') === 'true';
    }
    /* The buttons' size and the space between items: the size asked for and the full space when
       one row has room for every item; else the space narrows, down to LEAST_SPACING of it, then
       the buttons shrink, down to minButtonSize. */
    let roomySize = options.buttonSize,
      size = 0,
      fittedWidth = -1;
    const showLook = (pixels, spacing) => {
      size = pixels;
      element.style.setProperty('--iconToolbar-button-size', pixels + 'px');
      // a shrunk button keeps its icon's size and loses the space around it
      element.style.setProperty(
        '--iconToolbar-icon-size',
        Math.min(roomySize * ICON_PART, pixels * ICON_MOST) + 'px'
      );
      element.style.setProperty('--iconToolbar-spacing', String(spacing));
    };
    const sideMargins = item => {
      const style = getComputedStyle(item);
      return parseFloat(style.marginLeft) + parseFloat(style.marginRight);
    };
    // the width the items take side by side in one row
    const groupWidth = group =>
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
      const b = event.target.closest('.iconToolbarButton');
      if (!b || b.disabled) return;
      const group = b.closest('.iconToolbarChoice');
      if (group) {
        setChosen(group.id, b.dataset.value);
        itemsById[group.id].onChoose(b.dataset.value);
      } else itemsById[b.id].onPress();
    });

    return {
      element,
      button,
      setDisabled,
      setChosen,
      chosen,
      setOn,
      isOn,
      setButtonSize,
      buttonSize: () => size
    };
  }

  return { create };
})();
