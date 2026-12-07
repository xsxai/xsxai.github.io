/* XSX AI 3.1 - GEMİNI KEY TEST: kendi anahtarınızı yapıştırın, test edin, kullanın */
(function () {
  'use strict';

  function setStatus(status, msg) {
    var el = $('' + status + '-status');
    if (el) el.textContent = msg || '';
  }

  function $(sel) { return document.querySelector(sel); }

  function runOne(key, provider, onResult) {
    if (!key) { setStatus(provider + '-key-status', 'Önce bir ' + provider + ' anahtarı yapıştırın.'); return; }
    setStatus(provider + '-key-status', 'Test ediliyor…');
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=' + encodeURIComponent(key);
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Test: Merhaba, çalışıyor musun?' }] }] })
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (txt) { throw new Error('API hatası: ' + txt); });
      }
      return response.text();
    }).then(function (raw) {
      try {
        var data = JSON.parse(raw);
        var candidate = data && data.candidates && data.candidates[0];
        var parts = (candidate && candidate.content && candidate.content.parts) || [];
        var text = parts.map(function (p) { return p && p.text ? p.text : ''; }).join('');
        setStatus(provider + '-key-status', text.trim() ? 'Geçerli ✓' : 'Boş yanıt');
        if (onResult) onResult({ ok: true, message: text.trim() });
      } catch (e) {
        setStatus(provider + '-key-status', 'Geçersiz: ' + (e.message || ''));
        if (onResult) onResult({ ok: false, message: e.message });
      }
    }).catch(function (error) {
      setStatus(provider + '-key-status', 'Test başarısız: ' + (error.message || ''));
      if (onResult) onResult({ ok: false, message: error.message });
    });
  }

  function runMulti(keyList, provider, onResult) {
    if (!keyList || keyList.length === 0) { setStatus(provider + '-multi-status', 'Yapıştırılan anahtar yok.'); return; }
    setStatus(provider + '-multi-status', keyList.length + ' anahtar test ediliyor…');
    var results = [];
    var index = 0;

    function next() {
      if (index >= keyList.length) {
        setStatus(provider + '-multi-status', 'Test tamamlandı: ' + keyList.length + ' anahtar değerlendirildi.');
        if (onResult) onResult(results);
        return;
      }
      var key = keyList[index];
      index++;
      runOne(key, provider, function (result) {
        results.push({ key: key.substring(0, 8) + '…', ok: result.ok, message: result.message });
        next();
      });
    }

    next();
  }

  function init() {
    var form = $('openai-test-form');
    if (!form) return;
    form.onsubmit = function (e) {
      e.preventDefault();
      var key = $('openai-key-input').value;
      var keysText = $('openai-keys-paste').value;
      var keyList = keysText ? keysText.split('\n').filter(function (k) { return k.trim(); }) : [];
      if (key) runOne(key, 'google', function (result) {
        setStatus('openai-key-status', result.ok ? 'Gemini anahtarı geçerli ✓' : 'Gemini anahtarı geçersiz ✗');
      });
      if (keyList.length) runMulti(keyList, 'google', function (results) {
        var lines = results.map(function (r) { return (r.ok ? '✓' : '✗') + ' ' + r.key + ': ' + r.message; });
        setStatus('openai-multi-status', results.length + ' anahtar test edildi:\n' + lines.join('\n'));
      });
    };
  }

  window.XSXK = { init: init, runOne: runOne, runMulti: runMulti, hasKey: function() { return !!$('openai-key-input').value; } };
})();