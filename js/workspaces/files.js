/* XSX AI — Dosyalar (IndexedDB) */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var records = [];
  var query = '';
  var uploading = false;

  var MAX_FILE = 25 * 1024 * 1024;

  function fileIcon(record) {
    if (u.isImageFile(record.name, record.type)) return 'image';
    if (u.isTextFile(record.name, record.type)) return 'files';
    return 'folder';
  }

  function projectName(id) {
    if (!id) return '';
    var project = XSX.projects.get(id);
    return project ? project.name : '';
  }

  function loadFiles(silent) {
    if (!silent && refs.list) refs.list.innerHTML = '<div class="files-loading"><span class="spinner"></span><span>Dosyalar okunuyor…</span></div>';
    XSX.fileStore.list().then(function (list) {
      records = list;
      render();
      updateStorage();
    }).catch(function (error) {
      if (refs.list) {
        refs.list.innerHTML = '<div class="empty-state"><strong>Dosya deposu açılamadı</strong><p>' +
          u.escapeHTML(error.message || 'Bilinmeyen hata') + '</p></div>';
      }
      XSX.notify.error(error.message || 'Dosyalar yüklenemedi.');
    });
  }

  function updateStorage() {
    if (!refs.storageBar || !refs.storageText) return;
    var total = records.reduce(function (sum, r) { return sum + (r.size || 0); }, 0);
    refs.storageText.textContent = records.length + ' dosya • ' + u.formatBytes(total);
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (estimate) {
        if (!estimate || !estimate.quota) return;
        var usage = estimate.usage || 0;
        var percent = Math.min(100, Math.round(usage / estimate.quota * 100));
        refs.storageBar.style.width = Math.max(2, percent) + '%';
        refs.storageText.textContent = records.length + ' dosya • ' + u.formatBytes(total) +
          ' • tarayıcı kotası %' + percent + ' kullanımda';
      }).catch(function () {
        refs.storageBar.style.width = '4%';
      });
    } else {
      refs.storageBar.style.width = '4%';
    }
  }

  function previewModal(record) {
    var body = document.createElement('div');
    body.className = 'file-preview';
    body.innerHTML = '<div class="files-loading"><span class="spinner"></span><span>Dosya hazırlanıyor…</span></div>';

    var url = null;
    XSX.modal({
      title: record.name,
      subtitle: u.formatBytes(record.size || 0) + ' • ' + u.formatRelative(record.addedAt),
      body: body,
      size: 'xl',
      actions: [
        { label: 'Kapat', variant: 'ghost' },
        {
          label: 'İndir', icon: 'download', variant: 'primary',
          onClick: function () {
            XSX.fileStore.get(record.id).then(function (full) {
              if (!full) { XSX.notify.warn('Dosya bulunamadı.'); return; }
              u.downloadBlob(full.data, full.name);
              XSX.notify.success('Dosya indirildi.');
            }).catch(function (error) { XSX.notify.error(error.message); });
            return false;
          }
        }
      ],
      onClose: function () { if (url) URL.revokeObjectURL(url); }
    });

    XSX.fileStore.get(record.id).then(function (full) {
      if (!full || !body.isConnected) return;
      body.innerHTML = '';
      var image = u.isImageFile(full.name, full.type);
      var text = u.isTextFile(full.name, full.type);

      if (image) {
        url = URL.createObjectURL(full.data);
        var img = document.createElement('img');
        img.className = 'file-image-preview';
        img.alt = full.name;
        img.src = url;
        body.appendChild(img);
      }

      if (text) {
        u.readFileAsText(full.data).then(function (content) {
          if (!body.isConnected) return;
          var shown = content.length > 300000 ? content.slice(0, 300000) + '\n\n… (önizleme kısaltıldı)' : content;
          var pre = document.createElement('pre');
          pre.className = 'file-text-preview';
          pre.textContent = shown;
          body.appendChild(pre);
          var tools = document.createElement('div');
          tools.className = 'file-preview-tools';
          var copy = document.createElement('button');
          copy.type = 'button';
          copy.className = 'btn btn-ghost btn-sm';
          copy.innerHTML = XSX.icon('copy') + '<span>Metni kopyala</span>';
          copy.addEventListener('click', function () {
            u.copyText(content).then(function () { XSX.notify.success('Dosya metni kopyalandı.'); })
              .catch(function () { XSX.notify.warn('Metin kopyalanamadı.'); });
          });
          tools.appendChild(copy);
          body.appendChild(tools);
        }).catch(function (error) {
          body.insertAdjacentHTML('beforeend', '<p class="hint">Metin okunamadı: ' + u.escapeHTML(error.message) + '</p>');
        });
      }

      if (!image && !text) {
        body.innerHTML =
          '<div class="file-unknown">' + XSX.icon('files') +
          '<h3>Önizleme yok</h3>' +
          '<p>Bu dosya türü tarayıcıda güvenli biçimde görüntülenemiyor. Dosyayı indirerek açabilirsin.</p>' +
          '<span class="file-meta">' + u.escapeHTML(full.name) + ' • ' + u.formatBytes(full.size || 0) + '</span></div>';
      }
    }).catch(function (error) {
      if (body.isConnected) body.innerHTML = '<p class="hint">Dosya okunamadı: ' + u.escapeHTML(error.message) + '</p>';
    });
  }

  function linkModal(record) {
    var projects = XSX.projects.list().filter(function (p) { return p.type === 'code' || p.type === 'game'; });
    if (!projects.length) {
      XSX.notify.info('Bağlamak için önce bir kod veya oyun projesi oluştur.');
      return;
    }
    var body = document.createElement('div');
    body.innerHTML =
      '<p class="hint">Dosya yalnızca bir projeye referans olarak bağlanır. Proje içeriği değiştirilmez.</p>' +
      '<div class="field" style="margin-top:12px"><label class="label" for="file-project">Proje</label>' +
      '<select class="select" id="file-project" data-autofocus><option value="">Bağlantı yok</option>' +
      projects.map(function (p) {
        return '<option value="' + p.id + '"' + (record.projectId === p.id ? ' selected' : '') + '>' +
          u.escapeHTML(p.name) + ' • ' + XSX.projects.typeLabel(p.type) + '</option>';
      }).join('') + '</select></div>';
    var select = body.querySelector('#file-project');

    function submit() {
      XSX.fileStore.updateMeta(record.id, { projectId: select.value }).then(function () {
        XSX.notify.success(select.value ? 'Dosya projeye bağlandı.' : 'Proje bağlantısı kaldırıldı.');
        loadFiles(true);
        XSX.closeModal();
      }).catch(function (error) { XSX.notify.error(error.message); });
      return false;
    }

    XSX.modal({
      title: 'Projeye bağla',
      subtitle: record.name,
      body: body,
      size: 'sm',
      actions: [
        { label: 'Vazgeç', variant: 'ghost' },
        { label: 'Kaydet', icon: 'link', variant: 'primary', onClick: submit }
      ]
    });
  }

  function download(record) {
    XSX.fileStore.get(record.id).then(function (full) {
      if (!full) { XSX.notify.warn('Dosya bulunamadı.'); return; }
      u.downloadBlob(full.data, full.name);
      XSX.notify.success('Dosya indirildi: ' + full.name);
    }).catch(function (error) { XSX.notify.error(error.message); });
  }

  function remove(record) {
    XSX.confirm({
      title: 'Dosya silinsin mi?',
      message: '“' + record.name + '” XSX içindeki dosya deposundan silinecek.',
      detail: 'Bu işlem yalnızca uygulamadaki kopyayı siler; bilgisayarındaki orijinal dosyaya dokunmaz.',
      confirmLabel: 'Sil',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      XSX.fileStore.remove(record.id).then(function () {
        XSX.notify.success('Dosya uygulamadan silindi.');
        loadFiles(true);
      }).catch(function (error) { XSX.notify.error(error.message || 'Dosya silinemedi.'); });
    });
  }

  function fileRow(record) {
    var row = document.createElement('div');
    row.className = 'file-row';
    var linked = projectName(record.projectId);
    row.innerHTML =
      '<span class="file-icon">' + XSX.icon(fileIcon(record)) + '</span>' +
      '<div class="file-main">' +
        '<strong class="file-name">' + u.escapeHTML(record.name) + '</strong>' +
        '<span class="file-sub">' + u.formatBytes(record.size || 0) + ' • ' + u.formatRelative(record.addedAt) +
          (linked ? ' • <span class="file-linked">' + u.escapeHTML(linked) + '</span>' : '') +
        '</span>' +
      '</div>' +
      '<div class="file-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-preview>' + XSX.icon('eye') + '<span>Önizle</span></button>' +
        '<button type="button" class="icon-btn" data-download title="İndir">' + XSX.icon('download') + '</button>' +
        '<button type="button" class="icon-btn" data-link title="Projeye bağla">' + XSX.icon('link') + '</button>' +
        '<button type="button" class="icon-btn danger" data-delete title="Sil">' + XSX.icon('trash') + '</button>' +
      '</div>';
    row.querySelector('[data-preview]').addEventListener('click', function () { previewModal(record); });
    row.querySelector('[data-download]').addEventListener('click', function () { download(record); });
    row.querySelector('[data-link]').addEventListener('click', function () { linkModal(record); });
    row.querySelector('[data-delete]').addEventListener('click', function () { remove(record); });
    return row;
  }

  function render() {
    if (!refs.list) return;
    var visible = records.filter(function (record) {
      if (!query) return true;
      return u.fold(record.name + ' ' + projectName(record.projectId)).indexOf(query) !== -1;
    });
    refs.list.innerHTML = '';
    visible.forEach(function (record) { refs.list.appendChild(fileRow(record)); });
    refs.count.textContent = records.length + ' dosya';
    refs.empty.hidden = records.length > 0;
    refs.noMatch.hidden = !(records.length > 0 && visible.length === 0);
    updateStorage();
  }

  function uploadFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    if (uploading) { XSX.notify.info('Yükleme sürüyor; bitmesini bekle.'); return; }
    uploading = true;
    var added = 0;
    var skipped = 0;
    if (refs.dropzone) refs.dropzone.classList.add('is-busy');

    var chain = Promise.resolve();
    files.forEach(function (file) {
      chain = chain.then(function () {
        if (file.size > MAX_FILE) {
          skipped += 1;
          XSX.notify.warn(file.name + ' çok büyük (en fazla 25 MB).');
          return null;
        }
        return XSX.fileStore.add({
          id: u.uid('file'),
          name: file.name.slice(0, 180),
          size: file.size,
          type: file.type || '',
          data: file,
          addedAt: Date.now(),
          projectId: ''
        }).then(function () { added += 1; });
      }).catch(function (error) {
        skipped += 1;
        console.warn('[XSX dosyalar] yükleme hatası:', error);
        XSX.notify.error(file.name + ' yüklenemedi: ' + (error.message || 'bilinmeyen hata'));
      });
    });

    chain.then(function () {
      uploading = false;
      if (refs.dropzone) refs.dropzone.classList.remove('is-busy');
      if (added) XSX.notify.success(added + ' dosya yüklendi.' + (skipped ? ' ' + skipped + ' dosya atlandı.' : ''));
      else if (!skipped) XSX.notify.info('Yüklenecek dosya yok.');
      if (refs.fileInput) refs.fileInput.value = '';
      loadFiles(true);
    });
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">DOSYALAR</span>' +
          '<h2>Dosyaların cihazında kalsın.</h2>' +
          '<p>Desteklenen metin ve görselleri tarayıcıda aç, projelere bağla veya indir. Yükleme ve silme yalnızca senin onayınla yapılır.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-role="pick">' + XSX.icon('upload') + '<span>Dosya yükle</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="files-storage">' +
        '<div class="storage-row"><span data-role="storage-text">0 dosya</span><span class="storage-note">IndexedDB • yalnızca bu tarayıcı</span></div>' +
        '<div class="storage-track"><span data-role="storage-bar"></span></div>' +
      '</div>' +
      '<div class="dropzone" data-role="dropzone" tabindex="0" role="button" aria-label="Dosya yükleme alanı">' +
        '<input type="file" multiple hidden data-role="file-input" />' +
        '<span class="drop-icon">' + XSX.icon('upload') + '</span>' +
        '<div><strong>Dosyaları buraya bırak</strong><span>veya tıklayıp seç • en fazla 25 MB</span></div>' +
      '</div>' +
      '<div class="files-toolbar">' +
        '<div class="search-field">' + XSX.icon('search') +
          '<input type="search" class="input" data-role="search" placeholder="Dosya ara…" aria-label="Dosya ara" />' +
        '</div>' +
        '<span class="files-count" data-role="count">0 dosya</span>' +
      '</div>' +
      '<div class="files-list" data-role="list"></div>' +
      '<div class="empty-state" data-role="empty" hidden>' +
        '<span class="empty-icon">' + XSX.icon('files') + '</span>' +
        '<strong>Henüz dosya yok</strong><p>Bir dosyayı yukarıdaki alana sürükle veya seçerek yükle.</p>' +
      '</div>' +
      '<div class="empty-state" data-role="no-match" hidden>' +
        '<strong>Eşleşen dosya yok</strong><p>Aramayı temizleyip tekrar dene.</p>' +
      '</div>' +
      '<div class="notice notice-safe">' + XSX.icon('shield') +
        '<div><strong>Dosya güvenliği</strong><p>XSX dosyalarını sunucuya göndermez; dosyalar IndexedDB’de yerel kalır. Silme işlemi yalnızca uygulamadaki kopyayı kaldırır ve onay ister.</p></div>' +
      '</div>';

    refs.list = el.querySelector('[data-role="list"]');
    refs.empty = el.querySelector('[data-role="empty"]');
    refs.noMatch = el.querySelector('[data-role="no-match"]');
    refs.count = el.querySelector('[data-role="count"]');
    refs.storageBar = el.querySelector('[data-role="storage-bar"]');
    refs.storageText = el.querySelector('[data-role="storage-text"]');
    refs.dropzone = el.querySelector('[data-role="dropzone"]');
    refs.fileInput = el.querySelector('[data-role="file-input"]');
    var search = el.querySelector('[data-role="search"]');

    function pick() { refs.fileInput.click(); }

    el.querySelector('[data-role="pick"]').addEventListener('click', pick);
    refs.dropzone.addEventListener('click', pick);
    refs.dropzone.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); }
    });
    refs.fileInput.addEventListener('change', function () { uploadFiles(refs.fileInput.files); });

    ['dragenter', 'dragover'].forEach(function (evt) {
      refs.dropzone.addEventListener(evt, function (event) {
        event.preventDefault();
        refs.dropzone.classList.add('is-over');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      refs.dropzone.addEventListener(evt, function (event) {
        event.preventDefault();
        refs.dropzone.classList.remove('is-over');
      });
    });
    refs.dropzone.addEventListener('drop', function (event) {
      if (event.dataTransfer && event.dataTransfer.files) uploadFiles(event.dataTransfer.files);
    });

    search.addEventListener('input', u.debounce(function () {
      query = u.fold(search.value.trim());
      render();
    }, 120));

    XSX.bus.on('projects:changed', function () { if (records.length) render(); });

    loadFiles(false);
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.files = {
    key: 'files',
    title: 'Dosyalar',
    subtitle: 'Yükle, önizle, projeye bağla',
    icon: 'files',
    group: 'ÇALIŞMA',
    order: 8,
    mount: mount,
    onShow: function () { if (el) loadFiles(true); }
  };
})(window.XSX = window.XSX || {});
