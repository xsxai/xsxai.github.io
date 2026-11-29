/* XSX AI — yerel şifreli giriş */
(function (XSX) {
  'use strict';

  var KEY = 'xsx.security.v1';
  var ITERATIONS = 150000;
  var MIN_PASS = 4;
  var overlay = null;
  var els = {};
  var bootResolve = null;
  var locked = false;
  var pendingRecovery = '';
  var bound = false;
  var WELCOME_SKIP_KEY = 'xsx.welcome.skip.v1';

  function hasCrypto() {
    return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues && window.TextEncoder);
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      return data && typeof data === 'object' ? data : null;
    } catch (e) { return null; }
  }

  function save(record) {
    try { localStorage.setItem(KEY, JSON.stringify(record)); }
    catch (e) { throw new Error('Güvenlik kaydı bu cihazda saklanamadı.'); }
  }

  function toB64(bytes) {
    var text = '';
    for (var i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
    return btoa(text);
  }

  function fromB64(value) {
    var text = atob(value);
    var bytes = new Uint8Array(text.length);
    for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes;
  }

  function randomSalt() {
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return toB64(bytes);
  }

  function randomCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    var out = '';
    for (var i = 0; i < bytes.length; i++) {
      if (i > 0 && i % 4 === 0) out += '-';
      out += chars[bytes[i] % chars.length];
    }
    return 'XSX-' + out;
  }

  function normalizeCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function derive(secret, saltB64, iterations) {
    if (!hasCrypto()) return Promise.reject(new Error('Bu ortam güvenli şifreleme sunmuyor.'));
    var encoder = new TextEncoder();
    return window.crypto.subtle.importKey('raw', encoder.encode(String(secret)), { name: 'PBKDF2' }, false, ['deriveBits'])
      .then(function (key) {
        return window.crypto.subtle.deriveBits({
          name: 'PBKDF2',
          salt: fromB64(saltB64),
          iterations: iterations || ITERATIONS,
          hash: 'SHA-256'
        }, key, 256);
      })
      .then(function (bits) { return toB64(new Uint8Array(bits)); });
  }

  function isEnabled() {
    var record = read();
    return !!(record && record.enabled && record.hash && record.salt);
  }

  function getHint() {
    var record = read();
    return record && typeof record.hint === 'string' ? record.hint : '';
  }

  function status() {
    var record = read();
    return {
      enabled: !!(record && record.enabled),
      autoLock: !!(record && record.enabled && record.autoLock !== false),
      hint: record && record.hint ? record.hint : '',
      hasRecovery: !!(record && record.recoveryHash && record.recoverySalt),
      locked: locked
    };
  }

  function emitState() {
    try { XSX.bus.emit('security:state', status()); } catch (e) { /* yoksay */ }
    var btn = document.getElementById('btn-lock');
    if (btn) btn.hidden = !isEnabled();
  }

  function setError(message) {
    if (!els.error) return;
    els.error.textContent = message || '';
    els.error.hidden = !message;
  }

  function setToggle(node, on) {
    if (!node) return;
    node.setAttribute('aria-checked', on ? 'true' : 'false');
    node.classList.toggle('is-on', !!on);
  }

  function googleReady() {
    return !!(XSX.googleAuth && XSX.googleAuth.available && XSX.googleAuth.available());
  }

  function hasApiKey() {
    try { return !!(XSX.ai && typeof XSX.ai.isReady === 'function' && XSX.ai.isReady()); }
    catch (e) { return false; }
  }

  function welcomeSkipped() {
    try { return localStorage.getItem(WELCOME_SKIP_KEY) === '1'; }
    catch (e) { return false; }
  }

  function setLockIcon(name) {
    if (els.lockIcon) els.lockIcon.innerHTML = XSX.icon(name || 'lock');
  }

  function setWelcomeStatus(message, isError) {
    if (!els.welcomeStatus) return;
    els.welcomeStatus.textContent = message || '';
    els.welcomeStatus.hidden = !message;
    els.welcomeStatus.classList.toggle('is-error', !!isError);
  }

  function speakWelcome(mode) {
    try {
      if (!XSX.speech || typeof XSX.speech.speak !== 'function') return;
      if (XSX.settings && XSX.settings.robotSpeak === false) return;
      var text = mode === 'ready'
        ? 'Hoş geldiniz! Ben XSX. AI anahtarın hazır. Nereden başlıyoruz?'
        : mode === 'skip'
          ? 'Hoş geldiniz! Ben XSX. Anahtarsız devam ediyorsun. Sohbet için Ayarlar bölümünden Gemini veya OpenAI anahtarı ekleyebilirsin.'
          : mode === 'soft'
            ? 'Hoş geldiniz! Ben XSX. Anahtar kaydedildi; bağlantıyı Ayarlar bölümünden doğrulayabilirsin.'
            : 'Hoş geldiniz! Ben XSX. Google ile giriş yapabilir veya Gemini ya da OpenAI anahtarını yapıştırabilirsin.';
      XSX.speech.speak(XSX.speech.quickSpeech(text), { lang: 'tr-TR', rate: 2 });
    } catch (e) { /* yoksay */ }
  }

  function showWelcome() {
    openScreen('Hoş geldiniz', 'Ben XSX. Google ile giriş yapabilir veya Gemini / OpenAI anahtarını yapıştırabilirsin.');
    showOnly('welcomeBox');
    setLockIcon('sparkles');
    clearField(els.welcomeKey);
    setWelcomeStatus('');
    setError('');
    if (els.welcomeKey) {
      els.welcomeKey.type = 'password';
      var eye = overlay.querySelector('[data-role="welcome-eye"]');
      if (eye) { eye.textContent = 'Göster'; eye.setAttribute('aria-pressed', 'false'); }
    }
    focusInput(els.welcomeKey);
    setTimeout(function () { speakWelcome('welcome'); }, 700);
  }

  function finishWelcome(mode) {
    finishBoot();
    setTimeout(function () { speakWelcome(mode || 'ready'); }, 420);
  }

  function submitWelcome(event) {
    if (event) event.preventDefault();
    var raw = els.welcomeKey ? els.welcomeKey.value : '';
    var key = XSX.ai && typeof XSX.ai.sanitizeKey === 'function' ? XSX.ai.sanitizeKey(raw) : String(raw || '').trim();
    var provider = XSX.ai && XSX.ai.detectProvider ? XSX.ai.detectProvider(key) : null;
    if (!key) { setError('Gemini veya OpenAI anahtarını yapıştır.'); return; }
    if (!provider) {
      setError('Anahtar biçimi tanınmadı. Gemini AIza… / AQ.… veya OpenAI sk-… biçimini kullan.');
      return;
    }
    setError('');
    var label = provider === 'openai' ? 'OpenAI' : 'Google Gemini';
    setWelcomeStatus('Anahtar ' + label + ' sunucusuna soruluyor…', false);
    setBusy(els.welcomeForm, true);
    try {
      XSX.settings.setApiKey(provider, key);
    } catch (e) {
      setBusy(els.welcomeForm, false);
      setWelcomeStatus(e && e.message ? e.message : 'Anahtar bu tarayıcıda saklanamadı.', true);
      return;
    }
    var check = XSX.ai && typeof XSX.ai.verify === 'function'
      ? XSX.ai.verify({ timeout: 15000 })
      : Promise.resolve({ ok: true, state: 'ok', message: 'Anahtar kaydedildi.' });
    check.then(function (result) {
      setBusy(els.welcomeForm, false);
      if (result && result.ok) {
        setWelcomeStatus('Doğrulandı. Hoş geldin!', false);
        finishWelcome('ready');
        return;
      }
      var state = result && result.state;
      var message = (result && result.message) || 'Anahtar doğrulanamadı.';
      if (state === 'rejected' || state === 'missing') {
        try { XSX.settings.setApiKey(provider, ''); } catch (e) { /* yoksay */ }
        setWelcomeStatus(message, true);
        focusInput(els.welcomeKey);
        return;
      }
      setWelcomeStatus(message + ' Anahtar kaydedildi; yine de girebilirsin.', true);
      setTimeout(function () { finishWelcome('soft'); }, 1600);
    }).catch(function (error) {
      setBusy(els.welcomeForm, false);
      var message = error && error.message ? error.message : 'Anahtar doğrulanamadı.';
      setWelcomeStatus(message + ' Anahtar kaydedildi; yine de girebilirsin.', true);
      setTimeout(function () { finishWelcome('soft'); }, 1600);
    });
  }

  function skipWelcome() {
    try { localStorage.setItem(WELCOME_SKIP_KEY, '1'); } catch (e) { /* yoksay */ }
    setWelcomeStatus('');
    finishWelcome('skip');
  }

  function showOnly(name) {
    ['loginForm', 'forgotBox', 'setupForm', 'recoveryBox', 'managerBox', 'welcomeBox'].forEach(function (key) {
      if (els[key]) els[key].hidden = key !== name;
    });
    if (els.googleSlot && XSX.googleAuth) {
      var useGoogle = name === 'loginForm' || name === 'setupForm' || name === 'welcomeBox';
      els.googleSlot.hidden = !useGoogle;
      if (useGoogle) {
        try {
          XSX.googleAuth.mount(els.googleSlot, { context: name === 'welcomeBox' ? 'welcome' : 'default' });
        } catch (e) { /* yoksay */ }
      }
    }
    if (els.footnote) els.footnote.hidden = name === 'welcomeBox';
    if (els.hintLine) els.hintLine.hidden = true;
    setError('');
  }

  function openScreen(title, subtitle) {
    if (!overlay) ensureOverlay();
    overlay.hidden = false;
    document.body.classList.add('is-locked');
    locked = true;
    if (els.title) els.title.textContent = title;
    if (els.subtitle) els.subtitle.textContent = subtitle || '';
    setError('');
    emitState();
  }

  function closeScreen() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('is-locked');
    locked = false;
    emitState();
  }

  function focusInput(node) {
    if (!node) return;
    setTimeout(function () { try { node.focus(); } catch (e) { /* yoksay */ } }, 60);
  }

  function clearField(node) { if (node) node.value = ''; }

  function finishBoot() {
    closeScreen();
    if (bootResolve) {
      var resolve = bootResolve;
      bootResolve = null;
      resolve(true);
    }
  }

  function grantAccess() {
    finishBoot();
    emitState();
  }

  function showSetup(fromManager) {
    var record = read();
    openScreen(
      record ? 'Yeni şifre oluştur' : 'XSX’e giriş yap',
      record
        ? 'Yeni şifre ve ipucu belirle. Kurtarma kodu yenilenecek.'
        : (googleReady()
          ? 'Google hesabınla devam edebilir veya bu cihaza özel bir şifre belirleyebilirsin.'
          : 'İlk açılışta kendi giriş şifreni belirle. Şifre cihazından ayrılmaz.')
    );
    showOnly('setupForm');
    setLockIcon('lock');
    if (els.setupPass) els.setupPass.value = '';
    if (els.setupPass2) els.setupPass2.value = '';
    if (els.setupHint) els.setupHint.value = '';
    if (els.setupSkip) els.setupSkip.hidden = !!fromManager;
    if (els.setupCancel) els.setupCancel.hidden = !fromManager;
    if (els.setupNote) {
      els.setupNote.textContent = fromManager
        ? 'Şifre yalnızca bu cihazda PBKDF2 ile saklanır. Unutursan ipucu ve kurtarma koduyla sıfırlayabilirsin.'
        : 'İstersen şifresiz devam edebilirsin; daha sonra Ayarlar > Güvenlik bölümünden açabilirsin.';
    }
    focusInput(els.setupPass);
  }

  function showLogin() {
    if (!isEnabled()) { closeScreen(); return; }
    var hint = getHint();
    openScreen(
      'XSX kilitli',
      googleReady()
        ? 'Google hesabınla veya cihaz şifrenle devam et. Şifren yalnızca bu cihazda saklanır.'
        : 'Devam etmek için giriş şifreni gir. Şifre ve ipucu yalnızca bu cihazda saklanır.'
    );
    showOnly('loginForm');
    setLockIcon('lock');
    clearField(els.loginPass);
    try {
      els.loginPass.type = 'password';
      var eyeBtn = overlay.querySelector('[data-role="toggle-pass"]');
      if (eyeBtn) { eyeBtn.textContent = 'Göster'; eyeBtn.setAttribute('aria-pressed', 'false'); }
    } catch (e) { /* yoksay */ }
    if (els.loginHint) {
      els.loginHint.hidden = true;
      els.loginHint.textContent = hint ? 'İpucu: ' + hint : '';
    }
    focusInput(els.loginPass);
  }

  function showRecovery(code, done) {
    openScreen('Kurtarma kodunu kaydet', 'Bu kod yalnızca bir kez gösterilir. Şifreni unutursan giriş ekranındaki “Şifremi unuttum” ile bu kodu kullan.');
    showOnly('recoveryBox');
    pendingRecovery = code;
    if (els.recoveryCode) els.recoveryCode.textContent = code;
    var next = function () {
      if (els.recoveryContinue) {
        els.recoveryContinue.onclick = function () { done(); };
      }
    };
    next();
    if (els.recoveryCopy) {
      els.recoveryCopy.onclick = function () {
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          XSX.notify.warn('Pano desteklenmiyor; kodu elle kaydet.');
          return;
        }
        navigator.clipboard.writeText(code).then(function () {
          XSX.notify.success('Kurtarma kodu panoya kopyalandı.');
        }).catch(function () {
          XSX.notify.warn('Kod kopyalanamadı; elle kaydet.');
        });
      };
    }
  }

  function setup(password, confirm, hint) {
    if (password.length < MIN_PASS) return Promise.reject(new Error('Şifre en az ' + MIN_PASS + ' karakter olmalı.'));
    if (password !== confirm) return Promise.reject(new Error('Şifreler eşleşmiyor.'));
    var salt = randomSalt();
    var recovery = randomCode();
    var recoverySalt = randomSalt();
    return Promise.all([
      derive(password, salt),
      derive(normalizeCode(recovery), recoverySalt)
    ]).then(function (hashes) {
      var record = {
        version: 1,
        enabled: true,
        autoLock: true,
        salt: salt,
        hash: hashes[0],
        iterations: ITERATIONS,
        hint: String(hint || '').trim().slice(0, 120),
        recoverySalt: recoverySalt,
        recoveryHash: hashes[1],
        createdAt: Date.now(),
        failures: 0,
        lockUntil: 0
      };
      save(record);
      emitState();
      return recovery;
    });
  }

  function checkLockout(record) {
    var now = Date.now();
    if (record && record.lockUntil && record.lockUntil > now) {
      throw new Error('Çok fazla hatalı deneme. ' + Math.ceil((record.lockUntil - now) / 1000) + ' saniye bekle.');
    }
  }

  function registerFailure(record, message) {
    record.failures = Number(record.failures || 0) + 1;
    if (record.failures >= 5) {
      record.lockUntil = Date.now() + 30000;
      record.failures = 0;
    }
    save(record);
    return new Error(record.lockUntil && record.lockUntil > Date.now()
      ? '5 hatalı denemeden sonra 30 saniye bekleme başladı.'
      : message + ' Kalan deneme: ' + Math.max(0, 5 - record.failures) + '.');
  }

  function unlock(password) {
    var record = read();
    if (!record || !record.enabled) return Promise.resolve(true);
    try { checkLockout(record); } catch (e) { return Promise.reject(e); }
    return derive(password, record.salt, record.iterations).then(function (hash) {
      if (hash !== record.hash) throw registerFailure(record, 'Şifre hatalı.');
      record.failures = 0;
      record.lockUntil = 0;
      save(record);
      return true;
    });
  }

  function resetWithRecovery(code, newPassword, confirm) {
    var record = read();
    if (!record || !record.enabled) return Promise.reject(new Error('Giriş kilidi etkin değil.'));
    if (!record.recoveryHash || !record.recoverySalt) return Promise.reject(new Error('Bu cihazda kurtarma kodu tanımlı değil.'));
    if (newPassword.length < MIN_PASS) return Promise.reject(new Error('Yeni şifre en az ' + MIN_PASS + ' karakter olmalı.'));
    if (newPassword !== confirm) return Promise.reject(new Error('Yeni şifreler eşleşmiyor.'));
    return derive(normalizeCode(code), record.recoverySalt, record.iterations).then(function (hash) {
      if (hash !== record.recoveryHash) throw new Error('Kurtarma kodu hatalı.');
      var salt = randomSalt();
      var recovery = randomCode();
      var recoverySalt = randomSalt();
      return Promise.all([derive(newPassword, salt), derive(normalizeCode(recovery), recoverySalt)]).then(function (hashes) {
        record.salt = salt;
        record.hash = hashes[0];
        record.recoverySalt = recoverySalt;
        record.recoveryHash = hashes[1];
        record.failures = 0;
        record.lockUntil = 0;
        record.updatedAt = Date.now();
        save(record);
        return recovery;
      });
    });
  }

  function changePassword(current, next, confirm, hint) {
    var record = read();
    if (!record || !record.enabled) return Promise.reject(new Error('Giriş kilidi etkin değil.'));
    if (next.length < MIN_PASS) return Promise.reject(new Error('Yeni şifre en az ' + MIN_PASS + ' karakter olmalı.'));
    if (next !== confirm) return Promise.reject(new Error('Yeni şifreler eşleşmiyor.'));
    return derive(current, record.salt, record.iterations).then(function (hash) {
      if (hash !== record.hash) throw new Error('Mevcut şifre hatalı.');
      var salt = randomSalt();
      return derive(next, salt).then(function (nextHash) {
        record.salt = salt;
        record.hash = nextHash;
        if (typeof hint === 'string') record.hint = hint.trim().slice(0, 120);
        record.updatedAt = Date.now();
        save(record);
        emitState();
        return true;
      });
    });
  }

  function disable(current) {
    var record = read();
    if (!record || !record.enabled) return Promise.resolve(true);
    return derive(current, record.salt, record.iterations).then(function (hash) {
      if (hash !== record.hash) throw new Error('Mevcut şifre hatalı.');
      record.enabled = false;
      record.autoLock = false;
      record.updatedAt = Date.now();
      save(record);
      emitState();
      return true;
    });
  }

  function setAutoLock(on) {
    var record = read();
    if (!record || !record.enabled) return false;
    record.autoLock = !!on;
    save(record);
    emitState();
    return true;
  }

  function showManager() {
    var record = read();
    if (!record || !record.enabled) { showSetup(true); return; }
    openScreen('Güvenlik', 'Giriş kilidi, şifre ve ipucu ayarları. Değişiklikler bu cihazda saklanır.');
    showOnly('managerBox');
    setLockIcon('shield');
    if (els.managerState) {
      els.managerState.textContent = 'Etkin' + (record.hint ? ' • İpucu var' : ' • İpucu yok') +
        (record.recoveryHash ? ' • Kurtarma kodu var' : ' • Kurtarma kodu yok');
    }
    setToggle(els.managerAuto, record.autoLock !== false);
    clearField(els.changeCurrent);
    clearField(els.changeNext);
    clearField(els.changeNext2);
    clearField(els.changeHint);
    if (els.changeHint) els.changeHint.value = record.hint || '';
    clearField(els.disablePass);
    focusInput(els.changeCurrent);
  }

  function openManager() {
    ensureOverlay();
    showManager();
  }

  function lock() {
    if (!isEnabled()) {
      try { XSX.notify.info('Giriş kilidi kapalı. Ayarlar > Güvenlik bölümünden şifre belirleyebilirsin.'); } catch (e) { /* yoksay */ }
      return false;
    }
    try { XSX.speech.stop(); } catch (e) { /* yoksay */ }
    try { if (XSX.voice && XSX.voice.stopAll) XSX.voice.stopAll(); } catch (e) { /* yoksay */ }
    try { if (typeof XSX.closeModal === 'function') XSX.closeModal(); } catch (e) { /* yoksay */ }
    ensureOverlay();
    bootResolve = null;
    showLogin();
    return true;
  }

  function init() {
    ensureOverlay();
    if (XSX.googleAuth && typeof XSX.googleAuth.hasValidSession === 'function' && XSX.googleAuth.hasValidSession()) {
      emitState();
      return Promise.resolve(true);
    }
    if (!hasApiKey() && !welcomeSkipped()) {
      return new Promise(function (resolve) {
        bootResolve = resolve;
        showWelcome();
      });
    }
    if (!hasCrypto()) {
      try { XSX.notify.warn('Bu ortam güvenli şifreleme sunmadığı için giriş kilidi kullanılamıyor.'); } catch (e) { /* yoksay */ }
      emitState();
      return Promise.resolve(false);
    }
    var record = read();
    if (!record) {
      if (hasApiKey() || welcomeSkipped()) {
        emitState();
        return Promise.resolve(true);
      }
      return new Promise(function (resolve) {
        bootResolve = resolve;
        showSetup(false);
      });
    }
    if (!record.enabled || record.autoLock === false) {
      emitState();
      return Promise.resolve(true);
    }
    return new Promise(function (resolve) {
      bootResolve = resolve;
      showLogin();
    });
  }

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'lock-screen';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="lock-aura"></div>' +
      '<div class="lock-card" role="dialog" aria-modal="true" aria-labelledby="lock-title">' +
        '<aside class="lock-hero">' +
          '<div class="lock-brand"><span class="brand-mark" data-logo></span><div><strong>XSX AI</strong><span>GÜVENLİ GİRİŞ</span></div></div>' +
          '<h3 class="lock-hero-title">Tek zihin.<br /><span>On çalışma alanı.</span></h3>' +
          '<p class="lock-hero-text">Sohbet, görsel ve video üretimi, oyunlar ve Windows yönetimi tek çekirdekte. Verin cihazında kalır.</p>' +
          '<div class="lock-feats">' +
            '<span>' + XSX.icon('chat') + 'Sohbet</span>' +
            '<span>' + XSX.icon('image') + 'Görsel</span>' +
            '<span>' + XSX.icon('game') + 'Video</span>' +
            '<span>' + XSX.icon('sparkles') + 'Oyun</span>' +
            '<span>' + XSX.icon('shield') + 'Yönetici</span>' +
          '</div>' +
          '<div class="lock-orbit" aria-hidden="true">' +
            '<span class="lock-ring r1"></span><span class="lock-ring r2"></span><span class="lock-ring r3"></span>' +
            '<span class="lock-core">' + XSX.icon('sparkles') + '</span>' +
            '<span class="lock-node n1"></span><span class="lock-node n2"></span><span class="lock-node n3"></span>' +
          '</div>' +
          '<p class="lock-hero-foot"><span class="lock-live"></span>V2.4 • Chrome uygulaması • Gemini + OpenAI • 3D/4D video • PBKDF2 cihaz kilidi</p>' +
        '</aside>' +
        '<div class="lock-main">' +
        '<div class="lock-icon" data-role="lock-icon">' + XSX.icon('lock') + '</div>' +
        '<h2 id="lock-title" data-role="lock-title">XSX kilitli</h2>' +
        '<p class="lock-sub" data-role="lock-subtitle">Devam etmek için şifreni gir.</p>' +
        '<div class="lock-google" data-role="google-slot" hidden></div>' +
        '<p class="lock-error" data-role="lock-error" hidden></p>' +
        '<form class="lock-form" data-role="login-form" autocomplete="off">' +
          '<div class="field"><label class="label" for="lock-pass">Şifre</label>' +
            '<div class="lock-pass-field"><input class="input" id="lock-pass" data-role="login-pass" type="password" autocomplete="current-password" maxlength="120" required />' +
            '<button type="button" class="lock-eye" data-role="toggle-pass" aria-pressed="false">Göster</button></div></div>' +
          '<button type="submit" class="btn btn-primary lock-submit">' + XSX.icon('lock') + '<span>Giriş yap</span><kbd class="lock-kbd">Enter</kbd></button>' +
          '<button type="button" class="lock-link" data-role="forgot">Şifremi unuttum</button>' +
          '<p class="lock-hint-line" data-role="login-hint" hidden></p>' +
        '</form>' +
        '<form class="lock-form welcome-box" data-role="welcome-form" autocomplete="off" hidden>' +
          '<div class="welcome-person"><img src="assets/avatar/xsx-karakter.jpg" alt="XSX AI karakteri" width="72" height="72" /></div>' +
          '<div class="welcome-badge">Gemini • OpenAI</div>' +
          '<div class="field"><label class="label" for="welcome-key">AI API anahtarı</label>' +
            '<div class="lock-pass-field"><input class="input" id="welcome-key" data-role="welcome-key" type="password" autocomplete="off" spellcheck="false" maxlength="240" placeholder="AIza… / AQ.… / sk-…" />' +
            '<button type="button" class="lock-eye" data-role="welcome-eye" aria-pressed="false">Göster</button></div></div>' +
          '<button type="submit" class="btn btn-primary lock-submit">' + XSX.icon('key') + '<span>Anahtarı doğrula ve gir</span></button>' +
          '<button type="button" class="lock-link" data-role="welcome-speak">' + XSX.icon('mic') + '<span>Sesli karşılama</span></button>' +
          '<button type="button" class="lock-link" data-role="welcome-skip">Anahtarsız devam et</button>' +
          '<p class="lock-hint-line" data-role="welcome-status" hidden></p>' +
          '<p class="lock-note welcome-note">Anahtar yalnızca bu tarayıcıda saklanır ve biçimine göre yalnızca Google Gemini veya OpenAI resmî API adresine gönderilir. Gemini anahtarını <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">Google AI Studio</a>, OpenAI anahtarını <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">OpenAI platformu</a> üzerinden alabilirsin.</p>' +
          '<p class="welcome-maker">Yapımcı: <strong>Ahmet Kayasaroğlu</strong> • ' +
            '<a href="https://www.instagram.com/xatiback/" target="_blank" rel="noopener noreferrer">Instagram @XATIBACK</a> • ' +
            '<a href="https://www.youtube.com/@DJ_VOJO" target="_blank" rel="noopener noreferrer">YouTube DJ_VOJO</a>' +
          '</p>' +
        '</form>' +
        '<div class="lock-form" data-role="forgot-box" hidden>' +
          '<p class="lock-hint-line" data-role="forgot-hint"></p>' +
          '<div data-role="recovery-wrap">' +
            '<div class="field"><label class="label" for="lock-recovery">Kurtarma kodu</label>' +
              '<input class="input" id="lock-recovery" data-role="reset-code" type="text" autocomplete="off" placeholder="XSX-XXXX-XXXX-XXXX" maxlength="40" /></div>' +
            '<div class="field"><label class="label" for="lock-reset-pass">Yeni şifre</label>' +
              '<input class="input" id="lock-reset-pass" data-role="reset-pass" type="password" autocomplete="new-password" maxlength="120" /></div>' +
            '<div class="field"><label class="label" for="lock-reset-pass2">Yeni şifre tekrar</label>' +
              '<input class="input" id="lock-reset-pass2" data-role="reset-pass2" type="password" autocomplete="new-password" maxlength="120" /></div>' +
            '<button type="button" class="btn btn-primary lock-submit" data-role="reset-btn">' + XSX.icon('refresh') + '<span>Şifreyi yenile</span></button>' +
          '</div>' +
          '<p class="lock-hint-line" data-role="no-recovery" hidden>Bu cihazda kurtarma kodu tanımlı değil. İpucunu kontrol et; şifre yine açılmazsa güvenlik kaydını sıfırlaman gerekir.</p>' +
          '<button type="button" class="lock-link" data-role="forgot-back">Girişe dön</button>' +
        '</div>' +
        '<form class="lock-form" data-role="setup-form" autocomplete="off" hidden>' +
          '<div class="field"><label class="label" for="lock-new-pass">Yeni şifre</label>' +
            '<input class="input" id="lock-new-pass" data-role="setup-pass" type="password" autocomplete="new-password" maxlength="120" required /></div>' +
          '<div class="field"><label class="label" for="lock-new-pass2">Şifre tekrar</label>' +
            '<input class="input" id="lock-new-pass2" data-role="setup-pass2" type="password" autocomplete="new-password" maxlength="120" required /></div>' +
          '<div class="field"><label class="label" for="lock-new-hint">İpucu (isteğe bağlı)</label>' +
            '<input class="input" id="lock-new-hint" data-role="setup-hint" type="text" maxlength="120" placeholder="Şifreni hatırlatacak kısa bir not" /></div>' +
          '<button type="submit" class="btn btn-primary lock-submit">' + XSX.icon('lock') + '<span>Şifreyi oluştur</span></button>' +
          '<button type="button" class="lock-link" data-role="setup-cancel" hidden>Vazgeç</button>' +
          '<button type="button" class="lock-link" data-role="setup-skip">Şifresiz devam et</button>' +
          '<ul class="lock-setup-feats">' +
            '<li><span class="ui-icon">' + XSX.icon('shield') + '</span><div><strong>Cihazda kalır</strong><span>Sohbet, görsel ve videolar bu bilgisayardan çıkmaz.</span></div></li>' +
            '<li><span class="ui-icon">' + XSX.icon('key') + '</span><div><strong>İki sağlayıcı</strong><span>Gemini ve OpenAI anahtarlarını ayrı sakla; model ve adres otomatik seçilir.</span></div></li>' +
            '<li><span class="ui-icon">' + XSX.icon('refresh') + '</span><div><strong>Kurtarma kodu</strong><span>Şifreyi oluşturunca tek seferlik kod gösterilir; sakla.</span></div></li>' +
          '</ul>' +
          '<p class="lock-note" data-role="setup-note"></p>' +
        '</form>' +
        '<div class="lock-form" data-role="recovery-box" hidden>' +
          '<div class="recovery-code" data-role="recovery-code"></div>' +
          '<div class="lock-actions"><button type="button" class="btn btn-ghost btn-sm" data-role="recovery-copy">' + XSX.icon('copy') + '<span>Kopyala</span></button>' +
          '<button type="button" class="btn btn-primary btn-sm" data-role="recovery-continue">Kaydettim, devam et</button></div>' +
        '</div>' +
        '<div class="lock-form" data-role="manager-box" hidden>' +
          '<div class="manager-status"><span>Giriş kilidi</span><strong data-role="manager-state">Etkin</strong></div>' +
          '<div class="manager-row"><div><strong>Açılışta kilitle</strong><span>Uygulama her açılışta şifre sorar.</span></div>' +
            '<button type="button" class="switch" role="switch" data-role="manager-auto" aria-checked="true" aria-label="Açılışta kilitle"></button></div>' +
          '<form data-role="change-form" autocomplete="off">' +
            '<div class="field"><label class="label" for="lock-cur-pass">Mevcut şifre</label><input class="input" id="lock-cur-pass" data-role="change-current" type="password" maxlength="120" /></div>' +
            '<div class="field"><label class="label" for="lock-next-pass">Yeni şifre</label><input class="input" id="lock-next-pass" data-role="change-next" type="password" maxlength="120" /></div>' +
            '<div class="field"><label class="label" for="lock-next-pass2">Yeni şifre tekrar</label><input class="input" id="lock-next-pass2" data-role="change-next2" type="password" maxlength="120" /></div>' +
            '<div class="field"><label class="label" for="lock-next-hint">İpucu</label><input class="input" id="lock-next-hint" data-role="change-hint" type="text" maxlength="120" /></div>' +
            '<button type="submit" class="btn btn-primary btn-sm">' + XSX.icon('save') + '<span>Şifreyi güncelle</span></button>' +
          '</form>' +
          '<form data-role="disable-form" autocomplete="off">' +
            '<div class="field"><label class="label" for="lock-disable-pass">Kilidi kapatmak için mevcut şifre</label><input class="input" id="lock-disable-pass" data-role="disable-pass" type="password" maxlength="120" /></div>' +
            '<button type="submit" class="btn btn-danger btn-sm">' + XSX.icon('lock') + '<span>Giriş kilidini kapat</span></button>' +
          '</form>' +
          '<button type="button" class="lock-link" data-role="manager-close">Kapat</button>' +
        '</div>' +
        '<p class="lock-note" data-role="lock-footnote">Şifre cihazda PBKDF2-SHA256 ile saklanır; ağa gönderilmez. Bu bir cihaz kilididir, dosya şifrelemesi değildir.</p>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    els.title = overlay.querySelector('[data-role="lock-title"]');
    els.subtitle = overlay.querySelector('[data-role="lock-subtitle"]');
    els.error = overlay.querySelector('[data-role="lock-error"]');
    els.lockIcon = overlay.querySelector('[data-role="lock-icon"]');
    els.googleSlot = overlay.querySelector('[data-role="google-slot"]');
    els.welcomeBox = overlay.querySelector('[data-role="welcome-form"]');
    els.welcomeForm = els.welcomeBox;
    els.welcomeKey = overlay.querySelector('[data-role="welcome-key"]');
    els.welcomeStatus = overlay.querySelector('[data-role="welcome-status"]');
    els.footnote = overlay.querySelector('[data-role="lock-footnote"]');
    els.loginForm = overlay.querySelector('[data-role="login-form"]');
    els.forgotBox = overlay.querySelector('[data-role="forgot-box"]');
    els.setupForm = overlay.querySelector('[data-role="setup-form"]');
    els.recoveryBox = overlay.querySelector('[data-role="recovery-box"]');
    els.managerBox = overlay.querySelector('[data-role="manager-box"]');
    els.loginPass = overlay.querySelector('[data-role="login-pass"]');
    els.loginHint = overlay.querySelector('[data-role="login-hint"]');
    els.forgotHint = overlay.querySelector('[data-role="forgot-hint"]');
    els.noRecovery = overlay.querySelector('[data-role="no-recovery"]');
    els.recoveryWrap = overlay.querySelector('[data-role="recovery-wrap"]');
    els.resetCode = overlay.querySelector('[data-role="reset-code"]');
    els.resetPass = overlay.querySelector('[data-role="reset-pass"]');
    els.resetPass2 = overlay.querySelector('[data-role="reset-pass2"]');
    els.setupPass = overlay.querySelector('[data-role="setup-pass"]');
    els.setupPass2 = overlay.querySelector('[data-role="setup-pass2"]');
    els.setupHint = overlay.querySelector('[data-role="setup-hint"]');
    els.setupSkip = overlay.querySelector('[data-role="setup-skip"]');
    els.setupCancel = overlay.querySelector('[data-role="setup-cancel"]');
    els.setupNote = overlay.querySelector('[data-role="setup-note"]');
    els.recoveryCode = overlay.querySelector('[data-role="recovery-code"]');
    els.recoveryCopy = overlay.querySelector('[data-role="recovery-copy"]');
    els.recoveryContinue = overlay.querySelector('[data-role="recovery-continue"]');
    els.managerState = overlay.querySelector('[data-role="manager-state"]');
    els.managerAuto = overlay.querySelector('[data-role="manager-auto"]');
    els.changeCurrent = overlay.querySelector('[data-role="change-current"]');
    els.changeNext = overlay.querySelector('[data-role="change-next"]');
    els.changeNext2 = overlay.querySelector('[data-role="change-next2"]');
    els.changeHint = overlay.querySelector('[data-role="change-hint"]');
    els.disablePass = overlay.querySelector('[data-role="disable-pass"]');

    bindEvents();
    try {
      overlay.querySelectorAll('[data-logo]').forEach(function (node) { node.innerHTML = XSX.logoMark(); });
    } catch (e) { /* yoksay */ }
    emitState();
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    var eye = overlay.querySelector('[data-role="toggle-pass"]');
    if (eye) {
      eye.addEventListener('click', function () {
        var visible = els.loginPass.type === 'text';
        els.loginPass.type = visible ? 'password' : 'text';
        eye.textContent = visible ? 'Göster' : 'Gizle';
        eye.setAttribute('aria-pressed', visible ? 'false' : 'true');
        try { els.loginPass.focus(); } catch (e) { /* yoksay */ }
      });
    }

    var welcomeEye = overlay.querySelector('[data-role="welcome-eye"]');
    if (welcomeEye) {
      welcomeEye.addEventListener('click', function () {
        var visible = els.welcomeKey.type === 'text';
        els.welcomeKey.type = visible ? 'password' : 'text';
        welcomeEye.textContent = visible ? 'Göster' : 'Gizle';
        welcomeEye.setAttribute('aria-pressed', visible ? 'false' : 'true');
        try { els.welcomeKey.focus(); } catch (e) { /* yoksay */ }
      });
    }

    if (els.welcomeForm) els.welcomeForm.addEventListener('submit', submitWelcome);
    var welcomeSpeak = overlay.querySelector('[data-role="welcome-speak"]');
    if (welcomeSpeak) welcomeSpeak.addEventListener('click', function () { speakWelcome('welcome'); });
    var welcomeSkip = overlay.querySelector('[data-role="welcome-skip"]');
    if (welcomeSkip) welcomeSkip.addEventListener('click', skipWelcome);
    var welcomePerson = overlay.querySelector('.welcome-person');
    if (welcomePerson) welcomePerson.addEventListener('click', function () { speakWelcome('welcome'); });

    overlay.querySelector('[data-role="forgot"]').addEventListener('click', function () {
      var record = read();
      showOnly('forgotBox');
      if (els.title) els.title.textContent = 'Şifremi unuttum';
      if (els.subtitle) els.subtitle.textContent = 'İpucun aşağıda. Kurtarma kodun varsa yeni şifre belirleyebilirsin.';
      var hint = record && record.hint ? record.hint : '';
      if (els.forgotHint) els.forgotHint.textContent = hint ? 'İpucu: ' + hint : 'İpucu belirtilmemiş.';
      var hasRecovery = !!(record && record.recoveryHash && record.recoverySalt);
      if (els.noRecovery) els.noRecovery.hidden = hasRecovery;
      if (els.recoveryWrap) els.recoveryWrap.hidden = !hasRecovery;
      clearField(els.resetCode);
      clearField(els.resetPass);
      clearField(els.resetPass2);
      focusInput(hasRecovery ? els.resetCode : els.forgotHint);
    });

    overlay.querySelector('[data-role="forgot-back"]').addEventListener('click', showLogin);

    els.loginForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var password = els.loginPass.value;
      if (!password) { setError('Şifreyi gir.'); return; }
      setError('');
      setBusy(els.loginForm, true);
      unlock(password).then(function () {
        setBusy(els.loginForm, false);
        finishBoot();
      }).catch(function (error) {
        setBusy(els.loginForm, false);
        setError(error.message || 'Giriş yapılamadı.');
        els.loginPass.select();
      });
    });

    overlay.querySelector('[data-role="reset-btn"]').addEventListener('click', function () {
      var code = els.resetCode.value;
      var next = els.resetPass.value;
      if (!code) { setError('Kurtarma kodunu gir.'); return; }
      setError('');
      setBusy(els.forgotBox, true);
      resetWithRecovery(code, next, els.resetPass2.value).then(function (recovery) {
        setBusy(els.forgotBox, false);
        showRecovery(recovery, finishBoot);
      }).catch(function (error) {
        setBusy(els.forgotBox, false);
        setError(error.message || 'Şifre yenilenemedi.');
      });
    });

    els.setupForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var password = els.setupPass.value;
      if (password.length < MIN_PASS) { setError('Şifre en az ' + MIN_PASS + ' karakter olmalı.'); return; }
      if (password !== els.setupPass2.value) { setError('Şifreler eşleşmiyor.'); return; }
      setError('');
      setBusy(els.setupForm, true);
      setup(password, els.setupPass2.value, els.setupHint.value).then(function (recovery) {
        setBusy(els.setupForm, false);
        showRecovery(recovery, function () {
          finishBoot();
        });
      }).catch(function (error) {
        setBusy(els.setupForm, false);
        setError(error.message || 'Şifre oluşturulamadı.');
      });
    });

    if (els.setupSkip) {
      els.setupSkip.addEventListener('click', function () {
        try {
          save({ version: 1, enabled: false, skipped: true, autoLock: false, createdAt: Date.now() });
        } catch (e) { setError(e.message); return; }
        emitState();
        finishBoot();
        try { XSX.notify.info('Şifresiz devam ediliyor. Daha sonra Ayarlar > Güvenlik bölümünden açabilirsin.'); } catch (e) { /* yoksay */ }
      });
    }
    if (els.setupCancel) {
      els.setupCancel.addEventListener('click', function () {
        closeScreen();
      });
    }

    if (els.managerAuto) {
      els.managerAuto.addEventListener('click', function () {
        var current = els.managerAuto.getAttribute('aria-checked') === 'true';
        var next = !current;
        setAutoLock(next);
        setToggle(els.managerAuto, next);
      });
    }

    overlay.querySelector('[data-role="change-form"]').addEventListener('submit', function (event) {
      event.preventDefault();
      setError('');
      setBusy(overlay.querySelector('[data-role="change-form"]'), true);
      changePassword(els.changeCurrent.value, els.changeNext.value, els.changeNext2.value, els.changeHint.value).then(function () {
        setBusy(overlay.querySelector('[data-role="change-form"]'), false);
        closeScreen();
        try { XSX.notify.success('Şifre ve ipucu güncellendi.'); } catch (e) { /* yoksay */ }
      }).catch(function (error) {
        setBusy(overlay.querySelector('[data-role="change-form"]'), false);
        setError(error.message || 'Şifre güncellenemedi.');
      });
    });

    overlay.querySelector('[data-role="disable-form"]').addEventListener('submit', function (event) {
      event.preventDefault();
      setError('');
      setBusy(overlay.querySelector('[data-role="disable-form"]'), true);
      disable(els.disablePass.value).then(function () {
        setBusy(overlay.querySelector('[data-role="disable-form"]'), false);
        closeScreen();
        try { XSX.notify.info('Giriş kilidi kapatıldı. Yeniden açmak için Ayarlar > Güvenlik.'); } catch (e) { /* yoksay */ }
      }).catch(function (error) {
        setBusy(overlay.querySelector('[data-role="disable-form"]'), false);
        setError(error.message || 'Kilit kapatılamadı.');
      });
    });

    overlay.querySelector('[data-role="manager-close"]').addEventListener('click', function () {
      closeScreen();
    });
  }

  function setBusy(scope, on) {
    if (!scope) return;
    scope.querySelectorAll('button, input').forEach(function (node) { node.disabled = !!on; });
  }

  XSX.security = {
    init: init,
    grantAccess: grantAccess,
    lock: lock,
    isEnabled: isEnabled,
    status: status,
    getHint: getHint,
    openManager: openManager,
    setAutoLock: setAutoLock
  };
})(window.XSX = window.XSX || {});
