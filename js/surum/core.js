/* XSX AI sürüm motoru — Gemini desteği */
(function () {
  'use strict';

  var SETTINGS_KEY = 'xsx.settings.v1';
  var MODEL_MEMO_KEY = 'xsx.surum.models.v1';
  var BASE = 'https://generativelanguage.googleapis.com/v1beta';
  var GEMINI_KEY_PATTERN = /^(AIza[0-9A-Za-z_-]{20,}|AQ\.[A-Za-z0-9._-]{10,})$/;
  var PROVIDERS = {
    google: { id: 'google', label: 'Gemini', short: 'Gemini', base: BASE, model: 'gemini-3.6-flash' }
  };

  var TIERS = {
    google: {
      v10: ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3-flash-preview'],
      v20: ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3-flash-preview'],
      v21: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview'],
      v22: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-flash-lite-latest'],
      v23: ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
      v30: ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-3.1-flash-lite']
    }
  };

  function keyFor(provider) {
    return provider === 'google' ? s.googleApiKey : '';
  }

  function detectProvider(key) {
    return key && GEMINI_KEY_PATTERN.test(key) ? 'google' : '';
  }

  function cleanKey(key) {
    return key ? key.replace(/^['"]|['"]$/g, '') : '';
  }

  function apiUrl(provider, path) {
    var base = PROVIDERS[provider].base;
    return base + '/' + (path || '');
  }

  function apiModel(provider) {
    return PROVIDERS[provider].model;
  }

  function httpFetch(url, options) {
    var headers = options && options.headers ? options.headers : {};
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    var init = {
      method: (options && options.method) || 'POST',
      headers: headers
    };
    if (options && options.body && typeof options.body !== 'string') {
      init.body = JSON.stringify(options.body);
    } else if (options && options.body) {
      init.body = options.body;
    }
    return fetch(url, init);
  }

  function callGemini(key, model, prompt, opts) {
    var url = apiUrl('google', 'models/' + model + ':generateContent') + '?key=' + key;
    return httpFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        ...opts
      })
    });
  }

  function speakGemini(key, text, voice, rate) {
    var url = apiUrl('google', 'text:speech') + '?key=' + key;
    return httpFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        voice: voice || 'alloy',
        audioEncoding: 'MP3',
        input: text,
        ...(rate !== undefined && { speakingRate: rate })
      })
    });
  }

  function imageGemini(key, prompt) {
    var url = apiUrl('google', 'imagegeneration:generate') + '?key=' + key;
    return httpFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        prompt: prompt,
        model: 'gemini-2.0-flash-exp'
      })
    });
  }

  function setStatus(status, msg) {
    var el = $('xsx-helper-status');
    if (el) el.textContent = msg;
  }

  function showTab(tab) {
    $('.xsx-tab').attr('aria-selected', 'false').parent().find('.xsx-panel').hide();
    $('#xsx-' + tab).show().siblings().hide();
    $('.xsx-tab').attr('aria-selected', 'true');
  }

  function profileText() {
    var s = load();
    return s ? (s.profileName || '') : '';
  }

  function load() {
    try {
      return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    } catch(e) {
      return null;
    }
  }

  function save(s) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch(e) {}
  }

  function $(sel) {
    return document.querySelector(sel);
  }

  function $$(sel) {
    return Array.from(document.querySelectorAll(sel));
  }

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  function addClass(el, cls) {
    if (el && !el.classList.contains(cls)) el.classList.add(cls);
  }

  function removeClass(el, cls) {
    if (el) el.classList.remove(cls);
  }

  function toggleClass(el, cls) {
    if (el) el.classList.toggle(cls);
  }

  function bind(el, event, handler) {
    if (el) el.addEventListener(event, handler);
  }

  function unbind(el, event, handler) {
    if (el && handler) el.removeEventListener(event, handler);
  }

  function forEach(arr, fn) {
    if (arr) for (var i = 0; i < arr.length; i++) fn(arr[i], i);
  }

  function $(on) { return document.querySelector(on); }
  function $$on() { return Array.from(document.querySelectorAll(on)); }

  window.XSXS = {
    init: function() {
      var s = load();
      if (s) {
        $('xsx-helper-key').value = s.googleApiKey || '';
        $('xsx-helper-xsx-result').value = profileText();
      }
    },
    generate: function(key, model, prompt) {
      return callGemini(key, model, prompt);
    },
    hasKey: function() {
      return !!$('xsx-helper-key').value;
    },
    hasGoogleKey: function() {
      return !!$('xsx-helper-key').value && GEMINI_KEY_PATTERN.test($('xsx-helper-key').value);
    },
    complete: function() { return true; }
  };
})();