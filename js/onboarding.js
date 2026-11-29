/* XSX AI — ilk girişte platform seçimi, indirme öncesi kurulum onayı ve
   indirilen/kurulu durum düğmesi. Tüm cihazlarda aynı akışı kullanır. */
(function () {
  'use strict';

  var K_PLATFORM = 'xsx.platform';
  var K_DOWNLOADED = 'xsx.downloaded';
  var K_DOWNLOADED_AT = 'xsx.downloaded.at';
  var K_DOWNLOADED_KIND = 'xsx.downloaded.kind';
  var K_SKIP_CHOOSER = 'xsx.platform.skip';

  function get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function set(key, value) { try { localStorage.setItem(key, String(value)); } catch (e) {} }
  function del(key) { try { localStorage.removeItem(key); } catch (e) {} }

  function prefix() { return /\/surum\//i.test(window.location.pathname || '') ? '../' : ''; }
  function href(path) { return prefix() + path; }

  function detect() {
    var ua = navigator.userAgent || '';
    if (/quest|oculus/i.test(ua)) return 'vr';
    if (/android/i.test(ua)) return 'android';
    if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
    if (/windows/i.test(ua)) return 'windows';
    return '';
  }

  var installed = document.documentElement.classList.contains('is-installed') ||
    /[?&]installed=1(?:&|$)/.test(window.location.search || '') ||
    get('xsx.installed') === '1';
  var platform = get(K_PLATFORM) || '';
  var ui = {};
  var pending = null;
  var toastTimer = null;

  var CHOICES = [
    { id: 'phone', label: '1. TELEFON' },
    { id: 'computer', label: '2. BİLGİSAYAR' },
    { id: 'vr', label: '3. VR (META QUEST 3 ÖZEL)' }
  ];

  var PLATFORMS = {
    windows: {
      label: 'Windows / PC',
      note: 'EXE veya ZIP · BASLAT.html',
      steps: ['Bilgisayar paketini indir.', 'EXE’yi doğrudan açabilir veya ZIP’i Tümünü Ayıkla ile çıkarabilirsin.', 'BASLAT.html dosyasını Chrome veya Edge ile aç.', 'Gemini/OpenAI anahtarını istersen sonradan gir.']
    },
    android: {
      label: 'Android / telefon',
      note: 'Chrome · ana ekrana ekle',
      steps: ['Tarayıcıda XSX AI açılacak.', 'Chrome menüsü → “Ana ekrana ekle”.', 'Ana ekrandaki XSX AI simgesinden uygulama gibi aç.', 'Anahtar ve sohbetler yalnızca bu cihazda kalır.']
    },
    ios: {
      label: 'iPhone / iPad',
      note: 'Safari · ana ekrana ekle',
      steps: ['Safari’de XSX AI açılacak.', 'Paylaş düğmesi → “Ana Ekrana Ekle”.', 'Ana ekrandaki XSX AI simgesinden tam ekran aç.', 'App Store veya ek kurulum gerekmez.']
    },
    vr: {
      label: 'Meta Quest 3 / VR',
      note: 'WebXR · sinema + Meta oyunları',
      steps: ['Quest ZIP paketi indirilecek.', 'Dosyalar uygulamasında ZIP’i ayıkla.', 'BASLAT-VR.html dosyasını Quest Browser ile aç; logo yüklenecek.', 'Sinemaya gir veya Meta oyunları sekmesinden oyuna başla.']
    },
    other: {
      label: 'Diğer / tarayıcı',
      note: 'Doğrudan web uygulaması',
      steps: ['Tarayıcı uygulaması açılacak veya ZIP indirilecek.', 'Bütün sürümler listesinden istediğin sürümü seç.', 'Tarayıcıda çalıştırmak için Nova 3.1 veya app.html yeterli.', 'WebXR için HTTPS ve Quest Browser gerekir.']
    }
  };

  function info(key) { return PLATFORMS[key] || PLATFORMS.other; }

  /* Chooser’daki üç seçenek dahili anahtarlara çevrilir. Telefon, cihazdan iOS
     algılanırsa iOS’a, aksi halde Android’e yönlenir. */
  function choiceKey(id) {
    if (id === 'vr') return 'vr';
    if (id === 'computer') return 'windows';
    if (id === 'phone') return detect() === 'ios' ? 'ios' : 'android';
    return 'other';
  }

  function targetKey(target) {
    var value = target && target.getAttribute ? target.getAttribute('data-platform') : '';
    if (!value) return '';
    return choiceKey(value);
  }

  function destination(key) {
    if (key === 'vr') return href('vr.html');
    if (key === 'android' || key === 'ios') return href('app.html');
    return href('BASLAT.html' + (installed ? '?installed=1' : ''));
  }

  /* Seçilen teknoloji kendi sekmesinde açılır; seçim ekranı bozulmaz.
     Tarayıcı yeni sekmeyi engellerse aynı sekmede devam edilir, hata gösterilmez. */
  function openInNewTab(url) {
    var win = null;
    try { win = window.open(url, '_blank'); } catch (e) { win = null; }
    if (win) {
      try { win.opener = null; } catch (e) { /* sekme zaten bağımsız */ }
      return true;
    }
    try { window.location.href = url; } catch (e) { /* sessizce devam */ }
    return false;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function applyPlatform(key, remember) {
    platform = PLATFORMS[key] ? key : 'other';
    if (remember) set(K_PLATFORM, platform);
    document.documentElement.setAttribute('data-platform', platform);
    var card = document.querySelector('[data-device="' + platform + '"]');
    if (card) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-device]'), function (c) { c.classList.remove('is-current'); });
      card.classList.add('is-current');
      var open = card.querySelector('.device-open');
      if (open) open.setAttribute('aria-current', 'true');
    }
    if (ui.chipLabel) ui.chipLabel.textContent = 'Platform: ' + info(platform).label + ' · Değiştir';
    renderPanel();
  }

  function link(label, url, note, download) {
    var a = el('a', '', label);
    a.href = url;
    if (download) a.setAttribute('download', '');
    if (note) a.appendChild(el('small', '', note));
    return a;
  }

  function renderPanel() {
    if (!ui.panelBody) return;
    ui.panelBody.textContent = '';
    var p = info(platform);
    ui.panelBody.appendChild(el('h3', '', p.label));
    ui.panelBody.appendChild(el('p', '', p.note + '. İstediğin yolla devam et; seçimini değiştirebilirsin.'));

    var box = el('div', 'xsx-links');
    function download(label, url, note, key) {
      var a = link(label, url, note, true);
      a.setAttribute('data-platform', key);
      return a;
    }

    box.appendChild(link('Uygulamayı aç / sürüm seçici', href('BASLAT.html' + (installed ? '?installed=1' : '')), installed ? 'Kurulu mod · indirmeler açık' : 'Hangi sürümle oynayacaksın?'));

    if (platform === 'vr') {
      box.appendChild(link('VR deneyimine gir', href('vr.html'), 'Sinema + Meta oyunları'));
    } else if (platform === 'android' || platform === 'ios') {
      box.appendChild(link('Tarayıcı uygulamasını aç', href('app.html'), 'Ana ekrana ekle çıkış noktası'));
    } else {
      box.appendChild(link('Nova 3.1’i aç', href('surum/3-1.html'), 'Tarayıcıda çalışır'));
    }

    if (platform === 'vr') {
      box.appendChild(download('Quest paketini indir', href('indir/XSX-AI-VR-3.1.0-Quest.zip'), 'Quest 3 · WebXR · logo dahil', 'vr'));
    } else if (platform === 'android' || platform === 'ios') {
      box.appendChild(download('Telefon paketini indir', href('indir/XSX-AI-Tum-Surumler-Web.zip'), 'PWA · bütün sürümler', 'phone'));
      box.appendChild(download('Telefon ZIP yedeği', href('indir/XSX-AI-Tum-Surumler-Web.zip'), 'Tarayıcıda açılır web paketi', 'phone'));
    } else {
      box.appendChild(download('Güvenli Windows ZIP', href('indir/XSX-AI-Windows-Guvenli.zip'), 'EXE + OKUBENI + SHA-256 · doğrulanmış', 'computer'));
      box.appendChild(download('Bilgisayar için indir', href('indir/XSX-AI-Windows.exe'), 'Windows EXE · BASLAT.html açılır', 'computer'));
      box.appendChild(download('Bilgisayar ZIP paketi', href('indir/XSX-AI-Tum-Surumler-Web.zip'), 'EXE yok · BASLAT.html ile açılır', 'computer'));
    }
    box.appendChild(link('Kurulum rehberi', href('indir/OKUBENI.txt'), 'Cihazına göre adımlar'));
    ui.panelBody.appendChild(box);
  }

  function buildUI() {
    ui.chip = el('button', 'xsx-platform-chip');
    ui.chip.type = 'button';
    ui.chip.setAttribute('aria-label', 'Platformu değiştir');
    ui.chip.appendChild(el('span', 'xsx-chip-dot'));
    ui.chipLabel = el('span', '', platform ? 'Platform: ' + info(platform).label + ' · Değiştir' : 'Platform seç · Değiştir');
    ui.chip.appendChild(ui.chipLabel);

    ui.panel = el('div', 'xsx-panel');
    ui.panel.hidden = true;
    ui.panelBody = el('div');
    ui.panel.appendChild(ui.panelBody);

    ui.chooser = el('section', 'xsx-panel xsx-chooser');
    ui.chooser.hidden = true;
    ui.chooser.setAttribute('aria-label', 'Platform seçimi');
    ui.chooserBody = el('div');
    ui.chooser.appendChild(ui.chooserBody);

    ui.status = el('button', 'xsx-status-btn');
    ui.status.type = 'button';
    ui.status.hidden = true;
    ui.status.appendChild(el('span', 'xsx-chip-dot'));
    ui.statusLabel = el('span', '', '');
    ui.status.appendChild(ui.statusLabel);

    ui.toast = el('div', 'xsx-toast');
    ui.toast.hidden = true;
    ui.modalHost = el('div');

    document.body.appendChild(ui.chip);
    document.body.appendChild(ui.panel);
    document.body.appendChild(ui.chooser);
    document.body.appendChild(ui.status);
    document.body.appendChild(ui.toast);
    document.body.appendChild(ui.modalHost);

    ui.chip.addEventListener('click', function () {
      if (get(K_PLATFORM)) {
        ui.chooser.hidden = true;
        ui.panel.hidden = !ui.panel.hidden;
        return;
      }
      ui.panel.hidden = true;
      ui.chooser.hidden = !ui.chooser.hidden;
      if (!ui.chooser.hidden) renderChooser();
    });
    ui.status.addEventListener('click', function () {
      if (installed) { window.location.href = href('BASLAT.html?installed=1'); return; }
      showSetupModal(get(K_DOWNLOADED_KIND) || 'download', platform || detect() || 'windows');
    });

    applyPlatform(platform || detect(), false);
    updateStatus();
  }

  function closeModal() {
    ui.modalHost.textContent = '';
    pending = null;
  }

  function modal(kicker, title, bodyNode, actions) {
    ui.modalHost.textContent = '';
    var back = el('div', 'xsx-modal');
    back.setAttribute('role', 'presentation');
    var card = el('div', 'xsx-modal-card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.appendChild(el('span', 'xsx-modal-kicker', kicker));
    card.appendChild(el('h2', '', title));
    card.appendChild(bodyNode);
    var row = el('div', 'xsx-modal-actions');
    actions.forEach(function (a) { row.appendChild(a); });
    card.appendChild(row);
    back.appendChild(card);
    ui.modalHost.appendChild(back);
    back.addEventListener('click', function (event) { if (event.target === back && kicker !== 'İLK GİRİŞ') closeModal(); });
    return card;
  }

  function button(label, primary, fn) {
    var b = el('button', 'xsx-btn' + (primary ? ' xsx-btn-primary' : ''), label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  function renderChooser() {
    if (!ui.chooserBody) return;
    ui.chooserBody.textContent = '';

    var head = el('div', 'xsx-chooser-head');
    head.appendChild(el('h3', '', 'Hangi teknoloji aletinden giriyorsun?'));
    var close = el('button', 'xsx-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Platform seçimini kapat');
    close.addEventListener('click', function () {
      set(K_SKIP_CHOOSER, '1');
      ui.chooser.hidden = true;
    });
    head.appendChild(close);
    ui.chooserBody.appendChild(head);
    ui.chooserBody.appendChild(el('p', '', 'Seçtiğin cihaza özel sekme açılır. Seçim yalnızca bu tarayıcıda saklanır; sol alttaki düğmeden değiştirebilirsin.'));

    var grid = el('div', 'xsx-choice-grid xsx-chooser-grid');
    CHOICES.forEach(function (choice) {
      var key = choiceKey(choice.id);
      var b = el('button', 'xsx-choice', choice.label);
      b.type = 'button';
      b.setAttribute('data-choice', choice.id);
      b.addEventListener('click', function () {
        applyPlatform(key, true);
        ui.chooser.hidden = true;
        ui.panel.hidden = false;
        openInNewTab(destination(key));
      });
      grid.appendChild(b);
    });
    ui.chooserBody.appendChild(grid);

    var actions = el('div', 'xsx-modal-actions');
    actions.appendChild(button('Tarayıcıda devam', false, function () {
      applyPlatform('other', true);
      ui.chooser.hidden = true;
      ui.panel.hidden = false;
    }));
    actions.appendChild(button('Şimdilik kapat', false, function () {
      set(K_SKIP_CHOOSER, '1');
      ui.chooser.hidden = true;
    }));
    ui.chooserBody.appendChild(actions);
  }

  function showPlatformModal() {
    ui.panel.hidden = true;
    if (!ui.chooserBody) return;
    renderChooser();
    ui.chooser.hidden = false;
  }

  function stepsNode(platformKey, intro) {
    var box = el('div');
    box.appendChild(el('p', '', intro));
    var list = el('ol', 'xsx-steps');
    info(platformKey).steps.forEach(function (s) { list.appendChild(el('li', '', s)); });
    box.appendChild(list);
    return box;
  }

  function confirmDownload(target, kind) {
    var key = targetKey(target) || platform || detect() || (kind === 'pwa'
      ? (target.getAttribute('data-install') || 'other')
      : /quest|vr/i.test(target.href || '') ? 'vr' : 'windows');
    pending = { target: target, kind: kind, platform: key };
    var intro = kind === 'pwa'
      ? 'Uygulama tarayıcı içinde kurulacak. Devam etmeden önce cihazını hazırladığından emin ol.'
      : 'İndirme başlamadan önce ' + info(key).label + ' için kurulum adımlarını gözden geçir.';
    var body = stepsNode(key, intro);
    modal('KURULUM ONAYI', 'Kuruluma hazır mısın?', body, [
      button('Vazgeç', false, closeModal),
      button('Evet, hazırım · Başlat', true, function () {
        var job = pending;
        closeModal();
        if (!job) return;
        set(K_DOWNLOADED, '1');
        set(K_DOWNLOADED_AT, Date.now());
        set(K_DOWNLOADED_KIND, job.kind);
        updateStatus();

        if (job.kind === 'pwa') {
          job.target.setAttribute('data-xsx-ok', '1');
          job.target.click();
          window.setTimeout(function () { job.target.removeAttribute('data-xsx-ok'); }, 0);
        } else {
          var a = el('a');
          a.href = job.target.href;
          if (job.target.hasAttribute('download')) a.setAttribute('download', job.target.getAttribute('download') || '');
          a.setAttribute('data-xsx-ok', '1');
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
        toast('İndirme başladı · “Kuruluma devam et” düğmesi hazır');
        window.setTimeout(function () { showSetupModal(job.kind, job.platform); }, 220);
      })
    ]);
  }

  function versionCards() {
    var grid = el('div', 'xsx-version-grid');
    [
      { v: '1.0', file: 'surum/1-0.html', name: '1.0 · Terminal', note: 'Klasik terminal · hafıza yok · kısa yanıtlar' },
      { v: '3.1', file: 'surum/3-1.html', name: '3.1 · Nova', note: 'AI video · VR sineması · Meta oyunları' }
    ].forEach(function (item) {
      var card = el('a', 'xsx-version-card');
      card.href = href(item.file);
      card.appendChild(el('strong', '', item.name));
      card.appendChild(el('small', '', item.note));
      grid.appendChild(card);
    });
    return grid;
  }

  function showSetupModal(kind, key) {
    var chosen = PLATFORMS[key] ? key : (platform || detect() || 'windows');
    var body = el('div', 'xsx-postdownload');
    body.appendChild(el('p', '', 'İndirme tamamlandı. Önce 1.0 veya 3.1 ekranını seç; istersen sürüm seçiciden bütün sürümlere geçebilirsin.'));
    body.appendChild(versionCards());
    body.appendChild(stepsNode(chosen, kind === 'pwa'
      ? 'Tarayıcı uygulaması zaten açık; ana ekrana eklemeyi şu adımlarla bitirebilirsin.'
      : 'Cihazına göre kurulumu bitirmek için şu adımları izle.'));
    modal('İNDİRİLDİ · 1.0 / 3.1', 'Kuruluma devam et', body, [
      button('Vazgeç', false, closeModal),
      button('BASLAT’ı aç', true, function () { closeModal(); window.location.href = href('BASLAT.html'); })
    ]);
  }

  function toast(message) {
    ui.toast.textContent = message;
    ui.toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { ui.toast.hidden = true; }, 4200);
  }

  function updateStatus() {
    if (!ui.status) return;
    if (installed) {
      ui.statusLabel.textContent = 'Kurulu uygulamayı aç';
      ui.status.hidden = false;
      return;
    }
    if (get(K_DOWNLOADED) === '1') {
      ui.statusLabel.textContent = 'İndirildi · Kuruluma devam et';
      ui.status.hidden = false;
    } else {
      ui.status.hidden = true;
    }
  }

  document.addEventListener('click', function (event) {
    var node = event.target && event.target.nodeType === 1 ? event.target : (event.target && event.target.parentElement);
    if (!node || !node.closest) return;

    var a = node.closest('a[download]');
    if (a && a.getAttribute('data-xsx-ok') === '1') return;
    if (a && !installed) {
      event.preventDefault();
      event.stopPropagation();
      confirmDownload(a, 'download');
      return;
    }

    var b = node.closest('button[data-install]');
    if (b && b.getAttribute('data-xsx-ok') === '1') return;
    if (b) {
      event.preventDefault();
      event.stopImmediatePropagation();
      confirmDownload(b, 'pwa');
    }
  }, true);

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (ui.modalHost && ui.modalHost.firstChild) {
      closeModal();
    } else if (ui.chooser && !ui.chooser.hidden) {
      set(K_SKIP_CHOOSER, '1');
      ui.chooser.hidden = true;
    }
  });

  function boot() {
    try {
      buildUI();
      if (!get(K_PLATFORM) && !get(K_SKIP_CHOOSER)) showPlatformModal();
    } catch (e) { /* Onboarding arayüzü ana uygulamayı engellemez. */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
