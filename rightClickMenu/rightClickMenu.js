/* Right-click menu: the one thing a host page uses. rightClickMenu.create(options) makes a menu
   that opens at a point with the entries the host gives each time, with side menus beside entries
   that have them. The entry under the pointer is the one highlighted, and the arrow keys go on
   from it (up and down from line to line, left and right along a row; right opens a side menu,
   left or Escape goes back); a press outside it, Escape, the wheel turned or anything scrolled
   outside it (what it was opened over moves), the page losing focus or being resized closes it. On a touch screen the browser's long press gives the host its contextmenu event, as a
   right-click does; there (a finger its main pointer) its entries are tall enough for a finger and
   show no shortcuts. Entries that go together can be a row: one line of buttons, each its icon
   with its label under it, so the menu stays short. Like every module it is a block: it knows
   nothing of the page and takes everything as inputs, with no defaults. A page can have any number
   of them.

   options:
     id          the menu element's id; its side menu's is id + 'Side'
     parent      the element it is put in (it is placed with position: fixed)
     colors      surface, line (border and dividers), text, mutedText (shortcuts and arrows),
                 hover (the highlighted entry's background), accent (ticks, and the
                 chosen entry of a row), danger (an entry
                 that deletes), shadow (a CSS box-shadow); any CSS colors
     font        the entries' CSS font, for example '14px system-ui, sans-serif'
   returns:
     open(x, y, entries, keepClear)  opens it at screen point (x, y), kept on the screen, with
                 these entries; keepClear, if given, is a screen rectangle { left, top, right,
                 bottom } it must not cover (the text right-clicked): it goes below it, else above,
                 else to its right, else to its left, wherever it fits
     close()     closes it and its side menu
     isOpen()    whether it is open
     markInRow(label)  marks the entry whose side menu is open as the chosen one of its row (something
                 was chosen in the element shown there), or, given a label, the row's entry with
                 that label (the same can be chosen there)
     element     the menu element
     sideElement  the side menu's element
   An entry is '-' for a divider, { row: [entries], iconsOnly, toggles } for entries that go
   together (each with an icon): one line of buttons, each its icon with its label (or its
   shortLabel) under it and its shortcut (only) as its hint (title), the one checked (if they have
   checked) tinted as chosen; with toggles true, each checked one is on by itself (Bold, Italic),
   tinted while on (its checked turned before its onChoose runs, so onChoose can read it); with iconsOnly true, small buttons of their icons alone, their labels only for
   screen readers (swatches of colors, say). A row's entry with a side menu opens it when clicked
   (or Enter), not when the pointer passes over it, so the pointer can cross the row to it; or { label, onChoose, icon, shortcut, checked, disabled, danger, sideMenu, shortLabel,
   keepsOpen, showsChoice, labelFont, openerIcon }:
   icon SVG markup, shortcut its text (Ctrl+C), shortLabel (in a row, if any) a shorter name shown
   under its icon ('Above'; screen readers still say its label), checked true or false for an entry
   with a tick (before its icon, if it has one; in a row, true for the chosen one), sideMenu a list
   of entries opening beside it (instead of onChoose), or a function giving an element of the
   page's to show there (a colorPicker's, say), called as it opens with { close, markInRow } (above): its keys and clicks are its own, but Escape,
   which goes back, and the page says with these what choosing there does to the menu, keepsOpen true for an entry whose choosing
   leaves the menu open (a step that may be taken again, as a quarter turn; or one of a row's
   choices, the chosen mark then moving to it, and to the row's entry whose side menu it was chosen
   in; or a toggle; or a choice in a side menu, the tick
   then moving to it from the side menu's other ticked entry), showsChoice 'icon' or 'label' for
   an entry with a side menu that shows the choice made there: 'icon' its icon is the chosen
   entry's (a font's sample, say), 'label' its shortLabel is the chosen entry's label (a size);
   a choice there that keeps the menu open changes it at once; labelFont a CSS font family its
   label is shown in (a font's name in that font); openerIcon, on an entry in such a side menu,
   the icon its opener takes when it is chosen, in place of its own (when it shows none). In a menu where any entry has a tick, or an
   icon, every entry keeps a slot for one, so the labels line up.
   Every input is required: a missing one is an error naming it.
   Its stylesheet is rightClickMenu/rightClickMenu.css. */
