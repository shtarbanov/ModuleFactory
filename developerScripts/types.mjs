/* Types: checks the JSDoc types (jsconfig.json, the same settings as PneumaticStudio's) of every
   script marked // @ts-check (after its description), with TypeScript: a value that may be
   missing is handled or cast with a note saying why (strictNullChecks), and nothing is of an
   unknown type (noImplicitAny). PneumaticStudio checks the modules again once they are copied
   there, where its own code reads their types. Every script is marked (but
   host/generatedPageSources.js, which publish.mjs makes): one that is not is listed as an error.
   0 errors are required: it exits with 1 otherwise. publish.mjs runs it after the lint.
     npm install      once, for TypeScript
     npm run types */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8'
})
  .split('\n')
  .filter(file => file.endsWith('.js') && file !== 'host/generatedPageSources.js');
const marked = files.filter(file =>
  /^\/\/ @ts-check/m.test(readFileSync(join(root, file), 'utf8'))
);

/* TypeScript, found as Node finds a package. */
const packageFile = createRequire(import.meta.url).resolve('typescript/package.json');
const compiler = join(dirname(packageFile), JSON.parse(readFileSync(packageFile, 'utf8')).bin.tsc);

let output = '';
try {
  execFileSync(process.execPath, [compiler, '-p', 'jsconfig.json'], {
    cwd: root,
    encoding: 'utf8'
  });
} catch (error) {
  output = String(error.stdout || error).trim();
}
const errors = output.split('\n').filter(line => /error TS/.test(line)).length;
if (output) console.log(output);
const unmarked = files.filter(file => !marked.includes(file));
for (const file of unmarked) console.log(file + ': not marked // @ts-check');
console.log(`types: ${marked.length} files checked, ${errors + unmarked.length} errors`);
if (output || unmarked.length) process.exit(1);
