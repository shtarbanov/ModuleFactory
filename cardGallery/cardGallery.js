/* Card gallery: the one thing a host page uses. cardGallery.create(options) makes a grid of cards,
   each a preview picture over a title and a line of text, to pick one from (examples, templates).
   A press picks a card and a press on the picked one unpicks it; a double-click, or Enter on a
   card, opens it. The arrow keys move the pick from card to card (up and down by a row), Home and
   End to the first and last, scrolling it into view. Like every module it is a block: it knows
   nothing of the page and takes everything as inputs, with no defaults.

   options:
     id               the gallery element's id
     parent           the element it is put in
     keyArea          the element whose arrow, Home and End keys move the pick: the gallery, or a
                      window holding it (keys typed in a field there are left alone)
     columns          the number of columns
     narrowColumns    the number of columns on a narrow screen
     narrowWidth      the window width, in pixels, at or under which the screen is narrow
     gap              pixels between the cards
     previewHeight    the preview's height in pixels
     colors           surface (a card), line (its border), text, mutedText (its line of text),
                      accent (a hovered or picked card's border), previewBackground,
                      pickedPreviewBackground; any CSS colors
     titleFont        a card's title's CSS font, for example '600 13.5px/1.45 system-ui, sans-serif'
     textFont         a card's line of text's CSS font
     onPick(key)      after a press or a key changes the pick: the picked card's key, or '' for none
     onOpen(key)      a card double-clicked, or Enter pressed on it
   returns:
     element          the gallery element
     show(cards)      shows the cards, left to right and row by row, none picked:
                      [{ key, title, text, preview }], preview the picture's SVG markup (the
                      page's own, put in as is; the title and text are put in as text)
     pick(key)        picks the card with that key ('' for none), without calling onPick
     picked()         the picked card's key, or '' when none is
     cardElements()   the cards' elements, in order (each has its key in data-key)
   Every input is required: a missing one is an error naming it.
   Its stylesheet is cardGallery/cardGallery.css. */
export const cardGallery = (() => {
  function checkInputs(options) {
    const needs = name => {
      throw new Error('A card gallery needs ' + name);
    };
    for (const key of ['id', 'titleFont', 'textFont'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    for (const key of ['parent', 'keyArea'])
      if (!(options[key] instanceof Element)) needs(key + ', an element');
    for (const key of ['columns', 'narrowColumns'])
      if (!(Number.isInteger(options[key]) && options[key] > 0)) needs(key + ', a whole number');
    for (const key of ['narrowWidth', 'gap', 'previewHeight'])
      if (!(options[key] >= 0)) needs(key + ', in pixels');
    for (const key of [
      'surface',
      'line',
      'text',
      'mutedText',
      'accent',
      'previewBackground',
      'pickedPreviewBackground'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
    for (const key of ['onPick', 'onOpen'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  const escaped = text =>
    String(text).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const previewMarkup = card => '<div class="cardGalleryPreview">' + card.preview + '</div>';
  const textMarkup = card =>
    '<div class="cardGalleryText"><b>' +
    escaped(card.title) +
    '</b><span>' +
    escaped(card.text) +
    '</span></div>';
  const cardMarkup = card =>
    '<button type="button" class="cardGalleryCard" aria-pressed="false" data-key="' +
    escaped(card.key) +
    '">' +
    previewMarkup(card) +
    textMarkup(card) +
    '</button>';

  function create(options) {
    checkInputs(options);
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'cardGallery';
    for (const [name, value] of Object.entries({
      ...options.colors,
      gap: options.gap + 'px',
      'preview-height': options.previewHeight + 'px',
      'title-font': options.titleFont,
      'text-font': options.textFont
    }))
      element.style.setProperty(
        '--cardGallery-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    const narrowScreen = matchMedia('(max-width: ' + options.narrowWidth + 'px)');
    const setColumns = () =>
      element.style.setProperty(
        '--cardGallery-columns',
        String(narrowScreen.matches ? options.narrowColumns : options.columns)
      );
    setColumns();
    narrowScreen.addEventListener('change', setColumns);
    options.parent.append(element);

    let pickedKey = '';
    function cardElements() {
      return [...element.querySelectorAll('.cardGalleryCard')];
    }
    function pick(key) {
      pickedKey = cardElements().some(card => card.dataset.key === key) ? key : '';
      for (const card of cardElements())
        card.setAttribute('aria-pressed', String(card.dataset.key === pickedKey));
    }
    function picked() {
      return pickedKey;
    }
    function show(cards) {
      element.innerHTML = cards.map(cardMarkup).join('');
      pick('');
    }
    const pickAndTell = key => {
      pick(key);
      options.onPick(pickedKey);
    };

    element.addEventListener('click', event => {
      if (event.detail > 1) return;
      const card = event.target.closest('.cardGalleryCard');
      pickAndTell(card && card.dataset.key !== pickedKey ? card.dataset.key : '');
    });
    element.addEventListener('dblclick', event => {
      const card = event.target.closest('.cardGalleryCard');
      if (card) options.onOpen(card.dataset.key);
    });
    element.addEventListener('keydown', event => {
      const card = event.target.closest('.cardGalleryCard');
      if (card && event.key === 'Enter') {
        event.preventDefault();
        options.onOpen(card.dataset.key);
      }
    });
    const STEPS = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: 'up',
      ArrowDown: 'down',
      Home: 'first',
      End: 'last'
    };
    options.keyArea.addEventListener('keydown', event => {
      const step = STEPS[event.key];
      if (step === undefined || event.target.closest('input,textarea,select')) return;
      const cards = cardElements();
      if (!cards.length) return;
      event.preventDefault();
      const columns = getComputedStyle(element).gridTemplateColumns.split(' ').length || 1,
        at = cards.findIndex(card => card.dataset.key === pickedKey);
      let i;
      if (step === 'first') i = 0;
      else if (step === 'last') i = cards.length - 1;
      else if (at < 0) i = 0;
      else if (step === 'up') i = at - columns < 0 ? at : at - columns;
      else if (step === 'down') i = at + columns >= cards.length ? at : at + columns;
      else i = Math.min(cards.length - 1, Math.max(0, at + step));
      pickAndTell(cards[i].dataset.key);
      cards[i].focus({ preventScroll: true });
      cards[i].scrollIntoView({ block: 'nearest' });
    });

    return { element, show, pick, picked, cardElements };
  }

  return { create };
})();
