/* Floating window: a window over the page for the Module Inspector's code (moduleBlocks.js) and the
   modules' help (moduleHelp.js). It is a windowBeside, detached as it opens: moved by its title
   bar, resized from its edges, and open until it is closed, the page in use meanwhile. On a screen
   too narrow for it, it covers the page. It is made unwatched: the inspector's own, not one of the
   page's modules. Where a person moves it and the size they give it are kept in the browser, for
   the next time it opens (after a refresh too); each window has its own.
   floatingWindow.create({ id, title, width, onClose }) returns:
     area              what it shows is put in this element, which scrolls (the keys scroll it too)
     setTitle(text)    its title
     openFrom(button)  opens it where it was last put, or in the middle of the page left of the
                       inspector, the focus in it; open already, it stays where it is. Closed by Escape, the focus goes back to
                       button */
// @ts-check
import { moduleRecorder } from './moduleRecorder.js';
import { $, icon } from '../pageHelpers.js';
/** @import { windowBeside } from '../../windowBeside/windowBeside.js' */
export const floatingWindow = (() => {
  const COVER_WIDTH = 640;
  // how far a window opens from another one in the same place
  const STEP = 28;
  const createWindow = /** @type {typeof windowBeside.create} */ (
    moduleRecorder.unwatched('windowBeside')
  );
  /** Where a window was put, and its size.
   * @typedef {{ left: number, top: number, width: number, bodyHeight: number }} KeptPlace */
  // the place kept in the browser under this key, or null (none, or a browser refusing storage)
  /** @param {string} key @returns {KeptPlace | null} */
  function keptPlace(key) {
    try {
      const place = JSON.parse(String(localStorage.getItem(key)));
      return ['left', 'top', 'width', 'bodyHeight'].every(name => Number.isFinite(place[name]))
        ? place
        : null;
    } catch {
      return null;
    }
  }
  /** @param {{ id: string, title: string, width: number, onClose: () => void }} options */
  function create({ id, title, width, onClose }) {
    const area = document.createElement('div');
    area.className = 'floatingWindowArea';
    area.tabIndex = 0;
    const originalSize = { width, bodyHeight: Math.max(160, Math.min(560, innerHeight - 120)) },
      // read by the window each time it opens
      size = { ...originalSize },
      key = 'moduleFactory.' + id;
    let sizeNow = originalSize,
      place = keptPlace(key);
    const made = createWindow({
      id,
      parent: document.body,
      placement: 'side',
      coverWidth: COVER_WIDTH,
      title,
      showTitle: true,
      buttons: [
        {
          name: 'close',
          label: 'Close',
          hint: 'Close',
          icon: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
          onClick: () => made.close()
        }
      ],
      hintAttribute: 'title',
      resizeLabel: 'Resize the window',
      resizeHint: 'Drag to resize (double-click: original size)',
      size,
      minSize: { width: 280, bodyHeight: 100 },
      colors: {
        surface: 'var(--frame)',
        line: 'var(--frame)',
        text: 'var(--onframe)',
        mutedText: 'var(--onframe)',
        hover: 'color-mix(in srgb, var(--onframe) 22%, transparent)',
        accent: 'var(--accent)',
        shadow: '0 12px 40px rgba(5, 10, 30, 0.45)'
      },
      titleFont: '600 14px system-ui, sans-serif',
      onResize: now => {
        sizeNow = { width: now.width, bodyHeight: now.bodyHeight };
        area.style.height = now.bodyHeight + 'px';
      },
      // the window pressed is active; a press outside it (below) makes it not
      onPress: () => made.setActive(true),
      onClose: () => {
        made.setActive(false);
        onClose();
      },
      staysOpenFor: () => true
    });
    const { element } = made;
    element.classList.add('floatingWindow');
    made.body.append(area);
    document.addEventListener(
      'pointerdown',
      event => {
        if (made.isActive() && !event.composedPath().includes(element)) made.setActive(false);
      },
      true
    );
    element.addEventListener('keydown', event => {
      // (closed by Escape, the focus goes back to the button, which may show its details)
      if (made.keydown(event)) onClose();
    });
    /* Kept once a person has moved or resized it: when a press or a key that began in it ends with
       it somewhere else than before (not when it only had to fit a smaller screen). */
    const placeNow = () => ({ left: element.offsetLeft, top: element.offsetTop, ...sizeNow });
    let before = placeNow();
    for (const type of ['pointerdown', 'keydown'])
      element.addEventListener(type, () => (before = placeNow()), true);
    for (const type of ['pointerup', 'keyup', 'dblclick'])
      element.addEventListener(type, () => {
        const now = placeNow();
        if (!made.isDetached() || JSON.stringify(now) === JSON.stringify(before)) return;
        place = now;
        try {
          localStorage.setItem(key, JSON.stringify(place));
        } catch {
          // a browser refusing storage: kept until the page is refreshed
        }
      });
    // a right-click has the browser's menu (to copy), not the page's
    element.addEventListener('contextmenu', event => event.stopPropagation());

    // the middle of the page left of the inspector, but not right over another window
    function middle() {
      const panel = $('moduleInspector'),
        pageWidth = panel.hidden ? innerWidth : panel.getBoundingClientRect().left;
      let left = Math.max(0, (pageWidth - element.offsetWidth) / 2),
        top = (innerHeight - element.offsetHeight) / 2;
      for (const other of /** @type {NodeListOf<HTMLElement>} */ (
        document.querySelectorAll('.floatingWindow:not([hidden])')
      ))
        if (other !== element && Math.abs(other.offsetTop - top) < STEP)
          [left, top] = [left + STEP, top + STEP];
      return { left, top };
    }
    /** @param {HTMLElement} button */
    function openFrom(button) {
      const wasOpen = made.isOpen();
      // at the size it was given, as far as the screen has room; a double-click on a corner still
      // gives its original size
      if (place)
        Object.assign(size, {
          width: Math.min(place.width, innerWidth - 16),
          bodyHeight: Math.min(place.bodyHeight, innerHeight - 72)
        });
      made.open(() => button);
      Object.assign(size, originalSize);
      made.setActive(true);
      if (!wasOpen && innerWidth > COVER_WIDTH) {
        made.detach();
        const { left, top } = place || middle();
        element.style.left = left + 'px';
        element.style.top = top + 'px';
        // (kept on the screen)
        made.place();
      }
      area.focus({ preventScroll: true });
    }
    return { area, openFrom, setTitle: made.setTitle };
  }
  return { create };
})();
