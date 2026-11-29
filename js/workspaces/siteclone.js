/* XSX AI — Site Klonla: benzer yapıda, özgün tasarım */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var state = { code: '', source: null, brief: '', projectId: null, projectName: '', busy: false };

  var BOOT = '<script>(function(){' +
    'try{var mem={};var shim={getItem:function(k){return Object.prototype.hasOwnProperty.call(mem,String(k))?mem[String(k)]:null;},setItem:function(k,v){mem[String(k)]=String(v);},removeItem:function(k){delete mem[String(k)];},clear:function(){mem={};},key:function(i){return Object.keys(mem)[i]||null;},get length(){return Object.keys(mem).length;}};' +
    'Object.defineProperty(window,"localStorage",{value:shim,configurable:true});Object.defineProperty(window,"sessionStorage",{value:shim,configurable:true});}catch(e){}' +
    'window.addEventListener("error",function(e){try{parent.postMessage({__xsxSite:true,type:"error",message:String(e.message||"Sayfa hatası")},"*");}catch(x){}});' +
  '<\/script>';

  function fullDoc(code) {
    var value = String(code || '').trim();
    if (/<html[\s>]/i.test(value)) {
      if (/<head[\s>]/i.test(value)) return value.replace(/<head([^>]*)>/i, '<head$1>' + BOOT);
      return value;
    }
    return '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />' + BOOT + '</head><body>' + value + '</body></html>';
  }

  function status(text, tone) {
    if (!refs.status) return;
    refs.status.textContent = text || '';
    refs.status.classList.toggle('is-error', tone === 'error');
  }

  function setChip(text) {
    if (refs.chip) refs.chip.textContent = text;
  }

  function updateApiNotice() {
    if (!refs.notice) return;
    var ready = XSX.ai.isReady();
    refs.notice.hidden = ready;
    if (!ready) {
      refs.notice.innerHTML = XSX.icon('key') +
        '<div><strong>Yeniden tasarım için Gemini veya OpenAI anahtarı gerekli</strong><p>Siteyi okumak anahtarsız çalışır; yeni tasarımı üretmek için Ayarlar > Yapay Zekâ bölümünden Gemini veya OpenAI anahtarını ekle.</p></div>';
    }
    if (refs.generate) refs.generate.disabled = !ready || !state.source || state.busy;
  }

  function renderSummary(source) {
    if (!refs.summary) return;
    if (!source) {
      refs.summary.hidden = true;
      refs.summary.innerHTML = '';
      return;
    }
    refs.summary.hidden = false;
    refs.summary.innerHTML =
      '<div class="sc-summary-head"><strong>' + u.escapeHTML(source.title || source.host || 'Site') + '</strong><span>' + u.escapeHTML(source.host || '') + '</span></div>' +
      (source.description ? '<p class="sc-desc">' + u.escapeHTML(source.description) + '</p>' : '') +
      '<div class="sc-chips">' +
        '<span class="vp-chip"><strong>' + source.headings.length + '</strong> başlık</span>' +
        '<span class="vp-chip"><strong>' + source.nav.length + '</strong> menü</span>' +
        '<span class="vp-chip"><strong>' + source.paragraphs.length + '</strong> metin</span>' +
        '<span class="vp-chip"><strong>' + source.actions.length + '</strong> eylem</span>' +
      '</div>' +
      (source.headings.length ? '<ul class="sc-list">' + source.headings.slice(0, 8).map(function (item) {
        return '<li>' + u.escapeHTML(item) + '</li>';
      }).join('') + '</ul>' : '') +
      '<p class="hint">Yalnızca yapı ve anlam özeti kullanılır; marka adı, metin, görsel ve renkler kopyalanmaz.</p>';
  }

  function renderPreview() {
    if (!refs.frame) return;
    if (!state.code) {
      refs.frame.removeAttribute('srcdoc');
      refs.frame.srcdoc = '<!DOCTYPE html><html lang="tr"><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#070d16;color:#8ea3b8;font:14px system-ui;text-align:center;padding:24px">Yeni tasarım burada görünecek.<br />Bir site adresi oku ve “Yeniden tasarla”ya bas.</body></html>';
      if (refs.size) refs.size.textContent = '0 KB';
      return;
    }
    refs.frame.srcdoc = fullDoc(state.code);
    if (refs.size) refs.size.textContent = Math.round(state.code.length / 1024 * 10) / 10 + ' KB';
    if (refs.codeInfo) refs.codeInfo.textContent = 'Yeni tasarım hazır · ' + Math.round(state.code.length / 1024 * 10) / 10 + ' KB';
  }

  function readSite(urlOverride) {
    if (state.busy) return;
    var url = XSX.normalizeSiteUrl(urlOverride || (refs.url && refs.url.value) || '');
    if (!url) {
      status('Geçerli bir site adresi gir. Örnek: https://example.com', 'error');
      if (refs.url) refs.url.focus();
      return;
    }
    if (refs.url) refs.url.value = url;
    state.busy = true;
    setChip('Okunuyor…');
    status('Site okunuyor; sayfa yapısı ve içerik özeti çıkarılıyor…');
    if (refs.read) refs.read.disabled = true;
    if (refs.generate) refs.generate.disabled = true;
    Promise.resolve().then(function () {
      return XSX.siteFetch(url);
    }).then(function (result) {
      var source = XSX.siteExtract(result.text, result.url || url);
      state.source = source;
      state.brief = XSX.siteBrief(source);
      renderSummary(source);
      setChip('Okundu');
      status('Site okundu: “' + (source.title || source.host) + '”. Şimdi “Yeniden tasarla” ile aynı işi gören, görsel olarak farklı bir site üret.');
      if (source.title) state.projectName = source.title.slice(0, 60);
      XSX.notify.success('Site okundu; yapı özeti hazır.');
    }).catch(function (error) {
      state.source = null;
      state.brief = '';
      renderSummary(null);
      setChip('Hata');
      status((error && error.message) || 'Site okunamadı.', 'error');
      XSX.notify.warn((error && error.message) || 'Site okunamadı.');
    }).then(function () {
      state.busy = false;
      if (refs.read) refs.read.disabled = false;
      updateApiNotice();
    });
  }

  function generate() {
    if (state.busy) return;
    if (!state.source) {
      status('Önce bir site adresi oku.', 'error');
      return;
    }
    if (!XSX.ai.isReady()) {
      status('Yeniden tasarım için Ayarlar’dan Gemini veya OpenAI anahtarı eklemelisin.', 'error');
      return;
    }
    state.busy = true;
    if (refs.generate) refs.generate.disabled = true;
    setChip('Tasarlıyor…');
    status('Seçili AI sağlayıcısı yapıyı koruyup görsel kimliği tamamen farklı bir site tasarlıyor…');
    XSX.ai.generateSiteClone(state.brief).then(function (code) {
      var clean = String(code || '').trim();
      if (!/<(html|body|main|section|div)[\s>]/i.test(clean)) throw new Error('Model geçerli bir HTML üretmedi. Tekrar dene.');
      if (!/<\/html>\s*$/i.test(clean)) throw new Error('Model site kodunu yarıda bıraktı. “Yeniden tasarla” ile tekrar dene.');
      state.code = clean;
      renderPreview();
      setChip('Hazır');
      status('Yeni tasarım hazır. Önizlemeyi incele; beğenmezsen tekrar üret, beğenirsen kaydet veya indir.');
      XSX.notify.success('Site tasarımı üretildi.');
    }).catch(function (error) {
      setChip('Hata');
      status((error && error.message) || 'Site tasarımı üretilemedi.', 'error');
      XSX.notify.warn((error && error.message) || 'Site tasarımı üretilemedi.');
    }).then(function () {
      state.busy = false;
      if (refs.generate) refs.generate.disabled = false;
      updateApiNotice();
    });
  }

  function slug() {
    var value = u.fold(state.projectName || 'site-tasarimi');
    value = value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return value || 'site-tasarimi';
  }

  function download() {
    if (!state.code) { XSX.notify.warn('Önce bir site tasarımı üret.'); return; }
    u.downloadText(slug() + '.html', state.code);
    XSX.notify.success('Site HTML dosyası indirildi.');
  }

  function openTab() {
    if (!state.code) { XSX.notify.warn('Önce bir site tasarımı üret.'); return; }
    var blob;
    try { blob = new Blob([fullDoc(state.code)], { type: 'text/html' }); }
    catch (e) { XSX.notify.error('Yeni sekme açılamadı.'); return; }
    var url = URL.createObjectURL(blob);
    var win = window.open(url, '_blank');
    if (!win) {
      XSX.notify.warn('Açılır pencere engellendi. Dosyayı indirip tarayıcıda açabilirsin.');
      URL.revokeObjectURL(url);
      return;
    }
    try { win.opener = null; } catch (e) { /* yoksay */ }
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function saveProject() {
    if (!state.code) { XSX.notify.warn('Önce bir site tasarımı üret.'); return; }
    var name = state.projectName || 'Site Tasarımı';
    XSX.modal({
      title: 'Site tasarımını kaydet',
      subtitle: 'Proje listende Site Tasarımı olarak görünür.',
      size: 'sm',
      body: '<div class="field"><label class="label" for="sc-project-name">Proje adı</label><input class="input" id="sc-project-name" data-role="sc-project-name" maxlength="70" value="' + u.escapeHTML(name) + '" /></div><p class="hint">Kaynak adres ve üretilen HTML bu cihazda saklanır.</p>',
      actions: [
        { label: 'Vazgeç', variant: 'ghost' },
        {
          id: 'sc-save-confirm',
          label: 'Kaydet',
          variant: 'primary',
          close: false,
          onClick: function (ctx) {
            var input = ctx.dialog.querySelector('[data-role="sc-project-name"]');
            var clean = String(input && input.value || '').trim().slice(0, 70);
            if (!clean) { if (input) input.focus(); return false; }
            state.projectName = clean;
            try {
              var project;
              var data = {
                code: state.code,
                sourceUrl: state.source ? state.source.url : '',
                brief: state.brief
              };
              if (state.projectId) project = XSX.projects.update(state.projectId, { name: clean, data: data });
              else project = XSX.projects.create({ name: clean, type: 'site', data: data });
              state.projectId = project.id;
              XSX.notify.success('Site tasarımı kaydedildi: ' + project.name);
              ctx.close();
            } catch (error) {
              XSX.notify.error(error.message || 'Proje kaydedilemedi.');
            }
            return false;
          }
        }
      ]
    });
  }

  function toggleFull() {
    if (!refs.previewCard) return;
    var on = refs.previewCard.classList.toggle('is-full');
    if (refs.full) {
      refs.full.innerHTML = XSX.icon(on ? 'collapse' : 'expand') + '<span>' + (on ? 'Küçült' : 'Büyüt') + '</span>';
    }
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">SİTE KLONLA</span>' +
          '<h2>Aynı işi görsün, aynı görünmesin.</h2>' +
          '<p>Bir site adresi yapıştır; sayfanın bölüm akışını ve amacını çıkarıp marka, metin, renk ve görsellerden bağımsız özgün bir tasarım üretir. Kaynak sayfa kopyalanmaz.</p>' +
        '</div>' +
        '<div class="page-actions"><span class="mode-chip" data-role="sc-chip">URL bekliyor</span></div>' +
      '</div>' +
      '<div class="notice" data-role="sc-notice" hidden></div>' +
      '<div class="siteclone-grid">' +
        '<section class="card sc-source">' +
          '<div class="card-head"><h3>Kaynak site</h3><span class="count-pill">HTML okuma</span></div>' +
          '<div class="card-pad">' +
            '<div class="field"><label class="label" for="sc-url">Site adresi</label><input class="input" id="sc-url" data-role="sc-url" maxlength="400" placeholder="https://example.com" inputmode="url" /></div>' +
            '<div class="sc-source-actions">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="sc-read">' + XSX.icon('globe') + '<span>Siteyi oku</span></button>' +
              '<button type="button" class="btn btn-primary btn-sm" data-role="sc-generate" disabled>' + XSX.icon('sparkles') + '<span>Yeniden tasarla</span></button>' +
            '</div>' +
            '<p class="hint" data-role="sc-status">Siteyi okumak için adresi gir. Yerel ağ adresleri okunmaz.</p>' +
            '<div class="sc-summary" data-role="sc-summary" hidden></div>' +
            '<div class="notice notice-safe">' + XSX.icon('shield') + '<div><strong>Kopya değil, ilham</strong><p>Yalnızca sayfa yapısı ve içerik özeti çıkarılır. Marka adı, logo, özgün metin ve görseller istenmez; yeni marka ve metinler üretilir. Site okuma masaüstü uygulamasında güvenli ağ köprüsüyle yapılır.</p></div></div>' +
          '</div>' +
        '</section>' +
        '<section class="card sc-preview" data-role="sc-preview-card">' +
          '<div class="card-head"><h3>Yeni tasarım</h3><span class="count-pill" data-role="sc-size">0 KB</span></div>' +
          '<div class="card-pad sc-preview-body">' +
            '<iframe data-role="sc-frame" title="Yeni site önizlemesi" sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"></iframe>' +
            '<div class="sc-actions">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="sc-download">' + XSX.icon('download') + '<span>HTML indir</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="sc-newtab">' + XSX.icon('external') + '<span>Yeni sekme</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="sc-save">' + XSX.icon('save') + '<span>Kaydet</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="sc-full">' + XSX.icon('expand') + '<span>Büyüt</span></button>' +
            '</div>' +
            '<p class="hint" data-role="sc-code-info">Yeni tasarım burada görünecek.</p>' +
          '</div>' +
        '</section>' +
      '</div>';

    refs.chip = el.querySelector('[data-role="sc-chip"]');
    refs.notice = el.querySelector('[data-role="sc-notice"]');
    refs.url = el.querySelector('[data-role="sc-url"]');
    refs.read = el.querySelector('[data-role="sc-read"]');
    refs.generate = el.querySelector('[data-role="sc-generate"]');
    refs.status = el.querySelector('[data-role="sc-status"]');
    refs.summary = el.querySelector('[data-role="sc-summary"]');
    refs.frame = el.querySelector('[data-role="sc-frame"]');
    refs.size = el.querySelector('[data-role="sc-size"]');
    refs.codeInfo = el.querySelector('[data-role="sc-code-info"]');
    refs.previewCard = el.querySelector('[data-role="sc-preview-card"]');
    refs.full = el.querySelector('[data-role="sc-full"]');

    refs.read.addEventListener('click', function () { readSite(); });
    if (refs.url) refs.url.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); readSite(); }
    });
    refs.generate.addEventListener('click', generate);
    el.querySelector('[data-role="sc-download"]').addEventListener('click', download);
    el.querySelector('[data-role="sc-newtab"]').addEventListener('click', openTab);
    el.querySelector('[data-role="sc-save"]').addEventListener('click', saveProject);
    if (refs.full) refs.full.addEventListener('click', toggleFull);

    window.addEventListener('message', function (event) {
      var data = event.data;
      if (!data || !data.__xsxSite) return;
      if (data.type === 'error') {
        status('Önizlemede sayfa hatası: ' + String(data.message || '').slice(0, 180), 'error');
      }
    });

    XSX.bus.on('ai:status', updateApiNotice);
    renderPreview();
    updateApiNotice();
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.siteclone = {
    key: 'siteclone',
    title: 'Site Klonla',
    subtitle: 'Site yapısından özgün tasarım',
    icon: 'globe',
    group: 'ÜRETİM',
    order: 4.5,
    mount: mount,
    onShow: function (params) {
      updateApiNotice();
      if (!params) return;
      if (params.projectId) {
        var project = XSX.projects.get(params.projectId);
        if (project && project.data && project.data.code) {
          state.projectId = project.id;
          state.projectName = project.name;
          state.code = project.data.code;
          state.brief = project.data.brief || '';
          if (refs.url && project.data.sourceUrl) refs.url.value = project.data.sourceUrl;
          renderPreview();
          setChip('Proje');
          status('Kayıtlı site tasarımı açıldı: ' + project.name);
        }
        return;
      }
      if (params.url) {
        if (refs.url) refs.url.value = params.url;
        readSite(params.url);
      }
    }
  };
})(window.XSX = window.XSX || {});
