/* XSX AI — proje deposu */
(function (XSX) {
  'use strict';

  var KEY = XSX.storage.KEYS.projects;
  var TYPES = { code: 'Kod Projesi', game: 'Oyun Projesi', chat: 'Sohbet', site: 'Site Tasarımı' };

  function read() {
    var list = XSX.storage.get(KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function persist(list) {
    if (!XSX.storage.set(KEY, list)) {
      throw new Error('Projeler kaydedilemedi. Tarayıcı depolama alanı dolu olabilir.');
    }
    XSX.bus.emit('projects:changed', list);
    return list;
  }

  function list() {
    return read().slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  }

  function get(id) {
    return read().filter(function (p) { return p.id === id; })[0] || null;
  }

  function create(input) {
    input = input || {};
    var name = String(input.name || '').trim().slice(0, 70);
    if (!name) throw new Error('Proje adı boş olamaz.');
    var type = TYPES[input.type] ? input.type : 'code';
    var now = Date.now();
    var project = {
      id: XSX.utils.uid('prj'),
      name: name,
      type: type,
      createdAt: now,
      updatedAt: now,
      data: input.data || {}
    };
    var items = read();
    items.unshift(project);
    persist(items);
    return project;
  }

  function update(id, patch) {
    var items = read();
    var index = -1;
    for (var i = 0; i < items.length; i++) { if (items[i].id === id) { index = i; break; } }
    if (index === -1) throw new Error('Proje bulunamadı.');
    var current = items[index];
    var next = Object.assign({}, current, patch || {}, {
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: Date.now()
    });
    if (patch && patch.name != null) {
      next.name = String(patch.name).trim().slice(0, 70) || current.name;
    }
    if (patch && patch.data) {
      next.data = Object.assign({}, current.data || {}, patch.data);
    }
    items[index] = next;
    persist(items);
    return next;
  }

  function rename(id, name) {
    var clean = String(name || '').trim().slice(0, 70);
    if (!clean) throw new Error('Yeni proje adı boş olamaz.');
    return update(id, { name: clean });
  }

  function remove(id) {
    var items = read().filter(function (p) { return p.id !== id; });
    persist(items);
    return true;
  }

  function clear() {
    persist([]);
    return true;
  }

  function typeLabel(type) { return TYPES[type] || 'Proje'; }

  XSX.projects = {
    list: list,
    get: get,
    create: create,
    update: update,
    rename: rename,
    remove: remove,
    clear: clear,
    typeLabel: typeLabel,
    types: TYPES
  };
})(window.XSX = window.XSX || {});
