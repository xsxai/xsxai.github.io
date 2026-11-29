/* XSX AI — Projelerim */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var filter = 'all';
  var query = '';
  var bound = false;

  var TYPE_META = {
    code: { label: 'Kod Projesi', icon: 'code', cls: 'is-code' },
    game: { label: 'Oyun Projesi', icon: 'game', cls: 'is-game' },
    chat: { label: 'Sohbet', icon: 'chat', cls: 'is-chat' },
    site: { label: 'Site Tasarımı', icon: 'globe', cls: 'is-code' }
  };

  function metaFor(type) { return TYPE_META[type] || TYPE_META.code; }

  function projectSummary(project) {
    var data = project.data || {};
    if (project.type === 'game') {
      return data.code ? 'Tek dosya HTML oyun • ' + Math.round(data.code.length / 1024 * 10) / 10 + ' KB' : 'Oyun projesi';
    }
    if (project.type === 'code') {
      var parts = [];
      if (data.html) parts.push('HTML');
      if (data.css) parts.push('CSS');
      if (data.js) parts.push('JS');
      if (data.python) parts.push('Python');
      return parts.length ? parts.join(' + ') + ' • kayıtlı kod' : 'Boş kod projesi';
    }
    if (project.type === 'site') {
      return data.code ? 'Tek dosya site • ' + Math.round(data.code.length / 1024 * 10) / 10 + ' KB' : 'Site tasarımı';
    }
    return 'Sohbet kaydı';
  }

  function slug(name) {
    var value = u.fold(name || 'xsx-proje');
    value = value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return value || 'xsx-proje';
  }

  function openProject(project) {
    if (project.type === 'game') {
      XSX.openWorkspace('game', { projectId: project.id });
      return;
    }
    if (project.type === 'chat') {
      XSX.openWorkspace('turkish');
      XSX.notify.info('Sohbet projeleri Türkçe Sohbet alanında yönetilir.');
      return;
    }
    if (project.type === 'site') {
      XSX.openWorkspace('siteclone', { projectId: project.id });
      return;
    }
    XSX.openWorkspace('coding', { projectId: project.id });
  }

  function codeHtml(data) {
    var css = data.css ? '<style>\n' + data.css + '\n</style>' : '';
    var js = data.js ? '<script>\n' + data.js + '\n<' + '/script>' : '';
    if (data.html && /<html[\s>]/i.test(data.html)) return data.html;
    return '<!DOCTYPE html>\n<html lang="tr">\n<head>\n<meta charset="utf-8" />\n<title>XSX Proje</title>\n' +
      css + '\n</head>\n<body>\n' + (data.html || '') + '\n' + js + '\n</body>\n</html>';
  }

  function exportModal(project) {
    var body = document.createElement('div');
    body.className = 'export-list';
    var data = project.data || {};
    var options = [];

    if (project.type === 'game') {
      options.push({
        label: 'Oyun HTML dosyası', icon: 'html', desc: 'Tek dosya, tarayıcıda çalışır.',
        run: function () { u.downloadText(slug(project.name) + '.html', data.code || ''); }
      });
    } else if (project.type === 'site') {
      options.push({
        label: 'Site HTML dosyası', icon: 'html', desc: 'Tek dosya, tarayıcıda çalışır.',
        run: function () { u.downloadText(slug(project.name) + '.html', data.code || ''); }
      });
    } else if (project.type === 'code') {
      options.push({
        label: 'HTML dosyası', icon: 'html', desc: 'CSS ve JS gömülü tek sayfa.',
        run: function () { u.downloadText(slug(project.name) + '.html', codeHtml(data)); }
      });
      if (data.python) {
        options.push({
          label: 'Python dosyası', icon: 'python', desc: 'Kayıtlı Python kodunu indir.',
          run: function () { u.downloadText(slug(project.name) + '.py', data.python); }
        });
      }
    }

    options.push({
      label: 'Proje JSON', icon: 'database', desc: 'Tüm proje verisini yedekle.',
      run: function () {
        u.downloadJSON(slug(project.name) + '.json', {
          name: project.name, type: project.type, data: project.data || {}, exportedAt: new Date().toISOString()
        });
      }
    });

    options.forEach(function (opt) {
      var row = document.createElement('div');
      row.className = 'export-row';
      row.innerHTML = '<span class="export-icon">' + XSX.icon(opt.icon) + '</span>' +
        '<div class="export-info"><strong>' + opt.label + '</strong><span>' + opt.desc + '</span></div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost btn-sm';
      btn.innerHTML = XSX.icon('download') + '<span>İndir</span>';
      btn.addEventListener('click', function () {
        try {
          opt.run();
          XSX.notify.success('Dosya indirildi.');
          XSX.closeModal();
        } catch (error) {
          XSX.notify.error('Dışa aktarma başarısız: ' + error.message);
        }
      });
      row.appendChild(btn);
      body.appendChild(row);
    });

    XSX.modal({
      title: project.name + ' • Dışa aktar',
      subtitle: metaFor(project.type).label,
      body: body,
      size: 'lg',
      actions: [{ label: 'Kapat', variant: 'ghost' }]
    });
  }

  function renameModal(project) {
    var body = document.createElement('div');
    body.innerHTML = '<div class="field">' +
      '<label class="label" for="rename-project">Proje adı</label>' +
      '<input class="input" id="rename-project" data-autofocus maxlength="70" />' +
      '</div>';
    var input = body.querySelector('#rename-project');
    input.value = project.name;

    function submit() {
      var name = input.value.trim();
      if (!name) {
        XSX.notify.warn('Proje adı boş olamaz.');
        input.focus();
        return false;
      }
      try {
        XSX.projects.rename(project.id, name);
        XSX.notify.success('Proje adı güncellendi.');
        render();
      } catch (error) {
        XSX.notify.error(error.message);
        return false;
      }
    }

    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); if (submit() !== false) XSX.closeModal(); }
    });

    XSX.modal({
      title: 'Projeyi yeniden adlandır',
      body: body,
      size: 'sm',
      actions: [
        { label: 'Vazgeç', variant: 'ghost' },
        { label: 'Kaydet', icon: 'save', variant: 'primary', onClick: submit }
      ]
    });
  }

  function deleteProject(project) {
    XSX.confirm({
      title: 'Proje silinsin mi?',
      message: '“' + project.name + '” projesi bu cihazdan kalıcı olarak silinecek.',
      detail: 'Sildiğin proje geri alınamaz. Önce dışa aktarmak istersen proje kartındaki indirme düğmesini kullan.',
      confirmLabel: 'Sil',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      try {
        XSX.projects.remove(project.id);
        XSX.notify.success('Proje silindi.');
        render();
      } catch (error) {
        XSX.notify.error(error.message || 'Proje silinemedi.');
      }
    });
  }

  function projectCard(project) {
    var meta = metaFor(project.type);
    var card = document.createElement('article');
    card.className = 'project-card ' + meta.cls;
    card.innerHTML =
      '<div class="project-card-head">' +
        '<span class="project-icon">' + XSX.icon(meta.icon) + '</span>' +
        '<div class="project-head-text">' +
          '<h3>' + u.escapeHTML(project.name) + '</h3>' +
          '<span class="project-type">' + meta.label + '</span>' +
        '</div>' +
      '</div>' +
      '<p class="project-summary">' + u.escapeHTML(projectSummary(project)) + '</p>' +
      '<div class="project-meta">' +
        '<span>' + XSX.icon('clock') + u.formatRelative(project.updatedAt) + '</span>' +
      '</div>' +
      '<div class="project-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-open>' + XSX.icon('external') + '<span>Aç</span></button>' +
        '<button type="button" class="icon-btn" data-rename title="Yeniden adlandır">' + XSX.icon('edit') + '</button>' +
        '<button type="button" class="icon-btn" data-export title="Dışa aktar">' + XSX.icon('download') + '</button>' +
        '<button type="button" class="icon-btn danger" data-delete title="Sil">' + XSX.icon('trash') + '</button>' +
      '</div>';

    card.querySelector('[data-open]').addEventListener('click', function () { openProject(project); });
    card.querySelector('[data-rename]').addEventListener('click', function () { renameModal(project); });
    card.querySelector('[data-export]').addEventListener('click', function () { exportModal(project); });
    card.querySelector('[data-delete]').addEventListener('click', function () { deleteProject(project); });
    return card;
  }

  function render() {
    if (!refs.grid) return;
    var all = XSX.projects.list();
    var visible = all.filter(function (project) {
      if (filter !== 'all' && project.type !== filter) return false;
      if (!query) return true;
      return u.fold(project.name + ' ' + projectSummary(project) + ' ' + metaFor(project.type).label).indexOf(query) !== -1;
    });

    refs.grid.innerHTML = '';
    visible.forEach(function (project) { refs.grid.appendChild(projectCard(project)); });

    refs.empty.hidden = visible.length > 0 || (all.length > 0 && (query || filter !== 'all'));
    refs.noMatch.hidden = !(all.length > 0 && !visible.length);
    refs.count.textContent = all.length + ' proje';
    refs.codeCount.textContent = all.filter(function (p) { return p.type === 'code'; }).length;
    refs.gameCount.textContent = all.filter(function (p) { return p.type === 'game'; }).length;
    refs.empty.hidden = all.length > 0;
  }

  function openCreate() {
    var body = document.createElement('div');
    body.innerHTML =
      '<div class="field">' +
        '<label class="label" for="new-project-name">Proje adı</label>' +
        '<input class="input" id="new-project-name" data-autofocus maxlength="70" placeholder="Örn. Neon portfolyo" />' +
      '</div>' +
      '<div class="field" style="margin-top:14px">' +
        '<span class="label">Proje türü</span>' +
        '<div class="type-choice">' +
          '<label class="type-option"><input type="radio" name="new-project-type" value="code" checked />' +
            '<span class="type-icon">' + XSX.icon('code') + '</span><strong>Kod Projesi</strong><small>HTML, CSS, JS, Python</small></label>' +
          '<label class="type-option"><input type="radio" name="new-project-type" value="game" />' +
            '<span class="type-icon">' + XSX.icon('game') + '</span><strong>Oyun Projesi</strong><small>Oynanabilir HTML oyunu</small></label>' +
        '</div>' +
      '</div>';

    var nameInput = body.querySelector('#new-project-name');

    function submit() {
      var name = nameInput.value.trim();
      if (!name) {
        XSX.notify.warn('Projeye bir ad ver.');
        nameInput.focus();
        return false;
      }
      var type = (body.querySelector('input[name="new-project-type"]:checked') || {}).value || 'code';
      try {
        var project;
        if (type === 'game') {
          var game = XSX.defaultGame;
          project = XSX.projects.create({
            name: name,
            type: 'game',
            data: { code: game.code, gameId: game.id, prompt: '' }
          });
        } else {
          var tpl = XSX.defaultCodeTemplate || { html: '', css: '', js: '' };
          project = XSX.projects.create({
            name: name,
            type: 'code',
            data: {
              html: tpl.html || '', css: tpl.css || '', js: tpl.js || '',
              python: (XSX.pythonTemplates && XSX.pythonTemplates[0] && XSX.pythonTemplates[0].code) || '',
              lang: 'html', templateId: tpl.id || 'blank'
            }
          });
        }
        XSX.closeModal();
        render();
        XSX.notify.success('Proje oluşturuldu: ' + project.name);
        setTimeout(function () { openProject(project); }, 120);
      } catch (error) {
        XSX.notify.error(error.message || 'Proje oluşturulamadı.');
      }
      return false;
    }

    nameInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); submit(); }
    });

    XSX.modal({
      title: 'Yeni proje',
      subtitle: 'Başlangıç türünü seç',
      body: body,
      size: 'lg',
      actions: [
        { label: 'Vazgeç', variant: 'ghost' },
        { label: 'Oluştur', icon: 'plus', variant: 'primary', onClick: submit }
      ]
    });
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">PROJELERİM</span>' +
          '<h2>Ürettiklerin kaybolmasın.</h2>' +
          '<p>Kod ve oyun projelerini burada sakla, aç, yeniden adlandır veya dışa aktar. Veriler yalnızca bu tarayıcıda tutulur.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-role="new">' + XSX.icon('plus') + '<span>Yeni proje</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="projects-stats">' +
        '<div class="mini-stat"><strong data-role="code-count">0</strong><span>Kod projesi</span></div>' +
        '<div class="mini-stat"><strong data-role="game-count">0</strong><span>Oyun projesi</span></div>' +
        '<div class="mini-stat"><strong data-role="count">0</strong><span>Toplam</span></div>' +
      '</div>' +
      '<div class="projects-toolbar">' +
        '<div class="segmented" data-role="filters">' +
          '<button type="button" class="seg-btn is-active" data-filter="all">Tümü</button>' +
          '<button type="button" class="seg-btn" data-filter="code">Kod</button>' +
          '<button type="button" class="seg-btn" data-filter="game">Oyun</button>' +
        '</div>' +
        '<div class="search-field">' + XSX.icon('search') +
          '<input type="search" class="input" data-role="search" placeholder="Proje ara…" aria-label="Proje ara" />' +
        '</div>' +
      '</div>' +
      '<div class="projects-grid" data-role="grid"></div>' +
      '<div class="empty-state" data-role="empty" hidden>' +
        '<span class="empty-icon">' + XSX.icon('projects') + '</span>' +
        '<strong>Henüz proje yok</strong>' +
        '<p>Kodlama Merkezi veya Oyun Stüdyosu’nda bir şey oluştur, sonra buradan kaydet.</p>' +
        '<button type="button" class="btn btn-primary btn-sm" data-role="empty-new">' + XSX.icon('plus') + '<span>İlk projeni oluştur</span></button>' +
      '</div>' +
      '<div class="empty-state" data-role="no-match" hidden>' +
        '<strong>Eşleşen proje yok</strong><p>Filtreyi veya aramayı değiştirip tekrar dene.</p>' +
      '</div>';

    refs.grid = el.querySelector('[data-role="grid"]');
    refs.empty = el.querySelector('[data-role="empty"]');
    refs.noMatch = el.querySelector('[data-role="no-match"]');
    refs.count = el.querySelector('[data-role="count"]');
    refs.codeCount = el.querySelector('[data-role="code-count"]');
    refs.gameCount = el.querySelector('[data-role="game-count"]');
    var search = el.querySelector('[data-role="search"]');

    el.querySelector('[data-role="new"]').addEventListener('click', openCreate);
    el.querySelector('[data-role="empty-new"]').addEventListener('click', openCreate);

    search.addEventListener('input', u.debounce(function () {
      query = u.fold(search.value.trim());
      render();
    }, 120));

    el.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filter = btn.getAttribute('data-filter');
        el.querySelectorAll('[data-filter]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        render();
      });
    });

    if (!bound) {
      bound = true;
      XSX.bus.on('projects:changed', function () { render(); });
    }

    render();
    if (!XSX.projects.list().length) {
      setTimeout(function () { if (refs.grid && !XSX.projects.list().length) XSX.notify.info('İlk projeni oluşturmak için “Yeni proje” düğmesini kullan.'); }, 900);
    }
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.projects = {
    key: 'projects',
    title: 'Projelerim',
    subtitle: 'Kaydedilen kod ve oyun projeleri',
    icon: 'projects',
    group: 'ÇALIŞMA',
    order: 7,
    mount: mount
  };

  XSX.projectsWorkspace = {
    refresh: render,
    open: openCreate
  };
})(window.XSX = window.XSX || {});
