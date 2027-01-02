/* The browser storage module, in Node with a stand-in storage and no browser: it needs no page.
   What it saves and reads, what it lists, writing and clearing (and saving nothing after either),
   a demo's readOnly and notRead, and the inputs it refuses. */
import assert from 'node:assert';
import test from 'node:test';
import { browserStorage } from '../browserStorage.js';

/* A stand-in for localStorage, its keys in the order they were first set. */
function standInStorage(entries = {}) {
  const kept = new Map(Object.entries(entries));
  return {
    kept,
    getItem: key => (kept.has(key) ? kept.get(key) : null),
    setItem: (key, value) => kept.set(key, String(value)),
    removeItem: key => kept.delete(key),
    key: i => [...kept.keys()][i] ?? null,
    get length() {
      return kept.size;
    }
  };
}
/* A storage refusing everything, as a browser may (a private window). */
const refusingStorage = () => {
  const refuse = () => {
    throw new Error('refused');
  };
  return {
    getItem: refuse,
    setItem: refuse,
    removeItem: refuse,
    key: refuse,
    get length() {
      return refuse();
    }
  };
};
const ITEMS = {
  theme: { key: 'app-theme', title: 'Theme', details: 'Light or dark.' },
  work: { key: 'app-work', title: 'Work', details: '' }
};
const made = async (storage, more = {}) =>
  browserStorage.create({
    storage,
    prefix: 'app',
    items: ITEMS,
    readOnly: false,
    notRead: [],
    ...more
  });

test('saves text as it is and anything else as JSON, and forgets', async () => {
  const storage = standInStorage();
  const kept = await made(storage);
  kept.save('theme', 'dark');
  kept.save('work', { shapes: [1, 2] });
  assert.strictEqual(storage.kept.get('app-work'), '{"shapes":[1,2]}');
  assert.strictEqual(kept.value('theme'), 'dark');
  assert.deepStrictEqual(kept.json('work'), { shapes: [1, 2] });
  assert.strictEqual(kept.json('theme'), null, 'text that is not JSON reads as null');
  kept.forget('theme');
  assert.strictEqual(kept.value('theme'), null);
});

test('lists the items in order, then other keys under the prefix only', async () => {
  const storage = standInStorage({ 'app-old': 'x', other: 'y', 'app-theme': 'light' });
  assert.deepStrictEqual((await made(storage)).items(), [
    { key: 'app-theme', title: 'Theme', details: 'Light or dark.', value: 'light' },
    { key: 'app-work', title: 'Work', details: '', value: null },
    { key: 'app-old', title: null, details: null, value: 'x' }
  ]);
});

test('writes changes under the prefix, then saves nothing more', async () => {
  const storage = standInStorage({ 'app-theme': 'light', other: 'y' });
  const kept = await made(storage);
  const changes = [
    { key: 'app-theme', value: null },
    { key: 'app-new', value: '1' },
    { key: 'other', value: 'z' }
  ];
  assert.strictEqual(kept.write(changes), true);
  assert.deepStrictEqual(Object.fromEntries(storage.kept), { other: 'y', 'app-new': '1' });
  kept.save('theme', 'dark');
  kept.forget('work');
  assert.strictEqual(kept.value('theme'), null, 'the page is about to reload');
});

test('clears every key under the prefix, then saves nothing more', async () => {
  const storage = standInStorage({ 'app-theme': 'light', 'app-old': 'x', other: 'y' });
  const kept = await made(storage);
  kept.clear();
  assert.deepStrictEqual(Object.fromEntries(storage.kept), { other: 'y' });
  kept.save('theme', 'dark');
  assert.strictEqual(kept.value('theme'), null);
});

test('read only (a demo): reads, but saves, writes and clears nothing', async () => {
  const storage = standInStorage({ 'app-theme': 'light', 'app-work': '{}' });
  const kept = await made(storage, { readOnly: true, notRead: ['work'] });
  assert.strictEqual(kept.value('theme'), 'light');
  assert.strictEqual(kept.value('work'), null, 'a name not read');
  kept.save('theme', 'dark');
  kept.forget('theme');
  assert.strictEqual(kept.write([{ key: 'app-theme', value: 'dark' }]), false);
  kept.clear();
  assert.deepStrictEqual(Object.fromEntries(storage.kept), {
    'app-theme': 'light',
    'app-work': '{}'
  });
});

test('a storage that refuses reads as nothing saved, and saving does not fail', async () => {
  const kept = await made(refusingStorage());
  kept.save('theme', 'dark');
  kept.forget('theme');
  kept.clear();
  assert.strictEqual(kept.value('theme'), null);
  assert.deepStrictEqual(
    kept.items().map(item => item.value),
    [null, null]
  );
  assert.strictEqual(kept.write([{ key: 'app-theme', value: 'x' }]), false);
});

test('refuses missing inputs, keys outside the prefix and unknown names', async () => {
  const storage = standInStorage();
  await assert.rejects(made(storage, { readOnly: undefined }), /needs readOnly/);
  await assert.rejects(made({}, {}), /needs storage\.getItem/);
  await assert.rejects(
    made(storage, { items: { odd: { key: 'elsewhere', title: 'Odd', details: '' } } }),
    /key of "odd" does not start with app/
  );
  await assert.rejects(made(storage, { notRead: ['nothing'] }), /no item named "nothing"/);
  const kept = await made(storage);
  assert.throws(() => kept.value('nothing'), /no item named "nothing"/);
});
