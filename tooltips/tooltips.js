/* Tooltips: the one thing a host page uses. tooltips.create(options) shows a hint near the
   pointer when it rests on an element that has one, after a delay (at once when another hint
   has just closed), and beside the element when the keyboard reaches one of those that show
   their hint on focus. A hint that changes, or appears, under a resting pointer (an element
   giving one hint for one part of it and another for another) shows anew. It hides on a press,
   a key, scrolling, or the pointer leaving. It shows no hint for a button whose window is open
   (aria-expanded="true"), which it would cover, and none for a finger. It is shown in the browser's top layer (a popover), so it is above modal
   windows too. The browser's own title hints are slow and unreliable after a press, so a
   title attribute can be moved into the hint attribute as it is reached. Like every module it is
   a block: it knows nothing of the page and takes everything as inputs, with no defaults. One
   per page: it listens on the whole document.

   options:
     id             the tooltip element's id
     parent         the element it is put in (it is placed with position: fixed)
     attribute      the attribute holding an element's hint, for example 'data-tooltip'; a line
                    break in a hint starts a new line
     readTitles     true to also show title attributes (moved into attribute when reached)
     noHintsInside  a CSS selector for areas where nothing shows a hint ('' for none)
     hintOnFocus    a CSS selector for elements that show their hint when the keyboard reaches
                    them ('' for none)
     picture        called with (element) as its hint shows: markup for a picture above the hint
                    (an animated SVG, say; the host trusts it), or '' for none; a hint with a
                    picture is as wide as the picture, its text wrapping under it
     above          a CSS selector for elements whose hint shows centered above them, over what
                    is above, rather than near the pointer (below them when there is no room
                    above; '' for none)
     delay          milliseconds the pointer rests before a hint shows
     againWithin    milliseconds after a hint closes during which the next shows at once
     colors         background, text; any CSS colors
     font           the hint's CSS font, for example '500 12px/1.3 system-ui, sans-serif'
   returns:
     element        the tooltip element
     hide()         hides the hint shown, if any
   Every input is required: a missing one is an error naming it.
   Its stylesheet is tooltips/tooltips.css. */
// @ts-check
/** The options (above).
 * @typedef {object} TooltipsOptions
 * @property {string} id
 * @property {Element} parent
 * @property {string} attribute
 * @property {boolean} readTitles
 * @property {string} noHintsInside
 * @property {string} hintOnFocus
 * @property {(element: Element) => string} picture
 * @property {string} above
 * @property {number} delay
 * @property {number} againWithin
 * @property {{ background: string, text: string }} colors
 * @property {string} font */
