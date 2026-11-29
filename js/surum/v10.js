/* XSX AI 1.0.0 — hafızasız, tek turlu komut satırı */
(function () {
  'use strict';

  var S = window.XSXS;
  var out = document.getElementById('out');
  var form = document.getElementById('form');
  var input = document.getElementById('cmd');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var history = [];
  var cursor = -1;
  var busy = false;

  var SYSTEM = 'Sen XSX AI 1.0’sın: 14 Kasım 2026’da çıkan ilk ve en basit XSX yapay zekâ sürümü. Eski bir terminal programı gibi konuş: ' +
    'en fazla 3 kısa cümle, düz metin. Markdown, liste, emoji ve kod bloğu kullanma. Hafızan yok; önceki mesajları bilmezsin. ' +
    'Uzun veya karmaşık iş isteyen sorularda kısa bir özet ver ve “Bu iş için daha yeni bir XSX sürümünü dene.” de. Türkçe yanıt ver.' +
    S.DEV + ' Bugünün tarihi: ' + S.today() + '.';

  function up(text) { return String(text).toLocaleUpperCase('tr-TR'); }
  function scroll() { out.scrollTop = out.scrollHeight; }

  function row(text, cls) {
    var node = S.el('div', 't-row' + (cls ? ' ' + cls : ''), text == null ? '' : text);
    out.appendChild(node);
    scroll();
    return node;
  }

  function type(text, cls, speed) {
    var node = row('', cls);
    if (reduced) { node.textContent = text; scroll(); return Promise.resolve(); }
    return new Promise(function (resolve) {
      var i = 0;
      var step = Math.max(1, Math.round(text.length / 240));
      var timer = setInterval(function () {
        i = Math.min(text.length, i + step);
        node.textContent = text.slice(0, i);
        scroll();
        if (i >= text.length) { clearInterval(timer); resolve(); }
      }, speed || 16);
    });
  }

  function lock(state) {
    busy = state;
    input.disabled = state;
    if (!state) input.focus();
  }

  function help() {
    [
      'KOMUTLAR:',
      '  YARDIM            BU LİSTE',
      '  ANAHTAR <KEY>     GEMINI / OPENAI ANAHTARINI KAYDET',
      '  ANAHTAR           ANAHTAR DURUMU',
      '  YAPAY ZEKA        GEMINI / OPENAI DURUMU',
      '  KAYNAK            BÜTÜN KODU GÖSTER',
      '  TEMİZLE           EKRANI TEMİZLE',
      '  SAAT              TARİH VE SAAT',
      '  HAKKINDA          SÜRÜM BİLGİSİ',
      '  SÜRÜMLER          SÜRÜM MERKEZİNE DÖN',
      'BUNLARIN DIŞINDAKİ HER SATIR SEÇİLİ YAPAY ZEKÂYA SORU OLARAK GİDER.'
    ].forEach(function (l) { row(l, 't-sys'); });
  }

  function keyCommand(arg) {
    if (!arg) {
      row(S.hasKey() ? 'ANAHTAR: KAYITLI (2.4 UYGULAMASIYLA ORTAK).' : 'ANAHTAR: YOK. AISTUDIO.GOOGLE.COM/APIKEY ADRESİNDEN AL.', 't-sys');
      return;
    }
    var result = S.saveKey(arg);
    if (result.ok) row('ANAHTAR KAYDEDİLDİ. ARTIK SORU SORABİLİRSİN.', 't-sys');
    else row('HATA: ' + up(result.error), 't-err');
  }

  function providerStatus() {
    var pref = S.providerPreference();
    var active = pref === 'auto' ? (S.hasProviderKey('openai') ? 'OPENAI' : S.hasProviderKey('google') ? 'GEMINI' : 'YOK') : up(pref);
    row('YAPAY ZEKA DURUMU:', 't-sys');
    row('  GEMINI ........ ' + (S.hasProviderKey('google') ? 'KAYITLI' : 'YOK'), 't-sys');
    row('  OPENAI ........ ' + (S.hasProviderKey('openai') ? 'KAYITLI' : 'YOK'), 't-sys');
    row('  AKTİF ......... ' + active, 't-sys');
    row('DEĞİŞTİRMEK İÇİN ÜSTTEKİ GEMINI / OPENAI DÜĞMELERİNİ KULLAN.', 't-sys');
  }

  function esc(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function showSource() {
    var old = document.getElementById('v10-source');
    if (old) { old.remove(); return; }
    var overlay = S.el('div', 't-source');
    overlay.id = 'v10-source';
    overlay.innerHTML = '<div class="t-source-box" role="dialog" aria-modal="true" aria-label="1.0 kaynak kodu">' +
      '<div class="t-source-head"><strong>XSX AI 1.0 · TÜM KOD</strong><button type="button" class="t-source-close">KAPAT [ESC]</button></div>' +
      '<pre class="t-source-pre">YÜKLENİYOR…</pre></div>';
    document.body.appendChild(overlay);
    var pre = overlay.querySelector('.t-source-pre');
    overlay.querySelector('.t-source-close').addEventListener('click', function () { overlay.remove(); input.focus(); });
    overlay.addEventListener('click', function (event) { if (event.target === overlay) overlay.remove(); });
    document.addEventListener('keydown', function once(event) {
      if (event.key === 'Escape') { overlay.remove(); document.removeEventListener('keydown', once); }
    });
    var files = ['../js/surum/core.js', '../js/surum/v10.js', '../css/surum/v10.css', '../surum/1-0.html'];
    Promise.all(files.map(function (file) {
      return fetch(file).then(function (response) {
        if (!response.ok) throw new Error(file + ' · HTTP ' + response.status);
        return response.text();
      }).then(function (text) { return '===== ' + file + ' =====\n' + text; })
        .catch(function (error) { return '===== ' + file + ' =====\n[OKUNAMADI: ' + error.message + ']'; });
    })).then(function (parts) { pre.textContent = parts.join('\n\n'); });
  }

  function ask(question) {
    lock(true);
    var wait = row('İŞLENİYOR', 't-sys t-busy');
    S.generate({
      tier: 'v10',
      system: SYSTEM,
      contents: [{ role: 'user', parts: [{ text: question }] }],
      maxTokens: 160,
      temperature: 1
    }).then(function (res) {
      wait.remove();
      return type(up(res.text)).then(function () {
        var voice = S.speakButton('version-speak', function () { return res.text; });
        if (voice) out.appendChild(voice);
        row('[' + up(res.model) + ' • ' + (res.ms / 1000).toFixed(1).replace('.', ',') + ' SN]', 't-meta');
      });
    }).catch(function (error) {
      wait.remove();
      row('HATA: ' + up(error.message), 't-err');
      if (error.noKey) row('ÖRNEK: ANAHTAR AIza...', 't-sys');
    }).then(function () { lock(false); });
  }

  function run(raw) {
    var text = raw.trim();
    if (!text) return;
    var keyMatch = text.match(/^anahtar(?:\s+(.+))?$/i);
    row('XSX> ' + (keyMatch && keyMatch[1] ? 'ANAHTAR ********' : up(text)), 't-you');
    if (!keyMatch) {
      history.push(text);
      if (history.length > 30) history.shift();
    }
    cursor = -1;
    var word = up(text).replace(/\s+/g, ' ');
    if (keyMatch) { keyCommand(keyMatch[1] || ''); return; }
    if (word === 'YARDIM' || word === 'HELP' || word === '?') { help(); return; }
    if (word === 'TEMİZLE' || word === 'TEMIZLE' || word === 'CLS') { out.textContent = ''; return; }
    if (word === 'SAAT') { row(up(new Date().toLocaleString('tr-TR')), 't-sys'); return; }
    if (word === 'HAKKINDA') {
      row('XSX AI 1.0.0 — 14 KASIM 2026 • İLK SÜRÜM.', 't-sys');
      row('TEK TUR • HAFIZA YOK • EN FAZLA 160 TOKEN • DÜZ METİN • GEMİNİ / OPENAI.', 't-sys');
      row('KODLAR TAMAMEN GÖRÜNÜR: KAYNAK KOMUTUNU KULLAN.', 't-sys');
      return;
    }
    if (word === 'YAPAY ZEKA' || word === 'YAPAYZEKA' || word === 'AI' || word === 'PROVIDER') { providerStatus(); return; }
    if (word === 'KAYNAK' || word === 'KOD' || word === 'SOURCE') { showSource(); row('KAYNAK KODU AÇILDI. KAPATMAK İÇİN ESC.', 't-sys'); return; }
    if (word === 'SÜRÜMLER' || word === 'SURUMLER') { location.href = '../surumler.html#surum-1-0-0'; return; }
    ask(text);
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var value = input.value;
    input.value = '';
    input.type = 'text';
    run(value);
  });

  var sourceBtn = document.querySelector('[data-source-open]');
  if (sourceBtn) sourceBtn.addEventListener('click', function () { showSource(); input.focus(); });

  Array.prototype.forEach.call(document.querySelectorAll('[data-ai-provider]'), function (button) {
    button.addEventListener('click', function () {
      var id = button.getAttribute('data-ai-provider');
      var label = id === 'openai' ? 'OPENAI' : 'GEMINI';
      input.value = 'ANAHTAR ';
      input.type = 'password';
      input.focus();
      row(label + ' ANAHTARINI YAPIŞTIR VE ENTER’A BAS. ANAHTAR SADECE BU CİHAZDA SAKLANIR.', 't-sys');
    });
  });

  S.attachMic(document.getElementById('mic'), input, function (text) { document.getElementById('voice-status').textContent = text; }, function () { input.dispatchEvent(new Event('input')); });

  input.addEventListener('input', function () {
    var secret = /^anahtar\s/i.test(input.value);
    if ((input.type === 'password') !== secret) input.type = secret ? 'password' : 'text';
  });

  input.addEventListener('keydown', function (event) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (!history.length) return;
    event.preventDefault();
    if (event.key === 'ArrowUp') cursor = cursor === -1 ? history.length - 1 : Math.max(0, cursor - 1);
    else cursor = cursor === -1 ? -1 : cursor + 1;
    if (cursor >= history.length) cursor = -1;
    input.value = cursor === -1 ? '' : history[cursor];
  });

  document.addEventListener('click', function (event) {
    if (event.target.closest('a')) return;
    if (!busy && !window.getSelection().toString()) input.focus();
  });

  var boot = [
    ['XSX BIOS v1.0   (C) 2026 AHMET KAYASAROĞLU', 't-sys'],
    ['BELLEK TESTİ ............ 640K TAMAM', 't-sys'],
    ['NÖRAL ÇEKİRDEK .......... YÜKLENDİ', 't-sys'],
    ['AI BAĞLANTISI ........... ' + (S.hasKey() ? 'ANAHTAR BULUNDU' : 'ANAHTAR YOK'), S.hasKey() ? 't-sys' : 't-err'],
    ['', ''],
    ['XSX AI 1.0 HAZIR. TEK SORU SOR, TEK CEVAP AL. HAFIZA YOK.', ''],
    ['KOMUT LİSTESİ İÇİN: YARDIM · KODLAR İÇİN: KAYNAK', 't-sys']
  ];
  if (!S.hasKey()) boot.push(['ÖNCE ANAHTAR GİR:  ANAHTAR <GEMINI VEYA OPENAI ANAHTARIN>', 't-err']);

  lock(true);
  boot.reduce(function (p, item) {
    return p.then(function () { return type(item[0], item[1], 9); });
  }, Promise.resolve()).then(function () { lock(false); });
})();
