/* Grid surface: the one thing a host page uses. gridSurface.create(options) makes a drawing area:
   an SVG filling the element it is put in (which the page positions), a grid of dots over its
   whole background, and a group holding the page's drawing (content), in layers the page names,
   bottom to top. The dots follow the view the page gives (setView, from a panZoomView's
   onChange, say), so the grid never ends however far the view goes; zoomed out until the dots
   would crowd, only every 2nd, 5th, 10th… is drawn, still on grid points. The surface takes no
   pointer or key of its own (a panZoomView, boxSelection or touchGestures module does, on its
   element) and sets touch-action: none and no text selection, so fingers and drags reach them.
   Like every module it is a block: it knows nothing of the page and takes everything as inputs,
   with no defaults.

   options:
     id             the SVG's id (its grid pattern's is id + 'Grid')
     contentId      the id of the group holding the drawing, the one to pan and zoom
     parent         the element it is put in, first (under whatever else the page puts there),
                    filled whole: positioned by the page (position: relative, say)
     label          what the surface is, for assistive technology ('Circuit sheet')
     role           its role for assistive technology ('application' for an editor, 'img' for
                    a picture)
     layers         the ids of the drawing's layers, bottom to top: each an empty group in content
     gridSpacing    the distance between dots, in drawing units
     dotRadius      a dot's radius, in drawing units (it scales with the view, as the drawing does)
     minDotRadius   the smallest a dot's radius may be on the screen, in pixels, zoomed out
     minDotSpacing  the closest the dots may be on the screen, in pixels: closer, only every 2nd,
                    5th, 10th, 20th… is drawn
     colors         background (the surface), dot; any CSS colors
   returns:
     element        the SVG
     content        the group holding the drawing (give it to a panZoomView as its content)
     defs           the SVG's <defs>, for the page's own patterns and markers
     layer(id)      the layer with that id
     setView(view)  moves the grid with the drawing: view { x, y, zoom } as a panZoomView gives it,
                    where the drawing's origin is in the surface, in pixels, and its scale
     dotStep()      how many grid spaces apart the dots drawn are now (1, 2, 5, 10…)
   Every input is required: a missing one is an error naming it. Its stylesheet is
   gridSurface.css. */
// @ts-check
/** The options (above).
 * @typedef {object} GridSurfaceOptions
 * @property {string} id
 * @property {string} contentId
 * @property {Element} parent
 * @property {string} label
 * @property {string} role
 * @property {string[]} layers
 * @property {number} gridSpacing
 * @property {number} dotRadius
 * @property {number} minDotRadius
 * @property {number} minDotSpacing
 * @property {{ background: string, dot: string }} colors */
/** A view: where the drawing's origin is in the surface, in pixels, and its scale.
 * @typedef {{ x: number, y: number, zoom: number }} GridSurfaceView */
export const gridSurface = (() => {
  const SVG = 'http://www.w3.org/2000/svg';
  /** @type {<K extends keyof SVGElementTagNameMap>(tag: K, attributes?: Record<string, string>) => SVGElementTagNameMap[K]} */
  const made = (tag, attributes = {}) => {
    const element = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  };

  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('A grid surface needs ' + name);
    };
    for (const key of ['id', 'contentId', 'label', 'role'])
      if (!(typeof options[key] === 'string' && options[key])) needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!(
      Array.isArray(options.layers) &&
      options.layers.every((/** @type {any} */ id) => typeof id === 'string' && id)
    ))
      needs('layers, a list of ids');
    if (new Set(options.layers).size !== options.layers.length)
      throw new Error('A grid surface: two layers have the same id');
    for (const key of ['gridSpacing', 'dotRadius', 'minDotRadius', 'minDotSpacing'])
      if (!(Number.isFinite(options[key]) && options[key] > 0)) needs(key + ', a number over 0');
    for (const key of ['background', 'dot'])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /* The dots' step at this zoom: the smallest of 1, 2, 5, 10, 20, 50… grid spaces that puts them
     at least minDotSpacing pixels apart. */
  /** @param {number} pixelsApart one grid space on the screen @param {number} minDotSpacing */
  function dotStepFor(pixelsApart, minDotSpacing) {
    for (let tens = 1; ; tens *= 10)
      for (const step of [1, 2, 5])
        if (pixelsApart * step * tens >= minDotSpacing) return step * tens;
  }

  /** @param {GridSurfaceOptions} options */
  function create(options) {
    checkInputs(options);
    const { id, gridSpacing, dotRadius, minDotRadius, minDotSpacing } = options;
    const element = made('svg', {
      id,
      class: 'gridSurface',
      role: options.role,
      'aria-label': options.label
    });
    element.style.setProperty('--gridSurface-background', options.colors.background);
    element.style.setProperty('--gridSurface-dot', options.colors.dot);
    const defs = made('defs');
    // the dots: one tile, a quarter of a dot at each corner, so whole dots sit on grid points
    const pattern = made('pattern', { id: id + 'Grid', patternUnits: 'userSpaceOnUse' });
    const corners = [0, 1, 2, 3].map(() => made('circle', { class: 'gridSurfaceDot' }));
    pattern.append(...corners);
    defs.append(pattern);
    const grid = made('rect', {
      class: 'gridSurfaceGrid',
      width: '100%',
      height: '100%',
      fill: 'url(#' + id + 'Grid)'
    });
    const content = made('g', { id: options.contentId });
    /** @type {Map<string, SVGGElement>} */
    const layers = new Map();
    for (const layerId of options.layers) {
      const layer = made('g', { id: layerId });
      layers.set(layerId, layer);
      content.append(layer);
    }
    element.append(defs, grid, content);
    // first, under whatever else the page puts in its parent (buttons over the drawing)
    options.parent.prepend(element);

    let step = 0;
    /** @param {GridSurfaceView} view */
    function setView(view) {
      if (!([view && view.x, view && view.y].every(Number.isFinite) && view.zoom > 0))
        throw new Error('A grid surface: a view is { x, y, zoom }');
      const nowStep = dotStepFor(gridSpacing * view.zoom, minDotSpacing);
      if (nowStep !== step) {
        step = nowStep;
        const size = String(gridSpacing * step);
        pattern.setAttribute('width', size);
        pattern.setAttribute('height', size);
        corners.forEach((dot, i) => {
          dot.setAttribute('cx', i % 2 ? size : '0');
          dot.setAttribute('cy', i > 1 ? size : '0');
        });
      }
      // (in drawing units, as the pattern scales with the view: never under minDotRadius pixels)
      const radius = String(Math.max(dotRadius, minDotRadius / view.zoom));
      for (const dot of corners) dot.setAttribute('r', radius);
      pattern.setAttribute(
        'patternTransform',
        'translate(' + view.x + ' ' + view.y + ') scale(' + view.zoom + ')'
      );
    }
    setView({ x: 0, y: 0, zoom: 1 });

    return {
      element,
      content,
      defs,
      /** @param {string} layerId */
      layer(layerId) {
        const layer = layers.get(layerId);
        if (!layer) throw new Error('A grid surface: no layer "' + layerId + '"');
        return layer;
      },
      setView,
      dotStep: () => step
    };
  }

  return { create };
})();
