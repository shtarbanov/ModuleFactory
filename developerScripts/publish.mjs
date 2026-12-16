/* Publish: what to send, and what to remove, when the Module Factory is republished to its
   claude.ai artifact.
     node developerScripts/publish.mjs              lints the page's scripts and checks their types
                                                    (lint.mjs, types.mjs: it stops here unless
                                                    both pass), writes
                                                    host/generatedPageSources.js and the page's
                                                    version, then lists the files
     node developerScripts/publish.mjs --published  after publishing: remembers the last commit
                                                    as published
   host/generatedPageSources.js holds the text of every script of the page (each module's and
   host's, any folder down), for the Module Inspector's descriptions and code: it reads a file with
   fetch(), and where a page cannot fetch its own files (the published artifact's frame) it loads
   host/generatedPageSources.js with a script tag instead. The files listed are those changed since
   the last published commit (committed or not), kept in .lastPublishedCommit (not in git: it is
   about this machine's publishing). Every file of the page counts, but these developer scripts
   (.mjs), the development tools (package.json, package-lock.json, jsconfig.json, node_modules) and dotfiles.
   The page's version (?v=3f9a1c2e) is a fingerprint of every script and stylesheet of the page,
   written after each file the pages (PAGES) load, and added to the files loaded from code
   (PAGE_VERSION, host/pageHelpers.js): a browser keeps files for a while (GitHub Pages: 10
   minutes), and the new version makes a refresh fetch them again once they change. The modules
   are ES modules, importing one another by plain paths, so each page's import map
   (<script type="importmap">) gives every module's script the version too. Run it before each
   commit. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const SOURCES = 'host/generatedPageSources.js';
const RECORD = join(root, '.lastPublishedCommit');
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
  return files.filter(file => file !== SOURCES).sort();
}

function writeSources() {
  const texts = Object.fromEntries(
    scripts().map(file => [file, readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n')])
  );
  writeFileSync(
    join(root, SOURCES),
    '/* Made by developerScripts/publish.mjs (do not edit): the text of every script of the\n' +
      '   page, for the Module Inspector where it cannot fetch the files themselves. */\n' +
      'const generatedPageSources = ' +
      JSON.stringify(texts, null, 1) +
      ';\n'
  );
  console.log('wrote ' + SOURCES + ': ' + Object.keys(texts).length + ' scripts');
}

if (process.argv.includes('--published')) {
  const commit = git('rev-parse', 'HEAD');
  if (git('status', '--porcelain'))
    console.log('note: some files have uncommitted changes, which the commit does not hold');
  writeFileSync(RECORD, commit + '\n');
  console.log(`published: ${commit.slice(0, 7)} ${git('log', '-1', '--format=%s')}`);
} else {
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
      console.log(
        `stopped: ${what} must pass first (once: npm install, for ESLint and TypeScript)`
      );
      process.exit(1);
    }
  writeSources();
  writeVersion();
  if (!existsSync(RECORD)) {
    console.log(
      'No published commit recorded yet. After the next publish, run:\n' +
        '  node developerScripts/publish.mjs --published'
    );
    process.exit(1);
  }
  const published = readFileSync(RECORD, 'utf8').trim();
  const send = new Set(),
    remove = new Set();
  // Tracked files, from the published commit to the files as they are now.
  for (const line of git('diff', '--name-status', '-M', published).split('\n').filter(Boolean)) {
    const [status, ...files] = line.split('\t');
    if (status === 'D') remove.add(files[0]);
    else if (status.startsWith('R')) {
      remove.add(files[0]);
      send.add(files[1]);
    } else send.add(files[files.length - 1]);
  }
  // New files not yet in git.
  for (const file of git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean))
    send.add(file);
  const list = set => [...set].filter(isPageFile).sort();
  const toSend = list(send),
    toRemove = list(remove);
  console.log(`since ${published.slice(0, 7)} ${git('log', '-1', '--format=%s', published)}`);
  if (!toSend.length && !toRemove.length) console.log('nothing to publish');
  if (toSend.length) console.log('send:    ' + toSend.join(', '));
  if (toRemove.length) console.log('remove:  ' + toRemove.join(', '));
}
