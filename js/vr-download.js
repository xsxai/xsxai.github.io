/* XSX AI — Meta Quest 3 için VR paketini indir ve birleşik VR deneyimini aç. */
(function () {
  'use strict';

  var ZIP = 'XSX-AI-VR-3.1.0-Quest.zip';

  function inVersions() {
    return /\/surum\//i.test(window.location.pathname || '/');
  }

  function inVRPage() {
    return /\/vr\.html$/i.test(window.location.pathname || '');
  }

  function zipPath() {
    return (inVersions() ? '../indir/' : 'indir/') + ZIP;
  }

  function vrPath() {
    return inVersions() ? '../vr.html' : 'vr.html';
  }

  function triggerDownload(button) {
    var link = document.createElement('a');
    link.href = zipPath();
    link.download = ZIP;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return button && button.getAttribute ? button.getAttribute('data-vr-from') : 'quest';
  }

  function showHelp() {
    var panel = document.getElementById('vr-download-help');
    if (!panel) return;
    panel.hidden = false;
    var link = document.getElementById('vr-download-link');
    if (link) {
      link.href = zipPath();
      link.download = ZIP;
    }
    var status = document.getElementById('vr-status');
    if (status) status.textContent = ZIP + ' indirildi · BASLAT-VR.html logosuyla açılır; 1.0, 3.1 ve VR sineması + Meta oyunları gelir';
  }

  function hideHelp() {
    var panel = document.getElementById('vr-download-help');
    if (panel) panel.hidden = true;
  }

  function downloadAndOpen(button) {
    var from = triggerDownload(button);

    /* VR sayfasındaysak sayfayı yeniden yüklemeyelim; kurulum adımlarını göster. */
    if (inVRPage()) {
      showHelp();
      return;
    }

    var target = vrPath() + '?from=' + encodeURIComponent(from || 'quest') + '&admin=1&download=1';
    var opened = window.open(target, '_blank');
    if (opened) {
      try { opened.opener = null; } catch (e) { /* noopener en iyi çaba */ }
    } else {
      window.location.href = target;
    }
  }

  function init() {
    var buttons = document.querySelectorAll('[data-vr-download]');
    Array.prototype.forEach.call(buttons, function (button) {
      button.addEventListener('click', function () { downloadAndOpen(button); });
    });

    var closeButtons = document.querySelectorAll('#vr-download-help-close, #vr-download-help-close-2');
    Array.prototype.forEach.call(closeButtons, function (button) {
      button.addEventListener('click', hideHelp);
    });

    var link = document.getElementById('vr-download-link');
    if (link) {
      link.href = zipPath();
      link.download = ZIP;
    }

    if (new URLSearchParams(window.location.search).get('download') === '1') showHelp();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
