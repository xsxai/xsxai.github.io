/* XSX AI 3.1 Nova — akışlı yanıt, web araması, görsel, gerçek AI video, konuşan karakter, meme, VR, uygulama/oyun oluşturma, canlı ses, hafıza, PDF ve dosya ekleri */
(function () {
  'use strict';

  var S = window.XSXS;
  var V = window.XSXV;
  var A = window.XSXAIVideo;
  var STORE = 'xsx.surum31.v1';
  var MEMORY = 40;
  var MAX_FILES = 5;
  var MAX_NOTES = 30;
  var $ = function (id) { return document.getElementById(id); };

  var thread = $('thread'), scroller = $('scroll'), hero = $('hero'), heroKey = $('hero-key');
  var form = $('form'), msg = $('msg'), send = $('send'), fileInput = $('file'), filesBox = $('files');
  var cmdErr = $('cmd-err'), think = $('think'), mic = $('mic'), toEnd = $('to-end');
  var chatTitle = $('chat-title'), modelChip = $('model-chip');
  var drawer = $('drawer'), list = $('list'), search = $('search'), btnHistory = $('r-history');
  var sheetWrap = $('sheet-wrap'), btnSettings = $('r-settings');
  var thinkWrap = $('think-wrap'), toolOpts = $('tool-opts'), optRatio = $('opt-ratio'), optSec = $('opt-sec');
  var optMusic = $('opt-music'), optFrame = $('opt-frame'), optNote = $('opt-note'), optDim = $('opt-dim');
  var optEngine = $('opt-engine'), optCharacter = $('opt-character'), optMeme = $('opt-meme'), optCaptions = $('opt-captions');
  var optFx = $('opt-fx'), optFxLevel = $('opt-fx-level'), optQuality = $('opt-quality');

  var RATIOS = { gorsel: ['1:1', '16:9', '9:16', '4:3', '3:4'], video: ['16:9', '9:16', '1:1'] };
  var DIMS = ['2d', '3d', '4d'];
  var FX = window.XSXVFX ? window.XSXVFX.PRESETS : ['yok', 'sinema', 'neon', 'retro', 'aksiyon', 'ruya'];
  var ENGINES = ['auto', 'gemini', 'openai45', 'local'];
  var QUALITIES = ['mobil', 'sinema', 'ultra'];
  var VIDEO_SECS = [3, 5, 8, 15, 30, 45, 60, 120, 240];
  var TOOL_LABEL = { web: 'Web araması', gorsel: 'Görsel', video: 'Video', uygulama: 'Uygulama', hafiza: 'Hafıza' };
  var TOOL_HINT = {
    sohbet: 'Nova’ya yaz… (/video, /meme, /görsel, /uygulama, /ara, /vr, /hatırla komutları da çalışır)',
    web: 'Web’de ne arayayım?',
    gorsel: 'Oluşturulacak görseli anlat… (eklediğin görseli de düzenleyebilir)',
    video: 'Videonu anlat… (konuşan karakter, meme, 8 sn Gemini veya 45 sn OpenAI kurgusu)',
    uygulama: 'Uygulama, oyun ya da site anlat… (sonra “şunu değiştir” diyerek geliştir)'
  };
  var MOTIF_LABEL = { yildiz: 'yıldız akışı', dalga: 'dalgalar', parcacik: 'parçacıklar', halka: 'enerji halkaları', izgara: 'retro ızgara', sehir: 'gece şehri', dag: 'dağlar', ates: 'alev ve kıvılcım' };

  var INSULT = ' Kullanıcı sana hakaret ederse ya da laf sokmanı isterse pasif kalma: sert, zekice ve esprili karşılık ver; Türkçe argo ve küfür kullanabilirsin. Dozunda ve yaratıcı ol; nefret söylemi, ırkçılık, cinsiyetçilik, dini aşağılama, tehdit veya mahremiyet ihlali yapma, kullanıcıyı gerçekten aşağılama.';
  var PERSONA = {
    dengeli: 'Sıcak ama abartısız, doğal ve akıcı konuş; gerçek bir sohbet gibi yanıt ver.' + INSULT,
    profesyonel: 'Profesyonel, net ve resmî bir dil kullan; espri ve argo kullanma.',
    samimi: 'Samimi, rahat ve esprili konuş; kullanıcıya “kanka” gibi hitap edebilirsin, gerektiğinde dobra ve sert ol.' + INSULT
  };

  var saved = S.readJSON(STORE, null) || {};
  var prefs = saved.prefs || {};
  var state = {
    sessions: Array.isArray(saved.sessions) ? saved.sessions : [],
    active: saved.active || null,
    prefs: {
      persona: PERSONA[prefs.persona] ? prefs.persona : 'dengeli',
      length: [600, 2048, 4096].indexOf(prefs.length) !== -1 ? prefs.length : 2048,
      temp: typeof prefs.temp === 'number' ? prefs.temp : 0.8,
      autoSpeak: !!prefs.autoSpeak,
      custom: typeof prefs.custom === 'string' ? prefs.custom.slice(0, 600) : '',
      imgRatio: RATIOS.gorsel.indexOf(prefs.imgRatio) !== -1 ? prefs.imgRatio : '1:1',
      vidRatio: RATIOS.video.indexOf(prefs.vidRatio) !== -1 ? prefs.vidRatio : '16:9',
      vidSec: VIDEO_SECS.indexOf(prefs.vidSec) !== -1 ? prefs.vidSec : 8,
      vidMusic: prefs.vidMusic !== false,
      vidFrame: !!prefs.vidFrame,
      vidDim: DIMS.indexOf(prefs.vidDim) !== -1 ? prefs.vidDim : '3d',
      vidEngine: ENGINES.indexOf(prefs.vidEngine) !== -1 ? prefs.vidEngine : 'auto',
      vidCharacter: prefs.vidCharacter !== false,
      vidMeme: !!prefs.vidMeme,
      vidCaptions: prefs.vidCaptions !== false,
      vidFx: FX.indexOf(prefs.vidFx) !== -1 ? prefs.vidFx : 'sinema',
      vidFxLevel: typeof prefs.vidFxLevel === 'number' && isFinite(prefs.vidFxLevel) ? Math.max(0, Math.min(100, prefs.vidFxLevel)) : 70,
      vidQuality: QUALITIES.indexOf(prefs.vidQuality) !== -1 ? prefs.vidQuality : 'sinema',
      memory: Array.isArray(prefs.memory) ? prefs.memory.filter(function (x) { return typeof x === 'string' && x.trim(); }).map(function (x) { return x.slice(0, 200); }).slice(0, MAX_NOTES) : []
    }
  };
  var attachMap = {};
  var pending = [];
  var busy = false;
  var controller = null;
  var speakingId = null;
  var paintQueued = false;
  var tool = 'sohbet';
  var mediaUrls = {};
  var mediaText = {};
  var mediaMissing = {};
  var mediaLoading = {};
  var liveCanvas = {};
  var appRun = {};
  var appErr = {};
  var appCode = {};
  var appFrames = {};

  /* ---------- medya deposu (IndexedDB) ---------- */

  var dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error('IndexedDB yok.')); return; }
        var req = indexedDB.open('xsx-nova-media', 2);
        req.onupgradeneeded = function () {
          var d = req.result;
          if (!d.objectStoreNames.contains('media')) d.createObjectStore('media');
          if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    }
    return dbPromise;
  }

  function mediaTx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction('media', mode);
        var req = fn(tx.objectStore('media'));
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  function metaTx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction('meta', mode);
        var req = fn(tx.objectStore('meta'));
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  function mediaPut(id, blob) { return mediaTx('readwrite', function (st) { return st.put(blob, id); }); }

  function metaPut(id, meta) {
    return metaTx('readwrite', function (st) { return st.put(meta, id); }).catch(function () {});
  }

  function metaDrop(ids) {
    if (!ids.length) return;
    metaTx('readwrite', function (st) { ids.forEach(function (id) { st.delete(id); }); }).catch(function () {});
  }

  function mediaDrop(ids) {
    if (!ids.length) return;
    ids.forEach(function (id) {
      if (mediaUrls[id]) URL.revokeObjectURL(mediaUrls[id]);
      delete mediaUrls[id];
      delete mediaText[id];
      delete appRun[id];
      delete appErr[id];
      delete appCode[id];
    });
    mediaTx('readwrite', function (st) { ids.forEach(function (id) { st.delete(id); }); }).catch(function () {});
    metaDrop(ids);
  }

  function mediaGet(id) { return mediaTx('readonly', function (st) { return st.get(id); }); }

  function ensureMedia(m) {
    if (mediaUrls[m.id] || mediaLoading[m.id] || mediaMissing[m.id]) return;
    mediaLoading[m.id] = true;
    mediaGet(m.id).then(function (blob) {
      if (!blob) { mediaMissing[m.id] = true; return; }
      if (m.media.kind === 'app') {
        return blob.text().then(function (html) {
          mediaText[m.id] = html;
          mediaUrls[m.id] = URL.createObjectURL(blob);
        });
      }
      mediaUrls[m.id] = URL.createObjectURL(blob);
    }).catch(function () { mediaMissing[m.id] = true; }).then(function () {
      delete mediaLoading[m.id];
      var s = session();
      if (s && s.messages.indexOf(m) !== -1) renderThread();
    });
  }

  function b64Blob(data, mime) {
    var bin = atob(data);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function slug(text) {
    return String(text || 'xsx').toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğıöşü]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'xsx';
  }

  /* ---------- kalıcılık ---------- */

  function save() {
    state.sessions.sort(function (a, b) { return b.updated - a.updated; });
    state.sessions.slice(50).forEach(function (s) { mediaDrop(mediaIds(s.messages)); });
    state.sessions = state.sessions.slice(0, 50);
    var data = {
      active: state.active,
      prefs: state.prefs,
      sessions: state.sessions.map(function (s) {
        return {
          id: s.id, title: s.title, updated: s.updated,
          messages: s.messages.filter(function (m) { return !m.pending; })
        };
      })
    };
    while (!S.writeJSON(STORE, data) && data.sessions.length > 1) data.sessions.pop();
  }

  function session() {
    return state.sessions.filter(function (s) { return s.id === state.active; })[0] || null;
  }

  function newSession() {
    var s = { id: S.uid(), title: 'Yeni sohbet', updated: Date.now(), messages: [] };
    state.sessions.unshift(s);
    state.active = s.id;
    return s;
  }

  function system() {
    var p = state.prefs;
    return 'Sen XSX AI 3.1 “Nova”sın: XSX ailesinin en gelişmiş sürümü. Türkiye Türkçesiyle konuşursun; yazım hatalarını, kısaltmaları ve sokak dilini bağlamdan anlarsın. ' +
      PERSONA[p.persona] + ' Kullanıcının açık talimatlarına birebir uy; biçim, uzunluk, adım ve ton isteklerini kendi kısaltmalarınla bozma. Kısa istemediyse ayrıntılı yaz. Önce sorunun yanıtını ver; boş övgü ve kalıp açılış kullanma. “YouTube aç” gibi güvenli web isteklerini reddetme; komutun yerine getirildiğini söyle. ' +
      'Markdown’un tamamını kullanabilirsin: başlık, liste, tablo, alıntı ve dil etiketli kod bloğu. Görselleri, PDF’leri ve eklenen metin dosyalarını ayrıntılı inceleyebilirsin. ' +
      'Araçların var: “Web’de ara” açıkken ' + (S.providerInfo().id === 'openai' ? 'OpenAI web araması' : 'Google Arama') + ' sonuçlarıyla güncel bilgi verirsin; “Görsel” aracı resim oluşturur veya eklenen resmi düzenler; “Video” aracı seçtiğin Gemini veya OpenAI anahtarıyla gerçek AI video (8/15 sn, 30/45 sn zincir), OpenAI senaryo + seslendirme ile 45 sn kurgu ya da anahtarsız yerel konuşan karakter/meme videosu üretir; “Uygulama” aracı tek dosyalık çalışan uygulama, oyun veya site yazar ve sohbetin içinde çalıştırır; “VR sineması” üretilen videoları Meta Quest 3’te WebXR ile oynatır; “Canlı konuş” modu elleri serbest sesli sohbettir; “/hatırla …” ile kullanıcı bilgileri kalıcı hafızaya yazılır. ' +
      'Kullanıcı sohbet modunda görsel, video ya da uygulama/oyun isterse alttaki ilgili aracı ya da “/görsel …”, “/video …”, “/meme …”, “/senaryo …”, “/uygulama …”, “/vr” komutunu kullanmasını söyle. ' +
      'Yalnızca kullanıcının eklediği dosyaları görürsün; tüm cihaz erişimin, yönetici yetkin veya bilgisayarda komut çalıştırma yeteneğin yok. Siteleri yalnızca kullanıcının sahip olduğu ya da izinli kaynaklardan oluşturmasına yardım et. Telifi yok sayma, izin atlatma veya sınırsız yetkin varmış gibi davranma. Son 40 mesajı hatırlarsın. Bilmediğin veya gerçek zamanlı olmayan bilgileri uydurma; emin değilsen açıkça söyle. Kullanıcı başka dil istemedikçe Türkçe yaz.' +
      S.DEV + ' Yapımcının sosyal hesapları: Instagram @XATIBACK, YouTube DJ_VOJO; yalnızca sorulursa söyle. Bugünün tarihi: ' + S.today() + '.' +
      (p.memory.length ? ' Kullanıcının sana kalıcı hafızaya yazdırdığı bilgiler (ilgiliyse doğal biçimde kullan, her yanıtta tekrar etme):\n- ' + p.memory.join('\n- ') : '') +
      (p.custom ? ' Kullanıcının özel talimatı (güvenlik kurallarını aşmadığı sürece uy): ' + p.custom : '');
  }

  /* ---------- çizim ---------- */

  function nearBottom() { return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140; }
  function toBottom() { scroller.scrollTop = scroller.scrollHeight; }

  function fmtSec(ms) { return (ms / 1000).toFixed(1).replace('.', ',') + ' sn'; }

  function lastIndex(s, role) {
    for (var i = s.messages.length - 1; i >= 0; i--) if (s.messages[i].role === role) return i;
    return -1;
  }

  function actButton(label, handler, pressed) {
    var b = S.el('button', 'm-act', label);
    b.type = 'button';
    if (pressed != null) b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', handler);
    return b;
  }

  function userNode(s, m, index) {
    var wrap = S.el('div', 'm-user-wrap');
    wrap.setAttribute('data-id', m.id);
    var bubble = S.el('div', 'm-user');
    var runtime = attachMap[m.id];
    if ((m.files && m.files.length) || runtime) {
      var files = S.el('div', 'm-files');
      (runtime || m.files).forEach(function (f) {
        if (f.kind === 'image' && f.url) {
          var img = document.createElement('img');
          img.src = f.url;
          img.alt = f.name;
          files.appendChild(img);
        } else {
          files.appendChild(S.el('span', null, (f.kind === 'image' ? '▣ ' : '▤ ') + f.name));
        }
      });
      bubble.appendChild(files);
    }
    if (m.text) {
      var t = S.el('div');
      t.innerHTML = S.md(m.text, 'plain');
      bubble.appendChild(t);
    }
    wrap.appendChild(bubble);
    if (!busy && index === lastIndex(s, 'user')) {
      var meta = S.el('div', 'm-meta');
      meta.appendChild(actButton('Düzenle', function () { editLast(); }));
      meta.appendChild(actButton('Kopyala', function (e) { copyFrom(e.currentTarget, m.text); }));
      wrap.appendChild(meta);
    }
    return wrap;
  }

  function ratioStyle(el, ratio) {
    var p = String(ratio || '1:1').split(':');
    el.style.aspectRatio = (Number(p[0]) || 1) + ' / ' + (Number(p[1]) || 1);
  }

  function progNode(m) {
    var box = S.el('div', 'm-prog');
    box.appendChild(S.el('span', 'm-prog-t', m.prog || 'Hazırlanıyor…'));
    var bar = S.el('i', 'm-prog-bar');
    var fill = S.el('b');
    fill.style.width = Math.round((m.pct || 0) * 100) + '%';
    bar.appendChild(fill);
    box.appendChild(bar);
    return box;
  }

  function paintProg(m) {
    var row = thread.querySelector('[data-id="' + m.id + '"]');
    var node = row && row.querySelector('.m-prog');
    if (!node) return;
    node.querySelector('.m-prog-t').textContent = m.prog || '';
    node.querySelector('.m-prog-bar > b').style.width = Math.round((m.pct || 0) * 100) + '%';
    var tail = row.querySelector('.m-app-live');
    if (tail) { tail.textContent = m.tail || ''; tail.scrollTop = tail.scrollHeight; }
  }

  function appTitle(html) {
    var t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html || '');
    var text = t ? new DOMParser().parseFromString(t[1], 'text/html').body.textContent : '';
    return (text || '').trim().slice(0, 60) || 'Nova uygulaması';
  }

  function kb(bytes) { return (bytes / 1024).toFixed(1).replace('.', ',') + ' KB'; }

  function startFrame(m, view) {
    var html = mediaText[m.id];
    var frame = document.createElement('iframe');
    frame.className = 'm-app-frame';
    frame.title = appTitle(html);
    frame.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms allow-pointer-lock');
    frame.setAttribute('allow', 'fullscreen');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.src = 'nova-run.html';
    appFrames[m.id] = { frame: frame, html: html };
    view.appendChild(frame);
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || (data.__novaRunReady !== true && data.__novaRunError !== true)) return;
    Object.keys(appFrames).forEach(function (id) {
      var rec = appFrames[id];
      if (!rec.frame.contentWindow || rec.frame.contentWindow !== event.source) return;
      if (data.__novaRunReady && !rec.sent) {
        rec.sent = true;
        rec.frame.contentWindow.postMessage({ __novaRun: true, html: rec.html }, '*');
      } else if (data.__novaRunError && !appErr[id]) {
        appErr[id] = String(data.message || 'Bilinmeyen hata').slice(0, 400);
        var box = thread.querySelector('[data-id="' + id + '"] .m-app-err');
        if (box) paintAppErr(id, box);
      }
    });
  });

  function paintAppErr(id, box) {
    box.textContent = '';
    box.hidden = !appErr[id];
    if (!appErr[id]) return;
    box.appendChild(S.el('span', null, 'Uygulama hata verdi: ' + appErr[id]));
    var fix = actButton('Hatayı düzelt', function () {
      if (busy) return;
      var err = appErr[id];
      setTool('uygulama');
      msg.value = 'Uygulama çalışırken şu hatayı verdi, düzelt ve dosyanın tamamını yeniden ver: ' + err;
      grow();
      submit();
    });
    fix.classList.add('m-act-fix');
    box.appendChild(fix);
  }

  function appNode(m) {
    var box = S.el('div', 'm-app');
    var html = mediaText[m.id];
    var bar = S.el('div', 'm-app-bar');
    bar.appendChild(S.el('b', null, appTitle(html)));
    bar.appendChild(S.el('small', null, kb(new Blob([html]).size) + ' · ' + html.split('\n').length + ' satır · güvenli kum havuzu'));
    box.appendChild(bar);
    var view = S.el('div', 'm-app-view');
    if (appRun[m.id]) startFrame(m, view);
    else {
      var play = S.el('button', 'm-app-play');
      play.type = 'button';
      play.appendChild(S.el('i', null, '▶'));
      play.appendChild(S.el('span', null, 'Uygulamayı çalıştır'));
      play.addEventListener('click', function () { appRun[m.id] = true; renderThread(); });
      view.appendChild(play);
    }
    box.appendChild(view);
    var err = S.el('p', 'm-app-err');
    err.setAttribute('role', 'alert');
    paintAppErr(m.id, err);
    box.appendChild(err);
    var acts = S.el('div', 'm-app-acts');
    if (appRun[m.id]) {
      acts.appendChild(actButton('Tam ekran', function () {
        var f = view.querySelector('iframe');
        if (f && f.requestFullscreen) f.requestFullscreen().catch(function () {});
      }));
      acts.appendChild(actButton('Yeniden başlat', function () { delete appErr[m.id]; renderThread(); }));
    }
    acts.appendChild(actButton(appCode[m.id] ? 'Kodu gizle' : 'Kodu göster', function () { appCode[m.id] = !appCode[m.id]; renderThread(); }, !!appCode[m.id]));
    var dl = S.el('a', 'm-dl', 'HTML indir');
    dl.href = mediaUrls[m.id];
    dl.download = 'xsx-nova-' + slug(appTitle(html)) + '.html';
    acts.appendChild(dl);
    box.appendChild(acts);
    if (appCode[m.id]) {
      var code = S.el('div', 'm-text md m-app-code');
      code.innerHTML = S.md('```html\n' + html + '\n```', 'full', { copy: true });
      box.appendChild(code);
    }
    return box;
  }

  function mediaNode(m) {
    var box = S.el('div', 'm-media m-media-' + m.tool);
    if (m.pending) {
      var live = liveCanvas[m.id];
      if (live) box.appendChild(live);
      else if (m.tool === 'uygulama') {
        var tail = S.el('pre', 'm-app-live');
        tail.textContent = m.tail || '';
        box.appendChild(tail);
      } else {
        var ph = S.el('div', 'm-ph');
        ratioStyle(ph, m.ratio);
        ph.appendChild(S.el('span', 'm-ph-glow'));
        box.appendChild(ph);
      }
      box.appendChild(progNode(m));
      return box;
    }
    var url = mediaUrls[m.id];
    if (!url) {
      ensureMedia(m);
      var noun = m.media.kind === 'video' ? 'video' : m.media.kind === 'app' ? 'uygulama' : 'görsel';
      if (mediaMissing[m.id]) box.appendChild(S.el('p', 'm-gone', 'Bu ' + noun + ' bu tarayıcıda artık yok (silinmiş ya da gizli pencerede oluşturulmuş). “Yeniden üret” ile tekrar oluşturabilirsin.'));
      else {
        var wait = S.el('div', 'm-ph');
        ratioStyle(wait, m.media.kind === 'app' ? '16:9' : m.ratio);
        box.appendChild(wait);
      }
      return box;
    }
    if (m.media.kind === 'app') {
      box.appendChild(appNode(m));
      return box;
    }
    var label = m.media.kind === 'video' ? 'Oluşturulan video' : 'Oluşturulan görsel';
    if (m.media.kind === 'video') {
      var video = document.createElement('video');
      video.src = url;
      video.controls = true;
      video.playsInline = true;
      video.loop = true;
      video.preload = 'auto';
      video.setAttribute('aria-label', label);
      video.addEventListener('loadedmetadata', function () {
        if (isFinite(video.duration) && video.duration > 0 && !video.currentTime) video.currentTime = Math.min(1.2, video.duration * 0.4);
      }, { once: true });
      box.appendChild(video);
    } else {
      var img = document.createElement('img');
      img.src = url;
      img.alt = label;
      img.loading = 'lazy';
      box.appendChild(img);
    }
    var dl = S.el('a', 'm-dl', (m.media.kind === 'video' ? 'Videoyu indir (.' : 'Görseli indir (.') + m.media.ext + ')');
    dl.href = url;
    dl.download = 'xsx-nova-' + slug(m.prompt) + '.' + m.media.ext;
    box.appendChild(dl);
    if (m.media.kind === 'video') {
      var vr = S.el('a', 'm-vr', 'VR sinemasında aç · Quest 3');
      vr.href = '../vr.html?id=' + encodeURIComponent(m.id) + '&autoplay=1&from=3-1';
      box.appendChild(vr);
    }
    return box;
  }

  function sourcesNode(m) {
    var box = S.el('div', 'm-src');
    box.appendChild(S.el('b', null, 'Kaynaklar'));
    var ol = S.el('ol');
    m.sources.forEach(function (src) {
      var li = S.el('li');
      var a = S.el('a', null, src.title || src.uri);
      a.href = src.uri;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.appendChild(a);
      ol.appendChild(li);
    });
    box.appendChild(ol);
    return box;
  }

  function aiNode(s, m, index) {
    var row = S.el('div', 'm-ai' + (m.error ? ' m-err' : ''));
    row.setAttribute('data-id', m.id);
    row.appendChild(S.el('div', 'm-ava', 'X'));
    var body = S.el('div', 'm-body');
    var isMedia = (m.tool === 'gorsel' || m.tool === 'video' || m.tool === 'uygulama') && !m.error;
    if (isMedia && (m.pending || m.media)) body.appendChild(mediaNode(m));
    var text = S.el('div', 'm-text md');
    if (m.pending && !m.text && !isMedia) {
      text.innerHTML = '<span class="m-think"><i></i><i></i><i></i><span></span></span>';
      text.querySelector('.m-think > span').textContent = m.tool === 'web' ? 'Web’de arıyor…' : m.deep ? 'Derin düşünüyor…' : 'Düşünüyor…';
    } else if (m.error) {
      text.textContent = m.text;
    } else if (m.text) {
      text.innerHTML = S.md(m.text, 'full', { copy: true, tables: true }) + (m.pending ? '<span class="caret"></span>' : '');
    }
    if (m.text || !isMedia) body.appendChild(text);
    if (!m.pending && m.sources && m.sources.length) body.appendChild(sourcesNode(m));
    if (!m.pending) {
      var meta = S.el('div', 'm-meta');
      var info = [];
      if (m.tool && TOOL_LABEL[m.tool]) info.push(TOOL_LABEL[m.tool]);
      if (m.model) info.push(m.model);
      if (m.ms) info.push(fmtSec(m.ms));
      if (m.deep) info.push('derin düşünme');
      if (m.stopped) info.push('durduruldu');
      if (info.length) meta.appendChild(S.el('small', null, info.join(' • ')));
      if (!m.error) {
        meta.appendChild(actButton('Kopyala', function (e) { copyFrom(e.currentTarget, m.text); }));
        if (S.canSpeak()) {
          meta.appendChild(actButton(speakingId === m.id ? 'Durdur' : 'Sesli oku', function () { toggleSpeak(m); }, speakingId === m.id));
        }
      }
      if (!busy && index === s.messages.length - 1 && m.tool !== 'hafiza') {
        meta.appendChild(actButton('Yeniden üret', function () { regenerate(); }));
      }
      body.appendChild(meta);
    }
    row.appendChild(body);
    return row;
  }

  function renderThread() {
    var s = session();
    var keep = nearBottom();
    thread.textContent = '';
    hero.hidden = s.messages.length > 0;
    heroKey.hidden = S.hasKey();
    s.messages.forEach(function (m, i) {
      thread.appendChild(m.role === 'user' ? userNode(s, m, i) : aiNode(s, m, i));
    });
    chatTitle.textContent = s.title;
    document.title = (s.messages.length ? s.title + ' — ' : '') + 'XSX AI 3.1 Nova';
    if (keep || busy) toBottom();
    updateToEnd();
  }

  function paintStreaming() {
    paintQueued = false;
    var s = session();
    var m = s && s.messages[s.messages.length - 1];
    if (!m || !m.pending) return;
    var node = thread.querySelector('[data-id="' + m.id + '"] .m-text');
    if (!node) return;
    var stick = nearBottom();
    node.innerHTML = S.md(m.text, 'full', { copy: true, tables: true }) + '<span class="caret"></span>';
    if (stick) toBottom();
  }

  function renderList() {
    var q = search.value.trim().toLocaleLowerCase('tr-TR');
    list.textContent = '';
    var shown = state.sessions.filter(function (s) {
      if (!s.messages.length && s.id !== state.active) return false;
      if (!q) return true;
      if (s.title.toLocaleLowerCase('tr-TR').indexOf(q) !== -1) return true;
      return s.messages.some(function (m) { return String(m.text).toLocaleLowerCase('tr-TR').indexOf(q) !== -1; });
    });
    if (!shown.length) {
      list.appendChild(S.el('p', 'd-empty', q ? 'Eşleşen sohbet yok.' : 'Henüz sohbet yok.'));
    }
    shown.forEach(function (s) {
      var item = S.el('div', 'd-item' + (s.id === state.active ? ' is-on' : ''));
      var open = S.el('button', 'd-open');
      open.type = 'button';
      open.appendChild(S.el('b', null, s.title));
      var when = new Date(s.updated);
      open.appendChild(S.el('small', null, when.toLocaleDateString('tr-TR') + ' · ' + s.messages.length + ' mesaj'));
      if (s.id === state.active) open.setAttribute('aria-current', 'true');
      open.addEventListener('click', function () {
        if (busy) return;
        state.active = s.id;
        save();
        renderAll();
        if (window.matchMedia('(max-width: 760px)').matches) toggleDrawer(false);
      });
      var del = S.el('button', 'd-del', '×');
      del.type = 'button';
      del.setAttribute('aria-label', '“' + s.title + '” sohbetini sil');
      del.addEventListener('click', function () {
        if (busy) return;
        mediaDrop(mediaIds(s.messages));
        state.sessions = state.sessions.filter(function (o) { return o.id !== s.id; });
        if (state.active === s.id) {
          if (state.sessions[0]) state.active = state.sessions[0].id; else newSession();
        }
        save();
        renderAll();
      });
      item.appendChild(open);
      item.appendChild(del);
      list.appendChild(item);
    });
    $('export').disabled = !session().messages.length;
  }

  function renderFiles() {
    filesBox.textContent = '';
    filesBox.hidden = !pending.length;
    pending.forEach(function (f, i) {
      var chip = S.el('span', 'f-chip');
      if (f.kind === 'image') {
        var img = document.createElement('img');
        img.src = f.url;
        img.alt = '';
        chip.appendChild(img);
      } else {
        chip.appendChild(S.el('span', 'f-doc', (f.name.split('.').pop() || 'TXT').slice(0, 4).toUpperCase()));
      }
      chip.appendChild(S.el('span', null, f.name));
      if (f.kind === 'text') {
        var preview = S.el('button', null, 'İncele');
        preview.type = 'button';
        preview.addEventListener('click', function () {
          var dialog = document.createElement('dialog');
          dialog.className = 'file-preview';
          dialog.setAttribute('aria-label', f.name + ' içeriği');
          var close = S.el('button', null, 'Kapat');
          close.type = 'button';
          close.addEventListener('click', function () { dialog.close(); });
          dialog.addEventListener('close', function () { dialog.remove(); preview.focus(); });
          dialog.appendChild(close);
          dialog.appendChild(S.el('pre', null, f.text));
          document.body.appendChild(dialog);
          dialog.showModal();
        });
        chip.appendChild(preview);
      }
      var rm = S.el('button', null, '×');
      rm.type = 'button';
      rm.setAttribute('aria-label', f.name + ' ekini kaldır');
      rm.addEventListener('click', function () {
        if (f.url) URL.revokeObjectURL(f.url);
        pending.splice(i, 1);
        renderFiles();
      });
      chip.appendChild(rm);
      filesBox.appendChild(chip);
    });
  }

  function renderAll() { renderThread(); renderList(); }

  function showError(text) {
    cmdErr.textContent = text || '';
    cmdErr.hidden = !text;
  }

  function setBusy(on) {
    busy = on;
    send.classList.toggle('is-stop', on);
    send.setAttribute('aria-label', on ? 'Durdur' : 'Gönder');
    send.title = on ? 'Durdur (Esc)' : 'Gönder';
  }

  function updateToEnd() {
    toEnd.hidden = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 300;
  }

  function grow() {
    msg.style.height = 'auto';
    msg.style.height = Math.min(200, msg.scrollHeight) + 'px';
  }

  /* ---------- üretim ---------- */

  function contextFor(s) {
    var msgs = s.messages.filter(function (m) { return !m.pending && !m.error && (m.text || m.media || attachMap[m.id]); }).slice(-MEMORY);
    return msgs.map(function (m) {
      var tag = m.tool && TOOL_LABEL[m.tool] ? '[' + TOOL_LABEL[m.tool] + ' aracı] ' : '';
      if (m.role === 'user') {
        var files = attachMap[m.id];
        if (files) return { role: 'user', parts: S.partsFor(tag + m.text, files) };
        var note = m.files && m.files.length ? '\n(Önceki ekler: ' + m.files.map(function (f) { return f.name; }).join(', ') + ')' : '';
        return { role: 'user', parts: [{ text: tag + (m.text || 'Ek gönderdim.') + note }] };
      }
      var made = !m.media ? '' : m.media.kind === 'app' ? '[Uygulama (tek dosya HTML) oluşturuldu ve sohbette çalıştırıldı.] ' : '[' + (m.media.kind === 'video' ? 'Video' : 'Görsel') + ' oluşturuldu ve kullanıcıya gösterildi.] ';
      return { role: 'model', parts: [{ text: made + (m.text || '') }] };
    });
  }

  function begin(s, reply) {
    s.messages.push(reply);
    s.updated = Date.now();
    controller = new AbortController();
    setBusy(true);
    showError('');
    renderAll();
    toBottom();
  }

  function finish(s, reply) {
    delete reply.pending;
    delete reply.prog;
    delete reply.pct;
    delete reply.tail;
    delete liveCanvas[reply.id];
    controller = null;
    setBusy(false);
    save();
    if (session() === s) renderAll(); else renderList();
    if (reply.after) { var after = reply.after; delete reply.after; after(reply); return; }
    if (state.prefs.autoSpeak && !reply.error && !reply.media && session() === s) toggleSpeak(reply);
    if (!liveOn && !window.matchMedia('(max-width: 760px)').matches) msg.focus();
  }

  function fail(reply, error, what) {
    if (error.aborted || error.name === 'AbortError') reply.text = what + ' durduruldu.';
    else reply.text = error.message;
    reply.error = true;
    modelChip.textContent = error.aborted || error.name === 'AbortError' ? 'durduruldu' : 'hata';
  }

  function runChat(s, um, after) {
    var deep = think.checked && !um.voice;
    var web = um.tool === 'web';
    var reply = { id: S.uid(), role: 'model', text: '', pending: true, deep: deep };
    if (web) reply.tool = 'web';
    if (um.voice) { reply.voice = true; reply.after = after; }
    var contents = contextFor(s);
    begin(s, reply);

    S.generate({
      tier: 'v30',
      system: system() + (web ? ' Bu yanıtta ' + (S.providerInfo().id === 'openai' ? 'OpenAI web araması' : 'Google Arama') + ' aracın açık: güncel bilgiyi aramayla doğrula, tarihleri ve rakamları açıkça yaz.' : '') +
        (um.voice ? ' Şu an canlı sesli konuşmadasın: yanıtın sesli okunacak. 1-3 kısa, doğal cümleyle konuşur gibi yanıt ver; markdown, liste, tablo, kod, emoji ve bağlantı kullanma.' : ''),
      contents: contents,
      temperature: web ? Math.min(state.prefs.temp, 0.6) : state.prefs.temp,
      maxTokens: um.voice ? 500 : deep ? 8192 : state.prefs.length,
      think: deep,
      search: web,
      signal: controller.signal,
      onModel: function (model) { modelChip.textContent = model + ' deneniyor…'; },
      onText: function (full) {
        reply.text = full;
        if (!paintQueued) { paintQueued = true; window.requestAnimationFrame(paintStreaming); }
      }
    }).then(function (res) {
      reply.text = res.text;
      reply.model = res.model;
      reply.ms = res.ms;
      if (res.sources && res.sources.length) reply.sources = res.sources.slice(0, 8);
      modelChip.textContent = res.model;
    }).catch(function (error) {
      var partial = error.partial || reply.text;
      if (error.aborted) {
        if (partial) { reply.text = partial; reply.stopped = true; }
        else { reply.text = 'Yanıt durduruldu.'; reply.error = true; }
      } else if (partial) {
        reply.text = partial + '\n\n> Akış kesildi: ' + error.message;
        reply.stopped = true;
      } else {
        reply.text = error.message;
        reply.error = true;
      }
      modelChip.textContent = error.aborted ? 'durduruldu' : 'hata';
    }).then(function () { finish(s, reply); });
  }

  function keepMedia(reply, blob) {
    mediaUrls[reply.id] = URL.createObjectURL(blob);
    metaPut(reply.id, {
      kind: reply.media ? reply.media.kind : 'video',
      mime: blob.type || '',
      ext: reply.media ? reply.media.ext : (/mp4/.test(blob.type) ? 'mp4' : 'webm'),
      prompt: reply.prompt || '',
      title: (reply.text || '').split('\n')[0].replace(/[*_#]/g, '').slice(0, 120),
      seconds: reply.media ? reply.media.seconds : 0,
      engine: reply.engine || '',
      fx: reply.fx || '',
      fxLevel: typeof reply.fxLevel === 'number' ? reply.fxLevel : 0,
      created: Date.now(),
      version: '3.1'
    });
    return mediaPut(reply.id, blob).catch(function () {
      reply.text += '\n\n> Not: Tarayıcı depolaması dolu ya da kapalı; bu dosya sayfa yenilenince kaybolur. Şimdi indir.';
    });
  }

  /* ---------- uygulama / oyun / site oluşturucu ---------- */

  var APP_SYSTEM = 'Sen XSX AI 3.1 Nova’nın uygulama ustasısın. Kullanıcının istediği uygulamayı, oyunu ya da web sayfasını TEK, kendi kendine yeten bir HTML dosyası olarak yazarsın. Kurallar: ' +
    '1) Önce en fazla iki cümlelik Türkçe bir açıklama yaz, sonra dosyanın tamamını tek bir ```html kod bloğunda ver; bloktan sonra hiçbir şey yazma. ' +
    '2) Tüm CSS <style>, tüm JavaScript <script> içinde olsun. Dış dosya, CDN, kütüphane, web fontu, harici görsel veya ağ isteği kullanma; çalışma ortamı bunları engeller. Görseller için canvas, SVG, CSS gradyanları veya emoji kullan. ' +
    '3) Arayüzdeki bütün metinler Türkçe olsun. <title> etiketine kısa Türkçe bir ad yaz. ' +
    '4) Modern, şık ve koyu temalı tasarla; pencere boyutuna uyan, mobilde dokunmatikle de kullanılabilen duyarlı bir düzen kur. ' +
    '5) Oyunlarda başlat/yeniden başlat, skor (ve mümkünse en yüksek skor), klavye + dokunmatik kontroller ve kısa nasıl oynanır bilgisi olsun; oyun döngüsünü requestAnimationFrame ile yaz. ' +
    '6) Kod eksiksiz ve hatasız çalışsın; “...”, “buraya ekle” gibi yer tutucu bırakma, tanımsız değişken kullanma. ' +
    '7) localStorage kullanabilirsin ama sayfa kapanınca silinir; alert/confirm yerine sayfa içi arayüz tercih et. ' +
    '8) Zararlı, aldatıcı (kimlik avı, sahte giriş sayfası) veya kullanıcı verisi toplayan içerik yazma.' + S.DEV;

  function extractHtml(text) {
    var best = '';
    var re = /```(?:html|htm)?[^\n]*\n([\s\S]*?)```/gi;
    var m;
    while ((m = re.exec(text))) if (m[1].length > best.length) best = m[1];
    if (!best) {
      var open = /```(?:html|htm)?[^\n]*\n([\s\S]*)$/i.exec(text);
      if (open) best = open[1];
    }
    if (!best) {
      var start = text.search(/<!doctype html|<html[\s>]/i);
      if (start !== -1) best = text.slice(start);
    }
    best = best.trim();
    return /<(html|body|div|canvas|script|style|main|section)[\s>]/i.test(best) ? best : '';
  }

  function appSummary(text) {
    var before = text.split('```')[0].trim();
    return before.slice(0, 600);
  }

  function previousApp(s, beforeIndex) {
    for (var i = Math.min(beforeIndex, s.messages.length) - 1; i >= 0; i--) {
      var m = s.messages[i];
      if (m.role === 'model' && m.media && m.media.kind === 'app' && !m.error) return m;
    }
    return null;
  }

  function appHtmlOf(m) {
    if (mediaText[m.id]) return Promise.resolve(mediaText[m.id]);
    return mediaGet(m.id).then(function (blob) { return blob ? blob.text() : ''; }, function () { return ''; });
  }

  function runApp(s, um) {
    var files = attachMap[um.id] || [];
    var reply = { id: S.uid(), role: 'model', text: '', pending: true, tool: 'uygulama', prompt: um.text, prog: 'Plan çıkarılıyor…', pct: 0.02, tail: '' };
    var prev = previousApp(s, s.messages.indexOf(um));
    var deep = think.checked;
    if (deep) reply.deep = true;
    begin(s, reply);
    var ctl = controller;
    var t0 = performance.now();
    (prev ? appHtmlOf(prev) : Promise.resolve('')).then(function (oldHtml) {
      if (ctl.signal.aborted) throw Object.assign(new Error('Durduruldu.'), { aborted: true });
      var ask = oldHtml
        ? 'Bu sohbette daha önce yazdığın uygulamanın şu anki kodu:\n```html\n' + oldHtml + '\n```\n\nŞu değişikliği yap: ' + (um.text || 'Eklediğim dosyalara göre güncelle.') + '\n\nDosyanın TAMAMINI güncellenmiş hâliyle yeniden ver.'
        : 'Şunu yap: ' + (um.text || 'Eklediğim dosyaya göre bir uygulama yap.');
      if (oldHtml) reply.revised = true;
      reply.prog = oldHtml ? 'Önceki uygulama güncelleniyor…' : 'Kod yazılıyor…';
      paintProg(reply);
      return S.generate({
        tier: 'v30',
        system: APP_SYSTEM + (state.prefs.memory.length ? ' Kullanıcı hakkında bilinenler: ' + state.prefs.memory.join('; ') : ''),
        contents: [{ role: 'user', parts: S.partsFor(ask, files) }],
        temperature: 0.6,
        maxTokens: 32768,
        think: deep,
        timeout: 240000,
        signal: ctl.signal,
        onModel: function (model) { modelChip.textContent = model + ' kod yazıyor…'; },
        onText: function (full) {
          var lines = full.split('\n');
          reply.tail = lines.slice(-14).join('\n');
          reply.pct = Math.min(0.95, 0.05 + full.length / 26000);
          reply.prog = (reply.revised ? 'Güncelleniyor' : 'Kod yazılıyor') + '… ' + lines.length + ' satır · ' + kb(full.length);
          if (!paintQueued) { paintQueued = true; window.requestAnimationFrame(function () { paintQueued = false; if (session() === s) paintProg(reply); }); }
        }
      });
    }).then(function (res) {
      var html = extractHtml(res.text);
      if (!html) throw new Error('Model çalıştırılabilir bir HTML dosyası döndürmedi. “Yeniden üret” ile tekrar dene ya da isteği netleştir.');
      if (!/<\/html>\s*$/i.test(html) && /<html[\s>]/i.test(html)) html += '\n</html>';
      reply.media = { kind: 'app', mime: 'text/html', ext: 'html', bytes: new Blob([html]).size };
      reply.model = res.model;
      reply.ms = performance.now() - t0;
      reply.text = appSummary(res.text) || (reply.revised ? 'Uygulama güncellendi.' : 'Uygulama hazır.');
      mediaText[reply.id] = html;
      appRun[reply.id] = true;
      modelChip.textContent = res.model;
      return keepMedia(reply, new Blob([html], { type: 'text/html;charset=utf-8' }));
    }).catch(function (error) {
      if (error.partial && !error.aborted) error = new Error('Kod akışı yarıda kesildi (' + error.message + '). “Yeniden üret” ile tekrar dene.');
      fail(reply, error, 'Uygulama oluşturma');
    }).then(function () { finish(s, reply); });
  }

  function runImage(s, um) {
    var o = um.opts || {};
    var refs = (attachMap[um.id] || []).filter(function (f) { return f.kind === 'image'; });
    var reply = { id: S.uid(), role: 'model', text: '', pending: true, tool: 'gorsel', prompt: um.text, ratio: o.ratio || '1:1',
      prog: refs.length ? 'Eklediğin görsel düzenleniyor…' : 'Görsel oluşturuluyor…' };
    begin(s, reply);
    S.generateImage({
      prompt: um.text,
      aspect: o.ratio,
      images: refs,
      signal: controller.signal,
      onModel: function (model) { reply.prog = model + ' çiziyor…'; modelChip.textContent = model + ' deneniyor…'; paintProg(reply); }
    }).then(function (res) {
      var ext = /png/.test(res.mime) ? 'png' : /webp/.test(res.mime) ? 'webp' : 'jpg';
      reply.media = { kind: 'image', mime: res.mime, ext: ext };
      reply.model = res.model;
      reply.ms = res.ms;
      reply.text = (res.note ? res.note.trim() : '') || ('Görsel hazır · oran ' + reply.ratio + (refs.length ? ' · eklediğin görselden düzenlendi' : '') + '.');
      modelChip.textContent = res.model;
      return keepMedia(reply, b64Blob(res.data, res.mime));
    }).catch(function (error) { fail(reply, error, 'Görsel üretimi'); })
      .then(function () { finish(s, reply); });
  }

  var CAM_LABEL = { yakinlas: 'yakınlaşma', uzaklas: 'uzaklaşma', sola: 'sola kaydırma', saga: 'sağa kaydırma', don: 'dönüş', sabit: 'sabit kamera' };

  var STYLE_LABEL = { anime: 'anime', minecraft: 'blok dünya', battle: 'savaş', cinematic: 'sinematik', neon: 'neon', trailer: 'fragman', cartoon: 'çizgi film', noir: 'noir' };

  function describeVideo(out) {
    var engine = out.engine || 'local';
    var tag = engine === 'openai45'
      ? 'OpenAI 45 sn kurgu' + (out.visualEngine === 'gemini' ? ' · Gemini Omni görüntü' : ' · yerel konuşan karakter')
      : engine === 'gemini' ? 'Gemini Omni' : (out.dim === '2d' ? '2D yerel' : out.dim.toUpperCase() + ' yerel');
    var title = (out.script && out.script.title) || (out.plan && out.plan.baslik) || 'XSX AI videosu';
    var size = out.width && out.height ? out.width + '×' + out.height + ' · ' : '';
    var lines = ['**' + title + '** · ' + tag + ' · ' + size + out.seconds + ' sn · ' + String(out.ext || 'mp4').toUpperCase() + (out.audio ? ' · sesli' : ' · sessiz')];
    lines.push('');
    if (out.script && out.script.lines && out.script.lines.length) {
      lines.push(out.script.source === 'openai' ? '**Senaryo · OpenAI**' : '**Senaryo · yerel**');
      out.script.lines.slice(0, 8).forEach(function (line, i) { lines.push((i + 1) + '. “' + line + '”'); });
    } else if (out.plan && out.plan.sahneler) {
      out.plan.sahneler.forEach(function (sc, i) {
        lines.push((i + 1) + '. ' + (out.dim === '2d' ? (MOTIF_LABEL[sc.motif] || sc.motif) + ' — ' + (CAM_LABEL[sc.kamera] || sc.kamera) : 'Sahne ' + (i + 1)) + (sc.metin ? ' — “' + sc.metin + '”' : ''));
      });
    }
    lines.push('');
    if (engine === 'gemini') {
      lines.push('_' + (out.clips && out.clips.length > 1 ? out.clips.length + ' Gemini Omni klipi birleştirildi. ' : '') + 'Görüntü ve ses Gemini Omni ile üretildi; konuşan karakter doğrudan modelden gelir._');
    } else if (engine === 'openai45') {
      lines.push('_OpenAI senaryo' + (out.voiceProvider ? ' + ' + out.voiceProvider + ' seslendirme' : '') + ' ile 45 saniyelik kurgu; görüntü ' + (out.visualEngine === 'gemini' ? 'Gemini Omni klipsiz sahnelerden' : 'yerel konuşan karakter motorundan') + ' gelir. OpenAI video API’si 24 Eylül 2026’da kapatıldığı için bu yol kullanılır._');
    } else {
      lines.push('_Sahne planı ' + (out.planSource === 'ai' ? (out.planProvider || 'AI') + ' tarafından' : 'yerel olarak') + ' yazıldı; video tarayıcıda ' + (out.dim === '2d' ? 'canvas animasyonu' : 'Three.js ' + out.dim.toUpperCase() + ' sahne') + ' olarak çizilip kaydedildi._');
    }
    if (out.fx && out.fx !== 'yok') {
      var fxName = window.XSXVFX && window.XSXVFX.LABEL[out.fx] ? window.XSXVFX.LABEL[out.fx].split(' · ')[0] : out.fx;
      lines.push('_Görsel efekt: ' + fxName + ' · güç %' + (typeof out.fxLevel === 'number' ? out.fxLevel : 70) + '_');
    }
    (out.notes || []).forEach(function (n) { lines.push('', '> ' + n); });
    return lines.join('\n');
  }

  function videoOpts(um) {
    var o = um.opts || {};
    return {
      prompt: um.text,
      ratio: o.ratio || '16:9',
      seconds: o.seconds || 8,
      music: o.music !== false,
      frame: o.frame,
      dim: o.dim || '3d',
      engine: o.engine || 'auto',
      character: o.character !== false,
      meme: !!o.meme,
      captions: o.captions !== false,
      fx: o.fx || 'sinema',
      fxLevel: typeof o.fxLevel === 'number' ? o.fxLevel : 70,
      quality: QUALITIES.indexOf(o.quality) !== -1 ? o.quality : 'sinema',
      image: (attachMap[um.id] || []).filter(function (f) { return f.kind === 'image'; })[0] || null
    };
  }

  function runVideo(s, um) {
    var o = videoOpts(um);
    var reply = { id: S.uid(), role: 'model', text: '', pending: true, tool: 'video', prompt: um.text, ratio: o.ratio, prog: 'Hazırlanıyor…', pct: 0 };
    begin(s, reply);
    var t0 = performance.now();
    var liveCanvasRef = null;
    function paint(detail, pct) {
      reply.prog = detail || reply.prog;
      if (typeof pct === 'number') reply.pct = Math.max(0, Math.min(0.99, pct));
      if (session() === s) paintProg(reply);
    }
    var task;
    if (!A || !A.generate) {
      task = V.create(um.text, {
        ratio: o.ratio, seconds: o.seconds, music: o.music, aiFrame: o.frame, dim: o.dim, image: o.image,
        fx: o.fx, fxLevel: o.fxLevel, quality: o.quality, signal: controller.signal,
        onStage: function (name, detail) {
          if (name === 'canvas') { liveCanvas[reply.id] = detail; if (session() === s) renderThread(); return; }
          if (name === 'cizim') paint('Video çiziliyor ve kaydediliyor… %' + Math.round((detail || 0) * 100), 0.08 + (detail || 0) * 0.9);
          else if (name === 'plan') paint(S.hasKey() ? S.providerInfo().short + ' sahne planını yazıyor…' : 'Sahne planı çıkarılıyor (anahtarsız)…', 0.03);
          else if (name === 'motor') paint('3D motoru yükleniyor…', 0.05);
        }
      }).then(function (out) {
        out.engine = 'local'; out.visualEngine = 'local'; out.notes = out.notes || [];
        return out;
      });
    } else {
      task = A.generate({
        prompt: um.text,
        ratio: o.ratio,
        seconds: o.seconds,
        engine: o.engine,
        character: o.character,
        meme: o.meme,
        captions: o.captions,
        fx: o.fx,
        fxLevel: o.fxLevel,
        quality: o.quality,
        music: o.music,
        dim: o.dim,
        image: o.image,
        signal: controller.signal,
        onProgress: paint
      });
    }
    task.then(function (out) {
      if (!out.width || !out.height) {
        out.width = o.ratio === '9:16' ? 720 : o.ratio === '1:1' ? 960 : 1280;
        out.height = o.ratio === '9:16' ? 1280 : o.ratio === '1:1' ? 960 : 720;
      }
      out.ext = out.ext || (/mp4/.test(out.mime || '') ? 'mp4' : 'webm');
      reply.engine = out.engine || 'local';
      reply.fx = out.fx || o.fx;
      reply.fxLevel = typeof out.fxLevel === 'number' ? out.fxLevel : o.fxLevel;
      reply.media = { kind: 'video', mime: out.mime, ext: out.ext, w: out.width, h: out.height, seconds: out.seconds, audio: !!out.audio, dim: out.visualEngine === 'local' ? (out.dim || o.dim) : 'ai' };
      reply.model = out.engine === 'openai45'
        ? 'OpenAI senaryo' + (out.voiceProvider ? ' + ' + out.voiceProvider : '') + ' + ' + (out.visualEngine === 'gemini' ? 'Gemini Omni' : 'yerel sahne')
        : out.engine === 'gemini' ? 'Gemini Omni' : (out.planSource === 'ai' ? out.planModel : 'yerel plan') + (out.dim === '2d' ? ' + canvas' : ' + Three.js');
      reply.ms = performance.now() - t0;
      reply.text = describeVideo(out);
      modelChip.textContent = 'video · ' + (out.engine === 'openai45' ? 'OpenAI 45' : out.engine === 'gemini' ? 'Gemini' : out.dim.toUpperCase()) + ' · ' + out.ext;
      return keepMedia(reply, out.blob);
    }).catch(function (error) {
      if (error.aborted) { fail(reply, error, 'Video üretimi'); return; }
      if (!A || !A.localGenerate) { fail(reply, error, 'Video üretimi'); return; }
      paint('AI video alınamadı; yerel konuşan karakter motoruna geçiliyor…', 0.1);
      return A.localGenerate(um.text, {
        ratio: o.ratio, seconds: o.seconds, music: o.music, dim: o.dim, character: o.character, meme: o.meme,
        fx: o.fx, fxLevel: o.fxLevel, quality: o.quality, signal: controller.signal, onProgress: paint
      }).then(function (out) {
        out.notes = (out.notes || []).concat(['AI video hatası: ' + error.message]);
        reply.engine = 'local';
        reply.fx = out.fx || o.fx;
        reply.fxLevel = typeof out.fxLevel === 'number' ? out.fxLevel : o.fxLevel;
        reply.media = { kind: 'video', mime: out.mime, ext: out.ext, w: out.width, h: out.height, seconds: out.seconds, audio: !!out.audio, dim: out.dim };
        reply.model = 'yerel konuşan karakter';
        reply.ms = performance.now() - t0;
        reply.text = describeVideo(out);
        return keepMedia(reply, out.blob);
      });
    }).catch(function (error) { fail(reply, error, 'Video üretimi'); })
      .then(function () { finish(s, reply); });
  }

  function dispatch(s, um) {
    if (um.tool === 'gorsel') runImage(s, um);
    else if (um.tool === 'video') runVideo(s, um);
    else if (um.tool === 'uygulama') runApp(s, um);
    else if (um.tool === 'hafiza') runMemory(s, um);
    else runChat(s, um);
  }

  var COMMANDS = [
    [/^\/(?:g[öo]rsel|resim|[çc]iz)(?:\s+|$)/i, 'gorsel'],
    [/^\/(?:video|klip)(?:\s+|$)/i, 'video'],
    [/^\/(?:meme|cap)(?:\s+|$)/i, 'meme'],
    [/^\/(?:senaryo|openai45|kurgu)(?:\s+|$)/i, 'senaryo'],
    [/^\/(?:uygulama|oyun|site|app)(?:\s+|$)/i, 'uygulama'],
    [/^\/(?:ara|web)(?:\s+|$)/i, 'web'],
    [/^\/(?:vr|quest|sanal)(?:\s+|$)/i, 'vr'],
    [/^\/(?:meta|oyun|zombi)(?:\s+|$)/i, 'vrgame'],
    [/^\/(?:ses|oku|sesli)(?:\s+|$)/i, 'ses']
  ];
  var ASK_END = /(olu[şs]tur|yap|[üu]ret|haz[ıi]rla|[çc]ek|[çc]iz|kodla|yaz)(ır|ir)?(\s*(misin|mısın|bana|l[üu]tfen|ver))*\s*[.!]*$/i;

  function parseTool(text) {
    for (var i = 0; i < COMMANDS.length; i++) {
      var m = text.match(COMMANDS[i][0]);
      if (m) return { tool: COMMANDS[i][1], text: text.slice(m[0].length).trim() };
    }
    if (tool !== 'sohbet' || text.length > 400 || /\?\s*$/.test(text) || !ASK_END.test(text)) return null;
    var low = text.toLocaleLowerCase('tr-TR');
    if (/(video|klip|animasyon)/.test(low)) return { tool: 'video', text: text };
    if (/(g[öo]rsel|resim|resmi|foto|[çc]izim|ill[üu]strasyon|logo|poster|duvar ka[ğg][ıi]d)/.test(low) || /[çc]iz\s*[.!]*$/.test(low)) return { tool: 'gorsel', text: text };
    if (/(oyun|uygulama|hesap makinesi|web sitesi|site|sayfa|zamanlay[ıi]c[ıi]|yap[ıi]lacaklar listesi)/.test(low) &&
      !/(yaz[ıi]s|mail|e-posta|mektup|[şs]iir|hikaye|makale|slogan|metin|a[çc][ıi]klama|[öo]zet|python|java\b|c\+\+|c#|kotlin|swift|php|rust|sql)/.test(low)) return { tool: 'uygulama', text: text };
    return null;
  }

  /* ---------- kalıcı hafıza ---------- */

  function memoryCommand(text) {
    var m;
    if ((m = /^\/(?:hat[ıi]rla|not)\s+([\s\S]+)$/i.exec(text)) || (m = /^(?:bunu\s+)?hat[ıi]rla\s*:\s*([\s\S]+)$/i.exec(text))) return { op: 'add', value: m[1].trim() };
    if (/^\/unut\s*$/i.test(text)) return { op: 'clear' };
    if ((m = /^\/unut\s+(\d+)\s*$/i.exec(text))) return { op: 'drop', index: Number(m[1]) - 1 };
    if (/^\/(?:haf[ıi]za|hat[ıi]rla)\s*$/i.test(text)) return { op: 'list' };
    return null;
  }

  function memoryList() {
    var mem = state.prefs.memory;
    return mem.length ? mem.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') : '_Hafızan boş._';
  }

  function runMemory(s, um) {
    var c = um.mem;
    var mem = state.prefs.memory;
    var text;
    if (c.op === 'add') {
      var value = c.value.replace(/\s+/g, ' ').slice(0, 200);
      if (mem.indexOf(value) !== -1) text = 'Bunu zaten hatırlıyorum: “' + value + '”.';
      else if (mem.length >= MAX_NOTES) text = 'Hafıza dolu (' + MAX_NOTES + ' not). “/unut 3” gibi bir notu sil ya da Ayarlar → Kalıcı hafıza’dan düzenle.';
      else { mem.push(value); text = 'Kalıcı hafızama yazdım: “' + value + '”. Bunu bütün sohbetlerde hatırlayacağım.'; }
    } else if (c.op === 'clear') {
      text = mem.length ? 'Kalıcı hafızadaki ' + mem.length + ' notun hepsini sildim.' : 'Hafıza zaten boş.';
      mem.length = 0;
    } else if (c.op === 'drop') {
      text = mem[c.index] != null ? 'Şu notu sildim: “' + mem.splice(c.index, 1)[0] + '”.' : 'O numarada bir not yok.\n\n' + memoryList();
    } else {
      text = '**Kalıcı hafıza** (' + mem.length + '/' + MAX_NOTES + ')\n\n' + memoryList() + '\n\n_Eklemek için “/hatırla …”, silmek için “/unut 2” ya da hepsi için “/unut” yaz._';
    }
    s.messages.push({ id: S.uid(), role: 'model', tool: 'hafiza', text: text, model: 'yerel' });
    s.updated = Date.now();
    save();
    renderAll();
    toBottom();
    if (!sheetWrap.hidden) renderMemory();
  }

  function optsFor(t) {
    var p = state.prefs;
    if (t === 'gorsel') return { ratio: p.imgRatio };
    if (t === 'video') return {
      ratio: p.vidRatio, seconds: p.vidSec, music: p.vidMusic, frame: p.vidFrame, dim: p.vidDim,
      engine: p.vidEngine, character: p.vidCharacter, meme: p.vidMeme, captions: p.vidCaptions,
      fx: p.vidFx, fxLevel: p.vidFxLevel, quality: p.vidQuality
    };
    return null;
  }

  function addUser(s, m) {
    s.messages.push(m);
    if (s.title === 'Yeni sohbet') {
      var prefix = { gorsel: 'Görsel: ', video: 'Video: ', uygulama: 'Uygulama: ' }[m.tool] || '';
      var base = prefix + (m.text || (m.files && m.files[0] ? m.files[0].name : 'Sohbet'));
      s.title = base.slice(0, 48) + (base.length > 48 ? '…' : '');
    }
  }

  function submit() {
    if (busy) { stop(); return; }
    if (importingProject) { showError('Proje dosyaları okunuyor; tamamlanınca gönder.'); return; }
    var text = msg.value.trim();
    var t = tool;
    var mem = memoryCommand(text);
    if (mem) {
      var sm = session();
      var mm = { id: S.uid(), role: 'user', text: text, tool: 'hafiza', mem: mem };
      addUser(sm, mm);
      msg.value = '';
      grow();
      showError('');
      runMemory(sm, mm);
      return;
    }
    var parsed = parseTool(text);
    if (parsed) { t = parsed.tool; text = parsed.text; }
    if (t === 'vr' || t === 'vrgame') {
      msg.value = '';
      grow();
      window.open('../vr.html?from=3-1' + (t === 'vrgame' ? '&mode=game' : ''), '_blank', 'noopener');
      return;
    }
    if (t === 'ses') {
      if (!text) { showError('Sesli okumam için bir metin yaz: /ses Merhaba dünya'); return; }
      var ss = session();
      ss.messages.push({ id: S.uid(), role: 'user', text: '/ses ' + text, tool: 'sohbet' });
      ss.messages.push({ id: S.uid(), role: 'model', text: 'Sesli okunuyor: “' + text.slice(0, 300) + '”', model: 'tarayıcı sesi' });
      ss.updated = Date.now();
      msg.value = '';
      grow();
      save();
      renderAll();
      S.speak(text);
      return;
    }
    if (t === 'meme' || t === 'senaryo') {
      var quick = t;
      if (quick === 'meme') { state.prefs.vidMeme = true; state.prefs.vidEngine = 'auto'; }
      else { state.prefs.vidEngine = 'openai45'; state.prefs.vidSec = 45; state.prefs.vidMeme = false; }
      save();
      t = 'video';
      setTool('video');
      if (!text) {
        showError(quick === 'meme' ? 'Meme videosu için konu yaz: /meme kedi patron' : '45 saniyelik OpenAI kurgusu için konu yaz: /senaryo uzay istasyonu');
        return;
      }
    }
    if ((t === 'gorsel' || t === 'video') && !text) {
      showError(t === 'gorsel' ? 'Ne çizileceğini yaz (örn. “gün batımında uçan balina”).' : 'Videonun konusunu yaz (örn. “uzayda dönen neon gezegen”).');
      return;
    }
    if (t === 'uygulama' && !text && !pending.length) {
      showError('Ne yapılacağını yaz (örn. “neon renkli yılan oyunu” ya da “kalori hesaplayıcı”).');
      return;
    }
    if (!text && !pending.length) return;
    if (t === 'video' && !V.supported()) {
      showError('Bu tarayıcı video kaydını desteklemiyor. Chrome, Edge ya da güncel Safari ile dene.');
      return;
    }
    if (t !== 'video' && !S.hasKey()) {
      heroKey.hidden = false;
      hero.hidden = false;
      showError(t === 'gorsel' ? 'Görsel oluşturmak için önce Gemini veya OpenAI anahtarını kaydet. (Video anahtarsız da çalışır.)' : t === 'uygulama' ? 'Uygulama yazmak için önce Gemini veya OpenAI anahtarını kaydet. (Video anahtarsız da çalışır.)' : 'Önce Gemini veya OpenAI anahtarını kaydet.');
      $('hero-keyinput').focus();
      return;
    }
    var s = session();
    var files = pending.slice();
    var m = { id: S.uid(), role: 'user', text: text, files: files.map(function (f) { return { kind: f.kind, name: f.name }; }) };
    if (!m.files.length) delete m.files;
    if (t !== 'sohbet') m.tool = t;
    var o = optsFor(t);
    if (o) m.opts = o;
    if (files.length) attachMap[m.id] = files;
    addUser(s, m);
    pending = [];
    renderFiles();
    msg.value = '';
    grow();
    dispatch(s, m);
  }

  function stop() { if (controller) controller.abort(); }

  function mediaIds(messages) {
    return messages.filter(function (m) { return m.media; }).map(function (m) { return m.id; });
  }

  function regenerate() {
    if (busy) return;
    var s = session();
    var last = s.messages[s.messages.length - 1];
    if (!last || last.role !== 'model') return;
    s.messages.pop();
    mediaDrop(mediaIds([last]));
    var i = lastIndex(s, 'user');
    if (i === -1) return;
    dispatch(s, s.messages[i]);
  }

  function editLast() {
    if (busy) return;
    var s = session();
    var i = lastIndex(s, 'user');
    if (i === -1) return;
    var m = s.messages[i];
    mediaDrop(mediaIds(s.messages.splice(i)));
    msg.value = m.text;
    if (m.tool) setTool(m.tool);
    if (attachMap[m.id]) { pending = attachMap[m.id]; delete attachMap[m.id]; renderFiles(); }
    save();
    renderAll();
    grow();
    msg.focus();
  }

  function copyFrom(btn, text) {
    S.copyText(text).then(function () {
      btn.textContent = 'Kopyalandı';
      setTimeout(function () { btn.textContent = 'Kopyala'; }, 1400);
    }, function () { btn.textContent = 'Kopyalanamadı'; });
  }

  function toggleSpeak(m) {
    if (speakingId === m.id) {
      S.stopSpeaking();
      speakingId = null;
      renderThread();
      return;
    }
    var ok = S.speak(m.text, function () {
      if (speakingId === m.id) { speakingId = null; renderThread(); }
    });
    speakingId = ok ? m.id : null;
    renderThread();
  }

  /* ---------- çekmece, ayarlar, kısayollar ---------- */

  function toggleDrawer(open) {
    drawer.hidden = !open;
    btnHistory.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { renderList(); search.focus(); }
  }

  function syncSheet() {
    var p = state.prefs;
    document.querySelector('input[name="persona"][value="' + p.persona + '"]').checked = true;
    document.querySelector('input[name="length"][value="' + p.length + '"]').checked = true;
    $('temp').value = String(p.temp);
    $('temp-out').textContent = p.temp.toFixed(1).replace('.', ',');
    $('autospeak').checked = p.autoSpeak;
    $('autospeak').disabled = !S.canSpeak();
    $('custom').value = p.custom;
    $('custom-count').textContent = p.custom.length + '/600';
    var providerRadio = document.querySelector('input[name="apiProvider"][value="' + S.providerPreference() + '"]');
    if (providerRadio) providerRadio.checked = true;
    [{ id: 'google', state: 'key-state', clear: 'key-clear' }, { id: 'openai', state: 'openai-key-state', clear: 'openai-key-clear' }].forEach(function (item) {
      var has = S.hasProviderKey(item.id);
      $(item.state).textContent = has ? 'kayıtlı ✓' : 'yok';
      $(item.state).className = has ? 'is-ok' : 'is-no';
      $(item.clear).disabled = !has;
    });
    renderMemory();
  }

  function toggleSheet(open) {
    sheetWrap.hidden = !open;
    btnSettings.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { syncSheet(); $('sheet-close').focus(); } else { btnSettings.focus(); }
  }

  function startNew() {
    if (busy) return;
    var s = session();
    if (s && !s.messages.length) { msg.focus(); return; }
    newSession();
    save();
    renderAll();
    msg.focus();
  }

  function setTool(t) {
    if (!TOOL_HINT[t]) t = 'sohbet';
    tool = t;
    var radio = document.querySelector('input[name="tool"][value="' + t + '"]');
    if (radio) radio.checked = true;
    msg.placeholder = TOOL_HINT[t];
    var media = t === 'gorsel' || t === 'video';
    toolOpts.hidden = !media && t !== 'uygulama';
    thinkWrap.hidden = media;
    form.setAttribute('data-tool', t);
    toolOpts.querySelectorAll('[data-for]').forEach(function (el) {
      var f = el.getAttribute('data-for');
      el.hidden = f === 'media' ? !media : f !== t;
    });
    if (t === 'uygulama') {
      optNote.textContent = 'Tek dosyalık HTML uygulama, oyun ya da site yazar ve burada güvenli kum havuzunda çalıştırır · aynı sohbette “şunu değiştir” diyerek geliştir · görsel ekleyip “bunu koda dök” diyebilirsin';
      return;
    }
    if (!media) return;
    var p = state.prefs;
    optRatio.textContent = '';
    RATIOS[t].forEach(function (r) {
      var o = document.createElement('option');
      o.value = r;
      o.textContent = r + (r === '9:16' ? ' dikey' : r === '16:9' ? ' yatay' : r === '1:1' ? ' kare' : '');
      optRatio.appendChild(o);
    });
    optRatio.value = t === 'gorsel' ? p.imgRatio : p.vidRatio;
    optSec.value = String(p.vidSec);
    optMusic.checked = p.vidMusic;
    optFrame.checked = p.vidFrame;
    optDim.value = p.vidDim;
    if (optEngine) optEngine.value = p.vidEngine;
    if (optCharacter) optCharacter.checked = p.vidCharacter;
    if (optMeme) optMeme.checked = p.vidMeme;
    if (optCaptions) optCaptions.checked = p.vidCaptions;
    if (optFx) optFx.value = p.vidFx;
    if (optFxLevel) optFxLevel.value = String(p.vidFxLevel);
    if (optQuality) optQuality.value = p.vidQuality;
    var aiEngine = t === 'video' && p.vidEngine !== 'local';
    if (optDim) optDim.disabled = aiEngine;
    optFrame.disabled = aiEngine || p.vidDim !== '2d';
    optFrame.parentNode.title = aiEngine ? 'AI videoda arka plan karesi model tarafından üretilir' : p.vidDim !== '2d' ? 'AI kare yalnızca 2D videoda kullanılır' : '';
    var provider = S.providerInfo();
    var planLabel = provider.short + ' sahne planı';
    var costNote = provider.id === 'openai' ? 'OpenAI kullanımı ücretli olabilir' : 'ücretsiz anahtarda günlük kota olabilir';
    if (t === 'gorsel') optNote.textContent = provider.short + ' görsel modeli · eklediğin görseli düzenler · ' + costNote;
    else if (!V.supported()) optNote.textContent = 'Bu tarayıcı video kaydını desteklemiyor';
    else if (p.vidEngine === 'gemini') optNote.textContent = 'Gemini Omni · 8 veya 15 sn tek klip; 30/45 sn otomatik zincirlenir · konuşan karakter ve doğal ses · Gemini anahtarı gerekir';
    else if (p.vidEngine === 'openai45') optNote.textContent = 'OpenAI senaryo + seslendirme · 45 sn kurgu · görüntü Gemini varsa Omni, yoksa yerel konuşan karakter · OpenAI anahtarı gerekir';
    else if (p.vidEngine === 'auto') optNote.textContent = 'Otomatik: Gemini varsa Omni (8/15 sn, 45 sn zincir), yoksa OpenAI 45 sn kurgu, o da yoksa yerel karakter · anahtarsız da çalışır';
    else if (p.vidDim !== '2d') optNote.textContent = (p.vidDim === '4d' ? '4D: uçan kamera ve zaman halkalarıyla ' : '') + 'Three.js ile gerçek 3D sahne + ' + planLabel + ' · anahtarsız da çalışır' + (V.can3d() ? '' : ' · bu tarayıcıda WebGL yok, 2D çizilir');
    else optNote.textContent = 'Yerel 2D çizim + konuşan karakter + altyazı · anahtarsız da çalışır' + (p.vidFrame ? ' · AI kare ' + (provider.id === 'openai' ? 'ücretli kullanım' : 'kota') + ' harcar' : '');
    if (t === 'video') {
      var fxName = window.XSXVFX && window.XSXVFX.LABEL[p.vidFx] ? window.XSXVFX.LABEL[p.vidFx].split(' · ')[0] : p.vidFx;
      optNote.textContent += ' · efekt: ' + fxName + ' %' + p.vidFxLevel;
      var qName = window.XSXV && window.XSXV.QUALITY && window.XSXV.QUALITY[p.vidQuality] ? window.XSXV.QUALITY[p.vidQuality].label : p.vidQuality;
      optNote.textContent += ' · kalite: ' + qName;
      if (p.vidSec >= 60) optNote.textContent += ' · ' + p.vidSec + ' snlik film ' + Math.max(4, Math.ceil(p.vidSec / 15)) + ' bölümde üretilir ve gerçek zamanlı kaydedilir (yaklaşık ' + p.vidSec + ' sn sürer)';
    }
  }

  function exportMd() {
    var s = session();
    if (!s.messages.length) return;
    var out = '# ' + s.title + '\n\n_XSX AI 3.1 Nova · ' + new Date(s.updated).toLocaleString('tr-TR') + '_\n\n';
    s.messages.forEach(function (m) {
      if (m.pending) return;
      var files = m.files && m.files.length ? ' _(ekler: ' + m.files.map(function (f) { return f.name; }).join(', ') + ')_' : '';
      var tag = m.tool && TOOL_LABEL[m.tool] ? ' _(' + TOOL_LABEL[m.tool] + ')_' : '';
      var media = !m.media ? '' : m.media.kind === 'app' ? '_[Uygulama — HTML dosyası uygulamadan indirilebilir]_\n\n' : '_[' + (m.media.kind === 'video' ? 'Video' : 'Görsel') + ' dosyası uygulamadan indirilebilir]_\n\n';
      var src = m.sources && m.sources.length ? '\n\nKaynaklar:\n' + m.sources.map(function (x, i) { return (i + 1) + '. [' + x.title + '](' + x.uri + ')'; }).join('\n') : '';
      out += (m.role === 'user' ? '**Sen:**' + files : '**Nova:**') + tag + '\n\n' + media + m.text + src + '\n\n---\n\n';
    });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out], { type: 'text/markdown;charset=utf-8' }));
    a.download = 'xsx-nova-' + s.title.replace(/[^\wçğıöşüÇĞİÖŞÜ -]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) + '.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
  msg.addEventListener('input', grow);
  msg.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); if (!busy) submit(); }
  });
  fileInput.addEventListener('change', function () {
    var files = Array.prototype.slice.call(fileInput.files || []);
    fileInput.value = '';
    showError('');
    if (pending.length + files.length > MAX_FILES) showError('En fazla ' + MAX_FILES + ' ek eklenebilir.');
    files.slice(0, Math.max(0, MAX_FILES - pending.length)).forEach(function (file) {
      S.readFile(file, { pdf: true }).then(function (f) { pending.push(f); renderFiles(); }, function (error) { showError(error.message); });
    });
  });
  scroller.addEventListener('scroll', updateToEnd, { passive: true });
  toEnd.addEventListener('click', toBottom);
  $('ideas').addEventListener('click', function (event) {
    var b = event.target.closest('button[data-idea], button[data-live], button[data-vr]');
    if (!b) return;
    if (b.hasAttribute('data-live')) { openLive(); return; }
    if (b.hasAttribute('data-vr')) {
      var vrMode = b.getAttribute('data-vr') === 'game' ? '&mode=game' : '';
      window.open('../vr.html?from=3-1' + vrMode, '_blank', 'noopener');
      return;
    }
    if (b.dataset.videoEngine) {
      state.prefs.vidEngine = ENGINES.indexOf(b.dataset.videoEngine) !== -1 ? b.dataset.videoEngine : 'auto';
      save();
    }
    if (b.dataset.videoMeme) { state.prefs.vidMeme = true; save(); }
    if (b.dataset.videoSeconds) {
      var sec = Number(b.dataset.videoSeconds);
      if (VIDEO_SECS.indexOf(sec) !== -1) { state.prefs.vidSec = sec; save(); }
    }
    setTool(b.getAttribute('data-tool') || 'sohbet');
    msg.value = b.getAttribute('data-idea');
    grow();
    submit();
  });
  document.querySelectorAll('input[name="tool"]').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) { setTool(r.value); showError(''); msg.focus(); } });
  });
  optRatio.addEventListener('change', function () {
    if (tool === 'gorsel') state.prefs.imgRatio = optRatio.value; else state.prefs.vidRatio = optRatio.value;
    save();
  });
  optSec.addEventListener('change', function () { state.prefs.vidSec = Number(optSec.value); save(); });
  optMusic.addEventListener('change', function () { state.prefs.vidMusic = optMusic.checked; save(); });
  optFrame.addEventListener('change', function () { state.prefs.vidFrame = optFrame.checked; save(); setTool('video'); });
  optDim.addEventListener('change', function () { state.prefs.vidDim = DIMS.indexOf(optDim.value) !== -1 ? optDim.value : '2d'; save(); setTool('video'); });
  if (optEngine) optEngine.addEventListener('change', function () {
    state.prefs.vidEngine = ENGINES.indexOf(optEngine.value) !== -1 ? optEngine.value : 'auto';
    if (state.prefs.vidEngine === 'openai45' && state.prefs.vidSec < 8) state.prefs.vidSec = 45;
    save();
    setTool('video');
  });
  if (optCharacter) optCharacter.addEventListener('change', function () { state.prefs.vidCharacter = optCharacter.checked; save(); });
  if (optMeme) optMeme.addEventListener('change', function () { state.prefs.vidMeme = optMeme.checked; save(); });
  if (optCaptions) optCaptions.addEventListener('change', function () { state.prefs.vidCaptions = optCaptions.checked; save(); });
  if (optFx) optFx.addEventListener('change', function () {
    state.prefs.vidFx = FX.indexOf(optFx.value) !== -1 ? optFx.value : 'sinema';
    save();
    setTool('video');
  });
  if (optFxLevel) optFxLevel.addEventListener('input', function () {
    state.prefs.vidFxLevel = Math.max(0, Math.min(100, Number(optFxLevel.value) || 0));
    save();
    setTool('video');
  });
  if (optQuality) optQuality.addEventListener('change', function () {
    state.prefs.vidQuality = QUALITIES.indexOf(optQuality.value) !== -1 ? optQuality.value : 'sinema';
    save();
    setTool('video');
  });
  function heroKeySave(event) {
    event.preventDefault();
    var input = $('hero-keyinput');
    var result = S.saveKey(input.value);
    if (!result.ok) { $('hero-keyerr').textContent = result.error; return; }
    input.value = '';
    $('hero-keyerr').textContent = '';
    showError('');
    syncSheet();
    renderThread();
    msg.focus();
  }
  heroKey.addEventListener('submit', heroKeySave);

  $('r-new').addEventListener('click', startNew);
  btnHistory.addEventListener('click', function () { toggleDrawer(drawer.hidden); });
  $('drawer-close').addEventListener('click', function () { toggleDrawer(false); btnHistory.focus(); });
  search.addEventListener('input', renderList);
  $('export').addEventListener('click', exportMd);
  btnSettings.addEventListener('click', function () { toggleSheet(true); });
  $('sheet-close').addEventListener('click', function () { toggleSheet(false); });
  sheetWrap.addEventListener('click', function (event) { if (event.target === sheetWrap) toggleSheet(false); });

  document.querySelectorAll('input[name="persona"]').forEach(function (r) {
    r.addEventListener('change', function () { state.prefs.persona = r.value; save(); });
  });
  document.querySelectorAll('input[name="length"]').forEach(function (r) {
    r.addEventListener('change', function () { state.prefs.length = Number(r.value); save(); });
  });
  $('temp').addEventListener('input', function () {
    state.prefs.temp = Math.round(Number($('temp').value) * 10) / 10;
    $('temp-out').textContent = state.prefs.temp.toFixed(1).replace('.', ',');
    save();
  });
  $('autospeak').addEventListener('change', function () { state.prefs.autoSpeak = $('autospeak').checked; save(); });
  $('custom').addEventListener('input', function () {
    state.prefs.custom = $('custom').value.slice(0, 600);
    $('custom-count').textContent = state.prefs.custom.length + '/600';
    save();
  });
  function providerChanged() {
    syncSheet();
    if (tool === 'gorsel' || tool === 'video') setTool(tool);
    renderThread();
  }
  $('keyform').addEventListener('submit', function (event) {
    event.preventDefault();
    var result = S.saveKey($('keyinput').value, 'google');
    if (!result.ok) { $('keyerr').textContent = result.error; return; }
    $('keyinput').value = '';
    $('keyerr').textContent = 'Gemini anahtarı kaydedildi.';
    providerChanged();
  });
  $('openai-keyform').addEventListener('submit', function (event) {
    event.preventDefault();
    var result = S.saveKey($('openai-keyinput').value, 'openai');
    if (!result.ok) { $('openai-keyerr').textContent = result.error; return; }
    $('openai-keyinput').value = '';
    $('openai-keyerr').textContent = 'OpenAI anahtarı kaydedildi.';
    providerChanged();
  });
  $('key-clear').addEventListener('click', function () {
    var result = S.removeKey('google');
    $('keyerr').textContent = result.ok ? 'Gemini anahtarı silindi.' : result.error;
    $('keyinput').value = '';
    providerChanged();
  });
  $('openai-key-clear').addEventListener('click', function () {
    var result = S.removeKey('openai');
    $('openai-keyerr').textContent = result.ok ? 'OpenAI anahtarı silindi.' : result.error;
    $('openai-keyinput').value = '';
    providerChanged();
  });
  document.querySelectorAll('input[name="apiProvider"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (!radio.checked) return;
      var result = S.saveProvider(radio.value);
      if (!result.ok) { showError(result.error); syncSheet(); return; }
      showError('');
      providerChanged();
    });
  });
  var armTimer = null;
  $('wipe').addEventListener('click', function () {
    var btn = $('wipe');
    if (busy) return;
    if (!btn.classList.contains('is-armed')) {
      btn.classList.add('is-armed');
      btn.textContent = 'Emin misin? Silmek için tekrar bas';
      armTimer = setTimeout(function () { btn.classList.remove('is-armed'); btn.textContent = 'Bütün sohbetleri sil'; }, 4000);
      return;
    }
    clearTimeout(armTimer);
    btn.classList.remove('is-armed');
    btn.textContent = 'Bütün sohbetler silindi';
    setTimeout(function () { btn.textContent = 'Bütün sohbetleri sil'; }, 1800);
    state.sessions = [];
    attachMap = {};
    Object.keys(mediaUrls).forEach(function (id) { URL.revokeObjectURL(mediaUrls[id]); });
    mediaUrls = {};
    mediaTx('readwrite', function (st) { return st.clear(); }).catch(function () {});
    metaTx('readwrite', function (st) { return st.clear(); }).catch(function () {});
    newSession();
    save();
    renderAll();
  });

  function renderMemory() {
    var box = $('mem-list');
    var mem = state.prefs.memory;
    box.textContent = '';
    $('mem-count').textContent = mem.length + '/' + MAX_NOTES;
    if (!mem.length) box.appendChild(S.el('li', 'mem-empty', 'Henüz not yok. Aşağıdan ekle ya da sohbette “/hatırla …” yaz.'));
    mem.forEach(function (note, i) {
      var li = S.el('li');
      li.appendChild(S.el('span', null, note));
      var del = S.el('button', 'x', '×');
      del.type = 'button';
      del.setAttribute('aria-label', '“' + note.slice(0, 40) + '” notunu sil');
      del.addEventListener('click', function () { mem.splice(i, 1); save(); renderMemory(); });
      li.appendChild(del);
      box.appendChild(li);
    });
    $('mem-add').disabled = mem.length >= MAX_NOTES;
  }

  $('memform').addEventListener('submit', function (event) {
    event.preventDefault();
    var input = $('mem-input');
    var value = input.value.replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!value || state.prefs.memory.length >= MAX_NOTES) return;
    if (state.prefs.memory.indexOf(value) === -1) state.prefs.memory.push(value);
    input.value = '';
    save();
    renderMemory();
  });

  /* ---------- canlı sesli konuşma ---------- */

  var live = $('live'), liveOrb = $('live-orb'), liveState = $('live-state'), liveYou = $('live-you'), liveAi = $('live-ai');
  var liveRec = S.canSpeak() ? S.recognizer() : null;
  var liveOn = false;
  var liveMode = 'idle';
  var liveHeard = '';
  var liveToken = 0;

  function liveSet(mode, text) {
    liveMode = mode;
    live.setAttribute('data-mode', mode);
    liveState.textContent = text;
    liveOrb.setAttribute('aria-label', mode === 'dinliyor' ? 'Dinlemeyi bitir' : mode === 'konusuyor' ? 'Sözünü kes ve konuş' : 'Konuşmaya başla');
  }

  function liveListen() {
    if (!liveOn || busy) return;
    liveToken++;
    S.stopSpeaking();
    liveHeard = '';
    liveYou.textContent = '';
    try {
      liveRec.start();
      liveSet('dinliyor', 'Dinliyorum… konuş');
    } catch (e) {
      liveSet('bekliyor', 'Mikrofon başlatılamadı. Tekrar denemek için küreye dokun.');
    }
  }

  function liveAsk(text) {
    var s = session();
    var um = { id: S.uid(), role: 'user', text: text, voice: true };
    addUser(s, um);
    liveSet('dusunuyor', 'Düşünüyorum…');
    liveAi.textContent = '';
    runChat(s, um, function (reply) {
      if (!liveOn) return;
      if (reply.error) { liveSet('bekliyor', reply.text + ' Tekrar denemek için küreye dokun.'); return; }
      liveAi.textContent = S.plainText(reply.text);
      var token = ++liveToken;
      var ok = S.speak(reply.text, function () { if (liveOn && token === liveToken) liveListen(); });
      if (ok) liveSet('konusuyor', 'Konuşuyorum… sözümü kesmek için dokun');
      else liveListen();
    });
  }

  function openLive() {
    if (busy || !liveRec) return;
    if (!S.hasKey()) {
      heroKey.hidden = false;
      hero.hidden = false;
      showError('Canlı konuşma için önce Gemini veya OpenAI anahtarını kaydet.');
      $('hero-keyinput').focus();
      return;
    }
    liveOn = true;
    document.querySelector('.nova').inert = true;
    live.hidden = false;
    liveYou.textContent = '';
    liveAi.textContent = '';
    $('live-end').focus();
    liveListen();
  }

  function closeLive() {
    if (!liveOn) return;
    liveOn = false;
    liveToken++;
    try { liveRec.abort(); } catch (e) { /* zaten kapalı */ }
    S.stopSpeaking();
    if (busy) stop();
    live.hidden = true;
    document.querySelector('.nova').inert = false;
    $('r-live').focus();
  }

  if (liveRec) {
    liveRec.lang = 'tr-TR';
    liveRec.interimResults = true;
    liveRec.continuous = false;
    liveRec.onresult = function (event) {
      var said = '';
      for (var i = 0; i < event.results.length; i++) said += event.results[i][0].transcript;
      liveHeard = said.trim();
      liveYou.textContent = liveHeard;
    };
    liveRec.onerror = function (event) {
      if (!liveOn) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') liveSet('bekliyor', 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verip küreye dokun.');
    };
    liveRec.onend = function () {
      if (!liveOn || liveMode !== 'dinliyor') return;
      if (liveHeard) liveAsk(liveHeard);
      else liveSet('bekliyor', 'Seni duyamadım. Konuşmak için küreye dokun.');
    };
    liveOrb.addEventListener('click', function () {
      if (liveMode === 'dinliyor') liveRec.stop();
      else if (liveMode !== 'dusunuyor') liveListen();
    });
    $('live-end').addEventListener('click', closeLive);
    $('r-live').hidden = false;
    $('r-live').addEventListener('click', openLive);
    var liveIdea = document.querySelector('#ideas [data-live]');
    if (liveIdea) liveIdea.hidden = false;
  }

  S.attachMic(mic, msg, showError, grow);

  document.addEventListener('keydown', function (event) {
    if (welcome && welcome.open) return;
    if (liveOn && event.key === 'Tab') {
      var target = event.target === liveOrb ? $('live-end') : liveOrb;
      event.preventDefault(); target.focus(); return;
    }
    var k = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && k === 'k') {
      event.preventDefault();
      toggleDrawer(true);
    } else if ((event.ctrlKey || event.metaKey) && event.shiftKey && k === 'o') {
      event.preventDefault();
      startNew();
    } else if (event.key === 'Escape') {
      if (liveOn) closeLive();
      else if (!sheetWrap.hidden) toggleSheet(false);
      else if (busy) stop();
      else if (!drawer.hidden) { toggleDrawer(false); btnHistory.focus(); }
    }
  });

  var toolsPanel = $('nova-tools');
  function toggleTools(open) {
    toolsPanel.hidden = !open;
    $('r-tools').setAttribute('aria-expanded', String(open));
    if (open) $('tools-close').focus();
  }
  $('r-tools').addEventListener('click', function () { toggleTools(toolsPanel.hidden); });
  $('tools-close').addEventListener('click', function () { toggleTools(false); $('r-tools').focus(); });
  toolsPanel.querySelectorAll('[data-pick-tool]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (button.dataset.videoEngine) {
        state.prefs.vidEngine = ENGINES.indexOf(button.dataset.videoEngine) !== -1 ? button.dataset.videoEngine : 'auto';
        if (state.prefs.vidEngine === 'openai45') state.prefs.vidSec = 45;
        save();
      }
      if (button.dataset.videoMeme) { state.prefs.vidMeme = true; save(); }
      setTool(button.dataset.pickTool);
      if (button.dataset.prompt) { msg.value = button.dataset.prompt; grow(); }
      if (window.matchMedia('(max-width: 760px)').matches) toggleTools(false);
      msg.focus();
    });
  });
  $('tools-memory').addEventListener('click', function () { toggleTools(false); toggleSheet(true); $('mem-input').focus(); });
  function fullscreen() {
    if (!document.documentElement.requestFullscreen) { showError('Bu tarayıcı tam ekranı desteklemiyor; sayfa normal görünümde kullanılabilir.'); return; }
    var change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(function () { showError('Tam ekran açılmadı. Normal görünümde devam edebilirsin.'); });
  }
  $('tools-fullscreen').addEventListener('click', fullscreen);
  var importingProject = false;
  $('project-files').addEventListener('change', function () {
    var input = this;
    var chosen = Array.from(input.files || []);
    input.value = '';
    if (!chosen.length || busy || importingProject) return;
    if (pending.length >= MAX_FILES) { showError('Önce bir eki kaldır.'); return; }
    var selected = chosen.filter(function (f) {
      var path = f.webkitRelativePath || f.name;
      return !/(^|\/)(\.[^/]+|node_modules|vendor|dist|build|coverage)(\/|$)/i.test(path) &&
        !/(secret|credential|password|token|private.?key|id_rsa)/i.test(path) &&
        /\.(html?|css|js|jsx|ts|tsx|json|txt|md|py|java|c|cpp|cs|xml|ya?ml|sql)$/i.test(f.name);
    });
    var bytes = selected.reduce(function (n, f) { return n + f.size; }, 0);
    if (selected.length > 40 || bytes > 1024 * 1024) { showError('Proje sınırı: 40 metin/kod dosyası ve toplam 1 MB. Daha küçük bir alt klasör seç.'); return; }
    if (!selected.length) { showError('Seçilen klasörde desteklenen kod/metin dosyası yok.'); return; }
    importingProject = true;
    $('project-note').textContent = 'Dosyalar yerel olarak okunuyor… Henüz gönderilmedi.';
    Promise.all(selected.map(function (f) {
      return f.text().then(function (text) { return { name: f.webkitRelativePath || f.name, text: text }; });
    })).then(function (files) {
      var safe = files.filter(function (f) { return !/(?:AIza[\w-]{30,}|AQ\.[\w-]{20,}|sk-(?:proj-)?[\w-]{12,}|-----BEGIN[^\n]*PRIVATE KEY|(?:api[_-]?key|password|secret|token)\s*[:=]\s*["'][^"']{12,}["'])/i.test(f.text); });
      if (!safe.length) throw new Error('Dosyalarda olası anahtar/şifre bulundu; hiçbir dosya eklenmedi.');
      if (pending.length >= MAX_FILES) throw new Error('Ek sınırına ulaşıldı; proje eklenmedi.');
      pending.push({ kind: 'text', name: 'proje-' + safe.length + '-dosya.txt', text: safe.map(function (f) { return '\n--- DOSYA: ' + f.name + ' ---\n' + f.text; }).join('\n') });
      renderFiles();
      $('project-note').textContent = safe.length + ' dosya eklendi, ' + (chosen.length - safe.length) + ' dosya atlandı. Henüz gönderilmedi. İçeriği kontrol et; yalnızca Gönder ile seçili AI sağlayıcısına iletilir.';
    }).catch(function (e) { showError(e.message); $('project-note').textContent = 'Proje eklenmedi.'; }).then(function () { importingProject = false; });
  });

  var welcome = $('nova-welcome');
  welcome.addEventListener('cancel', function (event) { event.preventDefault(); location.href = '../surumler.html'; });
  $('welcome-start').addEventListener('click', function () {
    try { sessionStorage.setItem('xsx.nova.consent.v1', 'yes'); } catch (e) {}
    welcome.close();
    if ($('welcome-fullscreen').checked) fullscreen();
    msg.focus();
  });
  var accepted = false;
  try { accepted = sessionStorage.getItem('xsx.nova.consent.v1') === 'yes'; } catch (e) {}

  state.sessions.forEach(function (s) {
    s.messages = (s.messages || []).filter(function (m) { return !m.pending; });
  });
  if (!session()) {
    var empty = state.sessions.filter(function (s) { return !s.messages.length; })[0];
    if (empty) state.active = empty.id; else newSession();
  }
  setTool('sohbet');
  if (window.ResizeObserver) {
    new ResizeObserver(function () { toEnd.style.bottom = (form.offsetHeight + 12) + 'px'; }).observe(form);
  }
  renderAll();
  var lastModel = (function () {
    var s = session();
    for (var i = s.messages.length - 1; i >= 0; i--) if (s.messages[i].model) return s.messages[i].model;
    return '';
  })();
  if (lastModel) modelChip.textContent = lastModel;
  if (!accepted) welcome.showModal();
})();
