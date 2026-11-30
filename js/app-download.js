/* XSX AI — kurulu uygulamada da çalışan indirme merkezi. */
(function () {
  'use strict';

  var FILES = [
    { label: 'Güvenli Windows ZIP', href: 'https://xsxai.github.io/indir/XSX-AI-Windows-Guvenli.zip', note: 'EXE + OKUBENI + SHA-256 · doğrulanmış' },
    { label: 'Windows EXE', href: 'https://xsxai.github.io/indir/XSX-AI-Windows.exe', note: 'Doğrudan EXE · SHA-256 doğrulu' },
    { label: 'Tüm Sürümler Web ZIP', href: 'https://xsxai.github.io/indir/XSX-AI-Tum-Surumler-Web.zip', note: 'PWA · bütün sürümler' },
    { label: 'VR 1.0 / 3.1 Quest ZIP', href: 'https://xsxai.github.io/indir/XSX-AI-VR-3.1.0-Quest.zip', note: 'Meta Quest 3 · WebXR · logo dahil' }
  ];

  function node(tag, styles, text) {
    var el = document.createElement(tag);
    if (styles) el.style.cssText = styles;
    if (text != null) el.textContent = text;
    return el;
  }

  function init() {
    if (document.getElementById('xsx-app-download')) return;
    var actions = document.querySelector('.topbar-actions');
    if (!actions) return;

    var button = node('button', 'display:inline-flex;align-items:center;justify-content:center;height:34px;padding:0 11px;border-radius:10px;border:1px solid rgba(120,210,255,.22);background:rgba(46,230,214,.09);color:#9ffcf3;font:700 11px/1 system-ui,sans-serif;letter-spacing:.08em;cursor:pointer', 'İNDİR');
    button.id = 'xsx-app-download';
    button.type = 'button';
    button.title = 'İndirme merkezi';
    button.setAttribute('aria-label', 'İndirme merkezi');
    var vr = document.getElementById('btn-vr');
    actions.insertBefore(button, vr || null);

    var backdrop = node('div', 'position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;padding:20px;background:rgba(2,6,12,.78);backdrop-filter:blur(6px)');
    backdrop.id = 'xsx-app-download-modal';
    backdrop.hidden = true;

    var card = node('div', 'width:min(520px,94vw);max-height:86vh;overflow:auto;padding:24px;border-radius:20px;border:1px solid rgba(126,231,255,.2);background:#0b1524;color:#eaf5ff;box-shadow:0 30px 90px #000a');
    card.appendChild(node('span', 'color:#2ee6d6;font:700 10px/1 system-ui,sans-serif;letter-spacing:.18em', 'XSX AI · İNDİRME MERKEZİ'));
    card.appendChild(node('h2', 'margin:10px 0 6px;font:800 21px/1.2 system-ui,sans-serif', 'Dosyaları buradan indir'));
    card.appendChild(node('p', 'margin:0 0 18px;color:#93a7bd;font:13px/1.5 system-ui,sans-serif', 'Kurulu uygulamada da indirmeler açıktır. Güvenli Windows ZIP, EXE ve doğrulama dosyalarını içerir.'));

    var list = node('div', 'display:grid;gap:10px');
    FILES.forEach(function (file) {
      var link = node('a', 'display:block;padding:13px 15px;border-radius:13px;border:1px solid rgba(120,210,255,.16);background:rgba(255,255,255,.035);color:#eaf5ff;text-decoration:none');
      link.href = file.href;
      link.setAttribute('download', '');
      link.appendChild(node('strong', 'display:block;font:700 14px/1.3 system-ui,sans-serif', file.label));
      link.appendChild(node('small', 'display:block;margin-top:4px;color:#8fa3b9;font:12px/1.4 system-ui,sans-serif', file.note));
      list.appendChild(link);
    });
    card.appendChild(list);

    var close = node('button', 'margin-top:18px;width:100%;padding:11px;border:0;border-radius:11px;background:#2ee6d6;color:#04121a;font:700 13px system-ui,sans-serif;cursor:pointer', 'Kapat');
    close.type = 'button';
    card.appendChild(close);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    function open() { backdrop.hidden = false; close.focus(); }
    function shut() { backdrop.hidden = true; button.focus(); }

    button.addEventListener('click', open);
    close.addEventListener('click', shut);
    backdrop.addEventListener('click', function (event) { if (event.target === backdrop) shut(); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !backdrop.hidden) shut();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
