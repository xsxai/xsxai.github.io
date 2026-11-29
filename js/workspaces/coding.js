/* XSX AI — Kodlama Merkezi */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var stor = XSX.storage;
  var KEYS = stor.KEYS;
  var el = null;
  var refs = {};
  var state = null;
  var saveTimer = null;
  var previewTimer = null;
  var generating = false;
  var errorCount = 0;
  var pendingParams = null;

  var LANGS = [
    { id: 'html', label: 'HTML', icon: 'html', hint: 'HTML yapısı' },
    { id: 'css', label: 'CSS', icon: 'css', hint: 'Stiller' },
    { id: 'js', label: 'JS', icon: 'js', hint: 'JavaScript' },
    { id: 'python', label: 'Python', icon: 'python', hint: 'Python 3' }
  ];

  var PREVIEW_BOOT = '<script>(function(){' +
    'function send(type,message){try{parent.postMessage({__xsxPreview:true,type:type,message:String(message)},"*");}catch(e){}}' +
    'window.addEventListener("error",function(e){var m=e.message||"Bilinmeyen hata";if(e.lineno){m+=" (satır "+e.lineno+")";}send("error",m);});' +
    'window.addEventListener("unhandledrejection",function(e){var r=e.reason;send("error","Yakalanmamış söz: "+(r&&r.message?r.message:String(r)));});' +
    'var orig=console.error;console.error=function(){var a=Array.prototype.slice.call(arguments).join(" ");send("console",a);orig.apply(console,arguments);};' +
    '})();<' + '/script>';

  function defaultState() {
    var template = XSX.defaultCodeTemplate || { html: '', css: '', js: '' };
    return {
      html: template.html || '',
      css: template.css || '',
      js: template.js || '',
      python: (XSX.pythonTemplates && XSX.pythonTemplates[0] && XSX.pythonTemplates[0].code) || '',
      lang: 'html',
      name: 'Yeni Kod Projesi',
      projectId: '',
      templateId: template.id || 'blank',
      autoPreview: true
    };
  }

  function loadDraft() {
    var draft = stor.get(KEYS.codingDraft, null);
    var base = defaultState();
    if (!draft || typeof draft !== 'object') return base;
    ['html', 'css', 'js', 'python'].forEach(function (key) {
      if (typeof draft[key] === 'string') base[key] = draft[key];
    });
    if (LANGS.some(function (l) { return l.id === draft.lang; })) base.lang = draft.lang;
    if (typeof draft.name === 'string' && draft.name.trim()) base.name = draft.name.slice(0, 70);
    if (typeof draft.projectId === 'string') base.projectId = draft.projectId;
    if (typeof draft.templateId === 'string') base.templateId = draft.templateId;
    if (typeof draft.autoPreview === 'boolean') base.autoPreview = draft.autoPreview;
    return base;
  }

  function saveDraftSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraftNow, 400);
  }

  function saveDraftNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    var ok = stor.set(KEYS.codingDraft, {
      html: state.html,
      css: state.css,
      js: state.js,
      python: state.python,
      lang: state.lang,
      name: state.name,
      projectId: state.projectId,
      templateId: state.templateId,
      autoPreview: state.autoPreview,
      updatedAt: Date.now()
    });
    if (refs.saveStatus) {
      refs.saveStatus.textContent = ok ? 'Taslak kaydedildi • ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : 'Taslak kaydedilemedi';
      refs.saveStatus.classList.toggle('is-error', !ok);
    }
  }

  function combinedHtml(includeBootstrap) {
    var bootstrap = includeBootstrap ? PREVIEW_BOOT : '';
    var cssBlock = state.css.trim() ? '<style>\n' + state.css.replace(/<\/style/gi, '<\\/style') + '\n</style>' : '';
    var jsBlock = state.js.trim() ? '<script>\n' + state.js.replace(/<\/script/gi, '<\\/script') + '\n<' + '/script>' : '';
    var html = state.html || '';

    if (/<html[\s>]/i.test(html) || /<!doctype/i.test(html)) {
      var doc = html;
      if (/<head[^>]*>/i.test(doc)) doc = doc.replace(/<head([^>]*)>/i, '<head$1>' + bootstrap);
      else if (/<html[^>]*>/i.test(doc)) doc = doc.replace(/<html([^>]*)>/i, '<html$1><head>' + bootstrap + '</head>');
      else doc = bootstrap + doc;
      if (cssBlock) {
        if (/<\/head>/i.test(doc)) doc = doc.replace(/<\/head>/i, cssBlock + '</head>');
        else doc += cssBlock;
      }
      if (jsBlock) {
        if (/<\/body>/i.test(doc)) doc = doc.replace(/<\/body>/i, jsBlock + '</body>');
        else doc += jsBlock;
      }
      return doc;
    }

    return '<!DOCTYPE html>\n<html lang="tr">\n<head>\n<meta charset="utf-8" />\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1" />\n' +
      bootstrap + '\n' + cssBlock + '\n</head>\n<body>\n' + html + '\n' + jsBlock + '\n</body>\n</html>';
  }

  function addLog(type, message) {
    if (!refs.consoleLog) return;
    var placeholder = refs.consoleLog.querySelector('.console-empty');
    if (placeholder) placeholder.remove();
    var row = document.createElement('div');
    row.className = 'console-row is-' + type;
    row.innerHTML = '<span class="console-time">' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</span>' +
      '<span class="console-text">' + u.escapeHTML(String(message || '')) + '</span>';
    refs.consoleLog.appendChild(row);
    refs.consoleLog.scrollTop = refs.consoleLog.scrollHeight;
    while (refs.consoleLog.children.length > 40) refs.consoleLog.removeChild(refs.consoleLog.firstChild);
    if (type === 'error') {
      errorCount += 1;
      refs.errorBadge.textContent = String(errorCount);
      refs.errorBadge.classList.add('has-errors');
    }
  }

  function clearConsole(silent) {
    if (!refs.consoleLog) return;
    errorCount = 0;
    refs.consoleLog.innerHTML = '<div class="console-empty">Hata yok. Önizleme çalıştırıldığında konsol çıktısı burada görünür.</div>';
    refs.errorBadge.textContent = '0';
    refs.errorBadge.classList.remove('has-errors');
    if (!silent) XSX.notify.info('Konsol temizlendi.');
  }

  function setPythonView(isPython) {
    if (!refs.previewFrame || !refs.pythonView) return;
    refs.previewFrame.hidden = isPython;
    refs.pythonView.hidden = !isPython;
    if (refs.runBtn) refs.runBtn.disabled = isPython;
    if (refs.newTabBtn) refs.newTabBtn.disabled = isPython;
    if (isPython && refs.previewTitle) refs.previewTitle.textContent = 'Python • tarayıcı notu';
    else if (refs.previewTitle) refs.previewTitle.textContent = 'Canlı Önizleme';
  }

  function runPreview() {
    if (state.lang === 'python') {
      setPythonView(true);
      return;
    }
    setPythonView(false);
    if (!refs.previewFrame) return;
    clearConsole(true);
    try {
      refs.previewFrame.srcdoc = combinedHtml(true);
      if (refs.previewMeta) refs.previewMeta.textContent = 'Çalışıyor • ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (error) {
      addLog('error', 'Önizleme oluşturulamadı: ' + error.message);
    }
  }

  function schedulePreview() {
    if (state.lang === 'python' || !state.autoPreview) return;
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = setTimeout(function () { previewTimer = null; runPreview(); }, 700);
  }

  function updateStats() {
    if (!refs.editor) return;
    var value = refs.editor.value;
    var lines = value ? value.split('\n').length : 0;
    if (refs.editorStats) refs.editorStats.textContent = lines + ' satır • ' + value.length + ' karakter';
  }

  function syncEditor() {
    if (!refs.editor) return;
    refs.editor.value = state[state.lang] || '';
    refs.editor.placeholder = state.lang === 'python'
      ? '# Python 3 kodu\n# Tarayıcı bu kodu çalıştırmaz; kopyalayıp yerelde çalıştır.'
      : state.lang === 'html'
        ? '<!-- HTML buraya -->'
        : state.lang === 'css'
          ? '/* CSS buraya */'
          : '// JavaScript buraya';
    refs.langTabs.forEach(function (tab) {
      var active = tab.getAttribute('data-lang') === state.lang;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    updateStats();
    setPythonView(state.lang === 'python');
  }

  function switchLang(lang) {
    if (!state) return;
    if (lang === state.lang) return;
    state.lang = lang;
    syncEditor();
    saveDraftSoon();
    if (lang !== 'python') schedulePreview();
    refs.editor.focus();
  }

  function templateOptions() {
    var html = '<option value="">Şablon seç…</option><optgroup label="Web şablonları">';
    (XSX.codeTemplates || []).forEach(function (tpl) {
      html += '<option value="web:' + tpl.id + '">' + u.escapeHTML(tpl.name) + '</option>';
    });
    html += '</optgroup><optgroup label="Python şablonları">';
    (XSX.pythonTemplates || []).forEach(function (tpl) {
      html += '<option value="py:' + tpl.id + '">' + u.escapeHTML(tpl.name) + '</option>';
    });
    html += '</optgroup>';
    return html;
  }

  function loadTemplate(value) {
    if (!value) { XSX.notify.info('Önce bir şablon seç.'); return; }
    var parts = value.split(':');
    var kind = parts[0];
    var id = parts.slice(1).join(':');
    if (kind === 'web') {
      var tpl = (XSX.codeTemplates || []).filter(function (t) { return t.id === id; })[0];
      if (!tpl) return;
      state.html = tpl.html || '';
      state.css = tpl.css || '';
      state.js = tpl.js || '';
      state.lang = 'html';
      state.templateId = tpl.id;
      syncEditor();
      saveDraftSoon();
      runPreview();
      XSX.notify.success('“' + tpl.name + '” şablonu yüklendi.');
    } else {
      var py = (XSX.pythonTemplates || []).filter(function (t) { return t.id === id; })[0];
      if (!py) return;
      state.python = py.code || '';
      state.lang = 'python';
      state.templateId = 'py-' + py.id;
      syncEditor();
      saveDraftSoon();
      setPythonView(true);
      XSX.notify.success('“' + py.name + '” Python şablonu yüklendi.');
    }
    refs.templateSelect.value = '';
  }

  function snapshot() {
    return {
      html: state.html,
      css: state.css,
      js: state.js,
      python: state.python,
      lang: state.lang,
      templateId: state.templateId,
      autoPreview: state.autoPreview
    };
  }

  function saveProject() {
    var name = (refs.nameInput.value || '').trim();
    if (!name) {
      name = 'Kod Projesi';
      refs.nameInput.value = name;
    }
    state.name = name.slice(0, 70);
    try {
      var project;
      if (state.projectId) {
        project = XSX.projects.update(state.projectId, { name: state.name, data: snapshot() });
      } else {
        project = XSX.projects.create({ name: state.name, type: 'code', data: snapshot() });
        state.projectId = project.id;
      }
      saveDraftNow();
      if (refs.saveStatus) {
        refs.saveStatus.textContent = 'Proje kaydedildi • ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        refs.saveStatus.classList.remove('is-error');
      }
      XSX.notify.success('Proje kaydedildi: ' + project.name);
    } catch (error) {
      XSX.notify.error(error.message || 'Proje kaydedilemedi.');
    }
  }

  function slug() {
    var value = u.fold(state.name || 'xsx-kod');
    value = value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return value || 'xsx-kod';
  }

  function exportHTML() {
    var base = slug();
    u.downloadText(base + '.html', combinedHtml(false));
    XSX.notify.success('HTML dosyası indirildi.');
  }

  function exportSplit() {
    var base = slug();
    var html = '<!DOCTYPE html>\n<html lang="tr">\n<head>\n<meta charset="utf-8" />\n<title>' +
      u.escapeHTML(state.name) + '</title>\n<link rel="stylesheet" href="style.css" />\n</head>\n<body>\n' +
      state.html + '\n<script src="script.js"><' + '/script>\n</body>\n</html>';
    u.downloadText(base + '.html', html);
    if (state.css.trim()) u.downloadText('style.css', state.css);
    if (state.js.trim()) u.downloadText('script.js', state.js);
    XSX.notify.success('Dosyalar ayrı ayrı indirildi. Aynı klasöre koy.');
  }

  function exportPython() {
    if (!state.python.trim()) { XSX.notify.warn('Dışa aktarılacak Python kodu yok.'); return; }
    u.downloadText(slug() + '.py', state.python);
    XSX.notify.success('Python dosyası indirildi.');
  }

  function exportProjectJSON() {
    u.downloadJSON(slug() + '.json', {
      name: state.name,
      type: 'code',
      data: snapshot(),
      exportedAt: new Date().toISOString()
    });
    XSX.notify.success('Proje JSON olarak indirildi.');
  }

  function openExportModal() {
    var body = document.createElement('div');
    body.className = 'export-list';
    var options = [
      { label: 'Tek HTML dosyası', desc: 'CSS ve JS gömülü, çift tıkla çalışır.', icon: 'html', run: exportHTML },
      { label: 'Ayrı dosyalar', desc: 'index.html + style.css + script.js indirir.', icon: 'folder', run: exportSplit },
      { label: 'Python dosyası', desc: 'Aktif Python kodunu .py olarak indirir.', icon: 'python', run: exportPython, disabled: !state.python.trim() },
      { label: 'Proje JSON', desc: 'Projeyi yedeklemek için veri dosyası.', icon: 'database', run: exportProjectJSON }
    ];
    options.forEach(function (opt) {
      var row = document.createElement('div');
      row.className = 'export-row';
      row.innerHTML = '<span class="export-icon">' + XSX.icon(opt.icon) + '</span>' +
        '<div class="export-info"><strong>' + opt.label + '</strong><span>' + opt.desc + '</span></div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost btn-sm';
      btn.innerHTML = XSX.icon('download') + '<span>İndir</span>';
      btn.disabled = !!opt.disabled;
      btn.addEventListener('click', function () {
        opt.run();
        XSX.closeModal();
      });
      row.appendChild(btn);
      body.appendChild(row);
    });
    XSX.modal({ title: 'Dışa aktar', subtitle: 'Dosyalar cihazına indirilir', body: body, size: 'lg', actions: [{ label: 'Kapat', variant: 'ghost' }] });
  }

  function openInNewTab() {
    if (state.lang === 'python') { XSX.notify.warn('Python kodu tarayıcıda çalıştırılamaz.'); return; }
    var blob;
    try { blob = new Blob([combinedHtml(false)], { type: 'text/html' }); }
    catch (e) { XSX.notify.error('Önizleme oluşturulamadı.'); return; }
    var url = URL.createObjectURL(blob);
    var win = null;
    try { win = window.open(url, '_blank'); } catch (e) { win = null; }
    if (!win) {
      XSX.notify.warn('Yeni sekme açılamadı. Açılır pencerelere izin ver.');
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      return;
    }
    try { win.opener = null; } catch (e) { /* yoksay */ }
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function updateAiHint() {
    if (!refs.aiHint || !refs.aiBtn) return;
    var ready = XSX.ai.isReady();
    refs.aiBtn.disabled = false;
    refs.aiHint.textContent = ready
      ? 'Bağlı model: ' + (XSX.settings.apiModel || 'API') + ' • üretim API üzerinden yapılır'
      : 'API anahtarı yok. AI üretimi için Ayarlar’dan bağlantı kur; şablonlar yerel çalışır.';
    refs.aiHint.classList.toggle('is-warn', !ready);
  }

  function runGeneration() {
    if (generating) return;
    if (!XSX.ai.isReady()) {
      XSX.notify.warn('AI ile üretim için Ayarlar bölümünden API anahtarı bağlamalısın. Şu an gerçek model bağlı değil.');
      return;
    }
    var prompt = (refs.prompt.value || '').trim();
    if (!prompt) {
      XSX.notify.warn('Önce ne üretmek istediğini yaz.');
      refs.prompt.focus();
      return;
    }
    var pythonMode = state.lang === 'python';
    generating = true;
    refs.aiBtn.disabled = true;
    refs.aiBtn.innerHTML = '<span class="spinner"></span><span>Üretiliyor…</span>';
    XSX.robot.setState('thinking');
    var job = pythonMode ? XSX.ai.generatePython(prompt) : XSX.ai.generateHTML(prompt, 'code');
    job.then(function (code) {
      if (!code || !String(code).trim()) throw new Error('Model boş yanıt döndürdü.');
      if (pythonMode) {
        state.python = code;
        state.lang = 'python';
      } else {
        state.html = code;
        state.css = '';
        state.js = '';
        state.lang = 'html';
      }
      state.projectId = state.projectId || '';
      syncEditor();
      saveDraftSoon();
      if (!pythonMode) runPreview();
      XSX.notify.success(pythonMode ? 'Python kodu üretildi.' : 'HTML sayfası üretildi.');
      XSX.robot.setState('idle');
    }).catch(function (error) {
      console.warn('[XSX kodlama] üretim hatası:', error);
      XSX.notify.error('Üretim başarısız: ' + (error.message || 'bilinmeyen hata'));
      XSX.robot.setState('error');
      setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1800);
    }).then(function () {
      generating = false;
      refs.aiBtn.disabled = false;
      refs.aiBtn.innerHTML = XSX.icon('sparkles') + '<span>' + (state.lang === 'python' ? 'Python üret' : 'AI ile üret') + '</span>';
    });
  }

  function openProject(projectId) {
    var project = XSX.projects.get(projectId);
    if (!project) { XSX.notify.warn('Proje bulunamadı.'); return; }
    if (project.type !== 'code') { XSX.notify.warn('Bu proje kod projesi değil.'); return; }
    var data = project.data || {};
    state.html = typeof data.html === 'string' ? data.html : '';
    state.css = typeof data.css === 'string' ? data.css : '';
    state.js = typeof data.js === 'string' ? data.js : '';
    state.python = typeof data.python === 'string' ? data.python : '';
    state.lang = LANGS.some(function (l) { return l.id === data.lang; }) ? data.lang : 'html';
    state.templateId = data.templateId || '';
    state.projectId = project.id;
    state.name = project.name;
    refs.nameInput.value = project.name;
    syncEditor();
    saveDraftNow();
    if (state.lang !== 'python') runPreview();
    XSX.notify.success('Proje açıldı: ' + project.name);
  }

  function showParams(params) {
    if (!params || typeof params !== 'object') return;
    if (params.projectId) { openProject(params.projectId); return; }
    if (params.prompt) {
      if (refs.prompt) refs.prompt.value = String(params.prompt).slice(0, 500);
      if (params.autoGenerate && XSX.ai.isReady()) runGeneration();
      else if (refs.prompt) {
        refs.prompt.focus();
        XSX.notify.info('İsteğin kodu alanına taşındı. “AI ile üret” ile başlatabilirsin.');
      }
    }
  }

  function mount(host) {
    el = host;
    state = loadDraft();

    var langTabs = LANGS.map(function (lang) {
      return '<button type="button" class="lang-tab" role="tab" data-lang="' + lang.id + '" aria-selected="false">' +
        '<span class="lang-dot is-' + lang.id + '"></span><span>' + lang.label + '</span></button>';
    }).join('');

    el.innerHTML =
      '<div class="coding-shell">' +
        '<div class="tool-head">' +
          '<div class="tool-head-main">' +
            '<div class="tool-titles">' +
              '<span class="eyebrow">KODLAMA MERKEZİ</span>' +
              '<input class="project-name-input" data-role="project-name" maxlength="70" aria-label="Proje adı" />' +
              '<span class="save-status" data-role="save-status">Taslak</span>' +
            '</div>' +
          '</div>' +
          '<div class="tool-head-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="export">' + XSX.icon('download') + '<span>Dışa aktar</span></button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-role="save">' + XSX.icon('save') + '<span>Kaydet</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="ai-prompt-bar">' +
          '<span class="prompt-icon">' + XSX.icon('sparkles') + '</span>' +
          '<input type="text" class="input prompt-input" data-role="prompt" maxlength="500" placeholder="Ne üretmek istersin? Örn. cam efektli bir sayaç sayfası" aria-label="AI üretim isteği" />' +
          '<button type="button" class="btn btn-primary btn-sm ai-btn" data-role="ai-btn">' + XSX.icon('sparkles') + '<span>AI ile üret</span></button>' +
          '<span class="ai-hint" data-role="ai-hint"></span>' +
        '</div>' +
        '<div class="coding-grid">' +
          '<section class="editor-panel">' +
            '<div class="editor-bar">' +
              '<div class="lang-tabs" role="tablist" aria-label="Kod dili">' + langTabs + '</div>' +
              '<div class="editor-tools">' +
                '<button type="button" class="icon-btn" data-role="copy" title="Aktif kodu kopyala">' + XSX.icon('copy') + '</button>' +
                '<button type="button" class="icon-btn" data-role="clear-code" title="Aktif dili temizle">' + XSX.icon('trash') + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="template-bar">' +
              '<select class="select select-sm" data-role="template">' + templateOptions() + '</select>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="load-template">' + XSX.icon('refresh') + '<span>Şablonu yükle</span></button>' +
              '<span class="editor-stats" data-role="editor-stats"></span>' +
            '</div>' +
            '<textarea class="code-editor" data-role="editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Kod editörü"></textarea>' +
          '</section>' +
          '<section class="preview-panel">' +
            '<div class="preview-bar">' +
              '<span class="preview-title" data-role="preview-title"><i></i> Canlı Önizleme</span>' +
              '<span class="preview-meta" data-role="preview-meta">Hazır</span>' +
              '<div class="preview-actions">' +
                '<button type="button" class="btn btn-ghost btn-sm auto-preview-btn" data-role="auto-preview" aria-pressed="true" title="Canlı önizleme">' + XSX.icon('refresh') + '<span>Canlı</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="run">' + XSX.icon('play') + '<span>Çalıştır</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="newtab">' + XSX.icon('external') + '<span>Yeni sekme</span></button>' +
              '</div>' +
            '</div>' +
            '<div class="preview-body">' +
              '<iframe class="preview-frame" data-role="preview" title="Kod önizleme" sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"></iframe>' +
              '<div class="python-view" data-role="python-view" hidden>' +
                '<span class="python-icon">' + XSX.icon('python') + '</span>' +
                '<h3>Python tarayıcıda çalışmaz</h3>' +
                '<p>Bu kod güvenlik nedeniyle tarayıcıda yürütülmez. Kodu kopyalayıp Python 3 kurulu bir ortamda çalıştırabilir veya .py dosyası olarak indirebilirsin.</p>' +
                '<div class="python-actions">' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-role="copy-python">' + XSX.icon('copy') + '<span>Kodu kopyala</span></button>' +
                  '<button type="button" class="btn btn-primary btn-sm" data-role="download-python">' + XSX.icon('download') + '<span>.py indir</span></button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="preview-console">' +
              '<div class="console-head">' +
                '<span>Konsol / Hatalar</span>' +
                '<span class="console-badge" data-role="error-badge">0</span>' +
                '<button type="button" class="console-clear" data-role="clear-console">temizle</button>' +
              '</div>' +
              '<div class="console-log" data-role="console-log"></div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';

    refs.nameInput = el.querySelector('[data-role="project-name"]');
    refs.saveStatus = el.querySelector('[data-role="save-status"]');
    refs.prompt = el.querySelector('[data-role="prompt"]');
    refs.aiBtn = el.querySelector('[data-role="ai-btn"]');
    refs.aiHint = el.querySelector('[data-role="ai-hint"]');
    refs.langTabs = Array.prototype.slice.call(el.querySelectorAll('[data-lang]'));
    refs.editor = el.querySelector('[data-role="editor"]');
    refs.editorStats = el.querySelector('[data-role="editor-stats"]');
    refs.templateSelect = el.querySelector('[data-role="template"]');
    refs.previewFrame = el.querySelector('[data-role="preview"]');
    refs.pythonView = el.querySelector('[data-role="python-view"]');
    refs.previewTitle = el.querySelector('[data-role="preview-title"]');
    refs.previewMeta = el.querySelector('[data-role="preview-meta"]');
    refs.consoleLog = el.querySelector('[data-role="console-log"]');
    refs.errorBadge = el.querySelector('[data-role="error-badge"]');
    refs.runBtn = el.querySelector('[data-role="run"]');
    refs.newTabBtn = el.querySelector('[data-role="newtab"]');
    refs.autoBtn = el.querySelector('[data-role="auto-preview"]');

    refs.nameInput.value = state.name;
    refs.editor.value = state[state.lang] || '';
    refs.autoBtn.setAttribute('aria-pressed', state.autoPreview ? 'true' : 'false');
    refs.autoBtn.classList.toggle('is-on', state.autoPreview);
    clearConsole(true);
    syncEditor();
    updateAiHint();

    refs.langTabs.forEach(function (tab) {
      tab.addEventListener('click', function () { switchLang(tab.getAttribute('data-lang')); });
    });

    refs.editor.addEventListener('input', function () {
      state[state.lang] = refs.editor.value;
      updateStats();
      saveDraftSoon();
      schedulePreview();
    });

    refs.editor.addEventListener('keydown', function (event) {
      if (event.key === 'Tab') {
        event.preventDefault();
        var start = refs.editor.selectionStart;
        var end = refs.editor.selectionEnd;
        refs.editor.value = refs.editor.value.slice(0, start) + '  ' + refs.editor.value.slice(end);
        refs.editor.selectionStart = refs.editor.selectionEnd = start + 2;
        state[state.lang] = refs.editor.value;
        saveDraftSoon();
        schedulePreview();
      }
    });

    refs.nameInput.addEventListener('input', function () {
      state.name = refs.nameInput.value.slice(0, 70) || 'Yeni Kod Projesi';
      saveDraftSoon();
    });

    refs.templateSelect.innerHTML = templateOptions();
    el.querySelector('[data-role="load-template"]').addEventListener('click', function () {
      loadTemplate(refs.templateSelect.value);
    });

    el.querySelector('[data-role="copy"]').addEventListener('click', function () {
      u.copyText(state[state.lang] || '').then(function () { XSX.notify.success('Kod kopyalandı.'); })
        .catch(function () { XSX.notify.warn('Kod kopyalanamadı.'); });
    });

    el.querySelector('[data-role="clear-code"]').addEventListener('click', function () {
      var label = LANGS.filter(function (l) { return l.id === state.lang; })[0].label;
      XSX.confirm({
        title: label + ' kodu temizlensin mi?',
        message: 'Yalnızca aktif sekmedeki kod silinecek. Bu işlem geri alınamaz.',
        confirmLabel: 'Temizle',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        state[state.lang] = '';
        refs.editor.value = '';
        saveDraftSoon();
        updateStats();
        if (state.lang !== 'python') schedulePreview();
        XSX.notify.success(label + ' alanı temizlendi.');
      });
    });

    el.querySelector('[data-role="save"]').addEventListener('click', saveProject);
    el.querySelector('[data-role="export"]').addEventListener('click', openExportModal);
    refs.runBtn.addEventListener('click', function () {
      if (state.lang === 'python') { XSX.notify.info('Python kodu tarayıcıda çalıştırılmaz.'); return; }
      runPreview();
    });
    refs.newTabBtn.addEventListener('click', openInNewTab);
    refs.autoBtn.addEventListener('click', function () {
      state.autoPreview = !state.autoPreview;
      refs.autoBtn.setAttribute('aria-pressed', state.autoPreview ? 'true' : 'false');
      refs.autoBtn.classList.toggle('is-on', state.autoPreview);
      saveDraftSoon();
      XSX.notify.info(state.autoPreview ? 'Canlı önizleme açık.' : 'Canlı önizleme kapalı; “Çalıştır” ile yenile.');
      if (state.autoPreview) schedulePreview();
    });

    refs.aiBtn.addEventListener('click', runGeneration);
    refs.prompt.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); runGeneration(); }
    });

    el.querySelector('[data-role="clear-console"]').addEventListener('click', function () { clearConsole(false); });
    el.querySelector('[data-role="copy-python"]').addEventListener('click', function () {
      u.copyText(state.python || '').then(function () { XSX.notify.success('Python kodu kopyalandı.'); })
        .catch(function () { XSX.notify.warn('Kod kopyalanamadı.'); });
    });
    el.querySelector('[data-role="download-python"]').addEventListener('click', exportPython);

    window.addEventListener('message', function (event) {
      var data = event.data;
      if (!data || data.__xsxPreview !== true) return;
      if (refs.previewFrame && event.source && event.source !== refs.previewFrame.contentWindow) return;
      if (data.type === 'error') addLog('error', data.message);
      else addLog('console', data.message);
    });

    XSX.bus.on('settings:changed', updateAiHint);

    setTimeout(function () {
      refs.editor.style.height = '100%';
      runPreview();
      if (pendingParams) { showParams(pendingParams); pendingParams = null; }
    }, 80);
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.coding = {
    key: 'coding',
    title: 'Kodlama Merkezi',
    subtitle: 'HTML, CSS, JavaScript ve Python',
    icon: 'code',
    group: 'ÜRETİM',
    order: 4,
    fixed: true,
    mount: mount,
    onShow: function (params) {
      if (!el) { pendingParams = params || {}; return; }
      showParams(params);
    }
  };
})(window.XSX = window.XSX || {});
