/* XSX AI — IndexedDB dosya deposu */
(function (XSX) {
  'use strict';

  var DB_NAME = 'xsx-ai-db';
  var DB_VERSION = 1;
  var STORE = 'files';
  var dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) {
        reject(new Error('Bu tarayıcı IndexedDB desteklemiyor. Dosyalar kalıcı saklanamaz.'));
        return;
      }
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); }
      catch (e) { reject(new Error('Dosya deposu açılamadı: ' + e.message)); return; }

      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          var store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('addedAt', 'addedAt', { unique: false });
        }
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = function () {
        dbPromise = null;
        reject(new Error('Dosya deposu açılamadı. Tarayıcı gizli modda olabilir.'));
      };
      req.onblocked = function () {
        reject(new Error('Dosya deposu başka bir sekmede kullanılıyor.'));
      };
    });
    return dbPromise;
  }

  function withStore(mode, work) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode);
        var store = tx.objectStore(STORE);
        var output;
        try { output = work(store); }
        catch (e) { reject(e); return; }
        tx.oncomplete = function () {
          resolve(output && output.__xsxValue !== undefined ? output.__xsxValue : output);
        };
        tx.onerror = function () { reject(tx.error || new Error('Dosya işlemi başarısız.')); };
        tx.onabort = function () { reject(tx.error || new Error('Dosya işlemi iptal edildi.')); };
      });
    });
  }

  function add(record) {
    return withStore('readwrite', function (store) {
      store.put(record);
      return { __xsxValue: record.id };
    });
  }

  function list() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var req = tx.objectStore(STORE).getAll();
        req.onsuccess = function () {
          var rows = (req.result || []).map(function (row) {
            return {
              id: row.id, name: row.name, size: row.size, type: row.type,
              addedAt: row.addedAt, projectId: row.projectId || ''
            };
          }).sort(function (a, b) { return (b.addedAt || 0) - (a.addedAt || 0); });
          resolve(rows);
        };
        req.onerror = function () { reject(new Error('Dosya listesi okunamadı.')); };
      });
    });
  }

  function get(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var req = tx.objectStore(STORE).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(new Error('Dosya okunamadı.')); };
      });
    });
  }

  function updateMeta(id, patch) {
    return get(id).then(function (record) {
      if (!record) throw new Error('Dosya bulunamadı.');
      var next = Object.assign({}, record, patch || {}, { id: id });
      return add(next).then(function () { return next; });
    });
  }

  function remove(id) {
    return withStore('readwrite', function (store) { store.delete(id); return { __xsxValue: true }; });
  }

  function clear() {
    return withStore('readwrite', function (store) { store.clear(); return { __xsxValue: true }; });
  }

  XSX.fileStore = {
    add: add,
    list: list,
    get: get,
    updateMeta: updateMeta,
    remove: remove,
    clear: clear
  };
})(window.XSX = window.XSX || {});
