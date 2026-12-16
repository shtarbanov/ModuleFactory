/* Modal window: the one thing a host page uses. windowModal.create(options) makes a window in the
   middle of the page that dims the rest of the page and blocks it until the window closes. It has
   a title bar with its title and a close button, a body the host fills (scrolling when the window
   is taller than the screen allows), a part under it the host fills that stays in view (not
   shown while empty), and a footer with a short note on the left and the host's
   buttons on the right. The close button or Escape closes it, and a press on the dimmed page
   too when closeOnOutsidePress is true. Like
   every module it is a block: it knows nothing of the page and takes everything as inputs, with
   no defaults. A page can have any number of them.

   options:
     id            the window element's id
     parent        the element it is put in
     title         its title (setTitle() changes it)
     width         its width in pixels (never wider than the screen; setWidth() changes it)
     closeLabel    the close button's accessible name and hint
     closeIcon     the close button's SVG markup
     hintAttribute the attribute that holds hints: 'title', or the page's own ('data-tooltip')
     colors        surface, line, text, mutedText, hover (the close button's hovered background),
                   accent (a primary button, hovered buttons' borders), textOnAccent, danger (a
                   danger button's text), buttonBackground, footerBackground, backdrop (over the
                   page), shadow (a CSS box-shadow); any CSS colors
     titleFont     the title's CSS font, for example "600 18px system-ui, sans-serif"
     buttonFont    the buttons' CSS font
     noteFont      the footer note's CSS font
     closeOnOutsidePress  true: a press on the dimmed page outside it closes it; false: it stays
     onClose()     after it closes, however it was closed
   returns:
     element       the window element (a dialog)
     body          its scrolling body, which the host fills
     belowBody     the part under the body, above the footer, which the host fills: it does not
                   scroll, so it stays in view; while empty it is not shown
     open()        opens it, dimming and blocking the page
     close()       closes it (then onClose is called)
     isOpen()      whether it is open
     setTitle(text)  changes its title
     setWidth(pixels)  changes its width (never wider than the screen)
     setNote(note)  the note on the left of its footer: a text, or an element (a control, such
                   as a form the host fills)
     setButtons(buttons)  the footer's buttons, left to right: [{ name, label, kind, onClick }],
                   kind 'primary', 'danger' or 'plain'
     button(name)  one of the footer's buttons, by name (to change its label, disable or hide it)
   Every input is required: a missing one is an error naming it.
   Its stylesheet is windowModal/windowModal.css. */
// @ts-check
/** The options (above).
 * @typedef {object} WindowModalOptions
 * @property {string} id
 * @property {Element} parent
 * @property {string} title
 * @property {number} width
 * @property {string} closeLabel
 * @property {string} closeIcon
 * @property {string} hintAttribute
 * @property {{ surface: string, line: string, text: string, mutedText: string, hover: string, accent: string, textOnAccent: string, danger: string, buttonBackground: string, footerBackground: string, backdrop: string, shadow: string }} colors
 * @property {string} titleFont
 * @property {string} buttonFont
 * @property {string} noteFont
 * @property {boolean} closeOnOutsidePress
 * @property {() => void} onClose */
/** A footer button (setButtons).
 * @typedef {{ name: string, label: string, kind: 'primary' | 'danger' | 'plain', onClick: () => void }} WindowModalButton */
