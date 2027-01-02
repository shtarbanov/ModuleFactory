/* Tests: each module's tests are in the test/ folder in its own, run on its sample on the page or, for one
   that needs no screen, in Node.
     npm test                       the tests the changes since the last commit can affect
     npm test -- tilePanel tooltips those of the modules named
     npm test -- --all              every one
   A change can affect a test file when it is in what the file uses: itself, its module's folder,
   the scripts it names and the samples of its module, every script these import, and for a test
   on the page the page itself (PAGE_FILES), of whose samples only its module's. Another module that
   only the page or a sample uses (the page's tooltips) is not counted: it has its own tests, so a
   change to one module runs its tests, and those of the modules whose own scripts import it. check.mjs runs them after the lint and the types.
   A few files run at once, in one browser; each test has 5 seconds. A file where something ran out
   of time (a busy computer) runs again alone at the end, and that result counts. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, posix, relative } from 'node:path';
import { run } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { changedFiles, committed, git, withoutVersions } from './changedFiles.mjs';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const AT_ONCE = 3,
  TEST_TIME_LIMIT = 5000;
const PAGE_FILES = ['index.html', 'host/page.css', 'host/theme.css', 'package-lock.json'];

const filesIn = folder =>
  readdirSync(join(root, folder), { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name).slice(root.length).replaceAll('\\', '/'))
    .map(file => file.replace(/^\//, ''));
const textOf = file => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '');

/* The scripts a script imports, and for a test those it names by their path from the page. */
function scriptsNamed(file) {
  const text = textOf(file);
  return [
    ...[...text.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)].map(([, to]) =>
      posix.join(dirname(file), to)
    ),
    ...(file.endsWith('.test.mjs')
      ? [...text.matchAll(/'\.\/([^']+\.js)'/g)].map(([, to]) => to)
      : [])
  ].filter(to => existsSync(join(root, to)));
}

/* The module's folder a test file is for: what its test/ folder is in. */
const moduleFolder = file => dirname(dirname(file));

/* Every file test file `file` uses (but other modules only the page uses). */
function usedBy(file) {
  const folder = moduleFolder(file),
    used = new Set(),
    // the page's own scripts: its samples and helpers, and the Module Inspector but for its own tests
    isPages = name => name.startsWith('host/') && !name.startsWith(folder + '/'),
    follow = name => {
      if (used.has(name)) return;
      used.add(name);
      for (const to of scriptsNamed(name))
        if (!isPages(name) || isPages(to) || to.startsWith(folder + '/')) follow(to);
    };
  follow(file);
  const isOnPage = used.has(dirname(file) + '/samplePage.mjs');
  filesIn(folder)
    .filter(name => !name.includes('/test/'))
    .forEach(follow);
  if (isOnPage) {
    PAGE_FILES.forEach(name => used.add(name));
    // the samples made with the module
    for (const sample of filesIn('host').filter(name => name.endsWith('.js')))
      if (scriptsNamed(sample).some(to => to.startsWith(folder + '/'))) follow(sample);
  }
  // a module's stylesheets go with its scripts
  for (const name of [...used]) if (name.endsWith('.js')) used.add(name.replace(/\.js$/, '.css'));
  return used;
}

const all = git('ls-files', '--cached', '--others', '--exclude-standard')
    .split('\n')
    .filter(file => file.endsWith('.test.mjs') && existsSync(join(root, file)))
    .sort(),
  args = process.argv.slice(2),
  named = args.filter(arg => !arg.startsWith('--'));
for (const name of named)
  if (!all.some(file => basename(moduleFolder(file)) === name)) {
    console.log(`no tests in a folder ${name}/test/`);
    process.exit(1);
  }
/* index.html without its samples, and each sample by its module: a change to one module's sample
   is that module's alone. */
function samplesOn(html) {
  const samples = {};
  const rest = withoutVersions(html).replace(
    /<section class="sample[^"]*" id="(\w+)Sample">[\s\S]*?<\/section>/g,
    (section, name) => {
      samples[name] = section;
      return '';
    }
  );
  return { samples, rest };
}
const changed = changedFiles();
if (changed.includes('index.html')) {
  const before = samplesOn(committed('index.html') ?? ''),
    now = samplesOn(textOf('index.html'));
  if (before.rest === now.rest) {
    changed.splice(changed.indexOf('index.html'), 1);
    for (const name of Object.keys({ ...before.samples, ...now.samples }))
      if (before.samples[name] !== now.samples[name]) changed.push(name + '/');
  }
}
const files = args.includes('--all')
  ? all
  : all.filter(file => {
      const folder = moduleFolder(file);
      if (named.length) return named.includes(basename(folder));
      const used = usedBy(file);
      return changed.some(name => used.has(name) || name.startsWith(folder + '/'));
    });
console.log(`tests: ${files.length} of ${all.length} files to run`);

/* Runs these files, `atOnce` at a time: how many tests passed, and each failure. */
async function results(files, atOnce) {
  const failures = [];
  let passed = 0;
  for await (const { type, data } of run({
    files: files.map(file => join(root, file)),
    concurrency: atOnce,
    timeout: TEST_TIME_LIMIT,
    forceExit: false
  })) {
    if (type === 'test:pass' && data.details.type !== 'suite') passed++;
    if (type === 'test:fail' && data.details.type !== 'suite') {
      const error = data.details.error,
        file = relative(root, data.file || data.name).replaceAll('\\', '/');
      failures.push({
        file,
        name: data.name,
        message: String(error.cause?.stack || error.cause || error.message)
      });
    }
  }
  return { passed, failures };
}

if (files.length) {
  const start = Date.now(),
    browser = await chromium.launchServer();
  process.env.MODULES_BROWSER = browser.wsEndpoint();
  let { passed, failures } = await results(files, AT_ONCE);
  const late = [
    ...new Set(
      failures
        .filter(({ message }) => /timed out after|Timeout \d+ms exceeded/.test(message))
        .map(({ file }) => file)
    )
  ].filter(file => files.includes(file));
  if (late.length) {
    console.log(`ran out of time, run again alone: ${late.join(', ')}`);
    const again = await results(late, 1);
    failures = failures.filter(({ file }) => !late.includes(file)).concat(again.failures);
    passed = null;
  }
  await browser.close();
  for (const { file, name, message } of failures)
    console.log(`\nfailed  ${file}: ${name}\n${message.replace(/^/gm, '    ')}`);
  const seconds = Math.round((Date.now() - start) / 1000);
  console.log(
    `tests: ${failures.length} failed` +
      (passed === null ? '' : `, ${passed} passed`) +
      ` (${seconds} s)`
  );
  if (failures.length) process.exit(1);
}
