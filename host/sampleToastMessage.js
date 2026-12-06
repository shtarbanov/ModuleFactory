/* A sample toast message (toastMessage/): the Toast button shows a short message near the top,
   counting the presses, so pressing again shows it replacing the last one. */
const sampleToast = toastMessage.create({
  id: 'sampleToast',
  parent: document.body,
  top: 16,
  duration: 4000,
  fadeTime: 200,
  colors: { background: 'var(--text)', text: 'var(--bg)', shadow: 'rgba(5, 10, 30, 0.25)' },
  font: '13.5px/1.45 Inter, system-ui, sans-serif'
});
let sampleToastCount = 0;
$('showToast').addEventListener('click', () =>
  sampleToast.show('A short message, number ' + ++sampleToastCount + '. It fades after 4 seconds.')
);
