/* XSX AI 3.1 — OPENAİ ÜCRESİZ KEY: kendi anahtarını yapıştır, test et, kullan */
(function () {
  'use strict';

  function $ (id) { return document.getElementById(id); }

  function mask(key) {
    var value = String(key || '');
    if (value.length <= 12) return value;
    return value.slice(0, 7) + '…' + value.slice(-4);
  }

  function setStatus(id, text) {
    var el = $(id);
    if (!el) return;
    el.textContent = text;
  }

  function pushResult(key, ok, message) {
    var host = $('openai-results');
    if (!host) return;
    var li = document.createElement('li');
    li.className = ok ? 'ok' : 'bad';
    var span = document.createElement('span');
    span.textContent = mask(key) + (ok ? ' ✓' : ' ✕');
    var msg = document.createElement('span');
    msg.textContent = 'OpenAI: ' + message;
    li.appendChild(span);
    li.appendChild(msg);
    host.appendChild(li);
  }

  function runOne(key, provider, callback) {
    var cleanKey = String(key || '').trim();
    if (cleanKey.length < 8) {
      callback({ key: cleanKey, ok: false, message: 'Anahtar formatı bozuk görünüyor (sk-… veya AIza… gerekir).' });
      return Promise.resolve();
    }
    var url = provider === 'google'
      ? 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(cleanKey)
      : 'https://api.openai.com/v1/models';
    var headers = provider === 'google'
      ? { 'x-goog-api-key': cleanKey }
      : { 'Authorization': 'Bearer ' + cleanKey };
    return fetch(url, { headers: headers, cache: 'no-store' })
      .then(function (response) {
        if (response.ok) {
          return response.json().then(function (data) {
            var count = 0;
            try {
              var arr = (data && (data.data || data.models)) || [];
              count = Array.isArray(arr) ? arr.length : 0;
            } catch (e) { count = 0; }
            callback({ key: cleanKey, ok: true, message: 'Geçerli' + (count ? ' · ' + count + ' model listesi görünüyor' : '.') });
          });
        }
        return response.json().then(function (data) {
          var message = (data && (data.error && (data.error.message || data.error.msg))) || (data && data.message) || ('HTTP ' + response.status);
          callback({ key: cleanKey, ok: false, message: message });
        }).catch(function () {
          callback({ key: cleanKey, ok: false, message: 'HTTP ' + response.status });
        });
      })
      .catch(function (error) {
        callback({ key: cleanKey, ok: false, message: 'Bağlantı hatası: ' + (error && error.message ? error.message : 'bilinmiyor') });
      });
  }

  function init() {
    var form = $('openai-test-form');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = $('openai-key-input');
        var key = (input && input.value || '').trim();
        if (!key) { setStatus('openai-key-status', 'Önce bir OpenAI anahtarı yapıştır.'); return; }
        setStatus('openai-key-status', 'Test ediliyor…');
        runOne(key, 'openai', function (result) {
          setStatus('openai-key-status', (result.ok ? 'Geçerli • ' : 'Geçersiz • ') + result.message);
        });
      });
    }
    var multi = $('openai-test-multi');
    if (multi) {
      multi.addEventListener('submit', function (event) {
        event.preventDefault();
        var el = $('openai-keys-paste');
        var raw = el ? el.value : '';
        var list = raw.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 60);
        if (!list.length) { setStatus('openai-multi-status', 'Yapıştırılan anahtar yok.'); return; }
        setStatus('openai-multi-status', list.length + ' anahtar test ediliyor…');
        var host = $('openai-results');
        if (host) host.innerHTML = '';
        var counter = { n: 0 };
        function step() {
          if (counter.n >= list.length) { setStatus('openai-multi-status', 'Test tamamlandı: ' + list.length + ' anahtar değerlendirildi.'); return; }
          var key = list[counter.n];
          runOne(key, 'openai', function (result) {
            pushResult(result.key, result.ok, result.message);
          }).then(function () { counter.n++; return step(); });
        }
        step();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
