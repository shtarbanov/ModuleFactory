/* Module help: a help page for each module, in a window over the page (floatingWindow.js, as the
   one with a tile's code): what the module is for, how to use it and what to know
   (moduleHelpTexts.js), how to put it in a page, its settings and functions (from the comment at
   the top of its script, moduleSources.js) and the script of its sample. The ? at the top right
   of a module's tile opens it (moduleSwitches.js), as do the links to it in other help pages; one
   opened while the window is open takes its place there.
   returns:
     has(name)           whether a module has a help page
     open(name, button)  shows it; closed with Escape, the focus goes back to button */
// @ts-check
import { floatingWindow } from './floatingWindow.js';
import { MODULE_HELP_TEXTS } from './moduleHelpTexts.js';
import { moduleRecorder } from './moduleRecorder.js';
import { moduleSources } from './moduleSources.js';
/** @import { ReferenceEntry } from './moduleSources.js' */
export const moduleHelp = (() => {
  const helpWindow = floatingWindow.create({
    id: 'moduleHelpWindow',
    title: 'Help',
    width: 720,
    onClose: () => {}
  });
  const page = document.createElement('article');
  page.className = 'moduleHelp';
  helpWindow.area.append(page);

  /** @type {Record<string, string>} */
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const escaped = (/** @type {string} */ text) => text.replace(/[&<>"]/g, c => ENTITIES[c]);
  const link = (/** @type {string} */ name) =>
    '<button type="button" class="moduleHelpLink" data-help="' + name + '">' + name + '</button>';
  // a text, what is between ` as code, or as a link when it is a module with a help page
  const prose = (/** @type {string} */ text) =>
    escaped(text).replace(/`([^`]+)`/g, (all, code) =>
      has(code) ? link(code) : '<code>' + code + '</code>'
    );
  const section = (/** @type {string} */ title, /** @type {string} */ content) =>
    content && '<section><h3>' + title + '</h3>' + content + '</section>';
  const bullets = (/** @type {string[]} */ lines) =>
    '<ul>' + lines.map(line => '<li>' + prose(line) + '</li>').join('') + '</ul>';
  const code = (/** @type {string} */ text) => '<pre>' + escaped(text) + '</pre>';
  const reference = (/** @type {ReferenceEntry[]} */ entries) =>
    entries.length
      ? '<dl>' +
        entries
          .map(
            ({ head, parts, optional }) =>
              '<dt>' +
              escaped(head) +
              (optional ? ' <small>optional</small>' : '') +
              '</dt>' +
              parts
                .filter(({ text }) => text)
                .map(({ name, text }) =>
                  name
                    ? '<dd class="part"><code>' + escaped(name) + '</code> ' + escaped(text) + '</dd>'
                    : '<dd>' + escaped(text) + '</dd>'
                )
                .join('')
          )
          .join('') +
        '</dl>'
      : '';

  const has = (/** @type {string} */ name) => Object.hasOwn(MODULE_HELP_TEXTS, name);
  // how to try a module on this page: what its tile says, or its help text
  const tryIt = (/** @type {string} */ name) =>
    MODULE_HELP_TEXTS[name].tryIt ||
    String(document.querySelector('#' + name + 'Sample .sampleHint')?.textContent)
      .replace(/\s+/g, ' ')
      .trim();
  /* The lines that put it in a page: its stylesheet, if it has one, and its script */
  /** @param {string} name */
  function setUp(name) {
    const hasStylesheet = !!document.querySelector(
        'link[href^="' + name + '/' + name + '.css"]'
      ),
      make = MODULE_HELP_TEXTS[name].make || 'create(options)';
    return (
      (hasStylesheet
        ? '<link rel="stylesheet" href="' + name + '/' + name + '.css" />\n\n'
        : '') +
      '<script type="module">\n' +
      `  import { ${name} } from './${name}/${name}.js';\n` +
      `  const my${name[0].toUpperCase() + name.slice(1)} = ${name}.${make};\n` +
      '</script>'
    );
  }

  // the module whose page is shown, or being read
  let shown = '';
  /** @param {string} name @param {HTMLElement} button */
  async function open(name, button) {
    shown = name;
    const text = MODULE_HELP_TEXTS[name],
      file = 'host/' + text.example,
      [{ options, returns }, describe, sample] = await Promise.all([
        moduleSources.referenceOf(name),
        moduleSources.descriptionsOf(name),
        moduleSources.fileText(file)
      ]);
    // (another one was opened meanwhile)
    if (shown !== name) return;
    helpWindow.setTitle(name + ' help');
    page.innerHTML =
      '<p class="moduleHelpWhat">' +
      prose(text.what) +
      '</p>' +
      section('Try it here', '<p>' + prose(tryIt(name)) + '</p>') +
      section('How to use it', bullets(text.use)) +
      section('Good to know', bullets(text.know)) +
      section(
        'Put it in your page',
        '<p>' +
          prose('Copy the `' + name + '/` folder beside your page, then add:') +
          '</p>' +
          code(setUp(name)) +
          '<p>' +
          prose(
            '`options` holds the settings below. ' +
              (options.some(option => option.optional)
                ? 'All of them are needed, except those marked optional.'
                : 'All of them are needed.')
          ) +
          '</p>'
      ) +
      section('Settings (options)', reference(options)) +
      section('What you get back', reference(returns)) +
      section(
        'On the module itself',
        reference(
          moduleRecorder.ownFunctions(name).map(([key, func]) => ({
            head: name + '.' + key + '(' + moduleRecorder.parameterNames(func).join(', ') + ')',
            parts: [{ name: '', text: describe(key, 'own') }],
            optional: false
          }))
        )
      ) +
      section(
        'Example',
        sample &&
          '<details><summary>Show the code of this page’s sample</summary>' +
            code(sample) +
            '</details>'
      ) +
      section('Related', '<p class="moduleHelpRelated">' + text.related.map(link).join(' ') + '</p>');
    helpWindow.openFrom(button);
    helpWindow.area.scrollTo(0, 0);
    opener = button;
  }
  /** @type {HTMLElement} */
  let opener = page;
  page.addEventListener('click', event => {
    const pressed = /** @type {Element} */ (event.target).closest('button');
    if (pressed?.dataset.help) open(pressed.dataset.help, opener);
  });

  return { has, open };
})();
