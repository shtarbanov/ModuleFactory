/* Module sources: the part of the Module Inspector (moduleInspector.js) that reads the page's
   scripts: where a tile's code is, and each module's descriptions from the comment at the top of
   its main script.
   returns:
     fileText(file)          a promise of a script's text ('' when it cannot be read)
     codeOf(name, item)      a promise of where a tile's code is, { file, line }: item is
                             { key, value, where, calledFrom } (where: 'option', 'argument',
                             'returned', or 'unset' for an optional setting the page left out)
     descriptionsOf(name)    a promise of describe(key, where), a tile's description
     referenceOf(name)       a promise of what the module's comment lists, { options, returns, lines }
                             (lines: the comment's), for its help page and its optional settings */
// @ts-check
/** Where some code is: a file of the page and a line in it (from 1).
 * @typedef {{ file: string, line: number }} CodePlace */
/** A tile of the Module Inspector: an input or output of a module, and where the page made it.
 * @typedef {{ key: string, value: any, where: string, calledFrom?: CodePlace | null }} ModuleTile */
/** An option of a module, or something it returns: its name (or names) with its parameters, and what
 * it is, in its parts (each named, or not); and whether it is an option that can be left out.
 * @typedef {{ head: string, parts: { name: string, text: string }[], optional: boolean }} ReferenceEntry */
