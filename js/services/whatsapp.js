/* XSX AI — WhatsApp Web bağlantısı ve kişiye mesaj gönderme */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var lastState = { state: 'unknown', detail: '' };
  var pollTimer = null;

  function bridge() {
    return window.xsxDesktop && window.xsxDesktop.whatsapp ? window.xsxDesktop.whatsapp : null;
  }

  function available() { return !!bridge(); }

  function emit(state, detail) {
    lastState = { state: state, detail: detail || '' };
    try { XSX.bus.emit('whatsapp:state', lastState); } catch (e) { /* yoksay */ }
    return lastState;
  }

  function stateLabel(state) {
    if (state === 'ready') return 'Bağlı · gönderime hazır';
    if (state === 'login') return 'QR bekliyor · telefonla okut';
    if (state === 'loading') return 'WhatsApp Web yükleniyor…';
    if (state === 'closed') return 'Kapalı · bağlanınca açılır';
    if (state === 'unsupported') return 'Yalnızca masaüstü uygulamasında otomatik gönderim';
    if (state === 'browser') return 'Tarayıcı engellendi · pencereyi yeniden aç';
    if (state === 'sending') return 'Gönderiliyor…';
    if (state === 'error') return 'Durum okunamadı';
    return 'Durum bilinmiyor';
  }

  function status() {
    if (!bridge()) {
      emit('unsupported');
      return Promise.resolve({ ok: true, state: 'unsupported' });
    }
    return bridge().status().then(function (result) {
      emit(result && result.state ? result.state : 'unknown', result && result.detail || '');
      return result;
    }).catch(function (error) {
      emit('error', error.message || '');
      return { ok: false, state: 'error', error: error.message || '' };
    });
  }

  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function startPolling() {
    stopPolling();
    var attempts = 0;
    pollTimer = setInterval(function () {
      attempts += 1;
      if (attempts > 45) { stopPolling(); return; }
      status().then(function (result) {
        if (result && result.state === 'ready') {
          stopPolling();
          try { XSX.notify.success('WhatsApp Web bağlandı; artık kişiye mesaj gönderebilirsin.'); } catch (e) { /* yoksay */ }
          refreshContacts();
        }
      });
    }, 2000);
  }

  function connect() {
    if (!bridge()) {
      var message = 'WhatsApp Web bağlantısı yalnızca masaüstü uygulamasında kullanılabilir. Tarayıcıda mesaj metnini kopyalayıp WhatsApp’a yapıştırabilirsin.';
      emit('unsupported');
      try { XSX.notify.warn(message); } catch (e) { /* yoksay */ }
      return Promise.resolve({ ok: false, state: 'unsupported', error: message });
    }
    emit('loading');
    return bridge().open().then(function (result) {
      emit(result && result.state ? result.state : 'unknown', result && result.detail || '');
      if (result && result.state === 'login') {
        try { XSX.notify.info('WhatsApp penceresi açıldı. Telefonundan QR kodunu okut; bağlanınca bu ekran yeşile döner.'); } catch (e) { /* yoksay */ }
      } else if (result && result.state === 'ready') {
        try { XSX.notify.success('WhatsApp Web zaten bağlı.'); } catch (e) { /* yoksay */ }
        refreshContacts();
      }
      startPolling();
      return result;
    }).catch(function (error) {
      emit('error', error.message || '');
      try { XSX.notify.warn(error.message || 'WhatsApp penceresi açılamadı.'); } catch (e) { /* yoksay */ }
      return { ok: false, state: 'error', error: error.message || '' };
    });
  }

  function rememberContact(name) {
    var clean = String(name || '').trim().slice(0, 60);
    if (!clean) return;
    var list = (XSX.settings.whatsappContacts || []).slice();
    var exists = list.some(function (item) { return String(item.name || '').toLocaleLowerCase('tr') === clean.toLocaleLowerCase('tr'); });
    if (!exists) {
      list.unshift({ name: clean, phone: '' });
      try { XSX.settings.set({ whatsappContacts: list.slice(0, 30) }); } catch (e) { /* yoksay */ }
    }
  }

  function mergeContactNames(names) {
    var list = (XSX.settings.whatsappContacts || []).slice();
    var byName = {};
    list.forEach(function (item) { byName[String(item.name || '').toLocaleLowerCase('tr')] = true; });
    var added = 0;
    (names || []).forEach(function (name) {
      var clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!clean) return;
      var key = clean.toLocaleLowerCase('tr');
      if (byName[key]) return;
      byName[key] = true;
      list.unshift({ name: clean, phone: '' });
      added += 1;
    });
    if (added) {
      var trimmed = list.slice(0, 100);
      try { XSX.settings.set({ whatsappContacts: trimmed }); } catch (e) { /* yoksay */ }
      try { XSX.bus.emit('whatsapp:contacts', trimmed); } catch (e) { /* yoksay */ }
    }
    return list;
  }

  function refreshContacts() {
    var b = bridge();
    if (!b || typeof b.chats !== 'function') return Promise.resolve({ ok: false, contacts: [] });
    return b.chats({ limit: 60 }).then(function (result) {
      if (result && result.ok && Array.isArray(result.contacts) && result.contacts.length) {
        return { ok: true, contacts: mergeContactNames(result.contacts) };
      }
      return { ok: false, contacts: [], error: (result && result.error) || '' };
    }).catch(function (error) {
      return { ok: false, contacts: [], error: error.message || 'Sohbet listesi alınamadı.' };
    });
  }

  function find(contact) {
    var b = bridge();
    if (!b || typeof b.find !== 'function') {
      return Promise.resolve({ ok: false, matches: [], error: 'Kişi arama yalnızca masaüstü uygulamasında çalışır.' });
    }
    return b.find(contact).then(function (result) {
      if (result && result.ok && Array.isArray(result.matches)) mergeContactNames(result.matches);
      return result || { ok: false, matches: [] };
    }).catch(function (error) {
      return { ok: false, matches: [], error: error.message || 'Kişi aranamadı.' };
    });
  }

  function sendNow(contact, text) {
    if (!bridge()) {
      return Promise.resolve({
        ok: false,
        state: 'unsupported',
        error: 'Otomatik gönderim yalnızca masaüstü uygulamasında çalışır.'
      });
    }
    emit('sending');
    return bridge().send({ contact: contact, text: text }).then(function (result) {
      if (result && result.ok) {
        try { XSX.settings.set({ whatsappConsent: true }); } catch (e) { /* yoksay */ }
        rememberContact(result.contact || contact);
        refreshContacts();
        emit('ready');
        try { XSX.notify.success(result.detail || 'Mesaj gönderildi.'); } catch (e) { /* yoksay */ }
        return result;
      }
      if (result && result.state === 'login') {
        emit('login');
        startPolling();
      } else {
        emit(result && result.state ? result.state : 'ready');
      }
      try { XSX.notify.warn(result && result.error || 'WhatsApp mesajı gönderilemedi.'); } catch (e) { /* yoksay */ }
      return result || { ok: false, error: 'WhatsApp mesajı gönderilemedi.' };
    }).catch(function (error) {
      emit('error', error.message || '');
      try { XSX.notify.warn(error.message || 'WhatsApp mesajı gönderilemedi.'); } catch (e) { /* yoksay */ }
      return { ok: false, error: error.message || 'WhatsApp mesajı gönderilemedi.' };
    });
  }

  function fallbackOpen(contact, text) {
    var url = 'https://wa.me/?text=' + encodeURIComponent(String(text || '').slice(0, 1200));
    try {
      var win = window.open(url, '_blank');
      if (win) { try { win.opener = null; } catch (e) { /* yoksay */ } }
    } catch (e) { /* yoksay */ }
    return { ok: true, message: 'WhatsApp Web açıldı. Kişiyi seçip mesajı gönder.' };
  }

  function paintMatches(dialog, names) {
    var box = dialog.querySelector('[data-role="wa-matches"]');
    var contactEl = dialog.querySelector('[data-role="wa-contact"]');
    var stateEl = dialog.querySelector('[data-role="wa-state"]');
    if (!box) return;
    box.innerHTML = '';
    if (!names || !names.length) { box.hidden = true; return; }
    box.hidden = false;
    var label = document.createElement('span');
    label.className = 'wa-matches-label';
    label.textContent = names.length > 1 ? 'Birden fazla kişi bulundu; doğru olanı seç:' : 'Bulunan kişi:';
    box.appendChild(label);
    names.forEach(function (name) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wa-match';
      btn.textContent = name;
      btn.addEventListener('click', function () {
        if (contactEl) contactEl.value = name;
        box.hidden = true;
        if (stateEl) stateEl.textContent = 'Seçildi: ' + name;
      });
      box.appendChild(btn);
    });
  }

  function compose(options) {
    options = options || {};
    var contacts = XSX.settings.whatsappContacts || [];
    var datalist = contacts.map(function (item) {
      return '<option value="' + u.escapeHTML(item.name) + '"></option>';
    }).join('');
    var initialContact = String(options.contact || '').slice(0, 60);
    var initialText = String(options.text || '').slice(0, 1200);
    var hasBridge = available();
    var consent = !!XSX.settings.whatsappConsent;
    var canvasCleanup = function () {};
    emit('idle');

    var modal = XSX.modal({
      title: 'WhatsApp’tan mesaj gönder',
      subtitle: 'Kişi adı WhatsApp Web’deki sohbet adıyla aynı olmalı.',
      size: 'sm',
      body:
        '<div class="wa-compose">' +
          '<div class="wa-conn" data-role="wa-conn">' +
            '<span class="wa-dot" data-role="wa-dot"></span>' +
            '<span data-role="wa-state">' + u.escapeHTML(stateLabel(hasBridge ? 'unknown' : 'unsupported')) + '</span>' +
            (hasBridge ? '<button type="button" class="btn btn-ghost btn-xs" data-role="wa-connect">Bağla / pencereyi aç</button>' : '') +
          '</div>' +
          (hasBridge ?
            '<div class="wa-find">' +
              '<button type="button" class="btn btn-ghost btn-xs" data-role="wa-find">' + XSX.icon('search') + '<span>Kişiyi bul</span></button>' +
              '<span class="wa-find-hint">Göndermeden önce adı WhatsApp’ta doğrula.</span>' +
            '</div>' +
            '<div class="wa-matches" data-role="wa-matches" hidden></div>'
            : '') +
          '<div class="field">' +
            '<label class="label" for="wa-contact">Kişi</label>' +
            '<input class="input" id="wa-contact" data-role="wa-contact" maxlength="60" list="wa-contact-list" placeholder="Örn: Ahmet" value="' + u.escapeHTML(initialContact) + '" />' +
            '<datalist id="wa-contact-list">' + datalist + '</datalist>' +
          '</div>' +
          '<div class="field">' +
            '<label class="label" for="wa-message">Mesaj</label>' +
            '<textarea class="input" id="wa-message" data-role="wa-message" rows="4" maxlength="1200" placeholder="Gönderilecek mesaj">' + u.escapeHTML(initialText) + '</textarea>' +
          '</div>' +
          '<label class="wa-consent"><input type="checkbox" data-role="wa-consent"' + (consent ? ' checked' : '') + ' /> <span>WhatsApp Web’i bu mesajı göndermek için otomatikleştirmeme izin veriyorum.</span></label>' +
          '<p class="wa-warn">' + XSX.icon('alert') + '<span>Bu özellik WhatsApp’ın resmî API’si değildir; kendi WhatsApp Web oturumunu kullanır. Her gönderimden önce bu onay ekranı çıkar. XSX mesajı kaydetmez.</span></p>' +
          '<p class="wa-error" data-role="wa-error" hidden></p>' +
        '</div>',
      actions: [
        { label: 'Vazgeç', variant: 'ghost' },
        {
          id: 'wa-send-btn',
          label: hasBridge ? 'Gönder' : 'WhatsApp Web’de aç',
          variant: 'primary',
          icon: 'whatsapp',
          close: false,
          onClick: function (ctx) {
            var contactEl = ctx.dialog.querySelector('[data-role="wa-contact"]');
            var messageEl = ctx.dialog.querySelector('[data-role="wa-message"]');
            var consentEl = ctx.dialog.querySelector('[data-role="wa-consent"]');
            var errorEl = ctx.dialog.querySelector('[data-role="wa-error"]');
            var btn = ctx.dialog.querySelector('#wa-send-btn');
            var contact = String(contactEl && contactEl.value || '').trim();
            var text = String(messageEl && messageEl.value || '').trim();
            function fail(message) {
              if (errorEl) { errorEl.hidden = false; errorEl.textContent = message; }
              if (btn) btn.disabled = false;
              return false;
            }
            if (!contact) { if (contactEl) contactEl.focus(); return fail('Kişi adı yaz.'); }
            if (!text) { if (messageEl) messageEl.focus(); return fail('Gönderilecek mesajı yaz.'); }
            if (!hasBridge) {
              fallbackOpen(contact, text);
              try { XSX.notify.info('WhatsApp Web açıldı; kişiyi seçip gönder tuşuna sen basmalısın.'); } catch (e) { /* yoksay */ }
              ctx.close();
              return false;
            }
            if (!consentEl || !consentEl.checked) {
              return fail('Otomatik gönderim için izin kutusunu işaretle.');
            }
            if (errorEl) { errorEl.hidden = true; errorEl.textContent = ''; }
            if (btn) { btn.disabled = true; btn.innerHTML = '<span>Gönderiliyor…</span>'; }
            sendNow(contact, text).then(function (result) {
              if (result && result.ok) { ctx.close(); return; }
              if (btn) {
                btn.disabled = false;
                btn.innerHTML = XSX.icon('whatsapp') + '<span>Gönder</span>';
              }
              if (errorEl) {
                errorEl.hidden = false;
                errorEl.textContent = (result && result.error) || 'Gönderim başarısız.';
              }
              if (result && Array.isArray(result.matches) && result.matches.length) {
                paintMatches(ctx.dialog, result.matches);
              }
              var stateEl = ctx.dialog.querySelector('[data-role="wa-state"]');
              if (stateEl) stateEl.textContent = stateLabel(lastState.state);
            });
            return false;
          }
        }
      ],
      onClose: function () {
        try { canvasCleanup(); } catch (e) { /* yoksay */ }
      },
      onMount: function (ctx) {
        var stateEl = ctx.dialog.querySelector('[data-role="wa-state"]');
        var dot = ctx.dialog.querySelector('[data-role="wa-dot"]');
        function paint(state) {
          if (stateEl) stateEl.textContent = stateLabel(state);
          if (dot) {
            dot.classList.toggle('is-ready', state === 'ready');
            dot.classList.toggle('is-login', state === 'login' || state === 'loading' || state === 'sending');
            dot.classList.toggle('is-error', state === 'error' || state === 'unsupported' || state === 'browser');
          }
        }
        var off = null;
        if (XSX.bus && XSX.bus.on) {
          off = XSX.bus.on('whatsapp:state', function (payload) { paint(payload && payload.state || 'unknown'); });
        }
        canvasCleanup = function () { if (typeof off === 'function') off(); };
        var connectBtn = ctx.dialog.querySelector('[data-role="wa-connect"]');
        if (connectBtn) {
          connectBtn.addEventListener('click', function () {
            connectBtn.disabled = true;
            connectBtn.textContent = 'Açılıyor…';
            connect().then(function () {
              connectBtn.disabled = false;
              connectBtn.textContent = 'Bağla / pencereyi aç';
              paint(lastState.state);
            });
          });
        }
        var findBtn = ctx.dialog.querySelector('[data-role="wa-find"]');
        var contactEl = ctx.dialog.querySelector('[data-role="wa-contact"]');
        var errorEl = ctx.dialog.querySelector('[data-role="wa-error"]');
        var matchesEl = ctx.dialog.querySelector('[data-role="wa-matches"]');
        function paintContactOptions(list) {
          var dl = ctx.dialog.querySelector('#wa-contact-list');
          if (!dl) return;
          dl.innerHTML = (list || []).map(function (item) {
            var name = typeof item === 'string' ? item : item && item.name;
            return '<option value="' + u.escapeHTML(String(name || '')) + '"></option>';
          }).join('');
        }
        function findContact() {
          if (!hasBridge) return;
          var query = String(contactEl && contactEl.value || '').trim();
          if (!query) {
            if (contactEl) contactEl.focus();
            if (errorEl) { errorEl.hidden = false; errorEl.textContent = 'Önce kişi adını yaz.'; }
            return;
          }
          if (findBtn) {
            findBtn.disabled = true;
            findBtn.innerHTML = '<span>Aranıyor…</span>';
          }
          if (errorEl) { errorEl.hidden = true; errorEl.textContent = ''; }
          if (matchesEl) matchesEl.hidden = true;
          find(query).then(function (result) {
            if (findBtn) {
              findBtn.disabled = false;
              findBtn.innerHTML = XSX.icon('search') + '<span>Kişiyi bul</span>';
            }
            if (result && result.ok && result.matches && result.matches.length) {
              if (contactEl && result.matches.length === 1) contactEl.value = result.matches[0];
              paintMatches(ctx.dialog, result.matches);
              if (stateEl) stateEl.textContent = result.matches.length === 1 ? 'Bulundu: ' + result.matches[0] : 'Eşleşmelerden birini seç';
              if (dot) {
                dot.classList.add('is-ready');
                dot.classList.remove('is-login', 'is-error');
              }
            } else if (errorEl) {
              errorEl.hidden = false;
              errorEl.textContent = (result && result.error) || 'Eşleşen sohbet bulunamadı.';
            }
          });
        }
        if (findBtn) findBtn.addEventListener('click', findContact);
        if (contactEl) {
          contactEl.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') { event.preventDefault(); findContact(); }
          });
        }
        status().then(function (result) {
          paint(lastState.state);
          if (result && result.state === 'ready' && hasBridge) {
            refreshContacts().then(function (contactsResult) {
              if (contactsResult && contactsResult.ok) paintContactOptions(contactsResult.contacts);
            });
          }
        });
      }
    });
    return modal;
  }

  XSX.whatsapp = {
    available: available,
    status: status,
    connect: connect,
    compose: compose,
    sendNow: sendNow,
    find: find,
    refreshContacts: refreshContacts,
    state: function () { return Object.assign({}, lastState); }
  };
})(window.XSX = window.XSX || {});
