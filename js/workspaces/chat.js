/* XSX AI — Normal ve Türkçe sohbet çalışma alanları */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var stor = XSX.storage;
  var KEYS = stor.KEYS;

  var MODES = {
    normal: {
      key: 'normal',
      workspace: 'chat',
      title: 'Normal Sohbet',
      subtitle: 'Günlük konuşma, hızlı komutlar ve akıllı yanıtlar',
      badge: 'Normal',
      placeholder: 'Bir şey yaz veya “YouTube aç” gibi bir komut dene…',
      heroTitle: 'Merhaba, ben XSX.',
      heroText: 'Sorularını yanıtlayabilir, site açabilir, kod ve oyun üretebilirim. Sesli yanıt için mikrofonu kullanabilirsin.',
      chips: ['Bana bir oyun fikri ver', 'YouTube aç', 'Kodlama merkezine git', '12 x 8 kaç eder?']
    },
    turkish: {
      key: 'turkish',
      workspace: 'turkish',
      title: 'Türkçe Sohbet',
      subtitle: 'Günlük Türkçe, kısaltmalar ve samimi konuşma',
      badge: 'Türkçe',
      placeholder: 'Selam, sıkıldım, naber… doğal Türkçe ile yaz.',
      heroTitle: 'Türkçe sohbet için buradayım.',
      heroText: 'Yazım hatalarını, kısaltmaları ve günlük konuşma dilini anlamaya çalışırım. Bağlama göre doğal yanıt veririm.',
      chips: ['Selam', 'Sıkıldım', 'Ne yapabilirsin?', 'Bana bir şaka yap']
    }
  };

  function loadStore() {
    var value = stor.get(KEYS.chats, null);
    if (!value || !Array.isArray(value.threads)) value = { threads: [], active: {} };
    if (!value.active || typeof value.active !== 'object') value.active = {};
    value.threads = value.threads.filter(function (t) {
      return t && typeof t.id === 'string' && Array.isArray(t.messages);
    });
    return value;
  }

  var store = loadStore();
  var saveTimer = null;
  var warnedStorage = false;

  function persist() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      var ok = stor.set(KEYS.chats, store);
      if (!ok && !warnedStorage) {
        warnedStorage = true;
        XSX.notify.warn('Sohbetler bu tarayıcıya kaydedilemedi. Depolama alanı dolu olabilir.');
      }
    }, 120);
  }

  function threadFor(modeKey) {
    var key = MODES[modeKey].key;
    var id = store.active[key];
    var found = null;
    if (id) {
      for (var i = 0; i < store.threads.length; i++) {
        if (store.threads[i].id === id) { found = store.threads[i]; break; }
      }
    }
    if (!found) {
      found = {
        id: u.uid('chat'),
        mode: key,
        title: 'Yeni sohbet',
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      store.threads.push(found);
      store.active[key] = found.id;
      persist();
    }
    return found;
  }

  function threadsFor(modeKey) {
    return store.threads
      .filter(function (t) { return t.mode === modeKey; })
      .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  }

  function timeLabel(ts) {
    try {
      return new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }

  function sourceLabel(source) {
    if (source === 'api') return 'API';
    if (source === 'command') return 'Komut';
    if (source === 'error') return 'Hata';
    if (source === 'user') return 'Sen';
    return 'Yerel';
  }

  function assistantAvatar() {
    return '<span class="msg-avatar ai">' + XSX.logoMark() + '</span>';
  }

  function modeVoiceLang(modeKey) {
    if (modeKey === 'turkish') return 'tr-TR';
    return (XSX.settings && XSX.settings.assistantLang === 'en') ? 'en-US' : 'tr-TR';
  }

  function buildChat(modeKey) {
    var meta = MODES[modeKey];
    var el = null;
    var thread = null;
    var busy = false;
    var listening = false;
    var micRecording = false;
    var lastMicError = '';
    var refs = {};
    var lastSuggestions = meta.chips.slice();

    var TOOL_LABELS = {
      list_directory: 'Klasör listelendi',
      read_text_file: 'Dosya okundu',
      search_files: 'Dosyalarda arama',
      write_text_file: 'Dosya yazıldı',
      create_directory: 'Klasör oluşturuldu',
      copy_path: 'Kopyalandı',
      move_path: 'Taşındı',
      delete_path: 'Silindi',
      run_command: 'Komut çalıştırıldı',
      open_path: 'Açıldı',
      open_url: 'Adres açıldı',
      clipboard: 'Pano',
      screenshot: 'Ekran görüntüsü',
      system_report: 'Sistem raporu',
      list_services: 'Servisler listelendi',
      service_action: 'Servis işlemi',
      kill_process: 'Süreç kapatıldı',
      startup_items: 'Başlangıç öğeleri',
      network_info: 'Ağ bilgisi',
      network_action: 'Ağ işlemi',
      open_windows_tool: 'Windows aracı açıldı'
    };

    function toolLabel(name) { return TOOL_LABELS[name] || String(name || 'Araç'); }

    function modeLine() {
      var ready = XSX.ai.isReady();
      var model = XSX.settings.apiModel || 'model';
      return ready
        ? 'Gerçek dil modeli bağlı • ' + model
        : 'Yerel mod • API anahtarı yok, bilgi yanıtları sınırlı';
    }

    function refreshModeUi() {
      if (!refs.modeLine) return;
      refs.modeLine.textContent = modeLine();
      refs.modeLine.classList.toggle('is-api', XSX.ai.isReady());
      refs.heroNote.textContent = XSX.ai.isReady()
        ? 'Dil modeli bağlı. Yanıtlar API üzerinden üretilir; anahtar yalnızca bu tarayıcıda durur.'
        : 'Şu an yerel moddayım. Gerçek bir dil modeli bağlı değil; bilgi sorularında sınırlıyım. Ayarlar’dan API anahtarı ekleyebilirsin.';
      updateSoundButton();
    }

    function updateSoundButton() {
      if (!refs.soundBtn) return;
      var on = !!(XSX.settings && XSX.settings.robotSpeak);
      refs.soundBtn.innerHTML = XSX.icon(on ? 'volume' : 'volume-off');
      refs.soundBtn.classList.toggle('is-on', on);
      refs.soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      refs.soundBtn.title = on ? 'Sesli yanıt açık' : 'Sesli yanıt kapalı';
    }

    function scrollBottom(smooth) {
      if (!refs.scroll) return;
      try {
        refs.scroll.scrollTo({ top: refs.scroll.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
      } catch (e) {
        refs.scroll.scrollTop = refs.scroll.scrollHeight;
      }
    }

    function maybeSpeak(text, source) {
      if (!(XSX.settings && XSX.settings.robotSpeak)) return;
      if (source === 'error') return;
      if (!XSX.speech || !XSX.speech.ttsSupported) return;
      try { XSX.speech.speak(XSX.speech.quickSpeech(text), { lang: modeVoiceLang(modeKey), rate: 2 }); }
      catch (e) { /* ses opsiyonel */ }
    }

    function renderHero() {
      if (!refs.hero) return;
      var empty = !thread || !thread.messages.length;
      refs.hero.hidden = !empty;
      refs.messages.hidden = empty;
      if (!empty) return;
      refs.heroChips.innerHTML = meta.chips.map(function (chip) {
        return '<button type="button" class="suggest-chip" data-chip="' + u.escapeHTML(chip) + '">' + u.escapeHTML(chip) + '</button>';
      }).join('');
      refs.heroChips.querySelectorAll('[data-chip]').forEach(function (btn) {
        btn.addEventListener('click', function () { send(btn.getAttribute('data-chip')); });
      });
    }

    function renderChips(list) {
      if (!refs.chips) return;
      var chips = Array.isArray(list) && list.length ? list.slice(0, 5) : lastSuggestions.slice(0, 4);
      refs.chips.innerHTML = chips.map(function (chip) {
        return '<button type="button" class="suggest-chip" data-chip="' + u.escapeHTML(chip) + '">' + u.escapeHTML(chip) + '</button>';
      }).join('');
      refs.chips.querySelectorAll('[data-chip]').forEach(function (btn) {
        btn.addEventListener('click', function () { send(btn.getAttribute('data-chip')); });
      });
    }

    function addActions(container, actions) {
      var valid = (actions || []).filter(function (action) { return action && action.label && (action.url || action.workspace || action.appId); });
      if (!valid.length) return;
      var row = document.createElement('div');
      row.className = 'msg-actions';
      valid.forEach(function (action) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'msg-action';
        btn.innerHTML = XSX.icon(action.type === 'navigate' ? 'arrow-right' : 'external') + '<span>' + u.escapeHTML(action.label) + '</span>';
        btn.addEventListener('click', function () {
          if (action.type === 'open' && action.url) {
            var win = null;
            try { win = window.open(action.url, '_blank'); } catch (e) { win = null; }
            if (!win) XSX.notify.warn('Yeni sekme açılamadı. Tarayıcı açılır pencereleri engellemiş olabilir.');
            else { try { win.opener = null; } catch (e) { /* yoksay */ } }
          } else if (action.type === 'navigate' && action.workspace) {
            XSX.openWorkspace(action.workspace, action.params || {});
          } else if (action.type === 'app' && action.appId) {
            if (XSX.appsWorkspace && XSX.appsWorkspace.openTool) XSX.appsWorkspace.openTool(action.appId);
            else XSX.notify.warn('Uygulama şu anda açılamıyor.');
          }
        });
        row.appendChild(btn);
      });
      container.appendChild(row);
    }

    function animateText(node, text) {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var full = String(text || '');
      if (full.length < 24) return;
      var startedAt = 0;
      var duration = Math.min(1100, Math.max(320, full.length * 5));
      node.textContent = '';
      function step(now) {
        if (!startedAt) startedAt = now;
        var ratio = Math.min(1, (now - startedAt) / duration);
        var count = Math.max(1, Math.floor(full.length * ratio));
        node.textContent = full.slice(0, count);
        if (ratio < 1) window.requestAnimationFrame(step);
        else node.textContent = full;
      }
      window.requestAnimationFrame(step);
    }

    function messageNode(msg, animate) {
      var isUser = msg.role === 'user';
      var node = document.createElement('div');
      node.className = 'msg ' + (isUser ? 'msg-user' : 'msg-assistant') + (msg.status === 'warn' ? ' is-warn' : '');

      var avatar = document.createElement(isUser ? 'span' : 'div');
      if (isUser) {
        avatar.className = 'msg-avatar user';
        avatar.innerHTML = XSX.icon('user');
      } else {
        avatar.className = 'msg-avatar ai';
        avatar.innerHTML = XSX.logoMark();
      }
      node.appendChild(avatar);

      var main = document.createElement('div');
      main.className = 'msg-main';

      var metaRow = document.createElement('div');
      metaRow.className = 'msg-top';
      metaRow.innerHTML = '<strong>' + (isUser ? 'Sen' : 'XSX AI') + '</strong>' +
        '<span class="msg-time">' + u.escapeHTML(timeLabel(msg.at)) + '</span>' +
        '<span class="msg-source' + (msg.source === 'api' ? ' is-api' : '') + '">' + u.escapeHTML(sourceLabel(msg.source)) + '</span>';
      main.appendChild(metaRow);

      var bubble = document.createElement('div');
      bubble.className = 'msg-bubble';
      var textEl = document.createElement('div');
      textEl.className = 'msg-text';
      textEl.textContent = msg.text || '';
      if (animate && !isUser) animateText(textEl, msg.text || '');
      bubble.appendChild(textEl);
      if (msg.toolLog && msg.toolLog.length) {
        var toolLog = document.createElement('div');
        toolLog.className = 'msg-tool-log';
        msg.toolLog.forEach(function (entry) {
          var row = document.createElement('div');
          row.className = 'msg-tool-row' + (entry.ok ? '' : ' is-fail');
          var dot = document.createElement('span');
          dot.className = 'msg-tool-dot';
          var name = document.createElement('strong');
          name.textContent = toolLabel(entry.name);
          var detail = document.createElement('span');
          detail.textContent = entry.summary || '';
          row.appendChild(dot);
          row.appendChild(name);
          row.appendChild(detail);
          toolLog.appendChild(row);
        });
        bubble.appendChild(toolLog);
      }
      if (msg.note) {
        var note = document.createElement('div');
        note.className = 'msg-note';
        note.textContent = msg.note;
        bubble.appendChild(note);
      }
      main.appendChild(bubble);

      addActions(main, msg.actions);

      if (!isUser) {
        var tools = document.createElement('div');
        tools.className = 'msg-tools';
        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'msg-tool';
        copyBtn.title = 'Metni kopyala';
        copyBtn.innerHTML = XSX.icon('copy');
        copyBtn.addEventListener('click', function () {
          u.copyText(msg.text || '').then(function () { XSX.notify.success('Yanıt kopyalandı.'); })
            .catch(function () { XSX.notify.warn('Metin kopyalanamadı.'); });
        });
        var speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'msg-tool';
        speakBtn.title = 'Sesli oku';
        speakBtn.innerHTML = XSX.icon('volume');
        speakBtn.addEventListener('click', function () {
          if (XSX.speech.isSpeaking()) { XSX.speech.stop(); return; }
          if (!XSX.speech.ttsSupported) { XSX.notify.warn('Bu tarayıcı konuşma sentezini desteklemiyor.'); return; }
          XSX.speech.speak(XSX.speech.quickSpeech(msg.text || ''), { lang: modeVoiceLang(modeKey), rate: 2 });
        });
        tools.appendChild(copyBtn);
        tools.appendChild(speakBtn);
        main.appendChild(tools);
      }

      node.appendChild(main);
      return node;
    }

    function renderThread() {
      if (!refs.messages) return;
      refs.messages.innerHTML = '';
      thread.messages.forEach(function (msg) {
        refs.messages.appendChild(messageNode(msg));
      });
      renderHero();
      lastSuggestions = meta.chips.slice();
      renderChips(lastSuggestions);
      scrollBottom(false);
    }

    function appendNode(msg) {
      refs.messages.appendChild(messageNode(msg, true));
      refs.hero.hidden = true;
      refs.messages.hidden = false;
      scrollBottom(true);
    }

    function storeMessage(msg) {
      thread.messages.push(msg);
      thread.updatedAt = Date.now();
      if (msg.role === 'user' && (!thread.title || thread.title === 'Yeni sohbet')) {
        thread.title = u.truncate(String(msg.text).replace(/\s+/g, ' ').trim(), 44);
      }
      persist();
    }

    function showTyping() {
      if (!refs.messages || refs.messages.querySelector('[data-typing]')) return;
      var node = document.createElement('div');
      node.className = 'msg msg-assistant msg-typing';
      node.setAttribute('data-typing', '1');
      node.innerHTML = assistantAvatar() +
        '<div class="msg-main"><div class="msg-bubble typing-bubble">' +
        '<span class="typing-dots"><i></i><i></i><i></i></span>' +
        '<span class="typing-label">XSX düşünüyor…</span></div></div>';
      refs.messages.appendChild(node);
      refs.hero.hidden = true;
      refs.messages.hidden = false;
      scrollBottom(true);
    }

    function hideTyping() {
      var node = refs.messages && refs.messages.querySelector('[data-typing]');
      if (node) node.remove();
    }

    function setTypingLabel(text) {
      var label = refs.messages && refs.messages.querySelector('[data-typing] .typing-label');
      if (label) label.textContent = String(text || '').slice(0, 120);
    }

    function toolLogFor(actions) {
      return (actions || []).slice(0, 12).map(function (action) {
        return { name: action.name, ok: !!action.ok, summary: action.summary || '' };
      });
    }

    function finishReply(text, options) {
      options = options || {};
      hideTyping();
      var msg = {
        role: 'assistant',
        text: String(text || ''),
        at: Date.now(),
        source: options.source || 'local',
        actions: options.actions || [],
        toolLog: options.toolLog || [],
        note: options.note || '',
        status: options.status || 'ok'
      };
      storeMessage(msg);
      XSX.lastReply = String(text || '');
      var isCurrent = store.active[meta.key] === thread.id;
      if (isCurrent) {
        appendNode(msg);
        renderChips(options.suggestions);
      }
      busy = false;
      if (refs.sendBtn) refs.sendBtn.disabled = false;
      if (refs.input) refs.input.disabled = false;
      if (XSX.robot) XSX.robot.setState(options.error ? 'error' : 'idle');
      maybeSpeak(msg.text, msg.source);
      return msg;
    }

    function commandActions(command) {
      var actions = [];
      if (!command) return actions;
      if ((command.type === 'open' || command.type === 'search') && command.url) {
        actions.push({ type: 'open', url: command.url, label: command.query ? 'Aramayı yeniden aç' : 'Yeniden aç' });
      }
      if (command.type === 'navigate') {
        actions.push({ type: 'navigate', workspace: command.workspace, params: command.params || {}, label: command.label + ' • Git' });
      }
      if (command.type === 'app') {
        actions.push({ type: 'app', appId: command.appId, label: command.label + ' • Aç' });
      }
      return actions;
    }

    function runCommand(command) {
      var result = XSX.commands.execute(command);
      finishReply(result.message, {
        source: 'command',
        status: result.ok ? 'ok' : 'warn',
        actions: commandActions(command),
        note: result.ok ? '' : 'Tarayıcı güvenliği yeni sekmeyi engellemiş olabilir; izin verip yeniden dene.',
        suggestions: meta.chips.slice(0, 4)
      });
    }

    function localContext() {
      var recent = thread.messages.filter(function (m) { return m.role === 'assistant'; }).slice(-6).map(function (m) { return m.text; });
      return {
        history: thread.messages.map(function (m) { return { role: m.role, text: m.text }; }),
        recent: recent,
        lang: modeKey === 'turkish' ? 'tr' : ((XSX.settings.assistantLang === 'en') ? 'en' : 'tr'),
        userName: XSX.memory.getUserName(),
        apiReady: XSX.ai.isReady()
      };
    }

    function runLocal(text) {
      var response;
      try {
        response = XSX.localEngine.respond(text, localContext());
      } catch (error) {
        console.error('[XSX sohbet] yerel motor hatası:', error);
        finishReply('Yerel yanıt üretilirken bir hata oluştu. Teknik ayrıntı: ' + error.message, {
          source: 'error', status: 'warn', error: true, suggestions: meta.chips.slice(0, 4)
        });
        return;
      }
      if (response.memory && response.memory.userName) {
        XSX.memory.setUserName(response.memory.userName);
      }
      finishReply(response.text, {
        source: 'local',
        actions: response.actions || [],
        suggestions: response.suggestions || [],
        note: ''
      });
    }

    function startApiChat(text) {
      showTyping();
      var prior = thread.messages.slice(0, -1).map(function (m) { return { role: m.role, text: m.text }; });
      XSX.ai.chat(text, prior, modeKey === 'turkish' ? 'turkish' : 'default')
        .then(function (reply) {
          finishReply(reply, { source: 'api', suggestions: meta.chips.slice(0, 4) });
        })
        .catch(function (error) {
          console.warn('[XSX sohbet] API hatası:', error);
          hideTyping();
          try {
            var fallback = XSX.localEngine.respond(text, localContext());
            if (fallback.memory && fallback.memory.userName) XSX.memory.setUserName(fallback.memory.userName);
            finishReply(fallback.text, {
              source: 'local',
              status: 'warn',
              actions: fallback.actions || [],
              suggestions: fallback.suggestions || [],
              note: 'API yanıt veremedi (' + (error.message || 'bilinmeyen hata') + '). Bu yanıt yerel moddan geldi.',
              error: true
            });
          } catch (localError) {
            finishReply('API bağlantısı kurulamadı: ' + (error.message || 'bilinmeyen hata') + ' Yerel motor da yanıt veremedi.', {
              source: 'error', status: 'warn', error: true, suggestions: meta.chips.slice(0, 4)
            });
          }
        });
    }

    function agentEnabled() {
      return !!(XSX.agent && XSX.agent.available() && XSX.ai.agentChat &&
        XSX.settings.fullAccess !== false && XSX.settings.faAi !== false);
    }

    var TOOL_HINTS = /(masaüst|masaust|belge|indirilen|resim|müzik|muzik|video|klasör|klasor|dosya|dizin|listele|göster|calistir|çalıştır|komut|terminal|powershell|cmd|kopyala|taşı|tasi|sil\b|silmek|oluştur|olustur|adlandır|adlandir|ara\b|bul\b|oku\b|okun|yaz\b|yazdır|kaydet|ekran|pano|süreç|surec|işlem listesi|ram\b|cpu\b|disk|bellek|sistem|bilgisayar|sürücü|surucu|ağ\b|wifi|desktop|documents|downloads|pictures|music|videos|process|system|memory|clipboard|screenshot|file|folder|directory|command|shell|servis|hizmet|başlangıç|baslangic|ağ bilgisi|ag bilgisi|dns|ip yenile|ping|görev yöneticisi|gorev yoneticisi|aygıt yöneticisi|aygit yoneticisi|olay görüntüleyici|olay goruntuleyici|kayıt defteri|kayit defteri|güvenlik duvarı|guvenlik duvari|süreç kapat|surec kapat|servisi (?:durdur|başlat|baslat|yeniden))/i;

    function needsTools(text) {
      var t = String(text || '').toLowerCase();
      if (/[\\/]|%[a-z_]+%|^[a-z]:|~|\.(txt|docx?|xlsx?|pptx?|pdf|png|jpe?g|gif|mp3|wav|mp4|zip|rar|exe|json|html?|css|js|py|csv|md)\b/.test(t)) return true;
      return TOOL_HINTS.test(t);
    }

    function runAgent(text) {
      showTyping();
      setTypingLabel('Görevi anlıyorum…');
      var prior = thread.messages.slice(0, -1).map(function (m) { return { role: m.role, text: m.text }; });
      XSX.ai.agentChat(text, prior, modeKey === 'turkish' ? 'turkish' : 'default', {
        onToolStart: function (name, args) {
          var target = args && (args.path || args.from || args.command) ? ' — ' + String(args.path || args.from || args.command).slice(0, 70) : '';
          setTypingLabel('Çalışıyor: ' + toolLabel(name) + target);
        },
        onToolResult: function (name, args, result, summary) {
          setTypingLabel((result && result.ok ? 'Tamam: ' : 'Sorun: ') + String(summary || '').slice(0, 90));
        }
      }).then(function (reply) {
        hideTyping();
        finishReply(reply.text || 'İşlem tamamlandı.', {
          source: 'api',
          toolLog: toolLogFor(reply.actions),
          suggestions: meta.chips.slice(0, 4)
        });
      }).catch(function (error) {
        console.warn('[XSX ajan] araç modu devre dışı kaldı:', error);
        hideTyping();
        startApiChat(text);
      });
    }

    function runShell(command) {
      showTyping();
      setTypingLabel('PowerShell komutu çalışıyor…');
      XSX.agent.run(command).then(function (result) {
        hideTyping();
        var lines = [];
        lines.push(result.ok
          ? 'Komut tamamlandı' + (result.ms ? ' (' + (Math.round(result.ms / 100) / 10) + ' sn)' : '') + '.'
          : 'Komut başarısız' + (result.code != null ? ' (çıkış kodu ' + result.code + ')' : '') + '.');
        if (result.stdout) lines.push(result.stdout);
        if (result.stderr) lines.push('Hata çıktısı:\n' + result.stderr);
        if (result.error) lines.push(result.error);
        finishReply(lines.join('\n\n').slice(0, 7000), {
          source: 'command',
          status: result.ok ? 'ok' : 'warn',
          toolLog: [{ name: 'run_command', ok: !!result.ok, summary: XSX.agent.toolSummary('run_command', { command: command }, result) }]
        });
      }).catch(function (error) {
        hideTyping();
        finishReply('Komut çalıştırılamadı: ' + ((error && error.message) || 'bilinmeyen hata'), {
          source: 'command', status: 'warn', error: true
        });
      });
    }

    function wantsAdmin(text) {
      var t = String(text || '').toLowerCase();
      if (!/(yönetici|yonetici|admin)/.test(t)) return false;
      return /(başlat|baslat|aç\b|ac\b|çalıştır|calistir|yeniden|ol\b)/.test(t);
    }

    function requestElevate() {
      if (!XSX.agent || !XSX.agent.available() || !XSX.agent.elevate) {
        finishReply('Yönetici yükseltmesi yalnızca masaüstü uygulamasında çalışır.', { status: 'warn', error: true });
        return;
      }
      XSX.confirm({
        title: 'Yönetici (UAC) izni istensin mi?',
        message: 'Windows yönetici onay penceresi açılacak. “Evet” dersen XSX AI yönetici yetkisiyle yeniden başlar ve tüm sistem komutlarını çalıştırabilir. “Hayır” dersen uygulama kapanır, tekrar açman gerekir.',
        confirmLabel: 'Yönetici olarak başlat'
      }).then(function (ok) {
        if (!ok) {
          finishReply('Yönetici yükseltmesi iptal edildi.', { status: 'ok' });
          return;
        }
        XSX.agent.elevate().then(function (result) {
          if (!result || !result.ok) {
            finishReply('Yönetici yükseltmesi başlatılamadı: ' + ((result && result.error) || 'bilinmeyen hata'), { status: 'warn', error: true });
            return;
          }
          if (result.already) {
            finishReply('Zaten yönetici olarak çalışıyorum; ek izin gerekmiyor.', { source: 'local' });
            return;
          }
          finishReply('UAC penceresinde “Evet”e bas. Uygulama yönetici olarak yeniden açılacak; bu pencere kapanacak.', { source: 'local' });
        }).catch(function (error) {
          finishReply('Yönetici yükseltmesi başlatılamadı: ' + ((error && error.message) || 'bilinmeyen hata'), { status: 'warn', error: true });
        });
      });
    }

    function send(rawText) {
      if (busy) {
        XSX.notify.info('Önceki yanıt hazırlanıyor; bir saniye bekle.');
        return;
      }
      var text = String(rawText == null ? refs.input.value : rawText).trim();
      if (!text) return;
      if (text.length > 4000) text = text.slice(0, 4000);

      if (refs.input) {
        refs.input.value = '';
        autoGrow();
      }
      if (listening) {
        try { XSX.speech.stopListening(); } catch (e) { /* yoksay */ }
        setListening(false);
      }
      if (XSX.speech.isSpeaking()) XSX.speech.stop();

      var userMsg = { role: 'user', text: text, at: Date.now(), source: 'user' };
      storeMessage(userMsg);
      appendNode(userMsg);
      busy = true;
      if (refs.sendBtn) refs.sendBtn.disabled = true;
      renderChips(lastSuggestions);
      XSX.robot.setState('thinking');

      var shellMatch = text.match(/^(?:komut|terminal|shell|powershell|cmd)\s*[:：]\s*([\s\S]+)$/i) || text.match(/^!\s*([\s\S]+)$/);
      if (shellMatch && XSX.agent && XSX.agent.available()) {
        runShell(shellMatch[1].trim());
        return;
      }

      if (wantsAdmin(text) && XSX.agent && XSX.agent.available()) {
        requestElevate();
        return;
      }

      var command = null;
      try { command = XSX.commands.parse(text); }
      catch (error) { console.warn('[XSX sohbet] komut ayrıştırılamadı:', error); }

      if (command) {
        runCommand(command);
        return;
      }

      var apiReady = XSX.ai.isReady();
      if (apiReady) {
        if (agentEnabled() && needsTools(text)) runAgent(text);
        else startApiChat(text);
        return;
      }

      showTyping();
      setTimeout(function () {
        if (!el || !document.body.contains(el)) return;
        runLocal(text);
      }, 360);
    }

    function autoGrow() {
      if (!refs.input) return;
      refs.input.style.height = 'auto';
      refs.input.style.height = Math.min(refs.input.scrollHeight, 168) + 'px';
    }

    function setListening(on) {
      listening = !!on;
      if (!refs.micBtn) return;
      refs.micBtn.classList.toggle('is-listening', listening);
      refs.micBtn.setAttribute('aria-pressed', listening ? 'true' : 'false');
      refs.micBtn.innerHTML = XSX.icon(listening ? 'stop' : 'mic');
      if (refs.input) {
        refs.input.placeholder = listening ? 'Dinliyorum… konuşmayı bitirince göndereceğim.' : meta.placeholder;
      }
    }

    function geminiMicReady() {
      return XSX.ai.isReady() && XSX.speech.recordSupported;
    }

    function chatInputMode() {
      var saved = XSX.settings.voiceInputMode || 'auto';
      if (saved === 'browser' || saved === 'gemini') return saved;
      if (window.xsxDesktop) return XSX.speech.recordSupported ? 'gemini' : 'browser';
      return XSX.speech.sttSupported ? 'browser' : 'gemini';
    }

    function startChatRecording() {
      if (!geminiMicReady()) {
        XSX.notify.warn('Ses kaydıyla yazıya dökmek için Ayarlar’dan Gemini veya OpenAI anahtarı ekle.');
        XSX.robot.setState('error');
        setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1600);
        return;
      }
      micRecording = true;
      setListening(true);
      if (refs.input) refs.input.placeholder = 'Kaydediyorum… susunca otomatik göndereceğim.';
      XSX.speech.recordAudio({
        maxMs: 9000,
        silenceMs: 1300,
        minMs: 700,
        deviceId: XSX.settings.voiceDeviceId || '',
        onAutoStop: function (reason) {
          if (refs.input) refs.input.placeholder = reason === 'silence'
            ? 'Sessizlik algılandı; yazıya dökülüyor…'
            : 'Kayıt süresi doldu; yazıya dökülüyor…';
        }
      }).then(function (audio) {
        micRecording = false;
        if (!audio || audio.durationMs < 350) throw new Error('Kayıt çok kısa. Mikrofona basıp konuş.');
        if (refs.input) refs.input.placeholder = 'Ses yazıya dökülüyor…';
        return XSX.ai.transcribeAudio(audio.base64, audio.mimeType);
      }).then(function (text) {
        var clean = String(text || '').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
        setListening(false);
        if (!clean) throw new Error('Ses anlaşılamadı. Daha net konuşup tekrar dene.');
        if (refs.input) {
          refs.input.value = clean;
          autoGrow();
        }
        setTimeout(function () { send(); }, 120);
      }).catch(function (error) {
        micRecording = false;
        setListening(false);
        var message = (error && error.message) || 'Ses yazıya dökülemedi.';
        if (/iptal edildi/i.test(message)) message = 'Kayıt iptal edildi.';
        XSX.notify.warn(message);
        XSX.robot.setState('error');
        setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1600);
      });
    }

    function toggleMic() {
      if (micRecording) {
        try { XSX.speech.finishRecording(); } catch (e) { /* yoksay */ }
        return;
      }
      if (listening) {
        XSX.speech.stopListening();
        setListening(false);
        return;
      }
      var mode = chatInputMode();
      if (mode === 'gemini' || (!XSX.speech.sttSupported && geminiMicReady())) {
        startChatRecording();
        return;
      }
      if (!XSX.speech.sttSupported) {
        XSX.notify.warn('Bu tarayıcı ses tanımayı desteklemiyor. Chrome veya Edge dene ya da Ayarlar’dan Gemini veya OpenAI anahtarı ekle.');
        XSX.robot.setState('error');
        setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1600);
        return;
      }
      var liveSent = false;
      var liveTimer = null;
      function commitLive() {
        if (liveSent) return;
        var text = refs.input ? refs.input.value.trim() : '';
        if (!text) return;
        liveSent = true;
        if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
        try { XSX.speech.stopListening(); } catch (e) { /* yoksay */ }
        setListening(false);
        send();
      }
      var result = XSX.speech.startListening({
        lang: modeVoiceLang(modeKey),
        interim: true,
        continuous: true,
        onStart: function () {
          setListening(true);
          if (refs.input) refs.input.placeholder = 'Canlı yazı açık; kısa sessizlikte otomatik göndereceğim.';
        },
        onPartial: function (interim, finalText) {
          if (!refs.input) return;
          refs.input.value = (finalText + ' ' + interim).trim();
          autoGrow();
        },
        onResult: function (finalPart, all) {
          if (!refs.input) return;
          refs.input.value = all;
          autoGrow();
          if (all && !busy) {
            if (liveTimer) clearTimeout(liveTimer);
            liveTimer = setTimeout(commitLive, 700);
          }
        },
        onError: function (err) {
          liveSent = true;
          if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
          setListening(false);
          lastMicError = err.message || 'Ses tanıma hatası.';
          if (geminiMicReady()) {
            XSX.notify.info('Tarayıcı tanıması çalışmadı; AI ses kaydına geçiliyor.');
            startChatRecording();
            return;
          }
          XSX.notify.warn(lastMicError);
          XSX.robot.setState('error');
          setTimeout(function () { if (XSX.robot.getState() === 'error') XSX.robot.setState('idle'); }, 1600);
        },
        onEnd: function (info) {
          if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
          setListening(false);
          if (liveSent) return;
          if (info && info.gotResult && refs.input && refs.input.value.trim()) {
            liveSent = true;
            setTimeout(function () { send(); }, 120);
          }
        }
      });
      if (result && !result.ok) {
        if (geminiMicReady()) {
          XSX.notify.info('Tarayıcı tanıması başlamadı; AI ses kaydına geçiliyor.');
          startChatRecording();
          return;
        }
        XSX.notify.warn(result.message);
        setListening(false);
      }
    }

    function newThread() {
      if (busy) { XSX.notify.info('Yanıt hazırlanırken yeni sohbet açılamaz.'); return; }
      thread = {
        id: u.uid('chat'),
        mode: meta.key,
        title: 'Yeni sohbet',
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      store.threads.push(thread);
      store.active[meta.key] = thread.id;
      persist();
      lastSuggestions = meta.chips.slice();
      renderThread();
      if (refs.input) { refs.input.value = ''; autoGrow(); refs.input.focus(); }
      XSX.notify.success('Yeni sohbet açıldı.');
    }

    function openThreadById(id) {
      var found = null;
      for (var i = 0; i < store.threads.length; i++) {
        if (store.threads[i].id === id) { found = store.threads[i]; break; }
      }
      if (!found) return;
      if (busy) { XSX.notify.info('Yanıt hazırlanırken sohbet değiştirilemez.'); return; }
      thread = found;
      store.active[meta.key] = found.id;
      persist();
      renderThread();
      XSX.closeModal();
    }

    function deleteThreadById(id) {
      store.threads = store.threads.filter(function (t) { return t.id !== id; });
      if (store.active[meta.key] === id) {
        delete store.active[meta.key];
        thread = threadFor(meta.key);
      }
      persist();
      renderThread();
    }

    function openHistory() {
      var list = threadsFor(meta.key);
      var body = document.createElement('div');
      body.className = 'chat-history-list';
      if (!list.length) {
        body.innerHTML = '<div class="empty-state"><strong>Henüz geçmiş yok</strong><p>İlk mesajını gönderdiğinde sohbetler burada listelenir.</p></div>';
      }
      list.forEach(function (item) {
        var row = document.createElement('div');
        row.className = 'chat-history-row' + (item.id === thread.id ? ' is-active' : '');
        var info = document.createElement('div');
        info.className = 'chat-history-info';
        info.innerHTML = '<strong>' + u.escapeHTML(item.title || 'Sohbet') + '</strong>' +
          '<span>' + u.formatRelative(item.updatedAt) + ' • ' + item.messages.length + ' mesaj</span>';
        var actions = document.createElement('div');
        actions.className = 'chat-history-actions';
        var openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'btn btn-ghost btn-sm';
        openBtn.textContent = item.id === thread.id ? 'Açık' : 'Aç';
        openBtn.disabled = item.id === thread.id;
        openBtn.addEventListener('click', function () { openThreadById(item.id); });
        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-btn danger';
        delBtn.title = 'Sohbeti sil';
        delBtn.innerHTML = XSX.icon('trash');
        delBtn.addEventListener('click', function () {
          XSX.closeModal();
          XSX.confirm({
            title: 'Sohbet silinsin mi?',
            message: '“' + (item.title || 'Sohbet') + '” kalıcı olarak silinecek.',
            confirmLabel: 'Sil',
            danger: true
          }).then(function (ok) {
            if (ok) {
              deleteThreadById(item.id);
              XSX.notify.success('Sohbet silindi.');
            }
            openHistory();
          });
        });
        actions.appendChild(openBtn);
        actions.appendChild(delBtn);
        row.appendChild(info);
        row.appendChild(actions);
        body.appendChild(row);
      });

      XSX.modal({
        title: 'Sohbet geçmişi',
        subtitle: meta.title + ' • ' + list.length + ' sohbet',
        body: body,
        size: 'lg',
        actions: [{ label: 'Kapat', variant: 'ghost' }]
      });
    }

    function exportThread() {
      if (!thread || !thread.messages.length) {
        XSX.notify.info('Dışa aktarılacak mesaj yok; önce bir şey yaz.');
        return;
      }
      var lines = [
        '# ' + (thread.title || 'XSX AI sohbeti'),
        '',
        '- Mod: ' + meta.title,
        '- Tarih: ' + new Date().toLocaleString('tr-TR'),
        '- Mesaj: ' + thread.messages.length,
        ''
      ];
      thread.messages.forEach(function (msg) {
        var who = msg.role === 'user' ? 'Sen' : 'XSX AI';
        var stamp = msg.at ? ' • ' + timeLabel(msg.at) : '';
        lines.push('**' + who + '**' + stamp);
        lines.push('');
        lines.push(String(msg.text || '').trim());
        lines.push('');
      });
      var date = new Date();
      var name = 'xsx-ai-sohbet-' + date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2) + '.md';
      u.downloadText(lines.join('\n'), name, 'text/markdown;charset=utf-8');
      XSX.notify.success('Sohbet Markdown olarak indirildi.');
    }

    function build() {
      el.innerHTML =
        '<div class="chat-shell">' +
          '<div class="chat-toolbar">' +
            '<div class="chat-toolbar-info">' +
              '<span class="chat-mode-pill"><i></i>' + meta.badge + '</span>' +
              '<span class="chat-mode-line" data-role="mode-line"></span>' +
            '</div>' +
            '<div class="chat-toolbar-actions">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-act="history">' + XSX.icon('clock') + '<span>Geçmiş</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-act="export">' + XSX.icon('download') + '<span>Aktar</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-act="new">' + XSX.icon('plus') + '<span>Yeni</span></button>' +
              '<button type="button" class="icon-btn chat-sound" data-act="sound" aria-pressed="true" title="Sesli yanıt"></button>' +
            '</div>' +
          '</div>' +
          '<div class="chat-scroll" data-role="scroll">' +
            '<div class="chat-hero" data-role="hero">' +
              '<div class="hero-logo">' + XSX.logoMark() + '</div>' +
              '<span class="eyebrow">' + meta.title.toUpperCase() + ' • HAZIR</span>' +
              '<h2>' + meta.heroTitle + '</h2>' +
              '<p>' + meta.heroText + '</p>' +
              '<p class="hero-note" data-role="hero-note"></p>' +
              '<div class="hero-social" aria-label="Yapımcı sosyal hesapları">' +
                '<span class="hero-social-label">Yapımcı: Ahmet Kayasaroğlu</span>' +
                '<a href="https://www.instagram.com/xatiback/" target="_blank" rel="noopener noreferrer">' + XSX.icon('camera') + '<span>Instagram • @XATIBACK</span></a>' +
                '<a href="https://www.youtube.com/@DJ_VOJO" target="_blank" rel="noopener noreferrer">' + XSX.icon('play') + '<span>YouTube • DJ_VOJO</span></a>' +
              '</div>' +
              '<div class="hero-chips" data-role="hero-chips"></div>' +
            '</div>' +
            '<div class="chat-messages" data-role="messages" hidden></div>' +
            '<button type="button" class="chat-jump" data-role="jump" hidden>&#8595; Sona git</button>' +
          '</div>' +
          '<div class="chat-speak-bar" data-role="speak-bar" hidden>' +
            '<span class="eq"><i></i><i></i><i></i><i></i></span>' +
            '<span>Sesli yanıt veriyor…</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="stop-speech">' + XSX.icon('stop') + '<span>Durdur</span></button>' +
          '</div>' +
          '<div class="chat-compose">' +
            '<div class="chat-chips" data-role="chips"></div>' +
            '<div class="composer">' +
              '<textarea class="composer-input" data-role="input" rows="1" maxlength="4000" aria-label="Mesaj" placeholder="' + u.escapeHTML(meta.placeholder) + '"></textarea>' +
              '<div class="composer-actions">' +
                '<button type="button" class="icon-btn mic-btn" data-role="mic" aria-label="Mikrofonla konuş" aria-pressed="false" title="Mikrofon">' + XSX.icon('mic') + '</button>' +
                '<button type="button" class="send-btn" data-role="send" aria-label="Gönder">' + XSX.icon('send') + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="composer-hint">Enter gönderir • Shift + Enter yeni satır • Mikrofon Türkçe dinler</div>' +
          '</div>' +
        '</div>';

      refs.scroll = el.querySelector('[data-role="scroll"]');
      refs.jump = el.querySelector('[data-role="jump"]');
      refs.messages = el.querySelector('[data-role="messages"]');
      refs.hero = el.querySelector('[data-role="hero"]');
      refs.heroChips = el.querySelector('[data-role="hero-chips"]');
      refs.heroNote = el.querySelector('[data-role="hero-note"]');
      refs.modeLine = el.querySelector('[data-role="mode-line"]');
      refs.chips = el.querySelector('[data-role="chips"]');
      refs.input = el.querySelector('[data-role="input"]');
      refs.sendBtn = el.querySelector('[data-role="send"]');
      refs.micBtn = el.querySelector('[data-role="mic"]');
      refs.soundBtn = el.querySelector('[data-act="sound"]');
      refs.speakBar = el.querySelector('[data-role="speak-bar"]');

      refs.input.addEventListener('input', autoGrow);
      refs.input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          send();
        }
      });
      refs.sendBtn.addEventListener('click', function () { send(); });
      refs.micBtn.addEventListener('click', toggleMic);
      refs.soundBtn.addEventListener('click', function () {
        var next = !(XSX.settings && XSX.settings.robotSpeak);
        XSX.settings.set({ robotSpeak: next });
        if (!next) XSX.speech.stop();
        updateSoundButton();
        XSX.notify.info(next ? 'Sesli yanıtlar açıldı.' : 'Sesli yanıtlar kapatıldı.');
        refs.input.focus();
      });
      el.querySelector('[data-act="new"]').addEventListener('click', newThread);
      el.querySelector('[data-act="history"]').addEventListener('click', openHistory);
      el.querySelector('[data-act="export"]').addEventListener('click', exportThread);
      el.querySelector('[data-role="stop-speech"]').addEventListener('click', function () {
        XSX.speech.stop();
      });
      if (refs.jump && refs.scroll) {
        refs.jump.addEventListener('click', function () { scrollBottom(true); refs.jump.hidden = true; });
        var updateJump = function () {
          var overflow = refs.scroll.scrollHeight - refs.scroll.clientHeight > 240;
          var away = refs.scroll.scrollHeight - refs.scroll.scrollTop - refs.scroll.clientHeight > 120;
          refs.jump.hidden = !(overflow && away);
        };
        refs.scroll.addEventListener('scroll', updateJump, { passive: true });
        updateJump();
      }

      XSX.bus.on('speech:state', function (payload) {
        if (!refs.speakBar) return;
        var on = !!(payload && payload.speaking);
        refs.speakBar.hidden = !on;
        if (refs.soundBtn) {
          refs.soundBtn.classList.toggle('is-speaking', on);
          refs.soundBtn.title = on ? 'Konuşuyor… durdurmak için Durdur' : (XSX.settings && XSX.settings.robotSpeak ? 'Sesli yanıt açık' : 'Sesli yanıt kapalı');
        }
      });
      XSX.bus.on('settings:changed', function () {
        refreshModeUi();
      });
      XSX.bus.on('chats:cleared', function () {
        if (!el) return;
        thread = threadFor(meta.key);
        renderThread();
      });

      thread = threadFor(meta.key);
      refreshModeUi();
      renderThread();
      refs.input.focus();
    }

    function mount(host) {
      el = host;
      build();
      XSX.chat = XSX.chat || {};
      XSX.chat.activeNewThread = newThread;
    }

    return {
      key: meta.workspace,
      title: meta.title,
      subtitle: meta.subtitle,
      icon: modeKey === 'turkish' ? 'turkish' : 'chat',
      group: 'SOHBET',
      order: modeKey === 'turkish' ? 2 : 1,
      fixed: true,
      mount: mount,
      newThread: newThread
    };
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.turkish = buildChat('turkish');

  XSX.chat = {
    threads: function () { return store.threads.slice(); },
    clearAll: function () {
      store.threads = [];
      store.active = {};
      persist();
      XSX.bus.emit('chats:cleared', {});
    }
  };
})(window.XSX = window.XSX || {});
