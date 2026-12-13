/* New version reload: the one thing a host page uses. newVersionReload.create(options) reloads the
   page when the server has a newer one than the browser kept (a host such as GitHub Pages lets a
   browser keep a page for minutes, so a reload can still show the old one). Each of the page's
   scripts and stylesheets carries a fingerprint in its address (in its import map's text, each
   script's src and each stylesheet's href: the addresses fingerprintPattern matches); the page on
   the server is newer when it has a fingerprinted address the page does not (so scripts and
   stylesheets the page adds as it runs do not count). It asks the server for pageUrl past
   the browser's cache as it is made and each time the page comes back into view, and reloads when
   the server's is newer and canReload() says yes. It reloads once for each version on the server:
   the host remembers the last one (reloadedFor, rememberReload), so a cache that keeps giving the
   old page cannot make it reload again and again. A page with no fingerprints to compare, or one
   the server does not give, is left as it is. Like every module it is a block: it knows nothing
   of the page and takes everything as inputs, with no defaults.

   options:
     page                the page whose fingerprints are compared (document)
     pageUrl             the address of the same page on the server, to ask for
     fingerprintPattern  a global regular expression matching one fingerprinted address, for
                         example /[\w./-]+\?v=[0-9a-f]+/g
     canReload()         true when the page may reload now (asked each time it would)
     reloadedFor()       the version (the server page's fingerprinted addresses, one string) it last
                         reloaded for, as the host remembered it, or '' or null
     rememberReload(version)  called just before it reloads, for the host to keep the version
     reload()            reloads the page (location.reload(), say)
   returns:
     check()             asks the server now and reloads as above; a promise of the newer version
                         on the server ('' when there is none or it cannot tell)
     newerVersion()      only asks: a promise of the newer version on the server, or ''
     stop()              stops checking when the page comes back into view
   Every input is required: a missing one is an error naming it. It has no stylesheet. */
export const newVersionReload = (() => {
  function checkInputs(options) {
    const needs = name => {
      throw new Error('A new version reload needs ' + name);
    };
    if (!options || typeof options !== 'object') needs('its options');
    if (!(options.page && typeof options.page.querySelectorAll === 'function'))
      needs('page, a document');
    if (typeof options.pageUrl !== 'string' || !options.pageUrl) needs('pageUrl, an address');
    if (!(options.fingerprintPattern instanceof RegExp && options.fingerprintPattern.global))
      needs('fingerprintPattern, a global regular expression');
    for (const key of ['canReload', 'reloadedFor', 'rememberReload', 'reload'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
  }

  /* The fingerprinted addresses of a page's scripts and stylesheets, in order. */
  const fingerprintsOf = (page, pattern) =>
    [
      ...[...page.querySelectorAll('script[type="importmap"]')].map(s => s.textContent || ''),
      ...[...page.querySelectorAll('script[src]')].map(s => s.getAttribute('src') || ''),
      ...[...page.querySelectorAll('link[rel="stylesheet"][href]')].map(
        l => l.getAttribute('href') || ''
      )
    ]
      .join('\n')
      .match(pattern) || [];

  function create(options) {
    checkInputs(options);
    const { page, pageUrl, fingerprintPattern } = options;

    async function newerVersion() {
      const here = new Set(fingerprintsOf(page, fingerprintPattern));
      if (!here.size) return '';
      try {
        const response = await fetch(pageUrl, { cache: 'no-store' });
        if (!response.ok) return '';
        const there = fingerprintsOf(
          new DOMParser().parseFromString(await response.text(), 'text/html'),
          fingerprintPattern
        );
        return there.some(address => !here.has(address)) ? there.join(' ') : '';
      } catch {
        return '';
      }
    }

    async function check() {
      const version = await newerVersion();
      if (!version || version === options.reloadedFor() || !options.canReload()) return version;
      options.rememberReload(version);
      options.reload();
      return version;
    }

    const onVisibility = () => {
      if (page.visibilityState === 'visible') check();
    };
    page.addEventListener('visibilitychange', onVisibility);
    check();

    return {
      check,
      newerVersion,
      stop: () => page.removeEventListener('visibilitychange', onVisibility)
    };
  }

  return { create };
})();
