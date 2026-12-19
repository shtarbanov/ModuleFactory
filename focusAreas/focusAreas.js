/* Focus areas: the one thing a host page uses. focusAreas.create(options) keeps which area of the
   page the keys go to (the active area), following the keyboard focus as well as presses, so a key
   pressed on a toolbar or in a menu is never also taken by the area behind it. Like every module
   it is a block: it knows nothing of the page and takes everything as inputs, with no defaults.

   An area is a part of the page, { id, element, passing }:
     a place (passing false), such as a drawing or a window, keeps the keys once it has them: a
       press in it or the focus coming into it makes it active, until another place is;
     a passing area (passing true), such as a toolbar, a menu or a panel of buttons, has them only
       while the keyboard focus is in it: the focus coming into it by the keyboard (Tab, or a menu
       moving the focus to its first entry) makes it active, and when the focus leaves it for no
       area (the page, or an element taken away) the keys go back to the place before it. A press
       in a passing area leaves the keys where they were, so a click on a toolbar button keeps
       them on the drawing it acts on, and so does the focus moving within it afterwards (a list
       opened by the click, gone through with its own keys), until Tab or the focus leaving it.
       A passing area stops the keys it uses itself (a list's arrow keys) from going on.
   An area inside another (a toolbar over a drawing) counts first. A press or focus in no area
   changes nothing. Before each key is handled the active area is made true again (a passing area
   whose focused element was taken away or hidden loses the keys, a hidden one losing the focus
   too), so the host reads active() in its key handlers.

   options:
     areas          the areas at the start, each { id, element, passing }
     home           the id of the place active at the start, and the keys' place when the
                    active place is left
     onChange(id)   after the active area changes, with the new one's id
   returns:
     active()           the id of the active area
     activePlace()      the id of the place the keys are on, or go back to from a passing area
     activate(id)       makes area `id` active (a window opened, or pressed in)
     leave(id)          area `id` closed or hidden: if it has the keys, they go back (a passing
                        area's to its place, a place's to home); a passing area that would go back
                        to it goes back to home instead
     add(area)          adds an area made later, { id, element, passing }
     areaOf(element)    the id of the innermost area holding `element`, or null
   Every input is required: a missing one is an error naming it. It has no stylesheet: showing
   which area is active is the host's (onChange). */
// @ts-check
/** An area (above).
 * @typedef {{ id: string, element: Element, passing: boolean }} FocusArea */
/** The options (above).
 * @typedef {object} FocusAreasOptions
 * @property {FocusArea[]} areas
 * @property {string} home
 * @property {(id: string) => void} onChange */
export const focusAreas = (() => {
  /** @param {any} area what the host gave, checked here @param {string} where */
  function checkArea(area, where) {
    if (!area || typeof area.id !== 'string' || !area.id)
      throw new Error('Focus areas need ' + where + ' with an id, a text');
    if (!(area.element instanceof Element))
      throw new Error('Focus areas need ' + where + "'s element (" + area.id + ')');
    if (typeof area.passing !== 'boolean')
      throw new Error('Focus areas need ' + where + "'s passing, true or false (" + area.id + ')');
  }
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    if (!options || !Array.isArray(options.areas))
      throw new Error('Focus areas need areas, a list');
    options.areas.forEach((/** @type {any} */ area) => checkArea(area, 'each area'));
    if (typeof options.home !== 'string')
      throw new Error('Focus areas need home, the id of a place');
    const home = options.areas.find((/** @type {any} */ area) => area.id === options.home);
    if (!home || home.passing) throw new Error('Focus areas need home to be one of the places');
    if (typeof options.onChange !== 'function')
      throw new Error('Focus areas need onChange, a function');
  }

  /** @param {FocusAreasOptions} options */
  function create(options) {
    checkInputs(options);
    /** @type {FocusArea[]} */
    const areas = [...options.areas];
    let active = options.home,
      // the place the keys are on, or go back to from a passing area
      place = options.home;
    // the passing area pressed in last: the focus moving within it does not move the keys, until
    // a Tab, the focus leaving it or a press elsewhere
    /** @type {string | null} */
    let pressedPassing = null;

    const areaNamed = (/** @type {string} */ id) => areas.find(area => area.id === id);
    /** @param {Element | null} element */
    function areaOf(element) {
      /** @type {FocusArea | null} */
      let found = null;
      for (const area of areas)
        if (element && area.element.contains(element))
          if (!found || found.element.contains(area.element)) found = area;
      return found;
    }
    /** @param {string} id */
    function setActive(id) {
      const area = areaNamed(id);
      if (!area) throw new Error('No focus area ' + id);
      if (!area.passing) place = id;
      if (active === id) return;
      active = id;
      options.onChange(id);
    }
    // the keys back to the place, when the active passing area no longer holds the focus; a
    // focused element no longer shown (a menu closed around it, which sends no focusout) is let go
    // first, so a key can't press a hidden button
    function checkPassing() {
      const area = areaNamed(active),
        focused = document.activeElement;
      if (!area?.passing) return;
      if (
        focused instanceof HTMLElement &&
        area.element.contains(focused) &&
        !focused.getClientRects().length
      )
        focused.blur();
      if (!area.element.contains(document.activeElement)) setActive(place);
    }

    addEventListener(
      'pointerdown',
      event => {
        const area = areaOf(/** @type {Element} */ (event.target));
        pressedPassing = area?.passing ? area.id : null;
        if (area && !area.passing) setActive(area.id);
      },
      true
    );
    addEventListener(
      'focusin',
      event => {
        const area = areaOf(/** @type {Element} */ (event.target));
        if (!area || (area.passing && area.id === pressedPassing)) return;
        setActive(area.id);
      },
      true
    );
    addEventListener(
      'focusout',
      event => {
        const next = /** @type {Element | null} */ (event.relatedTarget);
        if (!areaOf(next) && areaNamed(active)?.passing) {
          const from = areaOf(/** @type {Element} */ (event.target));
          if (from?.id === active) setActive(place);
        }
        if (pressedPassing && areaOf(next)?.id !== pressedPassing) pressedPassing = null;
      },
      true
    );
    // before any key is handled, a passing area that lost the focus (its element taken away, which
    // sends no focusout) gives the keys back; Tab moves the focus by the keyboard, so the focus it
    // brings into a passing area pressed in before takes the keys
    addEventListener(
      'keydown',
      event => {
        if (event.key === 'Tab') pressedPassing = null;
        checkPassing();
      },
      true
    );

    return {
      active: () => active,
      activePlace: () => place,
      activate: (/** @type {string} */ id) => setActive(id),
      leave(/** @type {string} */ id) {
        if (!areaNamed(id)) throw new Error('No focus area ' + id);
        if (place === id) place = options.home;
        if (active === id) setActive(place);
      },
      add(/** @type {FocusArea} */ area) {
        checkArea(area, 'the area added');
        if (areaNamed(area.id)) throw new Error('A focus area ' + area.id + ' is already there');
        areas.push(area);
      },
      areaOf: (/** @type {Element} */ element) => areaOf(element)?.id ?? null
    };
  }

  return { create };
})();
