/* Idle timeout: the one thing a host page uses. idleTimeout.create(options) watches for a person's
   input (a press, a key, the wheel) while the page runs something it should not run unattended.
   After idleTime with no input, a notice near the bottom of the page counts down the seconds
   left, with a button to keep going; any input hides it and starts the idle time again. When the
   countdown ends it stops watching and calls onTimeout. It watches only between start() and
   stop(). Like every module it is a block: it knows nothing of the page and takes everything as
   inputs, with no defaults.

   options:
     id              the notice element's id
     parent          the element it is put in (it is placed with position: fixed)
     watched         what is watched for input: an element, or the document for the whole page
     activityEvents  the names of the events that count as input, such as 'pointerdown', 'keydown'
     idleTime        milliseconds with no input before the notice shows
     countdownTime   milliseconds the notice counts down before onTimeout
     checkEvery      milliseconds between checks while watching
     bottom          pixels from the bottom of the window to the notice
     textBefore      the notice's text before the seconds left, for example 'Stops in '
     textAfter       the notice's text after them, for example ' s.'
     keepLabel       the button's text, for example 'Keep running'
     colors          surface, line, accent (the stripe on the left), text, buttonBackground,
                     buttonHover (a hovered button's border); any CSS colors; shadow, a CSS
                     box-shadow
     font            the notice's CSS font, for example '13.5px/1.45 system-ui, sans-serif'
     buttonFont      the button's CSS font
     onTimeout()     when the countdown ends (it has stopped watching by then)
   returns:
     element         the notice element
     start()         starts watching, as if there had just been input (again: starts over)
     stop()          stops watching and hides the notice
     reset()         counts as input: hides the notice and starts the idle time again
     updateAt(time)  shows, counts down or hides the notice as at `time` (milliseconds, as
                     Date.now()), and ends the countdown when it is over; while watching it runs
                     every checkEvery with the time now, and a test can call it with a later time
     isWatching()    whether it is watching
   Every input is required: a missing one is an error naming it.
   Its stylesheet is idleTimeout/idleTimeout.css. */
// @ts-check
/** The options (above).
 * @typedef {object} IdleTimeoutOptions
 * @property {string} id
 * @property {Element} parent
 * @property {Element | Document} watched
 * @property {string[]} activityEvents
 * @property {number} idleTime
 * @property {number} countdownTime
 * @property {number} checkEvery
 * @property {number} bottom
 * @property {string} textBefore
 * @property {string} textAfter
 * @property {string} keepLabel
 * @property {{ surface: string, line: string, accent: string, text: string, buttonBackground: string, buttonHover: string, shadow: string }} colors
 * @property {string} font
 * @property {string} buttonFont
 * @property {() => void} onTimeout */
export const idleTimeout = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('An idle timeout needs ' + name);
    };
    for (const key of ['id', 'textBefore', 'textAfter', 'keepLabel', 'font', 'buttonFont'])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!(options.watched instanceof Element || options.watched instanceof Document))
      needs('watched, an element or the document');
    if (
      !Array.isArray(options.activityEvents) ||
      !options.activityEvents.length ||
      !options.activityEvents.every((/** @type {unknown} */ name) => typeof name === 'string')
    )
      needs('activityEvents, a list of event names');
    for (const key of ['idleTime', 'countdownTime', 'checkEvery'])
      if (!(options[key] > 0)) needs(key + ', in milliseconds');
    if (!(options.bottom >= 0)) needs('bottom, in pixels');
    for (const key of [
      'surface',
      'line',
      'accent',
      'text',
      'buttonBackground',
      'buttonHover',
      'shadow'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (typeof options.onTimeout !== 'function') needs('onTimeout, a function');
  }

  /** @param {IdleTimeoutOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'idleTimeout';
    element.setAttribute('role', 'status');
    element.hidden = true;
    const text = document.createElement('span'),
      seconds = document.createElement('span'),
      keepButton = document.createElement('button');
    seconds.className = 'idleTimeoutSeconds';
    seconds.setAttribute('aria-live', 'off');
    text.append(options.textBefore, seconds, options.textAfter);
    keepButton.type = 'button';
    keepButton.className = 'idleTimeoutKeep';
    keepButton.textContent = options.keepLabel;
    keepButton.style.font = options.buttonFont;
    element.append(text, keepButton);
    for (const [name, value] of Object.entries({
      ...options.colors,
      bottom: options.bottom + 'px'
    }))
      element.style.setProperty(
        '--idleTimeout-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    element.style.font = options.font;
    options.parent.append(element);

    let lastInputTime = 0,
      timer = 0;
    const hideNotice = () => (element.hidden = true);

    function reset() {
      lastInputTime = Date.now();
      hideNotice();
    }
    function isWatching() {
      return timer !== 0;
    }
    function stop() {
      clearInterval(timer);
      timer = 0;
      hideNotice();
    }
    /** @param {number} time */
    function updateAt(time) {
      if (!isWatching()) return hideNotice();
      const idle = time - lastInputTime;
      if (idle < options.idleTime) return hideNotice();
      const left = options.idleTime + options.countdownTime - idle;
      if (left <= 0) {
        stop();
        options.onTimeout();
        return;
      }
      seconds.textContent = String(Math.ceil(left / 1000));
      element.hidden = false;
    }
    function start() {
      clearInterval(timer);
      reset();
      timer = setInterval(() => updateAt(Date.now()), options.checkEvery);
    }

    const noteInput = () => {
      if (isWatching()) reset();
    };
    for (const name of options.activityEvents)
      options.watched.addEventListener(name, noteInput, { capture: true, passive: true });
    keepButton.addEventListener('click', reset);

    return { element, start, stop, reset, updateAt, isWatching };
  }

  return { create };
})();
