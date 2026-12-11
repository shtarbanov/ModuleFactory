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
     open(x, y, entries)  opens it at screen point (x, y), kept on the screen, with these entries
     close()     closes it and its side menu
     isOpen()    whether it is open
     element     the menu element
     sideElement  the side menu's element
   An entry is '-' for a divider, { row: [entries] } for entries that go together (each with an
   icon, no side menu): one line of buttons, each its icon with its label (or its shortLabel) under
   it and its shortcut (only) as its hint (title), the one checked (if they have checked) tinted as
   chosen, or { label, onChoose, icon, shortcut, checked, disabled, danger, sideMenu, shortLabel }:
   icon SVG markup, shortcut its text (Ctrl+C), shortLabel (in a row, if any) a shorter name shown
   under its icon ('Above'; screen readers still say its label), checked true or false for an entry
   with a tick (before its icon, if it has one; in a row, true for the chosen one), sideMenu a list
   of entries opening beside it (instead of onChoose). In a menu where any entry has a tick, or an
   icon, every entry keeps a slot for one, so the labels line up.
   Every input is required: a missing one is an error naming it.
   Its stylesheet is rightClickMenu/rightClickMenu.css. */
export const rightClickMenu = (() => {
  // pixels kept clear around the screen's edges, and between a menu and its side menu
  const EDGE = 4,
    GAP = 2;

  function checkInputs(options) {
    const needs = name => {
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
  const lead = (entry, slots) =>
    (slots.tick ? '<i class="rightClickMenuTick">' + (entry.checked ? '✓' : '') + '</i>' : '') +
    (slots.icon ? '<i class="rightClickMenuIcon">' + (entry.icon || '') + '</i>' : '');
  function entryMarkup(entry, i, slots, inRow) {
    return (
      '<button role="' +
      // a row's entries with checked are a choice of one, the chosen one marked
      (inRow && entry.checked !== undefined
        ? 'menuitemradio" aria-checked="' + !!entry.checked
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
      '<span class="rightClickMenuLabel">' +
      entry.label +
      '</span>' +
      (entry.shortLabel
        ? '<span class="rightClickMenuShortLabel" aria-hidden="true">' +
          entry.shortLabel +
          '</span>'
        : '') +
      '</span>' +
      (entry.shortcut ? '<kbd>' + entry.shortcut + '</kbd>' : '') +
      (entry.sideMenu ? '<span class="rightClickMenuArrow">›</span>' : '') +
      '</button>'
    );
  }
  /* A menu's markup, and its entries in order with the rows' entries taken out of them (a
     button's data-index is its entry's place in that list). */
  function menuLayout(entries) {
    const flat = [],
      listed = entries.filter(e => e !== '-' && !e.row),
      // (a row's entries have their icons apart, on top, and no ticks)
      slots = {
        tick: listed.some(e => e.checked !== undefined),
        icon: listed.some(e => e.icon)
      };
    const markupOf = (entry, inRow) => {
      flat.push(entry);
      return entryMarkup(
        entry,
        flat.length - 1,
        inRow ? { tick: false, icon: true } : slots,
        inRow
      );
    };
    const markup = entries
      .map(entry =>
        entry === '-'
          ? '<hr>'
          : entry.row
            ? '<div class="rightClickMenuRow" role="group">' +
              entry.row.map(rowEntry => markupOf(rowEntry, true)).join('') +
              '</div>'
            : markupOf(entry, false)
      )
      .join('');
    return { markup, flat };
  }

  function create(options) {
    checkInputs(options);
    const makeMenu = id => {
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
    let entries = [],
      sideEntries = [],
      sideIndex = -1;
    const isOpen = () => !menu.hidden;
    // a menu's lines of buttons, top to bottom: a row's buttons together, any other entry alone
    const linesOf = (element, enabledOnly) =>
      [...element.children]
        .map(child =>
          (child.matches('button') ? [child] : [...child.querySelectorAll('button')]).filter(
            b => !enabledOnly || !b.disabled
          )
        )
        .filter(line => line.length);
    const firstButton = element => element.querySelector('button:not(:disabled)');

    function closeSide() {
      side.hidden = true;
      sideIndex = -1;
      for (const b of menu.querySelectorAll('.sideMenuOpen')) b.classList.remove('sideMenuOpen');
    }
    // the side menu of the entry on button b, beside it (on its left when there is no room)
    function openSide(b) {
      const i = +b.dataset.index;
      if (sideIndex === i) return;
      closeSide();
      sideIndex = i;
      b.classList.add('sideMenuOpen'); // stays highlighted while its side menu is used
      const layout = menuLayout(entries[i].sideMenu);
      sideEntries = layout.flat;
      side.innerHTML = layout.markup;
      side.hidden = false;
      const r = b.getBoundingClientRect(),
        w = side.offsetWidth,
        h = side.offsetHeight;
      let x = r.right + GAP;
      if (x + w > innerWidth - EDGE) x = r.left - w - GAP;
      side.style.left = Math.max(EDGE, x) + 'px';
      side.style.top = Math.max(EDGE, Math.min(innerHeight - h - EDGE, r.top - 5)) + 'px';
    }
    function close() {
      menu.hidden = true;
      closeSide();
    }
    function open(x, y, newEntries) {
      const layout = menuLayout(newEntries);
      entries = layout.flat;
      menu.innerHTML = layout.markup;
      closeSide();
      menu.hidden = false;
      const w = menu.offsetWidth,
        h = menu.offsetHeight;
      menu.style.left = Math.max(EDGE, Math.min(innerWidth - w - EDGE, x)) + 'px';
      menu.style.top = Math.max(EDGE, Math.min(innerHeight - h - EDGE, y)) + 'px';
      const b = firstButton(menu);
      if (b) b.focus({ preventScroll: true });
    }
    function choose(entry) {
      close();
      if (entry && entry.onChoose) entry.onChoose();
    }
    // the entry under the pointer takes the focus, so only one entry is highlighted
    const focusUnderPointer = (event, element) => {
      const b = event.target.closest('button');
      (b && !b.disabled ? b : element).focus({ preventScroll: true });
    };
    // up and down move from line to line, round from one end to the other (into a row, to the
    // button in the same place, or its last); left and right move along a row, round its ends
    function moveFocus(event, element, enabledOnly) {
      const lines = linesOf(element, enabledOnly),
        at = lines.findIndex(line => line.includes(document.activeElement)),
        line = lines[at] || [],
        place = Math.max(0, line.indexOf(document.activeElement)),
        inLine = (l, i) => l[Math.min(i, l.length - 1)];
      if (event.key === 'ArrowDown') inLine(lines[at + 1] || lines[0], place).focus();
      else if (event.key === 'ArrowUp') inLine(lines[at - 1] || lines.at(-1), place).focus();
      else if (line.length > 1 && event.key === 'ArrowRight') (line[place + 1] || line[0]).focus();
      else if (line.length > 1 && event.key === 'ArrowLeft')
        (line[place - 1] || line.at(-1)).focus();
      else return false;
      event.preventDefault();
      return true;
    }
    function openSideAndFocus(b) {
      openSide(b);
      const f = side.querySelector('button');
      if (f) f.focus();
    }

    menu.addEventListener('pointerover', event => {
      focusUnderPointer(event, menu);
      const b = event.target.closest('button');
      if (!b) return;
      if (entries[+b.dataset.index].sideMenu) openSide(b);
      else closeSide();
    });
    menu.addEventListener('click', event => {
      const b = event.target.closest('button');
      if (!b || b.disabled) return;
      const entry = entries[+b.dataset.index];
      if (entry.sideMenu) openSideAndFocus(b);
      else choose(entry);
    });
    menu.addEventListener('keydown', event => {
      if (moveFocus(event, menu, true)) return;
      const b = document.activeElement;
      if (event.key === 'ArrowRight' && b.dataset.index && entries[+b.dataset.index].sideMenu) {
        event.preventDefault();
        openSideAndFocus(b);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
    side.addEventListener('pointerover', event => focusUnderPointer(event, side));
    side.addEventListener('click', event => {
      const b = event.target.closest('button');
      if (b && !b.disabled) choose(sideEntries[+b.dataset.index]);
    });
    side.addEventListener('keydown', event => {
      if (moveFocus(event, side, false)) return;
      if (event.key === 'ArrowLeft' || event.key === 'Escape') {
        event.preventDefault();
        const entryButton = menu.querySelector(`[data-index="${sideIndex}"]`);
        closeSide();
        if (entryButton) entryButton.focus();
      }
    });
    document.addEventListener(
      'pointerdown',
      event => {
        if (isOpen() && !menu.contains(event.target) && !side.contains(event.target)) close();
      },
      true
    );
    // the wheel or a scroll outside the menu: what it was opened over moves away from it
    const closeUnlessInside = event => {
      if (isOpen() && !menu.contains(event.target) && !side.contains(event.target)) close();
    };
    addEventListener('wheel', closeUnlessInside, { capture: true, passive: true });
    addEventListener('scroll', closeUnlessInside, true);
    addEventListener('blur', close);
    addEventListener('resize', close);

    return { open, close, isOpen, element: menu, sideElement: side };
  }
  return { create };
})();
