/* XSX AI Yardımcı — BYOK anahtar kurulumu ve güvenli komut yönlendirme.
   Paylaşılan anahtar, gerçek API anahtarı üretimi veya serbest eylem yoktur. */
(function () {
  'use strict';

  var isGithub = /xsxai\.github\.io$/i.test(location.hostname);
  var STORAGE = 'xsx.settings.v1';
  var LINKS = {
    google: 'https://aistudio.google.com/apikey',
    openai: 'https://platform.openai.com/api-keys'
  };

  var VERSIONS = [
    { keys: ['1.0', 'v1.0', 'bir nokta sıfır'], label: 'XSX AI 1.0', url: 'surum/1-0.html' },
    { keys: ['2.0', 'v2.0'], label: 'XSX AI 2.0', url: 'surum/2-0.html' },
    { keys: ['2.1', 'v2.1'], label: 'XSX AI 2.1', url: 'surum/2-1.html' },
    { keys: ['2.2', 'v2.2'], label: 'XSX AI 2.2', url: 'surum/2-2.html' },
    { keys: ['2.3', 'v2.3'], label: 'XSX AI 2.3', url: 'surum/2-3.html' },
    { keys: ['2.4', 'v2.4'], label: 'XSX AI 2.4', url: 'app.html' },
    { keys: ['3.0', 'v3.0', 'nova 3.0'], label: 'XSX AI 3.0 Nova', url: 'surum/3-0.html' },
    { keys: ['3.1', 'v3.1', 'nova 3.1', 'nova'], label: 'XSX AI 3.1 Nova', url: 'surum/3-1.html' }
  ];

  function fold(text) { return String(text || '').toLocaleLowerCase('tr-TR'); }
  function $(id) { return document.getElementById(id); }

  function platformNote() {
    var box = $('dl-platform');
    if (!box) return;
    var ua = navigator.userAgent || '';
    if (/Quest|OculusBrowser/i.test(ua)) {
      box.textContent = 'Meta Quest algılandı. VR paketini buradan indirip BASLAT-VR.html ile açabilirsin; VR oturumu Google/Qoder sitesindeki VR sayfasında çalışır.';
    } else if (/Windows/i.test(ua)) {
      box.textContent = 'Bilgisayar algılandı. En kolay yol Windows kurulum EXE; dosyaları incelemek istersen Windows güvenli ZIP içindeki BASLAT.bat ile başlat.';
    } else if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) {
      box.textContent = 'Telefon algılandı. Bütün sürümler ZIP paketini indirip tarayıcıdan aç; ana ekrana ekleyerek PWA olarak kullanabilirsin. Windows EXE yalnızca bilgisayarda çalışır.';
    } else {
      box.textContent = 'Cihazın algılandı. Platforma özel paket: Windows için EXE/BAT, telefon için web ZIP (PWA), Quest için Google/Qoder sitesindeki VR sayfası.';
    }
  }

  function readSettings() {
    try { return JSON.parse(localStorage.getItem(STORAGE) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function writeSettings(value) {
    try { localStorage.setItem(STORAGE, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function keyFor(provider) {
    if (window.XSXS && XSXS.keyFor) return XSXS.keyFor(provider) || '';
    var s = readSettings();
    return s[provider === 'openai' ? 'openaiApiKey' : 'geminiApiKey'] || '';
  }
  function saveKey(provider, raw) {
    var key = String(raw || '').trim();
    if (!key) return 'Önce bir anahtar yapıştır.';
    if (window.XSXS && XSXS.saveKey) {
      try { XSXS.saveKey(key, provider); }
      catch (e) { return 'Anahtar kaydedilemedi: ' + (e.message || 'bilinmiyor'); }
    } else {
      var s = readSettings();
      s.apiKeyMigrated = true;
      s.apiProvider = provider;
      s[provider === 'openai' ? 'openaiApiKey' : 'geminiApiKey'] = key;
      s.apiKey = key;
      if (!writeSettings(s)) return 'Tarayıcı depolaması kapalı; anahtar kaydedilemedi.';
    }
    return 'Anahtar yalnızca bu cihazda saklandı.';
  }

  /* XSX KEY: gerçek API anahtarı DEĞİLDİR. Yalnızca bu cihazda tutulan yerel profil etiketidir. */
  function cleanName(raw) {
    return fold(String(raw || '').trim()).replace(/\s+/g, ' ').slice(0, 80);
  }
  function localSalt() {
    try {
      if (window.crypto && crypto.getRandomValues) {
        var bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      }
    } catch (e) {}
    return Date.now().toString(16) + Math.random().toString(16).slice(2);
  }
  function simpleDigest(text) {
    var h1 = 0x811c9dc5, h2 = 0x1000193;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 + c, 0x01000193) >>> 0;
    }
    var hex = ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
    return hex;
  }
  function digestHex(text) {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return Promise.resolve(simpleDigest(text));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buffer) {
      return Array.prototype.map.call(new Uint8Array(buffer), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }).catch(function () { return simpleDigest(text); });
  }
  function createXsxKey(raw) {
    var name = cleanName(raw);
    if (!name) return Promise.resolve({ error: 'Önce profil adını yaz.' });
    var salt = localSalt();
    return digestHex('XSXAI|' + name + '|' + salt).then(function (hex) {
      var body = hex.slice(0, 16).toUpperCase().match(/.{1,4}/g).join('-');
      return { key: 'XSXAI-' + body, name: name, salt: salt };
    });
  }
  function saveXsxKey(raw) {
    return createXsxKey(raw).then(function (out) {
      if (out.error) return out.error;
      var s = readSettings();
      s.xsxKey = out.key;
      s.xsxProfileName = out.name;
      s.xsxKeySalt = out.salt;
      if (!writeSettings(s)) return 'Tarayıcı depolaması kapalı; XSX KEY kaydedilemedi.';
      var result = $('xsx-helper-xsx-result');
      if (result) { result.value = out.key; result.hidden = false; }
      return 'XSX KEY oluşturuldu: ' + out.key + ' · Bu bir API anahtarı değildir; yalnızca bu cihazdaki profil adındır.';
    });
  }

  function css() {
    var el = document.createElement('style');
    el.id = 'xsx-helper-style';
    el.textContent = [
      '#xsx-helper-fab{position:fixed;right:18px;bottom:18px;z-index:2147483000;width:54px;height:54px;border:0;border-radius:50%;background:#ffe600;color:#0a0a0a;font:900 20px/54px system-ui;text-align:center;cursor:pointer;box-shadow:0 10px 32px #0008}',
      '#xsx-helper{position:fixed;right:18px;bottom:84px;z-index:2147483000;width:min(92vw,380px);max-height:min(76vh,620px);overflow:auto;padding:16px;border:1px solid rgba(255,230,0,.34);border-radius:18px;background:#101218;color:#f2f2f5;font:14px/1.5 system-ui,sans-serif;box-shadow:0 20px 60px #000b}',
      '#xsx-helper[hidden]{display:none}',
      '#xsx-helper h3{margin:0 0 6px;font-size:17px}',
      '#xsx-helper p{margin:8px 0;color:#c9c9d2;font-size:12px}',
      '#xsx-helper .xsx-tabs{display:flex;gap:8px;margin:10px 0}',
      '#xsx-helper button.xsx-tab{flex:1;padding:8px;border:1px solid #ffffff26;border-radius:9px;background:#1a1d25;color:#fff;cursor:pointer}',
      '#xsx-helper button.xsx-tab[aria-selected=true]{background:#ffe600;color:#0a0a0a;border-color:#ffe600}',
      '#xsx-helper input,#xsx-helper textarea,#xsx-helper select{width:100%;box-sizing:border-box;margin:6px 0;padding:10px;border:1px solid #ffffff26;border-radius:10px;background:#0b0d12;color:#fff;font:13px system-ui}',
      '#xsx-helper textarea{min-height:74px;resize:vertical}',
      '#xsx-helper button.xsx-go{width:100%;padding:10px;border:0;border-radius:10px;background:#ffe600;color:#0a0a0a;font-weight:800;cursor:pointer}',
      '#xsx-helper .xsx-status{margin-top:10px;padding:9px 11px;border-radius:10px;background:#ffffff0d;color:#ffe600;font-size:12px;word-break:break-word}',
      '#xsx-helper a{color:#ffe600}',
      '#xsx-helper .xsx-proposal{margin-top:8px;padding:10px;border:1px solid #22c55e55;border-radius:10px;background:#22c55e12;color:#d9ffe6}',
      '#xsx-helper .xsx-hint{margin:6px 0;color:#ffe600;font-size:11px}',
      '#xsx-helper .xsx-token{font:700 12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em}',
      '#xsx-helper .xsx-close{position:absolute;right:12px;top:10px;border:0;background:none;color:#aaa;font-size:20px;cursor:pointer}'
    ].join('\n');
    document.head.appendChild(el);
  }

  function build() {
    platformNote();
    if ($('xsx-helper')) return;
    css();
    var fab = document.createElement('button');
    fab.id = 'xsx-helper-fab';
    fab.type = 'button';
    fab.textContent = '✦';
    fab.title = 'XSX AI Yardımcı';
    fab.setAttribute('aria-label', 'XSX AI Yardımcı');
    document.body.appendChild(fab);

    var box = document.createElement('section');
    box.id = 'xsx-helper';
    box.hidden = true;
    box.setAttribute('aria-label', 'XSX AI yardımcı paneli');
    box.innerHTML = [
      '<button type="button" class="xsx-close" aria-label="Kapat">×</button>',
      '<h3>XSX AI Yardımcı</h3>',
      '<p>Talimatını yaz; güvenli bir işlem öneririm. Hiçbir eylem sen onaylamadan çalışmaz.</p>',
      '<div class="xsx-tabs">',
      '<button type="button" class="xsx-tab" data-tab="command" aria-selected="true">Talimat</button>',
      '<button type="button" class="xsx-tab" data-tab="key" aria-selected="false">Anahtar</button>',
      '</div>',
      '<div data-panel="command">',
      '<textarea id="xsx-helper-input" placeholder="Örn: 3.1’i aç, indirmelere git, anahtar nasıl girilir?"></textarea>',
      '<button type="button" class="xsx-go" id="xsx-helper-analyze">Analiz et</button>',
      '<div class="xsx-proposal" id="xsx-helper-proposal" hidden></div>',
      '</div>',
      '<div data-panel="key" hidden>',
      '<p>BYOK: Google veya OpenAI anahtarını yalnızca sen girersin. XSXAI adına paylaşılan veya üretilen gerçek API anahtarı yoktur.</p>',
      '<select id="xsx-helper-provider"><option value="xsx">XSX KEY · ücretsiz yerel profil</option><option value="google" selected>Google Gemini</option><option value="openai">OpenAI</option></select>',
      '<p class="xsx-hint" id="xsx-helper-xsx-note" hidden>XSX KEY, girdiğin isimden ve bu cihazdaki rastgele tuzdan üretilir. API erişimi vermez; Gemini/OpenAI için resmî anahtar gerekir.</p>',
      '<input id="xsx-helper-key" type="password" autocomplete="off" placeholder="Kendi anahtarını yapıştır" />',
      '<input id="xsx-helper-xsx-result" class="xsx-token" type="text" readonly hidden aria-label="Oluşturulan XSX KEY" />',
      '<button type="button" class="xsx-go" id="xsx-helper-save">Anahtarı cihazıma kaydet</button>',
      '<p><a id="xsx-helper-create" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Kendi anahtarını resmî sitede oluştur →</a></p>',
      '</div>',
      '<div class="xsx-status" id="xsx-helper-status" role="status">Hazır.</div>'
    ].join('');
    document.body.appendChild(box);

    fab.addEventListener('click', function () { box.hidden = !box.hidden; });
    box.querySelector('.xsx-close').addEventListener('click', function () { box.hidden = true; });
    box.querySelectorAll('.xsx-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        box.querySelectorAll('.xsx-tab').forEach(function (t) { t.setAttribute('aria-selected', String(t === tab)); });
        box.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== tab.dataset.tab; });
      });
    });
    var provider = $('xsx-helper-provider');
    var create = $('xsx-helper-create');
    var keyInput = $('xsx-helper-key');
    var saveButton = $('xsx-helper-save');
    var xsxNote = $('xsx-helper-xsx-note');
    var xsxResult = $('xsx-helper-xsx-result');

    function updateProviderMode() {
      var isXsx = provider.value === 'xsx';
      keyInput.type = isXsx ? 'text' : 'password';
      keyInput.placeholder = isXsx ? 'Profil adın (ör. Ahmet)' : 'Kendi anahtarını yapıştır';
      saveButton.textContent = isXsx ? 'XSX KEY oluştur' : 'Anahtarı cihazıma kaydet';
      if (xsxNote) xsxNote.hidden = !isXsx;
      if (create) {
        create.hidden = isXsx;
        if (!isXsx) create.href = LINKS[provider.value] || LINKS.google;
      }
      var existing = isXsx ? (readSettings().xsxKey || '') : '';
      if (xsxResult) { xsxResult.value = existing; xsxResult.hidden = !existing; }
    }
    provider.addEventListener('change', updateProviderMode);
    updateProviderMode();

    saveButton.addEventListener('click', function () {
      var status = $('xsx-helper-status');
      if (provider.value === 'xsx') {
        saveXsxKey(keyInput.value).then(function (message) {
          status.textContent = message;
          keyInput.value = '';
          updateProviderMode();
        }).catch(function (e) {
          status.textContent = 'XSX KEY oluşturulamadı: ' + (e.message || 'bilinmiyor');
        });
        return;
      }
      status.textContent = saveKey(provider.value, keyInput.value);
      keyInput.value = '';
    });
    $('xsx-helper-analyze').addEventListener('click', analyze);
    $('xsx-helper-input').addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); analyze(); }
    });
  }

  function propose(label, action, target) {
    var holder = $('xsx-helper-proposal');
    var status = $('xsx-helper-status');
    if (isGithub && action === 'url' && /vr\.html/i.test(target)) {
      if (status) status.textContent = 'VR yalnızca Google/Qoder sitesinde açılır; bu arşivde sürüm dosyaları ve indirmeler bulunur.';
      if (holder) holder.hidden = true;
      return;
    }
    if (!holder) return;
    holder.hidden = false;
    holder.textContent = '';
    var text = document.createElement('div');
    text.textContent = 'Öneri: ' + label;
    var apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'xsx-go';
    apply.textContent = 'Onayla ve uygula';
    apply.addEventListener('click', function () {
      if (action === 'url') {
        if (isGithub && /vr\.html/i.test(target)) {
          status.textContent = 'VR yalnızca Google/Qoder sitesinde açılır; bu arşivde sürüm dosyaları ve indirmeler bulunur.';
          return;
        }
        location.href = target;
      } else if (action === 'hash') {
        location.hash = target;
      } else if (action === 'key') {
        var panel = $('xsx-helper');
        if (panel) {
          panel.querySelectorAll('.xsx-tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === 'key')); });
          panel.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== 'key'; });
        }
        if (target === 'xsx') {
          var select = $('xsx-helper-provider');
          if (select) {
            select.value = 'xsx';
            select.dispatchEvent(new Event('change'));
          }
          status.textContent = 'Profil adını yaz; XSX KEY bu cihazda üretilecek.';
        } else {
          status.textContent = 'Kendi anahtarını resmî siteden alıp aşağıya yapıştır.';
        }
      }
      holder.hidden = true;
    });
    holder.appendChild(text);
    holder.appendChild(apply);
    status.textContent = 'Analiz tamamlandı. Uygulamak için öneriyi onayla.';
  }

  var SYSTEM = [
    'Sen XSX AI yardımcısın. Kullanıcı talimatını yalnızca izinli işlemlere eşleştir.',
    'JSON yanıt ver: {"action":"url|hash|key","target":"..."}',
    'İzinli URL hedefleri: surum/1-0.html, surum/2-0.html, surum/2-1.html, surum/2-2.html, surum/2-3.html, app.html, surum/3-0.html, surum/3-1.html, surumler.html, index.html, vr.html.',
    'İzinli hash hedefi: #indirmeler. Anahtar isteğinde action=key.',
    'XSX KEY isteğinde action=key ve target="xsx"; bu yalnızca yerel profil etiketidir, gerçek API anahtarı değildir.',
    'Başka dosya, komut, gerçek anahtar üretimi veya izin dışı eylem önerme. Emin değilsen action="none" de.'
  ].join(' ');

  function withAI(raw) {
    if (window.XSXS && XSXS.generate && XSXS.hasKey && XSXS.hasKey()) {
      return XSXS.generate({
        tier: 'v10',
        system: SYSTEM,
        contents: [{ role: 'user', parts: [{ text: String(raw) }] }],
        json: true,
        maxTokens: 160,
        temperature: 0
      }).then(function (out) { return out && out.text ? out.text : ''; });
    }
    if (window.XSX && XSX.ai && XSX.ai.isReady && XSX.ai.isReady() && XSX.ai.complete) {
      return XSX.ai.complete({
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: String(raw) }],
        maxTokens: 160,
        temperature: 0
      });
    }
    return Promise.reject(new Error('Kendi anahtarın girilmedi; yerel analiz kullanılıyor.'));
  }

  function parseAI(text) {
    var match = String(text || '').match(/\{[\s\S]*?\}/);
    if (!match) return null;
    try { return JSON.parse(match[0]); }
    catch (e) { return null; }
  }

  function allowed(decision) {
    if (!decision || !decision.action) return null;
    if (decision.action === 'key') {
      var xsx = decision.target === 'xsx';
      return {
        label: xsx ? 'XSX KEY kurulum panelini aç' : 'Anahtar kurulum panelini aç',
        action: 'key',
        target: xsx ? 'xsx' : ''
      };
    }
    if (decision.action === 'hash' && decision.target === '#indirmeler') {
      return { label: 'İndirme merkezine git', action: 'hash', target: '#indirmeler' };
    }
    if (decision.action === 'url') {
      var target = String(decision.target || '').replace(/^\.?\//, '');
      var found = null;
      VERSIONS.forEach(function (v) { if (v.url === target) found = v; });
      if (target === 'vr.html') return { label: 'VR sayfasını aç', action: 'url', target: 'vr.html' };
      if (target === 'surumler.html') return { label: 'Sürümler listesini aç', action: 'url', target: 'surumler.html' };
      if (target === 'index.html') return { label: 'Ana sayfayı aç', action: 'url', target: 'index.html' };
      if (found) return { label: found.label + ' sayfasını aç', action: 'url', target: found.url };
    }
    return null;
  }

  function analyze() {
    var raw = $('xsx-helper-input') ? $('xsx-helper-input').value : '';
    var q = fold(raw);
    if (!q.trim()) { $('xsx-helper-status').textContent = 'Önce bir talimat yaz.'; return; }

    var status = $('xsx-helper-status');
    status.textContent = 'Kendi anahtarınla analiz ediliyor…';
    withAI(raw).then(function (text) {
      var choice = allowed(parseAI(text));
      if (!choice) { localAnalyze(q); return; }
      propose(choice.label, choice.action, choice.target);
    }).catch(function () { localAnalyze(q); });
  }

  function localAnalyze(q) {
    if (/xsx\s*key|xsx anahtar|kendi key|ücretsiz key/i.test(q)) {
      propose('XSX KEY oluştur', 'key', 'xsx');
      return;
    }
    if (/anahtar|key|api|gemini|openai/i.test(q)) {
      propose('Anahtar kurulum panelini aç', 'key', '');
      return;
    }
    if (/indir|download|zip|exe|dosya/i.test(q)) {
      propose('İndirme merkezine git', 'hash', '#indirmeler');
      return;
    }
    if (/vr|quest|sinema|webxr/i.test(q)) {
      propose('VR sayfasını aç', 'url', 'vr.html');
      return;
    }
    if (/sürüm|surum|liste/i.test(q)) {
      propose('Sürümler listesini aç', 'url', 'surumler.html');
      return;
    }
    if (/ana sayfa|anasayfa|site/i.test(q)) {
      propose('Ana sayfayı aç', 'url', 'index.html');
      return;
    }
    for (var i = 0; i < VERSIONS.length; i++) {
      for (var j = 0; j < VERSIONS[i].keys.length; j++) {
        if (q.indexOf(VERSIONS[i].keys[j]) !== -1) {
          propose(VERSIONS[i].label + ' sayfasını aç', 'url', VERSIONS[i].url);
          return;
        }
      }
    }
    $('xsx-helper-status').textContent = 'Talimatı güvenli bir işleme eşleştiremedim. Örnek: “3.1’i aç”, “indirmelere git”, “anahtar nasıl girilir?”';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
