'use strict';
/* ===== Kho lưu trữ file âm thanh & voice ngoài bằng IndexedDB (giữ nguyên sau khi reload trang) ===== */
const SoundStore = (() => {
  const DB_NAME = 'PhaoHoaAudioDB_v1';
  const STORE = 'clips';
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { resolve(null); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return dbPromise;
  }

  async function save(slot, file) {
    const db = await open();
    const rec = { name: file.name, type: file.type || 'audio/mpeg', blob: file };
    if (!db) return rec;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(rec, slot);
        tx.oncomplete = () => resolve(rec);
        tx.onerror = () => resolve(rec);
      } catch (e) { resolve(rec); }
    });
  }

  async function remove(slot) {
    const db = await open();
    if (!db) return;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(slot);
        tx.oncomplete = tx.onerror = () => resolve();
      } catch (e) { resolve(); }
    });
  }

  async function loadAll() {
    const db = await open();
    if (!db) return {};
    return new Promise(resolve => {
      try {
        const out = {};
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) { out[cur.key] = cur.value; cur.continue(); }
          else resolve(out);
        };
        req.onerror = () => resolve(out);
      } catch (e) { resolve({}); }
    });
  }

  return { save, remove, loadAll };
})();
