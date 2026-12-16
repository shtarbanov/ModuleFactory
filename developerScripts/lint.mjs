/* Lint: checks every script of the page (each module's and host's, as ES modules) for likely
   mistakes: names used but never defined, names declared twice, names that hide an outer one,
   names defined or imported but never used, == or != but against null, a let never assigned
   again, var. The same rules as PneumaticStudio's lint, which checks the modules again once they
   are copied there. 0 errors and 0 warnings are required: it exits with 1 otherwise.
   host/generatedPageSources.js, made by publish.mjs, is left out. publish.mjs runs it first.
     npm install      once, for ESLint
     npm run lint */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import globals from 'globals';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8'
})
  .split('\n')
  .filter(file => file.endsWith('.js') && file !== 'host/generatedPageSources.js');

const linter = new ESLint({
  cwd: root,
  overrideConfigFile: true,
  overrideConfig: {
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: globals.browser },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-shadow': ['warn', { builtinGlobals: false }],
      'no-unused-vars': ['warn', { vars: 'all', args: 'none', caughtErrors: 'none' }],
      eqeqeq: ['error', 'smart'],
      'prefer-const': 'warn',
      'no-var': 'error'
    }
  }
});

let errors = 0,
  warnings = 0;
for (const result of await linter.lintFiles(files)) {
  const file = result.filePath.slice(root.length + 1).replace(/\\/g, '/');
  for (const m of result.messages)
    console.log(`${m.severity === 2 ? 'error' : 'warning'}  ${file}:${m.line}  ${m.message}`);
  errors += result.errorCount;
  warnings += result.warningCount;
}
console.log(`lint: ${files.length} files, ${errors} errors, ${warnings} warnings`);
if (errors || warnings) process.exit(1);
