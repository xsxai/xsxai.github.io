(function () {
  'use strict';

  var TARGETS = {
    instagram: {
      label: 'Instagram',
      url: 'https://www.instagram.com/xatiback/',
      kicker: 'Instagram açılıyor…',
      cta: 'Hemen Instagram’ı aç',
      copy: 'Buraya kadar geldin; bir troll de burada olsun istedik. Birkaç saniye sonra Instagram açılacak. Takipte kal: @XATIBACK.'
    },
    youtube: {
      label: 'YouTube',
      url: 'https://www.youtube.com/@DJ_VOJO',
      kicker: 'YouTube açılıyor…',
      cta: 'Hemen YouTube’u aç',
      copy: 'Buraya kadar geldin; bir troll de burada olsun istedik. Birkaç saniye sonra YouTube açılacak. Kanal: DJ_VOJO.'
    }
  };
  var SECONDS = 5;

  var params = new URLSearchParams(window.location.search);
  var key = String(params.get('hedef') || '').toLowerCase();
  var target = TARGETS[key] || TARGETS.instagram;

  var countEl = document.querySelector('[data-role="count"]');
  var destEl = document.querySelector('[data-role="dest"]');
  var copyEl = document.querySelector('[data-role="copy"]');
  var kickerEl = document.querySelector('[data-role="kicker"]');
  var goEl = document.querySelector('[data-role="go"]');
  var barEl = document.querySelector('[data-role="bar"]');
  var sessionEl = document.querySelector('[data-role="session-count"]');

  if (kickerEl) kickerEl.textContent = target.kicker;
  if (copyEl) copyEl.textContent = target.copy;
  if (destEl) destEl.textContent = target.label;
  if (goEl) {
    goEl.href = target.url;
    goEl.textContent = target.cta;
  }
  document.title = 'TROLLENDİN — ' + target.label + ' açılıyor | XSX AI';

  if (sessionEl) {
    var n = 1;
    try {
      n = (parseInt(sessionStorage.getItem('xsx-troll-count') || '0', 10) || 0) + 1;
      sessionStorage.setItem('xsx-troll-count', String(n));
    } catch (e) { n = 1; }
    sessionEl.textContent = String(n);
  }

  var left = SECONDS;
  var done = false;
  function paint() {
    if (countEl) countEl.textContent = String(Math.max(0, left));
    if (barEl) barEl.style.width = Math.max(0, (left / SECONDS) * 100) + '%';
  }
  function go() {
    if (done) return;
    done = true;
    window.location.replace(target.url);
  }

  paint();
  var timer = window.setInterval(function () {
    left -= 1;
    paint();
    if (left <= 0) {
      window.clearInterval(timer);
      go();
    }
  }, 1000);

  if (goEl) {
    goEl.addEventListener('click', function () {
      done = true;
      window.clearInterval(timer);
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') window.location.href = 'index.html#sosyal';
  });

  window.addEventListener('pagehide', function () {
    window.clearInterval(timer);
  });
})();
