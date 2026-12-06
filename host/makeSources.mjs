/* Writes host/sources.js: the text of every script of the page (each module's and host's), for
   the debugging panel's descriptions and code. The panel reads a file with fetch(); where a page
   cannot fetch its own files (the published artifact's frame), it loads host/sources.js with a
   script tag instead. Run it after changing any script, before publishing:
     node host/makeSources.mjs */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const OUTPUT = 'host/sources.js';

/* The .js files of the page: in host/ and in each module's folder (any folder with a script of
   its own name). */
function scripts() {
  const files = [];
  for (const name of readdirSync(root)) {
    const folder = join(root, name);
    if (!statSync(folder).isDirectory() || name.startsWith('.')) continue;
    if (name !== 'host' && !readdirSync(folder).includes(name + '.js')) continue;
    for (const file of readdirSync(folder))
      if (file.endsWith('.js')) files.push(relative(root, join(folder, file)).replace(/\\/g, '/'));
  }
  return files.filter(file => file !== OUTPUT).sort();
}

const texts = Object.fromEntries(
  scripts().map(file => [file, readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n')])
);
writeFileSync(
  join(root, OUTPUT),
  '/* Made by host/makeSources.mjs (do not edit): the text of every script of the page, for the\n' +
    '   debugging panel where it cannot fetch the files themselves. */\n' +
    'const pageSources = ' +
    JSON.stringify(texts, null, 1) +
    ';\n'
);
console.log('wrote ' + OUTPUT + ': ' + Object.keys(texts).length + ' scripts');