// @ts-check
/** The options (above).
 * @typedef {object} RightClickMenuOptions
 * @property {string} id
 * @property {Element} parent
 * @property {{ surface: string, line: string, text: string, mutedText: string, hover: string, accent: string, danger: string, shadow: string }} colors
 * @property {string} font */
/** An entry (above): a divider, a row of entries that go together, or an item.
 * @typedef {'-' | { row: RightClickMenuItem[], iconsOnly?: boolean, toggles?: boolean } | RightClickMenuItem} RightClickMenuEntry */
/** An entry that can be chosen, or opens its side menu (above); it is no row.
 * @typedef {object} RightClickMenuItem
 * @property {string} label
 * @property {() => void} [onChoose]
 * @property {string} [icon]
 * @property {string} [shortcut]
 * @property {boolean} [checked]
 * @property {boolean} [disabled]
 * @property {boolean} [danger]
 * @property {RightClickMenuEntry[] | ((menu: { close: () => void, markInRow: (label?: string) => void }) => HTMLElement)} [sideMenu]
 * @property {string} [shortLabel]
 * @property {boolean} [keepsOpen]
 * @property {'icon' | 'label'} [showsChoice]
 * @property {string} [labelFont]
 * @property {string} [openerIcon]
 * @property {never} [row] */
/** A screen rectangle, in pixels, that open() keeps the menu off.
 * @typedef {{ left: number, top: number, right: number, bottom: number }} RightClickMenuArea */
/** Which slots a menu keeps before its entries' labels.
 * @typedef {{ tick: boolean, icon: boolean }} RightClickMenuSlots */
