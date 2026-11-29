/* XSX AI 2.0.0 — klasik pencere: en yeni mesaj üstte, kısa hafıza */
(function () {
  'use strict';

  var S = window.XSXS;
  var STORE = 'xsx.surum20.v1';
  var MEMORY = 4;
  var log = document.getElementById('log');
  var form = document.getElementById('form');
  var msg = document.getElementById('msg');
  var send = document.getElementById('send');
  var count = document.getElementById('count');
  var status = document.getElementById('status');
  var progress = document.getElementById('progress');
  var memo = document.getElementById('memo');
  var keybox = document.getElementById('keybox');
  var keyform = document.getElementById('keyform');
  var keyinput = document.getElementById('keyinput');
  var keyerr = document.getElementById('keyerr');
  var about = document.getElementById('about');
  var clock = document.getElementById('clock');

  var SYSTEM = 'Sen XSX AI 2.0’sın (15 Kasım 2026). Klasik bir sohbet programısın: 2-5 cümlelik, sade, düz metin yanıtlar ver. ' +
    'Markdown, tablo, başlık ve kod bloğu kullanma. Yalnızca son iki soru-cevabı hatırlarsın. Kod istenirse en fazla birkaç satır göster ve ' +
    'ayrıntılı iş için daha yeni bir XSX sürümünü öner. Türkçe yanıt ver.' + S.DEV + ' Bugünün tarihi: ' + S.today() + '.';

  var messages = (S.readJSON(STORE, []) || []).filter(function (m) { return m && m.text; }).slice(-40);
  var busy = false;

  function time(ts) {
    try { return new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  function remembered() {
    return messages.filter(function (m) { return !m.error; }).slice(-MEMORY);
  }

  function render() {
    log.textContent = '';
    if (!messages.length) {
      log.appendChild(S.el('p', 'm20-empty', S.hasKey()
        ? 'Henüz mesaj yok. Yukarıya yazıp “Gönder”e bas. Yeni mesajlar burada en üstte görünür.'
        : 'Gemini anahtarı yok. Menüden “Anahtar”a tıklayıp Google AI Studio anahtarını gir.'));
    }
    messages.slice().reverse().forEach(function (m) {
      var box = S.el('div', 'm20 ' + (m.error ? 'm20-err' : m.role === 'user' ? 'm20-you' : 'm20-ai'));
      var who = S.el('div', 'm20-who', m.error ? 'Sistem uyarısı:' : m.role === 'user' ? 'Sen dedin ki:' : 'XSX AI diyor ki:');
      who.appendChild(S.el('span', 'm20-time', time(m.at)));
      box.appendChild(who);
      var text = S.el('div', 'm20-text');
      text.innerHTML = S.md(m.text, 'plain');
      box.appendChild(text);
      if (m.role !== 'user' && !m.error) {
        var voice = S.speakButton('version-speak', function () { return m.text; });
        if (voice) box.appendChild(voice);
      }
      log.appendChild(box);
    });
    log.scrollTop = 0;
    memo.textContent = 'Hafıza: ' + Math.min(2, Math.floor(remembered().length / 2)) + '/2';
  }

  function save() { S.writeJSON(STORE, messages.slice(-40)); }

  function setBusy(state, text) {
    busy = state;
    send.disabled = state;
    msg.disabled = state;
    progress.hidden = !state;
    status.textContent = text || (state ? 'XSX AI yazıyor…' : 'Hazır');
    if (!state) msg.focus();
  }

  function submit() {
    var text = msg.value.trim();
    if (!text || busy) return;
    if (!S.hasKey()) { showKey(); return; }
    var context = remembered().map(function (m) {
      return { role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] };
    });
    messages.push({ role: 'user', text: text, at: Date.now() });
    msg.value = '';
    updateCount();
    save();
    render();
    setBusy(true);
    context.push({ role: 'user', parts: [{ text: text }] });
    S.generate({ tier: 'v20', system: SYSTEM, contents: context, maxTokens: 320, temperature: 0.8 })
      .then(function (res) {
        messages.push({ role: 'assistant', text: res.text, at: Date.now() });
        setBusy(false, 'Bağlı • ' + res.model + ' • ' + (res.ms / 1000).toFixed(1).replace('.', ',') + ' sn');
      })
      .catch(function (error) {
        messages.push({ role: 'assistant', text: error.message, error: true, at: Date.now() });
        setBusy(false, 'Hata');
      })
      .then(function () { save(); render(); });
  }

  function updateCount() { count.textContent = msg.value.length + ' / 1000'; }

  function showKey() {
    about.hidden = true;
    keybox.hidden = false;
    keyerr.textContent = '';
    keyinput.value = '';
    keyinput.focus();
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
  msg.addEventListener('input', updateCount);
  S.attachMic(document.getElementById('mic'), msg, function (text) { document.getElementById('voice-status').textContent = text; }, updateCount);
  msg.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); }
  });

  keyform.addEventListener('submit', function (event) {
    event.preventDefault();
    var result = S.saveKey(keyinput.value);
    if (!result.ok) { keyerr.textContent = result.error; return; }
    keyinput.value = '';
    keybox.hidden = true;
    status.textContent = 'Anahtar kaydedildi';
    render();
    msg.focus();
  });

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    if (act === 'clear') {
      if (busy) return;
      messages = [];
      save();
      render();
      status.textContent = 'Yeni sohbet';
      msg.focus();
    } else if (act === 'key') {
      showKey();
    } else if (act === 'about') {
      keybox.hidden = true;
      about.hidden = false;
    } else if (act === 'close-key') {
      keybox.hidden = true;
    } else if (act === 'close-about') {
      about.hidden = true;
    }
  });

  function tick() {
    try { clock.textContent = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { clock.textContent = ''; }
  }
  tick();
  setInterval(tick, 15000);

  render();
  updateCount();
  if (!S.hasKey()) showKey();
  else msg.focus();
})();
