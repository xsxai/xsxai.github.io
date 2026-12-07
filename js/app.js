/* XSX AI — Uygulama ana dosyası (Gemini sadece) */
(function () {
  'use strict';

  function settings() { return XSX.settings || {}; }

  function setStatus(state, message) {
    var el = $('' + state + '-status');
    if (el) el.textContent = message || '';
  }

  function $(sel) { return document.querySelector(sel); }

  function load() {
    try {
      return JSON.parse(localStorage.getItem('xsx.settings.v1') || '{}');
    } catch(e) {
      return null;
    }
  }

  function save(s) {
    try {
      localStorage.setItem('xsx.settings.v1', JSON.stringify(s));
    } catch(e) {}
  }

  function providerInfo() {
    var s = settings();
    var id = s.apiProvider;
    if (id !== 'google' && id !== 'auto') id = 'google';
    if (id === 'auto') id = keyFor('google', s) ? 'google' : 'google';
    var label = id === 'google' ? 'Google AI Studio' : 'Bilinmiyor';
    var key = keyFor(id, s);
    return { id: id, label: label, key: key };
  }

  function keyFor(providerId) {
    var s = settings();
    return providerId === 'google' ? (s.geminiApiKey || s.apiKey || '') : '';
  }

  function detectProvider(key) {
    var k = (key || '').toString().trim();
    if (!k) return null;
    if (/^(AIza[0-9A-Za-z_-]{8,}|AQ\.[A-Za-z0-9._-]{10,})$/.test(k)) return 'google';
    if (k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k)) return 'google';
    return null;
  }

  function onAuthSuccess() {
    setStatus('key-status', 'Anahtar doğrulandı · Uygulamaya yönlendiriliyorsun…');
    setTimeout(function() {
      var hash = window.location.hash;
      if (hash === '#indirmeler') {
        window.location.hash = '';
        window.location.hash = '#indirmeler';
      }
    }, 1500);
  }

  function onAuthError(msg) {
    setStatus('key-status', 'Anahtar doğrulama hatası: ' + (msg || ''));
  }

  function initApp() {
    var s = load();
    if (s) {
      XSX = Object.assign(XSX, s);
    }
    var provider = providerInfo().id;
    setStatus(provider + '-key-status', keyFor(provider) ? 'Anahtar var' : 'Anahtar yok');

    // Anahtar girişi
    var keyInput = $('api-key-input');
    if (keyInput) {
      keyInput.value = keyFor('google') || '';
      keyInput.onchange = function() {
        var key = this.value;
        var result = saveKey(key, 'google');
        if (result.ok) {
          setStatus('key-status', 'Gemini anahtarı kaydedildi');
          if (window.XSX && typeof window.XSX.settings.set === 'function') {
            window.XSX.settings.set({ geminiApiKey: key });
            onAuthSuccess();
          }
        } else {
          setStatus('key-status', 'Anahtar kaydedilemedi: ' + (result.error || ''));
        }
      };
      keyInput.onkeyup = function() {
        var key = this.value;
        if (detectProvider(key)) {
          setStatus('key-status', 'Geçerli Gemini anahtarı');
        } else {
          setStatus('key-status', 'Geçersiz Gemini anahtarı formatı (AIza… veya AQ.…)');
        }
      };
    }

    // Anahtar temizleme
    var clearKey = $('clear-api-key');
    if (clearKey) {
      clearKey.onclick = function() {
        XSX.geminiApiKey = '';
        save({ geminiApiKey: '' });
        keyInput.value = '';
        setStatus('key-status', 'Gemini anahtarı silindi');
        if (window.XSX && typeof window.XSX.settings.set === 'function') {
          window.XSX.settings.set({ geminiApiKey: '' });
        }
      };
    }

    // API sağlayıcı seçici
    var providerSelect = $('api-provider');
    if (providerSelect) {
      var options = [
        { value: 'google', label: 'Gemini' },
        { value: 'auto', label: 'Otomatik (Gemini öncelikli)' }
      ];
      options.forEach(function (opt) {
        var el = document.createElement('option');
        el.value = opt.value;
        el.textContent = opt.label;
        if (opt.value === provider) el.selected = true;
        providerSelect.appendChild(el);
      });
      providerSelect.onchange = function() {
        var newProvider = this.value;
        XSX.apiProvider = newProvider;
        save({ apiProvider: newProvider });
        setStatus(newProvider + '-key-status', newProvider === 'google' ? 'Sağlayıcı güncellendi' : 'Sağlayıcı güncellendi');
        if (window.XSX && typeof window.XSX.settings.set === 'function') {
          window.XSX.settings.set({ apiProvider: newProvider });
        }
      };
    }
  }

  function saveKey(key, provider) {
    var s = settings();
    if (provider === 'google') {
      s.geminiApiKey = key;
      s.apiProvider = 'google';
      save(Object.assign({}, s));
    }
    return { ok: !!key };
  }

  function row(label, cls) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td class="row-label">' + (label || '') + '</td><td class="row-value ' + (cls || '') + '"></td>';
    return tr;
  }

  window.XSXS = Object.assign(window.XSXS || {}, {
    init: initApp,
    providerInfo: providerInfo,
    hasKey: function() { return !!keyFor('google'); },
    complete: function() { return true; }
  });
})();