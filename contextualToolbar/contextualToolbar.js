/* Contextual toolbar: the one thing a host page uses. contextualToolbar.create(options) makes a
   small toolbar that floats above something on the screen (a selected component), like the
   contextual toolbars of CAD programs, holding what the host gives each time: groups of buttons
   where one is pressed, labeled sliders with their values, and single buttons. It goes above its
   target, or below it when there is no room above, kept within an area (the sheet), and hides
   when the target is outside that area. Like every module it is a block: it knows nothing of the
   page and takes everything as inputs, with no defaults. A page can have any number of them.

   options:
     id             the toolbar element's id
     parent         the element it is put in (it is placed with position: fixed)
     colors         surface and line (the toolbar's background and border), text, mutedText
                    (labels), buttonBackground, buttonLine (a button's border), accent (a pressed
                    button in a group, a hovered button's border, the focus ring), textOnAccent,
                    pressedBackground (a pressed single button), slider, shadow (a CSS box-shadow);
                    any CSS colors
     fontFamily     the font family of its text, for example 'system-ui, sans-serif'
     hintAttribute  the attribute that holds a button's hint: 'title', or the page's own
     onPress(action)        a button was pressed, with its action
     onSlide(name, value)   a slider moved (while it is dragged too), with its name and value
     onSlideEnd(name)       a slider was let go
   show(content, place) fills it and places it; returns whether it is shown. content is
   { label, rows }: label names the toolbar for screen readers, rows are top to bottom, each one of
     { kind: 'buttons', label, buttons }  a labeled group of buttons, one usually pressed
     { kind: 'button', action, label, icon, hint, pressed }  a single button
     { kind: 'slider', name, label, min, max, step, value, valueText, reversed }  a labeled slider
                                    with valueText after it; reversed puts its maximum on the left
   and a button in a group is { action, label, icon, iconOnly, hint, pressed }: icon SVG markup,
   iconOnly to show the icon without the label (which still names it), pressed true or false.
   place is { target, area }, two screen rectangles { left, top, right, bottom }: what the toolbar
   belongs to (including its label) and the area it stays in.
   Showing it again with rows of the same buttons and sliders only updates what is pressed, the
   hints and the values, so a button being pressed is not replaced (its click would be lost), and
   a slider being dragged keeps its place.
   returns:
     show(content, place)  fills it with content and places it by place (see above); returns
                    whether it is shown
     hide()         hides it
     isShown()      whether it is shown
     button(action)  one of its buttons' elements, by action (null while it is hidden)
     element        the toolbar element
   Every input is required: a missing one is an error naming it.
   Its stylesheet is contextualToolbar/contextualToolbar.css. */
