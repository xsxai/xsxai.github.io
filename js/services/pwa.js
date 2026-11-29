/* XSX AI — Chrome/Google uygulaması (PWA) kurulumu ve çevrimdışı önbellek */
(function (XSX) {
  'use strict';

  var deferredPrompt = null;

  function emit(name) {
    try {
      if (XSX.bus && XSX.bus.emit) XSX.bus.emit(name, { canInstall: canInstall() });
    } catch (e) { /* yoksay */ }
  }

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) { /* yoksay */ }
    return window.navigator.standalone === true;
  }

  function canInstall() {
    return !!deferredPrompt && !isStandalone();
  }

  function promptInstall() {
    if (!deferredPrompt) return Promise.resolve({ ok: false, reason: 'unavailable' });
    var promptEvent = deferredPrompt;
    deferredPrompt = null;
    try {
      promptEvent.prompt();
      return promptEvent.userChoice.then(function (choice) {
        var accepted = !!choice && choice.outcome === 'accepted';
        if (!accepted) emit('pwa:dismissed');
        return { ok: accepted, outcome: choice && choice.outcome };
      }).catch(function (error) {
        return { ok: false, reason: error && error.message };
      });
    } catch (error) {
      return Promise.resolve({ ok: false, reason: error && error.message });
    }
  }

  function register() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then(function (registration) {
      try { registration.update(); } catch (e) { /* yoksay */ }
      setInterval(function () {
        try { registration.update(); } catch (e) { /* yoksay */ }
      }, 6 * 60 * 60 * 1000);
    }).catch(function (error) {
      if (window.console && console.warn) console.warn('[XSX PWA] service worker:', error && error.message);
    });
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    if (isStandalone()) return;
    event.preventDefault();
    deferredPrompt = event;
    emit('pwa:available');
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    emit('pwa:installed');
  });

  try {
    var media = window.matchMedia('(display-mode: standalone)');
    if (media && media.addEventListener) media.addEventListener('change', function () { emit('pwa:display'); });
  } catch (e) { /* yoksay */ }

  XSX.pwa = {
    register: register,
    promptInstall: promptInstall,
    canInstall: canInstall,
    isStandalone: isStandalone
  };

  register();
})(window.XSX = window.XSX || {});
