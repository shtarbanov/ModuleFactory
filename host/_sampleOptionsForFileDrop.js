/* A sample file drop (fileDrop/): the Open file button picks a text file, or one is dropped on the
   box (outlined while it is held over it); a line under it gives the file's name, size and first
   line. */
// @ts-check
import { fileDrop } from '../fileDrop/fileDrop.js';
import { $ } from './pageHelpers.js';
export const sampleFileDrop = fileDrop.create({
  area: $('sampleFileDropArea'),
  accept: '.txt,.json,.csv,.md,text/plain,application/json',
  label: 'Drop the file to open it',
  colors: {
    line: 'var(--accent)',
    background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
    text: 'var(--accent)',
    labelBackground: 'var(--bg)',
    shadow: 'rgba(5, 10, 30, 0.15)'
  },
  font: '600 14px system-ui, sans-serif',
  onFile: async file => {
    const firstLine = (await file.text()).split('\n')[0].slice(0, 60);
    $('fileDropOutput').textContent =
      'Opened ' + file.name + ' (' + file.size + ' bytes): ' + (firstLine || '(empty)');
  }
});
$('sampleOpenFile').addEventListener('click', () => sampleFileDrop.open());