export const contextualToolbar = (() => {
  // pixels between the toolbar and its target, and kept clear inside the area's edges
  const GAP = 8,
    EDGE = 4;
  const COLOR_KEYS = [
    'surface',
    'line',
    'text',
    'mutedText',
    'buttonBackground',
    'buttonLine',
    'accent',
    'textOnAccent',
    'pressedBackground',
    'slider',
    'shadow'
  ];

  function checkInputs(options) {
    const needs = name => {
      throw new Error('A contextual toolbar needs ' + name);
    };
    for (const key of ['id', 'fontFamily', 'hintAttribute'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of COLOR_KEYS)
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['onPress', 'onSlide', 'onSlideEnd'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  const escapeText = text =>
    String(text).replace(
      /[&<>"]/g,
      ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]
    );
  const attribute = (name, value) => ' ' + name + '="' + escapeText(value) + '"';
  const label = text => '<span class="contextualToolbarLabel">' + escapeText(text) + '</span>';

  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'contextualToolbar';
    element.setAttribute('role', 'toolbar');
    element.hidden = true;
    const colors = options.colors;
    for (const key of COLOR_KEYS)
      element.style.setProperty(
        '--contextualToolbar-' + key.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase()),
        colors[key]
      );
    element.style.fontFamily = options.fontFamily;
    options.parent.append(element);

    // what the rows were built from, without what show() only updates
    let structure = null,
      slidingName = null;

    const buttonMarkup = (b, className) =>
      '<button type="button"' +
      attribute('class', className + (b.iconOnly ? ' iconOnly' : '')) +
      attribute('data-action', b.action) +
      (b.iconOnly ? attribute('aria-label', b.label) : '') +
      '>' +
      (b.icon || '') +
      (b.iconOnly ? '' : '<span>' + escapeText(b.label) + '</span>') +
      '</button>';
    function rowMarkup(row) {
      if (row.kind === 'buttons')
        return (
          '<div class="contextualToolbarGroup">' +
          label(row.label) +
          '<div class="contextualToolbarButtons" role="group"' +
          attribute('aria-label', row.label) +
          '>' +
          row.buttons.map(b => buttonMarkup(b, 'contextualToolbarGroupButton')).join('') +
          '</div></div>'
        );
      if (row.kind === 'button')
        return (
          '<div class="contextualToolbarSingle">' +
          buttonMarkup(row, 'contextualToolbarSingleButton') +
          '</div>'
        );
      if (row.kind === 'slider')
        return (
          label(row.label) +
          '<input type="range"' +
          attribute('data-name', row.name) +
          attribute('min', row.min) +
          attribute('max', row.max) +
          attribute('step', row.step) +
          attribute('aria-label', row.label) +
          (row.reversed ? ' class="reversed"' : '') +
          '>' +
          '<span class="contextualToolbarValue"' +
          attribute('data-value-of', row.name) +
          '></span>'
        );
      throw new Error(
        'A contextual toolbar row has kind buttons, button or slider, not ' + row.kind
      );
    }
    // a row without what changes as the thing it belongs to changes (pressed, hints, values)
    function structureOf(content) {
      const steady = ({ pressed, hint, value, valueText, ...rest }) => rest;
      return JSON.stringify(
        content.rows.map(row =>
          row.kind === 'buttons'
            ? { ...steady(row), buttons: row.buttons.map(steady) }
            : steady(row)
        )
      );
    }
    // what is pressed, the hints and the values, in the rows as they are
    function update(content) {
      const showButton = b => {
        const button = element.querySelector('[data-action="' + CSS.escape(b.action) + '"]');
        button.classList.toggle('pressed', !!b.pressed);
        if (b.pressed !== undefined) button.setAttribute('aria-pressed', !!b.pressed);
        else button.removeAttribute('aria-pressed');
        if (b.hint) button.setAttribute(options.hintAttribute, b.hint);
        else button.removeAttribute(options.hintAttribute);
      };
      for (const row of content.rows) {
        if (row.kind === 'buttons') row.buttons.forEach(showButton);
        if (row.kind === 'button') showButton(row);
        if (row.kind === 'slider') {
          const name = CSS.escape(row.name);
          if (row.name !== slidingName)
            element.querySelector('[data-name="' + name + '"]').value = row.value;
          element.querySelector('[data-value-of="' + name + '"]').textContent = row.valueText;
        }
      }
    }
    function fill(content) {
      const s = structureOf(content);
      if (s !== structure) {
        element.innerHTML = content.rows.map(rowMarkup).join('');
        structure = s;
        slidingName = null;
      }
      element.setAttribute('aria-label', content.label);
      update(content);
    }
    function hide() {
      element.hidden = true;
    }
    function show(content, { target, area }) {
      const onScreen =
        target.right > area.left &&
        target.left < area.right &&
        target.bottom > area.top &&
        target.top < area.bottom;
      if (!onScreen) {
        hide();
        return false;
      }
      element.hidden = false;
      fill(content);
      const w = element.offsetWidth,
        h = element.offsetHeight;
      let y = target.top - h - GAP;
      if (y < area.top + EDGE) y = target.bottom + GAP;
      const x = (target.left + target.right) / 2 - w / 2;
      element.style.left = Math.max(area.left + EDGE, Math.min(area.right - w - EDGE, x)) + 'px';
      element.style.top = y + 'px';
      return true;
    }

    element.addEventListener('click', event => {
      const b = event.target.closest('[data-action]');
      if (b) options.onPress(b.dataset.action);
    });
    element.addEventListener('input', event => {
      const name = event.target.dataset.name;
      if (name === undefined) return;
      slidingName = name;
      options.onSlide(name, +event.target.value);
    });
    element.addEventListener('change', event => {
      const name = event.target.dataset.name;
      if (name === undefined) return;
      slidingName = null;
      options.onSlideEnd(name);
    });

    return {
      show,
      hide,
      isShown: () => !element.hidden,
      button: action =>
        element.hidden ? null : element.querySelector('[data-action="' + CSS.escape(action) + '"]'),
      element
    };
  }
  return { create };
})();
