/* XSX AI — Ayarlar sayfası (Gemini sadece) */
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

  function keyFor(providerId, source) {
    var s = source || settings();
    return providerId === 'google' ? (s.geminiApiKey || s.apiKey || '') : '';
  }

  function detectProvider(key) {
    var k = (key || '').toString().trim();
    if (!k) return null;
    if (/^(AIza[0-9A-Za-z_-]{8,}|AQ\.[A-Za-z0-9._-]{10,})$/.test(k)) return 'google';
    if (k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k)) return 'google';
    return null;
  }

  function apiProviderOptions() {
    return [
      { value: 'google', label: 'Gemini' },
      { value: 'auto', label: 'Otomatik (Gemini öncelikli)' }
    ];
  }

  function bindApiKey(provider, inputEl, toggleEl) {
    if (!inputEl) return;
    inputEl.onchange = function() {
      var key = this.value;
      var result = saveKey(key, provider);
      if (result.ok) {
        setStatus(provider + '-key-status', provider === 'google' ? 'Gemini anahtarı kaydedildi' : 'Anahtar kaydedildi');
        if (toggleEl) toggleEl.textContent = 'Gizle';
      } else {
        setStatus(provider + '-key-status', 'Anahtar kaydedilemedi: ' + (result.error || ''));
      }
    };
    inputEl.onkeyup = function() {
      var key = this.value;
      if (detectProvider(key)) {
        setStatus(provider + '-key-status', 'Geçerli ' + (provider === 'google' ? 'Gemini' : 'sağlayıcı') + ' anahtarı');
      } else {
        setStatus(provider + '-key-status', 'Geçersiz ' + (provider === 'google' ? 'Gemini' : 'sağlayıcı') + ' anahtarı formatı');
      }
    };
  }

  function initSettings() {
    var s = load();
    if (s) {
      XSX = Object.assign(XSX, s);
    }
    var provider = providerInfo().id;
    setStatus(provider + '-key-status', keyFor(provider) ? 'Anahtar var' : 'Anahtar yok');

    // API sağlayıcı seçici
    var providerSelect = $('set-api-provider');
    if (providerSelect) {
      apiProviderOptions().forEach(function (opt) {
        var el = document.createElement('option');
        el.value = opt.value;
        el.textContent = opt.label;
        if (opt.value === provider) el.selected = true;
        providerSelect.appendChild(el);
      });
      providerSelect.onchange = function() {
        var newProvider = this.value;
        if (newProvider === 'auto') {
          var detectedKey = detectProvider(keyFor('google', settings()));
          if (detectedKey) {
            XSX.apiProvider = 'google';
            setStatus('google-key-status', 'Otomatik: Gemini anahtarı tespit edildi');
          } else {
            XSX.apiProvider = 'google';
            setStatus('google-key-status', 'Otomatik: Gemini anahtarı bulunamadı, Gemini kullanılıyor');
          }
        } else {
          XSX.apiProvider = newProvider;
          setStatus(newProvider + '-key-status', newProvider === 'google' ? 'Anahtar güncellendi' : 'Anahtar güncellendi');
        }
        if (window.XSX && typeof window.XSX.settings.set === 'function') {
          window.XSX.settings.set({ apiProvider: newProvider });
        }
      };
    }

    // Gemini anahtar girişi
    var geminiKeyInput = $('set-gemini-key');
    if (geminiKeyInput) {
      geminiKeyInput.value = keyFor('google', settings()) || '';
      geminiKeyInput.onchange = function() {
        var key = this.value;
        var result = saveKey(key, 'google');
        if (result.ok) {
          setStatus('google-key-status', 'Gemini anahtarı kaydedildi');
          if (window.XSX && typeof window.XSX.settings.set === 'function') {
            window.XSX.settings.set({ geminiApiKey: key });
          }
        } else {
          setStatus('google-key-status', 'Anahtar kaydedilemedi: ' + (result.error || ''));
        }
      };
      geminiKeyInput.onkeyup = function() {
        var key = this.value;
        if (detectProvider(key)) {
          setStatus('google-key-status', 'Geçerli Gemini anahtarı');
        } else {
          setStatus('google-key-status', 'Geçersiz Gemini anahtarı formatı (AIza… veya AQ.…)');
        }
      };
    }

    // Anahtar temizleme
    var clearGeminiKey = $('clear-gemini-key');
    if (clearGeminiKey) {
      clearGeminiKey.onclick = function() {
        XSX.geminiApiKey = '';
        save({ geminiApiKey: '' });
        geminiKeyInput.value = '';
        setStatus('google-key-status', 'Gemini anahtarı silindi');
        if (window.XSX && typeof window.XSX.settings.set === 'function') {
          window.XSX.settings.set({ geminiApiKey: '' });
        }
      };
    }
  }

  function row(label, cls) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td class="row-label">' + (label || '') + '</td><td class="row-value ' + (cls || '') + '"></td>';
    return tr;
  }

  window.XSXS = Object.assign(window.XSXS || {}, {
    init: initSettings,
    providerInfo: providerInfo,
    hasKey: function() { return !!keyFor('google'); },
    complete: function() { return true; }
  });
})();