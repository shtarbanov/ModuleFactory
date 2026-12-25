/* Window beside a button: the one thing a host page uses. windowBeside.create(options) makes a
   window that opens beside a button (to its right, or to its left when there is no room there;
   below it when there is room on neither side, as on a phone) or below it (going right from the
   button, or left when there is no room), with an arrow aiming at the button, a title bar of the
   host's buttons, a body the host fills, and areas on its far side (away from the arrow), its
   bottom and the corner between them that resize it. Beside a button in another window beside a
   button (a row in it, say), it sits beside that window, its arrow still aiming at the button.
   While it is open, detached too, its button (beside something that is not one, such as a row,
   the first button in it) has aria-expanded true, so a screen reader can tell and the page need
   not show its hint over the window; then it has again what it had before.
   A press outside it closes it. It takes no keys itself: the host hands them to it (keydown(),
   from a keyRouter's onKey, say): Escape closes it. Tab and Shift+Tab, anywhere on
   the page, the host hands to windowBeside.tab(event): they go through each open window as if it
   sat right after its button, in one order both ways. It can take the focus (tabindex -1, with no outline: its frame
   shows when it is active). Each time it opens, it has its
   original size again (unless it remembers: remember). With a detach button in its title bar (buttons) a person can
   detach it, with that button or by dragging the title bar over 4 pixels, when it follows the
   pointer; the host can too (detach()). It then loses its arrow, stays where
   it is however its button moves, or with no button at all, is moved by dragging its title bar,
   is resized from any edge or corner (a double-click on a corner: its original size, the corner
   across from it staying put), and stays open on a press outside it, until it is closed or
   attached again; it opens attached (unless it remembers being detached). Opening it or a press in it
   brings it in front of the page's other windows. The host says which window is active (the one
   the page's keys go to: setActive), from the presses it is told of (onPress): an active
   window's frame is in its accent color. Like every module it is a block: it knows nothing of
   the page and takes everything as inputs, with no defaults. A page can have any number of them.

   options:
     id            the window element's id
     parent        the element it is put in (it is placed with position: fixed)
     placement     'side' (beside the button; under it when neither side has room) or 'below'
                   (under it)
     coverWidth    the screen width, in pixels, at or under which it opens over the page instead
                   (on a phone, say): filling the screen but a small margin around it, with no
                   arrow and nothing to resize it; null for never
     title         its title, at the left of its title bar (setTitle() changes it); it names the
                   window for screen readers even when it is not shown
     showTitle     true to show the title, false for none: the title bar's buttons then float in
                   the top right corner, over the body
     buttons       the title bar's buttons, left to right: [{ name, label, icon, hint, onClick }],
                   icon SVG markup, hint the text shown on hovering (in hintAttribute).
                   One of them may be a detach button, { name, detach, attach }: each
                   { label, icon, hint }, its look while the window is beside its button
                   (pressing it detaches the window) and while it is detached (pressing it
                   attaches it); the window keeps it looking right
     hintAttribute the attribute that holds hints: 'title', or the page's own ('data-tooltip')
     resizeLabel   the corner's accessible name
     resizeHint    the corner's hint
     size          { width, bodyHeight } in pixels as it opens; width 'content' for a window just
                   as wide as what is in it needs (measured each time it opens), bodyHeight
                   'content' for a body as tall as what is in it (up to the screen, then scrolling)
                   until the window is resized
     minSize       { width, bodyHeight }, the least the window is resized to, in pixels; width
                   'content' for no narrower than what is in it needs
     colors        surface, line, text, mutedText, hover (a hovered button's background), accent
                   (focus outlines, and an active window's frame), shadow (a CSS box-shadow); any
                   CSS colors
     titleFont     the title's CSS font, for example "600 14px system-ui, sans-serif"
     onResize({ width, bodyHeight, fitsContent })  each time its size changes (on opening too):
                   the host sizes what is in the body to bodyHeight; fitsContent is true while the
                   body is as tall as what is in it (size.bodyHeight 'content', until resized),
                   when the window sizes its body itself
     onClose()     after it closes
     onPress(event)  on a press anywhere in the window (its title bar and buttons too), as it
                   begins, before what is pressed answers it (the host makes the window active)
     staysOpenFor(event)  true for a press outside the window that leaves it open (a press on the
                   button it is beside always does)
     remember      optional, the only option that is: left out, the window opens beside its button
                   at its original size each time. { place, onChange }: it opens as a person last
                   left it, detached where it was put, at the size it was given (smaller while the
                   screen has no room for it); a double-click on a corner still gives its original
                   size. place is where it starts, { left, top, width, bodyHeight } in pixels as
                   onChange gave it (left and top null for beside its button, width or bodyHeight
                   null for its original one), or null for none; onChange(place) is called each
                   time a person moved, resized, detached or attached it (not when the host did),
                   for the host to keep the place past the page's closing, if it wants
   returns:
     element       the window element
     body          its body, which the host fills
     open(buttonNow)  opens it, at its original size (or as remembered), beside the element buttonNow() returns
                   (asked again each time it is placed: null closes it)
     close()       closes it (then onClose is called)
     isOpen()      whether it is open
     place()       places it again beside its button, after the page around it moved (a
                   detached window only stays on the screen)
     detach()      detaches it, where it is (see above)
     attach()      puts a detached window back beside its button, closing it if there is none
     isDetached()  whether it is detached
     setActive(active)  makes it the active window (true: its frame in the accent color) or not
                   (false: its usual frame)
     isActive()    whether it is active
     setTitle(text)  changes its title
     button(name)  one of its title bar buttons, by name (to disable it)
     keydown(event)  a key pressed while it has the keys: whether it used it (then its default is
                   prevented). Escape closes one window, the last opened after it of those beside
                   their buttons (one opened from a row in it), else this one, the focus going
                   back to its button if the focus was in it
   windowBeside.tab(event), for every Tab and Shift+Tab with the focus in the page (none held
   with Ctrl, Alt or Meta): moves the focus on in the page's Tab order, with each open window
   beside a button right after the last control in what it is beside (the button, or a row
   holding one), and says whether it did (then the key's default is prevented). One with no
   button stays where it is on the page. Past the order's ends the browser's own Tab leaves
   the page, unless the page has more that way (the windows, last on the page): then it goes
   round to the other end.
   Every input but remember is required: a missing one is an error naming it.
   Its stylesheet is windowBeside/windowBeside.css. */