export const windowModal = (() => {
  const BUTTON_KINDS = ['primary', 'danger', 'plain'];

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A modal window needs ' + name);
    };
    for (const key of [
      'id',
      'title',
      'closeLabel',
      'closeIcon',
      'hintAttribute',
      'titleFont',
      'buttonFont',
      'noteFont'
    ])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!(options.width > 0)) needs('width, in pixels');
    for (const key of [
      'surface',
      'line',
      'text',
      'mutedText',
      'hover',
      'accent',
      'textOnAccent',
      'danger',
      'buttonBackground',
      'footerBackground',
      'backdrop',
      'shadow'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    if (typeof options.closeOnOutsidePress !== 'boolean')
      needs('closeOnOutsidePress, true or false');
    if (typeof options.onClose !== 'function') needs('onClose, a function');
  }
  /** @param {any} buttons what the host gave, checked here */
  function checkButtons(buttons) {
    const ok =
      Array.isArray(buttons) &&
      buttons.every(
        (/** @type {any} */ b) =>
          b &&
          typeof b.name === 'string' &&
          typeof b.label === 'string' &&
          BUTTON_KINDS.includes(b.kind) &&
          typeof b.onClick === 'function'
      );
    if (!ok)
      throw new Error(
        "A modal window's buttons need name, label, kind ('primary', 'danger' or 'plain') and onClick"
      );
  }

  /** @param {WindowModalOptions} options */
  function create(options) {
    checkInputs(options);
    const element = document.createElement('dialog');
    element.id = options.id;
    element.className = 'windowModal';
    element.innerHTML =
      '<div class="windowModalHead"><h3 class="windowModalTitle"></h3>' +
      '<button class="windowModalClose">' +
      options.closeIcon +
      '</button></div><div class="windowModalBody"></div><div class="windowModalBelowBody"></div>' +
      '<div class="windowModalFooter"><div class="windowModalNote"></div>' +
      '<span class="windowModalButtons"></span></div>';
    const colors = options.colors;
    for (const [name, value] of Object.entries({
      surface: colors.surface,
      line: colors.line,
      text: colors.text,
      'muted-text': colors.mutedText,
      hover: colors.hover,
      accent: colors.accent,
      'text-on-accent': colors.textOnAccent,
      danger: colors.danger,
      'button-background': colors.buttonBackground,
      'footer-background': colors.footerBackground,
      backdrop: colors.backdrop,
      shadow: colors.shadow,
      'title-font': options.titleFont,
      'button-font': options.buttonFont,
      'note-font': options.noteFont
    }))
      element.style.setProperty('--windowModal-' + name, value);
    // the window's parts, each made just above
    const part = (/** @type {string} */ selector) =>
      /** @type {HTMLElement} */ (element.querySelector(selector));
    const titleElement = part('.windowModalTitle'),
      body = part('.windowModalBody'),
      belowBody = part('.windowModalBelowBody'),
      note = part('.windowModalNote'),
      buttonsElement = part('.windowModalButtons'),
      closeButton = part('.windowModalClose');
    titleElement.id = options.id + 'Title';
    element.setAttribute('aria-labelledby', titleElement.id);
    titleElement.textContent = options.title;
    closeButton.setAttribute('aria-label', options.closeLabel);
    closeButton.setAttribute(options.hintAttribute, options.closeLabel);
    options.parent.append(element);

    const setWidth = (/** @type {number} */ width) =>
      element.style.setProperty('--windowModal-width', width + 'px');
    setWidth(options.width);
    const isOpen = () => element.open;
    const close = () => {
      if (isOpen()) element.close();
    };
    // Escape closes the dialog by itself; however it closes, the host hears of it
    element.addEventListener('close', () => options.onClose());
    closeButton.addEventListener('click', close);
    // a press on the dimmed page, when it closes the window: the dialog is what is clicked,
    // outside its own box
    element.addEventListener('click', event => {
      if (!options.closeOnOutsidePress || event.target !== element) return;
      const r = element.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        close();
    });

    /** @type {Record<string, () => void>} each button's onClick, by its name */
    let handlers = {};
    buttonsElement.addEventListener('click', event => {
      const b = /** @type {HTMLElement | null} */ (
        /** @type {Element} */ (event.target).closest('button[data-name]')
      );
      const onClick = b && handlers[/** @type {string} */ (b.dataset.name)];
      if (onClick) onClick();
    });

    return {
      element,
      body,
      belowBody,
      open: () => {
        if (!isOpen()) element.showModal();
      },
      close,
      isOpen,
      setTitle: (/** @type {string} */ text) => {
        titleElement.textContent = text;
      },
      setWidth,
      setNote: (/** @type {string | Element} */ content) => {
        if (content instanceof Element) note.replaceChildren(content);
        else note.textContent = content;
      },
      setButtons: (/** @type {WindowModalButton[]} */ buttons) => {
        checkButtons(buttons);
        handlers = {};
        buttonsElement.replaceChildren(
          ...buttons.map(b => {
            const made = document.createElement('button');
            made.className = 'windowModalButton ' + b.kind;
            made.dataset.name = b.name;
            made.textContent = b.label;
            handlers[b.name] = b.onClick;
            return made;
          })
        );
      },
      button: (/** @type {string} */ name) =>
        /** @type {HTMLButtonElement | null} */ (
          buttonsElement.querySelector(`[data-name="${name}"]`)
        )
    };
  }
  return { create };
})();
