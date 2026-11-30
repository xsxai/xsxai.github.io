/* XSX AI V2.1 — video stüdyo */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var busy = false;
  var urls = [];
  var style = 'cinematic';
  var camera = 'orbit';
  var ratio = '16:9';
  var duration = 3;
  var quality = '720p';
  var sound = true;
  var dimension = '3d';
  var activeTask = null;

  var STYLE_ORDER = ['anime', 'minecraft', 'battle', 'cinematic', 'neon', 'trailer', 'cartoon', 'noir'];
  var CAMERA_ORDER = ['auto', 'orbit', 'dolly', 'aerial', 'handheld', 'lock'];
  var DIMENSION_ORDER = ['2d', '3d', '4d'];

  function releaseUrls() {
    urls.forEach(function (url) { try { URL.revokeObjectURL(url); } catch (e) { /* yoksay */ } });
    urls = [];
  }

  function autonomyOn() {
    return XSX.settings.autonomy !== false;
  }

  function chips(attr, values, current) {
    return values.map(function (pair) {
      var value = pair[0];
      var label = pair[1];
      var hint = pair[2] ? ' title="' + u.escapeHTML(pair[2]) + '"' : '';
      return '<button type="button" class="vs-chip' + (value === current ? ' is-on' : '') + '" data-' + attr + '="' + value + '"' + hint + '>' + label + '</button>';
    }).join('');
  }

  function formHTML() {
    return '<div class="vs-panel vd-panel">' +
      '<div class="field"><label class="label" for="vd-prompt">Sahne istemi</label>' +
        '<textarea class="input vs-prompt" id="vd-prompt" data-role="prompt" maxlength="1200" placeholder="Örn: Neon şehirde kılıçlı iki dövüşçü çatıda kapışıyor, kamera etraflarında dönüyor, kıvılcımlar uçuşuyor"></textarea></div>' +
      '<div><div class="vd-head"><span class="label">Stil</span><div class="vs-chips" data-role="dimensions">' +
        chips('dimension', DIMENSION_ORDER.map(function (key) {
          var dim = XSX.videos.dimensions[key];
          return [key, dim.label, dim.hint];
        }), dimension) + '</div></div>' +
        '<div class="vs-chips" data-role="styles">' +
        chips('style', STYLE_ORDER.map(function (key) { return [key, XSX.videos.styles[key].label]; }), style) + '</div></div>' +
      '<div><span class="label">Kamera</span><div class="vs-chips" data-role="cameras">' +
        chips('camera', CAMERA_ORDER.map(function (key) { return [key, XSX.videos.cameras[key].label]; }), camera) + '</div></div>' +
      '<div class="vd-split">' +
        '<div><span class="label">Oran</span><div class="vs-chips" data-role="ratios">' +
          chips('ratio', [['16:9', '16:9'], ['9:16', '9:16'], ['1:1', '1:1']], ratio) + '</div></div>' +
        '<div><span class="label">Süre</span><div class="vs-chips" data-role="durations">' +
          chips('duration', [['3', '3 sn'], ['4', '4 sn'], ['6', '6 sn'], ['8', '8 sn'], ['10', '10 sn'], ['12', '12 sn'], ['15', '15 sn'], ['30', '30 sn · 2 bölüm'], ['60', '60 sn · 4 bölüm'], ['120', '2 dk · 8 bölüm'], ['240', '4 dk · 16 bölüm']], String(duration)) + '</div></div>' +
      '</div>' +
      '<div class="vd-split">' +
        '<div><span class="label">Çözünürlük</span><div class="vs-chips" data-role="qualities">' +
          chips('quality', [['360p', '360p'], ['720p', '720p'], ['1080p', '1080p'], ['4k', '4K']], quality) + '</div></div>' +
        '<div><span class="label">Yerel ses</span><div class="vs-chips" data-role="sounds">' +
          chips('sound', [['on', 'Müzik + efekt'], ['off', 'Sessiz']], sound ? 'on' : 'off') + '</div></div>' +
      '</div>' +
      '<div class="field"><label class="label" for="vd-avoid">Kaçınılacaklar (isteğe bağlı)</label>' +
        '<input class="input" id="vd-avoid" data-role="avoid" type="text" maxlength="200" placeholder="örn. kan, şiddet, yazı, filigran" /></div>' +
      '<div class="field"><label class="label"><input type="checkbox" data-role="add-logo" /> Logo ekle (varsayılan kapalı; alt/üst logo otomatik eklenmez)</label>' +
        '<div class="vd-split"><div><span class="label">Logo metni</span><input class="input" data-role="logo-text" type="text" maxlength="40" value="XSX AI" /></div>' +
        '<div><span class="label">Logo konumu</span><div class="vs-chips" data-role="logo-positions">' +
          chips('logo-position', [['top-left', 'Sol üst'], ['top-right', 'Sağ üst'], ['bottom-left', 'Sol alt'], ['bottom-right', 'Sağ alt']], 'top-right') +
        '</div></div></div></div>' +
      '<div class="vs-row">' +
        '<button type="button" class="btn btn-primary" data-role="gen-local">' + XSX.icon('game') + '<span>Ücretsiz video (3 sn)</span></button>' +
        '<button type="button" class="btn btn-ghost" data-role="gen-ai">' + XSX.icon('sparkles') + '<span>AI video (Gemini Omni)</span></button>' +
      '</div>' +
      '<div class="vd-progress" data-role="progress" hidden>' +
        '<div class="vd-bar"><span></span></div>' +
        '<div class="vd-progress-row"><p data-role="status">Video isteği başlatılıyor…</p>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-role="cancel">İptal</button></div>' +
      '</div>' +
      '<p class="vs-note" data-role="key-note"></p>' +
      '<p class="vs-note"><strong>Ücretsiz video:</strong> 3 saniyelik, sesli, 720p klip cihazda üretilir; anahtar, internet ve kota gerekmez — sınırsız. Sahne gerçek Three.js 3D motorunda render edilir (4D\'de kamera geçişi ve boyut tüneli). Müzik ve efektler cihazda sentezlenir; AI değildir. <strong>AI video (Gemini Omni)</strong> ise 3–15 sn üretir ama ayrı ve çoğu zaman ücretli kotadan harcar; ücretsiz anahtarda 429 dönebilir. AI kotası dolarsa otomatik olarak ücretsiz 3 sn klibe düşülür.</p>' +
      '<p class="vs-note"><strong>Uzun film (3.1):</strong> 30/60/120/240 sn seçenekleri Gemini Omni bölümlerini 15’er saniyede üretir ve tek filmde gerçek zamanlı birleştirir; 4 dakikalık film yaklaşık 4 dakika kayıt sürer. Çözünürlük seçimi yerel klibin çizim kalitesini ve bit hızını da belirler.</p>' +
      '</div>';
  }

  function cardHTML(row) {
    var dimLabel = row.dimension === '4d' ? '4D' : (row.dimension === '3d' ? '3D' : '2D');
    var source = row.source === 'local' ? 'Ücretsiz • Yerel ' + dimLabel : 'AI • ' + (row.model || 'Gemini Omni');
    var dimTag = row.source !== 'local' && row.dimension && row.dimension !== '2d' ? ' • ' + dimLabel + ' isteği' : '';
    return '<article class="vd-card" data-id="' + u.escapeHTML(row.id) + '">' +
      '<div class="vd-thumb">' +
        '<video src="' + row.url + '"' + (row.poster ? ' poster="' + row.poster + '"' : '') + ' controls preload="metadata" playsinline></video>' +
        '<span class="vd-badge' + (row.source === 'local' ? ' is-local' : '') + '">' + u.escapeHTML(source) + '</span>' +
      '</div>' +
      '<div class="vd-card-body">' +
        '<p>' + u.escapeHTML(row.prompt || 'Video') + '</p>' +
        '<div class="vd-card-meta"><span>' + u.escapeHTML(row.ratio) + ' • ' + u.escapeHTML(row.duration + ' sn') +
          u.escapeHTML(dimTag) + ' • ' + u.escapeHTML(new Date(row.createdAt).toLocaleDateString('tr-TR')) + '</span></div>' +
      '</div>' +
      '<div class="vd-card-actions">' +
        '<button type="button" data-act="download">' + XSX.icon('download') + '<span>İndir</span></button>' +
        '<button type="button" class="is-danger" data-act="delete">' + XSX.icon('trash') + '<span>Sil</span></button>' +
      '</div>' +
    '</article>';
  }

  function bindForm() {
    refs.prompt = el.querySelector('[data-role="prompt"]');
    refs.avoid = el.querySelector('[data-role="avoid"]');
    refs.addLogo = el.querySelector('[data-role="add-logo"]');
    refs.logoText = el.querySelector('[data-role="logo-text"]');
    refs.aiBtn = el.querySelector('[data-role="gen-ai"]');
    refs.localBtn = el.querySelector('[data-role="gen-local"]');
    refs.gallery = el.querySelector('[data-role="gallery"]');
    refs.count = el.querySelector('[data-role="count"]');
    refs.keyNote = el.querySelector('[data-role="key-note"]');
    refs.progress = el.querySelector('[data-role="progress"]');
    refs.status = el.querySelector('[data-role="status"]');
    refs.cancel = el.querySelector('[data-role="cancel"]');
    refs.empty = el.querySelector('[data-role="empty"]');

    el.querySelectorAll('[data-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        style = btn.getAttribute('data-style');
        el.querySelectorAll('[data-style]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-dimension]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        dimension = btn.getAttribute('data-dimension');
        el.querySelectorAll('[data-dimension]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-camera]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        camera = btn.getAttribute('data-camera');
        el.querySelectorAll('[data-camera]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-ratio]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ratio = btn.getAttribute('data-ratio');
        el.querySelectorAll('[data-ratio]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-duration]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        duration = Number(btn.getAttribute('data-duration')) || 4;
        el.querySelectorAll('[data-duration]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-quality]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        quality = btn.getAttribute('data-quality');
        el.querySelectorAll('[data-quality]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-logo-position]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        el.querySelectorAll('[data-logo-position]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    el.querySelectorAll('[data-sound]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sound = btn.getAttribute('data-sound') !== 'off';
        el.querySelectorAll('[data-sound]').forEach(function (node) { node.classList.toggle('is-on', node === btn); });
      });
    });
    refs.aiBtn.addEventListener('click', function () { generate('ai'); });
    refs.localBtn.addEventListener('click', function () { generate('local'); });
    if (refs.cancel) {
      refs.cancel.addEventListener('click', function () {
        if (activeTask && activeTask.cancel) activeTask.cancel();
        if (refs.status) refs.status.textContent = 'İptal isteniyor… yoklama duracak.';
      });
    }
    paintKeyNote();
  }

  function paintKeyNote() {
    if (!refs.keyNote) return;
    var ready = !!XSX.ai.keyFor('google');
    var info = XSX.ai.providerInfo();
    refs.keyNote.textContent = ready
      ? 'Gemini AI video bağlı • Ücretsiz 3 sn video her zaman çalışır; Omni ayrı ve genellikle ücretli kotadan.'
      : 'AI video yalnızca Gemini ile üretilir; OpenAI video API’si kapalı. Ücretsiz 3 sn video anahtarsız çalışır. Gemini için Ayarlar > API bölümüne bak.' +
        (info.id === 'openai' ? ' Aktif sağlayıcın OpenAI; video için ayrı Gemini anahtarı saklanabilir.' : '');
    refs.keyNote.classList.toggle('is-warn', !ready);
  }

  function addLogoValue() { return !!(refs.addLogo && refs.addLogo.checked); }
  function logoTextValue() { return refs.logoText ? String(refs.logoText.value || 'XSX AI').trim().slice(0, 40) || 'XSX AI' : 'XSX AI'; }
  function logoPositionValue() {
    var active = el.querySelector('[data-logo-position].is-on');
    return active ? active.getAttribute('data-logo-position') : 'top-right';
  }

  function setBusy(on, kind) {
    busy = on;
    [refs.aiBtn, refs.localBtn].forEach(function (btn) {
      if (!btn) return;
      btn.disabled = on;
    });
    if (refs.aiBtn) refs.aiBtn.innerHTML = on && kind === 'ai' ? '<span class="spinner"></span><span>Omni üretiyor…</span>' : XSX.icon('sparkles') + '<span>AI video (Gemini Omni)</span>';
    if (refs.localBtn) refs.localBtn.innerHTML = on && kind === 'local' ? '<span class="spinner"></span><span>3 sn kaydediliyor…</span>' : XSX.icon('game') + '<span>Ücretsiz video (3 sn)</span>';
    if (refs.progress) refs.progress.hidden = !on;
    if (refs.cancel) refs.cancel.hidden = !(on && kind === 'ai');
    if (on && refs.status) refs.status.textContent = kind === 'ai' ? 'Video isteği başlatılıyor…' : 'Ücretsiz 3 sn klip render ediliyor, müzik sentezleniyor…';
  }

  function generate(kind) {
    if (busy) return;
    var prompt = String(refs.prompt.value || '').trim();
    if (!prompt) {
      refs.prompt.focus();
      XSX.notify.warn('Önce bir sahne istemi yaz.');
      return;
    }
    var avoid = String(refs.avoid.value || '').trim();
    var useRatio = ratio;
    if (kind === 'ai' && ratio === '1:1') {
      useRatio = '16:9';
      XSX.notify.info('Omni 1:1 üretmez; bu klip 16:9 olarak üretiliyor.');
    }
    setBusy(true, kind);
    var task = kind === 'ai'
      ? XSX.videos.generateAI({
          prompt: prompt, avoid: avoid, style: style, camera: camera, dimension: dimension, ratio: useRatio,
          duration: duration, quality: quality, addLogo: addLogoValue(), logoText: logoTextValue(), logoPosition: logoPositionValue(),
          onProgress: function (text) { if (refs.status) refs.status.textContent = text; }
        })
      : XSX.videos.generateLocal({ prompt: prompt, style: style, camera: camera, dimension: dimension, ratio: useRatio, duration: 3, sound: sound, quality: quality, addLogo: addLogoValue(), logoText: logoTextValue(), logoPosition: logoPositionValue() });
    activeTask = task;
    task.then(function (record) {
      activeTask = null;
      setBusy(false);
      XSX.notify.success(kind === 'ai'
        ? 'AI videosu hazır (' + (record.model || 'Gemini Omni') + ').'
        : 'Ücretsiz 3 sn klip hazır (AI değil).');
    }).catch(function (error) {
      activeTask = null;
      if (error && error.code === 'cancelled') {
        setBusy(false);
        XSX.notify.info('Video üretimi iptal edildi.');
        return;
      }
      if (kind === 'ai') {
        var reason = error && error.code === 'quota' ? 'AI kotası doldu'
          : (error && error.message ? 'AI video üretilemedi: ' + error.message.slice(0, 90) : 'AI video üretilemedi');
        XSX.notify.warn(reason + '; ücretsiz 3 sn klip üretiliyor.');
        setBusy(true, 'local');
        if (refs.status) refs.status.textContent = reason + ' — ücretsiz 3 sn klip render ediliyor…';
        var fallback = XSX.videos.generateLocal({
          prompt: prompt, style: style, camera: camera, dimension: dimension, ratio: useRatio, duration: 3, sound: sound, quality: quality,
          addLogo: addLogoValue(), logoText: logoTextValue(), logoPosition: logoPositionValue()
        });
        activeTask = fallback;
        fallback.then(function () {
          activeTask = null;
          setBusy(false);
          XSX.notify.success('Ücretsiz 3 sn klip hazır (AI değil, kota harcamadı).');
        }).catch(function (localError) {
          activeTask = null;
          setBusy(false);
          XSX.notify.error((localError && localError.message) || 'Ücretsiz klip üretilemedi.');
        });
        return;
      }
      setBusy(false);
      var message = error && error.message ? error.message : 'Video üretilemedi.';
      if (error && error.code === 'quota') XSX.notify.warn(message);
      else XSX.notify.error(message);
    });
  }

  function load() {
    if (!refs.gallery) return;
    releaseUrls();
    XSX.videos.list().then(function (rows) {
      urls = rows.map(function (row) { return row.url; }).filter(Boolean);
      refs.count.textContent = rows.length + ' video';
      refs.empty.hidden = rows.length > 0;
      refs.gallery.innerHTML = rows.map(cardHTML).join('');
      refs.gallery.querySelectorAll('[data-id]').forEach(function (card) {
        var id = card.getAttribute('data-id');
        var row = rows.filter(function (item) { return item.id === id; })[0];
        if (!row) return;
        var download = card.querySelector('[data-act="download"]');
        if (download) {
          download.addEventListener('click', function () {
            var ext = row.mime.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
            var a = document.createElement('a');
            a.href = row.url;
            a.download = 'xsx-video-' + id + '.' + ext;
            document.body.appendChild(a);
            a.click();
            a.remove();
          });
        }
        var del = card.querySelector('[data-act="delete"]');
        if (del) {
          del.addEventListener('click', function () {
            var run = function () {
              XSX.videos.remove(id).then(function () {
                XSX.notify.info('Video silindi.');
              }).catch(function (error) { XSX.notify.error(error.message || 'Video silinemedi.'); });
            };
            if (autonomyOn()) run();
            else XSX.confirm({ title: 'Video silinsin mi?', message: 'Bu video galeriden kaldırılacak.', detail: 'İşlem geri alınamaz.', confirmLabel: 'Sil', danger: true }).then(function (ok) { if (ok) run(); });
          });
        }
      });
    }).catch(function (error) {
      XSX.notify.error(error.message || 'Video galerisi okunamadı.');
    });
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head"><div><span class="eyebrow">VİDEO STÜDYO</span><h2>Sahneyi hareket ettir.</h2>' +
        '<p><strong>Ücretsiz 3 saniyelik videolar:</strong> anahtar yok, kota yok, internet yok — 3D sahneler ve müzik cihazda üretilir. AI video (Gemini Omni) istersen 3–15 saniyelik sesli klipler de üretir. 3D gerçek derinlik, 4D hareketli kamera ve boyut geçişleri ekler. Videolar bu cihazda saklanır, hiçbir yere yüklenmez.</p></div>' +
        '<div class="page-actions"><span class="vd-progress-mini" data-role="mini" hidden><span class="spinner"></span><span>Omni</span></span></div>' +
      '</div>' +
      '<div class="vs-layout vd-layout">' + formHTML() +
        '<section>' +
          '<div class="vs-gallery-head"><h3>Video galerisi</h3><span class="vs-note" data-role="count">0 video</span></div>' +
          '<div class="vs-empty" data-role="empty"><div><span class="ui-icon">' + XSX.icon('game') + '</span><div>Galeri boş. İlk sahneni üret.</div></div></div>' +
          '<div class="vd-grid" data-role="gallery"></div>' +
        '</section>' +
      '</div>';
    bindForm();
    load();
    XSX.bus.on('settings:changed', paintKeyNote);
    XSX.bus.on('videos:changed', function () { if (el && el.classList.contains('is-active')) load(); });
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.video = {
    key: 'video',
    title: 'Video Stüdyo',
    subtitle: 'Omni AI video ve 3D/4D yerel sahneler',
    icon: 'game',
    group: 'ÜRETİM',
    order: 3.7,
    mount: mount,
    onShow: function (params) {
      paintKeyNote();
      if (refs.gallery) load();
      if (!params || !params.prompt) return;
      if (params.style && XSX.videos.styles[params.style]) {
        style = params.style;
        el.querySelectorAll('[data-style]').forEach(function (node) {
          node.classList.toggle('is-on', node.getAttribute('data-style') === style);
        });
      }
      if (params.dimension && XSX.videos.dimensions[params.dimension]) {
        dimension = params.dimension;
        el.querySelectorAll('[data-dimension]').forEach(function (node) {
          node.classList.toggle('is-on', node.getAttribute('data-dimension') === dimension);
        });
      }
      if (params.camera && XSX.videos.cameras[params.camera]) {
        camera = params.camera;
        el.querySelectorAll('[data-camera]').forEach(function (node) {
          node.classList.toggle('is-on', node.getAttribute('data-camera') === camera);
        });
      }
      if (params.ratio) {
        ratio = params.ratio === '9:16' ? '9:16' : (params.ratio === '1:1' ? '1:1' : '16:9');
        el.querySelectorAll('[data-ratio]').forEach(function (node) {
          node.classList.toggle('is-on', node.getAttribute('data-ratio') === ratio);
        });
      }
      if (params.duration) {
        duration = Math.max(3, Math.min(240, Number(params.duration) || 4));
        el.querySelectorAll('[data-duration]').forEach(function (node) {
          node.classList.toggle('is-on', Number(node.getAttribute('data-duration')) === duration);
        });
      }
      if (refs.prompt) refs.prompt.value = String(params.prompt).slice(0, 1200);
      if (params.auto) generate(params.kind === 'local' ? 'local' : 'ai');
    }
  };
})(window.XSX = window.XSX || {});
