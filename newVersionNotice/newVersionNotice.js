/* New version notice: the one thing a host page uses. newVersionNotice.create(options) tells a
   person when the server has a newer page than the one their browser kept (a host such as GitHub
   Pages lets a browser keep a page for minutes, so a reload can still show the old one), with a
   button to reload and one to put it off; it never reloads by itself. Each of the page's scripts
   and stylesheets carries a fingerprint in its address (in its import map's text, each script's
   src and each stylesheet's href: the addresses fingerprintPattern matches); the page on the
   server is newer when it has a fingerprinted address the page does not (so scripts and
   stylesheets the page adds as it runs do not count). It asks the server for pageUrl past the
   browser's cache as it is made and each time the page comes back into view, and shows the notice
   near the bottom of the page when the server's is newer. Put off, the notice goes until the page
   next comes back into view. It offers each version on the server until the person reloads for
   it: the host remembers that one (reloadedFor, rememberReloadedFor), so a cache that keeps
   giving the old page cannot make it offer the same version again and again. A page with no
   fingerprints to compare, or one the server does not give, is left as it is. Like every module
   it is a block: it knows nothing of the page and takes everything as inputs, with no defaults.

   options:
     page                the page whose fingerprints are compared (document)
     pageUrl             the address of the same page on the server, to ask for
     fingerprintPattern  a global regular expression matching one fingerprinted address, for
                         example /[\w./-]+\?v=[0-9a-f]+/g
     reloadedFor()       the version (8 hex digits made from the server page's fingerprinted
                         addresses, which tell its versions apart) the person last reloaded
                         for, as the host remembered it, or '' or null
     rememberReloadedFor(version)  called when the reload button is pressed, just before reload()
     reload()            reloads the page (location.reload(), say)
     id                  the notice element's id
     parent              the element the notice is put in (it is placed with position: fixed)
     bottom              pixels from the bottom of the window to the notice
     textFor(serverPage) a promise of the notice's text, given the newer page on the server (a
                         Document), so the host can name the version it holds; for example
                         'A new version, v6.12.15.10, is online.'
     reloadLabel         the reload button's text, for example 'Reload'
     laterLabel          the put-off button's text, for example 'Not now'
     colors              surface, line, accent (the stripe on the left), text, buttonBackground,
                         buttonHover (a hovered button's border); any CSS colors; shadow, a CSS
                         box-shadow
     font                the notice's CSS font, for example '13.5px/1.45 system-ui, sans-serif'
     buttonFont          the buttons' CSS font
   returns:
     element             the notice element
     check()             asks the server now and, as above, shows the notice; a promise of the
                         newer version on the server ('' when there is none or it cannot tell)
     newerVersion()      only asks: a promise of the newer version on the server, or ''
     stop()              hides the notice and stops checking when the page comes back into view
   Every input is required: a missing one is an error naming it.
   Its stylesheet is newVersionNotice/newVersionNotice.css. */
export const newVersionNotice = (() => {
  function checkInputs(options) {
    const needs = name => {
      throw new Error('A new version notice needs ' + name);
    };
    if (!options || typeof options !== 'object') needs('its options');
    if (!(options.page && typeof options.page.querySelectorAll === 'function'))
      needs('page, a document');
    if (typeof options.pageUrl !== 'string' || !options.pageUrl) needs('pageUrl, an address');
    if (!(options.fingerprintPattern instanceof RegExp && options.fingerprintPattern.global))
      needs('fingerprintPattern, a global regular expression');
    for (const key of ['reloadedFor', 'rememberReloadedFor', 'reload', 'textFor'])
      if (typeof options[key] !== 'function') needs(key + ', a function');
    for (const key of ['id', 'reloadLabel', 'laterLabel', 'font', 'buttonFont'])
      if (typeof options[key] !== 'string') needs(key + ', a text');
    if (!(options.parent instanceof Element)) needs('parent, an element');
    if (!(options.bottom >= 0)) needs('bottom, in pixels');
    for (const key of [
      'surface',
      'line',
      'accent',
      'text',
      'buttonBackground',
      'buttonHover',
      'shadow'
    ])
      if (!(options.colors && typeof options.colors[key] === 'string')) needs('colors.' + key);
  }

  /* A version: 8 hex digits made from a page's fingerprinted addresses (FNV-1a), short to keep. */
  const versionOf = addresses => {
    let hash = 0x811c9dc5;
    for (const c of addresses.join(' ')) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193);
    return (hash >>> 0).toString(16).padStart(8, '0');
  };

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

  function makeNotice(options) {
    const element = document.createElement('div');
    element.id = options.id;
    element.className = 'newVersionNotice';
    element.setAttribute('role', 'status');
    element.hidden = true;
    const text = document.createElement('span'),
      buttons = document.createElement('span'),
      button = (className, label) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'newVersionNoticeButton ' + className;
        b.textContent = label;
        b.style.font = options.buttonFont;
        return b;
      },
      reloadButton = button('newVersionNoticeNow', options.reloadLabel),
      laterButton = button('newVersionNoticeLater', options.laterLabel);
    text.className = 'newVersionNoticeText';
    buttons.className = 'newVersionNoticeButtons';
    buttons.append(reloadButton, laterButton);
    element.append(text, buttons);
    for (const [name, value] of Object.entries({
      ...options.colors,
      bottom: options.bottom + 'px'
    }))
      element.style.setProperty(
        '--newVersionNotice-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()),
        value
      );
    element.style.font = options.font;
    options.parent.append(element);
    return { element, text, reloadButton, laterButton };
  }

  function create(options) {
    checkInputs(options);
    const { page, pageUrl, fingerprintPattern } = options;
    const { element, text, reloadButton, laterButton } = makeNotice(options);

    /* The newer page on the server and its version, or null. */
    async function newerPage() {
      const here = new Set(fingerprintsOf(page, fingerprintPattern));
      if (!here.size) return null;
      try {
        const response = await fetch(pageUrl, { cache: 'no-store' });
        if (!response.ok) return null;
        const serverPage = new DOMParser().parseFromString(await response.text(), 'text/html'),
          there = fingerprintsOf(serverPage, fingerprintPattern);
        return there.some(address => !here.has(address))
          ? { serverPage, version: versionOf(there) }
          : null;
      } catch {
        return null;
      }
    }
    const newerVersion = async () => (await newerPage())?.version || '';

    // the version the notice offers
    let offered = '';
    async function check() {
      const newer = await newerPage();
      if (!newer) return '';
      if (newer.version !== options.reloadedFor()) {
        text.textContent = await options.textFor(newer.serverPage);
        offered = newer.version;
        element.hidden = false;
      }
      return newer.version;
    }

    reloadButton.addEventListener('click', () => {
      element.hidden = true;
      options.rememberReloadedFor(offered);
      options.reload();
    });
    laterButton.addEventListener('click', () => (element.hidden = true));
    const onVisibility = () => {
      if (page.visibilityState === 'visible') check();
    };
    page.addEventListener('visibilitychange', onVisibility);
    check();

    return {
      element,
      check,
      newerVersion,
      stop() {
        element.hidden = true;
        page.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }

  return { create };
})();
