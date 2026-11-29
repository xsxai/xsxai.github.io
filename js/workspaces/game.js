/* XSX AI — Oyun Stüdyosu */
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
  var errors = 0;
  var pendingParams = null;
  var lastIdea = -1;
  var BEST_KEY = 'xsx.game.best.v1';
  var GAME_RUN = 'game-run.html';

  function recordScore(value) {
    var key = (state && state.gameId) || 'ozel';
    var map = stor.get(BEST_KEY, {}) || {};
    if (value > (Number(map[key]) || 0)) {
      map[key] = value;
      stor.set(BEST_KEY, map);
    }
    var best = Math.max(value, Number(map[key]) || 0);
    if (refs.score) {
      refs.score.hidden = false;
      refs.score.textContent = 'Skor ' + value + ' • Rekor ' + best;
    }
  }

  var BOOT = '<script>(function(){' +
    'function send(type,message){try{parent.postMessage({__xsxGame:true,type:type,message:String(message)},"*");}catch(e){}}' +
    'var mem={};function shim(){return {getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(mem,k)?mem[k]:null;},' +
      'setItem:function(k,v){mem[String(k)]=String(v);},removeItem:function(k){delete mem[String(k)];},clear:function(){mem={};},' +
      'key:function(i){var ks=Object.keys(mem);return i>=0&&i<ks.length?ks[i]:null;},get length(){return Object.keys(mem).length;}};}' +
    'try{window.localStorage.getItem("__xsx_probe");}catch(e){try{Object.defineProperty(window,"localStorage",{configurable:true,value:shim()});}catch(e2){}}' +
    'try{window.sessionStorage.getItem("__xsx_probe");}catch(e){try{Object.defineProperty(window,"sessionStorage",{configurable:true,value:shim()});}catch(e2){}}' +
    'window.addEventListener("error",function(e){var m=e.message||"Bilinmeyen hata";if(e.lineno){m+=" (satır "+e.lineno+")";}send("error",m);});' +
    'window.addEventListener("unhandledrejection",function(e){var r=e.reason;send("error","Yakalanmamış söz: "+(r&&r.message?r.message:String(r)));});' +
    'window.__xsxScore=function(score,label){try{parent.postMessage({__xsxGame:true,type:"score",score:Number(score)||0,label:String(label||"")},"*");}catch(e){}};' +
    'var oe=console.error;console.error=function(){var a=Array.prototype.slice.call(arguments).join(" ");send("console",a);oe.apply(console,arguments);};' +
    '})();<' + '/script>';

  function defaultState() {
    var game = XSX.defaultGame || { code: '', id: '', title: 'Oyun' };
    return {
      code: game.code || '',
      name: (game.title || 'Neon Oyun') + ' Projesi',
      projectId: '',
      gameId: game.id || '',
      prompt: ''
    };
  }

  function loadDraft() {
    var draft = stor.get(KEYS.gameDraft, null);
    var base = defaultState();
    if (!draft || typeof draft !== 'object') return base;
    if (typeof draft.code === 'string' && draft.code.trim()) base.code = draft.code;
    if (typeof draft.name === 'string' && draft.name.trim()) base.name = draft.name.slice(0, 70);
    if (typeof draft.projectId === 'string') base.projectId = draft.projectId;
    if (typeof draft.gameId === 'string') base.gameId = draft.gameId;
    if (typeof draft.prompt === 'string') base.prompt = draft.prompt.slice(0, 500);
    return base;
  }

  function saveDraftSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraftNow, 400);
  }

  function saveDraftNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    var ok = stor.set(KEYS.gameDraft, {
      code: state.code,
      name: state.name,
      projectId: state.projectId,
      gameId: state.gameId,
      prompt: state.prompt,
      updatedAt: Date.now()
    });
    if (refs.saveStatus) {
      refs.saveStatus.textContent = ok ? 'Taslak kaydedildi • ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : 'Taslak kaydedilemedi';
      refs.saveStatus.classList.toggle('is-error', !ok);
    }
  }

  function previewDoc() {
    var code = state.code || '';
    if (/<html[\s>]/i.test(code) || /<!doctype/i.test(code)) {
      if (/<head[^>]*>/i.test(code)) return code.replace(/<head([^>]*)>/i, '<head$1>' + BOOT);
      if (/<html[^>]*>/i.test(code)) return code.replace(/<html([^>]*)>/i, '<html$1><head>' + BOOT + '</head>');
      return BOOT + code;
    }
    return '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      BOOT + '<style>html,body{margin:0;min-height:100%;background:#050a12;color:#eaf5ff;font-family:system-ui,sans-serif}</style></head><body>' +
      code + '</body></html>';
  }

  function addError(message) {
    errors += 1;
    if (refs.errorBadge) {
      refs.errorBadge.textContent = String(errors);
      refs.errorBadge.classList.add('has-errors');
    }
    if (refs.log) {
      refs.log.hidden = false;
      var row = document.createElement('div');
      row.className = 'console-row is-error';
      row.innerHTML = '<span class="console-time">' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</span>' +
        '<span class="console-text">' + u.escapeHTML(String(message || '')) + '</span>';
      refs.log.appendChild(row);
      while (refs.log.children.length > 25) refs.log.removeChild(refs.log.firstChild);
      refs.log.scrollTop = refs.log.scrollHeight;
    }
  }

  function resetErrors() {
    errors = 0;
    if (refs.errorBadge) {
      refs.errorBadge.textContent = '0';
      refs.errorBadge.classList.remove('has-errors');
    }
    if (refs.log) {
      refs.log.innerHTML = '';
      refs.log.hidden = true;
    }
  }

  function deliverPreview() {
    if (!refs.frame || !refs.frame.contentWindow) return;
    try {
      refs.frame.contentWindow.postMessage({ __xsxGameRun: true, html: previewDoc() }, '*');
    } catch (error) {
      addError('Önizleme aktarılamadı: ' + error.message);
    }
  }

  function runPreview(restart, focus) {
    if (!refs.frame) return;
    resetErrors();
    try {
      refs.frame.onload = deliverPreview;
      refs.frame.src = GAME_RUN + '?t=' + Date.now();
      if (refs.score) refs.score.hidden = true;
      if (refs.previewMeta) refs.previewMeta.textContent = restart ? 'Yeniden başlatıldı' : 'Çalışıyor';
      if (focus) {
        setTimeout(function () {
          try { refs.frame.focus(); } catch (e) { /* yoksay */ }
        }, 160);
      }
    } catch (error) {
      addError('Önizleme yüklenemedi: ' + error.message);
    }
  }

  function togglePlayFull(on) {
    if (!refs.shell) return;
    var next = typeof on === 'boolean' ? on : !refs.shell.classList.contains('is-fs');
    refs.shell.classList.toggle('is-fs', next);
    document.body.classList.toggle('game-fs', next);
    if (refs.playFsBtn) {
      refs.playFsBtn.innerHTML = XSX.icon(next ? 'collapse' : 'expand') + '<span>' + (next ? 'Küçült' : 'Büyüt') + '</span>';
      refs.playFsBtn.setAttribute('title', next ? 'Küçük görünüme dön (Esc)' : 'Oyunu büyüt');
    }
    if (next) {
      setTimeout(function () {
        try { refs.frame.focus(); } catch (e) { /* yoksay */ }
      }, 120);
    }
  }

  function schedulePreview() {
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = setTimeout(function () { previewTimer = null; runPreview(false); }, 800);
  }

  function updateStats() {
    if (!refs.editor) return;
    var value = refs.editor.value;
    if (refs.editorStats) refs.editorStats.textContent = (value ? value.split('\n').length : 0) + ' satır • ' + value.length + ' karakter';
  }

  function applyGame(game, notify) {
    if (!game) return;
    state.code = game.code || '';
    state.gameId = game.id || '';
    if (!state.projectId) {
      state.name = (game.title || 'Oyun') + ' Projesi';
      refs.nameInput.value = state.name;
    }
    refs.editor.value = state.code;
    if (refs.templateSelect) refs.templateSelect.value = game.id;
    updateStats();
    saveDraftSoon();
    runPreview(true, true);
    if (notify !== false) XSX.notify.success('“' + game.title + '” oyunu yüklendi.');
  }

  function openGallery() {
    var body = document.createElement('div');
    body.className = 'game-gallery';
    (XSX.games || []).forEach(function (game) {
      var card = document.createElement('article');
      card.className = 'game-card';
      card.style.setProperty('--game-accent', game.accent || '#2ee6d6');
      card.innerHTML =
        '<div class="game-card-top"><span class="game-card-icon">' + XSX.icon('game') + '</span>' +
          '<div><h3>' + u.escapeHTML(game.title) + '</h3><span class="game-tag">' + u.escapeHTML(game.accent ? 'Neon seri' : 'Şablon') + '</span></div></div>' +
        '<p>' + u.escapeHTML(game.description) + '</p>' +
        '<div class="game-howto"><strong>Nasıl oynanır?</strong><span>' + u.escapeHTML(game.howto) + '</span></div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.innerHTML = XSX.icon('play') + '<span>Yükle ve oyna</span>';
      btn.addEventListener('click', function () {
        XSX.closeModal();
        applyGame(game, true);
      });
      card.appendChild(btn);
      body.appendChild(card);
    });
    XSX.modal({
      title: 'Oyun şablonları',
      subtitle: 'Hepsi tek dosya HTML • tarayıcıda çalışır',
      body: body,
      size: 'xl',
      actions: [{ label: 'Kapat', variant: 'ghost' }]
    });
  }

  function openIdeaModal() {
    var ideas = XSX.gameIdeas || [];
    if (!ideas.length) { XSX.notify.info('Fikir listesi boş.'); return; }
    function nextIdea() {
      var index = Math.floor(Math.random() * ideas.length);
      if (ideas.length > 1 && index === lastIdea) index = (index + 1) % ideas.length;
      lastIdea = index;
      return ideas[index];
    }
    var current = lastIdea >= 0 && ideas[lastIdea] ? ideas[lastIdea] : nextIdea();
    var body = document.createElement('div');
    body.className = 'idea-modal';
    body.innerHTML =
      '<span class="idea-spark">' + XSX.icon('sparkles') + '</span>' +
      '<p class="idea-text" data-idea-text>' + u.escapeHTML(current) + '</p>' +
      '<p class="hint">Fikirler yerel olarak üretilir. “AI ile üret” gerçek model bağlıysa tam oyun kodunu yazar.</p>';
    var textEl = body.querySelector('[data-idea-text]');

    XSX.modal({
      title: 'Oyun fikri üretici',
      subtitle: 'Tıkla, yeni bir fikir al',
      body: body,
      size: 'lg',
      actions: [
        {
          label: 'Başka fikir', icon: 'refresh', variant: 'ghost',
          onClick: function () { textEl.textContent = nextIdea(); return false; }
        },
        {
          label: 'Şablonlar', icon: 'game', variant: 'ghost',
          onClick: function () { setTimeout(openGallery, 80); }
        },
        {
          label: 'AI ile üret', icon: 'sparkles', variant: 'primary',
          onClick: function () {
            if (!XSX.ai.isReady()) {
              XSX.notify.warn('AI ile oyun üretmek için Ayarlar’dan API anahtarı bağlamalısın.');
              return false;
            }
            refs.prompt.value = textEl.textContent;
            state.prompt = refs.prompt.value;
            generate(textEl.textContent);
            return true;
          }
        }
      ]
    });
  }

  function generate(promptOverride) {
    if (generating) return;
    if (!XSX.ai.isReady()) {
      XSX.notify.warn('AI ile oyun üretmek için Ayarlar’dan API anahtarı bağlamalısın. Şu an gerçek model bağlı değil; hazır şablonları kullanabilirsin.');
      return;
    }
    var prompt = String(promptOverride || refs.prompt.value || '').trim();
    if (!prompt) {
      XSX.notify.warn('Oyun fikrini yaz veya “Fikir üret” ile başla.');
      refs.prompt.focus();
      return;
    }
    state.prompt = prompt;
    generating = true;
    refs.aiBtn.disabled = true;
    refs.aiBtn.innerHTML = '<span class="spinner"></span><span>Üretiliyor…</span>';
    XSX.robot.setState('thinking');
    XSX.ai.generateHTML(prompt, 'game').then(function (code) {
      code = String(code || '').trim();
      if (!code) throw new Error('Model boş yanıt döndürdü.');
      if (!/<(script|canvas|body)[\s>]/i.test(code)) {
        throw new Error('Model geçerli bir HTML oyunu döndürmedi. Fikri sadeleştirip yeniden dene.');
      }
      state.code = code;
      state.gameId = 'custom';
      refs.editor.value = code;
      updateStats();
      saveDraftSoon();
      runPreview(true, true);
      XSX.notify.success('Oyun üretildi. Önizlemede hemen oynayabilirsin.');
      XSX.robot.setState('idle');
    }).catch(function (error) {
      console.warn('[XSX oyun] üretim hatası:', error);
      XSX.notify.error('Oyun üretilemedi: ' + (error.message || 'bilinmeyen hata'));
      XSX.robot.setState('error');
      setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1800);
    }).then(function () {
      generating = false;
      refs.aiBtn.disabled = false;
      refs.aiBtn.innerHTML = XSX.icon('sparkles') + '<span>AI ile üret</span>';
    });
  }

  function slug() {
    var value = u.fold(state.name || 'xsx-oyun');
    value = value.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return value || 'xsx-oyun';
  }

  function saveProject() {
    var name = (refs.nameInput.value || '').trim() || 'Oyun Projesi';
    refs.nameInput.value = name;
    state.name = name.slice(0, 70);
    var data = { code: state.code, gameId: state.gameId, prompt: state.prompt };
    try {
      var project;
      if (state.projectId) {
        try {
          project = XSX.projects.update(state.projectId, { name: state.name, data: data });
        } catch (error) {
          if (String(error.message).indexOf('bulunamadı') === -1) throw error;
          state.projectId = '';
        }
      }
      if (!state.projectId) {
        project = XSX.projects.create({ name: state.name, type: 'game', data: data });
        state.projectId = project.id;
      }
      saveDraftNow();
      if (refs.saveStatus) {
        refs.saveStatus.textContent = 'Proje kaydedildi • ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        refs.saveStatus.classList.remove('is-error');
      }
      XSX.notify.success('Oyun projesi kaydedildi: ' + project.name);
    } catch (error) {
      XSX.notify.error(error.message || 'Proje kaydedilemedi.');
    }
  }

  function download() {
    u.downloadText(slug() + '.html', state.code);
    XSX.notify.success('Oyun HTML dosyası indirildi.');
  }

  function openNewTab() {
    var win = null;
    try { win = window.open(GAME_RUN + '?t=' + Date.now(), '_blank'); } catch (e) { win = null; }
    if (!win) {
      XSX.notify.warn('Yeni sekme açılamadı. Açılır pencerelere izin ver.');
      return;
    }
    var html = previewDoc();
    function send() {
      try { win.postMessage({ __xsxGameRun: true, html: html }, '*'); } catch (e) { /* yoksay */ }
    }
    try { win.addEventListener('load', send); } catch (e) { /* yoksay */ }
    setTimeout(send, 900);
    setTimeout(function () { try { win.opener = null; } catch (e) { /* yoksay */ } }, 1500);
  }

  function openProject(projectId) {
    var project = XSX.projects.get(projectId);
    if (!project) { XSX.notify.warn('Proje bulunamadı.'); return; }
    if (project.type !== 'game') { XSX.notify.warn('Bu proje oyun projesi değil.'); return; }
    var data = project.data || {};
    state.code = typeof data.code === 'string' ? data.code : '';
    state.gameId = data.gameId || '';
    state.prompt = typeof data.prompt === 'string' ? data.prompt : '';
    state.projectId = project.id;
    state.name = project.name;
    refs.nameInput.value = project.name;
    refs.prompt.value = state.prompt;
    refs.editor.value = state.code;
    if (refs.templateSelect && state.gameId) refs.templateSelect.value = state.gameId;
    updateStats();
    saveDraftNow();
    runPreview(true, true);
    XSX.notify.success('Oyun projesi açıldı: ' + project.name);
  }

  function showParams(params) {
    if (!params || typeof params !== 'object') return;
    if (params.projectId) { openProject(params.projectId); return; }
    if (params.prompt) {
      refs.prompt.value = String(params.prompt).slice(0, 500);
      state.prompt = refs.prompt.value;
      if (params.autoGenerate && XSX.ai.isReady()) generate();
      else {
        refs.prompt.focus();
        XSX.notify.info('Oyun isteğin buraya taşındı. “AI ile üret” ile başlatabilirsin.');
      }
    }
  }

  function mount(host) {
    el = host;
    state = loadDraft();

    el.innerHTML =
      '<div class="game-shell" data-role="shell">' +
        '<div class="tool-head">' +
          '<div class="tool-head-main">' +
            '<div class="tool-titles">' +
              '<span class="eyebrow">OYUN STÜDYOSU</span>' +
              '<div class="game-title-row">' +
                '<input class="project-name-input" data-role="project-name" maxlength="70" aria-label="Oyun projesi adı" />' +
                '<span class="save-status" data-role="save-status">Taslak</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="tool-head-actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="gallery">' + XSX.icon('game') + '<span>Şablonlar</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="download">' + XSX.icon('download') + '<span>İndir</span></button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-role="save">' + XSX.icon('save') + '<span>Kaydet</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="ai-prompt-bar">' +
          '<span class="prompt-icon">' + XSX.icon('sparkles') + '</span>' +
          '<input type="text" class="input prompt-input" data-role="prompt" maxlength="500" placeholder="Oyun fikrini yaz: örn. uzayda yıldız toplayan neon bir gemi" aria-label="Oyun üretim isteği" />' +
          '<button type="button" class="btn btn-ghost btn-sm" data-role="idea">' + XSX.icon('wand') + '<span>Fikir üret</span></button>' +
          '<button type="button" class="btn btn-primary btn-sm ai-btn" data-role="ai-btn">' + XSX.icon('sparkles') + '<span>AI ile üret</span></button>' +
          '<span class="ai-hint" data-role="ai-hint"></span>' +
        '</div>' +
        '<div class="game-grid">' +
          '<section class="game-editor-panel">' +
            '<div class="editor-bar">' +
              '<span class="preview-title"><i></i> Oyun Kodu</span>' +
              '<div class="editor-tools">' +
                '<select class="select select-sm" data-role="template">' +
                  (XSX.games || []).map(function (game) { return '<option value="' + game.id + '">' + u.escapeHTML(game.title) + '</option>'; }).join('') +
                '</select>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="load-template">' + XSX.icon('refresh') + '<span>Yükle</span></button>' +
                '<button type="button" class="icon-btn" data-role="copy" title="Kodu kopyala">' + XSX.icon('copy') + '</button>' +
              '</div>' +
            '</div>' +
            '<textarea class="code-editor game-editor" data-role="editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Oyun kodu"></textarea>' +
            '<div class="editor-footer">' +
              '<span class="editor-stats" data-role="editor-stats"></span>' +
              '<span class="editor-footer-hint">Tek dosya HTML • Canvas + klavye + dokunmatik</span>' +
            '</div>' +
          '</section>' +
          '<section class="game-preview-panel">' +
            '<div class="preview-bar">' +
              '<span class="preview-title" data-role="preview-title"><i></i> Oyun Önizlemesi</span>' +
              '<span class="preview-meta" data-role="preview-meta">Hazır</span>' +
              '<span class="preview-score" data-role="score" hidden>Skor 0 • Rekor 0</span>' +
              '<div class="preview-actions">' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="restart">' + XSX.icon('refresh') + '<span>Yeniden başlat</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="play-fs" title="Oyunu büyüt">' + XSX.icon('expand') + '<span>Büyüt</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="run">' + XSX.icon('play') + '<span>Çalıştır</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="newtab">' + XSX.icon('external') + '<span>Yeni sekme</span></button>' +
              '</div>' +
            '</div>' +
            '<div class="game-frame-wrap">' +
              '<iframe class="game-frame" data-role="frame" tabindex="0" title="Oyun önizleme" sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"></iframe>' +
            '</div>' +
            '<div class="game-console">' +
              '<div class="console-head">' +
                '<span>Oyun hataları</span>' +
                '<span class="console-badge" data-role="error-badge">0</span>' +
                '<button type="button" class="console-clear" data-role="clear-errors">temizle</button>' +
              '</div>' +
              '<div class="console-log" data-role="log" hidden></div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';

    refs.nameInput = el.querySelector('[data-role="project-name"]');
    refs.saveStatus = el.querySelector('[data-role="save-status"]');
    refs.prompt = el.querySelector('[data-role="prompt"]');
    refs.aiBtn = el.querySelector('[data-role="ai-btn"]');
    refs.aiHint = el.querySelector('[data-role="ai-hint"]');
    refs.editor = el.querySelector('[data-role="editor"]');
    refs.editorStats = el.querySelector('[data-role="editor-stats"]');
    refs.templateSelect = el.querySelector('[data-role="template"]');
    refs.frame = el.querySelector('[data-role="frame"]');
    refs.previewMeta = el.querySelector('[data-role="preview-meta"]');
    refs.score = el.querySelector('[data-role="score"]');
    refs.errorBadge = el.querySelector('[data-role="error-badge"]');
    refs.log = el.querySelector('[data-role="log"]');
    refs.shell = el.querySelector('[data-role="shell"]');
    refs.playFsBtn = el.querySelector('[data-role="play-fs"]');

    refs.nameInput.value = state.name;
    refs.prompt.value = state.prompt || '';
    refs.editor.value = state.code;
    if (state.gameId && refs.templateSelect) refs.templateSelect.value = state.gameId;
    updateStats();
    updateAiHint();

    refs.editor.addEventListener('input', function () {
      state.code = refs.editor.value;
      updateStats();
      saveDraftSoon();
      schedulePreview();
    });

    refs.editor.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      var start = refs.editor.selectionStart;
      var end = refs.editor.selectionEnd;
      refs.editor.value = refs.editor.value.slice(0, start) + '  ' + refs.editor.value.slice(end);
      refs.editor.selectionStart = refs.editor.selectionEnd = start + 2;
      state.code = refs.editor.value;
      saveDraftSoon();
      schedulePreview();
    });

    refs.nameInput.addEventListener('input', function () {
      state.name = refs.nameInput.value.slice(0, 70) || 'Oyun Projesi';
      saveDraftSoon();
    });
    refs.prompt.addEventListener('input', function () {
      state.prompt = refs.prompt.value.slice(0, 500);
      saveDraftSoon();
    });
    refs.prompt.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); generate(); }
    });

    el.querySelector('[data-role="gallery"]').addEventListener('click', openGallery);
    el.querySelector('[data-role="idea"]').addEventListener('click', openIdeaModal);
    el.querySelector('[data-role="save"]').addEventListener('click', saveProject);
    el.querySelector('[data-role="download"]').addEventListener('click', download);
    el.querySelector('[data-role="copy"]').addEventListener('click', function () {
      u.copyText(state.code).then(function () { XSX.notify.success('Oyun kodu kopyalandı.'); })
        .catch(function () { XSX.notify.warn('Kod kopyalanamadı.'); });
    });
    el.querySelector('[data-role="load-template"]').addEventListener('click', function () {
      var game = XSX.gameById(refs.templateSelect.value);
      if (!game) return;
      if (state.code.trim() && state.code !== game.code) {
        XSX.confirm({
          title: 'Şablon yüklensin mi?',
          message: 'Mevcut oyun kodu yeni şablonla değiştirilecek. Taslağın otomatik kaydediliyor.',
          confirmLabel: 'Yükle'
        }).then(function (ok) { if (ok) applyGame(game, true); });
      } else {
        applyGame(game, true);
      }
    });
    el.querySelector('[data-role="run"]').addEventListener('click', function () { runPreview(true, true); });
    el.querySelector('[data-role="restart"]').addEventListener('click', function () {
      runPreview(true, true);
      XSX.notify.info('Oyun yeniden başlatıldı.');
    });
    refs.playFsBtn.addEventListener('click', function () { togglePlayFull(); });
    window.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && refs.shell && refs.shell.classList.contains('is-fs')) {
        togglePlayFull(false);
      }
    });
    el.querySelector('[data-role="newtab"]').addEventListener('click', openNewTab);
    el.querySelector('[data-role="clear-errors"]').addEventListener('click', function () {
      resetErrors();
      XSX.notify.info('Hata paneli temizlendi.');
    });
    refs.aiBtn.addEventListener('click', function () { generate(); });

    window.addEventListener('message', function (event) {
      var data = event.data;
      if (!data || data.__xsxGame !== true) return;
      if (refs.frame && event.source && event.source !== refs.frame.contentWindow) return;
      if (data.type === 'error') addError(data.message);
      if (data.type === 'score') recordScore(Math.max(0, Math.round(Number(data.score) || 0)));
    });

    XSX.bus.on('settings:changed', updateAiHint);

    setTimeout(function () {
      runPreview(false);
      if (pendingParams) { showParams(pendingParams); pendingParams = null; }
    }, 100);
  }

  function updateAiHint() {
    if (!refs.aiHint) return;
    var ready = XSX.ai.isReady();
    refs.aiHint.textContent = ready
      ? 'Bağlı model: ' + (XSX.settings.apiModel || 'API') + ' • oyun kodu API ile üretilir'
      : 'API anahtarı yok — hazır şablonlar ve fikir üretici yerel çalışır.';
    refs.aiHint.classList.toggle('is-warn', !ready);
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.game = {
    key: 'game',
    title: 'Oyun Geliştirme',
    subtitle: 'Fikirden oynanabilir oyuna',
    icon: 'game',
    group: 'ÜRETİM',
    order: 5,
    fixed: true,
    mount: mount,
    onShow: function (params) {
      if (!el) { pendingParams = params || {}; return; }
      showParams(params);
    }
  };
})(window.XSX = window.XSX || {});
