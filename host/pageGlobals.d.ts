/* The host page's globals from its classic scripts, declared for the type checks
   (developerScripts/types.mjs). */

/** The text of every script of the page, by file: host/generatedPageSources.js, made by
    developerScripts/publish.mjs and loaded by moduleSources.js where the page cannot fetch its
    files. Missing until that script has run. */
declare const generatedPageSources: Record<string, string>;
