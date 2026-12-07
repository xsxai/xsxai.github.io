/* XSX AI — Görsel önizleme (Gemini sadece) */
(function () {
  'use strict';

  function initVisual() {
    var ready = false;
    try { ready = XSX && XSX.ai && XSX.ai.isReady(); } catch (e) { ready = false; }
    var info = XSX && XSX.ai && XSX.ai.providerInfo ? XSX.ai.providerInfo() : { id: 'google', label: 'Google AI Studio', short: 'Gemini' };
    var keyNote = $('visual-key-note');
    if (keyNote) {
      keyNote.textContent = ready
        ? 'Bağlı: ' + info.label + ' • Gemini görsel modeli kullanılır.'
        : 'AI görseli için anahtar yok; yerel taslak şimdi çalışır. Ayarlar > API bölümünden anahtar ekleyebilirsin.';
      keyNote.classList.toggle('is-warn', !ready);
    }
  }

  function addLogoValue() { return !!(refs && refs.addLogo && refs.addLogo.checked); }
  function logoTextValue() { return refs && refs.logoText ? String(refs.logoText.value || 'XSX AI').trim().slice(0, 40) || 'XSX AI' : 'XSX AI'; }

  window.XSXS = Object.assign(window.XSXS || {}, {
    initVisual: initVisual,
    complete: function() { return true; }
  });
})();