// @ts-check
/** The options (above).
 * @typedef {object} WindowBesideOptions
 * @property {string} id
 * @property {Element} parent
 * @property {'side' | 'below'} placement
 * @property {number | null} coverWidth
 * @property {string} title
 * @property {boolean} showTitle
 * @property {(WindowBesideButton | WindowBesideDetachButton)[]} buttons
 * @property {string} hintAttribute
 * @property {string} resizeLabel
 * @property {string} resizeHint
 * @property {{ width: number | 'content', bodyHeight: number | 'content' }} size
 * @property {{ width: number | 'content', bodyHeight: number }} minSize
 * @property {{ surface: string, line: string, text: string, mutedText: string, hover: string, accent: string, shadow: string }} colors
 * @property {string} titleFont
 * @property {(size: WindowBesideSize & { fitsContent: boolean }) => void} onResize
 * @property {() => void} onClose
 * @property {(event: PointerEvent) => void} onPress
 * @property {(event: PointerEvent) => boolean} staysOpenFor
 * @property {{ place: WindowBesidePlace | null, onChange: (place: WindowBesidePlace) => void }} [remember] */
/** A title bar button (options.buttons).
 * @typedef {{ name: string, label: string, icon: string, hint: string, onClick: (event: MouseEvent) => void }} WindowBesideButton */
/** How a title bar button looks.
 * @typedef {{ label: string, icon: string, hint: string }} WindowBesideButtonLook */
/** The title bar button that detaches the window and attaches it again (options.buttons).
 * @typedef {{ name: string, detach: WindowBesideButtonLook, attach: WindowBesideButtonLook }} WindowBesideDetachButton */
/** A window's size in pixels.
 * @typedef {{ width: number, bodyHeight: number }} WindowBesideSize */
/** Where a person put a window and the size they gave it, null for what they did not change
 * (options.remember).
 * @typedef {{ left: number | null, top: number | null, width: number | null, bodyHeight: number | null }} WindowBesidePlace */
/** Which way a resize handle moves the window's edges (edgesMovedBy).
 * @typedef {{ x: number, y: number }} WindowBesideEdges */
