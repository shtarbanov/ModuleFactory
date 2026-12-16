/* Toast message: the one thing a host page uses. toastMessage.create(options) makes a short
   message near the top of the page, centered, with no buttons: show(text, duration) shows it for
   that long (the host can give a long message more time), then it fades out; showing another replaces it and starts the time again. It is announced to
   screen readers (role="status") and never takes a press. For anything a person must answer or
   read at length, use a window instead. Like every module it is a block: it knows nothing of the
   page and takes everything as inputs, with no defaults.

   options:
     id         the message element's id
     parent     the element it is put in (it is placed with position: fixed)
     top        pixels from the top of the window to the message
     fadeTime   milliseconds the fade takes
     colors     background, text, shadow; any CSS colors
     font       the message's CSS font, for example '13.5px/1.45 system-ui, sans-serif'
   returns:
     element    the message element
     show(text, duration)  shows text for duration milliseconds, then fades it out; another
                replaces it (a duration that is not a number of at least 0 is an error)
     hide()     fades out the message shown
   Every input is required: a missing one is an error naming it.
   Its stylesheet is toastMessage/toastMessage.css. */
// @ts-check
/** The options (above).
 * @typedef {object} ToastMessageOptions
 * @property {string} id
 * @property {Element} parent
 * @property {number} top
 * @property {number} fadeTime
 * @property {{ background: string, text: string, shadow: string }} colors
 * @property {string} font */
export const toastMessage = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A toast message needs ' + name);
    };
    for (const key of ['id', 'font'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!(options.top >= 0)) needs('top, in pixels');
    if (!(options.fadeTime >= 0)) needs('fadeTime, in milliseconds');
    for (const key of ['background', 'text', 'shadow'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /** @param {ToastMessageOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'toastMessage';
    element.setAttribute('role', 'status');
    element.setAttribute('aria-live', 'polite');
    element.hidden = true;
    for (const [name, value] of Object.entries({
      background: options.colors.background,
      text: options.colors.text,
      shadow: options.colors.shadow,
      top: options.top + 'px',
      'fade-time': options.fadeTime + 'ms'
    }))
      element.style.setProperty('--toastMessage-' + name, value);
    element.style.font = options.font;
    options.parent.append(element);

    let timer = 0;
    function hide() {
      clearTimeout(timer);
      element.classList.add('fading');
      timer = setTimeout(() => (element.hidden = true), options.fadeTime);
    }
    /** @param {string} text @param {number} duration */
    function show(text, duration) {
      if (!(typeof duration === 'number' && duration >= 0))
        throw new Error('A toast message is shown for a duration, in milliseconds');
      clearTimeout(timer);
      element.textContent = text;
      element.hidden = false;
      element.classList.remove('fading');
      timer = setTimeout(hide, duration);
    }
    return { element, show, hide };
  }

  return { create };
})();
