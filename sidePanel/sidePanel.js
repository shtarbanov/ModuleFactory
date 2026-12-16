/* Side panel: the one thing a host page uses. sidePanel.create(options) puts a panel beside an
   area, on its left or right, with a splitter between them that sets the panel's width: dragging
   it snaps the width to whole columns (of tiles, say), one at least, so it never hides them all,
   and a double-click opens or collapses it to a strip. With the keyboard on the splitter, the
   arrow pointing away from the panel widens it by a column and the other narrows it (down to one
   column); Enter or Space opens or collapses it. The panel keeps its columns while
   collapsed, and opens with them again. Its width is worked out again whenever the window is
   resized (zooming the page resizes it too) and whenever it opens, as edgeWidth() may have
   changed meanwhile (a scroll bar is narrower or wider in the page's pixels when zoomed), so the
   columns always fit. Like every module it is a block: it knows nothing of the page
   and takes everything as inputs, with no defaults.

   options:
     container       the element holding the panel and the area, laid out as a grid by the module
                     (the host gives it its height)
     panel           the panel, a child of container
     area            the area beside the panel, a child of container
     splitterId      the splitter's id (the module makes the splitter, between panel and area)
     splitterLabel   the splitter's name for screen readers
     splitterHint    the splitter's hint
     hintAttribute   the attribute the hint goes in, for example 'title'
     side            the panel's side at first: 'left' or 'right'
     width           the panel's width at first, in pixels (snapped to whole columns)
     collapsed       whether the panel is collapsed at first
     minWidth        the narrowest the panel opens, in pixels
     maxWidth        the widest the panel opens, in pixels
     areaMinWidth    the narrowest the area is kept, in pixels: the panel opens no wider than the
                     container leaves beside it (in whole columns), so the area never disappears
     collapsedWidth  the panel's width while collapsed, in pixels
     splitterWidth   the splitter's width, in pixels (it takes presses a little beyond)
     columnWidth()   the pixels one more column adds to the panel, read at each change
     edgeWidth()     the pixels of the panel beyond its columns (padding, a scroll bar), read at
                     each change and each window resize: a panel of n columns is
                     n × columnWidth() + edgeWidth() wide, and a pixel more to spare (a scroll
                     bar's width, read in whole pixels, can be a fraction more when zoomed)
     colors          line (the splitter), active (the splitter hovered, dragged or focused); any
                     CSS colors
     onResize(width, collapsed)  called after each change of width or collapsing (the person's or
                     the host's; not at first), with the open width in pixels
   returns:
     element         the splitter
     setWidth(pixels)       opens the panel at the whole columns nearest this width (kept between
                            minWidth and the widest it opens)
     setColumns(count)      opens the panel at the width of this many columns (as many as fit)
     setCollapsed(collapsed)  collapses or opens the panel
     setSide(side)          puts the panel on 'left' or 'right'; returns the pixels the area moved
                            sideways on the screen (so the host can keep its content in place)
     width()          the panel's open width, in pixels (kept while collapsed)
     columns()        the columns of the open width
     isCollapsed()    whether the panel is collapsed
     side()           'left' or 'right'
   Every input is required: a missing one is an error naming it.
   Its stylesheet is sidePanel/sidePanel.css. */
// @ts-check
/** The options (above).
 * @typedef {object} SidePanelOptions
 * @property {HTMLElement} container
 * @property {HTMLElement} panel
 * @property {HTMLElement} area
 * @property {string} splitterId
 * @property {string} splitterLabel
 * @property {string} splitterHint
 * @property {string} hintAttribute
 * @property {string} side
 * @property {number} width
 * @property {boolean} collapsed
 * @property {number} minWidth
 * @property {number} maxWidth
 * @property {number} areaMinWidth
 * @property {number} collapsedWidth
 * @property {number} splitterWidth
 * @property {() => number} columnWidth
 * @property {() => number} edgeWidth
 * @property {{ line: string, active: string }} colors
 * @property {(width: number, collapsed: boolean) => void} onResize */
