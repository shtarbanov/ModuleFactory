/* Toast message: the one thing a host page uses. toastMessage.create(options) makes a short
   message near the top of the page, centered, with no buttons: show(text) shows it for a while,
   then it fades out; showing another replaces it and starts the time again. It is announced to
   screen readers (role="status") and never takes a press. For anything a person must answer or
   read at length, use a window instead. Like every module it is a block: it knows nothing of the
   page and takes everything as inputs, with no defaults.

   options:
     id         the message element's id
     parent     the element it is put in (it is placed with position: fixed)
     top        pixels from the top of the window to the message
     duration   milliseconds the message stays before it fades
     fadeTime   milliseconds the fade takes
     colors     background, text, shadow; any CSS colors
     font       the message's CSS font, for example '13.5px/1.45 system-ui, sans-serif'
   returns:
     element    the message element
     show(text)  shows text for duration, then fades it out; another replaces it
     hide()     fades out the message shown
   Every input is required: a missing one is an error naming it.
   Its stylesheet is toastMessage/toastMessage.css. */
export const toastMessage = (() => {
  function checkInputs(options) {
    const needs = name => {
      throw new Error('A toast message needs ' + name);
    };
    for (const key of ['id', 'font'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!(options.top >= 0)) needs('top, in pixels');
    for (const key of ['duration', 'fadeTime'])
      if (!(options[key] >= 0)) needs(key + ', in milliseconds');
    for (const key of ['background', 'text', 'shadow'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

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
    function show(text) {
      clearTimeout(timer);
      element.textContent = text;
      element.hidden = false;
      element.classList.remove('fading');
      timer = setTimeout(hide, options.duration);
    }
    return { element, show, hide };
  }

  return { create };
})();
