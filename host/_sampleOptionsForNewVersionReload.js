/* A sample new version reload (newVersionReload/): this page reloads itself when the server has a
   newer one (as it opens and when its tab comes back into view), once for each version, remembered
   in this browser. Check now asks again and says what it found. */
import { newVersionReload } from '../newVersionReload/newVersionReload.js';
import { $ } from './pageHelpers.js';
const REMEMBERED = 'moduleFactory.reloadedForVersion';
export const sampleNewVersionReload = newVersionReload.create({
  page: document,
  pageUrl: location.pathname,
  fingerprintPattern: /[\w./-]+\?v=[0-9a-f]+/g,
  canReload: () => true,
  reloadedFor: () => localStorage.getItem(REMEMBERED),
  rememberReload: version => localStorage.setItem(REMEMBERED, version),
  reload: () => location.reload()
});
$('checkNewVersion').addEventListener('click', async () => {
  $('newVersionReloadOutput').textContent = 'Asking the server…';
  $('newVersionReloadOutput').textContent = (await sampleNewVersionReload.newerVersion())
    ? 'The server has a newer page: reloading.'
    : 'This page is the newest (or the server cannot tell).';
  sampleNewVersionReload.check();
});
