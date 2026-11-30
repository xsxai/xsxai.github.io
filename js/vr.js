/* XSX AI VR — Meta Quest 3 / WebXR sineması + yerel medya galerisi */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(window.location.search);
  var startId = (params.get('id') || '').trim();
  var autoplay = params.get('autoplay') === '1';
  var downloadRequested = params.get('download') === '1';

  var bg = null;
  var vrActive = false;
  var selectedId = null;
  var xrSupported = null;
  var mode = 'cinema';

  /* Yönetici modu yalnızca V-1.0 / V-3.1 ve onlardan inen Quest paketinde açılır. */
  var ADMIN_SOURCES = { '1-0': true, '3-1': true, quest: true, 'vr-indir': true };
  var ADMIN_PREF = 'xsx.vr.admin.v1';
  var routeSource = fold(params.get('from') || '');
  var adminAllowed = params.get('admin') === '1' || !!ADMIN_SOURCES[routeSource];
  var adminOn = false;
  var recognition = null;

  var ROUTES = [
    { label: 'V-1.0', keys: ['1.0', 'v1.0', 'v-1.0', 'v10', 'bir nokta sıfır'], url: 'surum/1-0.html' },
    { label: 'V-3.1 Nova', keys: ['3.1', 'v3.1', 'v-3.1', 'v31', 'nova 3.1'], url: 'surum/3-1.html' },
    { label: 'Ana sayfa', keys: ['ana sayfa', 'site', 'index', 'anasayfa'], url: 'index.html' },
    { label: 'Sürümler', keys: ['sürüm', 'surum', 'sürümler', 'surumler'], url: 'surumler.html' },
    { label: 'İndirmeler', keys: ['indir', 'download', 'zip'], url: 'index.html#indir' },
    { label: 'Yasal', keys: ['yasal', 'legal'], url: 'yasal.html' },
    { label: 'VR sineması', keys: ['vr', 'sinema', 'quest'], url: 'vr.html' }
  ];

  function fold(text) {
    return String(text || '').toLocaleLowerCase('tr-TR');
  }

  function novaRate() {
    return window.XSXS && XSXS.speechRate ? XSXS.speechRate() : 2;
  }

  function setNovaRate(value) {
    var rate = Math.min(2, Math.max(0.5, Number(value) || 2));
    if (window.XSXS && XSXS.setSpeechRate) XSXS.setSpeechRate(rate);
    else {
      try {
        var settings = JSON.parse(localStorage.getItem('xsx.settings.v1') || '{}') || {};
        settings.rate = rate;
        localStorage.setItem('xsx.settings.v1', JSON.stringify(settings));
      } catch (e) { /* depolama kapalıysa yalnızca oturumda kullanılır. */ }
    }
    return rate;
  }

  var DB_NAME = 'xsx-nova-media';
  var STORE = 'media';
  var META = 'meta';
  var DB_VERSION = 2;
  var dbPromise = null;
  var mediaList = [];

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error('IndexedDB yok.')); return; }
        var req = indexedDB.open(DB_NAME, DB_VERSION);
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

  function tx(mode, store, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(store, mode);
        var req = fn(t.objectStore(store));
        t.oncomplete = function () { resolve(req && req.result); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  function readAllWithKeys(storeName) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(storeName, 'readonly');
        var out = [];
        var r = t.objectStore(storeName).openCursor();
        r.onsuccess = function () {
          var c = r.result;
          if (c) { out.push({ id: String(c.key), blob: c.value }); c.continue(); }
        };
        t.oncomplete = function () { resolve(out); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  function readMeta() {
    var metaRows = tx('readonly', META, function (st) { return st.getAll(); }).catch(function () { return []; });
    var mediaRows = readAllWithKeys(STORE).catch(function () { return []; });
    var appRows = readAppVideos();
    return Promise.all([metaRows, mediaRows, appRows]).then(function (results) {
      var rows = results[0] || [];
      var legacy = results[1] || [];
      var appVideos = results[2] || [];
      var seen = {};
      mediaList = (rows || []).map(function (row) {
        return {
          id: row.id,
          kind: row.kind || 'video',
          mime: row.mime || '',
          ext: row.ext || 'mp4',
          prompt: row.prompt || '',
          title: row.title || '',
          seconds: row.seconds || 0,
          engine: row.engine || '',
          created: row.created || 0
        };
      }).filter(function (x) { return x.kind === 'video'; });
      mediaList.forEach(function (x) { seen[x.id] = true; });
      /* Nova 3.0 ve önceki sürümler yalnızca 'media' deposuna yazar; bunları da listele. */
      legacy.forEach(function (row) {
        var blob = row.blob;
        var type = (blob && blob.type ? String(blob.type) : '').split(';')[0];
        if (!/^video\//i.test(type) || seen[row.id]) return;
        seen[row.id] = true;
        mediaList.push({
          id: row.id,
          kind: 'video',
          mime: type,
          ext: type.indexOf('mp4') !== -1 ? 'mp4' : 'webm',
          prompt: 'Eski sürüm videosu',
          title: 'Nova 3.0 videosu · ' + row.id,
          seconds: 0,
          engine: 'Nova 3.0',
          created: 0,
          legacy: true
        });
      });
      appVideos.forEach(function (row) {
        if (seen[row.id]) return;
        seen[row.id] = true;
        mediaList.push(row);
      });
      mediaList.sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
      return mediaList;
    });
  }

  function readBlob(id) {
    return tx('readonly', STORE, function (st) { return st.get(id); });
  }

  /* 2.4 uygulaması videoları ayrı bir veritabanında tutar; onları da VR kütüphanesine al. */
  function appDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB yok.')); return; }
      var req = indexedDB.open('xsx-ai-videos', 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains('videos')) req.result.createObjectStore('videos', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function appTx(mode, fn) {
    return appDB().then(function (d) {
      return new Promise(function (resolve, reject) {
        if (!d.objectStoreNames.contains('videos')) { resolve(null); return; }
        var t = d.transaction('videos', mode);
        var req = fn(t.objectStore('videos'));
        t.oncomplete = function () { resolve(req && req.result ? req.result : null); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  function readAppVideos() {
    return appTx('readonly', function (st) { return st.getAll(); }).then(function (rows) {
      return (rows || []).map(function (row) {
        var type = String(row.mime || 'video/mp4').split(';')[0];
        return {
          id: row.id, kind: 'video', mime: type,
          ext: type.indexOf('mp4') !== -1 ? 'mp4' : 'webm',
          prompt: row.prompt || '', title: row.prompt || 'XSX AI 2.4 videosu',
          seconds: row.seconds || 0, engine: row.source === 'local' ? '2.4 · yerel' : '2.4 · AI',
          created: row.createdAt || 0, app: true
        };
      }).filter(function (x) { return x.id && /^video\//i.test(x.mime); });
    }).catch(function () { return []; });
  }

  function readAppBlob(id) {
    return appTx('readonly', function (st) { return st.get(id); }).then(function (row) {
      return row && row.blob ? row.blob : null;
    }).catch(function () { return null; });
  }

  function findBlob(id) {
    return readBlob(id).then(function (blob) { return blob || readAppBlob(id); });
  }

  function playVideo(id) {
    var item = mediaList.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    selectedId = id;
    findBlob(id).then(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var v = document.createElement('video');
      v.id = 'vr-video';
      v.src = url;
      v.playsInline = true;
      v.loop = true;
      v.muted = false;
      v.volume = 1;
      v.preload = 'auto';
      if (bg) {
        bg.video.src = url;
        bg.texture.needsUpdate = true;
        if (bg.showVideo) bg.showVideo();
      }
      v.addEventListener('loadedmetadata', function () {
        if (bg) {
          bg.texture.image = v;
          bg.texture.needsUpdate = true;
          if (bg.showVideo) bg.showVideo();
          if (vrActive) {
            var p = v.play();
            if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () { }); });
          }
        }
      });
    });
  }

  function enterVR() {
    if (typeof THREE === 'undefined') { setStatus('Three.js yüklenemedi'); return; }
    if (!bg) {
      bg = buildBackground();
      if (bg) Object.assign(window, { __XSXVR: bg });
    }
    if (!bg) { setStatus('3D sahne oluşturulamadı'); return; }
    function previewOnly(message) {
      setStatus(message);
      var panelNoXR = $('vr-panel');
      if (panelNoXR) panelNoXR.hidden = false;
    }
    if (!navigator.xr || typeof navigator.xr.requestSession !== 'function') {
      previewOnly('Bu tarayıcıda WebXR yok · 3D önizleme modundasın. Quest 3 için Quest Browser ve HTTPS gerekir.');
      return;
    }
    /* Destek kontrolü sayfa açılırken yapıldı; tıklamada oturumu geciktirmeden iste. */
    if (xrSupported === false) {
      previewOnly('Bu cihaz VR oturumu açamıyor · 3D önizleme kullanılabilir (HTTPS ve Quest Browser gerekir).');
      return;
    }
    var request;
    try {
      request = navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
      });
    } catch (error) {
      previewOnly('WebXR başlatılamadı: ' + (error && error.message ? error.message : 'bilinmiyor'));
      return;
    }
    Promise.resolve(request).then(function (session) {
      bg.renderer.xr.enabled = true;
      bg.renderer.xr.setReferenceSpaceType('local-floor');
      return Promise.resolve(bg.renderer.xr.setSession(session)).then(function () { return session; });
    }).then(function (session) {
      if (!session) return;
      vrActive = true;
      showCinema('VR aktif · ' + (selectedId ? 'video oynatılıyor' : 'boş sahne'));
      session.addEventListener('end', function () {
        vrActive = false;
        var fab = $('vr-nobody');
        if (fab) fab.hidden = false;
        var panel = $('vr-panel');
        if (panel) panel.hidden = true;
        setStatus('VR oturumu kapandı · 3D önizleme hazır');
      });
    }).catch(function (error) {
      var name = error && error.name ? error.name : '';
      var msg = name === 'NotSupportedError' || name === 'SecurityError'
        ? 'Bu cihaz VR oturumu açamıyor · 3D önizleme kullanılabilir (HTTPS ve Quest Browser gerekir).'
        : 'WebXR başlatılamadı: ' + (error && error.message ? error.message : 'bilinmeyen hata');
      setStatus(msg);
      var panelFail = $('vr-panel');
      if (panelFail) panelFail.hidden = false;
    });
  }

  function showCinema(message) {
    var panel = $('vr-panel');
    if (panel) panel.hidden = false;
    var fab = $('vr-nobody');
    if (fab) fab.hidden = true;
    if (message) setStatus(message);
  }

  function exitVR() {
    if (bg && bg.renderer && bg.renderer.xr && bg.renderer.xr.isPresenting) {
      bg.renderer.xr.getSession().end().catch(function () { });
    }
    vrActive = false;
    setStatus('VR hazır değil · WebXR destekli tarayıcı gerekir');
  }

  function setModeButtons(next) {
    [['vr-mode-cinema', 'cinema'], ['vr-mode-game', 'game']].forEach(function (pair) {
      var el = $(pair[0]);
      if (!el) return;
      var on = pair[1] === next;
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
      el.classList.toggle('is-active', on);
    });
    var title = $('vr-title');
    if (title) title.textContent = next === 'game' ? 'Meta oyunları' : 'VR Sineması';
  }

  function setMode(next, announce) {
    if (next !== 'game' && next !== 'cinema') return;
    if (next === mode && !announce) return;

    if (next === 'game') {
      if (vrActive) exitVR();
      if (bg && bg.renderer) bg.renderer.setAnimationLoop(null);
      var gameCanvas = $('vr-game-canvas');
      var cinemaCanvas = $('vr-canvas');
      if (gameCanvas) gameCanvas.hidden = false;
      if (cinemaCanvas) cinemaCanvas.hidden = true;
      var gamePanel = $('vr-game-panel');
      if (gamePanel) gamePanel.hidden = false;
      if (window.XSXVRGameBuilder && window.XSXVRGameBuilder.onShow) window.XSXVRGameBuilder.onShow();
      var gallery = $('vr-panel');
      if (gallery) gallery.hidden = true;
      var nobody = $('vr-nobody');
      if (nobody) nobody.hidden = true;
      var gameEnter = $('game-vr-enter');
      if (gameEnter) gameEnter.hidden = false;
      if (window.XSXGame) {
        window.XSXGame.setActive(true, function (text) {
          var statusEl = $('game-status');
          if (statusEl) statusEl.textContent = text;
        });
      }
      mode = 'game';
      if (announce) setStatus('Meta oyunları aktif · ev, bloklar, zombiler, eller ve silah standı hazır');
    } else {
      if (window.XSXGame) window.XSXGame.setActive(false);
      var gameCanvas2 = $('vr-game-canvas');
      var cinemaCanvas2 = $('vr-canvas');
      if (gameCanvas2) gameCanvas2.hidden = true;
      if (cinemaCanvas2) cinemaCanvas2.hidden = false;
      var gamePanel2 = $('vr-game-panel');
      if (gamePanel2) gamePanel2.hidden = true;
      var nobody2 = $('vr-nobody');
      if (nobody2) nobody2.hidden = false;
      var gameEnter2 = $('game-vr-enter');
      if (gameEnter2) gameEnter2.hidden = true;
      if (bg && bg.renderer && bg.loop) bg.renderer.setAnimationLoop(bg.loop);
      mode = 'cinema';
      if (announce) setStatus('VR sineması aktif · galeriden video seç veya Giriş ile VR’a geç');
    }
    setModeButtons(mode);
  }

  function openNASA() {
    var panel = $('vr-nasa');
    if (panel) panel.hidden = !panel.hidden;
  }

  function setAdminStatus(text) {
    var el = $('vr-admin-status');
    if (el) el.textContent = text;
  }

  function adminPref(value) {
    try {
      if (value === undefined) return localStorage.getItem(ADMIN_PREF) === '1';
      localStorage.setItem(ADMIN_PREF, value ? '1' : '0');
      return !!value;
    } catch (error) { return false; }
  }

  function openRoute(route) {
    setAdminStatus('Açılıyor: ' + route.label);
    var opened = window.open(route.url, '_blank', 'noopener');
    if (!opened) window.location.href = route.url;
  }

  function startRecognition() {
    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setAdminStatus('Bu tarayıcıda sesli komut yok; komutu yazabilirsin.');
      return;
    }
    if (!recognition) {
      recognition = new SpeechRecognition();
      recognition.lang = 'tr-TR';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = function (event) {
        var transcript = event && event.results && event.results[0] && event.results[0][0]
          ? event.results[0][0].transcript : '';
        if (transcript) runCommand(transcript);
      };
      recognition.onerror = function (event) {
        setAdminStatus('Mikrofon hatası: ' + (event && event.error ? event.error : 'bilinmiyor'));
      };
      recognition.onend = function () {
        if ($('vr-admin-mic')) $('vr-admin-mic').textContent = '“Şunu aç” de';
      };
    }
    try {
      recognition.start();
      setAdminStatus('Dinleniyor… “3.1’i aç” de.');
      var mic = $('vr-admin-mic');
      if (mic) mic.textContent = 'Dinleniyor…';
    } catch (error) {
      setAdminStatus('Mikrofon başlatılamadı: ' + (error && error.message ? error.message : 'bilinmiyor'));
    }
  }

  function runCommand(text) {
    var raw = String(text || '').trim();
    if (!raw) return;
    if (!adminOn) {
      setAdminStatus('Komut modu kapalı. Önce anahtarı aç.');
      return;
    }
    setAdminStatus('Komut alındı: ' + raw);
    var q = fold(raw);

    if (/galeri|kütüphane|video|videoyu/.test(q)) {
      var gp = $('vr-panel');
      if (gp) gp.hidden = false;
      setAdminStatus('Galeri açıldı.');
      return;
    }
    if (/nova.*(konuş|panel)|konuş.*nova/.test(q)) {
      var np = $('vr-nasa');
      if (np) np.hidden = false;
      setAdminStatus('Nova paneli açıldı.');
      return;
    }
    if (/mikrofon|dinle|sesli/.test(q)) {
      startRecognition();
      return;
    }
    if (/meta oyun|oyun|zombi|kırıl|blok|minecraft benzeri/.test(q)) {
      setMode('game', true);
      setAdminStatus('Meta oyunları açıldı. Tetik veya boşluk ile vur.');
      return;
    }
    if (/vr|sinema|quest/.test(q)) {
      var cp = $('vr-panel');
      if (cp) cp.hidden = false;
      setAdminStatus('VR sineması zaten açık · galeri gösteriliyor.');
      return;
    }

    var matched = null;
    ROUTES.some(function (route) {
      return route.keys.some(function (key) {
        if (q.indexOf(key) !== -1) { matched = route; return true; }
        return false;
      });
    });
    if (matched) { openRoute(matched); return; }

    setAdminStatus('Tanınmadı. İzinli: ' + ROUTES.map(function (r) { return r.label; }).join(', '));
  }

  function initAdmin() {
    if (!adminAllowed) return;

    var open = $('vr-admin-open');
    if (open) open.hidden = false;
    var panel = $('vr-admin');
    var toggle = $('vr-admin-toggle');
    adminOn = adminPref();

    if (toggle) {
      toggle.checked = adminOn;
      toggle.addEventListener('change', function () {
        adminOn = adminPref(toggle.checked);
        setAdminStatus(adminOn
          ? 'Komut modu açık. “3.1’i aç” diyebilirsin.'
          : 'Komut modu kapalı.');
      });
    }
    setAdminStatus(adminOn
      ? 'Komut modu açık. “3.1’i aç” diyebilirsin.'
      : 'Komut modu kapalı. Yönetici düğmesiyle aç.');

    var host = $('vr-admin-routes');
    if (host) {
      ROUTES.forEach(function (route) {
        var li = document.createElement('li');
        li.textContent = route.label;
        host.appendChild(li);
      });
    }

    var panelOpen = $('vr-admin-open');
    if (panelOpen) panelOpen.addEventListener('click', function () {
      if (panel) panel.hidden = !panel.hidden;
    });
    var close = $('vr-admin-close');
    if (close) close.addEventListener('click', function () {
      if (panel) panel.hidden = true;
    });
    var mic = $('vr-admin-mic');
    if (mic) mic.addEventListener('click', startRecognition);
    var form = $('vr-admin-form');
    if (form) form.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = $('vr-admin-input');
      var value = input && input.value ? input.value : '';
      if (input) input.value = '';
      runCommand(value);
    });
  }

  function setStatus(text) {
    var status = $('vr-status');
    if (status) status.textContent = text;
  }

  function downloadStatus() {
    return 'VR oturumu hazır · BASLAT-VR.html logosuyla açılır; 1.0 ve 3.1 kullanılabilir';
  }

  function makeDemoTexture() {
    var c = document.createElement('canvas');
    c.width = 1280;
    c.height = 720;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 1280, 720);
    g.addColorStop(0, '#050810');
    g.addColorStop(0.55, '#0d1526');
    g.addColorStop(1, '#2a0b12');
    x.fillStyle = g;
    x.fillRect(0, 0, 1280, 720);
    x.strokeStyle = 'rgba(255,45,45,0.25)';
    x.lineWidth = 2;
    for (var i = 0; i < 16; i++) {
      x.beginPath();
      x.moveTo(0, i * 48);
      x.lineTo(1280, i * 48);
      x.stroke();
    }
    x.fillStyle = '#ff2d2d';
    x.font = '900 150px Impact, Arial, sans-serif';
    x.textAlign = 'center';
    x.fillText('XSX AI', 640, 300);
    x.fillStyle = '#ffffff';
    x.font = '900 68px Impact, Arial, sans-serif';
    x.fillText('VR SİNEMASI', 640, 390);
    x.fillStyle = '#9ffcf3';
    x.font = '600 34px Arial, sans-serif';
    x.fillText('Bütün sürümlerden video · WebXR hazır', 640, 470);
    x.fillStyle = '#b9c0c6';
    x.font = '500 26px Arial, sans-serif';
    x.fillText('Giriş düğmesine bas — Quest 3, telefon veya masaüstü', 640, 540);
    var t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildBackground() {
    var canvas = $('vr-canvas');
    if (!canvas) return null;
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
    camera.position.z = 0.8;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    var videoEl = document.createElement('video');
    videoEl.playsInline = true;
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.preload = 'auto';
    var texture = new THREE.VideoTexture(videoEl);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    var demoTexture = makeDemoTexture();
    scene.background = demoTexture;
    var world = new THREE.Mesh(new THREE.PlaneGeometry(20, 11.25), new THREE.MeshBasicMaterial({ map: texture }));
    world.position.z = -3;
    world.visible = false;
    scene.add(world);
    scene.add(new THREE.AmbientLight(0x556677));

    var clock2 = new THREE.Clock();
    /* three.js setAnimationLoop XR karelerinde kamera pozunu kendisi günceller. */
    var cinemaLoop = function () { renderer.render(scene, camera); };
    renderer.setAnimationLoop(cinemaLoop);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    bg = {
      renderer: renderer, scene: scene, camera: camera, texture: texture,
      demoTexture: demoTexture, world: world, video: videoEl, clock: clock2, loop: cinemaLoop,
      showVideo: function () { world.visible = true; scene.background = texture; },
      showDemo: function () { world.visible = false; scene.background = demoTexture; }
    };
    return bg;
  }

  var bgRef = null;

  function renderGallery() {
    var list = $('vr-gallery');
    if (!list) return;
    list.innerHTML = '';
    if (!mediaList.length) {
      var empty = document.createElement('li');
      empty.className = 'vr-empty';
      empty.textContent = 'Bu cihazda henüz video yok. Herhangi bir XSX AI sürümünde video üret, ya da örnek sahneyle VR’ı dene.';
      list.appendChild(empty);
      return;
    }
    mediaList.forEach(function (item) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vr-thumb';
      btn.setAttribute('data-id', item.id);
      btn.innerHTML = '<span class="vr-thumb-title">' + (item.title || item.prompt || 'XSX AI video') + '</span><span class="vr-thumb-meta">' + (item.seconds ? item.seconds.toFixed(0) + ' sn' : '') + (item.engine ? ' · ' + item.engine : '') + '</span>';
      btn.addEventListener('click', function () { playVideo(item.id); });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function init() {
    if (window.XSXVRGameBuilder && window.XSXVRGameBuilder.init) window.XSXVRGameBuilder.init();
    if (navigator.xr && navigator.xr.isSessionSupported) {
      Promise.resolve(navigator.xr.isSessionSupported('immersive-vr'))
        .then(function (ok) { xrSupported = !!ok; })
        .catch(function () { xrSupported = false; });
    } else {
      xrSupported = false;
    }
    initAdmin();

    var modeCinema = $('vr-mode-cinema');
    if (modeCinema) modeCinema.addEventListener('click', function () { setMode('cinema', true); });
    var modeGame = $('vr-mode-game');
    if (modeGame) modeGame.addEventListener('click', function () { setMode('game', true); });
    var gamesOpen = $('vr-games-open');
    if (gamesOpen) gamesOpen.addEventListener('click', function () { setMode('game', true); });
    var nasaGames = $('vr-nasa-games');
    if (nasaGames) nasaGames.addEventListener('click', function () {
      var np = $('vr-nasa');
      if (np) np.hidden = true;
      setMode('game', true);
    });
    var gameEnter = $('game-enter');
    if (gameEnter) gameEnter.addEventListener('click', function () {
      if (!window.XSXGame) { setStatus('Oyun motoru yüklenemedi'); return; }
      window.XSXGame.init();
      setMode('game', true);
      setStatus('3D önizleme hazır · WASD hareket, fare bakış, tık/boşluk vuruş, F silah, R yenile');
    });
    var gameVrButtons = [$('game-vr-enter'), $('game-vr-enter-panel')];
    gameVrButtons.forEach(function (btn) {
      if (!btn) return;
      btn.addEventListener('click', function () {
        setMode('game', false);
        if (window.XSXGame) window.XSXGame.enterVR();
      });
    });
    var gameWeapon = $('game-weapon-btn');
    if (gameWeapon) gameWeapon.addEventListener('click', function () { if (window.XSXGame) window.XSXGame.toggleWeapon(); });
    var gameReset = $('game-reset');
    if (gameReset) gameReset.addEventListener('click', function () { if (window.XSXGame) window.XSXGame.reset(); });
    var gameClose = $('game-close');
    if (gameClose) gameClose.addEventListener('click', function () { setMode('cinema', true); });

    var fab = $('vr-nobody');
    if (fab) fab.addEventListener('click', function () { if (vrActive) { exitVR(); } else { enterVR(); } });
    var close = $('vr-close');
    if (close) close.addEventListener('click', function () { $('vr-panel').hidden = true; var f = $('vr-nobody'); if (f) f.hidden = false; });
    var stop = $('vr-stop');
    if (stop) stop.addEventListener('click', function () { if (bg && bg.video) { bg.video.pause(); bg.video.currentTime = 0; } });
    var talk = $('vr-nasa-talk');
    if (talk) talk.addEventListener('click', function () { var p = $('vr-nasa'); if (p) p.hidden = false; });
    var novaOpen = $('vr-nova-open');
    if (novaOpen) novaOpen.addEventListener('click', function () { var p = $('vr-nasa'); if (p) p.hidden = !p.hidden; });
    var nasaClose = $('vr-nasa-close');
    if (nasaClose) nasaClose.addEventListener('click', function () { var p = $('vr-nasa'); if (p) p.hidden = true; });
    var mic = $('vr-nasa-mic');
    if (mic) mic.addEventListener('click', function () { var p = $('vr-nasa'); if (p) p.hidden = false; });
    var rateInput = $('vr-nasa-rate');
    var rateLabel = $('vr-nasa-rate-label');
    if (rateInput) {
      rateInput.value = String(novaRate());
      if (rateLabel) rateLabel.textContent = Number(rateInput.value).toFixed(2) + 'x';
      rateInput.addEventListener('input', function () {
        var rate = setNovaRate(rateInput.value);
        if (rateLabel) rateLabel.textContent = rate.toFixed(2) + 'x';
      });
    }

    /* İndirilen Quest paketi doğrudan VR ekranına gelir: 3D önizleme kendiliğinden
       başlar, tek dokunuşla WebXR oturumu açılır. */
    if (autoplay) {
      var directBtn = $('vr-nobody');
      if (directBtn) {
        directBtn.textContent = 'VR’A GİR · DOĞRUDAN AÇ';
        directBtn.classList.add('vr-direct-enter');
      }
      setStatus(downloadRequested ? downloadStatus() : '3D önizleme hazır · “VR’a gir” ile WebXR başlar');
    }

    var form = $('vr-nasa-form');
    if (form) form.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = $('vr-nasa-input');
      var text = (input && input.value || '').trim();
      if (!text) return;
      var folded = fold(text);
      var stateEl = $('vr-nasa-state');
      var youEl = $('vr-nasa-you');
      var aiEl = $('vr-nasa-ai');

      /* YouTube komutu yerel olarak güvenli web sekmesinde açılır; OS/uygulama erişimi yok. */
      if ((/\byoutube\b|\byt\b/.test(folded)) && /(aç|ac|git|gir|goster)/.test(folded)) {
        var query = folded.replace(/.*?(youtube|yt)/, '').replace(/^\s*(u|yu|'u|'yu|da|de|dan|den)?\s*/, '').trim();
        var url = /(ara|arat|arama)/.test(folded) && query
          ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(query)
          : 'https://www.youtube.com/';
        try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) { /* engellenirse sessiz kalır */ }
        if (youEl) youEl.textContent = text;
        if (aiEl) aiEl.textContent = 'YouTube yeni sekmede açıldı.';
        if (stateEl) stateEl.textContent = 'Hazır';
        if (input) input.value = '';
        return;
      }

      if (window.XSXS && window.XSXS.generate) {
        var state = window.XSXS;
        if (stateEl) stateEl.textContent = 'Nova 3.1 düşünüyor…';
        if (youEl) youEl.textContent = text;
        state.generate({
          system: 'Sen XSX AI 3.1 Nova’sın: akıllı, sert ama esprili Türkçe asistan. Son 40 mesaj bağlamını kullan. Kullanıcının açık talimatlarına birebir uy; uzun yanıt istemediyse sesli okunacağı için 8-10 kelimelik tek cümleyle yanıt ver, uzun isterse kendi kısıtını koyma. “YouTube aç” derse güvenli web sekmesinde açıldığını söyle. Video, meme veya uygulama isterse /video, /meme veya /uygulama komutunu kullanıcıyla birlikte söyle.',
          contents: [{ role: 'user', parts: [{ text: text }] }],
          temperature: 0.8,
          maxTokens: 2048
        }).then(function (res) {
          if (stateEl) stateEl.textContent = 'Yanıtını okuyor…';
          if (aiEl) aiEl.textContent = res.text || 'Boş yanıt.';
          if (window.XSXS.speak) window.XSXS.speak(res.text || 'Yanıt hazır.');
          if (stateEl) stateEl.textContent = 'Hazır';
        }).catch(function (error) {
          if (stateEl) stateEl.textContent = 'Hata: ' + (error && error.message ? error.message : 'bilinmeyen hata');
        });
      }
      if (input) input.value = '';
      var p = $('vr-nasa');
      if (p) p.hidden = true;
    });

    var playBtn = $('vr-play');
    if (playBtn) playBtn.addEventListener('click', function () { playVideo(selectedId); });

    bg = buildBackground();
    if (bg) Object.assign(window, { __XSXVR: bg });
    if (bg) window.addEventListener('resize', function () { bg.renderer.setSize(window.innerWidth, window.innerHeight); });
    else setStatus('3D sahne oluşturulamadı');

    readMeta().then(function () {
      renderGallery();
      var source = params.get('from');
      setStatus(downloadRequested
        ? downloadStatus()
        : (mediaList.length
          ? mediaList.length + ' video hazır · ' + (source ? source + ' → VR' : 'bütün sürümler') + ' · Giriş ile sinemaya geç'
          : 'Örnek sahne hazır · video üretmek için herhangi bir XSX AI sürümünü aç'));
      if (mediaList.length && !startId && !autoplay) selectedId = mediaList[0].id;
      if (startId && mediaList.some(function (x) { return x.id === startId; })) {
        selectedId = startId;
        return findBlob(startId).then(function (blob) { refreshBackground(bg, blob); playVideo(startId); });
      }
      if (autoplay) {
        var first = mediaList[0];
        if (first) {
          selectedId = first.id;
          findBlob(first.id).then(function (blob) { refreshBackground(bg, blob); playVideo(first.id); });
        }
      }
      if (autoplay && !startId) {
        setMode('cinema', false);
        setStatus(downloadRequested ? downloadStatus() : '3D önizleme hazır · “VR’a gir” ile WebXR başlar');
      }
    }).catch(function () {
      renderGallery();
      setStatus(downloadRequested ? downloadStatus() : 'Medya okunamadı · örnek sahne kullanılabilir');
    });

    if (params.get('mode') === 'game' || /meta-oyun|meta-games/i.test(window.location.hash || '')) {
      setMode('game', true);
    }
  }

  function refreshBackground(bgRef, blob) {
    if (!bgRef || !blob) return;
    var url = URL.createObjectURL(blob);
    bgRef.video.src = url;
    bgRef.texture.needsUpdate = true;
    if (bgRef.showVideo) bgRef.showVideo();
    var p = bgRef.video.play();
    if (p && p.catch) p.catch(function () { bgRef.video.muted = true; bgRef.video.play().catch(function () { }); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