export const moduleSources = (() => {
  /* Each file read once from the served page. */
  /** @type {Record<string, Promise<string>>} */
  const fileTexts = {};
  const fileText = (/** @type {string} */ file) =>
    (fileTexts[file] ??= fetch(file, { cache: 'no-cache' })
      .then(response => (response.ok ? response.text() : ''))
      .catch(() => '')
      .then(text => text.replace(/\r\n/g, '\n')));

  /* The page's scripts: those it loads with a tag, and the modules in its import map (the ES
     modules the page imports), without the page's version. */
  const pageScripts = () => {
    const importMap = document.querySelector('script[type="importmap"]');
    return [
      .../** @type {string[]} (those with a src) */ (
        [...document.scripts].map(script => script.getAttribute('src')).filter(Boolean)
      ),
      ...Object.keys(importMap ? JSON.parse(String(importMap.textContent)).imports : {})
    ].map(src => src.replace(/\?.*$/, '').replace(/^\.\//, ''));
  };
  const scriptsOf = (/** @type {string} */ name) =>
    pageScripts().filter(src => src.startsWith(name + '/'));
  const lineAt = (/** @type {string} */ text, /** @type {number} */ index) =>
    text.slice(0, index).split('\n').length;
  /* The line (counted from 1) of the first of `lines` from `from` matching `pattern`, or 0. */
  /** @param {string[]} lines @param {RegExp} pattern */
  function lineMatching(lines, pattern, from = 0, to = lines.length) {
    for (let i = Math.max(0, from); i < Math.min(to, lines.length); i++)
      if (pattern.test(lines[i])) return i + 1;
    return 0;
  }

  /* A function's code: where its own text is, in the files given first, then in every script of
     the page; null for a function without text of its own (a built-in one) */
  /** @param {Function} func @param {string[]} files @returns {Promise<CodePlace | null>} */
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
  /** @param {CodePlace} place @param {string} key @param {string} where @returns {Promise<CodePlace>} */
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
     least indented `return {` of the main script but the module's own, which gives create or
     loop and perhaps more, or `return controls;` and then where `controls = {` is). */
  /** @param {string} name @param {string} key @returns {Promise<CodePlace>} */
  async function returnedCode(name, key) {
    const main = name + '/' + name + '.js',
      lines = (await fileText(main)).split('\n');
    let returnLine = 0,
      returnedName = /** @type {string | null} */ (null),
      returnIndent = Infinity;
    lines.forEach((/** @type {string} */ text, /** @type {number} */ i) => {
      if (/return\s*\{\s*(create|loop)\b[^}]*\}/.test(text)) return;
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
  /** @param {string} name @param {ModuleTile} tile @returns {Promise<CodePlace>} */
  async function codeOf(name, { key, value, where, calledFrom }) {
    // not in the page's code: where the module's comment lists it
    if (where === 'unset') {
      const file = name + '/' + name + '.js',
        lines = (await fileText(file)).split('\n');
      return { file, line: lineMatching(lines, new RegExp('^\\s+' + key + '\\b')) || 1 };
    }
    const given = where !== 'returned' && calledFrom;
    if (typeof value === 'function') {
      const found = await functionCode(value, given ? [calledFrom.file] : scriptsOf(name));
      if (found) return found;
    }
    return given ? givenCode(calledFrom, key, where) : returnedCode(name, key);
  }

  /* The reference of a module, from the comment at the top of its main script, which lists its
     options after "options:" and what it returns after "returns:", one to a line (`key   what it
     is`, or `a, b   what they are`, each key perhaps with its parameters, longer ones going on in
     lines indented further, which may list parts of their own, each `part   what it is`). Each
     module's is read once. */
  const HEAD = /^([\w$]+(?:\([^)]*\))?(?:,\s*[\w$]+(?:\([^)]*\))?)*)(?:\s+(.*))?$/,
    PART = /^([\w$]+(?:\([^)]*\))?)\s{2,}(.*)$/;
  /** @param {string[]} lines the comment's @param {string} title @returns {ReferenceEntry[]} */
  function entriesOf(lines, title) {
    const start = lines.findIndex(line => new RegExp('^\\s*' + title + '\\b.*:\\s*$').test(line)),
      entries = /** @type {ReferenceEntry[]} */ ([]);
    if (start < 0) return entries;
    const entryIndent = (lines[start + 1] || '').search(/\S/);
    // how far the part being read is indented (0: none)
    let partIndent = 0;
    for (const line of lines.slice(start + 1)) {
      const indent = line.search(/\S/),
        text = line.trim();
      if (indent < entryIndent) break;
      if (indent === entryIndent) {
        // the keys, then the text after a space
        const [, head, rest = ''] = text.match(HEAD) || ['', text];
        entries.push({ head, parts: [{ name: '', text: rest }], optional: false });
        partIndent = 0;
        continue;
      }
      const { parts } = entries[entries.length - 1],
        last = parts[parts.length - 1],
        part = text.match(PART);
      // a part of its own: named, or an object after the text announcing it or another one
      if (part || (/^\[?\{/.test(text) && /[:}]$/.test(last.text))) {
        parts.push(part ? { name: part[1], text: part[2] } : { name: '', text });
        partIndent = indent;
      } else if (indent < partIndent) {
        // after the parts, the entry's own text again
        parts.push({ name: '', text });
        partIndent = 0;
      } else last.text = (last.text + ' ' + text).trim();
    }
    return entries;
  }
  // an entry's name, without parameters
  const keyOf = (/** @type {ReferenceEntry} */ { head }) => head.replace(/\W.*$/, '');
  /** @type {Record<string, Promise<{ lines: string[], options: ReferenceEntry[], returns: ReferenceEntry[] }>>} */
  const references = {};
  /** @param {string} name */
  function referenceOf(name) {
    return (references[name] ??= fileText(name + '/' + name + '.js').then(text => {
      const lines = (text.match(/^\/\*([\s\S]*?)\*\//) || ['', ''])[1].split('\n');
      const options = entriesOf(lines, 'options'),
        // its options' type, where one that can be left out is in brackets: @property {…} [name]
        type = (text.match(/@typedef \{object\} \w*Options\n([\s\S]*?)\*\//) || ['', ''])[1],
        optional = [...type.matchAll(/@property \{.*\} \[(\w+)\]/g)].map(found => found[1]);
      for (const entry of options) entry.optional = optional.includes(keyOf(entry));
      return { lines, options, returns: entriesOf(lines, 'returns') };
    }));
  }

  /* Descriptions of a module's tiles, from its reference; an argument of create (container) is the
     sentence calling create. */
  /** @param {ReferenceEntry[]} entries @returns {Record<string, string>} */
  const textsByKey = entries =>
    Object.fromEntries(
      entries.flatMap(({ head, parts }) => {
        const text = parts
          .map(part => (part.name + ' ' + part.text).trim())
          .join(' ')
          .trim();
        // each of its keys, without parameters
        return head
          .replace(/\([^)]*\)/g, '')
          .split(/,\s*/)
          .map(key => [key, text]);
      })
    );
  /** @typedef {(key: string, where: string) => string} Describe */
  /** @param {string} name @returns {Promise<Describe>} */
  async function descriptionsOf(name) {
    const { lines, ...reference } = await referenceOf(name),
      options = textsByKey(reference.options),
      returns = textsByKey(reference.returns),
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
  }

  return { fileText, codeOf, referenceOf, descriptionsOf };
})();