export const windowBeside = (() => {
  // pixels between the window and the button, and kept clear around the screen's edges
  const GAP = 12,
    EDGE = 8,
    // pixels from the arrow to the near end of the window's side (or top, below a button)
    ARROW = 28,
    // pixels a title bar is dragged before the drag detaches the window (a click does not)
    DRAG_DETACH_PIXELS = 4;
  // every open window of the page, the one opened last at the end; and how each closes on Escape
  const openOrder = /** @type {HTMLElement[]} */ ([]),
    escapeClosers = /** @type {WeakMap<HTMLElement, () => void>} */ (new WeakMap()),
    // each window's button now (null: none)
    anchors = /** @type {WeakMap<HTMLElement, () => Element | null>} */ (new WeakMap());
  // the page's window opened or pressed in last, in front of the others (class windowBesideFront)
  let front = /** @type {HTMLElement | null} */ (null);
  const forget = (/** @type {HTMLElement} */ element) => {
    const i = openOrder.indexOf(element);
    if (i >= 0) openOrder.splice(i, 1);
  };
  // a title bar button, its look given after (showButton)
  const button = (/** @type {{ name: string }} */ b) =>
    '<button class="windowBesideButton" data-name="' + b.name + '"></button>';
  /** @param {WindowBesideButton | WindowBesideDetachButton} b @returns {b is WindowBesideDetachButton} */
  const isDetachButton = b => 'detach' in b;
  // what Tab goes through in `within`, in order: shown, enabled, with no negative tabindex
  const tabbables = (/** @type {Element} */ within) =>
    /** @type {HTMLElement[]} */ ([
      ...within.querySelectorAll(
        'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable="true"]'
      )
    ]).filter(
      e =>
        e.tabIndex >= 0 &&
        !(/** @type {HTMLButtonElement} */ (e).disabled) &&
        !e.closest('[inert]') &&
        e.getClientRects().length > 0
    );
  const resizeArea = (/** @type {string} */ which) =>
    '<span class="windowBesideResize" data-resize="' + which + '" aria-hidden="true"></span>';

  /* Every input but remember is required: a missing one is an error naming it. */
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A window beside a button needs ' + name);
    };
    for (const key of ['id', 'title', 'hintAttribute', 'resizeLabel', 'resizeHint', 'titleFont'])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    if (typeof options.showTitle !== 'boolean') needs('showTitle, true or false');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (options.placement !== 'side' && options.placement !== 'below')
      needs("placement, 'side' or 'below'");
    if (options.coverWidth !== null && !(options.coverWidth > 0))
      needs('coverWidth, in pixels, or null');
    if (!Array.isArray(options.buttons)) needs('buttons, a list');
    const hasLook = (/** @type {any} */ look) =>
      !!look && ['label', 'icon', 'hint'].every(key => typeof look[key] === 'string');
    for (const b of options.buttons) {
      if (typeof b.name !== 'string') needs('buttons with a name');
      if (isDetachButton(b)) {
        if (!hasLook(b.detach) || !hasLook(b.attach))
          needs('a detach button with detach and attach, each with label, icon and hint');
      } else if (!hasLook(b) || typeof b.onClick !== 'function')
        needs('buttons with name, label, icon, hint and onClick');
    }
    if (options.buttons.filter(isDetachButton).length > 1) needs('one detach button at most');
    for (const key of ['size', 'minSize'])
      for (const part of ['width', 'bodyHeight'])
        if (
          !(options[key] && options[key][part] > 0) &&
          !(
            options[key] &&
            options[key][part] === 'content' &&
            (key === 'size' || part === 'width')
          )
        )
          needs(
            key +
              '.' +
              part +
              ", in pixels ('content' for size.width, size.bodyHeight or minSize.width)"
          );
    for (const key of ['surface', 'line', 'text', 'mutedText', 'hover', 'accent', 'shadow'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['onResize', 'onClose', 'onPress', 'staysOpenFor'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
    const { remember } = options;
    if (remember === undefined) return;
    if (!remember || typeof remember.onChange !== 'function')
      needs('remember.onChange, a function (or no remember)');
    if (
      remember.place !== null &&
      !(
        remember.place &&
        ['left', 'top', 'width', 'bodyHeight'].every(
          key => remember.place[key] === null || Number.isFinite(remember.place[key])
        )
      )
    )
      needs('remember.place, with left, top, width and bodyHeight each a number or null, or null');
  }

  /** @param {WindowBesideOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    const fitsContent = options.size.bodyHeight === 'content',
      detachButton = options.buttons.find(isDetachButton);
    element.className =
      'windowBeside' +
      (fitsContent ? ' windowBesideFitsContent' : '') +
      (detachButton ? ' windowBesideDragDetach' : '') +
      (options.showTitle ? '' : ' windowBesideNoTitle');
    element.hidden = true;
    element.setAttribute('role', 'dialog');
    // taking the focus when it opens, as a keyRouter gives it, so Tab goes on in it
    element.tabIndex = -1;
    element.innerHTML =
      '<div class="windowBesideHead"><h4 class="windowBesideTitle"></h4>' +
      options.buttons.map(button).join('') +
      '</div><div class="windowBesideBody"></div>' +
      resizeArea('side') +
      resizeArea('bottom') +
      // a detached window's other edges and corners
      ['left', 'top', 'topLeft', 'topRight', 'bottomLeft'].map(resizeArea).join('') +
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
    // the window's parts, each made just above
    const part = (/** @type {string} */ selector) =>
      /** @type {HTMLElement} */ (element.querySelector(selector));
    const titleElement = part('.windowBesideTitle'),
      body = part('.windowBesideBody'),
      corner = part('[data-resize=corner]');
    titleElement.id = options.id + 'Title';
    element.setAttribute('aria-labelledby', titleElement.id);
    titleElement.textContent = options.title;
    titleElement.hidden = !options.showTitle; // still the window's name
    corner.setAttribute('aria-label', options.resizeLabel);
    corner.setAttribute(options.hintAttribute, options.resizeHint);
    const buttonNamed = (/** @type {string} */ name) => part(`[data-name="${name}"]`);
    /** @param {string} name @param {WindowBesideButtonLook} look */
    function showButton(name, look) {
      const made = buttonNamed(name);
      made.innerHTML = look.icon;
      made.setAttribute('aria-label', look.label);
      made.setAttribute(options.hintAttribute, look.hint);
    }
    for (const b of options.buttons)
      if (isDetachButton(b)) {
        showButton(b.name, b.detach);
        buttonNamed(b.name).addEventListener('click', () => {
          if (detached) attach();
          else detach();
          keepPlace();
        });
      } else {
        showButton(b.name, b);
        buttonNamed(b.name).addEventListener('click', b.onClick);
      }
    options.parent.append(element);

    let anchor = /** @type {() => Element | null} */ (() => null),
      // measured each time it opens (resize)
      size = /** @type {WindowBesideSize} */ ({ width: 0, bodyHeight: 0 }),
      detached = false,
      // over the page (coverWidth), the last time it was placed
      covering = false,
      // how a person last left it (options.remember; null: as it was made)
      kept = /** @type {WindowBesidePlace | null} */ (options.remember?.place ?? null),
      // the button marked as open, and its aria-expanded before (null: none)
      marked = /** @type {{ button: Element, before: string | null } | null} */ (null);
    const isOpen = () => !element.hidden;
    const coversPage = () => options.coverWidth !== null && innerWidth <= options.coverWidth;

    /* Marks the button the window is beside now as open (aria-expanded), and no other: none when
       it is closed or there is none. */
    function markButton() {
      const beside = isOpen() ? anchor() : null,
        opener =
          beside &&
          (beside.matches('button, [role=button]') ? beside : beside.querySelector('button'));
      if (marked && marked.button !== opener) {
        if (marked.before === null) marked.button.removeAttribute('aria-expanded');
        else marked.button.setAttribute('aria-expanded', marked.before);
        marked = null;
      }
      if (!opener) return;
      if (!marked) marked = { button: opener, before: opener.getAttribute('aria-expanded') };
      opener.setAttribute('aria-expanded', 'true');
    }
    /* Beside the button (or below it), kept on the screen, with its arrow (--windowBeside-arrow-y,
       or -x below a button) aiming at the button's middle. A window on the left stays there while
       it fits, so resizing it does not make it jump. Closes when there is no button to be
       beside. */
    function place() {
      if (!isOpen()) return;
      markButton();
      if (detached) return keepOnScreen();
      const b = anchor();
      if (!b) return close();
      if (coversPage()) return cover();
      // over the page no more (the screen turned, say): its original size again, then placed
      if (covering) {
        covering = false;
        element.classList.remove('windowBesideCover');
        body.style.height = body.style.maxHeight = '';
        return restore();
      }
      limitBody(EDGE);
      const r = b.getBoundingClientRect(),
        // the window the button is in, if any: beside it, the window goes outside that one
        outer = b.closest('.windowBeside'),
        o = outer && outer !== element ? outer.getBoundingClientRect() : r,
        w = element.offsetWidth,
        h = element.offsetHeight,
        wasFlipped = element.classList.contains('flip');
      let left, top;
      /** @type {[string, number]} */
      let arrow;
      // beside it when one side has room, else below it
      const below =
        options.placement === 'below' ||
        (o.right + GAP + w > innerWidth - EDGE && o.left - w - GAP < EDGE);
      element.classList.toggle('windowBesideBelow', below);
      if (below) {
        // going right from the button's middle, or left from it (flip)
        const mid = r.left + r.width / 2,
          fitsRight = mid - ARROW + w <= innerWidth - EDGE,
          fitsLeft = mid + ARROW - w >= EDGE,
          flip = wasFlipped ? fitsLeft || !fitsRight : !fitsRight;
        left = flip ? Math.min(innerWidth - EDGE, mid + ARROW) - w : mid - ARROW;
        left = Math.max(EDGE, Math.min(innerWidth - w - EDGE, left));
        top = r.bottom + GAP;
        limitBody(top);
        arrow = ['--windowBeside-arrow-x', mid - left];
        element.classList.toggle('flip', flip);
      } else {
        const fitsRight = o.right + GAP + w <= innerWidth - EDGE,
          fitsLeft = o.left - w - GAP >= EDGE,
          flip = wasFlipped ? fitsLeft || !fitsRight : !fitsRight,
          mid = r.top + r.height / 2;
        left = flip ? Math.max(EDGE, o.left - w - GAP) : o.right + GAP;
        top = Math.max(EDGE, Math.min(innerHeight - h - EDGE, mid - ARROW));
        arrow = ['--windowBeside-arrow-y', mid - top];
        element.classList.toggle('flip', flip);
      }
      element.style.left = left + 'px';
      element.style.top = top + 'px';
      element.style.setProperty(arrow[0], arrow[1] + 'px');
    }
    /* Over the page: the screen but EDGE around it, its body taking the height its title bar
       leaves, told to the host as a size. */
    function cover() {
      covering = true;
      element.classList.add('windowBesideCover');
      element.classList.remove('flip', 'windowBesideBelow');
      element.style.left = EDGE + 'px';
      element.style.top = EDGE + 'px';
      element.style.width = innerWidth - 2 * EDGE + 'px';
      body.style.maxHeight = 'none';
      const around = element.offsetHeight - body.offsetHeight,
        bodyHeight = Math.max(0, innerHeight - 2 * EDGE - around);
      body.style.height = bodyHeight + 'px';
      size = { width: innerWidth - 2 * EDGE, bodyHeight };
      options.onResize({ ...size, fitsContent: false });
    }
    /* A body as tall as what is in it ends EDGE above the screen's bottom with the window's top
       at `top`, then scrolls. */
    /** @param {number} top */
    function limitBody(top) {
      if (!fitsContent) return;
      const around = element.offsetHeight - body.offsetHeight;
      body.style.maxHeight = Math.max(0, innerHeight - EDGE - top - around) + 'px';
    }
    // a detached window: wholly on the screen where it fits, its title bar always
    function keepOnScreen() {
      limitBody(EDGE);
      const w = element.offsetWidth,
        h = element.offsetHeight;
      element.style.left =
        Math.max(EDGE, Math.min(innerWidth - w - EDGE, element.offsetLeft)) + 'px';
      element.style.top =
        Math.max(EDGE, Math.min(innerHeight - h - EDGE, element.offsetTop)) + 'px';
    }
    /* Detached or not (beside its button): its detach button shows what pressing it does. */
    /** @param {boolean} now */
    function setDetached(now) {
      detached = now;
      element.classList.toggle('windowBesideDetached', now);
      if (detachButton)
        showButton(detachButton.name, now ? detachButton.attach : detachButton.detach);
    }
    function detach() {
      if (!isOpen() || detached) return;
      // no arrow, and it grows to the right and down
      element.classList.remove('flip', 'windowBesideBelow');
      setDetached(true);
      keepOnScreen();
    }
    function attach() {
      if (!detached) return;
      setDetached(false);
      place();
    }
    /* The body's height: with bodyHeight 'content', as tall as what is in it ('content') until
       the window is made taller or shorter, then the height given. */
    /** @param {number | 'content'} bodyHeight */
    function setBodyHeight(bodyHeight) {
      if (fitsContent) body.style.height = bodyHeight === 'content' ? '' : bodyHeight + 'px';
    }
    const isFittingContent = () => fitsContent && !body.style.height;
    // a body that fits its content, measured in whole pixels rounded up, so that fixing the body
    // at that height leaves nothing to scroll
    const contentHeight = () => Math.ceil(body.getBoundingClientRect().height);
    // the size now, with a body that fits its content measured (what is in it may have changed)
    function sizeNow() {
      if (isFittingContent()) size.bodyHeight = contentHeight();
      return { ...size };
    }
    // the width what is in it needs, in whole pixels rounded up
    function contentWidth() {
      element.style.width = 'max-content';
      return Math.ceil(element.getBoundingClientRect().width);
    }
    /** @param {number | 'content'} width @param {number | 'content'} bodyHeight */
    function resize(width, bodyHeight) {
      const least = options.minSize.width === 'content' ? contentWidth() : options.minSize.width,
        newWidth = Math.max(least, width === 'content' ? contentWidth() : Math.floor(width));
      element.style.width = newWidth + 'px';
      if (bodyHeight === 'content') {
        setBodyHeight('content');
        size = { width: newWidth, bodyHeight: contentHeight() };
      } else {
        size = {
          width: newWidth,
          bodyHeight: Math.max(options.minSize.bodyHeight, Math.floor(bodyHeight))
        };
        setBodyHeight(size.bodyHeight);
      }
      options.onResize({ ...size, fitsContent: isFittingContent() });
      place();
    }
    /* Remembered (options.remember): how a person has just left it, `sized` the size they gave it,
       if they did (null: its original one); told to the host. */
    /** @param {{ width: number | null, bodyHeight: number | null }} [sized] */
    function keepPlace(sized) {
      if (!options.remember || !isOpen()) return;
      kept = {
        left: detached ? element.offsetLeft : null,
        top: detached ? element.offsetTop : null,
        width: sized ? sized.width : (kept?.width ?? null),
        bodyHeight: sized ? sized.bodyHeight : (kept?.bodyHeight ?? null)
      };
      options.remember.onChange({ ...kept });
    }
    const keepSize = () =>
      keepPlace({ width: size.width, bodyHeight: isFittingContent() ? null : size.bodyHeight });
    /* At its original size, beside its button; or as it was last left, no larger than the
       screen. */
    function restore() {
      const { left = null, top = null, width = null, bodyHeight = null } = kept || {};
      resize(
        width === null ? options.size.width : Math.min(width, innerWidth - 2 * EDGE),
        bodyHeight === null ? options.size.bodyHeight : bodyHeight
      );
      if (!isOpen() || covering) return;
      const over = element.offsetHeight - (innerHeight - 2 * EDGE);
      if (bodyHeight !== null && over > 0) resize(size.width, size.bodyHeight - over);
      if (left === null || top === null) return;
      detach();
      element.style.left = left + 'px';
      element.style.top = top + 'px';
      keepOnScreen();
    }
    /* Opens beside the element that buttonNow() returns (asked again each time it is placed:
       null closes it), at its original size, on the right if it fits; or as remembered. */
    /** @param {() => Element | null} buttonNow */
    function open(buttonNow) {
      anchor = buttonNow;
      // open and detached already: it stays as it is, where it is
      if (isOpen() && detached) return markButton();
      element.classList.remove('flip');
      element.hidden = false;
      forget(element);
      openOrder.push(element);
      toFront();
      restore();
    }
    function close() {
      if (!isOpen()) return;
      element.hidden = true;
      forget(element);
      setDetached(false);
      markButton();
      options.onClose();
    }

    /* In front of the page's other windows, until another is opened or pressed in. */
    function toFront() {
      if (front === element) return;
      if (front) front.classList.remove('windowBesideFront');
      front = element;
      element.classList.add('windowBesideFront');
    }
    /* A press in it brings it in front and is told to the host, as it begins (captured, before
       what is pressed). */
    element.addEventListener(
      'pointerdown',
      event => {
        toFront();
        options.onPress(event);
      },
      true
    );
    /* Active (the host's): its frame in the accent color. */
    /** @param {boolean} active */
    function setActive(active) {
      element.classList.toggle('windowBesideActive', active);
    }

    /* A press outside closes it. Whether the press was inside is read from the event's path, kept
       as it was when the press began: what is pressed may redraw, and so leave the window. */
    document.addEventListener('pointerdown', event => {
      if (!isOpen() || detached || event.composedPath().includes(element)) return;
      const b = anchor();
      if (
        (b && event.target instanceof Node && b.contains(event.target)) ||
        options.staysOpenFor(event)
      )
        return;
      close();
    });
    /* Closed by an Escape (escape(), here or from a window it was opened from): the focus goes
       back to its button if the focus was in it. */
    anchors.set(element, () => anchor());
    escapeClosers.set(element, () => {
      const focusInside = element.contains(document.activeElement),
        b = anchor();
      close();
      if (focusInside && b instanceof HTMLElement) b.focus();
    });
    /* Escape while it has the keys: of the windows beside their buttons opened after it, the last
       closes; with none, this one. */
    function escape() {
      const at = openOrder.indexOf(element),
        closing =
          openOrder.slice(at + 1).findLast(w => !w.classList.contains('windowBesideDetached')) ||
          element;
      escapeClosers.get(closing)?.();
    }
    /* A key pressed while it has the keys (above): whether it was used. */
    /** @param {KeyboardEvent} event */
    function keydown(event) {
      if (!isOpen()) return false;
      if (event.key === 'Escape') {
        event.preventDefault();
        escape();
        return true;
      }
      return false;
    }
    addEventListener('resize', place);

    /* Dragging a detached window's title bar (not its buttons) moves it, kept on the screen. With a
       detach button, dragging an attached one over DRAG_DETACH_PIXELS detaches it first. */
    const head = part('.windowBesideHead');
    /** @type {{ x: number, y: number, startX: number, startY: number, wasDetached: boolean } | null} */
    let moving = null;
    head.addEventListener('pointerdown', event => {
      if (
        event.button !== 0 ||
        /** @type {Element} (a press in the title bar) */ (event.target).closest('button')
      )
        return;
      if (!detached && !detachButton) return;
      event.preventDefault();
      head.setPointerCapture(event.pointerId);
      moving = {
        x: event.clientX - element.offsetLeft,
        y: event.clientY - element.offsetTop,
        startX: event.clientX,
        startY: event.clientY,
        wasDetached: detached
      };
    });
    head.addEventListener('pointermove', event => {
      if (!moving) return;
      if (!detached) {
        if (
          Math.hypot(event.clientX - moving.startX, event.clientY - moving.startY) <=
          DRAG_DETACH_PIXELS
        )
          return;
        detach();
      }
      element.style.left = event.clientX - moving.x + 'px';
      element.style.top = event.clientY - moving.y + 'px';
      keepOnScreen();
    });
    for (const type of ['pointerup', 'pointercancel'])
      head.addEventListener(type, () => {
        const m = moving;
        moving = null;
        // (not a press that moved nothing)
        if (
          m &&
          (detached !== m.wasDetached ||
            element.offsetLeft !== m.startX - m.x ||
            element.offsetTop !== m.startY - m.y)
        )
          keepPlace();
      });

    /* ---- resizing ----
       The side with the arrow stays beside the button, so the far side follows the pointer, as do
       the bottom and the corner. A detached window has no arrow: every edge and corner follows the
       pointer, the opposite ones staying put. While dragging, the window stays on the screen and
       on its side. */
    // how far each edge can go out, staying on the screen
    function room() {
      const box = element.getBoundingClientRect();
      return {
        left: box.left - EDGE,
        right: innerWidth - EDGE - box.right,
        top: box.top - EDGE,
        bottom: innerHeight - EDGE - box.bottom
      };
    }
    // the side away from the button: 1 the right, -1 the left (on the button's left, class flip)
    const farSide = () => (element.classList.contains('flip') ? -1 : 1);
    // which way a handle moves the window's edges: x -1 its left, 1 its right; y -1 its top, 1 its
    // bottom
    /** @param {string} name @returns {WindowBesideEdges} */
    function edgesMovedBy(name) {
      const far = farSide();
      /** @type {Record<string, WindowBesideEdges>} */
      const edges = {
        side: { x: far, y: 0 },
        bottom: { x: 0, y: 1 },
        corner: { x: far, y: 1 },
        left: { x: -1, y: 0 },
        top: { x: 0, y: -1 },
        topLeft: { x: -1, y: -1 },
        topRight: { x: 1, y: -1 },
        bottomLeft: { x: -1, y: 1 }
      };
      return edges[name];
    }
    /** @type {{ handle: HTMLElement, edges: WindowBesideEdges, x: number, y: number, left: number, top: number, size: WindowBesideSize, room: ReturnType<typeof room>, keepsContentHeight: boolean } | null} */
    let resizing = null;
    // the handle's name, from data-resize (each handle has one)
    const handleName = (/** @type {HTMLElement} */ handle) =>
      /** @type {string} */ (handle.dataset.resize);
    for (const handle of /** @type {NodeListOf<HTMLElement>} */ (
      element.querySelectorAll('[data-resize]')
    )) {
      handle.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const edges = edgesMovedBy(handleName(handle));
        resizing = {
          handle,
          edges,
          x: event.clientX,
          y: event.clientY,
          left: element.offsetLeft,
          top: element.offsetTop,
          size: sizeNow(),
          room: room(),
          // only wider or narrower: a body that fits its content goes on fitting it
          keepsContentHeight: edges.y === 0 && isFittingContent()
        };
      });
      handle.addEventListener('pointermove', event => {
        const r = resizing;
        if (!r || r.handle !== handle) return;
        const { x, y } = r.edges,
          outward = x ? Math.min(x < 0 ? r.room.left : r.room.right, (event.clientX - r.x) * x) : 0,
          downward = y
            ? Math.min(y < 0 ? r.room.top : r.room.bottom, (event.clientY - r.y) * y)
            : 0;
        resize(
          r.size.width + outward,
          r.keepsContentHeight ? 'content' : r.size.bodyHeight + downward
        );
        // the left or top edge moved: the right or bottom one stays where it was
        if (x < 0) element.style.left = r.left + r.size.width - size.width + 'px';
        if (y < 0) element.style.top = r.top + r.size.bodyHeight - size.bodyHeight + 'px';
      });
      for (const type of ['pointerup', 'pointercancel'])
        handle.addEventListener(type, () => {
          const r = resizing;
          resizing = null;
          if (r && (size.width !== r.size.width || size.bodyHeight !== r.size.bodyHeight))
            keepSize();
        });
    }
    // double-clicking a corner: the original size, the corner across from it staying where it was
    for (const handle of /** @type {NodeListOf<HTMLElement>} */ (
      element.querySelectorAll(
        '[data-resize=corner], [data-resize=topLeft], [data-resize=topRight], [data-resize=bottomLeft]'
      )
    ))
      handle.addEventListener('dblclick', () => {
        const { x, y } = edgesMovedBy(handleName(handle)),
          { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = element;
        resize(options.size.width, options.size.bodyHeight);
        // measured as it now is: a body fitting its content only settles once the host has
        // sized what is in it (onResize)
        if (x < 0) element.style.left = left + width - element.offsetWidth + 'px';
        if (y < 0) element.style.top = top + height - element.offsetHeight + 'px';
        keepPlace({ width: null, bodyHeight: null });
      });
    // arrow keys on the corner: left and right move the far side, up and down the bottom
    corner.addEventListener('keydown', event => {
      /** @type {Record<string, [number, number] | undefined>} */
      const steps = {
        ArrowLeft: [-10, 0],
        ArrowRight: [10, 0],
        ArrowUp: [0, -10],
        ArrowDown: [0, 10]
      };
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      const r = room(),
        far = farSide(),
        keepsContentHeight = step[1] === 0 && isFittingContent(),
        now = sizeNow();
      resize(
        now.width + Math.min(far < 0 ? r.left : r.right, step[0] * far),
        keepsContentHeight ? 'content' : now.bodyHeight + Math.min(r.bottom, step[1])
      );
      keepSize();
    });

    return {
      element,
      body,
      open,
      close,
      isOpen,
      keydown,
      place,
      detach,
      attach,
      isDetached: () => detached,
      setActive,
      isActive: () => element.classList.contains('windowBesideActive'),
      setTitle: (/** @type {string} */ text) => {
        titleElement.textContent = text;
      },
      // a title bar button, by name (to disable it)
      button: (/** @type {string} */ name) =>
        /** @type {HTMLButtonElement | null} */ (element.querySelector(`[data-name="${name}"]`))
    };
  }
  /* The page's Tab order, with each open window beside a button (one with no button stays
     where it is on the page) right after that button: after the last control in what it is
     beside (the button, or a row holding one), before what follows it. */
  function tabOrder() {
    /** @type {Map<HTMLElement, Element>} */
    const besideNow = new Map();
    for (const w of openOrder) {
      const b = anchors.get(w)?.();
      if (b && b.isConnected && b.getClientRects().length && !w.contains(b)) besideNow.set(w, b);
    }
    // the window beside a button that holds `e` (itself, for a window), else null (the page)
    const groupOf = (/** @type {Element} */ e) => {
      const w = openOrder.find(open => open.contains(e));
      return w && besideNow.has(w) ? w : null;
    };
    const order = tabbables(document.body).filter(e => !groupOf(e));
    /* Where Tab goes on from `e` in the order: after the last control in its group that is
       `e`, in it or before it on the page; a window: at its first control. */
    const pointAfter = (/** @type {Element} */ e) => {
      const group = groupOf(e);
      if (group === e) {
        const first = order.findIndex(o => e.contains(o));
        return first < 0 ? order.length : first;
      }
      let at = -1;
      order.forEach((o, i) => {
        if (
          groupOf(o) === group &&
          (o === e ||
            e.contains(o) ||
            Boolean(o.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING))
        )
          at = i;
      });
      if (at >= 0) return at + 1;
      const first = order.findIndex(o => groupOf(o) === group);
      return first < 0 ? order.length : first;
    };
    // in the order they opened: a window beside a row of another one goes in after that one
    for (const [w, b] of besideNow) {
      const inside = tabbables(w);
      order.splice(pointAfter(b), 0, ...(inside.length ? inside : [w]));
    }
    return { order, pointAfter };
  }
  /* Tab or Shift+Tab (no other key held) with the focus in the page: the focus goes on in the
     page's Tab order (tabOrder()), past its ends to its other end while a window beside a button
     is open (as the page's own order would go into the windows there); whether it moved it. */
  /** @param {KeyboardEvent} event */
  function tab(event) {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return false;
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || focused === document.body) return false;
    const { order, pointAfter } = tabOrder();
    if (!order.length) return false;
    const at = order.indexOf(focused),
      step = event.shiftKey ? -1 : 1,
      next = at >= 0 ? at + step : pointAfter(focused) + (event.shiftKey ? -1 : 0);
    let to = order[next];
    if (!to) {
      // past an end: the browser's own Tab leaves the page, unless the page's order (windows
      // last) has more that way; then round to the other end
      const all = tabbables(document.body),
        i = all.indexOf(focused);
      if (i < 0 || !all[i + step]) return false;
      to = /** @type {HTMLElement} */ (order.at(event.shiftKey ? -1 : 0));
    }
    event.preventDefault();
    to.focus();
    return true;
  }

  return { create, tab };
})();
