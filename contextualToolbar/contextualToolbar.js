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
                    (labels), buttonBackground, buttonLine (a button's border), hover (a hovered
                    or focused button's background, as a right-click menu's entry), accent (a
                    pressed button in a group, a slider's focus ring), textOnAccent,
                    pressedBackground (a pressed single button), slider, shadow (a CSS box-shadow);
                    any CSS colors
     fontFamily     the font family of its text, for example 'system-ui, sans-serif'
     hintAttribute  the attribute that holds a button's hint: 'title', or the page's own
     onPress(action)        a button was pressed, with its action
     onSlide(name, value)   a slider moved (while it is dragged too), with its name and value
     onSlideEnd(name)       a slider was let go
   show(content, place) fills it and places it; returns whether it is shown. content is
   { label, rows }: label names the toolbar for screen readers, rows are top to bottom, each one of
     { kind: 'buttons', label, buttons, labelHidden }  a labeled group of buttons, one usually
                                    pressed; labelHidden true shows no label (screen readers
                                    still say it), for a toolbar that is that one group
     { kind: 'button', action, label, icon, hint, pressed }  a single button
     { kind: 'slider', name, label, min, max, step, value, valueText, reversed }  a labeled slider
                                    with valueText after it; reversed puts its maximum on the left
   and a button in a group is { action, label, icon, iconOnly, hint, pressed, choices, choiceColumns }: icon SVG
   markup, iconOnly to show the icon without the label (which still names it), pressed true or
   false. A button with choices (a list of { action, label, icon, iconOnly, pressed, labelFont, heading }, iconOnly to show
   the icon alone, its label its hint, labelFont
   a CSS font family its label is shown in) opens them in a list
   under it on a click, Enter or Space, the pressed one ticked and taking the focus, rather than sending its own action;
   (above it when there is no room below, in the area), a choice sends its action and closes
   the list, as do Escape and a press outside it. The arrow
   keys move through the list, and Tab closes it; the keys a list uses (the arrow keys, Escape) go no
   further, so the page behind takes none of them. A button that had the focus keeps it when the
   rows are made again (a choice that changes its icon).
   With choiceColumns, a number, the list is a grid of that many columns (swatches of colors, say):
   each choice its icon alone, its label its hint, the pressed one ringed; a choice with heading, a
   text, starts a new line under it ('' for only a gap), and all four arrow keys move.
   place is { target, area, keepOff, stay }: target and area two screen rectangles { left, top,
   right, bottom }, what the toolbar belongs to (including its label) and the area it stays in;
   keepOff a list of rectangles it does not cover where it can help it (a reading beside the
   target; [] for none): it moves sideways as little as it needs, still over the target's middle,
   else goes below the target, and only with no such place covers them; stay true
   keeps the toolbar where it is (when shown) for a target that changed size (a text restyled), so
   it doesn't slide about, unless it would then cover the target or leave the area.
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
     keydown(event)  a key the host hands it while the toolbar has the keys (from a
                    keyRouter's onKey, say): on a button, Left and Right move to
                    the one before or after it (round the end), Home and End to the first and
                    last, Down on a list's button opens its list, and Shift+Tab on the first
                    button takes the focus out of the toolbar (the way back from focusFirst());
                    returns whether it used the key
                    (the host then does nothing more with it). An open list takes its own keys.
     focusFirst()   puts the focus on its first button (for a Tab from what it belongs to, say);
                    returns whether there was one to focus: false while it is hidden
   Every input is required: a missing one is an error naming it.
   Its stylesheet is contextualToolbar/contextualToolbar.css. */
// @ts-check
/** The options (above).
 * @typedef {object} ContextualToolbarOptions
 * @property {string} id
 * @property {Element} parent
 * @property {{ surface: string, line: string, text: string, mutedText: string, buttonBackground: string, buttonLine: string, hover: string, accent: string, textOnAccent: string, pressedBackground: string, slider: string, shadow: string }} colors
 * @property {string} fontFamily
 * @property {string} hintAttribute
 * @property {(action: string) => void} onPress
 * @property {(name: string, value: number) => void} onSlide
 * @property {(name: string) => void} onSlideEnd
 */
/** What show() fills it with (above).
 * @typedef {{ label: string, rows: ContextualToolbarRow[] }} ContextualToolbarContent */
/** A row (above): a group of buttons, a single button or a slider.
 * @typedef {{ kind: 'buttons', label: string, buttons: ContextualToolbarButton[], labelHidden?: boolean } | ({ kind: 'button' } & ContextualToolbarButton) | ContextualToolbarSlider} ContextualToolbarRow */
/** A button, in a group or alone (above).
 * @typedef {object} ContextualToolbarButton
 * @property {string} action
 * @property {string} label
 * @property {string} [icon]
 * @property {boolean} [iconOnly]
 * @property {string} [hint]
 * @property {boolean} [pressed]
 * @property {ContextualToolbarChoice[]} [choices]
 * @property {number} [choiceColumns] */
/** One of a button's choices (above).
 * @typedef {{ action: string, label: string, icon?: string, iconOnly?: boolean, pressed?: boolean, labelFont?: string, heading?: string }} ContextualToolbarChoice */
/** A labeled slider (above).
 * @typedef {{ kind: 'slider', name: string, label: string, min: number, max: number, step: number, value: number, valueText: string, reversed?: boolean }} ContextualToolbarSlider */
/** A rectangle on the screen, in pixels (show's place).
 * @typedef {{ left: number, top: number, right: number, bottom: number }} ContextualToolbarRect */
export const contextualToolbar = (() => {
  // pixels between the toolbar and its target, and kept clear inside the area's edges
  const GAP = 8,
    EDGE = 4;
  const COLOR_KEYS = /** @type {const} */ ([
    'surface',
    'line',
    'text',
    'mutedText',
    'buttonBackground',
    'buttonLine',
    'hover',
    'accent',
    'textOnAccent',
    'pressedBackground',
    'slider',
    'shadow'
  ]);

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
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

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const escapeText = (/** @type {unknown} */ text) =>
    String(text).replace(/[&<>"]/g, ch => ENTITIES[ch]);
  const attribute = (/** @type {string} */ name, /** @type {unknown} */ value) =>
    ' ' + name + '="' + escapeText(value) + '"';
  const label = (/** @type {string} */ text) =>
    '<span class="contextualToolbarLabel">' + escapeText(text) + '</span>';

  /** @param {ContextualToolbarOptions} options */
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
    let structure = /** @type {string | null} */ (null),
      slidingName = /** @type {string | null} */ (null),
      // the rows shown, for a button's choices
      shownContent = /** @type {ContextualToolbarContent | null} */ (null),
      // the area it was last shown in, which its lists stay in too
      shownArea = /** @type {ContextualToolbarRect} */ ({ left: 0, top: 0, right: 0, bottom: 0 });
    // the list of a button's choices, under it while open
    const list = document.createElement('div');
    list.className = 'contextualToolbarChoices';
    list.setAttribute('role', 'menu');
    list.hidden = true;
    let listButton = /** @type {HTMLElement | null} */ (null),
      // what the list was last filled with
      listMarkup = '';

    const buttonMarkup = (
      /** @type {ContextualToolbarButton} */ b,
      /** @type {string} */ className
    ) =>
      '<button type="button"' +
      attribute('class', className + (b.iconOnly ? ' iconOnly' : '')) +
      attribute('data-action', b.action) +
      (b.iconOnly ? attribute('aria-label', b.label) : '') +
      (b.choices ? ' aria-haspopup="menu" aria-expanded="false"' : '') +
      '>' +
      (b.icon || '') +
      (b.iconOnly ? '' : '<span>' + escapeText(b.label) + '</span>') +
      '</button>';
    /** @param {ContextualToolbarRow} row */
    function rowMarkup(row) {
      if (row.kind === 'buttons')
        return (
          '<div class="contextualToolbarGroup">' +
          (row.labelHidden ? '' : label(row.label)) +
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
        'A contextual toolbar row has kind buttons, button or slider, not ' +
          /** @type {{ kind: unknown }} (none of those) */ (row).kind
      );
    }
    // a row without what changes as the thing it belongs to changes (pressed, hints, values)
    /** @param {ContextualToolbarContent} content */
    function structureOf(content) {
      /** @returns {Record<string, unknown>} */
      const steady = (
        /** @type {Record<string, unknown>} */ { pressed, hint, value, valueText, ...rest }
      ) => {
        if (Array.isArray(rest.choices)) rest.choices = rest.choices.map(steady);
        return rest;
      };
      return JSON.stringify(
        content.rows.map(row =>
          row.kind === 'buttons'
            ? { ...steady(row), buttons: row.buttons.map(steady) }
            : steady(row)
        )
      );
    }
    // what is pressed, the hints and the values, in the rows as they are
    /** @param {ContextualToolbarContent} content */
    function update(content) {
      // its elements, made by fill() from the same rows
      const part = (/** @type {string} */ selector) =>
        /** @type {HTMLElement} */ (element.querySelector(selector));
      const showButton = (/** @type {ContextualToolbarButton} */ b) => {
        const button = part('[data-action="' + CSS.escape(b.action) + '"]');
        button.classList.toggle('pressed', !!b.pressed);
        if (b.pressed !== undefined) button.setAttribute('aria-pressed', String(!!b.pressed));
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
            /** @type {HTMLInputElement} */ (part('[data-name="' + name + '"]')).value = String(
              row.value
            );
          part('[data-value-of="' + name + '"]').textContent = row.valueText;
        }
      }
    }
    /** @param {ContextualToolbarContent} content */
    function fill(content) {
      const s = structureOf(content);
      if (s !== structure) {
        closeList();
        // the button that had the focus gets it back in the new rows (a choice changed its icon)
        const focused = element.contains(document.activeElement)
          ? /** @type {HTMLElement} */ (document.activeElement).dataset.action
          : undefined;
        element.innerHTML = content.rows.map(rowMarkup).join('');
        element.append(list);
        if (focused !== undefined)
          /** @type {HTMLElement | null} */ (
            element.querySelector('[data-action="' + CSS.escape(focused) + '"]')
          )?.focus();
        structure = s;
        slidingName = null;
      }
      shownContent = content;
      element.setAttribute('aria-label', content.label);
      update(content);
      if (listButton) fillList();
    }
    function hide() {
      closeList();
      element.hidden = true;
    }

    // the button with this action that has choices, in the rows shown
    const buttonWithChoices = (/** @type {string} */ action) => {
      for (const row of shownContent ? shownContent.rows : []) {
        const buttons = row.kind === 'buttons' ? row.buttons : row.kind === 'button' ? [row] : [];
        for (const b of buttons) if (b.action === action && b.choices) return b;
      }
      return null;
    };
    // the label of a choice shown by its icon alone: said by screen readers, and its hint
    const iconLabel = (/** @type {ContextualToolbarChoice} */ choice) =>
      attribute('aria-label', choice.label) + attribute(options.hintAttribute, choice.label);
    /** @param {ContextualToolbarChoice} choice */
    const choiceMarkup = choice =>
      '<button type="button" role="menuitemradio"' +
      attribute('aria-checked', String(!!choice.pressed)) +
      attribute('data-choice', choice.action) +
      (choice.iconOnly ? iconLabel(choice) : '') +
      '><span class="contextualToolbarTick">' +
      (choice.pressed ? '✓' : '') +
      '</span>' +
      (choice.icon || '') +
      (choice.iconOnly
        ? ''
        : '<span' +
          (choice.labelFont ? attribute('style', 'font-family: ' + choice.labelFont) : '') +
          '>' +
          escapeText(choice.label) +
          '</span>') +
      '</button>';
    // one in a grid: its icon alone, after its heading if it has one
    /** @param {ContextualToolbarChoice} choice */
    const gridChoiceMarkup = choice =>
      (choice.heading === undefined
        ? ''
        : '<div class="contextualToolbarHeading" role="presentation">' +
          escapeText(choice.heading) +
          '</div>') +
      '<button type="button" role="menuitemradio"' +
      attribute('aria-checked', String(!!choice.pressed)) +
      iconLabel(choice) +
      attribute('data-choice', choice.action) +
      '>' +
      (choice.icon || '') +
      '</button>';
    // the open list's entries, from its button's choices as shown; left as they are when they
    // would be the same, so a choice being pressed (the host may show the toolbar again between
    // its press and its click) is not replaced
    function fillList() {
      const button = /** @type {HTMLElement} (open) */ (listButton);
      const shown = buttonWithChoices(/** @type {string} */ (button.dataset.action)),
        columns = shown?.choiceColumns;
      list.classList.toggle('grid', !!columns);
      list.style.gridTemplateColumns = columns ? `repeat(${columns}, auto)` : '';
      const markup = (shown?.choices || []).map(columns ? gridChoiceMarkup : choiceMarkup).join('');
      if (markup !== listMarkup) list.innerHTML = listMarkup = markup;
    }
    /** @param {HTMLElement} button */
    function openList(button) {
      listButton = button;
      button.setAttribute('aria-expanded', 'true');
      fillList();
      list.hidden = false;
      // under the button's left side, or as far left of it as the area's right side asks
      const room = shownArea.right - EDGE - element.getBoundingClientRect().left - list.offsetWidth;
      list.style.left = Math.min(button.offsetLeft, room) + 'px';
      // under the button, or above it when the area has no room for it below
      const below = button.offsetTop + button.offsetHeight + 2,
        above = button.offsetTop - list.offsetHeight - 2,
        bottom = button.getBoundingClientRect().bottom + 2 + list.offsetHeight;
      list.style.top = (bottom > shownArea.bottom - EDGE ? above : below) + 'px';
    }
    function closeList() {
      if (listButton) listButton.setAttribute('aria-expanded', 'false');
      listButton = null;
      list.hidden = true;
    }
    const listEntries = () => /** @type {HTMLElement[]} */ ([...list.querySelectorAll('button')]);
    // the open list's ticked entry takes the focus, or its first when none is ticked
    const focusChosenEntry = () =>
      (
        listEntries().find(entry => entry.getAttribute('aria-checked') === 'true') ||
        listEntries()[0]
      )?.focus();
    // the buttons the keyboard goes between: enabled and shown, a list's entries left out
    const reachableButtons = () =>
      /** @type {HTMLButtonElement[]} */ ([
        ...element.querySelectorAll('button:not(:disabled)')
      ]).filter(b => b.getClientRects().length && !list.contains(b));
    /* The entry one step from `entry` as an arrow key goes: in a list the next one down or up, round
       its ends; in a grid the next one right or left, round its ends, or the nearest on the line
       below or above (none past the last). Null for a key that does not move. */
    /** @param {HTMLElement} entry @param {string} key */
    function entryBeside(entry, key) {
      const entries = listEntries(),
        isGrid = list.classList.contains('grid'),
        on = isGrid ? 'ArrowRight' : 'ArrowDown',
        back = isGrid ? 'ArrowLeft' : 'ArrowUp';
      if (key === on || key === back) {
        const step = key === on ? 1 : -1;
        return entries[(entries.indexOf(entry) + step + entries.length) % entries.length];
      }
      if (!isGrid || (key !== 'ArrowDown' && key !== 'ArrowUp')) return null;
      const way = key === 'ArrowDown' ? 1 : -1,
        beyond = entries.filter(other => (other.offsetTop - entry.offsetTop) * way > 0),
        line = Math.min(...beyond.map(other => other.offsetTop * way)) * way,
        away = (/** @type {HTMLElement} */ other) => Math.abs(other.offsetLeft - entry.offsetLeft);
      return (
        beyond.filter(other => other.offsetTop === line).sort((a, b) => away(a) - away(b))[0] ??
        entry
      );
    }
    function focusFirst() {
      const first = reachableButtons()[0];
      first?.focus();
      return !!first;
    }
    /* A key handed by the host while the toolbar has the keys (above): whether it was used. */
    /** @param {KeyboardEvent} event */
    function keydown(event) {
      const b = event.target;
      if (listButton || !(b instanceof HTMLElement) || !element.contains(b) || !b.matches('button'))
        return false;
      if (event.key === 'ArrowDown' && b.getAttribute('aria-haspopup')) {
        event.preventDefault();
        openList(b);
        focusChosenEntry();
        return true;
      }
      if (event.key === 'Tab' && event.shiftKey && b === reachableButtons()[0]) {
        event.preventDefault();
        b.blur();
        return true;
      }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return false;
      event.preventDefault();
      const buttons = reachableButtons(),
        at = buttons.findIndex(button => button === b),
        step = event.key === 'ArrowRight' ? 1 : -1,
        to =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : (at + step + buttons.length) % buttons.length;
      buttons[to]?.focus();
      return true;
    }
    // an open list's own keys
    element.addEventListener('keydown', event => {
      if (!listButton) return;
      const beside = entryBeside(
        /** @type {HTMLElement} (an open list has the focus) */ (document.activeElement),
        event.key
      );
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const b = listButton;
        closeList();
        b.focus();
      } else if (beside) {
        event.preventDefault();
        event.stopPropagation();
        beside.focus();
      } else if (event.key === 'Tab') closeList(); // the focus moves on as usual
    });
    // a press outside the list and its button closes it
    addEventListener(
      'pointerdown',
      event => {
        const t = /** @type {Node} */ (event.target);
        if (listButton && !list.contains(t) && !listButton.contains(t)) closeList();
      },
      true
    );
    /** @param {ContextualToolbarContent} content @param {{ target: ContextualToolbarRect, area: ContextualToolbarRect, keepOff: ContextualToolbarRect[], stay: boolean }} place */
    function show(content, { target, area, keepOff, stay }) {
      const onScreen =
        target.right > area.left &&
        target.left < area.right &&
        target.bottom > area.top &&
        target.top < area.bottom;
      if (!onScreen) {
        hide();
        return false;
      }
      const wasShown = !element.hidden;
      shownArea = area;
      element.hidden = false;
      fill(content);
      const w = element.offsetWidth,
        h = element.offsetHeight;
      // kept where it is, if asked, while it covers none of the target and stays in the area
      if (stay && wasShown) {
        const left = parseFloat(element.style.left),
          top = parseFloat(element.style.top);
        const coversTarget =
          left < target.right &&
          left + w > target.left &&
          top < target.bottom &&
          top + h > target.top;
        const inArea =
          left >= area.left + EDGE &&
          left + w <= area.right - EDGE &&
          top >= area.top &&
          top + h <= area.bottom;
        if (!coversTarget && inArea) return true;
      }
      const above = target.top - h - GAP,
        below = target.bottom + GAP,
        fitsAbove = above >= area.top + EDGE,
        fitsBelow = below + h <= area.bottom - EDGE,
        middle = (target.left + target.right) / 2,
        centered = Math.max(area.left + EDGE, Math.min(area.right - w - EDGE, middle - w / 2));
      let x = centered,
        y = fitsAbove ? above : below;
      const clearOfAll = [...(fitsAbove ? [above] : []), ...(fitsBelow ? [below] : [])]
        .map(top => ({ top, left: clearLeft(top) }))
        .find(({ left }) => left !== null);
      if (clearOfAll && clearOfAll.left !== null) {
        x = clearOfAll.left;
        y = clearOfAll.top;
      }
      element.style.left = x + 'px';
      element.style.top = y + 'px';
      return true;

      /* The left nearest to centered where the toolbar, at this top, covers nothing it keeps off,
         still over the target's middle and in the area; null when there is none. */
      /** @param {number} top @returns {number | null} */
      function clearLeft(top) {
        const inTheWay = keepOff.filter(r => r.top < top + h && r.bottom > top),
          isClear = (/** @type {number} */ left) =>
            inTheWay.every(r => r.left >= left + w || r.right <= left),
          isOver = (/** @type {number} */ left) =>
            left <= middle &&
            left + w >= middle &&
            left >= area.left + EDGE &&
            left + w <= area.right - EDGE;
        if (isClear(centered)) return centered;
        const beside = inTheWay
          .flatMap(r => [r.right + GAP, r.left - GAP - w])
          .filter(left => isOver(left) && isClear(left))
          .sort((a, b) => Math.abs(a - centered) - Math.abs(b - centered));
        return beside.length ? beside[0] : null;
      }
    }

    element.addEventListener('click', event => {
      const b = /** @type {HTMLElement | null} */ (
        /** @type {Element} (a click in the toolbar) */ (event.target).closest('[data-action]')
      );
      const choice = /** @type {HTMLElement | null} */ (
        /** @type {Element} (a click in the toolbar) */ (event.target).closest('[data-choice]')
      );
      if (choice) {
        const opener = listButton;
        closeList();
        if (opener && opener.isConnected) opener.focus();
        options.onPress(/** @type {string} (found by it) */ (choice.dataset.choice));
        return;
      }
      if (!b) return;
      if (b.getAttribute('aria-haspopup')) {
        if (listButton === b) closeList();
        else {
          openList(b);
          // opened by a key, its first entry takes the focus
          if (event.detail === 0) focusChosenEntry();
        }
        return;
      }
      options.onPress(/** @type {string} (found by it) */ (b.dataset.action));
    });
    // a slider's input and change (its only elements that send them)
    const sliderOf = (/** @type {Event} */ event) => /** @type {HTMLInputElement} */ (event.target);
    element.addEventListener('input', event => {
      const name = sliderOf(event).dataset.name;
      if (name === undefined) return;
      slidingName = name;
      options.onSlide(name, +sliderOf(event).value);
    });
    element.addEventListener('change', event => {
      const name = sliderOf(event).dataset.name;
      if (name === undefined) return;
      slidingName = null;
      options.onSlideEnd(name);
    });

    return {
      keydown,
      focusFirst,
      show,
      hide,
      isShown: () => !element.hidden,
      button: (/** @type {string} */ action) =>
        element.hidden
          ? null
          : /** @type {HTMLButtonElement | null} */ (
              element.querySelector('[data-action="' + CSS.escape(action) + '"]')
            ),
      element
    };
  }
  return { create };
})();
