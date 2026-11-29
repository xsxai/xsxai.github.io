/* XSX AI 2.3.0 — sekmeli oturumlar, görsel anlama, yanıt görüntüleyici, 16 mesaj hafıza */
(function () {
  'use strict';

  var S = window.XSXS;
  var STORE = 'xsx.surum23.v1';
  var MEMORY = 16;
  var MAX_FILES = 3;

  var tabs = document.getElementById('tabs');
  var panes = document.getElementById('panes');
  var log = document.getElementById('log');
  var form = document.getElementById('form');
  var msg = document.getElementById('msg');
  var send = document.getElementById('send');
  var fileInput = document.getElementById('file');
  var filesBox = document.getElementById('files');
  var view = document.getElementById('view');
  var viewQ = document.getElementById('view-q');
  var viewMeta = document.getElementById('view-meta');
  var tCopy = document.getElementById('t-copy');
  var tSave = document.getElementById('t-save');
  var tSpeak = document.getElementById('t-speak');
  var keydlg = document.getElementById('keydlg');
  var keyform = document.getElementById('keyform');
  var keyinput = document.getElementById('keyinput');
  var keyerr = document.getElementById('keyerr');
  var draw = document.getElementById('draw');
  var imgUrls = {};

  var SYSTEM = 'Sen XSX AI 2.3’sün (15 Kasım 2026), çift panelli XSX sürümü. Görselleri inceleyip yorumlayabilirsin; kullanıcı “Görsel çiz” düğmesiyle görsel de oluşturabilir. ' +
    'Yanıtların ayrı bir görüntüleyicide Markdown olarak gösterilir: başlık, liste, tablo ve dil etiketli kod bloğu kullanabilirsin. ' +
    'Video oluşturamaz, web’de arama yapamazsın; istenirse bunların XSX AI 3.0 Nova’da olduğunu söyle. ' +
    'Yapılandırılmış, doğru ve öz yanıt ver. Son 16 mesajı hatırlarsın. Kullanıcı başka dil istemedikçe Türkçe yaz.' + S.DEV + ' Bugünün tarihi: ' + S.today() + '.';

  var saved = S.readJSON(STORE, null) || {};
  var state = { sessions: Array.isArray(saved.sessions) ? saved.sessions : [], active: saved.active || null };
  var pending = [];
  var selected = null;
  var busy = false;
  var speaking = false;

  function save() {
    state.sessions = state.sessions.slice(0, 12);
    S.writeJSON(STORE, state);
  }

  function session() {
    return state.sessions.filter(function (s) { return s.id === state.active; })[0] || null;
  }

  function newSession() {
    var s = { id: S.uid(), title: 'Oturum ' + (state.sessions.length + 1), items: [] };
    state.sessions.push(s);
    state.active = s.id;
    selected = null;
    save();
    return s;
  }

  function setView(name) {
    panes.setAttribute('data-view', name);
    document.querySelectorAll('.switch button').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-view') === name);
    });
  }

  function renderTabs() {
    tabs.textContent = '';
    state.sessions.forEach(function (s) {
      var on = s.id === state.active;
      var tab = S.el('div', 'tab' + (on ? ' is-on' : ''));
      var open = S.el('button', 'tab-open', s.title);
      open.type = 'button';
      open.setAttribute('role', 'tab');
      open.setAttribute('aria-selected', on ? 'true' : 'false');
      open.title = s.title;
      open.addEventListener('click', function () {
        if (busy) return;
        state.active = s.id;
        selected = null;
        save();
        renderAll();
      });
      var x = S.el('button', 'tab-x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', s.title + ' oturumunu kapat');
      x.addEventListener('click', function () {
        if (busy) return;
        state.sessions = state.sessions.filter(function (o) { return o.id !== s.id; });
        if (!state.sessions.length) newSession();
        else if (state.active === s.id) { state.active = state.sessions[state.sessions.length - 1].id; selected = null; }
        save();
        renderAll();
      });
      tab.appendChild(open);
      tab.appendChild(x);
      tabs.appendChild(tab);
    });
  }

  function renderLog() {
    var s = session();
    log.textContent = '';
    if (!s.items.length) {
      var e = S.el('div', 'log-empty');
      e.appendChild(S.el('b', null, 'XSX AI 2.3'));
      e.appendChild(S.el('span', null, S.hasKey()
        ? 'Sorunu aşağıya yaz; yanıt sağdaki görüntüleyicide açılır. Görsel de ekleyebilirsin.'
        : 'Başlamak için üstteki “Anahtar” düğmesinden Gemini anahtarını gir.'));
      log.appendChild(e);
      return;
    }
    s.items.forEach(function (item, index) {
      var b = S.el('button', 'qa' + (index === selected ? ' is-on' : ''));
      b.type = 'button';
      b.appendChild(S.el('span', 'qa-q', item.q || '(yalnızca görsel)'));
      var preview = item.pending ? (item.drawn ? 'Görsel çiziliyor…' : 'Yanıt bekleniyor…')
        : item.drawn && !item.error ? '▨ Görsel oluşturuldu' + (imgUrls[item.id] ? '' : ' (bu oturumda değil)') : S.plainText(item.a).slice(0, 180);
      b.appendChild(S.el('span', 'qa-a' + (item.error ? ' is-err' : ''), preview));
      if (item.images && item.images.length) b.appendChild(S.el('span', 'qa-img', '▣ ' + item.images.join(', ')));
      b.addEventListener('click', function () {
        selected = index;
        renderLog();
        renderView();
        setView('view');
      });
      log.appendChild(b);
    });
    log.scrollTop = log.scrollHeight;
  }

  function renderView() {
    var s = session();
    var item = selected != null ? s.items[selected] : null;
    if (speaking) { S.stopSpeaking(); speaking = false; tSpeak.textContent = 'Sesli oku'; }
    view.textContent = '';
    viewQ.textContent = item ? (item.q || '(yalnızca görsel)') : '';
    viewMeta.textContent = '';
    var ready = !!(item && !item.pending && !item.error);
    var drawn = !!(item && item.drawn);
    tCopy.disabled = tSpeak.disabled = !ready || drawn;
    tSave.disabled = !ready || (drawn && !imgUrls[item.id]);
    tSave.textContent = drawn ? 'Görseli indir' : '.txt indir';
    if (!item) {
      view.appendChild(S.el('p', 'view-empty', 'Soldaki günlükten bir soru seç ya da yeni bir soru sor.'));
      return;
    }
    if (item.pending) {
      var sk = S.el('div', 'skel');
      sk.setAttribute('aria-label', drawn ? 'Görsel çiziliyor' : 'Yanıt hazırlanıyor');
      sk.innerHTML = '<i></i><i></i><i></i><i></i>';
      view.appendChild(sk);
      return;
    }
    if (item.error) {
      view.appendChild(S.el('p', 'view-err', item.a));
      return;
    }
    if (drawn) {
      if (imgUrls[item.id]) {
        var img = document.createElement('img');
        img.className = 'view-img';
        img.src = imgUrls[item.id];
        img.alt = 'Oluşturulan görsel: ' + item.q;
        view.appendChild(img);
      } else {
        view.appendChild(S.el('p', 'view-gone', '2.3 oluşturduğu görselleri kalıcı saklamaz; bu görsel sayfa yenilendiği için artık yok. (Kalıcı galeri 3.0 Nova’da.)'));
      }
      if (item.a) view.appendChild(S.el('p', null, item.a));
      viewMeta.textContent = item.model + ' • ' + (item.ms / 1000).toFixed(1).replace('.', ',') + ' sn';
      return;
    }
    view.innerHTML = S.md(item.a, 'full', { copy: true, tables: true });
    viewMeta.textContent = item.model + ' • ' + (item.ms / 1000).toFixed(1).replace('.', ',') + ' sn';
  }

  function renderFiles() {
    filesBox.textContent = '';
    filesBox.hidden = !pending.length;
    pending.forEach(function (f, i) {
      var chip = S.el('span', 'chip23');
      var img = document.createElement('img');
      img.src = f.url;
      img.alt = '';
      chip.appendChild(img);
      chip.appendChild(S.el('span', null, f.name));
      var rm = S.el('button', null, '×');
      rm.type = 'button';
      rm.setAttribute('aria-label', f.name + ' ekini kaldır');
      rm.addEventListener('click', function () {
        URL.revokeObjectURL(f.url);
        pending.splice(i, 1);
        renderFiles();
      });
      chip.appendChild(rm);
      filesBox.appendChild(chip);
    });
  }

  function showAskError(text) {
    var old = form.querySelector('.ask-err');
    if (old) old.remove();
    if (!text) return;
    var p = S.el('p', 'ask-err', text);
    p.setAttribute('role', 'alert');
    form.appendChild(p);
  }

  function renderAll() { renderTabs(); renderLog(); renderView(); }

  function submit() {
    var text = msg.value.trim();
    if ((!text && !pending.length) || busy) return;
    if (!S.hasKey()) { showKey(); return; }
    if (draw.checked && !text) { showAskError('Ne çizileceğini yaz.'); return; }
    showAskError('');
    var s = session();
    if (draw.checked) { submitDraw(s, text); return; }
    var context = [];
    s.items.filter(function (it) { return !it.error && !it.pending; }).slice(-MEMORY / 2).forEach(function (it) {
      context.push({ role: 'user', parts: [{ text: it.drawn ? 'Görsel çiz: ' + it.q : it.q || 'Görsel gönderdim.' }] });
      context.push({ role: 'model', parts: [{ text: it.drawn ? '[Görsel oluşturuldu ve gösterildi.] ' + (it.a || '') : it.a }] });
    });
    var files = pending.slice();
    context.push({ role: 'user', parts: S.partsFor(text, files) });
    var item = { q: text, a: '', pending: true, images: files.map(function (f) { return f.name; }) };
    s.items.push(item);
    if (/^Oturum \d+$/.test(s.title) && text) s.title = text.slice(0, 24) + (text.length > 24 ? '…' : '');
    selected = s.items.length - 1;
    pending = [];
    renderFiles();
    msg.value = '';
    busy = true;
    send.disabled = true;
    renderAll();

    S.generate({ tier: 'v23', system: SYSTEM, contents: context, maxTokens: 1600, temperature: 0.7 })
      .then(function (res) {
        item.a = res.text;
        item.model = res.model;
        item.ms = res.ms;
      })
      .catch(function (error) {
        item.a = error.message;
        item.error = true;
      })
      .then(function () {
        delete item.pending;
        files.forEach(function (f) { URL.revokeObjectURL(f.url); });
        busy = false;
        send.disabled = false;
        save();
        if (session() === s) renderAll(); else renderTabs();
      });
  }

  function submitDraw(s, text) {
    var files = pending.slice();
    var item = { id: S.uid(), q: text, a: '', pending: true, drawn: true, images: files.map(function (f) { return f.name; }) };
    s.items.push(item);
    if (/^Oturum \d+$/.test(s.title)) s.title = 'Çizim: ' + text.slice(0, 18) + (text.length > 18 ? '…' : '');
    selected = s.items.length - 1;
    pending = [];
    renderFiles();
    msg.value = '';
    busy = true;
    send.disabled = true;
    renderAll();
    setView('view');

    S.generateImage({ prompt: text, aspect: '1:1', images: files })
      .then(function (res) {
        var bin = atob(res.data);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        imgUrls[item.id] = URL.createObjectURL(new Blob([bytes], { type: res.mime }));
        item.ext = /png/.test(res.mime) ? 'png' : /webp/.test(res.mime) ? 'webp' : 'jpg';
        item.a = (res.note || '').trim().slice(0, 400);
        item.model = res.model;
        item.ms = res.ms;
      })
      .catch(function (error) {
        item.a = error.message;
        item.error = true;
      })
      .then(function () {
        delete item.pending;
        files.forEach(function (f) { URL.revokeObjectURL(f.url); });
        busy = false;
        send.disabled = false;
        save();
        if (session() === s) renderAll(); else renderTabs();
      });
  }

  function showKey() {
    keyerr.textContent = '';
    keyinput.value = '';
    keydlg.hidden = false;
    keyinput.focus();
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
  msg.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); submit(); }
  });
  fileInput.addEventListener('change', function () {
    var list = Array.prototype.slice.call(fileInput.files || []);
    fileInput.value = '';
    if (pending.length + list.length > MAX_FILES) showAskError('En fazla ' + MAX_FILES + ' görsel eklenebilir.');
    list.slice(0, Math.max(0, MAX_FILES - pending.length)).forEach(function (file) {
      S.readFile(file).then(function (f) {
        if (f.kind !== 'image') { showAskError(file.name + ': 2.3 yalnızca görsel kabul eder.'); return; }
        pending.push(f);
        renderFiles();
      }, function (error) { showAskError(error.message); });
    });
  });
  document.getElementById('tab-add').addEventListener('click', function () {
    if (busy) return;
    newSession();
    renderAll();
    setView('log');
    msg.focus();
  });
  document.querySelectorAll('.switch button').forEach(function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
  });
  function currentItem() { var s = session(); return selected != null ? s.items[selected] : null; }
  tCopy.addEventListener('click', function () {
    var item = currentItem();
    if (!item) return;
    S.copyText(item.a).then(function () {
      tCopy.textContent = 'Kopyalandı';
      setTimeout(function () { tCopy.textContent = 'Kopyala'; }, 1400);
    }, function () { tCopy.textContent = 'Kopyalanamadı'; });
  });
  tSave.addEventListener('click', function () {
    var item = currentItem();
    if (!item) return;
    var a = document.createElement('a');
    if (item.drawn) {
      if (!imgUrls[item.id]) return;
      a.href = imgUrls[item.id];
      a.download = 'xsx-2.3-gorsel-' + new Date().toISOString().slice(0, 10) + '.' + (item.ext || 'png');
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    var blob = new Blob(['Soru: ' + (item.q || '(görsel)') + '\n\n' + item.a + '\n'], { type: 'text/plain;charset=utf-8' });
    a.href = URL.createObjectURL(blob);
    a.download = 'xsx-2.3-yanit-' + new Date().toISOString().slice(0, 10) + '.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  if (S.canSpeak()) {
    tSpeak.hidden = false;
    tSpeak.addEventListener('click', function () {
      if (speaking) { S.stopSpeaking(); speaking = false; tSpeak.textContent = 'Sesli oku'; return; }
      var item = currentItem();
      if (!item) return;
      speaking = S.speak(item.a, function () { speaking = false; tSpeak.textContent = 'Sesli oku'; });
      if (speaking) tSpeak.textContent = 'Durdur';
    });
  }
  document.getElementById('keybtn').addEventListener('click', showKey);
  document.getElementById('keycancel').addEventListener('click', function () { keydlg.hidden = true; });
  keydlg.addEventListener('click', function (event) { if (event.target === keydlg) keydlg.hidden = true; });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !keydlg.hidden) keydlg.hidden = true; });
  keyform.addEventListener('submit', function (event) {
    event.preventDefault();
    var result = S.saveKey(keyinput.value);
    if (!result.ok) { keyerr.textContent = result.error; return; }
    keyinput.value = '';
    keydlg.hidden = true;
    renderAll();
    msg.focus();
  });

  draw.addEventListener('change', function () {
    msg.placeholder = draw.checked ? 'Çizilecek görseli anlat… (eklediğin görseli de düzenler)' : 'Sorunu yaz… (Ctrl+Enter gönderir)';
    send.textContent = draw.checked ? 'Çiz' : 'Sor';
  });
  S.attachMic(document.getElementById('mic'), msg, showAskError, null);

  state.sessions.forEach(function (s) {
    s.items = (s.items || []).filter(function (it) { return !it.pending; });
  });
  if (!session()) {
    if (state.sessions.length) state.active = state.sessions[state.sessions.length - 1].id;
    else newSession();
  }
  var first = session();
  selected = first.items.length ? first.items.length - 1 : null;
  renderAll();
})();
