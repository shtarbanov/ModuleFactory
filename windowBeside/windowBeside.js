/* Window beside a button: the one thing a host page uses. windowBeside.create(options) makes a
   window that opens beside a button (to its right, or to its left when there is no room there),
   with an arrow aiming at the button, a title bar of the host's buttons, a body the host fills,
   and areas on its far side (away from the arrow), its bottom and the corner between them that
   resize it. A press outside it or Escape closes it; each time it opens, it has its original size
   again. Like every module it is a block: it knows nothing of the page and takes everything as
   inputs, with no defaults. A page can have any number of them.

   options:
     id            the window element's id
     parent        the element it is put in (it is placed with position: fixed)
     title         its title, at the left of its title bar (setTitle() changes it)
     buttons       the title bar's buttons, left to right: [{ name, label, icon, hint, onClick }],
                   icon SVG markup, hint the text shown on hovering (in hintAttribute)
     hintAttribute the attribute that holds hints: 'title', or the page's own ('data-tooltip')
     resizeLabel   the corner's accessible name, and resizeHint its hint
     size          { width, bodyHeight } in pixels as it opens; minSize the least
     colors        surface, line, text, mutedText, hover (a hovered button's background), accent
                   (focus outlines), shadow (a CSS box-shadow); any CSS colors
     titleFont     the title's CSS font, for example "600 14px 'Space Grotesk', sans-serif"
     onResize({ width, bodyHeight })  each time its size changes (on opening too): the host sizes
                   what is in the body to bodyHeight
     onClose()     after it closes
     staysOpenFor(event)  true for a press outside the window that leaves it open (a press on the
                   button it is beside always does)
   Every input is required: a missing one is an error naming it. An Escape something in the
   window has used (calling preventDefault) leaves it open.
   Its stylesheet is windowBeside/windowBeside.css. */
