/* XSX AI VR köprüsü — bütün sürümlerden üretilen videoyu ortak VR sinemasına aktarır. */
(function () {
  'use strict';

  var DB_NAME = 'xsx-nova-media';
  var STORE = 'media';
  var META = 'meta';
  var VERSION = 2;
  var dbPromise = null;

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error('IndexedDB yok.')); return; }
        var req = indexedDB.open(DB_NAME, VERSION);
        req.onupgradeneeded = function () {
          var d = req.result;
          if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
          if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    }
    return dbPromise;
  }

  function put(storeName, key, value) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(storeName, 'readwrite');
        t.objectStore(storeName).put(value, key);
        t.oncomplete = function () { resolve(key); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  function getAll(storeName) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(storeName, 'readonly');
        var r = t.objectStore(storeName).getAll();
        t.oncomplete = function () { resolve(r.result || []); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  function vrPath() {
    var path = window.location.pathname || '/';
    return /\/surum\//i.test(path) ? '../vr.html' : 'vr.html';
  }

  function makeId() {
    return 'vr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function toBlob(source) {
    if (!source) return Promise.reject(new Error('Video yok.'));
    if (source instanceof Blob) return Promise.resolve(source);
    if (typeof source === 'string') return fetch(source).then(function (r) { return r.blob(); });
    if (source.blob instanceof Blob) return Promise.resolve(source.blob);
    if (source.url) return fetch(source.url).then(function (r) { return r.blob(); });
    return Promise.reject(new Error('Desteklenmeyen video biçimi.'));
  }

  /* Bütün sürümler aynı depoya yazar; VR sineması buradan okur. */
  function saveVideo(source, meta) {
    var info = meta || {};
    return toBlob(source).then(function (blob) {
      var id = info.id || makeId();
      var record = {
        id: id,
        kind: 'video',
        mime: blob.type || info.mime || 'video/webm',
        ext: info.ext || (blob.type && blob.type.indexOf('mp4') !== -1 ? 'mp4' : 'webm'),
        prompt: info.prompt || info.title || '',
        title: info.title || info.prompt || 'XSX AI video',
        seconds: info.seconds || 0,
        engine: info.engine || info.version || 'yerel',
        version: info.version || 'xsx',
        created: info.created || Date.now()
      };
      return put(STORE, id, blob).then(function () { return put(META, id, record); }).then(function () { return id; });
    });
  }

  /* Üretilen videoyu kaydet ve Quest/telefon/PC için VR sinemasında aç. */
  function openVR(source, meta) {
    return saveVideo(source, meta).then(function (id) {
      window.location.href = vrPath() + '?id=' + encodeURIComponent(id) + '&autoplay=1';
      return id;
    });
  }

  /* Videolu ya da videosuz doğrudan VR sinemasını (galeri + demo sahne) aç. */
  function openGallery(from) {
    var query = from ? '?from=' + encodeURIComponent(from) : '';
    window.location.href = vrPath() + query;
  }

  function latest() {
    return getAll(META).then(function (rows) {
      var videos = (rows || []).filter(function (x) { return x && x.kind === 'video'; });
      videos.sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
      return videos[0] || null;
    });
  }

  window.XSXVR = {
    saveVideo: saveVideo,
    openVR: openVR,
    openGallery: openGallery,
    latest: latest,
    list: function () { return getAll(META); },
    path: vrPath
  };
})();