export const rightClickMenu = (() => {
  // pixels kept clear around the screen's edges, and between a menu and its side menu
  const EDGE = 4,
    GAP = 2;

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A right-click menu needs ' + name);
    };
    for (const key of ['id', 'font']) if (typeof options[key] !== 'string') needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    for (const key of [
      'surface',
      'line',
      'text',
      'mutedText',
      'hover',
      'accent',
      'danger',
      'shadow'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  // its tick and its icon, each where the menu keeps a slot for one (slots: { tick, icon })
  const lead = (
    /** @type {RightClickMenuItem} */ entry,
    /** @type {RightClickMenuSlots} */ slots
  ) =>
    (slots.tick ? '<i class="rightClickMenuTick">' + (entry.checked ? '✓' : '') + '</i>' : '') +
    (slots.icon ? '<i class="rightClickMenuIcon">' + (entry.icon || '') + '</i>' : '');
  /** @param {RightClickMenuItem} entry @param {number} i @param {RightClickMenuSlots} slots @param {boolean} inRow @param {boolean} iconOnly (its label only in aria-label) @param {boolean} toggle (in a row of toggles) */
  function entryMarkup(entry, i, slots, inRow, iconOnly, toggle) {
    return (
      '<button role="' +
      // a row's entries with checked are a choice of one, the chosen one marked, or toggles
      (inRow && entry.checked !== undefined
        ? (toggle ? 'menuitemcheckbox' : 'menuitemradio') + '" aria-checked="' + !!entry.checked
        : 'menuitem') +
      '" data-index="' +
      i +
      '" aria-label="' +
      entry.label +
      '"' +
      // in a row, its shortcut as a hint (the shortcut is not shown in the row)
      (inRow && entry.shortcut ? ' title="' + entry.shortcut + '"' : '') +
      (entry.sideMenu ? ' aria-haspopup="menu"' : '') +
      (entry.disabled ? ' disabled' : '') +
      (entry.danger ? ' class="danger"' : inRow && entry.checked ? ' class="chosen"' : '') +
      '><span>' +
      lead(entry, slots) +
      (iconOnly
        ? ''
        : '<span class="rightClickMenuLabel"' +
          (entry.labelFont
            ? ' style="font-family: ' + entry.labelFont.replace(/"/g, '&quot;') + '"'
            : '') +
          '>' +
          entry.label +
          '</span>') +
      (entry.shortLabel && !iconOnly
        ? '<span class="rightClickMenuShortLabel" aria-hidden="true">' +
          entry.shortLabel +
          '</span>'
        : '') +
      '</span>' +
      (entry.shortcut ? '<kbd>' + entry.shortcut + '</kbd>' : '') +
      (entry.sideMenu && !inRow ? '<span class="rightClickMenuArrow">›</span>' : '') +
      '</button>'
    );
  }
  /* A menu's markup, and its entries in order with the rows' entries taken out of them (a
     button's data-index is its entry's place in that list). */
  /** @param {RightClickMenuEntry[]} entries */
  function menuLayout(entries) {
    const flat = /** @type {RightClickMenuItem[]} */ ([]),
      listed = entries.filter(e => e !== '-' && !e.row),
      // (a row's entries have their icons apart, on top, and no ticks)
      slots = {
        tick: listed.some(e => e.checked !== undefined),
        icon: listed.some(e => e.icon)
      };
    const markupOf = (
      /** @type {RightClickMenuItem} */ entry,
      /** @type {boolean} */ inRow,
      iconOnly = false,
      toggle = false
    ) => {
      flat.push(entry);
      return entryMarkup(
        entry,
        flat.length - 1,
        inRow ? { tick: false, icon: true } : slots,
        inRow,
        iconOnly,
        toggle
      );
    };
    const markup = entries
      .map(entry =>
        entry === '-'
          ? '<hr>'
          : entry.row
            ? '<div class="rightClickMenuRow' +
              (entry.iconsOnly ? ' iconsOnly' : '') +
              (entry.toggles ? ' toggles' : '') +
              '" role="group">' +
              entry.row
                .map(rowEntry => markupOf(rowEntry, true, !!entry.iconsOnly, !!entry.toggles))
                .join('') +
              '</div>'
            : markupOf(entry, false)
      )
      .join('');
    return { markup, flat };
  }

  // a button's entry's place (each button has one, in data-index)
  const indexOf = (/** @type {HTMLElement} */ b) => +(/** @type {string} */ (b.dataset.index));
  // the button an event is on, if any (events on a menu are on elements in it)
  const buttonOf = (/** @type {Event} */ event) =>
    /** @type {Element} */ (event.target).closest('button');

  /** @param {RightClickMenuOptions} options */
  function create(options) {
    checkInputs(options);
    const makeMenu = (/** @type {string} */ id) => {
      const element = document.createElement('div');
      element.id = id;
      element.className = 'rightClickMenu';
      element.setAttribute('role', 'menu');
      // focusable itself, so the arrow keys still work on a disabled entry or a divider
      element.tabIndex = -1;
      element.hidden = true;
      const colors = options.colors;
      for (const [name, value] of Object.entries({
        surface: colors.surface,
        line: colors.line,
        text: colors.text,
        'muted-text': colors.mutedText,
        hover: colors.hover,
        accent: colors.accent,
        danger: colors.danger,
        shadow: colors.shadow,
        font: options.font
      }))
        element.style.setProperty('--rightClickMenu-' + name, value);
      options.parent.append(element);
      return element;
    };
    const menu = makeMenu(options.id),
      side = makeMenu(options.id + 'Side');
    side.classList.add('side');
    let entries = /** @type {RightClickMenuItem[]} */ ([]),
      sideEntries = /** @type {RightClickMenuItem[]} */ ([]),
      sideIndex = -1;
    const isOpen = () => !menu.hidden;
    /* The entry whose side menu is open shows `chosen`, chosen there, as its showsChoice says. */
    /** @param {RightClickMenuItem} chosen */
    function showChoice(chosen) {
      const opener = entries[sideIndex],
        b = menu.querySelector(`[data-index="${sideIndex}"]`);
      if (!opener || !b) return;
      const icon = b.querySelector('.rightClickMenuIcon'),
        shortLabel = b.querySelector('.rightClickMenuShortLabel');
      const chosenIcon = chosen.openerIcon || chosen.icon;
      if (opener.showsChoice === 'icon' && chosenIcon && icon) {
        opener.icon = chosenIcon;
        icon.innerHTML = chosenIcon;
      } else if (opener.showsChoice === 'label' && shortLabel) {
        opener.shortLabel = chosen.label;
        shortLabel.textContent = chosen.label;
      }
    }
    // a menu's lines of buttons, top to bottom: a row's buttons together, any other entry alone
    const linesOf = (/** @type {HTMLElement} */ element, /** @type {boolean} */ enabledOnly) =>
      [...element.children]
        .map(child =>
          (child instanceof HTMLButtonElement
            ? [child]
            : [...child.querySelectorAll('button')]
          ).filter(b => !enabledOnly || !b.disabled)
        )
        .filter(line => line.length);
    const firstButton = (/** @type {HTMLElement} */ element) =>
      /** @type {HTMLButtonElement | null} */ (element.querySelector('button:not(:disabled)'));

    function closeSide() {
      side.hidden = true;
      sideIndex = -1;
      for (const b of menu.querySelectorAll('.sideMenuOpen')) b.classList.remove('sideMenuOpen');
    }
    // the side menu of the entry on button b, beside the menu level with b (on its left when
    // there is no room)
    /** @param {HTMLButtonElement} b */
    function openSide(b) {
      const i = indexOf(b);
      if (sideIndex === i) return;
      closeSide();
      sideIndex = i;
      b.classList.add('sideMenuOpen'); // stays highlighted while its side menu is used
      const { sideMenu = [] } = entries[i],
        isElement = typeof sideMenu === 'function';
      side.classList.toggle('panel', isElement);
      side.setAttribute('role', isElement ? 'dialog' : 'menu');
      if (isElement) {
        sideEntries = [];
        side.replaceChildren(sideMenu({ close, markInRow }));
      } else {
        const layout = menuLayout(sideMenu);
        sideEntries = layout.flat;
        side.innerHTML = layout.markup;
      }
      side.hidden = false;
      const r = b.getBoundingClientRect(),
        m = menu.getBoundingClientRect(),
        w = side.offsetWidth,
        h = side.offsetHeight;
      let x = m.right + GAP;
      if (x + w > innerWidth - EDGE) x = m.left - w - GAP;
      side.style.left = Math.max(EDGE, x) + 'px';
      side.style.top = Math.max(EDGE, Math.min(innerHeight - h - EDGE, r.top - 5)) + 'px';
    }
    function close() {
      menu.hidden = true;
      closeSide();
    }
    /** @param {number} x @param {number} y @param {RightClickMenuEntry[]} newEntries @param {RightClickMenuArea} [keepClear] */
    function open(x, y, newEntries, keepClear) {
      const layout = menuLayout(newEntries);
      entries = layout.flat;
      menu.innerHTML = layout.markup;
      closeSide();
      menu.hidden = false;
      const w = menu.offsetWidth,
        h = menu.offsetHeight,
        onScreenX = (/** @type {number} */ left) =>
          Math.max(EDGE, Math.min(innerWidth - w - EDGE, left)),
        onScreenY = (/** @type {number} */ top) =>
          Math.max(EDGE, Math.min(innerHeight - h - EDGE, top));
      let left = onScreenX(x),
        top = onScreenY(y);
      if (keepClear) {
        const k = keepClear,
          // where it may go, in order, each kept on the screen along the side it lies on
          places = [
            { left, top: k.bottom + GAP, fits: k.bottom + GAP + h <= innerHeight - EDGE },
            { left, top: k.top - GAP - h, fits: k.top - GAP - h >= EDGE },
            { left: k.right + GAP, top, fits: k.right + GAP + w <= innerWidth - EDGE },
            { left: k.left - GAP - w, top, fits: k.left - GAP - w >= EDGE }
          ],
          covers = left < k.right && left + w > k.left && top < k.bottom && top + h > k.top,
          place = covers && places.find(p => p.fits);
        if (place) ({ left, top } = place);
      }
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      const b = firstButton(menu);
      if (b) b.focus({ preventScroll: true });
    }
    /** @param {RightClickMenuItem | undefined} entry */
    function choose(entry) {
      close();
      if (entry && entry.onChoose) entry.onChoose();
    }
    /* Moves the chosen mark to button b, from the others in `within` (a row, or a side menu) that can
       have it, whose entries are in `list`: a tint in a row, else a tick. */
    /** @param {Element} within @param {RightClickMenuItem[]} list @param {HTMLButtonElement} b */
    function markChosen(within, list, b) {
      for (const other of within.querySelectorAll('button')) {
        const otherEntry = list[indexOf(other)],
          tick = other.querySelector('.rightClickMenuTick');
        if (otherEntry.checked === undefined) continue;
        otherEntry.checked = other === b;
        if (other.closest('.rightClickMenuRow')) {
          other.setAttribute('aria-checked', String(otherEntry.checked));
          other.classList.toggle('chosen', otherEntry.checked);
        }
        if (tick) tick.textContent = otherEntry.checked ? '✓' : '';
      }
    }
    /* Chooses the entry on button b of the menu itself, leaving the menu open: in a row of
       choices, the chosen mark moves to it; in a row of toggles, it turns on or off. */
    /** @param {RightClickMenuItem} entry @param {HTMLButtonElement} b */
    function chooseKeepingOpen(entry, b) {
      const row = b.closest('.rightClickMenuRow');
      if (row && row.classList.contains('toggles') && entry.checked !== undefined) {
        entry.checked = !entry.checked;
        b.setAttribute('aria-checked', String(entry.checked));
        b.classList.toggle('chosen', entry.checked);
      } else if (row && entry.checked !== undefined) {
        // (what a side menu opened from this row has marked is no longer chosen)
        if (row.querySelector('.sideMenuOpen')) closeSide();
        markChosen(row, entries, b);
      }
      if (entry.onChoose) entry.onChoose();
    }
    /* Moves the chosen mark of a row to the entry whose side menu is open, if it can have it, or to the
       row's entry with this label. */
    /** @param {string} [label] */
    function markInRow(label) {
      const opener = /** @type {HTMLButtonElement | null} */ (
          menu.querySelector(`[data-index="${sideIndex}"]`)
        ),
        row = opener?.closest('.rightClickMenuRow');
      if (!opener || !row || entries[sideIndex].checked === undefined) return;
      const named = [...row.querySelectorAll('button')].find(
        b => entries[indexOf(b)].label === label
      );
      markChosen(row, entries, named ?? opener);
    }
    // the entry under the pointer takes the focus, so only one entry is highlighted
    const focusUnderPointer = (/** @type {Event} */ event, /** @type {HTMLElement} */ element) => {
      const b = buttonOf(event);
      (b && !b.disabled ? b : element).focus({ preventScroll: true });
    };
    // up and down move from line to line, round from one end to the other (into a row, to the
    // button in the same place, or its last); left and right move along a row, round its ends
    /** @param {KeyboardEvent} event @param {HTMLElement} element @param {boolean} enabledOnly */
    function moveFocus(event, element, enabledOnly) {
      // looked for among the buttons only
      const active = /** @type {HTMLButtonElement} */ (document.activeElement),
        lines = linesOf(element, enabledOnly),
        at = lines.findIndex(line => line.includes(active)),
        line = lines[at] || [],
        place = Math.max(0, line.indexOf(active)),
        inLine = (/** @type {HTMLButtonElement[]} */ l, /** @type {number} */ i) =>
          l[Math.min(i, l.length - 1)];
      if (event.key === 'ArrowDown') inLine(lines[at + 1] || lines[0], place).focus();
      else if (event.key === 'ArrowUp')
        inLine(lines[at - 1] || lines[lines.length - 1], place).focus();
      else if (line.length > 1 && event.key === 'ArrowRight') (line[place + 1] || line[0]).focus();
      else if (line.length > 1 && event.key === 'ArrowLeft')
        (line[place - 1] || line[line.length - 1]).focus();
      else return false;
      event.preventDefault();
      return true;
    }
    /** @param {HTMLButtonElement} b */
    function openSideAndFocus(b) {
      openSide(b);
      /** @type {HTMLElement | null} */ (
        side.querySelector('[aria-checked="true"]') ?? side.querySelector('button')
      )?.focus();
    }

    menu.addEventListener('pointerover', event => {
      focusUnderPointer(event, menu);
      const b = buttonOf(event);
      // a row's side menus open on a click, and stay open while the pointer crosses the row
      if (!b || b.closest('.rightClickMenuRow')) return;
      if (entries[indexOf(b)].sideMenu) openSide(b);
      else closeSide();
    });
    menu.addEventListener('click', event => {
      const b = buttonOf(event);
      if (!b || b.disabled) return;
      const entry = entries[indexOf(b)];
      if (entry.sideMenu) openSideAndFocus(b);
      else if (entry.keepsOpen) chooseKeepingOpen(entry, b);
      else choose(entry);
    });
    menu.addEventListener('keydown', event => {
      if (moveFocus(event, menu, true)) return;
      // the menu or one of its buttons: what has the keys
      const b = document.activeElement;
      if (
        event.key === 'ArrowRight' &&
        b instanceof HTMLButtonElement &&
        b.dataset.index &&
        entries[indexOf(b)].sideMenu
      ) {
        event.preventDefault();
        openSideAndFocus(b);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
    // (an element of the page's there has its own ways)
    const isPanel = () => side.classList.contains('panel');
    side.addEventListener('pointerover', event => {
      if (!isPanel()) focusUnderPointer(event, side);
    });
    side.addEventListener('click', event => {
      const b = buttonOf(event);
      if (!b || b.disabled || isPanel()) return;
      const entry = sideEntries[indexOf(b)];
      if (!entry.keepsOpen) return choose(entry);
      // the mark moves to it, from the side menu's entry that had it, and in the row the side menu
      // was opened from to its opener
      if (entry.checked !== undefined) {
        markChosen(side, sideEntries, b);
        markInRow();
      }
      showChoice(entry);
      if (entry.onChoose) entry.onChoose();
    });
    side.addEventListener('keydown', event => {
      if (!isPanel() && moveFocus(event, side, false)) return;
      if ((event.key === 'ArrowLeft' && !isPanel()) || event.key === 'Escape') {
        event.preventDefault();
        const entryButton = /** @type {HTMLElement | null} */ (
          menu.querySelector(`[data-index="${sideIndex}"]`)
        );
        closeSide();
        if (entryButton) entryButton.focus();
      }
    });
    // an event in the menu or its side menu
    const inside = (/** @type {Event} */ event) =>
      event.target instanceof Node && (menu.contains(event.target) || side.contains(event.target));
    document.addEventListener(
      'pointerdown',
      event => {
        if (isOpen() && !inside(event)) close();
      },
      true
    );
    // the wheel or a scroll outside the menu: what it was opened over moves away from it
    const closeUnlessInside = (/** @type {Event} */ event) => {
      if (isOpen() && !inside(event)) close();
    };
    addEventListener('wheel', closeUnlessInside, { capture: true, passive: true });
    addEventListener('scroll', closeUnlessInside, true);
    addEventListener('blur', close);
    addEventListener('resize', close);

    return { open, close, isOpen, markInRow, element: menu, sideElement: side };
  }
  return { create };
})();
