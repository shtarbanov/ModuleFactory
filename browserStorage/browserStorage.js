/* Browser storage: the one thing a host page uses. browserStorage.create(options) keeps what a page
   saves in the browser (localStorage, say) from one list of items, each named, with its key and
   what it is (a title and details, for a page listing them: a help page, a saved data editor).
   Values are text; anything else is saved as JSON. Every key starts with one prefix, so the page's
   keys can be listed, written and deleted together, those no longer in the list (left by an older
   version of the page) too. Reading and writing never fail: a browser refusing storage (a private
   window, storage full) reads as nothing saved, and saves nothing (save() says so). Like every module it is a
   block: it knows nothing of the page and takes everything as inputs, with no defaults. It needs
   no page around it (no element, no listener), so a page may make it as its scripts load, before
   anything reads a saved value.

   options:
     storage    where the values are kept: localStorage, sessionStorage, or anything with
                getItem, setItem, removeItem, key and length
     prefix     the start of every key, for example 'myapp'
     items      the list: { name: { key, title, details } }, in the order a list shows them; key
                starting with prefix, title what it is in a few words, details more about it ('' for
                none)
     readOnly   true to save, forget, write and delete nothing (a page playing a demo, which reads
                the person's settings but must leave them as they are)
     notRead    the names read as not saved (a demo page not reading the person's own work), or []
   returns:
     value(name)        the text saved for item `name`, or null
     json(name)         that text read as JSON, or null (nothing saved, or not JSON)
     save(name, value)  saves item `name`: text as it is, anything else as JSON; false when the
                        browser refused it (what was saved before stays), else true (also when
                        nothing is to be saved: readOnly, or after write() or clear())
     forget(name)       removes item `name`
     items()            everything saved under the prefix, as it is: each item of the list in order,
                        { key, title, details, value } (value null when not saved), then any other
                        key starting with the prefix, its title and details null (the shape a
                        savedDataEditor's show() takes, once those are given titles)
     write(changes)     writes [{ key, value }] as given (a savedDataEditor's changes(); value null
                        removes it), keys not starting with the prefix left out, then saves nothing
                        more (the page is about to reload and read them); whether all were written
     clear()            deletes every key starting with the prefix, then saves nothing more (the
                        page is about to reload)
   Every input is required: a missing one is an error naming it, and so is an item whose key does
   not start with the prefix, or a name not in the list. It has no stylesheet. */
// @ts-check
/** An item of the list (above).
 * @typedef {{ key: string, title: string, details: string }} BrowserStorageItem */
/** The options (above), Name the items' names.
 * @template {string} Name
 * @typedef {object} BrowserStorageOptions
 * @property {Storage} storage
 * @property {string} prefix
 * @property {Record<Name, BrowserStorageItem>} items
 * @property {boolean} readOnly
 * @property {NoInfer<Name>[]} notRead (NoInfer: the names come from items alone) */
/** What is saved under the prefix (items()): title and details null for a key not in the list.
 * @typedef {{ key: string, title: string | null, details: string | null, value: string | null }} BrowserStorageSaved */
/** A change to write (write()): value null removes the key.
 * @typedef {{ key: string, value: string | null }} BrowserStorageChange */
export const browserStorage = (() => {
  /** @param {any} options what the host gave, checked here */
  function checkInputs(options) {
    const needs = (/** @type {string} */ name) => {
      throw new Error('Browser storage needs ' + name);
    };
    const storage = options.storage;
    if (!storage) needs('storage');
    for (const key of ['getItem', 'setItem', 'removeItem', 'key'])
      if (typeof storage[key] !== 'function') needs('storage.' + key + ', a function');
    if (!(typeof options.prefix === 'string' && options.prefix)) needs('prefix, a text');
    if (!(options.items && typeof options.items === 'object')) needs('items, an object');
    for (const [name, item] of Object.entries(options.items)) {
      if (!(item && typeof item.key === 'string')) needs('items.' + name + '.key, a text');
      if (!item.key.startsWith(options.prefix))
        throw new Error(
          'Browser storage: the key of "' + name + '" does not start with ' + options.prefix
        );
      for (const key of ['title', 'details'])
        if (typeof item[key] !== 'string') needs('items.' + name + '.' + key + ', a text');
    }
    if (typeof options.readOnly !== 'boolean') needs('readOnly, true or false');
    if (!Array.isArray(options.notRead)) needs('notRead, a list of names');
    for (const name of options.notRead)
      if (!(name in options.items))
        throw new Error('Browser storage: no item named "' + name + '"');
  }

  /**
   * @template {string} Name
   * @param {BrowserStorageOptions<Name>} options */
  function create(options) {
    checkInputs(options);
    const { storage, prefix, items, readOnly, notRead } = options;
    // set by write() and clear(), so nothing is saved again before the page reloads
    let paused = false;

    /** @param {Name} name */
    const keyOf = name => {
      if (!Object.hasOwn(items, name))
        throw new Error('Browser storage: no item named "' + name + '"');
      return items[name].key;
    };
    /** @param {string} key */
    const read = key => {
      try {
        return storage.getItem(key);
      } catch {
        return null;
      }
    };
    /* The keys saved under the prefix now. */
    const keysSaved = () => {
      /** @type {string[]} */
      const keys = [];
      try {
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key !== null && key.startsWith(prefix)) keys.push(key);
        }
      } catch {
        // storage refused: nothing saved can be read
      }
      return keys;
    };

    /** @param {Name} name */
    const value = name => {
      const key = keyOf(name);
      return notRead.includes(name) ? null : read(key);
    };
    return {
      value,
      /** @param {Name} name */
      json(name) {
        try {
          return JSON.parse(value(name) || 'null');
        } catch {
          return null;
        }
      },
      /** @param {Name} name @param {unknown} saved */
      save(name, saved) {
        const key = keyOf(name);
        if (paused || readOnly) return true;
        const text = typeof saved === 'string' ? saved : JSON.stringify(saved);
        try {
          storage.setItem(key, text);
          return true;
        } catch {
          return false;
        }
      },
      /** @param {Name} name */
      forget(name) {
        const key = keyOf(name);
        if (paused || readOnly) return;
        try {
          storage.removeItem(key);
        } catch {
          // storage refused: value() reads nothing then either
        }
      },
      /** @returns {BrowserStorageSaved[]} */
      items() {
        /** @type {BrowserStorageItem[]} */
        const listed = Object.values(items);
        const known = listed.map(item => item.key);
        return [
          ...listed.map(item => ({ ...item, value: read(item.key) })),
          ...keysSaved()
            .filter(key => !known.includes(key))
            .map(key => ({ key, title: null, details: null, value: read(key) }))
        ];
      },
      /** @param {BrowserStorageChange[]} changes */
      write(changes) {
        if (readOnly) return false;
        try {
          for (const change of changes) {
            if (!change.key.startsWith(prefix)) continue;
            if (change.value === null) storage.removeItem(change.key);
            else storage.setItem(change.key, change.value);
          }
        } catch {
          return false;
        }
        paused = true;
        return true;
      },
      clear() {
        paused = true;
        if (readOnly) return;
        try {
          for (const key of keysSaved()) storage.removeItem(key);
        } catch {
          // storage refused: nothing saved can be read either
        }
      }
    };
  }

  return { create };
})();
