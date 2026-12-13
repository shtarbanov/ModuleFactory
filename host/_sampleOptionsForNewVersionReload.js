/* A sample new version reload (newVersionReload/): when the server has a newer page (as this one
   opens and when its tab comes back into view), a notice at the bottom says so and asks to reload;
   it never reloads by itself. Check now asks the server again and says what it found. */
import { newVersionReload } from '../newVersionReload/newVersionReload.js';
import { $ } from './pageHelpers.js';
const REMEMBERED = 'moduleFactory.reloadedForVersion';
export const sampleNewVersionReload = newVersionReload.create({
  page: document,
  pageUrl: location.pathname,
  fingerprintPattern: /[\w./-]+\?v=[0-9a-f]+/g,
  reloadedFor: () => localStorage.getItem(REMEMBERED),
  rememberReload: version => localStorage.setItem(REMEMBERED, version),
  reload: () => location.reload(),
  id: 'sampleNewVersionReload',
  parent: document.body,
  bottom: 20,
  text: 'A newer version of this page is online.',
  reloadLabel: 'Reload',
  laterLabel: 'Not now',
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    accent: 'var(--accent)',
    text: 'var(--text)',
    buttonBackground: 'var(--bg)',
    buttonHover: 'var(--accent)',
    shadow: 'var(--shadow)'
  },
  font: '13.5px/1.45 system-ui, sans-serif',
  buttonFont: '500 14px system-ui, sans-serif'
});
$('checkNewVersion').addEventListener('click', async () => {
  $('newVersionReloadOutput').textContent = 'Asking the server…';
  $('newVersionReloadOutput').textContent = (await sampleNewVersionReload.check())
    ? 'The server has a newer page: the notice at the bottom asks to reload.'
    : 'This page is the newest (or the server cannot tell).';
});
