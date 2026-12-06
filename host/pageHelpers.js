/* The host's helpers, used by every sample: $ finds an element by id, icon draws an icon. Which
   samples run is moduleSwitches.js's; each sample puts one module (or a few) on the page. */
const $ = id => document.getElementById(id);
const icon = paths => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
