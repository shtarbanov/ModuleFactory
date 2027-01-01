/* The host's helpers, used by every sample: $ finds an element by id, icon draws an icon. Which
   samples run is moduleSwitches.js's; each sample puts one module (or a few) on the page. */
// @ts-check
export const $ = (/** @type {string} */ id) =>
  /** @type {HTMLElement} (an element the page has) */ (document.getElementById(id));
/* Where a mouse or pointer event is in a drawing's own coordinates, however wide the drawing is shown. */
export const pointInDrawing = (
  /** @type {SVGSVGElement} */ drawing,
  /** @type {MouseEvent} */ event
) => {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    /** @type {DOMMatrix} (it is shown) */ (drawing.getScreenCTM()).inverse()
  );
  return { x: point.x, y: point.y };
};
/* Keeps what a pan and zoom view shows in the middle of its area as the area's width changes (its
   tile's, with the window or a panel), zoomed out where it is narrower than `width` pixels.
   Its first view is for an area `drawnFor` pixels wide. */
export function keepInMiddle(
  /** @type {HTMLElement} */ area,
  /** @type {{ view: () => { x: number, y: number, zoom: number }, setView: (view: { x: number, y: number, zoom: number }) => void }} */ panZoom,
  /** @type {number} */ width,
  /** @type {number} */ drawnFor
) {
  let before = drawnFor;
  new ResizeObserver(() => {
    const now = area.clientWidth;
    // (0: its module is off, so it is hidden)
    if (!now || now === before) return;
    const was = before,
      { x, y, zoom } = panZoom.view(),
      scale = Math.min(1, now / width) / Math.min(1, before / width),
      middle = area.clientHeight / 2;
    before = now;
    panZoom.setView({
      x: now / 2 + (x - was / 2) * scale,
      y: middle + (y - middle) * scale,
      zoom: zoom * scale
    });
  }).observe(area);
}
/* The page's version (?v=…, from this module's address, written by developerScripts/check.mjs),
   added to the files loaded from code so a refresh fetches them again once they change. */
export const PAGE_VERSION = new URL(import.meta.url).search;
export const icon = (/** @type {string} */ paths) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
