/* XSX AI — Google ile giriş (Google Identity Services) */
(function (XSX) {
  'use strict';

  var SESSION_KEY = 'xsx.google.session.v1';
  var CLIENT_KEY = 'xsx.google.clientId.v1';
  var cfg = window.XSX_AUTH || {};
  var configClientId = typeof cfg.googleClientId === 'string' ? cfg.googleClientId.trim() : '';
  var sessionDays = Number(cfg.sessionDays) > 0 ? Math.min(30, Number(cfg.sessionDays)) : 7;
  var allowed = Array.isArray(cfg.allowedEmails) ? cfg.allowedEmails : [];
  var mountPromise = null;
  var initialized = false;
  var nonce = randomToken(16);
  var lastError = '';
  var clientId = '';

  function randomToken(size) {
    var bytes = new Uint8Array(size);
    try {
      window.crypto.getRandomValues(bytes);
    } catch (e) {
      for (var i = 0; i < size; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    var out = '';
    for (var j = 0; j < bytes.length; j++) out += ('0' + bytes[j].toString(16)).slice(-2);
    return out;
  }

  function validClientId(value) {
    return /^[0-9A-Za-z_-]+\.apps\.googleusercontent\.com$/.test(String(value || ''));
  }

  function storedClientId() {
    try {
      var saved = localStorage.getItem(CLIENT_KEY);
      return validClientId(saved) ? String(saved).trim() : '';
    } catch (e) {
      return '';
    }
  }

  function currentClientId() {
    if (!clientId) clientId = storedClientId() || configClientId;
    return validClientId(clientId) ? clientId : '';
  }

  function available() {
    return !!currentClientId();
  }

  function configured() {
    return available();
  }

  function b64urlJson(part) {
    var text = String(part || '').replace(/-/g, '+').replace(/_/g, '/');
    while (text.length % 4) text += '=';
    var binary = atob(text);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return JSON.parse(new TextDecoder('utf-8').decode(bytes));
  }

  function decodeCredential(token) {
    var parts = String(token || '').split('.');
    if (parts.length !== 3) throw new Error('Google kimlik yanıtı geçersiz.');
    return b64urlJson(parts[1]);
  }

  function audienceMatches(value) {
    if (Array.isArray(value)) return value.indexOf(clientId) !== -1;
    return value === clientId;
  }

  function validate(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('Google kimlik bilgisi okunamadı.');
    var issuer = String(payload.iss || '');
    if (issuer !== 'https://accounts.google.com' && issuer !== 'accounts.google.com') {
      throw new Error('Google kimlik sağlayıcısı doğrulanamadı.');
    }
    if (!audienceMatches(payload.aud)) throw new Error('Google istemci kimliği eşleşmiyor.');
    if (payload.azp && payload.azp !== clientId) throw new Error('Google yetkili istemcisi eşleşmiyor.');
    if (payload.nonce && payload.nonce !== nonce) throw new Error('Google oturum doğrulaması eşleşmiyor.');
    if (!payload.exp || Number(payload.exp) * 1000 <= Date.now() - 60000) {
      throw new Error('Google oturumunun süresi dolmuş. Yeniden dene.');
    }
    if (payload.email_verified === false) throw new Error('Google e-posta adresi doğrulanmamış.');
    var email = String(payload.email || '').trim().toLowerCase();
    if (!email) throw new Error('Google hesabından e-posta alınamadı.');
    if (allowed.length && allowed.indexOf(email) === -1) {
      throw new Error('Bu Google hesabı XSX AI için yetkili değil.');
    }
    if (!payload.sub) throw new Error('Google hesap kimliği eksik.');
    return {
      sub: String(payload.sub),
      email: email,
      name: typeof payload.name === 'string' ? payload.name.slice(0, 120) : '',
      picture: typeof payload.picture === 'string' ? payload.picture.slice(0, 500) : '',
      emailVerified: true
    };
  }

  function readSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.email || !data.expiresAt) return null;
      if (Number(data.expiresAt) <= Date.now()) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function saveSession(profile) {
    var record = {
      sub: profile.sub,
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
      method: 'google',
      signedAt: Date.now(),
      expiresAt: Date.now() + sessionDays * 86400000
    };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(record)); }
    catch (e) { /* depolama kapalıysa oturum yalnızca bu sayfada kalır */ }
    return record;
  }

  function hasValidSession() {
    return !!readSession();
  }

  function profile() {
    return readSession();
  }

  function signOut() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* yoksay */ }
    try {
      if (window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.disableAutoSelect();
      }
    } catch (e) { /* yoksay */ }
    try { XSX.bus.emit('auth:google-signout', {}); } catch (e) { /* yoksay */ }
  }

  function notify(message, type) {
    try {
      if (XSX.notify && XSX.notify[type || 'info']) XSX.notify[type || 'info'](message);
    } catch (e) { /* yoksay */ }
  }

  function setNote(slot, message, isError) {
    if (!slot) return;
    var note = slot.querySelector('[data-role="google-note"]');
    if (!note) return;
    note.textContent = message;
    note.classList.toggle('is-error', !!isError);
  }

  function activeSlot() {
    return document.querySelector('.lock-google[data-mounted="1"]');
  }

  function handleCredential(response) {
    var slot = activeSlot();
    try {
      if (!response || !response.credential) throw new Error('Google girişi tamamlanmadı.');
      var payload = decodeCredential(response.credential);
      var person = validate(payload);
      var record = saveSession(person);
      lastError = '';
      setNote(slot, 'Google oturumu açıldı: ' + record.email, false);
      try { XSX.bus.emit('auth:google', record); } catch (e) { /* yoksay */ }
      notify('Google ile giriş yapıldı: ' + record.email, 'success');
      if (XSX.security && typeof XSX.security.grantAccess === 'function') {
        XSX.security.grantAccess();
      }
    } catch (error) {
      lastError = error && error.message ? error.message : 'Google ile giriş yapılamadı.';
      setNote(slot, lastError, true);
      notify(lastError, 'warn');
    }
  }

  function ensureGis() {
    if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve();
    if (mountPromise) return mountPromise;
    mountPromise = new Promise(function (resolve, reject) {
      var script = document.querySelector('script[data-xsx-gis="1"]');
      var timer = setTimeout(function () {
        reject(new Error('Google giriş servisi zaman aşımına uğradı.'));
      }, 12000);
      function finish() {
        clearTimeout(timer);
        if (window.google && window.google.accounts && window.google.accounts.id) resolve();
        else reject(new Error('Google giriş servisi yüklenemedi.'));
      }
      if (script) {
        script.addEventListener('load', finish);
        script.addEventListener('error', function () {
          clearTimeout(timer);
          reject(new Error('Google giriş servisi yüklenemedi.'));
        });
        if (window.google && window.google.accounts && window.google.accounts.id) finish();
        return;
      }
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.setAttribute('data-xsx-gis', '1');
      script.addEventListener('load', finish);
      script.addEventListener('error', function () {
        clearTimeout(timer);
        reject(new Error('Google giriş servisi yüklenemedi. Bu işlem için internet bağlantısı gerekir.'));
      });
      document.head.appendChild(script);
    });
    return mountPromise;
  }

  function render(slot) {
    var button = slot.querySelector('[data-role="google-btn"]');
    if (!button) return;
    return ensureGis().then(function () {
      if (!initialized) {
        window.google.accounts.id.initialize({
          client_id: currentClientId(),
          callback: handleCredential,
          nonce: nonce,
          auto_select: false,
          cancel_on_tap_outside: true,
          ux_mode: 'popup',
          locale: 'tr',
          context: 'signin'
        });
        initialized = true;
      }
      button.innerHTML = '';
      window.google.accounts.id.renderButton(button, {
        type: 'standard',
        theme: 'filled_black',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        logo_alignment: 'left',
        width: 300
      });
      setNote(slot, 'Google hesabınla giriş yap. Google şifren XSX AI’ye gönderilmez.', false);
    }).catch(function (error) {
      setNote(slot, error && error.message ? error.message : 'Google girişi yüklenemedi.', true);
      slot.removeAttribute('data-mounted');
      mountPromise = null;
      throw error;
    });
  }

  function setupPrompt() {
    var value = '';
    try {
      value = window.prompt(
        'Google OAuth Web istemci kimliğini yapıştır.\n\nGoogle Cloud Console → APIs & Services → Credentials → OAuth client ID → Web application.\nYetkili JavaScript kaynağına bu sitenin adresini eklemeyi unutma.\n\nÖrnek: 1234567890-abc123.apps.googleusercontent.com',
        currentClientId()
      );
    } catch (e) {
      return;
    }
    if (value === null) return;
    var result = configure(value);
    if (result.ok) {
      notify('Google istemci kimliği kaydedildi. “Google ile devam et” düğmesini kullanabilirsin.', 'success');
    } else {
      notify(result.error, 'warn');
    }
  }

  function placeholderMarkup(context) {
    var sep = context === 'welcome' ? 'veya API anahtarıyla' : 'veya şifreyle';
    return '' +
      '<button type="button" class="lock-google-custom" data-role="google-setup">' +
        '<span class="google-g" aria-hidden="true">G</span>' +
        '<span>Google ile devam et</span>' +
      '</button>' +
      '<p class="lock-google-note">Google girişi için bir OAuth istemci kimliği gerekli. ' +
        '<button type="button" class="lock-link lock-link-inline" data-role="google-config">Google girişini ayarla</button></p>' +
      '<div class="lock-sep"><span>' + sep + '</span></div>';
  }

  function bindPlaceholder(slot) {
    var setup = slot.querySelector('[data-role="google-setup"]');
    if (setup) setup.addEventListener('click', setupPrompt);
    var config = slot.querySelector('[data-role="google-config"]');
    if (config) config.addEventListener('click', setupPrompt);
  }

  function mount(slot, options) {
    if (!slot) return Promise.resolve(false);
    var context = options && options.context ? options.context : 'default';
    slot.hidden = false;
    if (!available()) {
      if (slot.getAttribute('data-mounted') !== 'placeholder') {
        slot.setAttribute('data-mounted', 'placeholder');
        slot.innerHTML = placeholderMarkup(context);
        bindPlaceholder(slot);
      }
      return Promise.resolve(false);
    }
    if (slot.getAttribute('data-mounted') === '1') return Promise.resolve(true);
    slot.setAttribute('data-mounted', '1');
    slot.innerHTML =
      '<div class="lock-google-btn" data-role="google-btn"></div>' +
      '<div class="lock-sep"><span>' + (context === 'welcome' ? 'veya API anahtarıyla' : 'veya şifreyle') + '</span></div>' +
      '<p class="lock-google-note" data-role="google-note">Google hesabınla giriş yap.</p>';
    return render(slot).then(function () { return true; }).catch(function () { return false; });
  }

  function configure(value) {
    var next = String(value || '').trim();
    if (!validClientId(next)) {
      return { ok: false, error: 'Geçersiz istemci kimliği. “…apps.googleusercontent.com” ile biten kimliği yapıştır.' };
    }
    try { localStorage.setItem(CLIENT_KEY, next); }
    catch (e) { return { ok: false, error: 'İstemci kimliği bu tarayıcıda saklanamadı.' }; }
    clientId = next;
    initialized = false;
    lastError = '';
    document.querySelectorAll('.lock-google').forEach(function (node) {
      node.removeAttribute('data-mounted');
    });
    var welcomeBox = document.querySelector('[data-role="welcome-form"]');
    var context = welcomeBox && !welcomeBox.hidden ? 'welcome' : 'default';
    document.querySelectorAll('.lock-google').forEach(function (node) {
      if (!node.hidden) mount(node, { context: context });
    });
    return { ok: true, clientId: next };
  }

  function resetClientId() {
    try { localStorage.removeItem(CLIENT_KEY); } catch (e) { /* yoksay */ }
    clientId = configClientId;
    initialized = false;
    document.querySelectorAll('.lock-google').forEach(function (node) {
      node.removeAttribute('data-mounted');
      node.innerHTML = '';
    });
  }

  XSX.googleAuth = {
    available: available,
    configured: configured,
    mount: mount,
    configure: configure,
    resetClientId: resetClientId,
    hasValidSession: hasValidSession,
    profile: profile,
    signOut: signOut,
    lastError: function () { return lastError; }
  };
})(window.XSX = window.XSX || {});
