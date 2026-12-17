/* A sample modal window (windowModal/): the Message button opens it with a short text, a line under
   it that stays in view, a note, and buttons that show which was pressed. */
// @ts-check
import { windowModal } from '../windowModal/windowModal.js';
import { $, icon } from './pageHelpers.js';
export const sampleModal = windowModal.create({
  id: 'sampleModal',
  parent: document.body,
  title: 'Sample message',
  width: 440,
  closeLabel: 'Close',
  closeIcon: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  hintAttribute: 'title',
  colors: {
    surface: 'var(--pop)',
    line: 'var(--popline)',
    text: 'var(--text)',
    mutedText: 'var(--muted)',
    hover: 'var(--panel)',
    accent: 'var(--accent)',
    textOnAccent: 'var(--bg)',
    danger: 'var(--stop)',
    buttonBackground: 'var(--bg)',
    footerBackground: 'var(--panel)',
    backdrop: 'rgba(5, 10, 30, 0.5)',
    shadow: 'var(--shadow)'
  },
  titleFont: '600 18px system-ui, sans-serif',
  buttonFont: '500 14px system-ui, sans-serif',
  noteFont: '12px system-ui, sans-serif',
  closeOnOutsidePress: true,
  onClose: () => {
    $('windowModalOutput').textContent = 'The modal window closed.';
  }
});
sampleModal.body.innerHTML =
  '<p>A window in the middle of the page. The page behind it is dimmed and cannot be used until ' +
  'it closes: with Close, Escape or a press on the dimmed page.</p>';
sampleModal.belowBody.innerHTML =
  '<p style="margin:0">Under the body: this part does not scroll with it.</p>';
sampleModal.setNote('A note beside the buttons.');
sampleModal.setButtons([
  { name: 'cancel', label: 'Cancel', kind: 'plain', onClick: () => sampleModal.close() },
  {
    name: 'delete',
    label: 'Delete',
    kind: 'danger',
    onClick: () => sampleModal.setNote('Delete pressed.')
  },
  { name: 'ok', label: 'OK', kind: 'primary', onClick: () => sampleModal.setNote('OK pressed.') }
]);
$('openWindowModal').addEventListener('click', () => {
  sampleModal.setNote('A note beside the buttons.');
  sampleModal.open();
});
