/* XSX AI — kurulum durumunu işaretle. İndirmeler kurulu uygulamada da açık kalır. */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var installed = params.get('installed') === '1';
  if (installed) {
    try { localStorage.setItem('xsx.installed', '1'); } catch (e) {}
  } else {
    try { installed = localStorage.getItem('xsx.installed') === '1'; } catch (e) {}
  }
  if (!installed) return;

  document.documentElement.classList.add('is-installed');
})();
