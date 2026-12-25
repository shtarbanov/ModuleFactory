/* Check: what to run before each commit.
     node developerScripts/check.mjs   (npm run check) lints the page's scripts and checks their
                                       types (lint.mjs, types.mjs: it stops here unless both
                                       pass), then writes the page's version and
                                       its version number
   The page's version (?v=3f9a1c2e) is a fingerprint of every script and stylesheet of the page,
   written after each file the pages (PAGES) load, and added to the files loaded from code
   (PAGE_VERSION, host/pageHelpers.js): a browser keeps files for a while (GitHub Pages: 10
   minutes), and the new version makes a refresh fetch them again once they change. The modules
   are ES modules, importing one another by plain paths, so each page's import map
   (<script type="importmap">) gives every module's script the version too. Every file of the page
   counts, but these developer scripts (.mjs), the development tools (package.json,
   package-lock.json, jsconfig.json, node_modules) and dotfiles.
   The version number (6.12.25.4) is what a person reads, beside the page's name: the last digit
   of the year, the month, the day, and which commit of that day the one about to be made is. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
// (git's warnings, such as about line endings, are left out of the output.)
const git = (...args) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore']
  }).trim();

const PAGES = ['index.html', 'scheduleEditorHelp.html'];

/* A fingerprint of every script and stylesheet of the page (line ends counted as \n, so it is the
   same on every computer), written after each local file the pages load. */
function writeVersion() {
  const hash = createHash('sha1');
  const files = git('ls-files', '--cached', '--others', '--exclude-standard')
    .split('\n')
    .filter(file => /\.(js|css)$/.test(file) && isPageFile(file) && existsSync(join(root, file)))
    .sort();
  for (const file of files)
    hash.update(file + '\n' + readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n'));
  const version = hash.digest('hex').slice(0, 8);
  const importMap =
    '<script type="importmap">{"imports":{' +
    scripts()
      .map(file => `"./${file}":"./${file}?v=${version}"`)
      .join(',') +
    '}}</script>';
  for (const page of PAGES) {
    const text = readFileSync(join(root, page), 'utf8'),
      versioned = text
        .replace(
          /\b(src|href)="([^"?#:]+\.(?:js|css))(?:\?v=[0-9a-f]*)?"/g,
          (tag, attribute, file) => `${attribute}="${file}?v=${version}"`
        )
        .replace(/<script type="importmap">[\s\S]*?<\/script>/, () => importMap);
    if (versioned !== text) writeFileSync(join(root, page), versioned);
  }
  console.log('page version: ' + version);
}

/* The version number, written into index.html. Days are counted in one time zone (UTC+9, the
   repository's), whichever computer commits, so the numbers only go up. With nothing to commit it
   is left as it is: it is the last commit's. */
function writeVersionNumber() {
  if (!git('status', '--porcelain')) return;
  const dayOf = milliseconds =>
    new Date(milliseconds + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const today = dayOf(Date.now()),
    commitsToday = git('log', '--format=%ct')
      .split('\n')
      .filter(seconds => dayOf(seconds * 1000) === today).length;
  const [year, month, day] = today.split('-').map(Number),
    number = [year % 10, month, day, commitsToday + 1].join('.');
  const page = join(root, 'index.html'),
    text = readFileSync(page, 'utf8'),
    place = /(<small id="versionNumber">)[^<]*/;
  if (!place.test(text)) throw new Error('index.html has no place for the version number');
  const numbered = text.replace(place, (all, tag) => tag + number);
  if (numbered !== text) writeFileSync(page, numbered);
  console.log('version number: ' + number);
}

const isPageFile = file =>
  !file.endsWith('.mjs') &&
  !['package.json', 'package-lock.json', 'jsconfig.json'].includes(file) &&
  !file.split('/').some(part => part.startsWith('.') || part === 'node_modules');

/* The .js files of the page: in host/ and in each module's folder (any folder with a script of
   its own name), and in the folders inside them. */
function scripts() {
  const files = [];
  const walk = folder => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.js')) files.push(relative(root, path).replace(/\\/g, '/'));
    }
  };
  for (const name of readdirSync(root)) {
    const folder = join(root, name);
    if (!statSync(folder).isDirectory() || name.startsWith('.')) continue;
    if (name === 'host' || readdirSync(folder).includes(name + '.js')) walk(folder);
  }
  return files.sort();
}

for (const [script, what] of [
  ['lint.mjs', 'the lint'],
  ['types.mjs', 'the types']
])
  try {
    execFileSync(process.execPath, [join(root, 'developerScripts', script)], {
      cwd: root,
      stdio: 'inherit'
    });
  } catch {
    console.log(`stopped: ${what} must pass first (once: npm install, for ESLint and TypeScript)`);
    process.exit(1);
  }
writeVersion();
writeVersionNumber();
