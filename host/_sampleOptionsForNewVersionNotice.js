/* A sample new version notice (newVersionNotice/): when the server has a newer page (as this one
   opens and when its tab comes back into view), a notice at the bottom says so and asks to reload;
   it never reloads by itself. Check now asks the server again and says what it found. */
// @ts-check
import { newVersionNotice } from '../newVersionNotice/newVersionNotice.js';
import { $ } from './pageHelpers.js';
const REMEMBERED = 'moduleFactory.reloadedForVersion';
export const sampleNewVersionNotice = newVersionNotice.create({
  page: document,
  pageUrl: location.pathname,
  fingerprintPattern: /[\w./-]+\?v=[0-9a-f]+/g,
  reloadedFor: () => localStorage.getItem(REMEMBERED),
  rememberReloadedFor: version => localStorage.setItem(REMEMBERED, version),
  reload: () => location.reload(),
  id: 'sampleNewVersionNotice',
  parent: document.body,
  bottom: 20,
  // the server's page holds its version number, beside its name
  textFor: async serverPage => {
    const number = serverPage.getElementById('versionNumber')?.textContent;
    return `A new version of ${serverPage.title || 'this page'} is online${number ? ` (${number})` : ''}.`;
  },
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
  $('newVersionNoticeOutput').textContent = 'Asking the server…';
  $('newVersionNoticeOutput').textContent = (await sampleNewVersionNotice.check())
    ? 'The server has a newer page: the notice at the bottom asks to reload.'
    : 'This page is the newest (or the server cannot tell).';
});
