/* Lint: checks every script of the page (each module's and host's, as ES modules) and the tests for likely
   mistakes: names used but never defined, names declared twice, names that hide an outer one,
   names defined or imported but never used, == or != but against null, a let never assigned
   again, var, an empty catch not saying why (emptyCatchRule.mjs); and no scripts that import each other in a loop (each imports only the files below
   it, and one that must call a file above it is given the function, as scheduleEditor.js gives its
   parts theirs). The same rules as PneumaticStudio's lint, which checks the modules again once
   they are copied there. 0 errors and 0 warnings are required: it exits with 1 otherwise.
   check.mjs runs it first.
     npm install      once, for ESLint
     npm run lint */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import globals from 'globals';
import * as espree from 'espree';
import { emptyCatchRule } from './emptyCatchRule.mjs';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8'
})
  .split('\n')
  // (not one removed since the last commit)
  .filter(file => file && existsSync(join(root, file)));
const files = listed.filter(file => file.endsWith('.js')),
  testFiles = listed.filter(file => /(^|\/)test\/[^/]+\.mjs$/.test(file));

const linterWith = (names, changedRules = {}) =>
  new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: {
      languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: names },
      plugins: { own: { rules: { emptyCatch: emptyCatchRule } } },
      rules: {
        'no-undef': 'error',
        'no-redeclare': 'error',
        'no-shadow': ['warn', { builtinGlobals: false }],
        'no-unused-vars': ['warn', { vars: 'all', args: 'none', caughtErrors: 'none' }],
        eqeqeq: ['error', 'smart'],
        'prefer-const': 'warn',
        'no-var': 'error',
        'own/emptyCatch': 'error',
        ...changedRules
      }
    }
  });

let errors = 0,
  warnings = 0;
/* The tests (each module's in its folder's test/, .mjs) run in Node, their functions for the page in the browser with the names
   the page's scripts export (put on window by the tests' samplePage.mjs); what such a function is given
   keeps its name there, so a name may hide an outer one. */
const exported = Object.fromEntries(
  files.flatMap(file =>
    [
      ...readFileSync(join(root, file), 'utf8').matchAll(
        /^export (?:async )?(?:const|let|function) ([\w$]+)/gm
      )
    ].map(([, name]) => [name, 'readonly'])
  )
);
const results = [
  ...(await linterWith(globals.browser).lintFiles(files)),
  ...(await linterWith(
    { ...globals.browser, ...globals.node, ...exported },
    { 'no-shadow': 'off' }
  ).lintFiles(testFiles))
];
for (const result of results) {
  const file = result.filePath.slice(root.length + 1).replace(/\\/g, '/');
  for (const m of result.messages)
    console.log(`${m.severity === 2 ? 'error' : 'warning'}  ${file}:${m.line}  ${m.message}`);
  errors += result.errorCount;
  warnings += result.warningCount;
}
/* Import loops: the groups of scripts that reach each other through their imports (Tarjan's
   strongly connected components), each an error naming every file's imports in it. */
const imports = {};
for (const file of files) {
  const program = espree.parse(readFileSync(join(root, file), 'utf8'), {
    ecmaVersion: 'latest',
    sourceType: 'module'
  });
  imports[file] = program.body
    .filter(node => node.type === 'ImportDeclaration' && node.source.value.startsWith('.'))
    .map(node => posix.normalize(posix.join(posix.dirname(file), node.source.value)))
    .filter(to => files.includes(to));
}
const loops = [];
{
  let next = 0;
  const index = new Map(),
    low = new Map(),
    stack = [],
    onStack = new Set();
  const connect = file => {
    index.set(file, next);
    low.set(file, next++);
    stack.push(file);
    onStack.add(file);
    for (const to of imports[file]) {
      if (!index.has(to)) {
        connect(to);
        low.set(file, Math.min(low.get(file), low.get(to)));
      } else if (onStack.has(to)) low.set(file, Math.min(low.get(file), index.get(to)));
    }
    if (low.get(file) !== index.get(file)) return;
    const group = [];
    let member;
    do {
      member = stack.pop();
      onStack.delete(member);
      group.push(member);
    } while (member !== file);
    if (group.length > 1) loops.push(group.sort());
  };
  for (const file of files) if (!index.has(file)) connect(file);
}
for (const group of loops) {
  console.log(`error  import loop among ${group.length} files:`);
  for (const file of group)
    console.log(
      `         ${file} imports ${imports[file].filter(to => group.includes(to)).join(', ')}`
    );
}
errors += loops.length;

console.log(
  `lint: ${files.length + testFiles.length} files, ${errors} errors, ${warnings} warnings`
);
if (errors || warnings) process.exit(1);
