/* XSX AI 2.1.0 — kayıtlı sohbetler, 6 mesajlık hafıza, temel biçim */
(function () {
  'use strict';

  var S = window.XSXS;
  S.attachMic(document.getElementById('mic'), document.getElementById('msg'), function (text) { document.getElementById('voice-status').textContent = text; }, function () { document.getElementById('msg').dispatchEvent(new Event('input')); });
  var STORE = 'xsx.surum21.v1';
  var MEMORY = 6;
  var side = document.getElementById('side');
  var scrim = document.getElementById('scrim');
  var menu = document.getElementById('menu');
  var chatsNav = document.getElementById('chats');
  var thread = document.getElementById('thread');
  var title = document.getElementById('title');
  var pill = document.getElementById('pill');
  var form = document.getElementById('form');
  var msg = document.getElementById('msg');
  var send = document.getElementById('send');
  var keymodal = document.getElementById('keymodal');
  var keyform = document.getElementById('keyform');
  var keyinput = document.getElementById('keyinput');
  var keyerr = document.getElementById('keyerr');

  var SYSTEM = 'Sen XSX AI 2.1’sin (15 Kasım 2026). Sohbet geçmişini kaydedebilen ve yanıtlarını sesli okuyabilen ilk XSX sürümüsün. Kısa ve öz yanıt ver: en fazla iki kısa paragraf. ' +
    'Yalnızca **kalın** ve `satır içi kod` biçimini kullanabilirsin; başlık, tablo ve kod bloğu kullanma. Son altı mesajı hatırlarsın. ' +
    'Görsel inceleyemez, görsel veya video oluşturamazsın; istenirse bunun XSX AI 2.3 ve 3.0’da olduğunu söyle. ' +
    'Uzun kod veya belge isteklerinde kısa bir taslak ver ve daha yeni XSX sürümünü öner. Türkçe yanıt ver.' + S.DEV + ' Bugünün tarihi: ' + S.today() + '.';

  var state = S.readJSON(STORE, null) || { chats: [], active: null };
  if (!Array.isArray(state.chats)) state.chats = [];
  var busy = false;

  function save() {
    state.chats = state.chats.slice(0, 30);
    S.writeJSON(STORE, state);
  }

  function active() {
    return state.chats.filter(function (c) { return c.id === state.active; })[0] || null;
  }

  function newChat() {
    var chat = { id: S.uid(), title: 'Yeni sohbet', messages: [], updated: Date.now() };
    state.chats.unshift(chat);
    state.active = chat.id;
    save();
    return chat;
  }

  function openSide(open) {
    side.classList.toggle('is-open', open);
    scrim.hidden = !open;
    menu.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function renderChats() {
    chatsNav.textContent = '';
    if (!state.chats.length) { chatsNav.appendChild(S.el('p', 'side-empty', 'Henüz kayıtlı sohbet yok.')); return; }
    state.chats.forEach(function (chat) {
      var item = S.el('div', 'chat-item' + (chat.id === state.active ? ' is-active' : ''));
      var open = S.el('button', 'chat-open', chat.title);
      open.type = 'button';
      open.title = chat.title;
      if (chat.id === state.active) open.setAttribute('aria-current', 'true');
      open.addEventListener('click', function () {
        if (busy) return;
        state.active = chat.id;
        save();
        renderAll();
        openSide(false);
      });
      var del = S.el('button', 'chat-del', '×');
      del.type = 'button';
      del.setAttribute('aria-label', '“' + chat.title + '” sohbetini sil');
      del.addEventListener('click', function () {
        if (busy) return;
        state.chats = state.chats.filter(function (c) { return c.id !== chat.id; });
        if (state.active === chat.id) state.active = state.chats[0] ? state.chats[0].id : null;
        save();
        renderAll();
      });
      item.appendChild(open);
      item.appendChild(del);
      chatsNav.appendChild(item);
    });
  }

  function bubble(m) {
    var b = S.el('div', 'b21 ' + (m.error ? 'b21-err' : m.role === 'user' ? 'b21-you' : 'b21-ai'));
    b.innerHTML = S.md(m.text, m.role === 'user' ? 'plain' : 'basic');
    if (m.role !== 'user' && !m.error) {
      var sp = S.speakButton('b21-speak', function () { return m.text; });
      if (sp) b.appendChild(sp);
    }
    return b;
  }

  function renderThread() {
    var chat = active();
    S.stopSpeaking();
    thread.textContent = '';
    title.textContent = chat ? chat.title : 'Yeni sohbet';
    if (!chat || !chat.messages.length) {
      var w = S.el('div', 'welcome');
      w.appendChild(S.el('strong', null, 'XSX AI 2.1'));
      w.appendChild(S.el('span', null, S.hasKey()
        ? 'Sohbetlerin soldaki listede saklanır. Bir şey sor.'
        : 'Başlamak için Gemini anahtarını ekle.'));
      if (!S.hasKey()) {
        var add = S.el('button', null, 'Anahtar ekle');
        add.type = 'button';
        add.addEventListener('click', showKey);
        w.appendChild(add);
      }
      thread.appendChild(w);
      return;
    }
    chat.messages.forEach(function (m) { thread.appendChild(bubble(m)); });
    thread.scrollTop = thread.scrollHeight;
  }

  function renderAll() { renderChats(); renderThread(); }

  function setPill(text, error) {
    pill.textContent = text;
    pill.classList.toggle('is-err', !!error);
    pill.title = text;
  }

  function grow() {
    msg.style.height = 'auto';
    msg.style.height = Math.min(160, msg.scrollHeight) + 'px';
  }

  function submit() {
    var text = msg.value.trim();
    if (!text || busy) return;
    if (!S.hasKey()) { showKey(); return; }
    var chat = active() || newChat();
    var context = chat.messages.filter(function (m) { return !m.error; }).slice(-MEMORY).map(function (m) {
      return { role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] };
    });
    context.push({ role: 'user', parts: [{ text: text }] });
    chat.messages.push({ role: 'user', text: text });
    if (chat.title === 'Yeni sohbet') chat.title = text.slice(0, 40) + (text.length > 40 ? '…' : '');
    chat.updated = Date.now();
    state.chats = [chat].concat(state.chats.filter(function (c) { return c.id !== chat.id; }));
    msg.value = '';
    grow();
    save();
    renderAll();

    busy = true;
    send.disabled = true;
    setPill('Yazıyor…');
    var typing = S.el('div', 'b21 b21-ai');
    typing.innerHTML = '<span class="b21-dots" aria-label="XSX yazıyor"><i></i><i></i><i></i></span>';
    thread.appendChild(typing);
    thread.scrollTop = thread.scrollHeight;

    S.generate({ tier: 'v21', system: SYSTEM, contents: context, maxTokens: 600, temperature: 0.8 })
      .then(function (res) {
        chat.messages.push({ role: 'assistant', text: res.text });
        setPill(res.model + ' • ' + (res.ms / 1000).toFixed(1).replace('.', ',') + ' sn');
      })
      .catch(function (error) {
        chat.messages.push({ role: 'assistant', text: error.message, error: true });
        setPill('Hata', true);
      })
      .then(function () {
        busy = false;
        send.disabled = false;
        save();
        renderAll();
        msg.focus();
      });
  }

  function showKey() {
    keyerr.textContent = '';
    keyinput.value = '';
    keymodal.hidden = false;
    keyinput.focus();
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
  msg.addEventListener('input', grow);
  msg.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); }
  });
  document.getElementById('new').addEventListener('click', function () {
    if (busy) return;
    var current = active();
    if (!current || current.messages.length) newChat();
    renderAll();
    openSide(false);
    msg.focus();
  });
  document.getElementById('keybtn').addEventListener('click', function () { openSide(false); showKey(); });
  document.getElementById('keycancel').addEventListener('click', function () { keymodal.hidden = true; });
  keymodal.addEventListener('click', function (event) { if (event.target === keymodal) keymodal.hidden = true; });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (!keymodal.hidden) keymodal.hidden = true;
    else if (side.classList.contains('is-open')) openSide(false);
  });
  keyform.addEventListener('submit', function (event) {
    event.preventDefault();
    var result = S.saveKey(keyinput.value);
    if (!result.ok) { keyerr.textContent = result.error; return; }
    keyinput.value = '';
    keymodal.hidden = true;
    setPill('Anahtar kaydedildi');
    renderAll();
    msg.focus();
  });
  menu.addEventListener('click', function () { openSide(!side.classList.contains('is-open')); });
  scrim.addEventListener('click', function () { openSide(false); });

  if (state.active && !active()) state.active = state.chats[0] ? state.chats[0].id : null;
  renderAll();
  setPill(S.hasKey() ? 'Hazır' : 'Anahtar yok', !S.hasKey());
})();
