/* A sample browser storage (browserStorage/): two made-up items this page keeps in the browser
   (localStorage), a color and a count, under the prefix 'moduleFactorySample'. Next color and Count
   up save them, Forget the count removes it, Clear deletes both; the list under them is items(), as
   a saved data editor would be shown it, so refreshing the page shows what was kept. After Clear
   nothing more is saved until the page reloads, as the module does. */
// @ts-check
import { browserStorage } from '../browserStorage/browserStorage.js';
import { $ } from './pageHelpers.js';
export const SAMPLE_COLORS = ['red', 'green', 'blue'];
export const sampleBrowserStorage = browserStorage.create({
  storage: localStorage,
  prefix: 'moduleFactorySample',
  items: {
    color: { key: 'moduleFactorySample-color', title: 'Color', details: 'The last one picked.' },
    count: { key: 'moduleFactorySample-count', title: 'Count', details: '' }
  },
  readOnly: false,
  notRead: []
});
export const showSampleBrowserStorage = () =>
  ($('browserStorageOutput').textContent = sampleBrowserStorage
    .items()
    .map(item => (item.title || item.key) + ': ' + (item.value ?? '(not saved)'))
    .join(', '));
showSampleBrowserStorage();
$('nextSampleColor').addEventListener('click', () => {
  const color = sampleBrowserStorage.value('color');
  sampleBrowserStorage.save(
    'color',
    SAMPLE_COLORS[(SAMPLE_COLORS.indexOf(color || '') + 1) % SAMPLE_COLORS.length]
  );
  showSampleBrowserStorage();
});
$('countSampleUp').addEventListener('click', () => {
  sampleBrowserStorage.save('count', (sampleBrowserStorage.json('count') || 0) + 1);
  showSampleBrowserStorage();
});
$('forgetSampleCount').addEventListener('click', () => {
  sampleBrowserStorage.forget('count');
  showSampleBrowserStorage();
});
$('clearSampleStorage').addEventListener('click', () => {
  sampleBrowserStorage.clear();
  showSampleBrowserStorage();
});
