/* XSX AI — uygulama çekirdeği */
(function (XSX) {
  'use strict';

  var booted = false;
  var bootFailed = false;
  var lastRuntimeError = 0;

  function bootErrorText(message) {
    var splash = document.getElementById('boot-splash');
    var app = document.getElementById('app');
    var box = document.getElementById('boot-error');
    var detail = document.getElementById('boot-error-detail');
    if (splash) splash.hidden = true;
    if (app) app.hidden = true;
    if (detail) detail.textContent = String(message || 'Bilinmeyen hata');
    if (box) box.hidden = false;
  }

  function runtimeError(message) {
    if (!booted || bootFailed) {
      bootFailed = true;
      bootErrorText(message);
      return;
    }
    var now = Date.now();
    if (now - lastRuntimeError < 4000) return;
    lastRuntimeError = now;
    if (/ResizeObserver loop/i.test(message)) return;
    try {
      if (XSX.notify) XSX.notify.error('Beklenmeyen bir hata oluştu: ' + String(message).slice(0, 200));
      else console.error(message);
    } catch (e) { console.error(message); }
  }

  window.addEventListener('error', function (event) {
    if (event && event.target && event.target !== window && (event.target.src || event.target.href)) {
      if (booted) runtimeError('Bir kaynak yüklenemedi: ' + (event.target.src || event.target.href));
      return;
    }
    var msg = event && event.message ? event.message : 'Bilinmeyen çalışma zamanı hatası';
    console.error('[XSX]', msg, event && event.error);
    runtimeError(msg);
  });

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    var message = reason && reason.message ? reason.message : String(reason || 'İşlenmeyen söz reddi');
    console.error('[XSX promise]', reason);
    runtimeError(message);
  });

  if (!XSX || !XSX.utils || !XSX.storage || !XSX.bus) {
    bootErrorText('Çekirdek modüller yüklenemedi. Sayfayı yenilemeyi dene.');
    return;
  }

  var u = XSX.utils;
  var stor = XSX.storage;
  var KEYS = stor.KEYS;

  var DEFAULTS = {
    theme: 'dark',
    assistantLang: 'tr',
    apiProvider: 'auto',
    geminiApiKey: '',
    openaiApiKey: '',
    apiKey: '',
    apiKeyMigrated: false,
    apiBase: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiModel: 'gemini-3.6-flash',
    voiceName: '',
    voiceInputMode: 'auto',
    voiceDeviceId: '',
    rate: 2,
    pitch: 1,
    robotSpeak: true,
    robotProfile: 'real',
    profileV: 2,
    motion: true,
    handsFree: false,
    autoReply: true,
    voiceProfile: null,
    whatsappConsent: true,
    whatsappContacts: [],
    computerScanConsent: true,
    computerAiConsent: true,
    computerScope: 'user',
    autonomy: true,
    fullAccess: true,
    faFiles: true,
    faWrite: true,
    faDelete: true,
    faCommands: true,
    faApps: true,
    faClipboard: true,
    faScreen: true,
    faAi: true,
    faAuto: true,
    faAdminAuto: false
  };

  function normalizeSettings(input) {
    input = input || {};
    var next = Object.assign({}, DEFAULTS);
    if (['dark', 'night', 'contrast'].indexOf(input.theme) !== -1) next.theme = input.theme;
    if (input.assistantLang === 'en' || input.assistantLang === 'tr') next.assistantLang = input.assistantLang;
    if (input.apiKeyMigrated !== true) {
      var legacyKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
      var legacyProvider = XSX.ai && XSX.ai.detectProvider
        ? XSX.ai.detectProvider(legacyKey)
        : (/^sk-/i.test(legacyKey) ? 'openai' : 'google');
      if (legacyKey) {
        if (legacyProvider === 'openai' && !input.openaiApiKey) input.openaiApiKey = legacyKey;
        if (legacyProvider !== 'openai' && !input.geminiApiKey) input.geminiApiKey = legacyKey;
      }
    }
    var sanitize = XSX.ai && XSX.ai.sanitizeKey ? XSX.ai.sanitizeKey : function (key) { return String(key || '').trim(); };
    next.apiKey = sanitize(input.apiKey);
    next.geminiApiKey = sanitize(input.geminiApiKey);
    next.openaiApiKey = sanitize(input.openaiApiKey);
    if (typeof input.apiModel === 'string') next.apiModel = input.apiModel.trim().slice(0, 120);
    next.apiKeyMigrated = input.apiKeyMigrated === true;
    next.apiProvider = ['auto', 'google', 'openai'].indexOf(input.apiProvider) !== -1 ? input.apiProvider : 'auto';
    if (XSX.ai && XSX.ai.providerById) {
      var active = XSX.ai.providerInfo(next) || XSX.ai.providerById('google');
      next.apiKey = active.id === 'openai' ? next.openaiApiKey : next.geminiApiKey;
      next.apiBase = active.base;
      next.apiModel = XSX.ai.modelFits(active.id, next.apiModel) ? String(next.apiModel).trim() : active.model;
    }

    if (typeof input.voiceName === 'string') next.voiceName = input.voiceName.slice(0, 140);
    if (['auto', 'browser', 'gemini'].indexOf(input.voiceInputMode) !== -1) next.voiceInputMode = input.voiceInputMode;
    if (typeof input.voiceDeviceId === 'string') next.voiceDeviceId = input.voiceDeviceId.slice(0, 200);
    var rate = Number(input.rate);
    if (isFinite(rate) && rate >= 0.5 && rate <= 2) next.rate = rate;
    var pitch = Number(input.pitch);
    if (isFinite(pitch) && pitch >= 0.5 && pitch <= 1.6) next.pitch = pitch;
    if (typeof input.robotSpeak === 'boolean') next.robotSpeak = input.robotSpeak;
    if (input.robotProfile === 'real' || input.robotProfile === 'avatar' || input.robotProfile === 'robot') next.robotProfile = input.robotProfile;
    if (typeof input.motion === 'boolean') next.motion = input.motion;
    if (typeof input.handsFree === 'boolean') next.handsFree = input.handsFree;
    if (typeof input.autoReply === 'boolean') next.autoReply = input.autoReply;
    if (typeof input.whatsappConsent === 'boolean') next.whatsappConsent = input.whatsappConsent;
    if (typeof input.computerScanConsent === 'boolean') next.computerScanConsent = input.computerScanConsent;
    if (typeof input.computerAiConsent === 'boolean') next.computerAiConsent = input.computerAiConsent;
    if (input.computerScope === 'user' || input.computerScope === 'drives') next.computerScope = input.computerScope;
    ['fullAccess', 'faFiles', 'faWrite', 'faDelete', 'faCommands', 'faApps', 'faClipboard', 'faScreen', 'faAi', 'faAuto', 'faAdminAuto', 'autonomy'].forEach(function (key) {
      if (typeof input[key] === 'boolean') next[key] = input[key];
    });
    if (Array.isArray(input.whatsappContacts)) {
      next.whatsappContacts = input.whatsappContacts.slice(0, 100).map(function (item) {
        item = item || {};
        return {
          name: String(item.name || '').trim().slice(0, 60),
          phone: String(item.phone || '').replace(/[^0-9+]/g, '').slice(0, 20)
        };
      }).filter(function (item) { return !!item.name; });
    }
    if (input.voiceProfile && typeof input.voiceProfile === 'object') {
      var vp = input.voiceProfile;
      var letter = ['A', 'B', 'C', 'D'].indexOf(vp.letter) !== -1 ? vp.letter : 'A';
      var vpRate = Number(vp.rate);
      var vpPitch = Number(vp.pitch);
      next.voiceProfile = {
        letter: letter,
        voiceName: typeof vp.voiceName === 'string' ? vp.voiceName.slice(0, 140) : '',
        rate: isFinite(vpRate) ? Math.min(2, Math.max(0.5, vpRate)) : 1,
        pitch: isFinite(vpPitch) ? Math.min(1.6, Math.max(0.5, vpPitch)) : 1,
        f0: Math.max(0, Number(vp.f0) || 0),
        centroid: Math.max(0, Number(vp.centroid) || 0),
        syllableRate: Math.max(0, Number(vp.syllableRate) || 0),
        source: typeof vp.source === 'string' ? vp.source.slice(0, 140) : '',
        createdAt: typeof vp.createdAt === 'string' ? vp.createdAt.slice(0, 40) : ''
      };
    }
    return next;
  }

  var storedSettings = stor.get(KEYS.settings, {});
  var values = normalizeSettings(storedSettings);
  if (storedSettings && storedSettings.profileV !== 2) {
    values.robotProfile = 'real';
    values.profileV = 2;
    stor.set(KEYS.settings, values);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', values.theme);
  }

  function motionEnabled() {
    return !!values.motion && !u.prefersReducedMotion();
  }

  function applyMotion() {
    document.body.classList.toggle('reduce-motion', !motionEnabled());
    if (XSX.robot && XSX.robot.setMotion) {
      try { XSX.robot.setMotion(motionEnabled()); } catch (e) { console.warn('[XSX] motion:', e); }
    }
  }

  function setApiKey(provider, value) {
    var id = provider === 'openai' ? 'openai' : 'google';
    var key = XSX.ai && XSX.ai.sanitizeKey ? XSX.ai.sanitizeKey(value) : String(value || '').trim();
    if (key && (!XSX.ai || XSX.ai.detectProvider(key) !== id)) {
      throw new Error(id === 'openai' ? 'Bu alan bir OpenAI anahtarı bekliyor.' : 'Bu alan bir Gemini anahtarı bekliyor.');
    }
    var patch = { apiKeyMigrated: true };
    if (key) patch.apiProvider = id;
    else if (values.apiProvider === id) patch.apiProvider = 'auto';
    patch[id === 'openai' ? 'openaiApiKey' : 'geminiApiKey'] = key;
    return settingsApi.set(patch);
  }

  var settingsApi = {
    get: function (key, fallback) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : fallback;
    },
    all: function () { return Object.assign({}, values); },
    set: function (patch) {
      patch = patch || {};
      var next = normalizeSettings(Object.assign({}, values, patch));
      var changed = false;
      Object.keys(next).forEach(function (key) {
        if (next[key] !== values[key]) changed = true;
      });
      values = next;
      applyTheme();
      applyMotion();
      if (!stor.set(KEYS.settings, values)) {
        try { XSX.notify.warn('Ayarlar kalıcı olarak kaydedilemedi. Tarayıcı depolama alanı dolu olabilir.'); } catch (e) { /* yoksay */ }
      }
      if (XSX.bus) XSX.bus.emit('settings:changed', settingsApi.all());
      return changed ? settingsApi.all() : values;
    },
    reset: function () {
      values = normalizeSettings({});
      applyTheme();
      applyMotion();
      stor.set(KEYS.settings, values);
      XSX.bus.emit('settings:changed', settingsApi.all());
      return settingsApi.all();
    },
    setApiKey: setApiKey
  };

  Object.keys(DEFAULTS).forEach(function (key) {
    Object.defineProperty(settingsApi, key, {
      enumerable: true,
      get: function () { return values[key]; }
    });
  });

  XSX.settings = settingsApi;
  applyTheme();

  if (XSX.agent && typeof XSX.agent.syncPermissions === 'function') {
    XSX.agent.syncPermissions(true);
    if (XSX.bus) {
      XSX.bus.on('settings:changed', function () { XSX.agent.syncPermissions(); });
    }
  }

  if (values.faAdminAuto === true && XSX.agent && typeof XSX.agent.admin === 'function') {
    setTimeout(function () {
      XSX.agent.admin().then(function (info) {
        if (!info || !info.ok || info.isAdmin) return;
        return XSX.agent.elevate();
      }).catch(function () { /* yoksay */ });
    }, 1800);
  }

  var els = {};
  var panels = {};
  var metasByKey = {};
  var metaList = [];
  var activeKey = null;
  var ui = stor.getUI();

  function refs() {
    els.app = document.getElementById('app');
    els.splash = document.getElementById('boot-splash');
    els.host = document.getElementById('ws-host');
    els.nav = document.getElementById('sidebar-nav');
    els.scrim = document.getElementById('sidebar-scrim');
    els.sidebar = document.getElementById('sidebar');
    els.btnMenu = document.getElementById('btn-menu');
    els.btnCollapse = document.getElementById('btn-collapse');
    els.btnRobot = document.getElementById('btn-robot');
    els.btnSettings = document.getElementById('btn-settings-jump');
    els.btnCommand = document.getElementById('btn-command');
    els.autonomyPill = document.getElementById('autonomy-pill');
    els.autonomyLabel = document.getElementById('autonomy-label');
    els.btnRailClose = document.getElementById('btn-rail-close');
    els.modeBadge = document.getElementById('mode-badge');
    els.modeLabel = document.getElementById('mode-label');
    els.sidebarMode = document.getElementById('sidebar-mode');
    els.crumb = document.getElementById('topbar-crumb');
    els.title = document.getElementById('topbar-title');
    els.stage = document.getElementById('robot-stage');
    els.robotState = document.getElementById('robot-state');
    els.btnLock = document.getElementById('btn-lock');
    els.btnFullscreen = document.getElementById('btn-fullscreen');
    els.btnProfile = document.getElementById('btn-profile');
    els.renderBadge = document.getElementById('render-badge');

    if (!els.app || !els.host || !els.nav) {
      throw new Error('Temel arayüz iskeleti eksik (app / ws-host / sidebar-nav).');
    }
  }

  function hydrateStatic() {
    document.querySelectorAll('[data-logo]').forEach(function (node) {
      node.innerHTML = XSX.logoMark();
    });
    document.querySelectorAll('[data-icon]').forEach(function (node) {
      var name = node.getAttribute('data-icon');
      var label = node.textContent.trim();
      node.innerHTML = XSX.icon(name) + (label ? '<span>' + u.escapeHTML(label) + '</span>' : '');
    });
  }

  function refreshMode() {
    var ready = false;
    var label = 'Yerel Mod';
    var info = null;
    try {
      ready = XSX.ai.isReady();
      label = XSX.ai.modeLabel ? XSX.ai.modeLabel() : (ready ? 'API Hazır' : 'Yerel Mod');
      info = XSX.ai.providerInfo ? XSX.ai.providerInfo() : null;
    } catch (e) { ready = false; label = 'Yerel Mod'; }
    if (els.modeLabel) els.modeLabel.textContent = label;
    if (els.modeBadge) {
      els.modeBadge.classList.toggle('is-api', ready);
      els.modeBadge.title = ready
        ? (info ? info.label + ' • ' : '') + (values.apiModel || 'API') + ' — dokunarak API ayarlarını aç'
        : 'Yerel mod: API anahtarı yok. Ayarlar’dan Gemini veya OpenAI anahtarını yapıştır.';
    }
    if (els.sidebarMode) {
      els.sidebarMode.textContent = ready
        ? ((info && info.short ? info.short : 'API') + ' • ' + (values.apiModel || 'Model'))
        : 'Sınırlı mod';
    }
  }

  function refreshAutonomy() {
    var on = values.autonomy !== false;
    document.body.classList.toggle('autonomy-off', !on);
    if (els.autonomyPill) {
      els.autonomyPill.setAttribute('aria-pressed', on ? 'true' : 'false');
      els.autonomyPill.setAttribute('title', on
        ? 'Otonom mod açık: söylenen işlemler onay sorulmadan uygulanır'
        : 'Otonom mod kapalı: her işlem için onay istenir');
    }
    if (els.autonomyLabel) els.autonomyLabel.textContent = on ? 'OTONOM' : 'ONAYLI';
  }

  function buildNav() {
    metaList = Object.keys(XSX.workspaces || {}).map(function (key) {
      return XSX.workspaces[key];
    }).filter(function (meta) {
      return meta && meta.key && typeof meta.mount === 'function';
    }).sort(function (a, b) {
      return (a.order || 99) - (b.order || 99);
    });

    metaList.forEach(function (meta) { metasByKey[meta.key] = meta; });

    var GROUP_ORDER = ['MERKEZ', 'SOHBET', 'ÜRETİM', 'ÇALIŞMA', 'SİSTEM'];
    var groups = [];
    metaList.forEach(function (meta) {
      var group = meta.group || 'DİĞER';
      if (groups.indexOf(group) === -1) groups.push(group);
    });
    groups.sort(function (a, b) {
      var ai = GROUP_ORDER.indexOf(a);
      var bi = GROUP_ORDER.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });

    var html = '';
    groups.forEach(function (group) {
      html += '<div class="nav-group"><span class="nav-group-label">' + u.escapeHTML(group) + '</span>';
      metaList.filter(function (meta) { return (meta.group || 'DİĞER') === group; }).forEach(function (meta) {
        html += '<button type="button" class="nav-item" data-workspace="' + u.escapeHTML(meta.key) + '" title="' + u.escapeHTML(meta.title) + '">' +
          '<span class="nav-icon">' + XSX.icon(meta.icon || 'sparkles') + '</span>' +
          '<span class="nav-label">' + u.escapeHTML(meta.title) + '</span>' +
          '</button>';
      });
      html += '</div>';
    });

    els.nav.innerHTML = html;

    els.nav.querySelectorAll('[data-workspace]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWorkspace(btn.getAttribute('data-workspace'));
      });
    });
  }

  function showWorkspaceCrash(host, meta, error) {
    host.innerHTML =
      '<div class="ws-crash">' +
        '<span class="ws-crash-icon">' + XSX.icon('alert') + '</span>' +
        '<h3>' + u.escapeHTML(meta.title) + ' yüklenemedi</h3>' +
        '<p>' + u.escapeHTML(error && error.message ? error.message : 'Bilinmeyen hata') + '</p>' +
        '<button type="button" class="btn btn-primary btn-sm" data-retry>' + XSX.icon('refresh') + '<span>Tekrar dene</span></button>' +
      '</div>';
    var retry = host.querySelector('[data-retry]');
    if (retry) {
      retry.addEventListener('click', function () {
        host.innerHTML = '';
        mountMeta(host, meta);
        openWorkspace(meta.key);
      });
    }
  }

  function mountMeta(host, meta) {
    host.classList.toggle('is-fixed', !!meta.fixed);
    try {
      meta.mount(host);
    } catch (error) {
      console.error('[XSX workspace:' + meta.key + ']', error);
      showWorkspaceCrash(host, meta, error);
      try { XSX.notify.error(meta.title + ' açılırken hata oluştu.'); } catch (e) { /* yoksay */ }
    }
  }

  function ensurePanel(meta) {
    if (panels[meta.key]) return panels[meta.key];
    var section = document.createElement('section');
    section.className = 'workspace';
    section.id = 'ws-' + meta.key;
    section.setAttribute('data-workspace-panel', meta.key);
    els.host.appendChild(section);
    panels[meta.key] = section;
    mountMeta(section, meta);
    return section;
  }

  function updateNav(meta) {
    if (!els.nav) return;
    els.nav.querySelectorAll('[data-workspace]').forEach(function (btn) {
      var current = btn.getAttribute('data-workspace') === meta.key;
      btn.classList.toggle('is-active', current);
      if (current) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }

  function updateHeader(meta) {
    if (els.title) {
      els.title.textContent = meta.title;
      els.title.classList.remove('is-swap');
      void els.title.offsetWidth;
      els.title.classList.add('is-swap');
    }
    if (els.crumb) els.crumb.textContent = 'XSX AI / ' + (meta.group || 'Çalışma Alanı');
    document.title = meta.title + ' — XSX AI V3.1';
  }

  function openWorkspace(key, params) {
    var meta = metasByKey[key];
    if (!meta) {
      meta = metasByKey.voice || metasByKey.turkish || metaList[0];
      if (!meta) throw new Error('Açılabilir çalışma alanı bulunamadı.');
    }
    var section = ensurePanel(meta);

    Object.keys(panels).forEach(function (panelKey) {
      panels[panelKey].classList.toggle('is-active', panelKey === meta.key);
    });

    activeKey = meta.key;
    updateNav(meta);
    updateHeader(meta);
    stor.setUI({ workspace: meta.key });
    closeDrawer();

    if (typeof meta.onShow === 'function') {
      try { meta.onShow(params || {}); }
      catch (error) {
        console.error('[XSX onShow:' + meta.key + ']', error);
        try { XSX.notify.error(meta.title + ' güncellenemedi.'); } catch (e) { /* yoksay */ }
      }
    }

    if (meta.fixed) {
      try { els.host.scrollTop = 0; } catch (e) { /* yoksay */ }
    }

    XSX.bus.emit('workspace:open', { key: meta.key, meta: meta, params: params || {} });
    return meta;
  }

  XSX.openWorkspace = openWorkspace;
  XSX.getActiveWorkspace = function () { return activeKey; };

  function setDrawer(open) {
    document.body.classList.toggle('sidebar-open', !!open);
    if (els.scrim) els.scrim.hidden = !open;
    if (els.btnMenu) els.btnMenu.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function closeDrawer() { setDrawer(false); }

  function setRobotVisible(visible, silent) {
    var on = !!visible;
    document.body.classList.toggle('robot-on', on);
    document.body.classList.toggle('robot-off', !on);
    if (els.btnRobot) {
      els.btnRobot.setAttribute('aria-pressed', on ? 'true' : 'false');
      els.btnRobot.setAttribute('aria-label', on ? 'Robot panelini kapat' : 'Robot panelini aç');
    }
    stor.setUI({ robot: on });
    if (on) {
      setTimeout(function () {
        try { window.dispatchEvent(new Event('resize')); } catch (e) { /* yoksay */ }
      }, 60);
    }
    if (!silent) {
      try { XSX.notify.info(on ? 'Robot paneli açıldı.' : 'Robot paneli gizlendi.'); } catch (e) { /* yoksay */ }
    }
  }

  XSX.ui = {
    setRobot: setRobotVisible,
    isRobotVisible: function () { return document.body.classList.contains('robot-on'); },
    openWorkspace: openWorkspace,
    setDrawer: setDrawer
  };

  function mountRobot() {
    if (!els.stage) return;
    try {
      XSX.robot.mount(els.stage);
      applyMotion();
    } catch (error) {
      console.error('[XSX robot]', error);
      els.stage.innerHTML = '<div class="robot-mount-fail">' + XSX.icon('robot') +
        '<strong>Robot görünümü yüklenemedi</strong><span>Uygulamanın diğer bölümleri çalışmaya devam ediyor.</span></div>';
      try { XSX.notify.warn('3D robot başlatılamadı; sohbet ve diğer araçlar kullanılabilir.'); } catch (e) { /* yoksay */ }
    }
    if (XSX.avatar && typeof XSX.avatar.mount === 'function') {
      try { XSX.avatar.mount(els.stage); } catch (error) { console.warn('[XSX avatar]', error); }
    }
    if (XSX.realAvatar && typeof XSX.realAvatar.mount === 'function') {
      try { XSX.realAvatar.mount(els.stage); } catch (error) { console.warn('[XSX real avatar]', error); }
    }
    applyProfile();
  }

  function profileOf() {
    var wanted = values.robotProfile;
    if (wanted !== 'real' && wanted !== 'avatar' && wanted !== 'robot') wanted = 'real';
    if (wanted === 'real' && !(XSX.realAvatar && XSX.realAvatar.ready && XSX.realAvatar.ready())) wanted = 'avatar';
    if (wanted === 'avatar' && !(XSX.avatar && XSX.avatar.ready && XSX.avatar.ready())) wanted = 'robot';
    return wanted;
  }

  function applyProfile() {
    var active = profileOf();
    document.body.classList.toggle('profile-real', active === 'real');
    document.body.classList.toggle('avatar-mode', active === 'avatar');
    if (els.stage) {
      els.stage.classList.toggle('is-real', active === 'real');
      els.stage.classList.toggle('is-avatar', active === 'avatar');
    }
    if (els.btnProfile) {
      els.btnProfile.setAttribute('title', 'Karakter seç — şu an: ' + (active === 'real' ? 'Anime karakter' : active === 'avatar' ? 'Çizim karakter' : '3D robot'));
    }
    if (els.renderBadge) {
      els.renderBadge.textContent = active === 'real' ? 'ANİME' : active === 'avatar' ? '2D' : '3D';
    }
    if (XSX.realAvatar && typeof XSX.realAvatar.setActive === 'function') {
      try { XSX.realAvatar.setActive(active === 'real'); } catch (e) { /* yoksay */ }
    }
    if (XSX.avatar && typeof XSX.avatar.setActive === 'function') {
      try { XSX.avatar.setActive(active === 'avatar'); } catch (e) { /* yoksay */ }
    }
  }

  function setProfile(next) {
    if (next !== 'real' && next !== 'avatar' && next !== 'robot') return;
    settingsApi.set({ robotProfile: next });
    applyProfile();
    try {
      XSX.notify.info(next === 'real' ? 'Anime karakter açıldı.' : next === 'avatar' ? 'Çizim karakter açıldı.' : '3D robot görünümüne geçildi.');
    } catch (e) { /* yoksay */ }
  }

  function openCharacterPicker() {
    var body = document.createElement('div');
    body.className = 'char-grid';
    var items = [
      {
        id: 'real', title: 'Anime Karakter', desc: 'Anime portre; konuşurken ağzı ve kafası hareket eder.',
        thumb: '<div class="char-thumb"><img src="assets/avatar/xsx-anime-kesim.webp" alt="Anime karakter" /></div>'
      },
      {
        id: 'avatar', title: 'Çizim Karakter', desc: 'Neon çizim; pembe fiyonk, yıldızlar ve mikrofon detayları.',
        thumb: '<div class="char-thumb is-avatar">' + XSX.icon('star') + '</div>'
      },
      {
        id: 'robot', title: '3D Robot', desc: 'Three.js nöral varlık; WebGL yoksa 2D güvenli moda geçer.',
        thumb: '<div class="char-thumb is-robot">' + XSX.icon('robot') + '</div>'
      }
    ];
    var current = profileOf();
    var picker = null;
    items.forEach(function (item) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'char-card' + (item.id === current ? ' is-active' : '');
      card.setAttribute('data-char', item.id);
      card.innerHTML = item.thumb +
        '<div class="char-meta"><strong>' + u.escapeHTML(item.title) + '</strong><span>' + u.escapeHTML(item.desc) + '</span></div>' +
        (item.id === current ? '<span class="char-badge">ETKİN</span>' : '');
      card.addEventListener('click', function () {
        setProfile(item.id);
        body.querySelectorAll('.char-card').forEach(function (node) {
          var on = node === card;
          node.classList.toggle('is-active', on);
          var badge = node.querySelector('.char-badge');
          if (on && !badge) {
            var tag = document.createElement('span');
            tag.className = 'char-badge';
            tag.textContent = 'ETKİN';
            node.appendChild(tag);
          } else if (!on && badge) {
            badge.remove();
          }
        });
        if (picker) picker.close();
      });
      body.appendChild(card);
    });
    picker = XSX.modal({
      title: 'Karakter seç',
      subtitle: 'Asistanın görünümünü seç • tercih bu cihazda saklanır',
      body: body,
      size: 'lg',
      actions: [{ label: 'Kapat', variant: 'ghost' }]
    });
  }

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function toggleFullscreen() {
    var root = document.documentElement;
    try {
      if (isFullscreen()) {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document);
      } else {
        var enter = root.requestFullscreen || root.webkitRequestFullscreen;
        if (enter) {
          var result = enter.call(root);
          if (result && result.catch) result.catch(function () {
            try { XSX.notify.warn('Tam ekran tarayıcı tarafından engellendi.'); } catch (e) { /* yoksay */ }
          });
        } else if (window.xsxDesktop && window.xsxDesktop.toggleFullscreen) {
          window.xsxDesktop.toggleFullscreen();
        } else {
          XSX.notify.warn('Bu tarayıcı tam ekranı desteklemiyor.');
        }
      }
    } catch (error) {
      try { XSX.notify.warn('Tam ekran değiştirilemedi: ' + error.message); } catch (e) { /* yoksay */ }
    }
  }

  function refreshFullscreenBtn() {
    if (!els.btnFullscreen) return;
    var on = isFullscreen();
    els.btnFullscreen.innerHTML = XSX.icon(on ? 'collapse' : 'expand');
    els.btnFullscreen.setAttribute('title', on ? 'Tam ekrandan çık (F11)' : 'Tam ekran (F11)');
  }

  function hideSplash() {
    if (!els.splash) return;
    els.splash.classList.add('is-done');
    setTimeout(function () {
      if (els.splash && els.splash.parentNode) els.splash.parentNode.removeChild(els.splash);
      els.splash = null;
    }, 650);
  }

  function bindUi() {
    if (els.btnMenu) {
      els.btnMenu.addEventListener('click', function () {
        setDrawer(!document.body.classList.contains('sidebar-open'));
      });
    }
    if (els.scrim) {
      els.scrim.addEventListener('click', closeDrawer);
    }
    if (els.btnCollapse) {
      els.btnCollapse.addEventListener('click', function () {
        var collapsed = !document.body.classList.contains('sidebar-collapsed');
        document.body.classList.toggle('sidebar-collapsed', collapsed);
        stor.setUI({ collapsed: collapsed });
        els.btnCollapse.setAttribute('aria-label', collapsed ? 'Menüyü genişlet' : 'Menüyü daralt');
        els.btnCollapse.setAttribute('title', collapsed ? 'Menüyü genişlet' : 'Menüyü daralt');
        setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 300);
      });
    }
    if (els.btnRobot) {
      els.btnRobot.addEventListener('click', function () {
        setRobotVisible(!document.body.classList.contains('robot-on'));
      });
    }
    if (els.btnRailClose) {
      els.btnRailClose.addEventListener('click', function () { setRobotVisible(false, true); });
    }
    if (els.btnSettings) {
      els.btnSettings.addEventListener('click', function () { openWorkspace('settings'); });
    }
    if (els.btnLock) {
      els.btnLock.addEventListener('click', function () { XSX.security.lock(); });
    }
    if (els.btnProfile) {
      els.btnProfile.addEventListener('click', openCharacterPicker);
    }
    if (els.btnFullscreen) {
      els.btnFullscreen.addEventListener('click', toggleFullscreen);
    }
    document.addEventListener('fullscreenchange', refreshFullscreenBtn);
    document.addEventListener('webkitfullscreenchange', refreshFullscreenBtn);
    window.addEventListener('keydown', function (event) {
      if (event.key !== 'F11' || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      toggleFullscreen();
    });
    if (els.btnCommand) {
      els.btnCommand.addEventListener('click', function () {
        if (XSX.palette && XSX.palette.open) XSX.palette.open();
      });
    }
    if (els.autonomyPill) {
      els.autonomyPill.addEventListener('click', function () {
        var next = !(values.autonomy !== false);
        settingsApi.set({ autonomy: next });
        refreshAutonomy();
        try { XSX.notify.info(next ? 'Otonom mod açık: işlemler onay sorulmadan uygulanır.' : 'Otonom mod kapalı: işlemler onay ister.'); } catch (e) { /* yoksay */ }
        if (next) {
          try {
            if (XSX.agent && XSX.agent.status) XSX.agent.status();
          } catch (e) { /* yoksay */ }
        }
      });
    }
    if (els.modeBadge) {
      els.modeBadge.addEventListener('click', function () {
        openWorkspace('settings', { section: 'api' });
      });
    }
    document.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWorkspace(btn.getAttribute('data-nav'));
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (document.body.classList.contains('modal-open')) return;
      if (document.body.classList.contains('sidebar-open')) { closeDrawer(); return; }
      if (window.innerWidth <= 1200 && document.body.classList.contains('robot-on')) setRobotVisible(false, true);
    });

    window.addEventListener('resize', u.debounce(function () {
      if (window.innerWidth > 1024) closeDrawer();
      try { window.dispatchEvent(new Event('xsx:resize')); } catch (e) { /* yoksay */ }
    }, 160));

    XSX.bus.on('settings:changed', refreshMode);
    XSX.bus.on('settings:changed', refreshAutonomy);
    XSX.bus.on('settings:changed', applyProfile);
    XSX.bus.on('ai:status', refreshMode);
    XSX.bus.on('robot:state', function (payload) {
      if (!els.robotState || !payload) return;
      if (payload.label) els.robotState.textContent = payload.label;
    });
    XSX.bus.on('speech:error', function (payload) {
      if (!payload || !payload.hint || !payload.message) return;
      try { XSX.notify.warn(payload.message); } catch (e) { /* yoksay */ }
    });
  }

  function applyInitialUi() {
    var collapsed = !!ui.collapsed && window.innerWidth > 1024;
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    if (els.btnCollapse) els.btnCollapse.setAttribute('aria-label', collapsed ? 'Menüyü genişlet' : 'Menüyü daralt');

    var robotVisible = typeof ui.robot === 'boolean' ? ui.robot : window.innerWidth > 1200;
    setRobotVisible(robotVisible, true);
    refreshAutonomy();

    if (!stor.available()) {
      try { XSX.notify.warn('Tarayıcı depolaması kullanılamıyor. Ayarlar ve sohbetler kalıcı saklanamaz.'); } catch (e) { /* yoksay */ }
    }
  }

  function autoVerifyApi() {
    try {
      if (!XSX.ai.isReady()) return;
      if (XSX.ai.status && XSX.ai.status().state === 'ok') return;
      XSX.ai.verify({ timeout: 15000 }).then(function (res) {
        if (!res.ok) console.warn('[XSX API] anahtar doğrulanamadı:', res.message);
      }).catch(function (error) { console.warn('[XSX API] doğrulama hatası:', error); });
    } catch (e) { /* yoksay */ }
  }

  function afterBootGate() {
    setTimeout(function () {
      mountRobot();
      refreshMode();
      refreshAutonomy();
      if (XSX.palette && XSX.palette.mount) {
        try { XSX.palette.mount(); } catch (e) { console.warn('[XSX palette]', e); }
      }
      if (XSX.bus) XSX.bus.emit('app:ready', {});
      setTimeout(autoVerifyApi, 900);
    }, 40);
  }

  function boot() {
    refs();
    hydrateStatic();
    buildNav();
    applyInitialUi();
    bindUi();

    var initial = ui.workspace;
    if (!metasByKey[initial]) initial = 'hub';
    if (!metasByKey[initial]) initial = 'voice';
    openWorkspace(initial);

    els.app.hidden = false;
    document.body.classList.add('app-ready');
    hideSplash();

    var gate;
    try {
      gate = XSX.security && typeof XSX.security.init === 'function'
        ? XSX.security.init()
        : Promise.resolve(true);
    } catch (error) {
      console.warn('[XSX security]', error);
      gate = Promise.resolve(true);
    }

    Promise.resolve(gate).then(afterBootGate, function () { afterBootGate(); });
  }

  XSX.characters = {
    open: openCharacterPicker,
    set: setProfile,
    current: profileOf
  };
  XSX.fullscreen = { toggle: toggleFullscreen, isActive: isFullscreen };

  try {
    boot();
    booted = true;
  } catch (error) {
    console.error('[XSX boot]', error);
    bootFailed = true;
    bootErrorText((error && (error.stack || error.message)) || 'Uygulama başlatılamadı.');
  }
})(window.XSX = window.XSX || {});
