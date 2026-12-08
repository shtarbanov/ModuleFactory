/* The host's helpers, used by every sample: $ finds an element by id, icon draws an icon. Which
   samples run is moduleSwitches.js's; each sample puts one module (or a few) on the page. */
const $ = id => document.getElementById(id);
/* The page's version (?v=…, from this script's address, written by developerScripts/publish.mjs),
   added to the files loaded from code so a refresh fetches them again once they change. */
const PAGE_VERSION = new URL(document.currentScript.src).search;
const icon = paths => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