export const sidePanel = (() => {
  const SIDES = ['left', 'right'];

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A side panel needs ' + name);
    };
    if (!(options.container instanceof Element)) needs('container, an element');
    for (const key of ['panel', 'area'])
      if (!(options[key] instanceof Element && options[key].parentElement === options.container))
        needs(key + ', an element in container');
    for (const key of ['splitterId', 'splitterLabel', 'splitterHint', 'hintAttribute'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!SIDES.includes(options.side)) needs("side, 'left' or 'right'");
    if (typeof options.collapsed !== 'boolean') needs('collapsed, true or false');
    for (const key of [
      'width',
      'minWidth',
      'maxWidth',
      'areaMinWidth',
      'collapsedWidth',
      'splitterWidth'
    ])
      if (!(options[key] >= 0)) needs(key + ', in pixels');
    for (const key of ['columnWidth', 'edgeWidth', 'onResize'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
    for (const key of ['line', 'active'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /** @param {SidePanelOptions} options */
  function create(options) {
    checkInputs(options);
    const { container, panel, area } = options;
    const splitter = document.createElement('div');
    splitter.id = options.splitterId;
    splitter.className = 'sidePanelSplitter';
    splitter.setAttribute('role', 'separator');
    splitter.setAttribute('aria-orientation', 'vertical');
    splitter.setAttribute('aria-label', options.splitterLabel);
    splitter.setAttribute(options.hintAttribute, options.splitterHint);
    splitter.tabIndex = 0;
    panel.after(splitter);
    container.classList.add('sidePanel');
    panel.classList.add('sidePanelPanel');
    area.classList.add('sidePanelArea');
    container.style.setProperty('--sidePanel-splitter-width', options.splitterWidth + 'px');
    container.style.setProperty('--sidePanel-line', options.colors.line);
    container.style.setProperty('--sidePanel-active', options.colors.active);

    // the widest the panel opens: maxWidth, leaving the area at least areaMinWidth
    const widest = () =>
      Math.min(
        options.maxWidth,
        container.clientWidth - options.splitterWidth - options.areaMinWidth
      );
    const clamp = (/** @type {number} */ width) =>
      Math.max(options.minWidth, Math.min(widest(), width));
    const columnsIn = (/** @type {number} */ width) =>
      Math.max(1, Math.round((width - options.edgeWidth()) / options.columnWidth()));
    // the most whole columns that fit in the widest panel (one at least)
    const mostColumns = () =>
      Math.max(1, Math.floor((widest() - options.edgeWidth() - 1) / options.columnWidth()));
    // a pixel to spare: a panel short by a fraction of a pixel would fit a column less
    const widthFor = (/** @type {number} */ count) =>
      clamp(Math.min(count, mostColumns()) * options.columnWidth() + options.edgeWidth() + 1);
    let side = options.side,
      openWidth = widthFor(columnsIn(clamp(options.width))),
      collapsed = options.collapsed;

    function show() {
      container.style.setProperty(
        '--sidePanel-width',
        (collapsed ? options.collapsedWidth : openWidth) + 'px'
      );
      container.classList.toggle('sidePanelCollapsed', collapsed);
      container.classList.toggle('sidePanelRight', side === 'right');
    }
    /* Opens at `width` (or collapses), telling the host when anything changed. Once open, the
       width is fitted to its columns again with the panel as it now is (a scroll bar it shows only
       when open, or one zooming made wider or narrower). */
    /** @param {number} width @param {boolean} collapse */
    function change(width, collapse) {
      if (width === openWidth && collapse === collapsed) return;
      openWidth = width;
      collapsed = collapse;
      show();
      if (!collapsed) {
        const fitted = widthFor(columnsIn(openWidth));
        if (fitted !== openWidth) {
          openWidth = fitted;
          show();
        }
      }
      options.onResize(openWidth, collapsed);
    }
    show();
    // zooming the page or a narrower window: the columns are fitted again, as many as fit
    window.addEventListener('resize', () => {
      if (!collapsed) change(widthFor(columnsIn(openWidth)), false);
    });

    /** @type {{ left: number, right: number } | null} */
    let drag = null;
    splitter.addEventListener('pointerdown', event => {
      const box = container.getBoundingClientRect();
      drag = { left: box.left, right: box.right };
      splitter.classList.add('active');
      splitter.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    splitter.addEventListener('pointermove', event => {
      if (!drag) return;
      // measured from the edge of the container the panel is on
      const width = side === 'right' ? drag.right - event.clientX : event.clientX - drag.left;
      change(widthFor(columnsIn(clamp(width))), false);
    });
    const endDrag = () => {
      drag = null;
      splitter.classList.remove('active');
    };
    splitter.addEventListener('pointerup', endDrag);
    splitter.addEventListener('pointercancel', endDrag);
    splitter.addEventListener('dblclick', () => change(openWidth, !collapsed));
    splitter.addEventListener('keydown', event => {
      const wider = side === 'right' ? 'ArrowLeft' : 'ArrowRight',
        narrower = side === 'right' ? 'ArrowRight' : 'ArrowLeft';
      if (event.key === wider)
        change(collapsed ? openWidth : widthFor(columnsIn(openWidth) + 1), false);
      else if (event.key === narrower) {
        if (!collapsed) change(widthFor(Math.max(1, columnsIn(openWidth) - 1)), false);
      } else if (event.key === 'Enter' || event.key === ' ') change(openWidth, !collapsed);
      else return;
      event.preventDefault();
    });

    return {
      element: splitter,
      setWidth: (/** @type {number} */ pixels) => change(widthFor(columnsIn(clamp(pixels))), false),
      setColumns: (/** @type {number} */ count) => change(widthFor(Math.max(1, count)), false),
      setCollapsed: (/** @type {boolean} */ collapse) => change(openWidth, !!collapse),
      setSide(/** @type {string} */ newSide) {
        if (!SIDES.includes(newSide)) throw new Error("A side panel's side is 'left' or 'right'");
        const before = area.getBoundingClientRect().left;
        side = newSide;
        show();
        return area.getBoundingClientRect().left - before;
      },
      width: () => openWidth,
      columns: () => columnsIn(openWidth),
      isCollapsed: () => collapsed,
      side: () => side
    };
  }

  return { create };
})();
