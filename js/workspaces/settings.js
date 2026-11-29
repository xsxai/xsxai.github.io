/* XSX AI — Ayarlar */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var stor = XSX.storage;
  var el = null;
  var refs = {};
  var testing = false;
  var apiLastResult = null;
  var verifyTimer = null;
  var sessionVerifyKey = '';
  var notifiedKey = '';

  var SECTIONS = [
    { id: 'appearance', label: 'Görünüm', icon: 'palette' },
    { id: 'language', label: 'Dil', icon: 'globe' },
    { id: 'api', label: 'API Bağlantısı', icon: 'key' },
    { id: 'analysis', label: 'XSX Analiz', icon: 'sparkles' },
    { id: 'fullaccess', label: 'Tam Erişim', icon: 'terminal' },
    { id: 'voice', label: 'Ses', icon: 'volume' },
    { id: 'permissions', label: 'İzin Merkezi', icon: 'shield' },
    { id: 'security', label: 'Güvenlik', icon: 'lock' },
    { id: 'robot', label: 'Robot', icon: 'robot' },
    { id: 'history', label: 'Sohbet Geçmişi', icon: 'clock' },
    { id: 'privacy', label: 'Gizlilik ve İzinler', icon: 'shield' },
    { id: 'about', label: 'Hakkında', icon: 'info' }
  ];

  function apiReady() { return XSX.ai.isReady(); }

  function providerText() {
    var info = XSX.ai.providerInfo();
    return info.label + ' • ' + (info.model || 'model seçilmedi');
  }

  function apiStatusMessage() {
    var info = XSX.ai.providerInfo();
    var key = info.key || '';
    var savedCount = (XSX.settings.geminiApiKey ? 1 : 0) + (XSX.settings.openaiApiKey ? 1 : 0);
    if (!key) return savedCount
      ? 'Kayıtlı anahtar var ama aktif sağlayıcı için anahtar yok. Sağlayıcı seçimini veya eksik anahtarı kontrol et.'
      : 'Anahtar yok. Yerel mod çalışıyor; Gemini veya OpenAI anahtarını ilgili alana yapıştırınca seçilen sağlayıcı devreye girer.';
    if (XSX.ai.detectProvider(key) !== info.id) return 'Aktif sağlayıcının anahtarı biçimi uygun değil. İlgili alana tam anahtarı yeniden yapıştır.';
    if (testing) return 'Anahtar kaydedildi. ' + providerText() + ' • bağlantı arka planda sınanıyor…';
    var live = XSX.ai.status ? XSX.ai.status() : null;
    var result = apiLastResult || (live && live.state && live.state !== 'unknown' ? live : null);
    if (result && result.state === 'ok') {
      return 'Doğrulandı ✓ ' + providerText() + ' — model yanıt verdi' +
        (result.ms ? ' (' + result.ms + ' ms)' : '') + '. Sohbette hemen kullanabilirsin.';
    }
    if (result && result.state === 'rejected') {
      return u.truncate(result.message || 'API anahtarı reddedildi. Yeni bir anahtar oluşturup tekrar yapıştır.', 180);
    }
    if (result && result.state === 'quota') {
      return u.truncate(result.message || 'Kota veya istek sınırı doldu. Biraz bekleyip tekrar dene.', 180);
    }
    if (result && result.state === 'network') {
      return 'Anahtar kaydedildi; şu an doğrulanamadı (ağ/CORS). Sohbette denendiğinde gerçek sonuç görünecek.';
    }
    if (result && result.state === 'error') {
      return 'Anahtar kaydedildi ama doğrulama başarısız: ' + u.truncate(result.message || 'bilinmeyen hata', 120);
    }
    if (result && result.state === 'model') {
      return 'Güncel ' + info.label + ' modeli sınanıyor… Anahtar kaydedildi; uygun model otomatik seçiliyor.';
    }
    return 'Anahtar kaydedildi. ' + info.label + ' bağlantısı birazdan otomatik doğrulanacak; sonucu burada göreceksin.';
  }

  function updateModeUi() {
    var ready = apiReady();
    if (refs.modeChip) {
      refs.modeChip.textContent = XSX.ai.modeLabel();
      refs.modeChip.classList.toggle('is-api', ready);
    }
    if (refs.apiState) {
      refs.apiState.textContent = apiStatusMessage();
      var state = (apiLastResult && apiLastResult.state) || (XSX.ai.status ? XSX.ai.status().state : '');
      var failed = state === 'rejected' || state === 'error' || state === 'quota';
      refs.apiState.classList.toggle('is-ok', ready && !testing && !failed);
      refs.apiState.classList.toggle('is-error', ready && !testing && failed);
      refs.apiState.classList.toggle('is-testing', testing);
    }
    if (refs.apiAuto) {
      var info = XSX.ai.providerInfo();
      refs.apiAuto.textContent = 'Aktif: ' + info.label + ' • Model: ' + (info.model || 'otomatik') +
        (info.key ? ' • otomatik ayarlandı' : ' • anahtar yapıştırınca hazır');
    }
    if (refs.robotMode) {
      refs.robotMode.textContent = ready ? 'Model: ' + (XSX.settings.apiModel || 'API') : 'Yerel çekirdek • API anahtarı yok';
    }
    if (refs.robotMode2) {
      refs.robotMode2.textContent = ready ? 'API • ' + (XSX.settings.apiModel || 'Model') : 'Yerel çekirdek';
    }
  }

  function refreshXsxAnalysis() {
    var key = window.XSXHelper && XSXHelper.xsxKey ? XSXHelper.xsxKey() : '';
    if (refs.xsxProfileKey) refs.xsxProfileKey.textContent = key || 'Henüz oluşturulmadı';
    if (refs.xsxKeyStatus) {
      refs.xsxKeyStatus.textContent = key
        ? 'XSX KEY bağlı · yerel analiz bu profille çalışıyor.'
        : 'Anahtar oluşturulmadan da ücretsiz yerel analiz çalışır.';
    }
  }

  function createXsxKeyFromSettings() {
    var name = refs.xsxKeyName ? refs.xsxKeyName.value : '';
    if (!window.XSXHelper || !XSXHelper.saveXsxKey) {
      if (refs.xsxKeyStatus) refs.xsxKeyStatus.textContent = 'Yardımcı paneli bu sayfada yüklü değil.';
      return;
    }
    if (refs.xsxKeyStatus) refs.xsxKeyStatus.textContent = 'XSX KEY bu cihazda oluşturuluyor…';
    XSXHelper.saveXsxKey(name).then(function (message) {
      if (refs.xsxKeyStatus) refs.xsxKeyStatus.textContent = message;
      if (refs.xsxKeyName) refs.xsxKeyName.value = '';
      refreshXsxAnalysis();
    }).catch(function (e) {
      if (refs.xsxKeyStatus) refs.xsxKeyStatus.textContent = 'XSX KEY oluşturulamadı: ' + (e.message || 'bilinmiyor');
    });
  }

  function copyXsxKeyFromSettings() {
    if (!window.XSXHelper || !XSXHelper.copyXsxKey) return;
    XSXHelper.copyXsxKey().then(function (ok) {
      if (refs.xsxKeyStatus) {
        refs.xsxKeyStatus.textContent = ok ? 'XSX KEY panoya kopyalandı.' : 'Kopyalanamadı; XSX KEY profil satırından okuyabilirsin.';
      }
    });
  }

  function runXsxAnalysis() {
    if (!refs.xsxAnalysisInput) return;
    var text = refs.xsxAnalysisInput.value;
    if (window.XSXHelper && XSXHelper.analyze) {
      XSXHelper.analyze(text, refs.xsxAnalysisProposal, refs.xsxAnalysisStatus);
      return;
    }
    if (refs.xsxAnalysisStatus) {
      refs.xsxAnalysisStatus.textContent = 'Yardımcı paneli bu sayfada yüklü değil; XSX KEY yine bu cihazda saklanır.';
    }
  }

  function openXsxAnalysis() {
    if (window.XSXHelper && XSXHelper.openSettings) {
      XSXHelper.openSettings(refs.xsxAnalysisInput ? refs.xsxAnalysisInput.value : '');
    }
  }

  function voiceOptions() {
    var list = XSX.speech.voicesForLang((XSX.settings.assistantLang === 'en') ? 'en-US' : 'tr-TR');
    var saved = XSX.settings.voiceName || '';
    var html = '<option value="">Otomatik (önerilen)</option>';
    var found = false;
    list.forEach(function (voice) {
      if (voice.name === saved) found = true;
      html += '<option value="' + u.escapeHTML(voice.name) + '">' + u.escapeHTML(voice.name) + ' — ' + u.escapeHTML(voice.lang || '') + '</option>';
    });
    if (saved && !found) html += '<option value="' + u.escapeHTML(saved) + '">' + u.escapeHTML(saved) + ' (kayıtlı)</option>';
    return html;
  }

  function refreshVoiceSelect() {
    if (!refs.voiceSelect) return;
    refs.voiceSelect.innerHTML = voiceOptions();
    refs.voiceSelect.value = XSX.settings.voiceName || '';
    if (refs.voiceCount) {
      var count = XSX.speech.voicesForLang((XSX.settings.assistantLang === 'en') ? 'en-US' : 'tr-TR').length;
      refs.voiceCount.textContent = count + ' ses';
    }
  }

  function setToggle(node, value) {
    if (!node) return;
    node.setAttribute('aria-checked', value ? 'true' : 'false');
  }

  var FA_TOGGLES = {
    'fa-files': 'faFiles',
    'fa-write': 'faWrite',
    'fa-delete': 'faDelete',
    'fa-commands': 'faCommands',
    'fa-apps': 'faApps',
    'fa-clipboard': 'faClipboard',
    'fa-screen': 'faScreen',
    'fa-ai': 'faAi',
    'fa-auto': 'faAuto'
  };

  function faOutput(text) {
    if (refs.faOutput) refs.faOutput.textContent = String(text || '').slice(0, 8000);
  }

  function refreshFullAccess() {
    var agent = XSX.agent;
    var bridgeOk = !!(agent && agent.available());
    var enabled = XSX.settings.fullAccess !== false;
    if (refs.faMaster) setToggle(refs.faMaster, enabled);
    Object.keys(FA_TOGGLES).forEach(function (role) {
      var node = el && el.querySelector('[data-role="' + role + '"]');
      if (node) setToggle(node, XSX.settings[FA_TOGGLES[role]] !== false);
    });
    var faAdminAuto = el && el.querySelector('[data-role="fa-admin-auto"]');
    if (faAdminAuto) setToggle(faAdminAuto, XSX.settings.faAdminAuto === true);
    var autonomyToggle = el && el.querySelector('[data-role="autonomy"]');
    if (autonomyToggle) setToggle(autonomyToggle, XSX.settings.autonomy !== false);
    if (refs.faState) {
      refs.faState.textContent = !bridgeOk
        ? 'Tarayıcı modu • tam erişim yalnızca masaüstü uygulamasında çalışır'
        : (enabled ? 'Açık • bu bilgisayarda tam yetki' : 'Kapalı • yalnızca uygulama içi işlemler');
    }
    if (bridgeOk && XSX.agent.admin) {
      XSX.agent.admin().then(function (info) {
        if (!refs.faAdminState) return;
        if (!info || !info.ok) {
          refs.faAdminState.textContent = 'Durum okunamadı';
          return;
        }
        var btn = el && el.querySelector('[data-role="fa-admin"]');
        if (info.isAdmin) {
          refs.faAdminState.textContent = 'Yönetici • UAC yetkisi açık, sistem geneli işlemler serbest';
          if (btn) btn.hidden = true;
        } else {
          refs.faAdminState.textContent = 'Standart kullanıcı • yönetici işlemleri için UAC onayı gerekir';
          if (btn) btn.hidden = false;
        }
      }).catch(function () {
        if (refs.faAdminState) refs.faAdminState.textContent = 'Durum okunamadı';
      });
    }
  }

  function faTest() {
    if (!XSX.agent || !XSX.agent.available()) {
      faOutput('Tam erişim yalnızca masaüstü uygulamasında çalışır.');
      return;
    }
    faOutput('Sınanıyor…');
    Promise.all([
      XSX.agent.system(),
      XSX.agent.list('~/Desktop', { limit: 12 })
    ]).then(function (results) {
      var sys = results[0] || {};
      var desk = results[1] || {};
      var lines = [];
      if (sys.ok && sys.info) {
        lines.push('Sistem: ' + sys.info.osName + ' • ' + sys.info.cpuCores + ' çekirdek • ' +
          Math.round((sys.info.memTotal || 0) / 1073741824) + ' GB RAM • ' + (sys.info.user || ''));
        var procs = (sys.processes || []).slice(0, 5).map(function (p) {
          return p.name + ' (' + Math.round((p.mem || 0) / 1048576) + ' MB)';
        });
        if (procs.length) lines.push('En çok bellek: ' + procs.join(', '));
      } else {
        lines.push('Sistem: ' + (sys.error || 'okunamadı'));
      }
      if (desk.ok) {
        var names = (desk.entries || []).slice(0, 8).map(function (entry) { return entry.name; });
        lines.push('Masaüstü (' + (desk.display || '~/Desktop') + '): ' + (desk.entries || []).length + ' öğe' +
          (names.length ? ' — ' + names.join(', ') : ' — boş'));
      } else {
        lines.push('Masaüstü: ' + (desk.error || 'listelenemedi'));
      }
      lines.push('Tam erişim: çalışıyor. AI araçları bu yetkileri kullanabilir.');
      lines.push('Windows yönetici: ' + (sys.admin ? 'evet (UAC açık)' : 'hayır (standart kullanıcı)'));
      faOutput(lines.join('\n'));
      XSX.notify.success('Tam erişim çalışıyor: dosyalar ve sistem okundu.');
    }).catch(function (error) {
      faOutput('Tam erişim hatası: ' + ((error && error.message) || 'bilinmeyen hata'));
      XSX.notify.error('Tam erişim sınaması başarısız oldu.');
    });
  }

  function faDesktop() {
    if (!XSX.agent || !XSX.agent.available()) { faOutput('Masaüstü yalnızca masaüstü uygulamasında açılabilir.'); return; }
    XSX.agent.list('~/Desktop', { limit: 200 }).then(function (result) {
      if (!result.ok) { faOutput(result.error || 'Masaüstü listelenemedi.'); return; }
      var lines = ['Masaüstü: ' + (result.display || '~/Desktop') + ' • ' + (result.entries || []).length + ' öğe'];
      (result.entries || []).slice(0, 40).forEach(function (entry) {
        lines.push((entry.dir ? '[K] ' : '    ') + entry.name + (entry.dir ? '' : '  •  ' + u.formatBytes(entry.size || 0)));
      });
      faOutput(lines.join('\n'));
    });
  }

  function faReport() {
    if (!XSX.agent || !XSX.agent.available()) { faOutput('Sistem raporu yalnızca masaüstü uygulamasında alınabilir.'); return; }
    faOutput('Rapor hazırlanıyor…');
    XSX.agent.system().then(function (result) {
      if (!result.ok) { faOutput(result.error || 'Sistem raporu alınamadı.'); return; }
      var info = result.info || {};
      var lines = [];
      lines.push('Sistem: ' + (info.osName || '') + ' ' + (info.arch || '') + ' • ' + (info.hostname || ''));
      lines.push('İşlemci: ' + (info.cpuModel || '') + ' • ' + (info.cpuCores || 0) + ' mantıksal çekirdek');
      lines.push('Bellek: ' + u.formatBytes(info.memTotal || 0) + ' • %' + (info.memUsedPercent || 0) + ' dolu');
      (info.drives || []).forEach(function (drive) {
        lines.push(drive.label + ' ' + u.formatBytes(drive.total) + ' • ' + u.formatBytes(drive.free) + ' boş');
      });
      if (info.gpu && info.gpu.label) lines.push('GPU: ' + info.gpu.label);
      lines.push('');
      lines.push('En çok bellek kullanan süreçler:');
      (result.processes || []).slice(0, 12).forEach(function (p) {
        lines.push('  ' + p.name + ' (PID ' + p.pid + ') • ' + u.formatBytes(p.mem || 0));
      });
      faOutput(lines.join('\n'));
    }).catch(function (error) {
      faOutput('Sistem raporu hatası: ' + ((error && error.message) || 'bilinmeyen hata'));
    });
  }

  function applyKey(provider, value, opts) {
    opts = opts || {};
    var id = provider === 'openai' ? 'openai' : 'google';
    var field = id === 'openai' ? 'openaiApiKey' : 'geminiApiKey';
    var key = XSX.ai.sanitizeKey ? XSX.ai.sanitizeKey(value) : String(value == null ? '' : value).trim();
    var previous = XSX.settings[field] || '';
    var detected = XSX.ai.detectProvider(key);
    if (key && detected !== id) {
      if (opts.notify && notifiedKey !== key) {
        notifiedKey = key;
        XSX.notify.error(detected
          ? 'Bu anahtar ' + XSX.ai.providerById(detected).label + ' için; ' + (id === 'openai' ? 'OpenAI' : 'Gemini') + ' alanına yapıştır.'
          : 'Anahtar biçimi tanınmadı. Anahtarın tamamını kopyaladığından emin ol.');
      }
      return { key: previous, detected: detected, invalid: true };
    }
    try { XSX.settings.setApiKey(id, key); }
    catch (error) {
      if (opts.notify) XSX.notify.error(error.message || 'Anahtar kaydedilemedi.');
      return { key: previous, detected: detected, invalid: true };
    }
    if (previous !== key) {
      apiLastResult = null;
      sessionVerifyKey = '';
      if (XSX.ai.resetStatus) XSX.ai.resetStatus();
      if (refs.testResult) { refs.testResult.textContent = ''; refs.testResult.className = 'test-result'; }
    }
    if (key && opts.notify && notifiedKey !== key) {
      notifiedKey = key;
      XSX.notify.success((id === 'openai' ? 'OpenAI' : 'Gemini') + ' anahtarı kaydedildi; model otomatik seçiliyor…');
    }
    updateModeUi();
    return { key: key, detected: id, invalid: false };
  }

  function scheduleVerify(delay) {
    if (verifyTimer) clearTimeout(verifyTimer);
    verifyTimer = setTimeout(function () {
      verifyTimer = null;
      var key = XSX.ai.providerInfo().key || '';
      if (!key || sessionVerifyKey === key) { updateModeUi(); return; }
      sessionVerifyKey = key;
      verifyConnection(false);
    }, typeof delay === 'number' ? delay : 900);
  }

  function verifyConnection(userInitiated) {
    if (testing) return Promise.resolve();
    if (!apiReady()) {
      apiLastResult = null;
      updateModeUi();
      if (userInitiated) XSX.notify.warn('Önce API anahtarını yapıştır.');
      return Promise.resolve();
    }
    testing = true;
    if (refs.testBtn) refs.testBtn.disabled = true;
    if (refs.testResult) {
      refs.testResult.textContent = 'Doğrulanıyor…';
      refs.testResult.className = 'test-result is-testing';
    }
    updateModeUi();
    XSX.robot.setState('thinking');
    return XSX.ai.verify().then(function (result) {
      apiLastResult = result;
      if (refs.testResult) {
        refs.testResult.textContent = result.message + (result.ms ? ' (' + result.ms + ' ms)' : '');
        refs.testResult.className = 'test-result ' + (result.ok ? 'is-ok' : 'is-error');
      }
      if (result.ok) {
        XSX.notify.success('API anahtarı doğrulandı: ' + providerText());
        XSX.robot.setState('idle');
      } else if (result.state === 'rejected') {
        XSX.notify.error('API anahtarı reddedildi. Yeni bir anahtar yapıştır.');
        XSX.robot.setState('error');
        setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1800);
      } else if (result.state === 'quota') {
        XSX.notify.warn('Kota veya istek sınırı doldu; biraz sonra tekrar dene.');
        XSX.robot.setState('idle');
      } else {
        XSX.notify.info('Anahtar kaydedildi; doğrulama şu an yapılamadı. Sohbet denemesi gerçek sonucu gösterecek.');
        XSX.robot.setState('idle');
      }
    }).catch(function (error) {
      apiLastResult = { ok: false, state: 'network', message: (error && error.message) || 'Doğrulama hatası' };
      if (refs.testResult) {
        refs.testResult.textContent = apiLastResult.message;
        refs.testResult.className = 'test-result is-error';
      }
      XSX.robot.setState('idle');
    }).finally(function () {
      testing = false;
      if (refs.testBtn) refs.testBtn.disabled = false;
      updateModeUi();
    });
  }

  function testConnection() { return verifyConnection(true); }

  function refreshChatCount() {
    if (!refs.chatCount) return;
    var store = stor.get(stor.KEYS.chats, { threads: [] });
    var count = store && Array.isArray(store.threads) ? store.threads.length : 0;
    refs.chatCount.textContent = String(count);
    if (refs.projectCount) refs.projectCount.textContent = String(XSX.projects.list().length);
  }

  function refreshFileCount() {
    if (!refs.fileCount) return;
    XSX.fileStore.list().then(function (list) {
      refs.fileCount.textContent = String(list.length);
    }).catch(function () {
      refs.fileCount.textContent = '—';
    });
  }

  function refreshStorage() {
    if (!refs.storageText) return;
    if (!navigator.storage || !navigator.storage.estimate) {
      refs.storageText.textContent = 'Depolama tahmini bu tarayıcıda kullanılamıyor.';
      return;
    }
    navigator.storage.estimate().then(function (estimate) {
      var usage = estimate.usage || 0;
      var quota = estimate.quota || 0;
      refs.storageText.textContent = quota
        ? u.formatBytes(usage) + ' / ' + u.formatBytes(quota) + ' kullanımda'
        : u.formatBytes(usage) + ' kullanımda';
    }).catch(function () { refs.storageText.textContent = 'Depolama bilgisi okunamadı.'; });
  }

  function exportChats() {
    var store = stor.get(stor.KEYS.chats, { threads: [] });
    if (!store || !store.threads || !store.threads.length) {
      XSX.notify.info('Dışa aktarılacak sohbet yok.');
      return;
    }
    u.downloadJSON('xsx-sohbetler-' + Date.now() + '.json', {
      exportedAt: new Date().toISOString(),
      threads: store.threads
    });
    XSX.notify.success('Sohbet geçmişi indirildi.');
  }

  function exportAll() {
    var settings = XSX.settings.all();
    delete settings.apiKey;
    delete settings.geminiApiKey;
    delete settings.openaiApiKey;
    var payload = {
      exportedAt: new Date().toISOString(),
      note: 'API anahtarı güvenlik nedeniyle dışa aktarılmadı. Dosyalar IndexedDB’de olduğu için bu yedeğe dahil edilmez.',
      settings: settings,
      chats: stor.get(stor.KEYS.chats, { threads: [] }),
      projects: stor.get(stor.KEYS.projects, []),
      memory: stor.get(stor.KEYS.memory, {}),
      notes: stor.get(stor.KEYS.notes, null)
    };
    u.downloadJSON('xsx-veri-yedegi-' + Date.now() + '.json', payload);
    XSX.notify.success('Veri yedeği indirildi (API anahtarı hariç).');
  }

  function clearChats() {
    XSX.confirm({
      title: 'Sohbet geçmişi silinsin mi?',
      message: 'Tüm sohbetler bu cihazdan silinecek.',
      detail: 'Bu işlem geri alınamaz. Önce dışa aktarmak istersen “Sohbetleri dışa aktar” düğmesini kullan.',
      confirmLabel: 'Tümünü sil',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      try {
        XSX.chat.clearAll();
        refreshChatCount();
        XSX.notify.success('Sohbet geçmişi silindi.');
      } catch (error) {
        XSX.notify.error('Sohbetler silinemedi: ' + error.message);
      }
    });
  }

  function clearFiles() {
    XSX.confirm({
      title: 'Dosyalar silinsin mi?',
      message: 'XSX içinde saklanan tüm dosya kopyaları silinecek.',
      detail: 'Bilgisayarındaki orijinal dosyalar silinmez. Yalnızca uygulamanın IndexedDB deposu temizlenir.',
      confirmLabel: 'Dosyaları sil',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      XSX.fileStore.clear().then(function () {
        refreshFileCount();
        refreshStorage();
        XSX.notify.success('Uygulamadaki dosyalar silindi.');
      }).catch(function (error) {
        XSX.notify.error('Dosyalar silinemedi: ' + error.message);
      });
    });
  }

  function clearMemory() {
    XSX.confirm({
      title: 'Hafıza temizlensin mi?',
      message: 'Adın ve hatırlanan kişisel bilgiler silinecek.',
      confirmLabel: 'Temizle',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      XSX.memory.clear();
      if (refs.userName) refs.userName.value = '';
      XSX.notify.success('Hafıza temizlendi.');
    });
  }

  function resetEverything() {
    XSX.confirm({
      title: 'Tüm veriler sıfırlansın mı?',
      message: 'Ayarlar, sohbetler, projeler, notlar, taslaklar ve dosyalar silinecek.',
      detail: 'API anahtarın da silinir. Bu işlem geri alınamaz. Sayfa yeniden yüklenecek.',
      confirmLabel: 'Her şeyi sıfırla',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      Object.keys(stor.KEYS).forEach(function (key) {
        stor.remove(stor.KEYS[key]);
      });
      ['xsx.settings.v1', 'xsx.chats.v1', 'xsx.projects.v1', 'xsx.memory.v1', 'xsx.notes.v1', 'xsx.coding.draft.v1', 'xsx.game.draft.v1', 'xsx.ui.v1'].forEach(function (key) {
        stor.remove(key);
      });
      var done = function () {
        XSX.notify.success('Tüm veriler silindi. Sayfa yenileniyor…');
        setTimeout(function () { location.reload(); }, 700);
      };
      XSX.fileStore.clear().then(done).catch(done);
    });
  }

  function micPermissionCheck() {
    if (!refs.micState) return;
    XSX.speech.microphonePermission().then(function (info) {
      if (!info.supported) {
        refs.micState.textContent = 'Durum: tarayıcı izin API’sini desteklemiyor';
        return;
      }
      refs.micState.textContent = 'Durum: ' + (info.state === 'granted' ? 'izin verildi' : info.state === 'denied' ? 'engellendi' : 'henüz sorulmadı');
      refs.micState.classList.toggle('is-ok', info.state === 'granted');
      refs.micState.classList.toggle('is-error', info.state === 'denied');
    }).catch(function () {
      refs.micState.textContent = 'Durum: bilinmiyor';
    });
  }

  function requestMicrophone() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      XSX.notify.warn('Bu tarayıcı mikrofon erişimini desteklemiyor.');
      return;
    }
    XSX.notify.info('Mikrofon izni isteniyor…');
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      stream.getTracks().forEach(function (track) { track.stop(); });
      XSX.notify.success('Mikrofon izni verildi. Ses Stüdyosu’nu kullanabilirsin.');
      micPermissionCheck();
      refreshPermissionCenter();
    }).catch(function (error) {
      XSX.notify.error('Mikrofon izni alınamadı: ' + (error.message || 'engellendi'));
      micPermissionCheck();
      refreshPermissionCenter();
    });
  }

  function permissionState(name) {
    if (!navigator.permissions || !navigator.permissions.query) return Promise.resolve('unknown');
    return navigator.permissions.query({ name: name }).then(function (status) {
      return status.state;
    }).catch(function () { return 'unknown'; });
  }

  function permissionLabel(state) {
    if (state === 'granted') return 'izin verildi';
    if (state === 'denied') return 'engellendi';
    if (state === 'prompt') return 'sorulacak';
    return 'tarayıcıya bağlı';
  }

  function paintPermission(node, state) {
    if (!node) return;
    node.textContent = 'Durum: ' + permissionLabel(state);
    node.classList.toggle('is-ok', state === 'granted');
    node.classList.toggle('is-error', state === 'denied');
  }

  function refreshPermissionCenter() {
    if (!refs.permMic && !refs.permCamera) return;
    permissionState('microphone').then(function (state) { paintPermission(refs.permMic, state); });
    permissionState('camera').then(function (state) { paintPermission(refs.permCamera, state); });
    permissionState('notifications').then(function (state) { paintPermission(refs.permNotify, state); });
    permissionState('clipboard-read').then(function (state) { paintPermission(refs.permClipboard, state); });
    paintPermission(refs.permScreen, 'prompt');
  }

  function refreshSecurity() {
    if (!refs.securityState || !XSX.security) return;
    var info = XSX.security.status();
    refs.securityState.textContent = info.enabled
      ? 'Etkin' + (info.hint ? ' • İpucu tanımlı' : ' • İpucu yok') + (info.hasRecovery ? ' • Kurtarma kodu var' : ' • Kurtarma kodu yok')
      : 'Kapalı — şifre belirleyerek etkinleştir.';
    refs.securityState.classList.toggle('is-ok', !!info.enabled);
    setToggle(refs.securityAutoLock, !!info.enabled && !!info.autoLock);
  }

  function refreshProfileToggle() {
    if (!refs.profileToggle) return;
    var mode = XSX.characters && XSX.characters.current ? XSX.characters.current() : (XSX.settings.robotProfile || 'real');
    refs.profileToggle.querySelectorAll('[data-profile]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-profile') === mode);
    });
  }

  function requestCameraPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      XSX.notify.warn('Bu tarayıcı kamera erişimini desteklemiyor.');
      return;
    }
    XSX.notify.info('Kamera izni isteniyor…');
    navigator.mediaDevices.getUserMedia({ video: true }).then(function (stream) {
      stream.getTracks().forEach(function (track) { track.stop(); });
      XSX.notify.success('Kamera izni verildi. Görüntü yalnızca sen açtığında alınır.');
      refreshPermissionCenter();
    }).catch(function (error) {
      XSX.notify.error('Kamera izni alınamadı: ' + (error.message || 'engellendi'));
      refreshPermissionCenter();
    });
  }

  function requestNotifications() {
    if (typeof Notification === 'undefined') {
      XSX.notify.warn('Bu ortam bildirimleri desteklemiyor.');
      return;
    }
    Notification.requestPermission().then(function (state) {
      paintPermission(refs.permNotify, state);
      XSX.notify.info(state === 'granted' ? 'Bildirim izni verildi.' : 'Bildirim izni verilmedi.');
    }).catch(function () {
      XSX.notify.warn('Bildirim izni istenemedi.');
    });
  }

  function testClipboard() {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      XSX.notify.warn('Pano okuma bu ortamda desteklenmiyor. Yazma yine çalışabilir.');
      paintPermission(refs.permClipboard, 'unknown');
      return;
    }
    navigator.clipboard.readText().then(function (text) {
      paintPermission(refs.permClipboard, 'granted');
      XSX.notify.success('Pano okundu: ' + String(text || '').length + ' karakter. İçerik kaydedilmedi.');
    }).catch(function (error) {
      paintPermission(refs.permClipboard, 'denied');
      XSX.notify.warn('Pano izni alınamadı: ' + (error.message || 'engellendi'));
    });
  }

  function copyText(text) {
    if (!text) return Promise.reject(new Error('Kopyalanacak metin yok.'));
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error('Pano yazma bu ortamda desteklenmiyor.'));
  }

  function whatsappShare() {
    var contact = refs.permWaContact ? refs.permWaContact.value.trim() : '';
    var text = refs.permWaText ? refs.permWaText.value.trim() : '';
    if (!contact) {
      XSX.notify.info('Önce mesajı göndereceğin kişinin adını yaz.');
      if (refs.permWaContact) refs.permWaContact.focus();
      return;
    }
    if (!text) {
      XSX.notify.info('Önce gönderilecek mesajı yaz.');
      if (refs.permWaText) refs.permWaText.focus();
      return;
    }
    if (!XSX.whatsapp || typeof XSX.whatsapp.compose !== 'function') {
      XSX.notify.warn('WhatsApp gönderim servisi yüklenemedi.');
      return;
    }
    XSX.whatsapp.compose({ contact: contact, text: text });
  }

  function paintWhatsappState(state) {
    if (refs.permWaState) {
      var labels = {
        ready: 'Bağlı · gönderime hazır',
        login: 'QR bekliyor · telefonla okut',
        loading: 'WhatsApp Web yükleniyor…',
        closed: 'Kapalı · bağlanınca açılır',
        sending: 'Gönderiliyor…',
        unsupported: 'Tarayıcıda otomatik gönderim yok',
        browser: 'Tarayıcı engellendi · pencereyi yeniden aç',
        error: 'Durum okunamadı'
      };
      refs.permWaState.textContent = labels[state] || 'Durum bilinmiyor';
    }
    if (refs.permWaDot) {
      refs.permWaDot.classList.toggle('is-ready', state === 'ready');
      refs.permWaDot.classList.toggle('is-login', state === 'login' || state === 'loading' || state === 'sending');
      refs.permWaDot.classList.toggle('is-error', state === 'error' || state === 'unsupported' || state === 'browser');
    }
    if (refs.permWaNote) {
      var notes = {
        ready: 'WhatsApp Web bağlı. Kişi adını WhatsApp’taki sohbet adıyla aynı yaz; gönderimden önce onay ekranı çıkar.',
        login: 'Açılan WhatsApp penceresinde telefonunla QR kodunu okut. Bağlanınca gönderim açılır.',
        unsupported: 'Otomatik gönderim masaüstü uygulamasında çalışır. Tarayıcıda mesajı panoya kopyalayıp WhatsApp’a yapıştırabilirsin.',
        browser: 'WhatsApp Web pencereyi desteklenmeyen tarayıcı olarak gördü. Pencereyi kapatıp “WhatsApp Web’i bağla” ile yeniden aç.',
        error: 'WhatsApp Web durumu okunamadı. “WhatsApp Web’i bağla” ile pencereyi açmayı dene.'
      };
      if (notes[state]) refs.permWaNote.textContent = notes[state];
    }
  }

  function refreshWhatsappContacts() {
    if (!refs.permWaContactList) return;
    var contacts = XSX.settings.whatsappContacts || [];
    refs.permWaContactList.innerHTML = contacts.map(function (item) {
      return '<option value="' + u.escapeHTML(item.name) + '"></option>';
    }).join('');
  }

  function useLastReply() {
    if (!refs.permWaText) return;
    var text = XSX.lastReply || '';
    if (!text) {
      XSX.notify.info('Henüz paylaşılacak bir yanıt yok.');
      return;
    }
    refs.permWaText.value = text.slice(0, 1200);
    XSX.notify.success('Son yanıt paylaşım alanına eklendi.');
  }

  function applyRobotPanel(on) {
    if (XSX.ui && typeof XSX.ui.setRobot === 'function') XSX.ui.setRobot(on, true);
    else {
      document.body.classList.toggle('robot-on', on);
      document.body.classList.toggle('robot-off', !on);
    }
    setToggle(refs.robotToggle, on);
  }

  function scrollToSection(id) {
    var target = el && el.querySelector('#set-' + id);
    if (!target) return;
    if (el) {
      el.querySelectorAll('.settings-nav-btn').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-target') === id);
      });
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toggleThemeCards() {
    if (!refs.themeCards) return;
    refs.themeCards.querySelectorAll('[data-theme-value]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-theme-value') === XSX.settings.theme);
    });
  }

  function mount(host) {
    el = host;
    var nav = SECTIONS.map(function (section) {
      return '<button type="button" class="settings-nav-btn" data-target="' + section.id + '">' + XSX.icon(section.icon) + '<span>' + section.label + '</span></button>';
    }).join('');

    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">AYARLAR</span>' +
          '<h2>Kontrol sende.</h2>' +
          '<p>Tema, dil, gerçek model bağlantısı, ses, robot ve veri ayarlarını buradan yönet. API anahtarı kaynak koduna gömülmez; yalnızca bu tarayıcıda saklanır.</p>' +
        '</div>' +
        '<div class="page-actions"><span class="mode-chip" data-role="mode-chip">Yerel Mod</span></div>' +
      '</div>' +
      '<div class="settings-layout">' +
        '<nav class="settings-nav" aria-label="Ayar bölümleri">' + nav +
          '<div class="settings-nav-note">' + XSX.icon('lock') + '<span>Veriler cihazında</span></div>' +
        '</nav>' +
        '<div class="settings-sections">' +
          '<section class="settings-card" id="set-appearance">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('palette') + '</span><div><h3>Görünüm</h3><p>Tema ve hareket tercihleri anında uygulanır.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<span class="label">Tema</span>' +
              '<div class="theme-cards" data-role="theme-cards">' +
                '<button type="button" class="theme-card is-dark" data-theme-value="dark"><span class="theme-swatch"></span><strong>Gece</strong><small>Varsayılan neon</small></button>' +
                '<button type="button" class="theme-card is-night" data-theme-value="night"><span class="theme-swatch"></span><strong>Derin</strong><small>Daha koyu mavi</small></button>' +
                '<button type="button" class="theme-card is-contrast" data-theme-value="contrast"><span class="theme-swatch"></span><strong>Kontrast</strong><small>Yüksek okunabilirlik</small></button>' +
              '</div>' +
              '<div class="settings-row">' +
                '<div><strong>Robot animasyonları</strong><span>Nefes, göz kırpma ve parçacık hareketleri.</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="motion-toggle" aria-checked="true" aria-label="Robot animasyonları"></button>' +
              '</div>' +
              '<div class="settings-row">' +
                '<div><strong>Robot paneli</strong><span>Sağdaki 3D robot alanını göster veya gizle.</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="robot-toggle" aria-checked="true" aria-label="Robot paneli"></button>' +
              '</div>' +
              '<div class="settings-row">' +
                '<div><strong>Sesli yanıtlar</strong><span>Sohbet ve ses stüdyosunda yanıtları otomatik okur.</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="speak-toggle" aria-checked="true" aria-label="Sesli yanıtlar"></button>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-language">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('globe') + '</span><div><h3>Dil ve kişiselleştirme</h3><p>Asistanın ana dili Türkçe; istersen İngilizce yanıt moduna geçebilirsin.</p></div></div>' +
            '<div class="settings-card-body settings-grid">' +
              '<div class="field"><label class="label" for="set-lang">Asistan dili</label>' +
                '<select class="select" id="set-lang" data-role="lang"><option value="tr">Türkçe</option><option value="en">English</option></select>' +
                '<span class="hint">Türkçe Sohbet her zaman Türkçe kalır.</span></div>' +
              '<div class="field"><label class="label" for="set-name">Sana nasıl hitap edilsin?</label>' +
                '<input class="input" id="set-name" data-role="user-name" maxlength="40" placeholder="Adın (isteğe bağlı)" />' +
                '<span class="hint">Yalnızca yerel hafızada tutulur.</span></div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-api">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('key') + '</span><div><h3>API bağlantısı</h3><p>Gemini ve OpenAI anahtarlarını ayrı ayrı sakla. Adres ve model otomatik seçilir; ek yapılandırma gerekmez.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="field"><label class="label" for="set-api-provider">Aktif sağlayıcı</label><select class="input" id="set-api-provider" data-role="api-provider"><option value="auto">Otomatik (OpenAI varsa OpenAI)</option><option value="google">Gemini</option><option value="openai">OpenAI</option></select></div>' +
              '<div class="api-state" data-role="api-state">API bağlı değil.</div>' +
              '<div class="field api-key-field">' +
                '<label class="label" for="set-gemini-key">Gemini anahtarı <span class="label-note">Google AI Studio</span></label>' +
                '<div class="secret-field"><input class="input" id="set-gemini-key" data-role="gemini-api-key" type="password" placeholder="AIza… veya AQ.…" autocomplete="off" spellcheck="false" />' +
                '<button type="button" class="icon-btn" data-role="toggle-gemini-key" aria-label="Gemini anahtarını göster" title="Göster / gizle">' + XSX.icon('eye') + '</button></div>' +
                '<span class="hint"><a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener">Google AI Studio</a> üzerinden ücretsiz oluşturabilirsin. AIza… veya AQ.… biçimleri desteklenir.</span></div>' +
              '<div class="field api-key-field">' +
                '<label class="label" for="set-openai-key">OpenAI anahtarı <span class="label-note">OpenAI platform</span></label>' +
                '<div class="secret-field"><input class="input" id="set-openai-key" data-role="openai-api-key" type="password" placeholder="sk-… / sk-proj-…" autocomplete="off" spellcheck="false" />' +
                '<button type="button" class="icon-btn" data-role="toggle-openai-key" aria-label="OpenAI anahtarını göster" title="Göster / gizle">' + XSX.icon('eye') + '</button></div>' +
                '<span class="hint"><a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">OpenAI API anahtarları</a> sayfasından oluştur. OpenAI kullanımı kotana ve faturalandırmaya tabidir. Anahtar yanlış alana yapıştırılırsa kaydedilmez.</span></div>' +
              '<div class="api-auto" data-role="api-auto">Aktif sağlayıcı ve model otomatik gösterilir.</div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="verify-api">' + XSX.icon('sparkles') + '<span>Bağlantıyı doğrula</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="clear-key">' + XSX.icon('trash') + '<span>Aktif anahtarı sil</span></button>' +
                '<span class="test-result" data-role="test-result"></span>' +
              '</div>' +
              '<div class="notice">' + XSX.icon('shield') +
                '<div><strong>Gizlilik</strong><p>Anahtarlar yalnızca bu cihazda saklanır ve yalnızca seçtiğin sağlayıcının resmî API adresine gönderilir. Dışa aktarılan yedeklere eklenmez. Ortak cihazda işin bitince anahtarları sil.</p></div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-analysis">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('sparkles') + '</span><div><h3>XSX Analiz</h3><p>Ücretsiz yerel analiz veya kendi anahtarınla çalışan yardımcı. Öneriler her zaman onay ister.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="settings-row"><div><strong>XSX KEY profili</strong><span data-role="xsx-profile-key">Henüz oluşturulmadı</span></div>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="open-xsx-analysis">' + XSX.icon('sparkles') + '<span>Paneli aç</span></button></div>' +
              '<div class="field"><label class="label" for="set-xsx-key-name">Profil adı</label>' +
                '<input class="input" id="set-xsx-key-name" data-role="xsx-key-name" type="text" maxlength="80" autocomplete="off" placeholder="Örn. Ahmet" />' +
                '<span class="hint">XSX KEY bu cihazda üretilir; gerçek API anahtarı değildir. Oluşturunca yerel analiz bu profille çalışır.</span></div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="xsx-key-create">' + XSX.icon('key') + '<span>XSX KEY oluştur</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="xsx-key-copy">Kopyala</button>' +
              '</div>' +
              '<div class="api-state" data-role="xsx-key-status">Anahtar oluşturulmadan da ücretsiz yerel analiz çalışır.</div>' +
              '<div class="field"><label class="label" for="set-analysis-input">Talimat</label>' +
                '<textarea class="input" id="set-analysis-input" data-role="xsx-analysis-input" rows="3" maxlength="1200" placeholder="Örn: 3.1 sayfasını aç"></textarea>' +
                '<span class="hint">Kendi Gemini/OpenAI anahtarın bağlıysa analiz onu kullanır; anahtar yoksa Big Pickle adına ücretsiz yerel kural analizi çalışır.</span></div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="xsx-analysis-run">' + XSX.icon('sparkles') + '<span>Analiz et</span></button>' +
              '</div>' +
              '<div class="api-state" data-role="xsx-analysis-status">Hazır.</div>' +
              '<div class="xsx-settings-proposal" data-role="xsx-analysis-proposal" hidden style="margin-top:10px;padding:10px;border:1px solid rgba(34,197,94,.35);border-radius:10px;background:rgba(34,197,94,.08)"></div>' +
              '<div class="notice notice-safe">' + XSX.icon('lock') +
                '<div><strong>Ücretsiz ve güvenli</strong><p>Big Pickle adına gizli veya paylaşılan API anahtarı yoktur. Yerel analiz cihazında çalışır; gerçek model istersen kendi anahtarını API Bağlantısı bölümüne girersin.</p></div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-fullaccess">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('terminal') + '</span><div><h3>Tam erişim</h3><p>XSX bu bilgisayarda her şeyi görebilir, okuyabilir, yazabilir, silebilir ve çalıştırabilir. Tüm yetkiler açık; istediğin an kapatabilirsin.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="settings-row"><div><strong>Otonom mod</strong><span data-role="autonomy-state">Açıkken söylediğin işlemler onay sorulmadan uygulanır. Yalnızca disk biçimlendirme, diskpart, önyükleme kaydı ve gölge kopya silme gibi geri alınamaz sistem komutlarında tek tık onay kalır.</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="autonomy" aria-checked="true" aria-label="Otonom mod"></button></div>' +
              '<div class="settings-row"><div><strong>Tam erişim anahtarı</strong><span data-role="fa-state">Kontrol ediliyor…</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="fa-master" aria-checked="true" aria-label="Tam erişim"></button></div>' +
              '<div class="settings-grid fa-grid">' +
                '<div class="settings-row"><div><strong>Dosya okuma</strong><span>Her klasörü listele, her dosyayı oku ve ara.</span></div><button type="button" class="switch" role="switch" data-role="fa-files" aria-checked="true" aria-label="Dosya okuma"></button></div>' +
                '<div class="settings-row"><div><strong>Yazma ve taşıma</strong><span>Dosya oluştur, düzenle, kopyala, taşı.</span></div><button type="button" class="switch" role="switch" data-role="fa-write" aria-checked="true" aria-label="Yazma ve taşıma"></button></div>' +
                '<div class="settings-row"><div><strong>Silme</strong><span>Geri dönüşüm kutusu veya kalıcı silme. Otonom mod kapalıyken onay istenir.</span></div><button type="button" class="switch" role="switch" data-role="fa-delete" aria-checked="true" aria-label="Silme"></button></div>' +
                '<div class="settings-row"><div><strong>Komut çalıştırma</strong><span>PowerShell komutları; yıkıcı olanlarda onay.</span></div><button type="button" class="switch" role="switch" data-role="fa-commands" aria-checked="true" aria-label="Komut çalıştırma"></button></div>' +
                '<div class="settings-row"><div><strong>Uygulama açma</strong><span>Dosya, klasör ve web adresi açma.</span></div><button type="button" class="switch" role="switch" data-role="fa-apps" aria-checked="true" aria-label="Uygulama açma"></button></div>' +
                '<div class="settings-row"><div><strong>Pano</strong><span>Panoyu oku veya panoya yaz.</span></div><button type="button" class="switch" role="switch" data-role="fa-clipboard" aria-checked="true" aria-label="Pano"></button></div>' +
                '<div class="settings-row"><div><strong>Ekran görüntüsü</strong><span>Ekranı PNG olarak Resimler klasörüne kaydet.</span></div><button type="button" class="switch" role="switch" data-role="fa-screen" aria-checked="true" aria-label="Ekran görüntüsü"></button></div>' +
                '<div class="settings-row"><div><strong>AI araçları</strong><span>Seçili AI sağlayıcısının bu yetkileri kullanmasına izin ver.</span></div><button type="button" class="switch" role="switch" data-role="fa-ai" aria-checked="true" aria-label="AI araçları"></button></div>' +
                '<div class="settings-row"><div><strong>Otomatik komut</strong><span>Kapatırsan her komut için ayrıca onay istenir.</span></div><button type="button" class="switch" role="switch" data-role="fa-auto" aria-checked="true" aria-label="Otomatik komut"></button></div>' +
              '</div>' +
              '<div class="settings-row"><div><strong>Windows yönetici yetkisi</strong><span data-role="fa-admin-state">Kontrol ediliyor…</span></div>' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="fa-admin">' + XSX.icon('shield') + '<span>Yönetici olarak yeniden başlat</span></button></div>' +
              '<div class="settings-row"><div><strong>Açılışta yönetici izni</strong><span>Açıksa her başlatmada Windows UAC penceresi açılır; “Evet” dersen XSX yönetici yetkisiyle açılır, “Hayır” dersen uygulama kapanır.</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="fa-admin-auto" aria-checked="false" aria-label="Açılışta yönetici izni"></button></div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="fa-test">' + XSX.icon('sparkles') + '<span>Sistemi dene</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="fa-desktop">' + XSX.icon('folder') + '<span>Masaüstünü listele</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="fa-report">' + XSX.icon('database') + '<span>Sistem raporu</span></button>' +
              '</div>' +
              '<pre class="fa-output" data-role="fa-output">Hazır. “Sistemi dene” ile gerçek erişimi sınar.</pre>' +
              '<div class="notice">' + XSX.icon('shield') +
                '<div><strong>Nasıl çalışır</strong><p>Her şey bu bilgisayarda yapılır; tüm diskin Google’a veya OpenAI’ye yüklenmez. Seçili AI sağlayıcısı yalnızca o anki görev için gereken dosya parçasını veya komut çıktısını görür. Silme ve yıkıcı komutlarda tek tık onayı korunur; bu, XSX’in yanlışlıkla diskini silmesini engeller.</p></div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-voice">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('volume') + '</span><div><h3>Ses</h3><p>Ses seçimi, hız ve perde ayarları konuşma sentezini etkiler.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="settings-grid">' +
                '<div class="field"><label class="label" for="set-voice-select">Ses</label>' +
                  '<select class="select" id="set-voice-select" data-role="voice-select"></select>' +
                  '<span class="hint" data-role="voice-count">—</span></div>' +
                '<div class="field"><div class="range-head"><label class="label" for="set-rate">Hız</label><span data-role="rate-label">2.00x</span></div>' +
                  '<input type="range" id="set-rate" min="0.5" max="2" step="0.05" data-role="rate" /></div>' +
                '<div class="field"><div class="range-head"><label class="label" for="set-pitch">Perde</label><span data-role="pitch-label">1.00</span></div>' +
                  '<input type="range" id="set-pitch" min="0.5" max="1.6" step="0.05" data-role="pitch" /></div>' +
              '</div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="test-voice">' + XSX.icon('volume') + '<span>Sesi test et</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="stop-voice">' + XSX.icon('stop') + '<span>Sus</span></button>' +
              '</div>' +
              '<p class="hint" data-role="tts-hint"></p>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-permissions">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('shield') + '</span><div><h3>İzin merkezi</h3><p>Mikrofon, kamera, ekran, bildirim ve pano izinlerini tek yerden gör ve iste.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="permission-grid">' +
                '<div class="permission-card"><span class="permission-icon">' + XSX.icon('mic') + '</span><div><strong>Mikrofon</strong><span data-role="perm-mic">Durum okunuyor…</span></div><button type="button" class="btn btn-ghost btn-sm" data-role="perm-mic-btn">İzin iste</button></div>' +
                '<div class="permission-card"><span class="permission-icon">' + XSX.icon('camera') + '</span><div><strong>Kamera</strong><span data-role="perm-camera">Durum okunuyor…</span></div><button type="button" class="btn btn-ghost btn-sm" data-role="perm-camera-btn">İzin iste</button></div>' +
                '<div class="permission-card"><span class="permission-icon">' + XSX.icon('monitor') + '</span><div><strong>Ekran paylaşımı</strong><span data-role="perm-screen">Durum okunuyor…</span></div><button type="button" class="btn btn-ghost btn-sm" data-role="perm-screen-btn">Ekrana git</button></div>' +
                '<div class="permission-card"><span class="permission-icon">' + XSX.icon('bell') + '</span><div><strong>Bildirimler</strong><span data-role="perm-notify">Durum okunuyor…</span></div><button type="button" class="btn btn-ghost btn-sm" data-role="perm-notify-btn">İzin iste</button></div>' +
                '<div class="permission-card"><span class="permission-icon">' + XSX.icon('copy') + '</span><div><strong>Pano</strong><span data-role="perm-clipboard">Durum okunuyor…</span></div><button type="button" class="btn btn-ghost btn-sm" data-role="perm-clipboard-btn">Pano testi</button></div>' +
              '</div>' +
              '<div class="permission-wa">' +
                '<div class="permission-wa-head"><span class="permission-icon">' + XSX.icon('whatsapp') + '</span><div><strong>WhatsApp gönderimi</strong><span>Kişi adını ve mesajı yaz; XSX kendi WhatsApp Web oturumunu kullanarak gönderir. Her gönderimde onay istenir.</span></div></div>' +
                '<div class="wa-conn"><span class="wa-dot" data-role="perm-wa-dot"></span><span data-role="perm-wa-state">Bağlantı kontrol ediliyor…</span><button type="button" class="btn btn-ghost btn-xs" data-role="perm-wa-connect">WhatsApp Web’i bağla</button><button type="button" class="btn btn-ghost btn-xs" data-role="perm-wa-sync">Sohbetleri getir</button></div>' +
                '<div class="field"><label class="label" for="perm-wa-contact">Kişi</label><input class="input" id="perm-wa-contact" data-role="perm-wa-contact" maxlength="60" placeholder="Örn: Ahmet" list="perm-wa-contact-list" /><datalist id="perm-wa-contact-list" data-role="perm-wa-contact-list"></datalist></div>' +
                '<div class="field"><label class="label" for="perm-wa-text">Mesaj</label><textarea class="input" id="perm-wa-text" data-role="perm-wa-text" rows="3" maxlength="1200" placeholder="Örn: Yarın 15.00’te görüşelim."></textarea></div>' +
                '<div class="api-actions">' +
                  '<button type="button" class="btn btn-primary btn-sm" data-role="perm-wa-send">' + XSX.icon('whatsapp') + '<span>Gönder</span></button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-role="perm-wa-copy">' + XSX.icon('copy') + '<span>Panoya kopyala</span></button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-role="perm-wa-current">' + XSX.icon('chat') + '<span>Son yanıtı kullan</span></button>' +
                '</div>' +
                '<p class="hint" data-role="perm-wa-note">İlk gönderimde izin kutusunu işaretlemen gerekir. WhatsApp Web resmî API değildir; oturumunu kendi penceresinde açar.</p>' +
              '</div>' +
              '<div class="notice notice-safe">' + XSX.icon('lock') +
                '<div><strong>İzin kuralı</strong><p>XSX hiçbir izni kendi kendine açmaz. Mikrofon, kamera ve ekran yalnızca senin tıklamanla etkinleşir; görüntü ve ses kaydedilmez.</p></div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-security">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('lock') + '</span><div><h3>Güvenlik</h3><p>Şifreli giriş, ipucu ve kurtarma kodu. Şifre bu cihazdan ayrılmaz.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="settings-row"><div><strong>Giriş kilidi</strong><span data-role="security-state">Kontrol ediliyor…</span></div>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="security-manage">' + XSX.icon('settings') + '<span>Yönet</span></button></div>' +
              '<div class="settings-row"><div><strong>Kilitle</strong><span>Uygulamayı hemen kilitler; şifreyle geri açılır.</span></div>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="security-lock">' + XSX.icon('lock') + '<span>Kilitle</span></button></div>' +
              '<div class="settings-row"><div><strong>Açılışta kilitle</strong><span>Her açılışta şifre sorar.</span></div>' +
                '<button type="button" class="switch" role="switch" data-role="security-autolock" aria-checked="false" aria-label="Açılışta kilitle"></button></div>' +
              '<div class="notice notice-safe">' + XSX.icon('shield') +
                '<div><strong>Unutursan</strong><p>Giriş ekranında “Şifremi unuttum” ipucunu gösterir. Kurtarma kodun varsa yeni şifre belirleyebilirsin. Şifre PBKDF2-SHA256 ile yerel olarak saklanır.</p></div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-robot">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('robot') + '</span><div><h3>Robot</h3><p>3D robot sahnesi ve çekirdek durumu.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="settings-row"><div><strong>Robot durumu</strong><span data-role="robot-mode">Yerel çekirdek</span></div><span class="chip" data-role="render-mode">3D</span></div>' +
              '<div class="settings-row"><div><strong>Görünüm profili</strong><span>Anime portre karakter, neon çizim karakter ya da Three.js robot.</span></div>' +
                '<div class="profile-toggle" data-role="profile-toggle">' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-profile="real">Anime</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-profile="avatar">Çizim</button>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-profile="robot">3D Robot</button>' +
                '</div></div>' +
              '<div class="settings-row"><div><strong>Gölgelendirme</strong><span>Three.js WebGL sahnesi; desteklenmezse 2D güvenli moda geçer.</span></div><span class="chip">Otomatik</span></div>' +
              '<div class="settings-row"><div><strong>Konuşma ağzı</strong><span>Ses çıkışı sırasında ağız hareketi sesle senkron çalışır.</span></div><span class="chip is-ok">Etkin</span></div>' +
              '<p class="hint">Robot paneli kapalıyken sohbet ve ses işlevleri çalışmaya devam eder.</p>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-history">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('clock') + '</span><div><h3>Sohbet geçmişi</h3><p>Kayıtlı sohbetlerini dışa aktar veya temizle.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="data-stats">' +
                '<div class="mini-stat"><strong data-role="chat-count">0</strong><span>Sohbet</span></div>' +
                '<div class="mini-stat"><strong data-role="project-count">0</strong><span>Proje</span></div>' +
                '<div class="mini-stat"><strong data-role="file-count">0</strong><span>Dosya</span></div>' +
              '</div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="export-chats">' + XSX.icon('download') + '<span>Sohbetleri dışa aktar</span></button>' +
                '<button type="button" class="btn btn-danger btn-sm" data-role="clear-chats">' + XSX.icon('trash') + '<span>Sohbetleri temizle</span></button>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-privacy">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('shield') + '</span><div><h3>Gizlilik ve izinler</h3><p>Veriler, mikrofon ve dışa aktarma kontrolleri.</p></div></div>' +
            '<div class="settings-card-body">' +
              '<div class="settings-row"><div><strong>Mikrofon</strong><span data-role="mic-state">Durum: kontrol ediliyor…</span></div>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="request-mic">' + XSX.icon('mic') + '<span>İzin iste</span></button></div>' +
              '<div class="settings-row"><div><strong>Veri konumu</strong><span>Ayarlar, sohbetler, projeler ve dosyalar yalnızca bu tarayıcıda saklanır.</span></div><span class="chip is-ok">Yerel</span></div>' +
              '<div class="settings-row"><div><strong>API anahtarı</strong><span>Kaynak kodunda sabit değildir; yalnızca senin girdiğin tarayıcı deposunda tutulur.</span></div><span class="chip">Yerel</span></div>' +
              '<div class="settings-row"><div><strong>Depolama kullanımı</strong><span data-role="storage-text">Hesaplanıyor…</span></div></div>' +
              '<div class="api-actions">' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="export-all">' + XSX.icon('download') + '<span>Tüm verileri yedekle</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="clear-memory">' + XSX.icon('refresh') + '<span>Hafızayı temizle</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="clear-files">' + XSX.icon('trash') + '<span>Dosyaları sil</span></button>' +
              '</div>' +
              '<div class="notice notice-safe">' + XSX.icon('lock') +
                '<div><strong>İlke</strong><p>XSX izinsiz veri göndermez, dosya silmez veya sistem değiştirmez. Silme işlemleri her zaman onay ister.</p></div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          '<section class="settings-card" id="set-about">' +
            '<div class="settings-card-head"><span class="settings-icon">' + XSX.icon('info') + '</span><div><h3>Hakkında</h3><p>XSX AI V3.1 • Türkçe öncelikli yapay zekâ asistanı.</p></div></div>' +
            '<div class="settings-card-body about-grid">' +
              '<div class="about-row"><span>Geliştirici</span><strong>Ahmet Kayasaroğlu</strong></div>' +
              '<div class="about-social" aria-label="Yapımcı sosyal hesapları">' +
                '<a class="btn btn-ghost btn-sm" href="https://www.instagram.com/xatiback/" target="_blank" rel="noopener noreferrer">' + XSX.icon('camera') + '<span>Instagram • @XATIBACK</span></a>' +
                '<a class="btn btn-ghost btn-sm" href="https://www.youtube.com/@DJ_VOJO" target="_blank" rel="noopener noreferrer">' + XSX.icon('play') + '<span>YouTube • DJ_VOJO</span></a>' +
              '</div>' +
              '<div class="about-row"><span>Model durumu</span><strong data-role="robot-mode-2">Yerel çekirdek</strong></div>' +
              '<div class="about-row"><span>Sürüm</span><strong>3.1.0</strong></div>' +
              '<div class="about-row"><span>Robot</span><strong>Three.js WebGL + 2D yedek</strong></div>' +
              '<div class="about-row"><span>Ses</span><strong>Web Speech API</strong></div>' +
              '<div class="about-row"><span>Depolama</span><strong>localStorage + IndexedDB</strong></div>' +
              '<div class="danger-zone">' +
                '<div><strong>Tehlikeli bölge</strong><span>Ayarlar, sohbetler, projeler, dosyalar ve hafıza dahil her şeyi siler.</span></div>' +
                '<button type="button" class="btn btn-danger btn-sm" data-role="reset-all">' + XSX.icon('trash') + '<span>Tüm verileri sıfırla</span></button>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';

    refs.modeChip = el.querySelector('[data-role="mode-chip"]');
    refs.themeCards = el.querySelector('[data-role="theme-cards"]');
    refs.motionToggle = el.querySelector('[data-role="motion-toggle"]');
    refs.robotToggle = el.querySelector('[data-role="robot-toggle"]');
    refs.speakToggle = el.querySelector('[data-role="speak-toggle"]');
    refs.lang = el.querySelector('[data-role="lang"]');
    refs.userName = el.querySelector('[data-role="user-name"]');
    refs.apiProvider = el.querySelector('[data-role="api-provider"]');
    refs.geminiKey = el.querySelector('[data-role="gemini-api-key"]');
    refs.openaiKey = el.querySelector('[data-role="openai-api-key"]');
    refs.apiState = el.querySelector('[data-role="api-state"]');
    refs.apiAuto = el.querySelector('[data-role="api-auto"]');
    refs.testBtn = el.querySelector('[data-role="verify-api"]');
    refs.testResult = el.querySelector('[data-role="test-result"]');
    refs.xsxProfileKey = el.querySelector('[data-role="xsx-profile-key"]');
    refs.xsxKeyName = el.querySelector('[data-role="xsx-key-name"]');
    refs.xsxKeyStatus = el.querySelector('[data-role="xsx-key-status"]');
    refs.xsxAnalysisInput = el.querySelector('[data-role="xsx-analysis-input"]');
    refs.xsxAnalysisStatus = el.querySelector('[data-role="xsx-analysis-status"]');
    refs.xsxAnalysisProposal = el.querySelector('[data-role="xsx-analysis-proposal"]');
    refs.faMaster = el.querySelector('[data-role="fa-master"]');
    refs.faState = el.querySelector('[data-role="fa-state"]');
    refs.faAdminState = el.querySelector('[data-role="fa-admin-state"]');
    refs.faOutput = el.querySelector('[data-role="fa-output"]');
    refs.voiceSelect = el.querySelector('[data-role="voice-select"]');
    refs.voiceCount = el.querySelector('[data-role="voice-count"]');
    refs.rate = el.querySelector('[data-role="rate"]');
    refs.rateLabel = el.querySelector('[data-role="rate-label"]');
    refs.pitch = el.querySelector('[data-role="pitch"]');
    refs.pitchLabel = el.querySelector('[data-role="pitch-label"]');
    refs.ttsHint = el.querySelector('[data-role="tts-hint"]');
    refs.robotMode = el.querySelector('[data-role="robot-mode"]');
    refs.robotMode2 = el.querySelector('[data-role="robot-mode-2"]');
    refs.renderMode = el.querySelector('[data-role="render-mode"]');
    refs.chatCount = el.querySelector('[data-role="chat-count"]');
    refs.projectCount = el.querySelector('[data-role="project-count"]');
    refs.fileCount = el.querySelector('[data-role="file-count"]');
    refs.micState = el.querySelector('[data-role="mic-state"]');
    refs.storageText = el.querySelector('[data-role="storage-text"]');
    refs.permMic = el.querySelector('[data-role="perm-mic"]');
    refs.permCamera = el.querySelector('[data-role="perm-camera"]');
    refs.permScreen = el.querySelector('[data-role="perm-screen"]');
    refs.permNotify = el.querySelector('[data-role="perm-notify"]');
    refs.permClipboard = el.querySelector('[data-role="perm-clipboard"]');
    refs.permWaText = el.querySelector('[data-role="perm-wa-text"]');
    refs.permWaNote = el.querySelector('[data-role="perm-wa-note"]');
    refs.permWaContact = el.querySelector('[data-role="perm-wa-contact"]');
    refs.permWaContactList = el.querySelector('[data-role="perm-wa-contact-list"]');
    refs.permWaState = el.querySelector('[data-role="perm-wa-state"]');
    refs.permWaDot = el.querySelector('[data-role="perm-wa-dot"]');
    refs.securityState = el.querySelector('[data-role="security-state"]');
    refs.securityAutoLock = el.querySelector('[data-role="security-autolock"]');
    refs.profileToggle = el.querySelector('[data-role="profile-toggle"]');

    refs.motionToggle.setAttribute('aria-checked', XSX.settings.motion ? 'true' : 'false');
    refs.speakToggle.setAttribute('aria-checked', XSX.settings.robotSpeak ? 'true' : 'false');
    refs.lang.value = XSX.settings.assistantLang === 'en' ? 'en' : 'tr';
    refs.userName.value = XSX.memory.getUserName();
    refs.apiProvider.value = XSX.settings.apiProvider || 'auto';
    refs.geminiKey.value = XSX.settings.geminiApiKey || '';
    refs.openaiKey.value = XSX.settings.openaiApiKey || '';
    refs.rate.value = String(XSX.settings.rate || 2);
    refs.pitch.value = String(XSX.settings.pitch || 1);
    refs.rateLabel.textContent = Number(refs.rate.value).toFixed(2) + 'x';
    refs.pitchLabel.textContent = Number(refs.pitch.value).toFixed(2);
    setToggle(refs.robotToggle, document.body.classList.contains('robot-on'));

    refreshVoiceSelect();
    refreshChatCount();
    refreshFileCount();
    refreshStorage();
    micPermissionCheck();
    refreshPermissionCenter();
    refreshSecurity();
    refreshProfileToggle();
    refreshFullAccess();
    toggleThemeCards();
    updateModeUi();
    refreshXsxAnalysis();
    if (XSX.ai.isReady() && XSX.ai.status().state !== 'ok') scheduleVerify(700);

    if (!XSX.speech.ttsSupported && !XSX.speech.openAITtsReady()) {
      refs.ttsHint.textContent = 'Bu tarayıcı konuşma sentezini desteklemiyor. OpenAI anahtarı bağlıysa OpenAI sesi kullanılabilir.';
      refs.ttsHint.classList.add('is-warn');
    } else {
      var voices = XSX.speech.getVoices().length;
      refs.ttsHint.textContent = voices ? voices + ' sistem sesi algılandı. Liste dillere göre filtrelenir.' : 'Ses listesi yükleniyor; tarayıcı birkaç saniye içinde doldurabilir.';
    }
    if (!XSX.speech.sttSupported) {
      refs.micState.textContent = 'Durum: bu tarayıcı ses tanımayı desteklemiyor';
      refs.micState.classList.add('is-error');
    }

    refs.themeCards.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-theme-value]');
      if (!btn) return;
      XSX.settings.set({ theme: btn.getAttribute('data-theme-value') });
      toggleThemeCards();
      XSX.notify.success('Tema güncellendi.');
    });

    refs.motionToggle.addEventListener('click', function () {
      var next = !XSX.settings.motion;
      XSX.settings.set({ motion: next });
      setToggle(refs.motionToggle, next);
      XSX.notify.info(next ? 'Robot animasyonları açık.' : 'Robot animasyonları azaltıldı.');
    });
    refs.robotToggle.addEventListener('click', function () {
      var next = !document.body.classList.contains('robot-on');
      applyRobotPanel(next);
      XSX.notify.info(next ? 'Robot paneli açıldı.' : 'Robot paneli gizlendi.');
    });
    refs.speakToggle.addEventListener('click', function () {
      var next = !XSX.settings.robotSpeak;
      XSX.settings.set({ robotSpeak: next });
      setToggle(refs.speakToggle, next);
      if (!next) XSX.speech.stop();
      XSX.notify.info(next ? 'Sesli yanıtlar açık.' : 'Sesli yanıtlar kapalı.');
    });

    if (refs.faMaster) {
      refs.faMaster.addEventListener('click', function () {
        var next = XSX.settings.fullAccess === false;
        XSX.settings.set({ fullAccess: next });
        refreshFullAccess();
        XSX.notify.info(next
          ? 'Tam erişim açıldı: XSX bu bilgisayarda dosya, komut, pano ve ekran yetkilerini kullanabilir.'
          : 'Tam erişim kapatıldı: yalnızca uygulama içi işlemler çalışır.');
      });
    }
    Object.keys(FA_TOGGLES).forEach(function (role) {
      var node = el.querySelector('[data-role="' + role + '"]');
      if (!node) return;
      node.addEventListener('click', function () {
        var key = FA_TOGGLES[role];
        var next = XSX.settings[key] === false;
        var patch = {};
        patch[key] = next;
        if (next) patch.fullAccess = true;
        XSX.settings.set(patch);
        refreshFullAccess();
        XSX.notify.info(next ? 'Yetki açıldı.' : 'Yetki kapatıldı.');
      });
    });
    var autonomyBtn = el.querySelector('[data-role="autonomy"]');
    if (autonomyBtn) autonomyBtn.addEventListener('click', function () {
      var next = XSX.settings.autonomy === false;
      XSX.settings.set({ autonomy: next });
      setToggle(autonomyBtn, next);
      XSX.notify.info(next
        ? 'Otonom mod açık: söylediğin işlemler onay sorulmadan uygulanır.'
        : 'Otonom mod kapalı: her işlem için onay istenir.');
    });
    var faTestBtn = el.querySelector('[data-role="fa-test"]');
    if (faTestBtn) faTestBtn.addEventListener('click', faTest);
    var faDesktopBtn = el.querySelector('[data-role="fa-desktop"]');
    if (faDesktopBtn) faDesktopBtn.addEventListener('click', faDesktop);
    var faReportBtn = el.querySelector('[data-role="fa-report"]');
    if (faReportBtn) faReportBtn.addEventListener('click', faReport);
    var faAdminAutoBtn = el.querySelector('[data-role="fa-admin-auto"]');
    if (faAdminAutoBtn) faAdminAutoBtn.addEventListener('click', function () {
      var next = XSX.settings.faAdminAuto !== true;
      XSX.settings.set({ faAdminAuto: next });
      setToggle(faAdminAutoBtn, next);
      XSX.notify.info(next
        ? 'Bir sonraki açılışta Windows yönetici (UAC) izni istenecek.'
        : 'Açılışta otomatik yönetici isteği kapatıldı.');
    });
    var faAdminBtn = el.querySelector('[data-role="fa-admin"]');
    if (faAdminBtn) faAdminBtn.addEventListener('click', function () {
      if (!XSX.agent || !XSX.agent.available() || !XSX.agent.elevate) {
        faOutput('Yönetici yükseltmesi yalnızca masaüstü uygulamasında çalışır.');
        return;
      }
      XSX.confirm({
        title: 'Yönetici olarak yeniden başlatılsın mı?',
        message: 'Windows UAC penceresi açılacak. “Evet” dersen XSX AI yönetici yetkisiyle yeniden açılır; uygulama birkaç saniyeliğine kapanır. “Hayır” dersen uygulama kapanır, elle tekrar açman gerekir.',
        confirmLabel: 'Yönetici olarak aç'
      }).then(function (ok) {
        if (!ok) return;
        XSX.agent.elevate().then(function (result) {
          if (!result || !result.ok) {
            XSX.notify.error((result && result.error) || 'Yükseltme başlatılamadı.');
            return;
          }
          if (result.already) {
            XSX.notify.info('XSX AI zaten yönetici olarak çalışıyor.');
            refreshFullAccess();
            return;
          }
          XSX.notify.success('UAC penceresinde “Evet”e bas. Uygulama yönetici olarak yeniden açılacak.');
        }).catch(function (error) {
          XSX.notify.error((error && error.message) || 'Yükseltme başlatılamadı.');
        });
      });
    });

    refs.lang.addEventListener('change', function () {
      XSX.settings.set({ assistantLang: refs.lang.value === 'en' ? 'en' : 'tr' });
      refreshVoiceSelect();
      XSX.notify.success('Asistan dili güncellendi.');
    });
    refs.userName.addEventListener('change', function () {
      XSX.memory.setUserName(refs.userName.value.trim());
      XSX.notify.success(refs.userName.value.trim() ? 'Adın kaydedildi.' : 'Ad kaydı temizlendi.');
    });

    function bindApiKey(provider, input, toggle) {
      input.addEventListener('input', function () {
        var result = applyKey(provider, input.value, {});
        if (!result.invalid) scheduleVerify();
      });
      input.addEventListener('paste', function () {
        setTimeout(function () {
          var result = applyKey(provider, input.value, { notify: true });
          if (!result.invalid) scheduleVerify(300);
        }, 0);
      });
      input.addEventListener('change', function () {
        var result = applyKey(provider, input.value, { notify: true });
        if (!result.invalid) scheduleVerify(300);
      });
      toggle.addEventListener('click', function () {
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        this.innerHTML = XSX.icon(show ? 'eye-off' : 'eye');
        this.setAttribute('aria-label', (show ? 'Gizle: ' : 'Göster: ') + (provider === 'openai' ? 'OpenAI' : 'Gemini'));
      });
    }
    bindApiKey('google', refs.geminiKey, el.querySelector('[data-role="toggle-gemini-key"]'));
    bindApiKey('openai', refs.openaiKey, el.querySelector('[data-role="toggle-openai-key"]'));
    refs.apiProvider.addEventListener('change', function () {
      XSX.settings.set({ apiProvider: refs.apiProvider.value, apiKeyMigrated: true });
      apiLastResult = null;
      sessionVerifyKey = '';
      if (XSX.ai.resetStatus) XSX.ai.resetStatus();
      scheduleVerify(300);
      updateModeUi();
    });
    refs.testBtn.addEventListener('click', testConnection);
    var xsxAnalysisBtn = el.querySelector('[data-role="xsx-analysis-run"]');
    if (xsxAnalysisBtn) xsxAnalysisBtn.addEventListener('click', runXsxAnalysis);
    if (refs.xsxAnalysisInput) {
      refs.xsxAnalysisInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); runXsxAnalysis(); }
      });
    }
    var xsxPanelBtn = el.querySelector('[data-role="open-xsx-analysis"]');
    if (xsxPanelBtn) xsxPanelBtn.addEventListener('click', openXsxAnalysis);
    var xsxKeyCreateBtn = el.querySelector('[data-role="xsx-key-create"]');
    if (xsxKeyCreateBtn) xsxKeyCreateBtn.addEventListener('click', createXsxKeyFromSettings);
    var xsxKeyCopyBtn = el.querySelector('[data-role="xsx-key-copy"]');
    if (xsxKeyCopyBtn) xsxKeyCopyBtn.addEventListener('click', copyXsxKeyFromSettings);
    document.addEventListener('xsx-key-change', refreshXsxAnalysis);

    el.querySelector('[data-role="clear-key"]').addEventListener('click', function () {
      var info = XSX.ai.providerInfo();
      if (!info.key) { XSX.notify.info('Aktif sağlayıcı için kayıtlı anahtar yok.'); return; }
      XSX.confirm({
        title: info.label + ' anahtarı silinsin mi?',
        message: 'Bu sağlayıcının anahtarı tarayıcıdan silinecek. Diğer sağlayıcının anahtarı korunur.',
        confirmLabel: 'Sil',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        XSX.settings.setApiKey(info.id, '');
        var otherKey = info.id === 'openai' ? XSX.settings.geminiApiKey : XSX.settings.openaiApiKey;
        if (otherKey) XSX.settings.set({ apiProvider: 'auto' });
        var input = info.id === 'openai' ? refs.openaiKey : refs.geminiKey;
        input.value = '';
        apiLastResult = null;
        sessionVerifyKey = '';
        notifiedKey = '';
        if (refs.testResult) { refs.testResult.textContent = ''; refs.testResult.className = 'test-result'; }
        updateModeUi();
        XSX.notify.success(info.label + ' anahtarı silindi' + (otherKey ? '; diğer sağlayıcı devrede.' : '. Yerel moda dönüldü.'));
      });
    });

    refs.voiceSelect.addEventListener('change', function () {
      XSX.settings.set({ voiceName: refs.voiceSelect.value });
      XSX.notify.info(refs.voiceSelect.value ? 'Ses seçildi.' : 'Otomatik ses kullanılacak.');
    });
    refs.rate.addEventListener('input', function () {
      refs.rateLabel.textContent = Number(refs.rate.value).toFixed(2) + 'x';
      XSX.settings.set({ rate: Number(refs.rate.value) });
    });
    refs.pitch.addEventListener('input', function () {
      refs.pitchLabel.textContent = Number(refs.pitch.value).toFixed(2);
      XSX.settings.set({ pitch: Number(refs.pitch.value) });
    });
    el.querySelector('[data-role="test-voice"]').addEventListener('click', function () {
      if (!XSX.speech.ttsSupported) { XSX.notify.warn('Bu tarayıcı ses sentezini desteklemiyor.'); return; }
      XSX.speech.speak(XSX.speech.quickSpeech('Merhaba, ben XSX. Bu, seçtiğin ses ayarlarının bir testidir.'), {
        lang: XSX.settings.assistantLang === 'en' ? 'en-US' : 'tr-TR',
        rate: Number(refs.rate.value) || 2
      });
    });
    el.querySelector('[data-role="stop-voice"]').addEventListener('click', function () { XSX.speech.stop(); });

    el.querySelector('[data-role="export-chats"]').addEventListener('click', exportChats);
    el.querySelector('[data-role="clear-chats"]').addEventListener('click', clearChats);
    el.querySelector('[data-role="export-all"]').addEventListener('click', exportAll);
    el.querySelector('[data-role="clear-memory"]').addEventListener('click', clearMemory);
    el.querySelector('[data-role="clear-files"]').addEventListener('click', clearFiles);
    el.querySelector('[data-role="request-mic"]').addEventListener('click', requestMicrophone);
    el.querySelector('[data-role="perm-mic-btn"]').addEventListener('click', requestMicrophone);
    el.querySelector('[data-role="perm-camera-btn"]').addEventListener('click', requestCameraPermission);
    el.querySelector('[data-role="perm-screen-btn"]').addEventListener('click', function () {
      XSX.openWorkspace('voice');
      XSX.notify.info('Ses Stüdyosu açıldı. “Ekranı paylaş” düğmesine basıp pencereyi seç.');
      setTimeout(function () { XSX.bus.emit('voice:focus-screen'); }, 350);
    });
    el.querySelector('[data-role="perm-notify-btn"]').addEventListener('click', requestNotifications);
    el.querySelector('[data-role="perm-clipboard-btn"]').addEventListener('click', testClipboard);
    el.querySelector('[data-role="perm-wa-send"]').addEventListener('click', whatsappShare);
    el.querySelector('[data-role="perm-wa-connect"]').addEventListener('click', function () {
      if (!XSX.whatsapp || typeof XSX.whatsapp.connect !== 'function') {
        XSX.notify.warn('WhatsApp bağlantısı bu ortamda kullanılamıyor.');
        return;
      }
      XSX.whatsapp.connect();
    });
    var waSyncBtn = el.querySelector('[data-role="perm-wa-sync"]');
    if (waSyncBtn) {
      waSyncBtn.addEventListener('click', function () {
        if (!XSX.whatsapp || typeof XSX.whatsapp.refreshContacts !== 'function') {
          XSX.notify.warn('Sohbet listesi bu ortamda alınamıyor.');
          return;
        }
        waSyncBtn.disabled = true;
        waSyncBtn.textContent = 'Getiriliyor…';
        XSX.whatsapp.refreshContacts().then(function (result) {
          waSyncBtn.disabled = false;
          waSyncBtn.textContent = 'Sohbetleri getir';
          if (result && result.ok) {
            refreshWhatsappContacts();
            if (refs.permWaNote) refs.permWaNote.textContent = 'Kişi listesi WhatsApp sohbetlerinden güncellendi.';
            XSX.notify.success('WhatsApp sohbetlerinden kişi adları alındı.');
          } else {
            XSX.notify.warn((result && result.error) || 'Sohbetler alınamadı. WhatsApp Web açık ve giriş yapılmış olmalı.');
          }
        });
      });
    }
    el.querySelector('[data-role="perm-wa-copy"]').addEventListener('click', function () {
      var text = refs.permWaText ? refs.permWaText.value.trim() : '';
      copyText(text).then(function () {
        if (refs.permWaNote) refs.permWaNote.textContent = 'Metin panoya kopyalandı.';
        XSX.notify.success('Metin panoya kopyalandı.');
      }).catch(function (error) {
        XSX.notify.warn(error.message || 'Metin kopyalanamadı.');
      });
    });
    el.querySelector('[data-role="perm-wa-current"]').addEventListener('click', useLastReply);
    el.querySelector('[data-role="reset-all"]').addEventListener('click', resetEverything);

    el.querySelector('[data-role="security-manage"]').addEventListener('click', function () {
      XSX.security.openManager();
    });
    el.querySelector('[data-role="security-lock"]').addEventListener('click', function () {
      XSX.security.lock();
      refreshSecurity();
    });
    refs.securityAutoLock.addEventListener('click', function () {
      if (!XSX.security.isEnabled()) {
        XSX.notify.info('Önce bir giriş şifresi belirle.');
        XSX.security.openManager();
        return;
      }
      var next = !XSX.security.status().autoLock;
      XSX.security.setAutoLock(next);
      refreshSecurity();
      XSX.notify.info(next ? 'Açılışta kilit açıldı.' : 'Açılışta kilit kapatıldı.');
    });
    refs.profileToggle.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-profile]');
      if (!btn) return;
      var next = btn.getAttribute('data-profile');
      if (XSX.characters && XSX.characters.set) XSX.characters.set(next);
      else XSX.settings.set({ robotProfile: next });
      refreshProfileToggle();
    });

    el.querySelectorAll('.settings-nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        el.querySelectorAll('.settings-nav-btn').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        scrollToSection(btn.getAttribute('data-target'));
      });
    });

    XSX.bus.on('settings:changed', function () {
      updateModeUi();
      if (refs.apiProvider) refs.apiProvider.value = XSX.settings.apiProvider || 'auto';
      if (refs.geminiKey && document.activeElement !== refs.geminiKey) refs.geminiKey.value = XSX.settings.geminiApiKey || '';
      if (refs.openaiKey && document.activeElement !== refs.openaiKey) refs.openaiKey.value = XSX.settings.openaiApiKey || '';
      setToggle(refs.motionToggle, !!XSX.settings.motion);
      setToggle(refs.speakToggle, !!XSX.settings.robotSpeak);
      refreshProfileToggle();
      toggleThemeCards();
      if (refs.lang && document.activeElement !== refs.lang) refs.lang.value = XSX.settings.assistantLang === 'en' ? 'en' : 'tr';
      if (refs.voiceSelect) refs.voiceSelect.value = XSX.settings.voiceName || '';
      refreshWhatsappContacts();
      if (refs.robotMode2) refs.robotMode2.textContent = XSX.ai.isReady()
        ? 'API • ' + (XSX.settings.apiModel || 'Model')
        : ((XSX.settings.geminiApiKey || XSX.settings.openaiApiKey) ? 'Anahtar kayıtlı • aktif sağlayıcı eksik' : 'Yerel çekirdek');
    });
    XSX.bus.on('voices:changed', refreshVoiceSelect);
    XSX.bus.on('ai:status', updateModeUi);
    XSX.bus.on('robot:render-mode', function (payload) {
      if (refs.renderMode) refs.renderMode.textContent = payload && payload.mode === 'fallback' ? '2D güvenli' : '3D';
    });
    XSX.bus.on('projects:changed', refreshChatCount);
    XSX.bus.on('security:state', function () { refreshSecurity(); });
    refreshWhatsappContacts();
    if (XSX.whatsapp) {
      XSX.bus.on('whatsapp:state', function (payload) { paintWhatsappState(payload && payload.state || 'unknown'); });
      XSX.bus.on('whatsapp:contacts', refreshWhatsappContacts);
      XSX.whatsapp.status();
    } else {
      paintWhatsappState('unsupported');
    }
  }

  function refreshWhatsappPanel() {
    refreshWhatsappContacts();
    if (XSX.whatsapp && typeof XSX.whatsapp.status === 'function') XSX.whatsapp.status();
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.settings = {
    key: 'settings',
    title: 'Ayarlar',
    subtitle: 'Tema, dil, API, ses ve veri',
    icon: 'settings',
    group: 'SİSTEM',
    order: 9,
    mount: mount,
    onShow: function (params) {
      refreshPermissionCenter();
      refreshSecurity();
      refreshProfileToggle();
      refreshXsxAnalysis();
      refreshWhatsappPanel();
      if (params && params.section) {
        setTimeout(function () { scrollToSection(params.section); }, 90);
      }
    }
  };
})(window.XSX = window.XSX || {});
