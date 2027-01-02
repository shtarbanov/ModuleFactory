/* What changed since the last commit, leaving out what check.mjs itself writes into the pages (their
   versions and version number): for the version number (check.mjs) and for which tests to run
   (test.mjs). */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
// (git's warnings, such as about line endings, are left out of the output.)
export const git = (...args) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore']
  }).trim();

/* The pages, and the place of the version number in index.html. */
export const PAGES = ['index.html', 'scheduleEditorHelp.html'];
export const VERSION_NUMBER = /(<small id="versionNumber">)([^<]*)/;

/* A file as it was at the last commit, or null. */
export function committed(file) {
  try {
    return git('show', 'HEAD:' + file);
  } catch {
    // not in the last commit: a new file
    return null;
  }
}

/* A page without what check.mjs writes into it. */
export const withoutVersions = text =>
  text
    .replace(/\r\n/g, '\n')
    .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
    .replace(/\?v=[0-9a-f]*/g, '')
    .replace(VERSION_NUMBER, '$1')
    .trim();

/* The files changed since the last commit (new and removed ones too). */
export function changedFiles() {
  // (not through git(), whose trim() would take the first line's leading space)
  return execFileSync(
    'git',
    ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames'],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
  )
    .split('\0')
    .filter(Boolean)
    .map(entry => entry.slice(3))
    .filter(
      file =>
        !PAGES.includes(file) ||
        !existsSync(join(root, file)) ||
        withoutVersions(committed(file) ?? '') !==
          withoutVersions(readFileSync(join(root, file), 'utf8'))
    );
}
