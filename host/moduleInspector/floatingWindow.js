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
/** @import { windowBeside, WindowBesidePlace } from '../../windowBeside/windowBeside.js' */
export const floatingWindow = (() => {
  const COVER_WIDTH = 640;
  // how far a window opens from another one in the same place
  const STEP = 28;
  const createWindow = /** @type {typeof windowBeside.create} */ (
    moduleRecorder.unwatched('windowBeside')
  );
  // the place kept in the browser under this key, or null (none, or a browser refusing storage)
  /** @param {string} key @returns {WindowBesidePlace | null} */
  function keptPlace(key) {
    try {
      const place = JSON.parse(String(localStorage.getItem(key)));
      return ['left', 'top', 'width', 'bodyHeight'].every(
        name => place[name] === null || Number.isFinite(place[name])
      )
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
    const key = 'moduleFactory.' + id;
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
      size: { width, bodyHeight: Math.max(160, Math.min(560, innerHeight - 120)) },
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
      onResize: ({ bodyHeight }) => (area.style.height = bodyHeight + 'px'),
      // the window pressed is active; a press outside it (below) makes it not
      onPress: () => made.setActive(true),
      onClose: () => {
        made.setActive(false);
        onClose();
      },
      staysOpenFor: () => true,
      remember: {
        place: keptPlace(key),
        onChange: place => {
          try {
            localStorage.setItem(key, JSON.stringify(place));
          } catch {
            // a browser refusing storage: remembered until the page is refreshed
          }
        }
      }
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
      made.open(() => button);
      made.setActive(true);
      // the first time (it then remembers where it is put)
      if (!wasOpen && !made.isDetached() && innerWidth > COVER_WIDTH) {
        made.detach();
        const { left, top } = middle();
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
