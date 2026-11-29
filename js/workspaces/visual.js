/* XSX AI V2 — görsel stüdyo */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var busy = false;
  var urls = [];
  var style = 'neon';
  var ratio = '1:1';

  var STYLE_LABELS = [
    ['neon', 'Neon'],
    ['cinematic', 'Sinematik'],
    ['3d', '3D'],
    ['minimal', 'Minimal'],
    ['anime', 'Anime'],
    ['product', 'Ürün']
  ];

  function releaseUrls() {
    urls.forEach(function (url) { try { URL.revokeObjectURL(url); } catch (e) { /* yoksay */ } });
    urls = [];
  }

  function autonomyOn() {
    return XSX.settings.autonomy !== false;
  }

  function formHTML() {
    return '<div class="vs-panel">' +
      '<div class="field"><label class="label" for="vs-prompt">İstem</label>' +
        '<textarea class="input vs-prompt" id="vs-prompt" data-role="prompt" maxlength="1200" placeholder="Örn: Neon bir XSX robotu, mor ışıklar, karanlık stüdyo arka planı"></textarea></div>' +
      '<div><span class="label">Stil</span><div class="vs-chips" data-role="styles">' +
        STYLE_LABELS.map(function (pair) {
          return '<button type="button" class="vs-chip' + (pair[0] === style ? ' is-on' : '') + '" data-style="' + pair[0] + '">' + pair[1] + '</button>';
        }).join('') + '</div></div>' +
      '<div><span class="label">Oran</span><div class="vs-chips" data-role="ratios">' +
        ['1:1', '16:9', '9:16', '4:3'].map(function (value) {
          return '<button type="button" class="vs-chip' + (value === ratio ? ' is-on' : '') + '" data-ratio="' + value + '">' + value + '</button>';
        }).join('') + '</div></div>' +
      '<div class="vs-row">' +
        '<button type="button" class="btn btn-primary" data-role="gen-ai">' + XSX.icon('sparkles') + '<span>AI ile üret</span></button>' +
        '<button type="button" class="btn btn-ghost" data-role="gen-local">' + XSX.icon('palette') + '<span>Yerel taslak</span></button>' +
      '</div>' +
      '<p class="vs-note" data-role="key-note"></p>' +
      '<p class="vs-note"><strong>Ücretsiz mod:</strong> Gemini’de ücretsiz görsel kotası kullanılır; OpenAI görsel üretimi ise ücretli kotana tabidir. Kota biterse veya anahtar yokken yerel taslak devreye girer; taslak cihazında çizilir, internet istemez ama AI değildir.</p>' +
      '</div>';
  }

  function cardHTML(row) {
    var source = row.source === 'local' ? 'Yerel taslak' : 'AI • ' + (row.model || 'AI modeli');
    return '<article class="vs-card" data-id="' + u.escapeHTML(row.id) + '">' +
      '<img src="' + row.url + '" alt="' + u.escapeHTML(row.prompt.slice(0, 80)) + '" loading="lazy" />' +
      '<div class="vs-card-body">' +
        '<p>' + u.escapeHTML(row.prompt || 'Görsel') + '</p>' +
        '<div class="vs-card-meta"><span>' + u.escapeHTML(row.ratio) + ' • ' + u.escapeHTML(new Date(row.createdAt).toLocaleDateString('tr-TR')) + '</span>' +
        '<span class="' + (row.source === 'local' ? 'vs-badge-local' : '') + '">' + u.escapeHTML(source) + '</span></div>' +
      '</div>' +
      '<div class="vs-card-actions">' +
        '<button type="button" data-act="download">' + XSX.icon('download') + '<span>İndir</span></button>' +
        '<button type="button" class="is-danger" data-act="delete">' + XSX.icon('trash') + '<span>Sil</span></button>' +
      '</div>' +
    '</article>';
  }

  function bindForm() {
    refs.prompt = el.querySelector('[data-role="prompt"]');
    refs.aiBtn = el.querySelector('[data-role="gen-ai"]');
    refs.localBtn = el.querySelector('[data-role="gen-local"]');
    refs.gallery = el.querySelector('[data-role="gallery"]');
    refs.count = el.querySelector('[data-role="count"]');
    refs.keyNote = el.querySelector('[data-role="key-note"]');
    refs.progress = el.querySelector('[data-role="progress"]');
    refs.empty = el.querySelector('[data-role="empty"]');

    el.querySelectorAll('[data-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        style = btn.getAttribute('data-style');
        el.querySelectorAll('[data-style]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-ratio]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ratio = btn.getAttribute('data-ratio');
        el.querySelectorAll('[data-ratio]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    refs.aiBtn.addEventListener('click', function () { generate('ai'); });
    refs.localBtn.addEventListener('click', function () { generate('local'); });
    paintKeyNote();
  }

  function paintKeyNote() {
    if (!refs.keyNote) return;
    var ready = false;
    try { ready = XSX.ai.isReady(); } catch (e) { ready = false; }
    var info = XSX.ai.providerInfo();
    refs.keyNote.textContent = ready
      ? 'Bağlı: ' + info.label + ' • ' + (info.id === 'openai' ? 'OpenAI görsel kotası ve ücretlendirmesi kullanılır.' : 'Gemini görsel modeli kullanılır.')
      : 'AI görseli için anahtar yok; yerel taslak şimdi çalışır. Ayarlar > API bölümünden anahtar ekleyebilirsin.';
    refs.keyNote.classList.toggle('is-warn', !ready);
  }

  function setBusy(on) {
    busy = on;
    [refs.aiBtn, refs.localBtn].forEach(function (btn) {
      if (!btn) return;
      btn.disabled = on;
    });
    if (refs.aiBtn) refs.aiBtn.innerHTML = on ? '<span class="spinner"></span><span>Üretiliyor…</span>' : XSX.icon('sparkles') + '<span>AI ile üret</span>';
    if (refs.progress) refs.progress.hidden = !on;
  }

  function generate(kind) {
    if (busy) return;
    var prompt = String(refs.prompt.value || '').trim();
    if (!prompt) {
      refs.prompt.focus();
      XSX.notify.warn('Önce bir görsel istemi yaz.');
      return;
    }
    setBusy(true);
    function local(reason) {
      if (reason) XSX.notify.warn(reason);
      return XSX.images.generateLocal({ prompt: prompt, style: style, ratio: ratio }).then(function (record) {
        setBusy(false);
        XSX.notify.success('Ücretsiz yerel taslak oluşturuldu (AI değil).');
        return record;
      });
    }
    if (kind === 'local') {
      local('').catch(function (error) {
        setBusy(false);
        XSX.notify.error(error && error.message ? error.message : 'Görsel üretilemedi.');
      });
      return;
    }
    var aiReady = false;
    try { aiReady = XSX.ai.isReady(); } catch (e) { aiReady = false; }
    if (!aiReady) {
      local('Anahtar yok; AI görseli atlandı, ücretsiz yerel taslak üretiliyor.');
      return;
    }
    XSX.images.generateAI({ prompt: prompt, style: style, ratio: ratio }).then(function (record) {
      setBusy(false);
      XSX.notify.success('AI görseli üretildi (' + (record.model || 'model') + ').');
    }).catch(function (error) {
      var state = error && error.code;
      var reason = state === 'quota'
        ? 'Ücretsiz görsel kotası doldu; ücretli model kullanılmıyor, yerel taslak üretiliyor.'
        : 'AI görseli alınamadı (' + (state || 'hata') + '); ücretsiz yerel taslak üretiliyor.';
      local(reason).catch(function (localError) {
        setBusy(false);
        XSX.notify.error((error && error.message) || (localError && localError.message) || 'Görsel üretilemedi.');
      });
    });
  }

  function load() {
    if (!refs.gallery) return;
    releaseUrls();
    XSX.images.list().then(function (rows) {
      urls = rows.map(function (row) { return row.url; }).filter(Boolean);
      refs.count.textContent = rows.length + ' görsel';
      refs.empty.hidden = rows.length > 0;
      refs.gallery.innerHTML = rows.map(cardHTML).join('');
      refs.gallery.querySelectorAll('[data-id]').forEach(function (card) {
        var id = card.getAttribute('data-id');
        var row = rows.filter(function (item) { return item.id === id; })[0];
        if (!row) return;
        var download = card.querySelector('[data-act="download"]');
        if (download) {
          download.addEventListener('click', function () {
            var a = document.createElement('a');
            a.href = row.url;
            a.download = 'xsx-gorsel-' + id + '.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
          });
        }
        var del = card.querySelector('[data-act="delete"]');
        if (del) {
          del.addEventListener('click', function () {
            var run = function () {
              XSX.images.remove(id).then(function () {
                XSX.notify.info('Görsel silindi.');
              }).catch(function (error) { XSX.notify.error(error.message || 'Görsel silinemedi.'); });
            };
            if (autonomyOn()) run();
            else XSX.confirm({ title: 'Görsel silinsin mi?', message: 'Bu görsel galeriden kaldırılacak.', detail: 'İşlem geri alınamaz.', confirmLabel: 'Sil', danger: true }).then(function (ok) { if (ok) run(); });
          });
        }
      });
    }).catch(function (error) {
      XSX.notify.error(error.message || 'Galeri okunamadı.');
    });
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head"><div><span class="eyebrow">GÖRSEL STÜDYO</span><h2>Kelimeyi görsele çevir.</h2>' +
        '<p>AI görsel üretimi, kota dolduğunda çalışan yerel taslak üreticisi ve cihazda kalan galeri. Görseller yalnızca bu tarayıcıda saklanır.</p></div>' +
        '<div class="page-actions"><span class="vs-progress" data-role="progress" hidden><span class="spinner"></span><span>Model çalışıyor…</span></span></div>' +
      '</div>' +
      '<div class="vs-layout">' + formHTML() +
        '<section>' +
          '<div class="vs-gallery-head"><h3>Galeri</h3><span class="vs-note" data-role="count">0 görsel</span></div>' +
          '<div class="vs-empty" data-role="empty"><div><span class="ui-icon">' + XSX.icon('image') + '</span><div>Galeri boş. İlk görselini üret.</div></div></div>' +
          '<div class="vs-grid" data-role="gallery"></div>' +
        '</section>' +
      '</div>';
    bindForm();
    load();
    XSX.bus.on('settings:changed', paintKeyNote);
    XSX.bus.on('images:changed', function () { if (el && el.classList.contains('is-active')) load(); });
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.visual = {
    key: 'visual',
    title: 'Görsel Stüdyo',
    subtitle: 'AI görsel ve yerel taslak',
    icon: 'image',
    group: 'ÜRETİM',
    order: 3.5,
    fixed: true,
    mount: mount,
    onShow: function (params) {
      paintKeyNote();
      if (refs.gallery) load();
      if (!params || !params.prompt) return;
      if (params.style) {
        style = params.style;
        el.querySelectorAll('[data-style]').forEach(function (node) {
          node.classList.toggle('is-on', node.getAttribute('data-style') === style);
        });
      }
      if (refs.prompt) refs.prompt.value = String(params.prompt).slice(0, 1200);
      if (params.auto) generate(params.kind === 'local' ? 'local' : 'ai');
    }
  };
})(window.XSX = window.XSX || {});
