# Module Factory

- Always push to GitHub: commit and push each finished change without asking, straight to `main`.
- Run `npm run check` right before each commit (once: `npm install`): it also writes the version
  number the page shows, which counts the day's commits.
- Each module's tests are in its own `test/` folder (`fieldForm/test/`), which stands alone: it holds its own
  copy of the helper opening the page (`samplePage.mjs`), so the folder goes with the module to another project.
  Repeating code between modules' tests is fine. A module with no screen is tested in Node, the others on
  their sample on this page. They test the module alone, nothing of an app using it.
- `npm run check` runs only the tests the changes since the last commit can affect; `npm test -- fieldForm` one
  module's, `npm test -- --all` every one.
