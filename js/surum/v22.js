/* XSX AI 2.2.0 — modlar, yaratıcılık ve uzunluk ayarı, 10 mesaj hafıza */
(function () {
  'use strict';

  var S = window.XSXS;
  var STORE = 'xsx.surum22.v1';
  var MEMORY = 10;
  var MODES = {
    genel: { label: 'Genel', hint: 'Genel modda bir şey sor…', prompt: 'Genel sohbet modundasın. Net ve yardımsever yanıt ver.' },
    kod: { label: 'Kodlama', hint: 'Kod iste veya hatanı yapıştır…', prompt: 'Kodlama modundasın. Çalışan kodu dil etiketli kod bloğunda ver, ardından kısa Türkçe açıklama yaz.' },
    ceviri: { label: 'Çeviri', hint: 'Çevrilecek metni yaz…', prompt: 'Çeviri modundasın. Metin Türkçeyse İngilizceye, değilse Türkçeye çevir; kullanıcı hedef dil belirtirse ona çevir. Yalnızca çeviriyi ver.' },
    ozet: { label: 'Özetle', hint: 'Özetlenecek metni yapıştır…', prompt: 'Özet modundasın. Verilen metni en fazla 5 maddede özetle, sonunda tek cümlelik ana fikir ver.' },
    yaratici: { label: 'Yaratıcı', hint: 'Şiir, hikâye veya fikir iste…', prompt: 'Yaratıcı moddasın. Özgün, canlı ve şiirsel bir dil kullan.' }
  };
  var LENGTH_NOTE = { 300: 'Kısa yanıt ver (birkaç cümle).', 700: 'Orta uzunlukta yanıt ver.', 1400: 'Gerekirse ayrıntılı ve uzun yanıt ver.' };

  var cards = document.getElementById('cards');
  var form = document.getElementById('form');
  var msg = document.getElementById('msg');
  var send = document.getElementById('send');
  var modeNow = document.getElementById('mode-now');
  var temp = document.getElementById('temp');
  var tempOut = document.getElementById('temp-out');
  var panel = document.getElementById('panel');
  var keyform = document.getElementById('keyform');
  var keyinput = document.getElementById('keyinput');
  var keyerr = document.getElementById('keyerr');
  var keyState = document.getElementById('key-state');

  var saved = S.readJSON(STORE, null) || {};
  var state = {
    messages: Array.isArray(saved.messages) ? saved.messages : [],
    mode: MODES[saved.mode] ? saved.mode : 'genel',
    temp: typeof saved.temp === 'number' ? saved.temp : 0.8,
    len: [300, 700, 1400].indexOf(saved.len) !== -1 ? saved.len : 700
  };
  var busy = false;

  function save() {
    state.messages = state.messages.slice(-60);
    S.writeJSON(STORE, state);
  }

  function system() {
    return 'Sen XSX AI 2.2’sin (15 Kasım 2026), Mod Merkezi’ne sahip XSX sürümü. ' + MODES[state.mode].prompt + ' ' + LENGTH_NOTE[state.len] +
      ' Markdown kullanabilirsin (başlık, liste, kod bloğu) ama tablo kullanma. Son 10 mesajı hatırlarsın. Kullanıcı sesle yazabilir ve yanıtlarını sesli dinleyebilir; ses tanımadan gelen yazım hatalarını bağlamdan anla. ' +
      'Görsel inceleyemez, görsel veya video oluşturamazsın; istenirse bunun XSX AI 2.3 ve 3.0’da olduğunu söyle. Kullanıcı başka dil istemedikçe Türkçe yaz.' +
      S.DEV + ' Bugünün tarihi: ' + S.today() + '.';
  }

  function card(m) {
    if (m.role === 'user') {
      var you = S.el('div', 'card22 card22-you');
      you.innerHTML = S.md(m.text, 'plain');
      return you;
    }
    var c = S.el('article', 'card22 ' + (m.error ? 'card22-err' : 'card22-ai'));
    var top = S.el('div', 'card22-top');
    top.appendChild(S.el('span', 'card22-tag', m.error ? 'Hata' : (MODES[m.mode] || MODES.genel).label));
    if (!m.error) {
      var copy = S.el('button', 'card22-copy', 'Kopyala');
      copy.type = 'button';
      copy.addEventListener('click', function () {
        S.copyText(m.text).then(function () {
          copy.textContent = 'Kopyalandı';
          setTimeout(function () { copy.textContent = 'Kopyala'; }, 1400);
        }, function () { copy.textContent = 'Kopyalanamadı'; });
      });
      top.appendChild(copy);
      var sp = S.speakButton('card22-copy card22-speak', function () { return m.text; });
      if (sp) top.appendChild(sp);
    }
    c.appendChild(top);
    var body = S.el('div', 'md');
    body.innerHTML = m.error ? S.esc(m.text) : S.md(m.text, 'full', { copy: true, tables: false });
    c.appendChild(body);
    return c;
  }

  function render() {
    S.stopSpeaking();
    cards.textContent = '';
    if (!state.messages.length) {
      var e = S.el('div', 'empty22');
      e.appendChild(S.el('b', null, 'XSX AI 2.2'));
      e.appendChild(S.el('span', null, S.hasKey()
        ? 'Sağdaki Mod Merkezi’nden bir mod seç ve yazmaya başla.'
        : 'Önce Mod Merkezi’ndeki alana Gemini anahtarını gir.'));
      cards.appendChild(e);
      return;
    }
    state.messages.forEach(function (m) { cards.appendChild(card(m)); });
    cards.scrollTop = cards.scrollHeight;
  }

  function syncControls() {
    document.querySelector('input[name="mode"][value="' + state.mode + '"]').checked = true;
    document.querySelector('input[name="len"][value="' + state.len + '"]').checked = true;
    temp.value = String(state.temp);
    tempOut.textContent = state.temp.toFixed(1).replace('.', ',');
    modeNow.textContent = MODES[state.mode].label;
    msg.placeholder = MODES[state.mode].hint;
    var has = S.hasKey();
    keyState.textContent = has ? 'Gemini anahtarı kayıtlı ✓ (değiştirmek için yenisini gir)' : 'Gemini anahtarı gerekli';
    keyState.className = 'key-state ' + (has ? 'is-ok' : 'is-no');
    panel.classList.toggle('needs-key', !has);
  }

  function grow() {
    msg.style.height = 'auto';
    msg.style.height = Math.min(140, msg.scrollHeight) + 'px';
  }

  function submit() {
    var text = msg.value.trim();
    if (!text || busy) return;
    if (!S.hasKey()) { keyinput.focus(); keyerr.textContent = 'Önce anahtarı kaydet.'; return; }
    var context = state.messages.filter(function (m) { return !m.error; }).slice(-MEMORY).map(function (m) {
      return { role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] };
    });
    context.push({ role: 'user', parts: [{ text: text }] });
    state.messages.push({ role: 'user', text: text });
    msg.value = '';
    grow();
    save();
    render();

    busy = true;
    send.disabled = true;
    var wait = S.el('div', 'card22-wait');
    wait.innerHTML = '<i></i><span></span>';
    wait.querySelector('span').textContent = MODES[state.mode].label + ' modu düşünüyor…';
    cards.appendChild(wait);
    cards.scrollTop = cards.scrollHeight;
    var mode = state.mode;

    S.generate({ tier: 'v22', system: system(), contents: context, maxTokens: state.len, temperature: state.temp })
      .then(function (res) { state.messages.push({ role: 'assistant', text: res.text, mode: mode, model: res.model }); })
      .catch(function (error) { state.messages.push({ role: 'assistant', text: error.message, error: true }); })
      .then(function () {
        busy = false;
        send.disabled = false;
        save();
        render();
        msg.focus();
      });
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
  msg.addEventListener('input', grow);
  msg.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); }
  });
  document.querySelectorAll('input[name="mode"]').forEach(function (r) {
    r.addEventListener('change', function () { state.mode = r.value; save(); syncControls(); });
  });
  document.querySelectorAll('input[name="len"]').forEach(function (r) {
    r.addEventListener('change', function () { state.len = Number(r.value); save(); });
  });
  temp.addEventListener('input', function () {
    state.temp = Math.round(Number(temp.value) * 10) / 10;
    tempOut.textContent = state.temp.toFixed(1).replace('.', ',');
    save();
  });
  document.getElementById('clear').addEventListener('click', function () {
    if (busy) return;
    state.messages = [];
    save();
    render();
  });
  keyform.addEventListener('submit', function (event) {
    event.preventDefault();
    var result = S.saveKey(keyinput.value);
    if (!result.ok) { keyerr.textContent = result.error; return; }
    keyinput.value = '';
    keyerr.textContent = '';
    syncControls();
    render();
    msg.focus();
  });

  var dockErr = document.getElementById('dock-err');
  S.attachMic(document.getElementById('mic'), msg, function (text) {
    dockErr.textContent = text;
    dockErr.hidden = !text;
  }, grow);

  syncControls();
  render();
})();
