/* XSX AI V2 — Merkez paneli */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};

  function greeting() {
    var h = new Date().getHours();
    if (h < 6) return 'İyi geceler';
    if (h < 12) return 'Günaydın';
    if (h < 18) return 'İyi günler';
    return 'İyi akşamlar';
  }

  function userName() {
    try {
      var name = XSX.storage && XSX.storage.getUserName ? XSX.storage.getUserName() : '';
      return name ? ', ' + name : '';
    } catch (e) { return ''; }
  }

  function paintClock() {
    if (!refs.clock) return;
    var now = new Date();
    refs.clock.textContent = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (refs.date) {
      refs.date.textContent = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
    }
  }

  function paintStats() {
    if (refs.mode) {
      var ready = false;
      try { ready = XSX.ai.isReady(); } catch (e) { ready = false; }
      var info = XSX.ai.providerInfo();
      refs.mode.textContent = ready ? (info.short + ' • ' + (info.model || 'Model')) : 'Yerel mod';
      refs.mode.parentNode.classList.toggle('is-ok', ready);
      refs.mode.parentNode.classList.toggle('is-warn', !ready);
    }
    if (refs.access) {
      var full = XSX.settings.fullAccess !== false && XSX.agent && XSX.agent.available();
      var status = null;
      try { status = full ? XSX.agent.status() : null; } catch (e) { status = null; }
      refs.access.textContent = full ? (status && status.label ? status.label.replace('Tam erişim açık • ', '') : 'Açık') : 'Sınırlı';
      refs.access.parentNode.classList.toggle('is-ok', !!full);
    }
    if (refs.autonomy) {
      var on = XSX.settings.autonomy !== false;
      refs.autonomy.textContent = on ? 'Açık • izinsiz uygular' : 'Kapalı • onay ister';
      refs.autonomy.parentNode.classList.toggle('is-ok', on);
      refs.autonomy.parentNode.classList.toggle('is-warn', !on);
    }
    if (refs.admin && XSX.agent && XSX.agent.available && XSX.agent.available() && XSX.agent.admin) {
      XSX.agent.admin().then(function (info) {
        if (!info || !info.ok) return;
        refs.admin.textContent = info.isAdmin ? 'Yönetici • UAC açık' : 'Standart kullanıcı';
        refs.admin.parentNode.classList.toggle('is-ok', !!info.isAdmin);
        refs.admin.parentNode.classList.toggle('is-warn', !info.isAdmin);
      }).catch(function () { /* yoksay */ });
    } else if (refs.admin) {
      refs.admin.textContent = 'Tarayıcı modu';
    }
  }

  function paintProjects() {
    if (!refs.projects) return;
    var list = [];
    try { list = XSX.projects.list().slice(0, 5); } catch (e) { list = []; }
    if (!list.length) {
      refs.projects.innerHTML = '<div class="hub-empty">Henüz proje yok. Kodlama, oyun veya site stüdyosunda oluşturduğun ilk proje burada görünür.</div>';
      return;
    }
    refs.projects.innerHTML = '<ul class="hub-list">' + list.map(function (project) {
      return '<li><button type="button" data-project="' + u.escapeHTML(project.id) + '">' +
        '<span class="ui-icon">' + XSX.icon(project.type === 'game' ? 'game' : project.type === 'site' ? 'html' : 'code') + '</span>' +
        '<span>' + u.escapeHTML(project.name) + '</span>' +
        '<small>' + u.escapeHTML(XSX.projects.typeLabel(project.type)) + '</small>' +
        '</button></li>';
    }).join('') + '</ul>';
    refs.projects.querySelectorAll('[data-project]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var project = XSX.projects.get(btn.getAttribute('data-project'));
        if (!project) return;
        if (project.type === 'game') XSX.openWorkspace('game', { projectId: project.id });
        else if (project.type === 'site') XSX.openWorkspace('siteclone', { projectId: project.id });
        else XSX.openWorkspace('coding', { projectId: project.id });
      });
    });
  }

  function paintImages() {
    if (!refs.images) return;
    if (!XSX.images || !XSX.images.list) {
      refs.images.innerHTML = '<div class="hub-empty">Görsel stüdyosu yükleniyor…</div>';
      return;
    }
    XSX.images.list().then(function (rows) {
      var list = (rows || []).slice(0, 3);
      if (!list.length) {
        refs.images.innerHTML = '<div class="hub-empty">Henüz görsel yok. “Görsel üret” ile başla.</div>';
      } else {
        refs.images.innerHTML = '<div class="hub-thumbs">' + list.map(function (row) {
          return '<button type="button" class="hub-thumb-btn" data-image="' + u.escapeHTML(row.id) + '" title="' + u.escapeHTML(row.prompt || 'Görsel') + '">' +
            '<img src="' + row.url + '" alt="" loading="lazy" /></button>';
        }).join('') + '</div>';
        refs.images.querySelectorAll('[data-image]').forEach(function (btn) {
          btn.addEventListener('click', function () { XSX.openWorkspace('visual'); });
        });
      }
      if (refs.imageCount) refs.imageCount.textContent = (rows || []).length + ' görsel';
    }).catch(function () {
      refs.images.innerHTML = '<div class="hub-empty">Galeri okunamadı.</div>';
    });
  }

  function tile(key, icon, title, desc) {
    return '<button type="button" class="hub-tile" data-goto="' + key + '">' +
      '<span class="tile-go"><span class="ui-icon">' + XSX.icon('chevron-right') + '</span></span>' +
      '<span class="tile-icon"><span class="ui-icon">' + XSX.icon(icon) + '</span></span>' +
      '<strong>' + u.escapeHTML(title) + '</strong>' +
      '<span>' + u.escapeHTML(desc) + '</span>' +
      '</button>';
  }

  function render() {
    el.innerHTML =
      '<div class="hub">' +
        '<section class="hub-hero">' +
          '<div class="hub-hello">' +
            '<span class="eyebrow">XSX V2.4 • PWA + 3D/4D VİDEO</span>' +
            '<h2>' + greeting() + userName() + '. Nereden başlıyoruz?</h2>' +
            '<p>Yaz, söyle veya komut paletini aç. Otonom mod açıkken söylediğin işlemleri onay sormadan uygularım.</p>' +
            '<div class="hub-hero-actions">' +
              '<button type="button" class="btn btn-primary" data-role="hero-chat">' + XSX.icon('chat') + '<span>Sohbete başla</span></button>' +
              '<button type="button" class="btn btn-ghost" data-role="hero-visual">' + XSX.icon('image') + '<span>Görsel üret</span></button>' +
              '<button type="button" class="btn btn-ghost" data-role="hero-video">' + XSX.icon('game') + '<span>Video üret</span></button>' +
              '<button type="button" class="btn btn-ghost" data-role="hero-palette"><span class="cmd-glyph">' + XSX.icon('search') + '</span><span>Komut paleti</span></button>' +
              '<button type="button" class="btn btn-ghost" data-role="hero-install"' + (XSX.pwa && XSX.pwa.canInstall() ? '' : ' hidden') + '>' + XSX.icon('download') + '<span>Uygulama olarak yükle</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="hub-hero-side">' +
            '<span class="hub-clock" data-role="clock">--:--</span>' +
            '<span class="hub-date" data-role="date"></span>' +
            '<span class="auto-pill" aria-hidden="true"><span class="dot"></span><span>OTONOM ÇEKİRDEK</span></span>' +
          '</div>' +
        '</section>' +
        '<section class="hub-stats">' +
          '<div class="hub-stat"><span>Model</span><strong data-role="mode">—</strong></div>' +
          '<div class="hub-stat"><span>Tam erişim</span><strong data-role="access">—</strong></div>' +
          '<div class="hub-stat"><span>Otonom mod</span><strong data-role="hub-autonomy">—</strong></div>' +
          '<div class="hub-stat"><span>Windows yetkisi</span><strong data-role="admin">—</strong></div>' +
        '</section>' +
        '<section class="hub-section">' +
          '<div class="hub-section-head"><h3>Hızlı geçiş</h3><span>V2 çalışma alanları</span></div>' +
          '<div class="hub-tiles">' +
            tile('turkish', 'chat', 'Türkçe Sohbet', 'Yaz veya konuş; araçları otonom çalıştırsın.') +
            tile('visual', 'image', 'Görsel Stüdyo', 'AI görsel üretimi, yerel taslak ve galeri.') +
            tile('video', 'game', 'Video Stüdyo', 'Omni ile sesli AI klipler; anime, blok dünyası, kapış stilleri ve gerçek 3D/4D derinlikli yerel sahneler.') +
            tile('siteclone', 'globe', 'Site Stüdyosu', 'Bir siteyi incele, benzersiz sürümünü üret.') +
            tile('game', 'game', 'Oyun Atölyesi', 'Şablonlar, AI ile oyun ve rekor takibi.') +
            tile('admin', 'shield', 'Yönetici Konsolu', 'Servisler, süreçler, ağ ve Windows araçları.') +
            tile('computer', 'monitor', 'Sistem Tarayıcı', 'Disk envanteri ve sistem raporu.') +
          '</div>' +
        '</section>' +
        '<section class="hub-columns">' +
          '<div class="hub-card">' +
            '<div class="hub-section-head"><h3>Son projeler</h3><span>Bu cihaz</span></div>' +
            '<div data-role="projects"></div>' +
          '</div>' +
          '<div class="hub-card">' +
            '<div class="hub-section-head"><h3>Son görseller</h3><span data-role="image-count">0 görsel</span></div>' +
            '<div data-role="images"></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    refs.clock = el.querySelector('[data-role="clock"]');
    refs.date = el.querySelector('[data-role="date"]');
    refs.mode = el.querySelector('[data-role="mode"]');
    refs.access = el.querySelector('[data-role="access"]');
    refs.autonomy = el.querySelector('[data-role="hub-autonomy"]');
    refs.admin = el.querySelector('[data-role="admin"]');
    refs.projects = el.querySelector('[data-role="projects"]');
    refs.images = el.querySelector('[data-role="images"]');
    refs.imageCount = el.querySelector('[data-role="image-count"]');

    el.querySelectorAll('[data-goto]').forEach(function (btn) {
      btn.addEventListener('click', function () { XSX.openWorkspace(btn.getAttribute('data-goto')); });
    });
    var chatBtn = el.querySelector('[data-role="hero-chat"]');
    if (chatBtn) chatBtn.addEventListener('click', function () { XSX.openWorkspace('turkish'); });
    var visualBtn = el.querySelector('[data-role="hero-visual"]');
    if (visualBtn) visualBtn.addEventListener('click', function () { XSX.openWorkspace('visual'); });
    var videoBtn = el.querySelector('[data-role="hero-video"]');
    if (videoBtn) videoBtn.addEventListener('click', function () { XSX.openWorkspace('video'); });
    var paletteBtn = el.querySelector('[data-role="hero-palette"]');
    if (paletteBtn) paletteBtn.addEventListener('click', function () {
      if (XSX.palette) XSX.palette.open();
    });
    var installBtn = el.querySelector('[data-role="hero-install"]');
    if (installBtn) installBtn.addEventListener('click', function () {
      if (!XSX.pwa) return;
      XSX.pwa.promptInstall().then(function (result) {
        if (result && result.ok) {
          installBtn.hidden = true;
          if (XSX.notify) XSX.notify.success('XSX AI uygulaması kuruldu.');
        } else {
          installBtn.hidden = true;
          if (XSX.notify) XSX.notify.info('Kurulum için Chrome’un adres çubuğundaki kur simgesini de kullanabilirsin.');
        }
      });
    });

    paintClock();
    paintStats();
    paintProjects();
    paintImages();
  }

  function mount(host) {
    el = host;
    render();
    setInterval(paintClock, 20000);
    XSX.bus.on('projects:changed', paintProjects);
    XSX.bus.on('ai:status', paintStats);
    XSX.bus.on('settings:changed', paintStats);
    XSX.bus.on('images:changed', paintImages);
    XSX.bus.on('pwa:available', function () {
      var btn = el.querySelector('[data-role="hero-install"]');
      if (btn) btn.hidden = false;
    });
    XSX.bus.on('pwa:installed', function () {
      var btn = el.querySelector('[data-role="hero-install"]');
      if (btn) btn.hidden = true;
    });
    XSX.bus.on('pwa:dismissed', function () {
      var btn = el.querySelector('[data-role="hero-install"]');
      if (btn) btn.hidden = true;
    });
    XSX.bus.on('workspace:open', function (payload) {
      if (payload && payload.key === 'hub') { paintStats(); paintProjects(); paintImages(); }
    });
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.hub = {
    key: 'hub',
    title: 'Merkez',
    subtitle: 'Otonom komuta merkezi',
    icon: 'home',
    group: 'MERKEZ',
    order: 0.5,
    fixed: true,
    mount: mount,
    onShow: function () { paintClock(); paintStats(); paintProjects(); paintImages(); }
  };
})(window.XSX = window.XSX || {});
