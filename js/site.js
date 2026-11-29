(function () {
  'use strict';

  var ua = navigator.userAgent || '';
  var touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  var device = /android/i.test(ua) ? 'android'
    : (/iphone|ipad|ipod/i.test(ua) || touchMac) ? 'ios'
    : /windows/i.test(ua) ? 'windows'
    : '';
  if (device) {
    var card = document.querySelector('[data-device="' + device + '"]');
    if (card) {
      card.classList.add('is-current');
      var link = card.querySelector('.device-open');
      if (link) link.setAttribute('aria-current', 'true');
    }
  }

  var bar = document.getElementById('scroll-bar-fill');
  if (bar) {
    var ticking = false;
    var paint = function () {
      var root = document.documentElement;
      var max = root.scrollHeight - root.clientHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, (window.pageYOffset || root.scrollTop) / max)) : 0;
      bar.style.width = (ratio * 100).toFixed(2) + '%';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(paint);
    }, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  var cursorLight = document.querySelector('.cursor-light');
  var finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  if (cursorLight && finePointer) {
    var lightX = 0, lightY = 0, lightTicking = false;
    var paintLight = function () {
      cursorLight.style.setProperty('--mx', lightX + 'px');
      cursorLight.style.setProperty('--my', lightY + 'px');
      cursorLight.classList.add('is-on');
      lightTicking = false;
    };
    window.addEventListener('pointermove', function (event) {
      lightX = event.clientX;
      lightY = event.clientY;
      if (lightTicking) return;
      lightTicking = true;
      window.requestAnimationFrame(paintLight);
    }, { passive: true });
    window.addEventListener('blur', function () { cursorLight.classList.remove('is-on'); });
    document.addEventListener('pointerleave', function () { cursorLight.classList.remove('is-on'); });
  }

  var glowCards = document.querySelectorAll('.feature, .step, .device-card, .roast-card, .legal-card, .social-card');
  for (var gc = 0; gc < glowCards.length; gc++) {
    (function (card) {
      card.classList.add('glow-card');
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--gx', Math.round(event.clientX - rect.left) + 'px');
        card.style.setProperty('--gy', Math.round(event.clientY - rect.top) + 'px');
      }, { passive: true });
    })(glowCards[gc]);
  }

  var trollLinks = document.querySelectorAll('[data-troll]');
  var trollTargets = {
    instagram: {
      url: 'troll.html?hedef=instagram',
      copy: 'Instagram’a bastın ama burada hesap yok, indirme var. Link sağlam; bir sonraki sekmede önce troll, sonra Instagram açılacak.',
      cta: 'Instagram’ı aç'
    },
    youtube: {
      url: 'troll.html?hedef=youtube',
      copy: 'YouTube’a bastın ama burada video yok, uygulama var. Kanal sağlam; bir sonraki sekmede önce troll, sonra YouTube açılacak.',
      cta: 'YouTube’u aç'
    }
  };
  var trollOverlay = null;
  var trollReturnFocus = null;

  function trollOpenCount() {
    var n = 0;
    try {
      n = (parseInt(sessionStorage.getItem('xsx-troll-count') || '0', 10) || 0) + 1;
      sessionStorage.setItem('xsx-troll-count', String(n));
    } catch (e) { n = 1; }
    return n;
  }

  function closeTroll() {
    if (!trollOverlay) return;
    trollOverlay.classList.remove('is-open');
    document.documentElement.classList.remove('troll-lock');
    if (trollReturnFocus && trollReturnFocus.focus) trollReturnFocus.focus();
  }

  function openTroll(link, key) {
    var target = trollTargets[key] || trollTargets.instagram;
    if (!trollOverlay) {
      trollOverlay = document.createElement('div');
      trollOverlay.className = 'troll-overlay';
      trollOverlay.innerHTML =
        '<div class="troll-card" role="dialog" aria-modal="true" aria-labelledby="troll-title">' +
          '<span class="troll-stamp" aria-hidden="true">TROLL</span>' +
          '<h3 id="troll-title">Trollendin<span>.</span></h3>' +
          '<p data-role="troll-copy"></p>' +
          '<div class="troll-actions">' +
            '<a class="troll-go" href="#" target="_blank" rel="noopener noreferrer"></a>' +
            '<button type="button" class="troll-close">Burada kal</button>' +
          '</div>' +
          '<span class="troll-count">Trol sayacı: <b data-role="troll-count">1</b></span>' +
        '</div>';
      document.body.appendChild(trollOverlay);
      var closeBtn = trollOverlay.querySelector('.troll-close');
      closeBtn.addEventListener('click', closeTroll);
      trollOverlay.addEventListener('click', function (event) {
        if (event.target === trollOverlay) closeTroll();
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && trollOverlay.classList.contains('is-open')) closeTroll();
      });
    }
    var copy = trollOverlay.querySelector('[data-role="troll-copy"]');
    if (copy) copy.textContent = target.copy;
    var goLink = trollOverlay.querySelector('.troll-go');
    if (goLink) {
      goLink.href = target.url;
      goLink.textContent = target.cta;
    }
    trollReturnFocus = link;
    var counter = trollOverlay.querySelector('[data-role="troll-count"]');
    if (counter) counter.textContent = String(trollOpenCount());
    trollOverlay.classList.add('is-open');
    document.documentElement.classList.add('troll-lock');
    var go = trollOverlay.querySelector('.troll-close');
    if (go) go.focus();
  }

  for (var tl = 0; tl < trollLinks.length; tl++) {
    (function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        openTroll(link, link.getAttribute('data-troll'));
      });
    })(trollLinks[tl]);
  }

  var installData = {
    android: {
      kicker: 'ANDROID',
      title: "Android'e uygulama olarak yükle",
      steps: [
        'Bu sayfayı Chrome ile aç; kurulum istemi yalnızca Chrome\u2019da görünür.',
        'Adres çubuğundaki menüye (\u22EE) dokun ve "Uygulamay\u0131 y\u00fckle" ya da "Ana ekrana ekle" se\u00e7ene\u011fine bas.',
        '"Y\u00fckle" onay\u0131na dokun; XSX AI simgesi ana ekran\u0131na eklenir.',
        'Simgeden a\u00e7; uygulama kendi penceresinde, tam ekran \u00e7al\u0131\u015f\u0131r.'
      ],
      note: 'Play Store hesab\u0131 gerekmez; uygulama taray\u0131c\u0131da \u00e7al\u0131\u015f\u0131r ve veriler yaln\u0131zca telefonunda kal\u0131r.'
    },
    ios: {
      kicker: 'iPHONE \u00b7 iPAD',
      title: "iPhone'a uygulama olarak yükle",
      steps: [
        'Bu sayfay\u0131 Safari ile a\u00e7; kurulum yaln\u0131zca Safari\u2019de desteklenir.',
        'Alt ortadaki "Payla\u015f" simgesine dokun.',
        'Listede "Ana Ekrana Ekle" se\u00e7ene\u011fine bas ve sa\u011f \u00fcstteki "Ekle"ye dokun.',
        'Ana ekrandaki XSX AI simgesine dokun; uygulama tam ekran a\u00e7\u0131l\u0131r.'
      ],
      note: 'App Store gerekmez; bu bir web uygulamas\u0131d\u0131r ve veriler yaln\u0131zca cihaz\u0131nda saklan\u0131r.'
    }
  };
  var installModal = document.getElementById('install-modal');
  var installReturnFocus = null;
  var deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
  });
  function openInstall(key, trigger) {
    var data = installData[key];
    if (!data || !installModal) return;
    if (key === 'android' && deferredInstallPrompt) {
      var promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      try {
        var shown = promptEvent.prompt();
        if (shown && typeof shown.then === 'function') {
          shown.catch(function () { showInstallGuide(data, trigger); });
        }
        return;
      } catch (e) { /* adım adım rehbere düş */ }
    }
    showInstallGuide(data, trigger);
  }
  function showInstallGuide(data, trigger) {
    var kicker = document.getElementById('install-kicker');
    var title = document.getElementById('install-title');
    var steps = document.getElementById('install-steps');
    var note = document.getElementById('install-note');
    if (kicker) kicker.textContent = data.kicker;
    if (title) title.textContent = data.title;
    if (steps) steps.innerHTML = data.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('');
    if (note) note.textContent = data.note;
    installReturnFocus = trigger || null;
    installModal.hidden = false;
    document.documentElement.classList.add('troll-lock');
    var closeBtn = installModal.querySelector('.install-close');
    if (closeBtn) closeBtn.focus();
  }
  function closeInstall() {
    if (!installModal || installModal.hidden) return;
    installModal.hidden = true;
    document.documentElement.classList.remove('troll-lock');
    if (installReturnFocus && installReturnFocus.focus) installReturnFocus.focus();
  }
  var installTriggers = document.querySelectorAll('[data-install]');
  for (var it = 0; it < installTriggers.length; it++) {
    (function (btn) {
      btn.addEventListener('click', function () { openInstall(btn.getAttribute('data-install'), btn); });
    })(installTriggers[it]);
  }
  var installClosers = document.querySelectorAll('[data-install-close]');
  for (var ic = 0; ic < installClosers.length; ic++) {
    installClosers[ic].addEventListener('click', closeInstall);
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && installModal && !installModal.hidden) closeInstall();
  });

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = document.querySelectorAll('.reveal');
  if (!items.length) return;
  if (reduced || !('IntersectionObserver' in window)) {
    for (var i = 0; i < items.length; i++) items[i].classList.add('is-in');
    return;
  }
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  for (var j = 0; j < items.length; j++) observer.observe(items[j]);
})();

(function () {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then(function (registration) {
      try { registration.update(); } catch (e) { /* yoksay */ }
    }).catch(function () {});
  });
})();