const windowBeside = (() => {
  // pixels between the window and the button, and kept clear around the screen's edges
  const GAP = 12,
    EDGE = 8;
  const button = b =>
    '<button class="windowBesideButton" data-name="' +
    b.name +
    '" aria-label="' +
    b.label +
    '">' +
    b.icon +
    '</button>';
  const resizeArea = which =>
    '<span class="windowBesideResize" data-resize="' + which + '" aria-hidden="true"></span>';

  /* Every input is required: a missing one is an error naming it. */
  function checkInputs(options) {
    const needs = name => {
      throw new Error('A window beside a button needs ' + name);
    };
    for (const key of ['id', 'title', 'hintAttribute', 'resizeLabel', 'resizeHint', 'titleFont'])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!Array.isArray(options.buttons)) needs('buttons, a list');
    for (const b of options.buttons)
      for (const key of ['name', 'label', 'icon', 'hint'])
        if (typeof b[key] !== 'string' || typeof b.onClick !== 'function')
          needs('buttons with name, label, icon, hint and onClick');
    for (const key of ['size', 'minSize'])
      for (const part of ['width', 'bodyHeight'])
        if (!(options[key] && options[key][part] > 0)) needs(key + '.' + part + ', in pixels');
    for (const key of ['surface', 'line', 'text', 'mutedText', 'hover', 'accent', 'shadow'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['onResize', 'onClose', 'staysOpenFor'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'windowBeside';
    element.hidden = true;
    element.setAttribute('role', 'dialog');
    element.innerHTML =
      '<div class="windowBesideHead"><h4 class="windowBesideTitle"></h4>' +
      options.buttons.map(button).join('') +
      '</div><div class="windowBesideBody"></div>' +
      resizeArea('side') +
      resizeArea('bottom') +
      '<span class="windowBesideResize" data-resize="corner" role="button" tabindex="0"></span>';
    const colors = options.colors;
    for (const [name, value] of Object.entries({
      surface: colors.surface,
      line: colors.line,
      text: colors.text,
      'muted-text': colors.mutedText,
      hover: colors.hover,
      accent: colors.accent,
      shadow: colors.shadow,
      'title-font': options.titleFont
    }))
      element.style.setProperty('--windowBeside-' + name, value);
    const titleElement = element.querySelector('.windowBesideTitle'),
      body = element.querySelector('.windowBesideBody'),
      corner = element.querySelector('[data-resize=corner]');
    titleElement.id = options.id + 'Title';
    element.setAttribute('aria-labelledby', titleElement.id);
    titleElement.textContent = options.title;
    corner.setAttribute('aria-label', options.resizeLabel);
    corner.setAttribute(options.hintAttribute, options.resizeHint);
    for (const b of options.buttons) {
      const made = element.querySelector(`[data-name="${b.name}"]`);
      made.setAttribute(options.hintAttribute, b.hint);
      made.addEventListener('click', b.onClick);
    }
    options.parent.append(element);

    let anchor = () => null,
      size = { ...options.size };
    const isOpen = () => !element.hidden;

    /* Beside the button, kept on the screen, with its arrow (--windowBeside-arrow-y) aiming at the
       button's middle. A window on the left stays there while it fits, so resizing it does not
       make it jump. Closes when there is no button to be beside. */
    function place() {
      if (!isOpen()) return;
      const b = anchor();
      if (!b) return close();
      const r = b.getBoundingClientRect(),
        w = element.offsetWidth,
        h = element.offsetHeight;
      const fitsRight = r.right + GAP + w <= innerWidth - EDGE,
        fitsLeft = r.left - w - GAP >= EDGE;
      const flip = element.classList.contains('flip') ? fitsLeft || !fitsRight : !fitsRight;
      const mid = r.top + r.height / 2,
        top = Math.max(EDGE, Math.min(innerHeight - h - EDGE, mid - 28));
      element.style.left = (flip ? Math.max(EDGE, r.left - w - GAP) : r.right + GAP) + 'px';
      element.style.top = top + 'px';
      element.style.setProperty('--windowBeside-arrow-y', mid - top + 'px');
      element.classList.toggle('flip', flip);
    }
    function resize(width, bodyHeight) {
      size = {
        width: Math.max(options.minSize.width, Math.floor(width)),
        bodyHeight: Math.max(options.minSize.bodyHeight, Math.floor(bodyHeight))
      };
      element.style.width = size.width + 'px';
      options.onResize({ ...size });
      place();
    }
    /* Opens beside the element that buttonNow() returns (asked again each time it is placed:
       null closes it), at its original size, on the right if it fits. */
    function open(buttonNow) {
      anchor = buttonNow;
      element.classList.remove('flip');
      element.hidden = false;
      resize(options.size.width, options.size.bodyHeight);
    }
    function close() {
      if (!isOpen()) return;
      element.hidden = true;
      options.onClose();
    }

    /* A press outside closes it. Whether the press was inside is read from the event's path, kept
       as it was when the press began: what is pressed may redraw, and so leave the window. */
    document.addEventListener('pointerdown', event => {
      if (!isOpen() || event.composedPath().includes(element)) return;
      const b = anchor();
      if ((b && b.contains(event.target)) || options.staysOpenFor(event)) return;
      close();
    });
    // Escape closes it, giving the focus back to its button if the focus was in it
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return;
      const focusInside = element.contains(document.activeElement),
        b = anchor();
      close();
      if (focusInside && b) b.focus();
    });
    addEventListener('resize', place);

    /* ---- resizing ----
       The side with the arrow stays beside the button, so the far side follows the pointer, as do
       the bottom and the corner. While dragging, the window stays on the screen and on its side. */
    function room() {
      const box = element.getBoundingClientRect(),
        flipped = element.classList.contains('flip');
      return {
        farSide: flipped ? -1 : 1,
        width: flipped ? box.left - EDGE : innerWidth - EDGE - box.right,
        height: innerHeight - EDGE - box.bottom
      };
    }
    let resizing = null;
    for (const handle of element.querySelectorAll('[data-resize]')) {
      const sideways = handle.dataset.resize !== 'bottom',
        down = handle.dataset.resize !== 'side';
      handle.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        resizing = { handle, x: event.clientX, y: event.clientY, size: { ...size }, room: room() };
      });
      handle.addEventListener('pointermove', event => {
        const r = resizing;
        if (!r || r.handle !== handle) return;
        const outward = sideways
            ? Math.min(r.room.width, (event.clientX - r.x) * r.room.farSide)
            : 0,
          downward = down ? Math.min(r.room.height, event.clientY - r.y) : 0;
        resize(r.size.width + outward, r.size.bodyHeight + downward);
      });
      for (const type of ['pointerup', 'pointercancel'])
        handle.addEventListener(type, () => {
          resizing = null;
        });
    }
    // double-clicking the corner: the original size
    corner.addEventListener('dblclick', () => resize(options.size.width, options.size.bodyHeight));
    // arrow keys on the corner: left and right move the far side, up and down the bottom
    corner.addEventListener('keydown', event => {
      const step = {
        ArrowLeft: [-10, 0],
        ArrowRight: [10, 0],
        ArrowUp: [0, -10],
        ArrowDown: [0, 10]
      }[event.key];
      if (!step) return;
      event.preventDefault();
      const r = room();
      resize(
        size.width + Math.min(r.width, step[0] * r.farSide),
        size.bodyHeight + Math.min(r.height, step[1])
      );
    });

    return {
      element,
      body,
      open,
      close,
      isOpen,
      place,
      setTitle: text => {
        titleElement.textContent = text;
      },
      // a title bar button, by name (to disable it)
      button: name => element.querySelector(`[data-name="${name}"]`)
    };
  }
  return { create };
})();