export const tooltips = (() => {
  // pixels between a hint and the pointer or element, and kept clear of the screen's edges
  const EDGE = 4;
  let created = false;

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('Tooltips need ' + name);
    };
    for (const key of ['id', 'attribute', 'font'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    for (const key of ['noHintsInside', 'hintOnFocus', 'above'])
      if (typeof options[key] !== 'string') needs(key + ", a CSS selector ('' for none)");
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (typeof options.picture !== 'function') needs("picture, a function giving markup or ''");
    if (typeof options.readTitles !== 'boolean') needs('readTitles, true or false');
    for (const key of ['delay', 'againWithin'])
      if (!(options[key] >= 0)) needs(key + ', in milliseconds');
    for (const key of ['background', 'text'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /** @param {TooltipsOptions} options */
  function create(options) {
    if (created) throw new Error('One tooltips per page');
    checkInputs(options);
    created = true;
    const attribute = options.attribute;
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'tooltip';
    element.setAttribute('role', 'tooltip');
    element.hidden = true;
    // a popover, shown in the top layer, above modal windows (<dialog>s) opened before it
    element.popover = 'manual';
    element.style.setProperty('--tooltip-background', options.colors.background);
    element.style.setProperty('--tooltip-text', options.colors.text);
    element.style.font = options.font;
    options.parent.append(element);

    const withHint = '[' + attribute + ']' + (options.readTitles ? ',[title]' : '');
    // a title moved into the hint attribute, so the browser's own hint does not show too
    /** @param {Element} target */
    function takeTitle(target) {
      if (options.readTitles && target instanceof HTMLElement && target.title) {
        target.setAttribute(attribute, target.title);
        target.removeAttribute('title');
      }
    }

    let timer = /** @type {number | undefined} */ (undefined),
      target = /** @type {Element | null} */ (null),
      hiddenAt = 0,
      pointerX = 0,
      pointerY = 0,
      fromKeyboard = false,
      // the hint shown, to tell when the element's hint changes under the pointer
      shownText = '';
    function hide() {
      clearTimeout(timer);
      timer = undefined;
      if (!element.hidden) hiddenAt = Date.now();
      if (element.matches(':popover-open')) element.hidePopover();
      element.hidden = true;
      target = null;
    }
    // near the pointer (below and right, or wherever there is room), or under the element
    /** @param {Element} on */
    function show(on) {
      const text = on.getAttribute(attribute);
      if (!text || !on.isConnected || on.getAttribute('aria-expanded') === 'true') return;
      const picture = options.picture(on);
      element.textContent = text;
      shownText = text;
      if (picture) {
        const place = document.createElement('div');
        place.className = 'tooltipPicture';
        place.innerHTML = picture;
        element.prepend(place);
      }
      element.hidden = false;
      // opened again each time, so it is above a modal window opened since
      if (element.matches(':popover-open')) element.hidePopover();
      element.showPopover();
      const w = element.offsetWidth,
        h = element.offsetHeight;
      /** @type {number} */
      let x;
      /** @type {number} */
      let y;
      if (options.above && on.matches(options.above)) {
        const r = on.getBoundingClientRect();
        x = r.left + r.width / 2 - w / 2;
        y = r.top - h - 6;
        if (y < EDGE) y = r.bottom + 6;
      } else if (fromKeyboard) {
        const r = on.getBoundingClientRect();
        x = r.left + r.width / 2 - w / 2;
        y = r.bottom + 6;
        if (y + h > innerHeight - EDGE) y = r.top - h - 6;
      } else {
        x = pointerX + 12;
        y = pointerY + 20;
        if (y + h > innerHeight - EDGE) y = pointerY - h - 10;
        if (x + w > innerWidth - EDGE) x = pointerX - w - 8;
      }
      element.style.left = Math.max(EDGE, Math.min(innerWidth - w - EDGE, x)) + 'px';
      element.style.top = Math.max(EDGE, Math.min(innerHeight - h - EDGE, y)) + 'px';
    }

    document.addEventListener(
      'pointermove',
      event => {
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (event.pointerType === 'touch' || !(event.target instanceof Element)) return;
        const on = event.target.closest(withHint);
        // a hint that appeared under the pointer, changed while shown, or went
        if (on && on !== target) reach(event);
        else if (on && !element.hidden && on.getAttribute(attribute) !== shownText) show(on);
        else if (!on && target) hide();
      },
      true
    );
    document.addEventListener('pointerover', reach);
    /** @param {PointerEvent} event */
    function reach(event) {
      if (event.pointerType === 'touch') return;
      const on = event.target instanceof Element && event.target.closest(withHint);
      if (!on || (options.noHintsInside && on.closest(options.noHintsInside))) {
        if (target && on !== target) hide();
        return;
      }
      takeTitle(on);
      if (on === target) return;
      hide();
      target = on;
      fromKeyboard = false;
      pointerX = event.clientX;
      pointerY = event.clientY;
      timer = setTimeout(
        () => show(on),
        Date.now() - hiddenAt < options.againWithin ? 0 : options.delay
      );
    }
    document.addEventListener('pointerout', event => {
      if (target && !(event.relatedTarget instanceof Node && target.contains(event.relatedTarget)))
        hide();
    });
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', hide, true);
    addEventListener('scroll', hide, true);
    document.addEventListener('focusin', event => {
      const on = event.target;
      if (
        !options.hintOnFocus ||
        !(on instanceof Element && on.matches(options.hintOnFocus) && on.matches(withHint)) ||
        !on.matches(':focus-visible')
      )
        return;
      takeTitle(on);
      hide();
      target = on;
      fromKeyboard = true;
      show(on);
    });
    document.addEventListener('focusout', hide);

    return { element, hide };
  }
  return { create };
})();
