/* The file drop module, on its sample: a file picked, and one dropped, its area outlined while the
   file is held over it. */
import assert from 'node:assert';
import test from 'node:test';
import { onSamplePage, run } from './samplePage.mjs';

let page;
onSamplePage(['./host/_sampleOptionsForFileDrop.js'], async opened => {
  page = opened;
});

const opened = text =>
  page.waitForFunction(
    text => document.getElementById('fileDropOutput').textContent === text,
    text
  );

test('open() lets a file be picked, and gives it', async () => {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.click('#sampleOpenFile')
  ]);
  await chooser.setFiles({
    name: 'picked.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('First line\nSecond')
  });
  await opened('Opened picked.txt (17 bytes): First line');
});

test('a file held over the area outlines it; dropped, it is given', async () => {
  const held = await run(page, () => {
    const transfer = new DataTransfer(),
      area = document.getElementById('sampleFileDropArea');
    transfer.items.add(new File(['Held'], 'dropped.txt', { type: 'text/plain' }));
    const send = type =>
      area.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer })
      );
    send('dragenter');
    send('dragover');
    const outline = document.querySelector('.fileDropOutline'),
      box = outline.getBoundingClientRect(),
      around = area.getBoundingClientRect();
    const whileHeld = {
      shown: sampleFileDrop.isHeldOver() && outline.checkVisibility(),
      label: outline.textContent,
      overArea: Math.abs(box.left - around.left) <= 2 && Math.abs(box.width - around.width) <= 4
    };
    send('drop');
    return { ...whileHeld, afterDrop: outline.checkVisibility() };
  });
  assert.deepStrictEqual(held, {
    shown: true,
    label: 'Drop the file to open it',
    overArea: true,
    afterDrop: false
  });
  await opened('Opened dropped.txt (4 bytes): Held');
});
