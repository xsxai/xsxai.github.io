/* XSX AI — yerel depolama */
(function (XSX) {
  'use strict';

  var KEYS = {
    settings: 'xsx.settings.v1',
    chats: 'xsx.chats.v1',
    projects: 'xsx.projects.v1',
    memory: 'xsx.memory.v1',
    notes: 'xsx.notes.v1',
    codingDraft: 'xsx.coding.draft.v1',
    gameDraft: 'xsx.game.draft.v1',
    ui: 'xsx.ui.v1'
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('[XSX storage] okunamadı:', key, e);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('[XSX storage] yazılamadı:', key, e);
      return false;
    }
  }

  function remove(key) {
    try { localStorage.removeItem(key); return true; }
    catch (e) { return false; }
  }

  function available() {
    try {
      var k = '__xsx_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  function memoryGet() { return read(KEYS.memory, {}) || {}; }
  function memorySet(patch) {
    var next = Object.assign({}, memoryGet(), patch || {});
    write(KEYS.memory, next);
    return next;
  }
  function getUserName() { return memoryGet().userName || ''; }
  function setUserName(name) {
    var clean = String(name || '').trim().slice(0, 40);
    return memorySet({ userName: clean }).userName;
  }

  XSX.storage = {
    KEYS: KEYS,
    get: read,
    set: write,
    remove: remove,
    available: available,
    getUI: function () { return read(KEYS.ui, {}) || {}; },
    setUI: function (patch) {
      var next = Object.assign({}, read(KEYS.ui, {}) || {}, patch || {});
      write(KEYS.ui, next);
      return next;
    }
  };

  XSX.memory = {
    get: memoryGet,
    set: memorySet,
    getUserName: getUserName,
    setUserName: setUserName,
    clear: function () { remove(KEYS.memory); }
  };
})(window.XSX = window.XSX || {});
