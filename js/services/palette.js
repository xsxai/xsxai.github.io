/* XSX AI V2 — komut paleti (Ctrl+K) */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var root = null;
  var state = { open: false, items: [], filtered: [], index: 0, input: null, list: null };

  function workspaceCommands() {
    var out = [];
    Object.keys(XSX.workspaces || {}).forEach(function (key) {
      var meta = XSX.workspaces[key];
      if (!meta || !meta.key || typeof meta.mount !== 'function') return;
      out.push({
        id: 'ws:' + meta.key,
        title: meta.title,
        hint: meta.group || 'Çalışma alanı',
        icon: meta.icon || 'sparkles',
        run: function () { XSX.openWorkspace(meta.key); }
      });
    });
    return out;
  }

  function actionCommands() {
    var list = [];
    list.push({
      id: 'act:visual',
      title: 'Görsel üret',
      hint: 'Görsel Stüdyo',
      icon: 'image',
      run: function () { XSX.openWorkspace('visual'); }
    });
    list.push({
      id: 'act:video',
      title: 'Video üret',
      hint: 'Video Stüdyo',
      icon: 'game',
      run: function () { XSX.openWorkspace('video'); }
    });
    list.push({
      id: 'act:autonomy',
      title: (XSX.settings.autonomy !== false) ? 'Otonom modu kapat' : 'Otonom modu aç',
      hint: 'İzin merkezi',
      icon: 'shield',
      run: function () {
        var next = !(XSX.settings.autonomy !== false);
        XSX.settings.set({ autonomy: next });
        if (XSX.notify) XSX.notify.info(next ? 'Otonom mod açık.' : 'Otonom mod kapalı: onay istenir.');
      }
    });
    list.push({
      id: 'act:character',
      title: 'Karakter değiştir',
      hint: 'Görünüm',
      icon: 'star',
      run: function () { if (XSX.characters && XSX.characters.open) XSX.characters.open(); }
    });
    list.push({
      id: 'act:robot',
      title: (XSX.ui && XSX.ui.isRobotVisible()) ? 'Asistan panelini gizle' : 'Asistan panelini aç',
      hint: 'Görünüm',
      icon: 'robot',
      run: function () {
        if (XSX.ui) XSX.ui.setRobot(!XSX.ui.isRobotVisible(), true);
      }
    });
    list.push({
      id: 'act:verify',
      title: 'API anahtarını doğrula',
      hint: 'Gemini',
      icon: 'key',
      run: function () {
        if (!XSX.ai.isReady()) { XSX.openWorkspace('settings', { section: 'api' }); return; }
        if (XSX.notify) XSX.notify.info('Anahtar doğrulanıyor…');
        XSX.ai.verify({ timeout: 12000 }).then(function (res) {
          if (res && res.ok) { if (XSX.notify) XSX.notify.success('Doğrulandı: ' + (res.model || XSX.settings.apiModel)); }
          else if (XSX.notify) XSX.notify.warn((res && res.message) || 'Anahtar doğrulanamadı.');
        });
      }
    });
    list.push({
      id: 'act:elevate',
      title: 'Yönetici olarak yeniden başlat',
      hint: 'Windows UAC',
      icon: 'shield',
      run: function () {
        if (!XSX.agent || !XSX.agent.available || !XSX.agent.available()) {
          if (XSX.notify) XSX.notify.info('Yönetici yükseltmesi yalnızca masaüstü uygulamasında çalışır.');
          return;
        }
        XSX.confirm({
          title: 'Yönetici olarak yeniden başlatılsın mı?',
          message: 'Windows UAC izni istenecek. Onaylarsan uygulama yönetici yetkisiyle yeniden açılır.',
          confirmLabel: 'Yönetici olarak başlat',
          cancelLabel: 'Vazgeç'
        }).then(function (ok) {
          if (!ok) return;
          XSX.agent.elevate().then(function (res) {
            if (res && res.ok && XSX.notify) XSX.notify.info(res.already ? 'Zaten yönetici olarak çalışıyorsun.' : 'Yönetici izni istendi; Windows onay penceresini kabul et.');
          });
        });
      }
    });
    list.push({
      id: 'act:fullscreen',
      title: 'Tam ekran',
      hint: 'Görünüm',
      icon: 'expand',
      run: function () { if (XSX.fullscreen) XSX.fullscreen.toggle(); }
    });
    return list;
  }

  function allItems() {
    return workspaceCommands().concat(actionCommands());
  }

  function render() {
    if (!state.list) return;
    var query = u.fold(state.input.value || '');
    var items = state.items.filter(function (item) {
      if (!query) return true;
      return u.fold(item.title + ' ' + item.hint + ' ' + item.id).indexOf(query) !== -1;
    });
    state.filtered = items;
    if (state.index >= items.length) state.index = Math.max(0, items.length - 1);
    if (!items.length) {
      state.list.innerHTML = '<div class="palette-empty">Eşleşen komut yok. “görsel”, “yönetici” veya çalışma alanı adı dene.</div>';
      return;
    }
    state.list.innerHTML = items.map(function (item, index) {
      return '<button type="button" class="palette-item' + (index === state.index ? ' is-active' : '') + '" data-palette-index="' + index + '">' +
        '<span class="ui-icon">' + XSX.icon(item.icon) + '</span>' +
        '<span class="pi-title">' + u.escapeHTML(item.title) + '</span>' +
        '<span class="pi-hint">' + u.escapeHTML(item.hint) + '</span>' +
        '</button>';
    }).join('');
    state.list.querySelectorAll('[data-palette-index]').forEach(function (btn) {
      btn.addEventListener('mousemove', function () {
        var idx = Number(btn.getAttribute('data-palette-index'));
        if (idx === state.index) return;
        state.index = idx;
        state.list.querySelectorAll('.palette-item').forEach(function (node) {
          node.classList.toggle('is-active', node === btn);
        });
      });
      btn.addEventListener('click', function () {
        run(Number(btn.getAttribute('data-palette-index')));
      });
    });
  }

  function move(delta) {
    if (!state.filtered.length) return;
    state.index = (state.index + delta + state.filtered.length) % state.filtered.length;
    if (state.list) {
      state.list.querySelectorAll('.palette-item').forEach(function (node, i) {
        node.classList.toggle('is-active', i === state.index);
      });
      var active = state.list.querySelector('.palette-item.is-active');
      if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
    }
  }

  function run(index) {
    var item = state.filtered[index];
    if (!item) return;
    close();
    try { item.run(); }
    catch (error) {
      if (XSX.notify) XSX.notify.error('Komut çalıştırılamadı: ' + (error.message || 'bilinmeyen hata'));
    }
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    document.body.classList.remove('palette-open');
    if (root) root.innerHTML = '';
    state.input = null;
    state.list = null;
  }

  function open() {
    if (!root) return;
    if (state.open) { state.input.focus(); return; }
    state.open = true;
    state.items = allItems();
    state.filtered = state.items.slice();
    state.index = 0;
    document.body.classList.add('palette-open');
    root.innerHTML =
      '<div class="palette" data-palette-backdrop>' +
        '<div class="palette-panel" role="dialog" aria-label="Komut paleti">' +
          '<div class="palette-input-row">' +
            '<span class="ui-icon">' + XSX.icon('search') + '</span>' +
            '<input class="palette-input" data-palette-input type="text" autocomplete="off" spellcheck="false" placeholder="Çalışma alanı, görsel üret, otonom, yönetici…" />' +
          '</div>' +
          '<div class="palette-list" data-palette-list></div>' +
          '<div class="palette-foot"><span><b>↑ ↓</b> gez</span><span><b>Enter</b> aç</span><span><b>Esc</b> kapat</span></div>' +
        '</div>' +
      '</div>';
    state.input = root.querySelector('[data-palette-input]');
    state.list = root.querySelector('[data-palette-list]');
    render();
    state.input.addEventListener('input', function () { state.index = 0; render(); });
    state.input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') { event.preventDefault(); move(1); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); }
      else if (event.key === 'Enter') { event.preventDefault(); run(state.index); }
      else if (event.key === 'Escape') { event.preventDefault(); close(); }
    });
    var backdrop = root.querySelector('[data-palette-backdrop]');
    if (backdrop) {
      backdrop.addEventListener('mousedown', function (event) {
        if (event.target === backdrop) close();
      });
    }
    setTimeout(function () { if (state.input) state.input.focus(); }, 30);
  }

  function mount() {
    root = document.getElementById('palette-root');
    if (!root) return;
    document.addEventListener('keydown', function (event) {
      var key = String(event.key || '').toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        open();
        return;
      }
      if (event.key === 'Escape' && state.open) {
        event.preventDefault();
        close();
      }
    });
    XSX.bus.on('workspace:open', close);
  }

  XSX.palette = {
    mount: mount,
    open: open,
    close: close,
    commands: allItems
  };
})(window.XSX = window.XSX || {});
