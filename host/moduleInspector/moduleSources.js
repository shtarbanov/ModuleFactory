/* Module sources: the part of the Module Inspector (moduleInspector.js) that reads the page's
   scripts: where a tile's code is, and each module's descriptions from the comment at the top of
   its main script.
   returns:
     fileText(file)          a promise of a script's text ('' when it cannot be read)
     codeOf(name, item)      a promise of where a tile's code is, { file, line }: item is
                             { key, value, where, calledFrom } (where: 'option', 'argument' or
                             'returned')
     descriptionsOf(name)    a promise of describe(key, where), a tile's description */
import { PAGE_VERSION } from '../pageHelpers.js';
/* global generatedPageSources -- made by host/generatedPageSources.js, a script loaded below */
export const moduleSources = (() => {
  /* Each file read once from the served page; where the page cannot fetch its own files (the
     published artifact's frame), from host/generatedPageSources.js, made by
     developerScripts/publish.mjs and loaded once by a script tag; it holds generatedPageSources. */
  const fileTexts = {};
  let sourcesLoaded = null;
  const bundledText = file =>
    (sourcesLoaded ??= new Promise(resolve => {
      const script = document.createElement('script');
      script.src = 'host/generatedPageSources.js' + PAGE_VERSION;
      script.onload = script.onerror = resolve;
      document.head.append(script);
    })).then(() =>
      typeof generatedPageSources === 'undefined' ? '' : generatedPageSources[file] || ''
    );
  const fileText = file =>
    (fileTexts[file] ??= fetch(file, { cache: 'no-cache' })
      .then(response => (response.ok ? response.text() : ''))
      .catch(() => '')
      .then(text => text || bundledText(file))
      .then(text => text.replace(/\r\n/g, '\n')));

  /* The page's scripts: those it loads with a tag, and the modules in its import map (the ES
     modules the page imports), without the page's version. */
  const pageScripts = () => {
    const importMap = document.querySelector('script[type="importmap"]');
    return [
      ...[...document.scripts].map(script => script.getAttribute('src')).filter(Boolean),
      ...Object.keys(importMap ? JSON.parse(importMap.textContent).imports : {})
    ].map(src => src.replace(/\?.*$/, '').replace(/^\.\//, ''));
  };
  const scriptsOf = name => pageScripts().filter(src => src.startsWith(name + '/'));
  const lineAt = (text, index) => text.slice(0, index).split('\n').length;
  /* The line (counted from 1) of the first of `lines` from `from` matching `pattern`, or 0. */
  function lineMatching(lines, pattern, from = 0, to = lines.length) {
    for (let i = Math.max(0, from); i < Math.min(to, lines.length); i++)
      if (pattern.test(lines[i])) return i + 1;
    return 0;
  }

  /* A function's code: where its own text is, in the files given first, then in every script of
     the page; null for a function without text of its own (a built-in one) */
  async function functionCode(func, files) {
    const source = func.toString().replace(/\r\n/g, '\n');
    if (/\{\s*\[native code\]\s*\}$/.test(source)) return null;
    for (const file of [...new Set([...files, ...pageScripts()])]) {
      const text = await fileText(file),
        index = text.indexOf(source);
      if (index >= 0) return { file, line: lineAt(text, index) };
    }
    return null;
  }

  // lines after the call where the options given are looked for
  const OPTIONS_LINES = 120;
  /* Where a setting was given: its key in the options of the call (key: value, a method key(…),
     or the shorthand { key }), or the call itself. */
  async function givenCode({ file, line }, key, where) {
    if (where !== 'option') return { file, line };
    const lines = (await fileText(file)).split('\n');
    for (const pattern of [
      '^\\s*' + key + '\\s*:',
      '^\\s*(async\\s+)?' + key + '\\s*\\(',
      '[{,\\s]' + key + '\\s*[,}]'
    ]) {
      const found = lineMatching(lines, new RegExp(pattern), line - 1, line + OPTIONS_LINES);
      if (found) return { file, line: found };
    }
    return { file, line };
  }

  // lines after the module's return where its outputs are looked for
  const RETURN_LINES = 80;
  /* Where a returned value that is not a function is: its key in the object create returns (the
     least indented `return {` of the main script but the one giving create, or `return
     controls;` and then where `controls = {` is). */
  async function returnedCode(name, key) {
    const main = name + '/' + name + '.js',
      lines = (await fileText(main)).split('\n');
    let returnLine = 0,
      returnedName = null,
      returnIndent = Infinity;
    lines.forEach((text, i) => {
      if (/return\s*\{\s*(create|loop)\s*\}/.test(text)) return;
      const object = /^\s*return\s*\{/.test(text),
        named = text.match(/^\s*return\s+([\w$]+)\s*;/),
        indent = text.search(/\S/);
      if ((object || named) && indent <= returnIndent)
        [returnLine, returnedName, returnIndent] = [i + 1, named ? named[1] : null, indent];
    });
    if (returnedName)
      returnLine = lineMatching(
        lines,
        new RegExp('\\b(const|let|var)\\s+' + returnedName + '\\s*=\\s*\\{')
      );
    const keyLine = lineMatching(
      lines,
      // not in a comment line
      new RegExp('^(?!\\s*(//|/\\*|\\*))(.*[{,\\s])?' + key + '\\s*(:|,|\\}|\\(|$)'),
      returnLine - 1,
      returnLine + RETURN_LINES
    );
    return { file: main, line: keyLine || returnLine || 1 };
  }

  /* Where a tile's code is: a function's own text (in the file that gave it, or the module's
     scripts); else where a setting was given, or where a returned value is named. */
  async function codeOf(name, { key, value, where, calledFrom }) {
    const given = where !== 'returned' && calledFrom;
    if (typeof value === 'function') {
      const found = await functionCode(value, given ? [calledFrom.file] : scriptsOf(name));
      if (found) return found;
    }
    return given ? givenCode(calledFrom, key, where) : returnedCode(name, key);
  }

  /* Descriptions, from the comment at the top of a module's main script, which lists its options
     after "options:" and what it returns after "returns:", one to a line (`key   what it is`, or
     `a, b   what they are`, each key perhaps with its parameters, longer ones going on in lines
     indented further); an argument of
     create (container) is the sentence calling create. Each module's are read once, as
     describe(key, where). */
  const descriptionTexts = {};
  function descriptionsOf(name) {
    return (descriptionTexts[name] ??= fileText(name + '/' + name + '.js').then(text => {
      const lines = (text.match(/^\/\*([\s\S]*?)\*\//) || ['', ''])[1].split('\n');
      /* One list, { key: text } */
      function list(title) {
        const start = lines.findIndex(line =>
            new RegExp('^\\s*' + title + '\\b.*:\\s*$').test(line)
          ),
          entries = {};
        if (start < 0) return entries;
        const entryIndent = (lines[start + 1] || '').search(/\S/);
        let keys = [];
        for (const line of lines.slice(start + 1)) {
          const indent = line.search(/\S/);
          if (indent < entryIndent) break;
          if (indent === entryIndent) {
            // the keys (each perhaps with its parameters), then the text after a space
            const [, head, rest = ''] = line
              .trim()
              .match(/^([\w$]+(?:\([^)]*\))?(?:,\s*[\w$]+(?:\([^)]*\))?)*)(?:\s+(.*))?$/) || [
              '',
              ''
            ];
            keys = head
              .split(/,\s*/)
              .map(part => (part.match(/^[\w$]+/) || [''])[0])
              .filter(Boolean);
            for (const key of keys) entries[key] = rest;
          } else for (const key of keys) entries[key] = (entries[key] + ' ' + line.trim()).trim();
        }
        return entries;
      }
      const options = list('options'),
        returns = list('returns'),
        createSentence = (
          lines
            .join(' ')
            .replace(/\s+/g, ' ')
            .split(/(?<=\.)\s+/)
            .find(sentence => /\.(create|loop)\(/.test(sentence)) || ''
        ).trim();
      return (key, where) =>
        where === 'returned'
          ? returns[key] || ''
          : where === 'argument'
            ? createSentence
            : options[key] || '';
    }));
  }

  return { fileText, codeOf, descriptionsOf };
})();
