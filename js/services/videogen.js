/* XSX AI V2.1 — video üretimi (Gemini Omni + yerel animasyon) */
(function (XSX) {
  'use strict';

  var DB_NAME = 'xsx-ai-videos';
  var STORE = 'videos';
  var dbPromise = null;
  var NATIVE = 'https://generativelanguage.googleapis.com/v1beta';
  var MODELS = [
    'gemini-omni-1.2-flash',
    'gemini-omni-1.1-flash',
    'gemini-omni-flash-preview'
  ];
  var POLL_MS = 4000;
  var DEADLINE_MS = 420000;
  var MAX_CLIP = 15;
  var MAX_TOTAL = 240;
  var RENDER_QUALITY = {
    '360p': { width: 640, height: 360, fps: 24, bitrate: 2200000 },
    '720p': { width: 1280, height: 720, fps: 30, bitrate: 4500000 },
    '1080p': { width: 1600, height: 900, fps: 30, bitrate: 7000000 },
    '4k': { width: 1920, height: 1080, fps: 30, bitrate: 9000000 }
  };

  var STYLES = {
    anime: {
      label: 'Anime',
      suffix: 'anime film style, cel-shaded characters, painted backgrounds, dynamic action lines, vivid colors'
    },
    minecraft: {
      label: 'Blok Dünyası',
      suffix: 'blocky voxel sandbox game style, cubic terrain, pixel-textured surfaces, playful daylight, chunky shapes'
    },
    battle: {
      label: 'Kapış',
      suffix: 'epic close combat duel, two fighters clashing, energy shockwaves, debris, slow-motion impact, dramatic choreography'
    },
    cinematic: {
      label: 'Sinematik',
      suffix: 'cinematic live-action footage, anamorphic lens, dramatic rim lighting, shallow depth of field, subtle film grain'
    },
    neon: {
      label: 'Neon',
      suffix: 'cyberpunk neon city at night, wet reflective streets, cyan and magenta glow, volumetric haze'
    },
    trailer: {
      label: 'Fragman',
      suffix: 'epic movie trailer shot, sweeping scale, volumetric god rays, slow dramatic push-in, blockbuster color grade'
    },
    cartoon: {
      label: 'Çizgi Film',
      suffix: 'bright 2D cartoon animation, bold clean outlines, flat colors, bouncy exaggerated motion'
    },
    noir: {
      label: 'Noir',
      suffix: 'black and white film noir, hard shadows, rain, single street lamp, moody high contrast'
    }
  };

  var CAMERAS = {
    auto: { label: 'Otomatik', suffix: '' },
    orbit: { label: 'Orbit', suffix: 'slow cinematic orbit around the subject' },
    dolly: { label: 'Zum', suffix: 'slow dolly-in toward the subject' },
    aerial: { label: 'Havadan', suffix: 'sweeping aerial drone shot moving forward' },
    handheld: { label: 'Takip', suffix: 'dynamic handheld tracking camera following the action' },
    lock: { label: 'Sabit', suffix: 'locked-off static camera, no camera movement' }
  };

  var DIMENSIONS = {
    '2d': { label: '2D', hint: 'düz sahne', suffix: '' },
    '3d': { label: '3D', hint: 'gerçek derinlik', suffix: 'true 3D depth, volumetric perspective, parallax between foreground and background, physically lit geometry' },
    '4d': { label: '4D', hint: '3D + zaman', suffix: 'true 3D depth with a moving time-warp camera, dimensional portals and shifting spacetime transitions' }
  };

  var PALETTES = {
    anime: ['#1a0b2e', '#7e22ce', '#fda4af', '#fef08a'],
    minecraft: ['#7dd3fc', '#38bdf8', '#4ade80', '#a16207'],
    battle: ['#0b0f14', '#7f1d1d', '#f59e0b', '#f8fafc'],
    cinematic: ['#0b0f14', '#1f2937', '#f59e0b', '#93c5fd'],
    neon: ['#12082b', '#3b0764', '#22d3ee', '#f472b6'],
    trailer: ['#05060a', '#1e1b4b', '#fbbf24', '#a5b4fc'],
    cartoon: ['#fef3c7', '#fdba74', '#fb7185', '#60a5fa'],
    noir: ['#0a0a0a', '#262626', '#e5e5e5', '#a3a3a3']
  };

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) { reject(new Error('Bu tarayıcı IndexedDB desteklemiyor.')); return; }
      var req;
      try { req = indexedDB.open(DB_NAME, 1); }
      catch (e) { reject(new Error('Video deposu açılamadı: ' + e.message)); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = function () { dbPromise = null; reject(new Error('Video deposu açılamadı.')); };
    });
    return dbPromise;
  }

  function tx(mode, work) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var transaction = db.transaction(STORE, mode);
        var store = transaction.objectStore(STORE);
        var output = work(store);
        transaction.oncomplete = function () { resolve(output); };
        transaction.onerror = function () { reject(transaction.error || new Error('Video işlemi başarısız.')); };
      });
    });
  }

  function save(blob, meta) {
    meta = meta || {};
    var record = {
      id: XSX.utils.uid('vid'),
      prompt: String(meta.prompt || '').slice(0, 900),
      style: String(meta.style || 'cinematic'),
      camera: String(meta.camera || 'auto'),
      dimension: DIMENSIONS[meta.dimension] ? meta.dimension : '2d',
      ratio: String(meta.ratio || '16:9'),
      duration: Number(meta.duration) || 4,
      quality: String(meta.quality || '720p'),
      source: meta.source === 'local' ? 'local' : 'ai',
      model: String(meta.model || ''),
      mime: blob.type || 'video/mp4',
      size: blob.size,
      poster: String(meta.poster || ''),
      createdAt: Date.now(),
      blob: blob
    };
    return tx('readwrite', function (store) { store.put(record); }).then(function () {
      try { XSX.bus.emit('videos:changed', { id: record.id }); } catch (e) { /* yoksay */ }
      return record;
    });
  }

  function list() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        req.onsuccess = function () {
          var rows = (req.result || []).slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
          resolve(rows.map(function (row) {
            var url = '';
            try { url = URL.createObjectURL(row.blob); } catch (e) { url = ''; }
            return {
              id: row.id, prompt: row.prompt, style: row.style, camera: row.camera, dimension: row.dimension || '2d', ratio: row.ratio,
              duration: row.duration, quality: row.quality, source: row.source, model: row.model,
              mime: row.mime, size: row.size, poster: row.poster, createdAt: row.createdAt,
              url: url, blob: row.blob
            };
          }));
        };
        req.onerror = function () { reject(new Error('Video galerisi okunamadı.')); };
      });
    });
  }

  function get(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(new Error('Video okunamadı.')); };
      });
    });
  }

  function remove(id) {
    return tx('readwrite', function (store) { store.delete(id); }).then(function () {
      try { XSX.bus.emit('videos:changed', { id: id, removed: true }); } catch (e) { /* yoksay */ }
      return true;
    });
  }

  function key() {
    if (!XSX.ai || !XSX.ai.keyFor || !XSX.ai.keyFor('google')) {
      throw new Error('AI video yalnızca Gemini ile üretilir. Ayarlar’da Gemini anahtarı gerekli; OpenAI video sağlamıyor.');
    }
    return XSX.ai.keyFor('google');
  }

  function transport(url, method, body, timeout) {
    var payload = { url: url, method: method || 'GET', headers: { 'Content-Type': 'application/json' }, timeoutMs: timeout || 90000 };
    if (body) payload.body = body;
    if (window.xsxDesktop && typeof window.xsxDesktop.apiRequest === 'function') {
      return window.xsxDesktop.apiRequest(payload).then(function (result) {
        if (!result || result.status === 0) throw new Error((result && result.error) || 'Video sunucusuna ulaşılamadı.');
        return { ok: !!result.ok, status: result.status, text: function () { return Promise.resolve(result.text || ''); } };
      });
    }
    return fetch(url, { method: payload.method, headers: payload.headers, body: body });
  }

  function errorOf(status, raw) {
    var detail = '';
    try {
      var parsed = JSON.parse(raw);
      detail = String((parsed.error && parsed.error.message) || '');
    } catch (e) { detail = String(raw || '').slice(0, 220); }
    var error = new Error('');
    error.status = status;
    error.detail = detail;
    if (status === 429) {
      error.code = 'quota';
      error.message = 'Video kotası doldu veya bu anahtar ücretsiz katmanda AI videoya kapalı. Google AI Studio’da faturalandırma açılana kadar AI video beklemede; yerel animasyon üreticisi çalışmaya devam ediyor.';
    } else if (status === 404) {
      error.code = 'model';
      error.message = 'Bu anahtar için video modeli bulunamadı (' + detail.slice(0, 90) + ').';
    } else if (status === 403) {
      error.code = 'permission';
      error.message = 'AI video bu anahtar için yetkili değil. Google AI Studio’da faturalandırmayı ve erişimi kontrol et. (' + detail.slice(0, 120) + ')';
    } else if (status === 401) {
      error.code = 'auth';
      error.message = 'API anahtarı reddedildi. Ayarlar > API bölümünden anahtarı yenile.';
    } else if (status === 400) {
      error.code = 'request';
      error.message = 'Video isteği reddedildi: ' + detail.slice(0, 180);
    } else {
      error.code = 'api';
      error.message = 'Video üretimi başarısız (' + status + '): ' + detail.slice(0, 180);
    }
    return error;
  }

  function withStyle(prompt, style, camera, avoid, dimension) {
    var chosen = STYLES[style] || STYLES.cinematic;
    var cam = CAMERAS[camera] || CAMERAS.auto;
    var dim = DIMENSIONS[dimension] || DIMENSIONS['2d'];
    var lines = [String(prompt || '').trim(), 'Style: ' + chosen.suffix + '.'];
    if (dim.suffix) lines.push('Depth: ' + dim.suffix + '.');
    if (cam.suffix) lines.push('Camera: ' + cam.suffix + '.');
    if (String(avoid || '').trim()) lines.push('Avoid: ' + String(avoid).trim() + '.');
    if (options.addLogo) {
      var requestedLogo = String(options.logoText || 'XSX AI').replace(/[\r\n]/g, ' ').trim().slice(0, 40) || 'XSX AI';
      lines.push('Add one optional ' + String(options.logoPosition || 'top-right').replace(/[\r\n]/g, ' ').slice(0, 24) + ' text logo reading exactly: "' + requestedLogo + '". Keep it small and readable; no watermark, no other logo, no provider branding.');
    } else {
      lines.push('No text overlays, no watermark, no logo, no provider branding, no user interface.');
    }
    return lines.join('\n');
  }

  function interactionBody(model, prompt, options) {
    var ratio = options.ratio === '9:16' ? '9:16' : '16:9';
    var duration = Number(options.duration) || 4;
    duration = Math.max(3, Math.min(MAX_CLIP, Math.round(duration)));
    var quality = ['360p', '720p', '1080p', '4k'].indexOf(options.quality) !== -1 ? options.quality : '720p';
    if (quality === '4k') quality = '1080p';
    return {
      model: model,
      input: withStyle(prompt, options.style, options.camera, options.avoid, options.dimension),
      response_format: {
        type: 'video',
        aspect_ratio: ratio,
        resolution: quality,
        duration: duration + 's',
        delivery: 'uri'
      }
    };
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function createInteraction(model, prompt, options) {
    var url = NATIVE + '/interactions?key=' + encodeURIComponent(key());
    return transport(url, 'POST', JSON.stringify(interactionBody(model, prompt, options)), 118000).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) throw errorOf(response.status, raw);
        var data;
        try { data = JSON.parse(raw); } catch (e) { throw new Error('Video yanıtı geçerli JSON değil.'); }
        if (data.error) throw errorOf(400, raw);
        if (!data.id && !data.steps) throw new Error('Video işlemi başlatılamadı.');
        return data;
      });
    });
  }

  function pollInteraction(data, token, onProgress) {
    if (data.status === 'completed' || data.status === 'failed') return Promise.resolve(data);
    var started = Date.now();
    function step() {
      if (token && token.cancelled) {
        var cancelError = new Error('Video üretimi iptal edildi.');
        cancelError.code = 'cancelled';
        throw cancelError;
      }
      if (Date.now() - started > DEADLINE_MS) {
        var timeoutError = new Error('Video üretimi zaman aşımına uğradı (7 dakika). Daha kısa süre veya yerel animasyon dene.');
        timeoutError.code = 'timeout';
        throw timeoutError;
      }
      if (onProgress) onProgress('Sahne üretiliyor… ' + Math.round((Date.now() - started) / 1000) + ' sn');
      var url = NATIVE + '/interactions/' + encodeURIComponent(data.id) + '?key=' + encodeURIComponent(key());
      return transport(url, 'GET', null, 60000).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) throw errorOf(response.status, raw);
          var next;
          try { next = JSON.parse(raw); } catch (e) { throw new Error('Video durumu okunamadı.'); }
          if (next.error) throw errorOf(400, raw);
          if (next.status === 'completed') return next;
          if (next.status === 'failed') throw new Error('Video üretimi başarısız: ' + String(next.error || next.message || 'bilinmeyen neden').slice(0, 160));
          return delay(POLL_MS).then(step);
        });
      });
    }
    return Promise.resolve().then(step);
  }

  function extractVideo(data) {
    if (data.output_video && (data.output_video.uri || data.output_video.data)) {
      return { uri: data.output_video.uri || '', bytes: data.output_video.data || '', mime: data.output_video.mime_type || 'video/mp4' };
    }
    var steps = data.steps || [];
    for (var i = 0; i < steps.length; i++) {
      var content = (steps[i] && steps[i].content) || [];
      for (var c = 0; c < content.length; c++) {
        var item = content[c] || {};
        if (item.type === 'video' && (item.uri || item.data)) {
          return { uri: item.uri || '', bytes: item.data || '', mime: item.mime_type || 'video/mp4' };
        }
      }
    }
    var filtered = data.rai_media_filtered_reasons || data.raiMediaFilteredReasons;
    if (filtered) throw new Error('Video isteği güvenlik filtresine takıldı: ' + String(filtered).slice(0, 160));
    throw new Error('Model video dosyası döndürmedi.');
  }

  function bytesFrom(value) {
    if (!value) return new Uint8Array(0);
    if (value instanceof Uint8Array) return value;
    if (value && value.buffer) return new Uint8Array(value.buffer);
    if (value && value.data) return new Uint8Array(value.data);
    try { return new Uint8Array(value); } catch (e) { return new Uint8Array(0); }
  }

  function fileIdOf(uri) {
    var match = String(uri || '').match(/files\/([A-Za-z0-9._-]+)/);
    return match ? match[1] : '';
  }

  function waitFile(id, token, onProgress) {
    var started = Date.now();
    function step() {
      if (token && token.cancelled) {
        var cancelError = new Error('Video indirme iptal edildi.');
        cancelError.code = 'cancelled';
        throw cancelError;
      }
      if (Date.now() - started > DEADLINE_MS) throw new Error('Video dosyası hazırlanamadı (7 dakika zaman aşımı).');
      var url = NATIVE + '/files/' + encodeURIComponent(id) + '?key=' + encodeURIComponent(key());
      return transport(url, 'GET', null, 60000).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) throw errorOf(response.status, raw);
          var info;
          try { info = JSON.parse(raw); } catch (e) { throw new Error('Video dosya durumu okunamadı.'); }
          if (info.state === 'ACTIVE') return info;
          if (info.state === 'FAILED') throw new Error('Video dosyası hazırlanamadı.');
          if (onProgress) onProgress('Video işleniyor… ' + Math.round((Date.now() - started) / 1000) + ' sn');
          return delay(POLL_MS).then(step);
        });
      });
    }
    return Promise.resolve().then(step);
  }

  function downloadBinary(fullUrl) {
    if (window.xsxDesktop && typeof window.xsxDesktop.apiBinary === 'function') {
      return window.xsxDesktop.apiBinary({ url: fullUrl, timeoutMs: 180000 }).then(function (result) {
        if (!result || !result.ok) {
          throw new Error((result && result.error) || ('Video indirilemedi (' + ((result && result.status) || '?') + ').'));
        }
        var bytes = bytesFrom(result.bytes);
        if (!bytes.length) throw new Error('Video verisi boş geldi.');
        return new Blob([bytes], { type: result.contentType || 'video/mp4' });
      });
    }
    return fetch(fullUrl).then(function (response) {
      if (!response.ok) throw new Error('Video indirilemedi (' + response.status + ').');
      return response.blob();
    });
  }

  function downloadVideo(uri, token, onProgress) {
    if (token && token.cancelled) return Promise.reject(new Error('Video indirme iptal edildi.'));
    if (!uri) return Promise.reject(new Error('Video adresi boş geldi.'));
    var absolute = /^https?:\/\//.test(uri) ? uri : NATIVE + '/' + String(uri).replace(/^\/+/, '');
    var withKey = function (value) {
      return /([?&])key=/.test(value) ? value : value + (value.indexOf('?') === -1 ? '?' : '&') + 'key=' + encodeURIComponent(key());
    };
    var id = fileIdOf(absolute);
    if (!id) return downloadBinary(withKey(absolute));
    return waitFile(id, token, onProgress).then(function () {
      if (onProgress) onProgress('Video indiriliyor…');
      return downloadBinary(withKey(NATIVE + '/files/' + encodeURIComponent(id) + ':download?alt=media'));
    });
  }

  function base64Blob(text) {
    var binary = atob(text);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: 'video/mp4' });
  }

  function posterFor(blob) {
    return new Promise(function (resolve) {
      var url = '';
      try { url = URL.createObjectURL(blob); } catch (e) { resolve(''); return; }
      var video = document.createElement('video');
      var finished = false;
      function finish(value) {
        if (finished) return;
        finished = true;
        try { video.removeAttribute('src'); } catch (e) { /* yoksay */ }
        try { URL.revokeObjectURL(url); } catch (e) { /* yoksay */ }
        resolve(value || '');
      }
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.onloadeddata = function () {
        try { video.currentTime = Math.min(0.2, (video.duration || 1) / 3); }
        catch (e) { finish(''); }
      };
      video.onseeked = function () {
        try {
          var width = 480;
          var height = Math.max(1, Math.round(width * (video.videoHeight || 9) / (video.videoWidth || 16)));
          var canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(video, 0, 0, width, height);
          finish(canvas.toDataURL('image/jpeg', 0.72));
        } catch (e) { finish(''); }
      };
      video.onerror = function () { finish(''); };
      setTimeout(function () { finish(''); }, 6000);
      video.src = url;
    });
  }

  function attempt(model, prompt, options, token, onProgress) {
    if (onProgress) onProgress('Video isteği gönderiliyor • ' + model);
    var started = Date.now();
    return createInteraction(model, prompt, options).then(function (data) {
      if (token && token.cancelled) {
        var cancelError = new Error('Video üretimi iptal edildi.');
        cancelError.code = 'cancelled';
        throw cancelError;
      }
      if (data.status !== 'completed') {
        if (onProgress) onProgress('Sahne üretiliyor… 0 sn');
      }
      return pollInteraction(data, token, onProgress);
    }).then(function (finished) {
      var payload = extractVideo(finished);
      var elapsed = Math.max(0, Math.round((Date.now() - started) / 1000));
      if (payload.bytes) {
        if (onProgress) onProgress('Video işlendi (' + elapsed + ' sn); kaydediliyor…');
        return base64Blob(payload.bytes);
      }
      if (onProgress) onProgress('Video hazır (' + elapsed + ' sn); indiriliyor…');
      return downloadVideo(payload.uri, token, onProgress);
    }).then(function (blob) {
      if (!blob || !blob.size) throw new Error('Video dosyası boş geldi.');
      if (options.noSave) return { blob: blob, model: model };
      return posterFor(blob).then(function (poster) {
        return save(blob, {
          prompt: prompt, style: options.style, camera: options.camera, dimension: options.dimension, ratio: options.ratio,
          duration: options.duration, quality: options.quality, source: 'ai', model: model, poster: poster
        });
      });
    });
  }

  function copyOptions(base, extra) {
    var out = {};
    Object.keys(base || {}).forEach(function (key) { out[key] = base[key]; });
    Object.keys(extra || {}).forEach(function (key) { out[key] = extra[key]; });
    return out;
  }

  function loadClip(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var video = document.createElement('video');
      var done = false;
      function fail(message) {
        if (done) return;
        done = true;
        try { URL.revokeObjectURL(url); } catch (e) { /* yoksay */ }
        reject(new Error(message));
      }
      video.src = url;
      video.playsInline = true;
      video.preload = 'auto';
      video.muted = false;
      video.onloadedmetadata = function () {
        if (done) return;
        done = true;
        resolve({ video: video, url: url });
      };
      video.onerror = function () { fail('Bölüm videosu açılamadı.'); };
      setTimeout(function () { fail('Bölüm videosu zamanında yüklenmedi.'); }, 20000);
    });
  }

  function drawCover(ctx, w, h, video, clear) {
    if (clear !== false) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05060a';
      ctx.fillRect(0, 0, w, h);
    }
    if (!video || !video.videoWidth) return;
    var scale = Math.max(w / video.videoWidth, h / video.videoHeight);
    var dw = video.videoWidth * scale;
    var dh = video.videoHeight * scale;
    try { ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh); } catch (e) { /* kare hazır değil */ }
  }

  /* Uzun filmler 15'er saniyelik Omni bölümlerinden gerçek zamanlı olarak
     tek bir kare akışına yeniden kaydedilir; blob birleştirme kullanılmaz. */
  function stitchClips(clips, options, token) {
    options = options || {};
    var q = RENDER_QUALITY[options.quality] || RENDER_QUALITY['720p'];
    var size = options.ratio === '9:16' ? [Math.round(q.width * 9 / 16), q.width]
      : options.ratio === '1:1' ? [q.height, q.height] : [q.width, q.height];
    var w = size[0], h = size[1];
    var total = Math.max(3, Number(options.duration) || 240);
    var canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext('2d');
    var stream = canvas.captureStream(q.fps);
    var AC = window.AudioContext || window.webkitAudioContext;
    var ac = null;
    var dest = null;
    if (AC) {
      try {
        ac = new AC();
        if (ac.state === 'suspended') ac.resume();
        dest = ac.createMediaStreamDestination();
        dest.stream.getAudioTracks().forEach(function (track) { stream.addTrack(track); });
      } catch (e) { ac = null; dest = null; }
    }
    var mime = pickMime(stream.getAudioTracks().length > 0);
    var recorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: q.bitrate } : { videoBitsPerSecond: q.bitrate });
    } catch (error) {
      if (ac) ac.close();
      return Promise.reject(new Error('Film kaydı başlatılamadı.'));
    }
    var chunks = [];
    var finished = false;
    var aborted = false;
    var startAt = 0;
    var videos = [];
    var loading = {};
    var FADE = 0.35;

    function finish() {
      if (finished) return;
      finished = true;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    function release(record) {
      if (!record) return;
      try { record.video.pause(); } catch (e) { /* yoksay */ }
      try { record.video.removeAttribute('src'); record.video.load(); } catch (e) { /* yoksay */ }
      try { URL.revokeObjectURL(record.url); } catch (e) { /* yoksay */ }
    }
    function loadAt(index) {
      if (index < 0 || index >= clips.length) return null;
      if (videos[index]) return videos[index];
      if (loading[index]) return null;
      loading[index] = true;
      loadClip(clips[index].blob).then(function (record) {
        videos[index] = record;
        loading[index] = false;
      }).catch(function () {
        videos[index] = null;
        loading[index] = false;
      });
      return null;
    }

    return new Promise(function (resolve, reject) {
      recorder.ondataavailable = function (event) { if (event.data && event.data.size) chunks.push(event.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (track) { track.stop(); });
        videos.forEach(release);
        videos = [];
        if (ac) ac.close();
        if (aborted) {
          var stop = new Error('Film kaydı durduruldu.');
          stop.code = 'cancelled';
          reject(stop);
          return;
        }
        var type = (recorder.mimeType || mime || 'video/webm').split(';')[0];
        var blob = new Blob(chunks, { type: type });
        if (!blob.size) { reject(new Error('Film kaydı boş çıktı.')); return; }
        resolve(blob);
      };
      if (token) {
        var watch = setInterval(function () {
          if (token.cancelled) { clearInterval(watch); aborted = true; finish(); }
          else if (finished) clearInterval(watch);
        }, 250);
      }
      drawCover(ctx, w, h, null);
      recorder.start(250);
      startAt = performance.now();
      loadAt(0);
      loadAt(1);

      var index = -1;
      var current = null;
      var previous = null;
      var previousGain = null;
      var previousIndex = -1;
      var switchAt = 0;

      function releasePrevious() {
        if (previous) {
          release(previous);
          if (previousIndex >= 0) videos[previousIndex] = null;
          previous = null;
          previousIndex = -1;
        }
        if (previousGain && ac) {
          try { previousGain.disconnect(); } catch (e) { /* yoksay */ }
          previousGain = null;
        }
      }
      function step() {
        if (finished) return;
        var elapsed = (performance.now() - startAt) / 1000;
        if (elapsed >= total) {
          drawCover(ctx, w, h, current && current.video.readyState >= 2 ? current.video : null);
          if (options.onProgress) options.onProgress('Son kare yazılıyor…');
          setTimeout(finish, 220);
          return;
        }
        var target = 0;
        var cursor = 0;
        for (var i = 0; i < clips.length; i++) {
          var len = Math.min(clips[i].seconds || 15, total - cursor);
          if (elapsed < cursor + len) { target = i; break; }
          cursor += len;
          target = i + 1;
        }
        if (target !== index) {
          releasePrevious();
          previous = current;
          previousGain = current && current.gain ? current.gain : null;
          previousIndex = index;
          switchAt = elapsed;
          if (previousGain) { try { previousGain.gain.value = 0; } catch (e) { /* yoksay */ } }
          current = null;
          index = target;
          loadAt(index + 1);
        }
        var record = loadAt(index);
        if (record && !current) {
          var gain = null;
          if (ac && dest) {
            try {
              var source = ac.createMediaElementSource(record.video);
              gain = ac.createGain();
              gain.gain.value = 1;
              source.connect(gain);
              gain.connect(dest);
            } catch (e) { gain = null; }
          }
          record.gain = gain;
          record.video.muted = !ac;
          record.video.currentTime = 0;
          var play = record.video.play();
          if (play && play.catch) play.catch(function () { record.video.muted = true; record.video.play().catch(function () {}); });
          current = record;
        }
        var alpha = previous ? Math.min(1, Math.max(0, (elapsed - switchAt) / FADE)) : 1;
        drawCover(ctx, w, h, current && current.video.readyState >= 2 ? current.video : null);
        if (previous && alpha < 1 && previous.video.readyState >= 2) {
          ctx.save();
          ctx.globalAlpha = 1 - alpha;
          drawCover(ctx, w, h, previous.video, false);
          ctx.restore();
        }
        if (previous && alpha >= 1) releasePrevious();
        var m = Math.min(w, h);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(0, h - m * 0.1, w, m * 0.1);
        ctx.fillStyle = '#fff';
        ctx.font = '700 ' + Math.round(m * 0.032) + 'px system-ui, "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Gemini Omni · Bölüm ' + Math.max(1, index + 1) + '/' + clips.length, m * 0.02, h - m * 0.035);
        ctx.restore();
        drawOptionalLogo(ctx, w, h, options);
        ctx.save();
        ctx.fillStyle = 'rgba(46,230,214,.95)';
        ctx.fillRect(0, h - 3, w * Math.min(1, elapsed / total), 3);
        ctx.restore();
        if (options.onProgress) options.onProgress('Film kaydediliyor… %' + Math.round((elapsed / total) * 100) + ' (bölüm ' + Math.max(1, index + 1) + '/' + clips.length + ')');
        setTimeout(step, 1000 / q.fps);
      }
      step();
    });
  }

  function generateAI(options) {
    options = options || {};
    var prompt = String(options.prompt || '').trim();
    if (!prompt) return Promise.reject(new Error('Video için bir sahne istemi yaz.'));
    var total = Math.max(3, Math.min(MAX_TOTAL, Math.round(Number(options.duration) || 4)));
    var token = { cancelled: false };
    var lastError = null;

    function tryModel(index, currentOptions) {
      if (index >= MODELS.length) {
        throw lastError || new Error('Bu anahtar video modeli döndürmedi.');
      }
      var model = MODELS[index];
      return attempt(model, prompt, currentOptions, token, currentOptions.onProgress).catch(function (error) {
        if (token.cancelled) throw error;
        if (error.code === 'quota' || error.code === 'permission' || error.code === 'auth' || error.code === 'cancelled' || error.code === 'timeout') throw error;
        lastError = error;
        if (currentOptions.onProgress) currentOptions.onProgress(model + ' olmadı; sıradaki model deneniyor…');
        return tryModel(index + 1, currentOptions);
      });
    }

    var task;
    if (total <= MAX_CLIP) {
      task = tryModel(0, copyOptions(options, { duration: total }));
    } else {
      var count = Math.ceil(total / MAX_CLIP);
      var per = Math.ceil(total / count);
      var clips = [];
      function next(index) {
        if (index >= count) {
          if (options.onProgress) options.onProgress('Bölümler hazır; film gerçek zamanlı kaydediliyor…');
          return stitchClips(clips, copyOptions(options, { duration: total }), token).then(function (blob) {
            return posterFor(blob).then(function (poster) {
              return save(blob, {
                prompt: prompt, style: options.style, camera: options.camera, dimension: options.dimension, ratio: options.ratio,
                duration: total, quality: options.quality, source: 'ai', model: 'Gemini Omni · ' + count + ' bölüm', poster: poster
              });
            });
          });
        }
        var segment = Math.min(per, total - index * per);
        if (segment < 3) segment = 3;
        var chapter = 'Bölüm ' + (index + 1) + '/' + count + ': ' + prompt;
        var segmentOptions = copyOptions(options, {
          duration: segment,
          noSave: true,
          avoid: (options.avoid ? String(options.avoid) + '; ' : '') + chapter + ', aynı karakter ve mekân, önceki bölümün hikâyesini sürdür',
          onProgress: function (text) {
            if (options.onProgress) options.onProgress('Bölüm ' + (index + 1) + '/' + count + ' · ' + text);
          }
        });
        if (options.onProgress) options.onProgress('Bölüm ' + (index + 1) + '/' + count + ' (' + segment + ' sn) üretiliyor…');
        return tryModel(0, segmentOptions).then(function (clip) {
          clip.seconds = segment;
          clips.push(clip);
          return next(index + 1);
        });
      }
      task = next(0);
    }
    task.cancel = function () { token.cancelled = true; };
    return task;
  }

  function seeded(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () {
      h += 0x6d2b79f5;
      var t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickMime(withAudio) {
    var candidates = withAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < candidates.length; i++) {
      try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(candidates[i])) return candidates[i]; } catch (e) { /* yoksay */ }
    }
    return '';
  }

  var AUDIO_STYLES = {
    anime:     { bpm: 108, root: 261.63, scale: [0, 2, 4, 7, 9, 12], wave: 'triangle', bass: 'sine',       pad: 0.05,  drums: 'soft' },
    minecraft: { bpm: 92,  root: 196,    scale: [0, 2, 4, 7, 9, 12], wave: 'square',   bass: 'triangle',   pad: 0.04,  drums: 'tick' },
    battle:    { bpm: 144, root: 110,    scale: [0, 3, 5, 7, 10, 12], wave: 'sawtooth', bass: 'sawtooth',  pad: 0.03,  drums: 'heavy' },
    cinematic: { bpm: 72,  root: 130.81, scale: [0, 4, 7, 11, 12, 14], wave: 'sawtooth', bass: 'sine',     pad: 0.07,  drums: 'cinema' },
    neon:      { bpm: 124, root: 130.81, scale: [0, 3, 7, 10, 12, 15], wave: 'square',   bass: 'sawtooth', pad: 0.05,  drums: 'club' },
    trailer:   { bpm: 90,  root: 65.41,  scale: [0, 5, 7, 12, 17, 19], wave: 'sawtooth', bass: 'sine',     pad: 0.06,  drums: 'trailer' },
    cartoon:   { bpm: 132, root: 261.63, scale: [0, 2, 4, 7, 9, 11],  wave: 'square',   bass: 'triangle',  pad: 0.04,  drums: 'bounce' },
    noir:      { bpm: 76,  root: 98,     scale: [0, 3, 5, 6, 7, 10],  wave: 'triangle', bass: 'sine',      pad: 0.05,  drums: 'brush' }
  };

  function makeSoundtrack(duration, styleKey, rand) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var conf = AUDIO_STYLES[styleKey] || AUDIO_STYLES.cinematic;
    var ctx, dest, master, noiseBuffer;
    try {
      ctx = new AC();
      dest = ctx.createMediaStreamDestination();
      master = ctx.createGain();
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 16; comp.ratio.value = 3.4;
      comp.attack.value = 0.006; comp.release.value = 0.22;
      master.connect(comp); comp.connect(dest);
      var len = Math.floor(ctx.sampleRate);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { return null; }
    var now = ctx.currentTime + 0.06;
    var end = now + duration;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.85, now + 0.35);
    master.gain.setValueAtTime(0.85, Math.max(now + 0.4, end - 0.4));
    master.gain.exponentialRampToValueAtTime(0.0001, end);

    function tone(freq, at, lenSec, wave, peak, cutoff) {
      if (at >= end || lenSec <= 0) return;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = wave || conf.wave;
      osc.frequency.setValueAtTime(freq, at);
      if (cutoff) {
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = cutoff; filter.Q.value = 0.7;
        osc.connect(filter); filter.connect(gain);
      } else {
        osc.connect(gain);
      }
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0003, peak), at + Math.min(0.05, lenSec * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, at + lenSec);
      gain.connect(master);
      osc.start(at); osc.stop(Math.min(end, at + lenSec + 0.03));
    }

    function noise(at, lenSec, peak, filterType, freq, q) {
      if (at >= end) return;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = ctx.createBiquadFilter();
      filter.type = filterType || 'highpass'; filter.frequency.value = freq || 1200; filter.Q.value = q || 0.8;
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(peak, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + lenSec);
      src.connect(filter); filter.connect(gain); gain.connect(master);
      src.start(at); src.stop(Math.min(end, at + lenSec + 0.02));
    }

    function kick(at, peak) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, at);
      osc.frequency.exponentialRampToValueAtTime(44, at + 0.13);
      gain.gain.setValueAtTime(peak, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
      osc.connect(gain); gain.connect(master);
      osc.start(at); osc.stop(Math.min(end, at + 0.26));
    }

    function noteAt(step) {
      var octave = Math.floor(step / conf.scale.length);
      return conf.root * Math.pow(2, (conf.scale[step % conf.scale.length] + octave * 12) / 12);
    }

    var beat = 60 / conf.bpm;
    var steps = Math.ceil(duration / beat) + 1;
    tone(conf.root / 2, now, duration, conf.bass, 0.11, 320);
    tone(conf.root * 1.5, now, duration * 0.98, 'sine', conf.pad, 900);

    for (var s = 0; s < steps; s++) {
      var at = now + s * beat;
      if (at >= end) break;
      var accent = rand() > 0.55;
      if (conf.drums === 'heavy' || conf.drums === 'trailer') {
        if (s % 2 === 0) kick(at, 0.5);
        if (s % 4 === 2) noise(at, 0.16, 0.22, 'bandpass', 1900, 0.9);
        if (s % 8 === 4) noise(at, 0.5, 0.25, 'lowpass', 400, 0.6);
      } else if (conf.drums === 'cinema') {
        if (s % 4 === 0) kick(at, 0.34);
        if (s % 8 === 3) noise(at, 0.7, 0.16, 'lowpass', 700, 0.5);
      } else if (conf.drums === 'club') {
        if (s % 2 === 0) kick(at, 0.42);
        if (s % 2 === 1) noise(at, 0.06, 0.13, 'highpass', 6200, 0.9);
        if (s % 4 === 2) noise(at, 0.12, 0.15, 'bandpass', 2400, 1.1);
      } else if (conf.drums === 'bounce') {
        if (s % 2 === 0) kick(at, 0.34);
        if (s % 4 === 1) noise(at, 0.05, 0.16, 'bandpass', 3400, 1.4);
        if (s % 4 === 3) noise(at, 0.08, 0.1, 'bandpass', 2000, 1.2);
      } else if (conf.drums === 'brush') {
        if (s % 2 === 1) noise(at, 0.2, 0.08, 'bandpass', 5200, 0.7);
        if (s % 4 === 0) kick(at, 0.16);
      } else if (conf.drums === 'tick') {
        if (s % 2 === 0) noise(at, 0.04, 0.08, 'highpass', 4800, 1);
      } else {
        if (s % 4 === 0) kick(at, 0.18);
      }
      if (s % 2 === 0 || conf.drums === 'club' || conf.drums === 'heavy') {
        var melodyStep = (s + Math.floor(rand() * 2)) % 8;
        var freq = noteAt(melodyStep);
        var peak = conf.drums === 'trailer' ? 0.05 : (accent ? 0.13 : 0.09);
        tone(freq, at, conf.drums === 'brush' ? beat * 0.9 : beat * 0.55, conf.wave, peak, conf.drums === 'cinema' ? 1500 : 2600);
      }
      if (conf.drums === 'trailer' && s % 8 === 0) {
        tone(conf.root, at, beat * 7.2, 'sawtooth', 0.16, 260);
        tone(conf.root * 1.5, at, beat * 7.2, 'sawtooth', 0.09, 340);
      }
      if (conf.drums === 'cinema' && s % 16 === 0) {
        tone(conf.root * 2, at, beat * 15, 'sine', 0.05, 1800);
      }
    }
    try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) { /* yoksay */ }
    return {
      stream: dest.stream,
      close: function () { try { ctx.close(); } catch (e) { /* yoksay */ } }
    };
  }

  function canvasSize(ratio, quality) {
    var q = RENDER_QUALITY[quality] || RENDER_QUALITY['720p'];
    if (ratio === '9:16') return [Math.round(q.width * 9 / 16), q.width];
    if (ratio === '1:1') return [q.height, q.height];
    return [q.width, q.height];
  }

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function cameraTransform(ctx, w, h, t, duration, camera, rand) {
    var p = t / duration;
    if (camera === 'orbit') {
      ctx.translate(w / 2, h / 2);
      ctx.translate(Math.sin(t * 0.8) * w * 0.03, Math.cos(t * 0.6) * h * 0.015);
      ctx.scale(1.07 + Math.sin(t * 0.5) * 0.02, 1.07 + Math.sin(t * 0.5) * 0.02);
      ctx.translate(-w / 2, -h / 2);
    } else if (camera === 'dolly') {
      var zoom = 1 + ease(p) * 0.26;
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);
    } else if (camera === 'aerial') {
      ctx.translate(0, -ease(p) * h * 0.14);
      ctx.scale(1.16, 1.16);
    } else if (camera === 'handheld') {
      ctx.translate((rand() - 0.5) * 9, (rand() - 0.5) * 7);
      ctx.rotate((rand() - 0.5) * 0.006);
    }
  }

  function drawAnime(ctx, w, h, t, palette, rand) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#14082b');
    sky.addColorStop(0.55, '#7e22ce');
    sky.addColorStop(1, '#fda4af');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    var sunY = h * 0.42;
    var sun = ctx.createRadialGradient(w * 0.72, sunY, 0, w * 0.72, sunY, w * 0.24);
    sun.addColorStop(0, 'rgba(254,240,138,0.95)');
    sun.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(24,8,48,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.22, h * 0.5);
    ctx.lineTo(w * 0.42, h * 0.7);
    ctx.lineTo(w * 0.64, h * 0.46);
    ctx.lineTo(w, h * 0.74);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (var i = 0; i < 16; i++) {
      var y = ((i * 61 + t * 340) % (h * 0.7));
      ctx.globalAlpha = 0.05 + (i % 3) * 0.04;
      ctx.lineWidth = 1 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(i % 2 ? 0 : w, y);
      ctx.lineTo(i % 2 ? w * 0.5 : w * 0.5, y + 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (var p = 0; p < 26; p++) {
      var px = (rand() * w + t * (18 + p * 2)) % (w + 40) - 20;
      var py = (rand() * h + t * (30 + (p % 5) * 12)) % (h + 30) - 15;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * (0.8 + (p % 4) * 0.3) + p);
      ctx.fillStyle = 'rgba(255,214,232,0.75)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    var cx = w * 0.36;
    var cy = h * 0.78;
    ctx.fillStyle = 'rgba(10,4,22,0.95)';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.2, h * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.045, cy + h * 0.08);
    ctx.lineTo(cx - w * 0.012, cy - h * 0.13);
    ctx.lineTo(cx + w * 0.02, cy - h * 0.13);
    ctx.lineTo(cx + w * 0.05, cy + h * 0.08);
    ctx.fill();
    var swing = Math.sin(t * 2.2) * 0.5;
    ctx.strokeStyle = 'rgba(254,240,138,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.02, cy - h * 0.1);
    ctx.lineTo(cx + w * 0.16, cy - h * 0.2 + swing * h * 0.05);
    ctx.stroke();
  }

  function drawBlocks(ctx, w, h, t, palette, rand) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (var c = 0; c < 4; c++) {
      var cx = ((c * 340 + t * 26) % (w + 260)) - 130;
      var cy = h * (0.14 + (c % 3) * 0.08);
      ctx.fillRect(cx, cy, 120, 26);
      ctx.fillRect(cx + 30, cy - 18, 70, 18);
    }
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    var tsize = w / 12;
    for (var row = 0; row < 5; row++) {
      for (var col = -1; col < 13; col++) {
        var bx = col * tsize + ((row % 2) * tsize) / 2;
        var by = h * 0.62 + row * tsize * 0.42;
        ctx.fillStyle = row === 0 ? '#22c55e' : '#166534';
        ctx.fillRect(bx, by, tsize - 2, tsize * 0.42);
        if (row === 0) {
          ctx.fillStyle = 'rgba(134,239,172,0.55)';
          ctx.fillRect(bx + 4, by + 4, tsize * 0.22, 4);
        }
      }
    }
    function cube(x, y, size, rot, colorTop, colorFront, colorSide) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = colorTop;
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.5);
      ctx.lineTo(size * 0.5, -size * 0.28);
      ctx.lineTo(0, -size * 0.06);
      ctx.lineTo(-size * 0.5, -size * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = colorFront;
      ctx.fillRect(-size * 0.5, -size * 0.06, size * 0.5, size * 0.5);
      ctx.fillStyle = colorSide;
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.06);
      ctx.lineTo(size * 0.5, -size * 0.28);
      ctx.lineTo(size * 0.5, size * 0.22);
      ctx.lineTo(0, size * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (var i = 0; i < 6; i++) {
      var bob = Math.sin(t * 1.6 + i * 1.7) * h * 0.03;
      cube(w * (0.12 + i * 0.15), h * (0.42 + (i % 3) * 0.05) + bob, w * 0.06, Math.sin(t + i) * 0.4, '#86efac', '#4ade80', '#16a34a');
    }
    var wx = w * 0.5 + Math.sin(t * 0.9) * w * 0.12;
    var wy = h * 0.74;
    ctx.fillStyle = '#f97316';
    ctx.fillRect(wx - 9, wy - 26, 18, 26);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(wx - 7, wy - 50, 14, 14);
    ctx.fillStyle = '#111827';
    ctx.fillRect(wx - 4, wy - 45, 3, 3);
  }

  function drawBattle(ctx, w, h, t, palette, rand) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#12070a');
    bg.addColorStop(0.7, '#3b0d12');
    bg.addColorStop(1, '#0b0507');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    var pulse = Math.sin(t * 3) * 0.5 + 0.5;
    var glow = ctx.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w * 0.4);
    glow.addColorStop(0, 'rgba(245,158,11,' + (0.18 + pulse * 0.16) + ')');
    glow.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0b0507';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    for (var s = 0; s < 12; s++) {
      var sy = h * 0.2 + ((s * 47 + t * 260) % (h * 0.55));
      ctx.fillStyle = 'rgba(248,250,252,' + (0.04 + (s % 3) * 0.03) + ')';
      ctx.fillRect(0, sy, w, 2);
    }
    var phase = (t % 2.4) / 2.4;
    var lunge = Math.sin(phase * Math.PI);
    function fighter(x, facing, color) {
      ctx.save();
      ctx.translate(x, h * 0.7);
      ctx.scale(facing, 1);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -h * 0.2, h * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-w * 0.018, -h * 0.17, w * 0.036, h * 0.14);
      ctx.fillRect(-w * 0.045, -h * 0.16, w * 0.028, h * 0.05);
      ctx.fillRect(w * 0.012, -h * 0.16, w * 0.028, h * 0.05);
      ctx.fillRect(-w * 0.02, -h * 0.04, w * 0.014, h * 0.1);
      ctx.fillRect(w * 0.008, -h * 0.04, w * 0.014, h * 0.1);
      ctx.strokeStyle = 'rgba(245,158,11,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.03, -h * 0.14);
      ctx.lineTo(w * 0.11, -h * 0.2);
      ctx.stroke();
      ctx.restore();
    }
    fighter(w * (0.34 + lunge * 0.05), 1, '#0b0507');
    fighter(w * (0.66 - lunge * 0.05), -1, '#0b0507');
    if (phase > 0.42 && phase < 0.58) {
      var f = 1 - Math.abs(phase - 0.5) / 0.08;
      ctx.save();
      ctx.translate(w / 2, h * 0.58);
      ctx.strokeStyle = 'rgba(255,240,190,' + f + ')';
      ctx.lineWidth = 5;
      for (var r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.arc(0, 0, (0.04 + r * 0.06) * w * (0.6 + f), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,' + (f * 0.85) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.035 * f, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (var d = 0; d < 18; d++) {
      ctx.fillStyle = 'rgba(248,250,252,' + (0.1 + rand() * 0.2) + ')';
      ctx.fillRect(rand() * w, h * 0.7 + rand() * h * 0.2, 2, 2);
    }
  }

  function drawCinematic(ctx, w, h, t, palette, rand) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1220');
    sky.addColorStop(0.5, '#334155');
    sky.addColorStop(0.75, '#f59e0b');
    sky.addColorStop(1, '#1f2937');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (var layer = 0; layer < 3; layer++) {
      var base = h * (0.6 + layer * 0.08);
      ctx.fillStyle = 'rgba(15,23,42,' + (0.55 + layer * 0.15) + ')';
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (var x = 0; x <= w; x += w / 8) {
        var peak = base - h * (0.08 + rand() * 0.16);
        ctx.lineTo(x + w / 16, peak);
        ctx.lineTo(x + w / 8, base);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (var f = 0; f < 4; f++) {
      ctx.fillRect(0, h * (0.55 + f * 0.06) + Math.sin(t * 0.6 + f) * 8, w, 14);
    }
    var flare = ctx.createRadialGradient(w * 0.68, h * 0.42, 0, w * 0.68, h * 0.42, w * 0.3);
    flare.addColorStop(0, 'rgba(251,191,36,0.35)');
    flare.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h * 0.075);
    ctx.fillRect(0, h * 0.925, w, h * 0.075);
  }

  function drawNeon(ctx, w, h, t, palette, rand) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#07030f');
    sky.addColorStop(0.55, '#2a0a4a');
    sky.addColorStop(1, '#07030f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    var horizon = h * 0.58;
    var sun = ctx.createRadialGradient(w / 2, horizon, 0, w / 2, horizon, w * 0.3);
    sun.addColorStop(0, 'rgba(244,114,182,0.65)');
    sun.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(10,3,20,0.95)';
    for (var b = 0; b < 10; b++) {
      var bw = w * 0.07;
      var bh = h * (0.08 + ((b * 37) % 17) / 100);
      ctx.fillRect(b * w * 0.11, horizon - bh, bw, bh);
    }
    ctx.strokeStyle = 'rgba(34,211,238,0.45)';
    ctx.lineWidth = 1;
    for (var i = 0; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + (i - 6) * w * 0.02, horizon);
      ctx.lineTo(w / 2 + (i - 6) * w * 0.24, h);
      ctx.stroke();
    }
    for (var j = 0; j < 12; j++) {
      var k = ((j + (t * 0.6) % 1) / 12);
      var y = horizon + Math.pow(k, 2) * (h - horizon);
      ctx.globalAlpha = 0.15 + k * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (var s = 0; s < 8; s++) {
      var sx = ((s * 137 + t * 420) % (w + 160)) - 80;
      var sy = h * (0.15 + (s % 4) * 0.09);
      ctx.strokeStyle = s % 2 ? 'rgba(34,211,238,0.75)' : 'rgba(244,114,182,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 70, sy);
      ctx.stroke();
    }
  }

  function drawTrailer(ctx, w, h, t, palette, rand) {
    var bg = ctx.createRadialGradient(w / 2, h * 0.35, 0, w / 2, h * 0.35, w * 0.8);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(1, '#05060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h * 0.5);
    ctx.rotate(t * 0.15);
    for (var r = 0; r < 9; r++) {
      ctx.rotate(Math.PI * 2 / 9);
      var ray = ctx.createLinearGradient(0, 0, w * 0.6, 0);
      ray.addColorStop(0, 'rgba(251,191,36,0.16)');
      ray.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.62, -w * 0.09);
      ctx.lineTo(w * 0.62, w * 0.09);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    for (var p = 0; p < 50; p++) {
      var px = (rand() * w + t * 12) % w;
      var py = (rand() * h - t * (8 + p % 7 * 4) + h * 2) % h;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.2 + (p % 5) * 0.1) + ')';
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h * 0.07);
    ctx.fillRect(0, h * 0.93, w, h * 0.07);
  }

  function drawCartoon(ctx, w, h, t, palette, rand) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#fef3c7');
    sky.addColorStop(1, '#fdba74');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (var c = 0; c < 4; c++) {
      var cx = ((c * 300 + t * 40) % (w + 240)) - 120;
      var cy = h * (0.16 + (c % 2) * 0.1);
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.arc(cx + 38, cy - 10, 26, 0, Math.PI * 2);
      ctx.arc(cx + 70, cy, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(w * 0.25, h * 0.75, w * 0.45, h * 0.28, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(w * 0.78, h * 0.82, w * 0.4, h * 0.24, 0, Math.PI, 0);
    ctx.fill();
    var colors = ['#fb7185', '#60a5fa', '#fbbf24'];
    for (var b = 0; b < 3; b++) {
      var bounce = Math.abs(Math.sin(t * 2 + b * 1.4)) * h * 0.16;
      var bx = w * (0.35 + b * 0.15);
      var by = h * 0.72 - bounce;
      ctx.fillStyle = colors[b];
      ctx.beginPath();
      ctx.arc(bx, by, w * 0.045, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(bx - w * 0.014, by - w * 0.016, w * 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawNoir(ctx, w, h, t, palette, rand) {
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#111');
    bg.addColorStop(1, '#050505');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    var lampX = w * 0.72;
    var cone = ctx.createLinearGradient(lampX, h * 0.2, lampX, h);
    cone.addColorStop(0, 'rgba(255,255,255,0.22)');
    cone.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lampX - 8, h * 0.2);
    ctx.lineTo(lampX + 8, h * 0.2);
    ctx.lineTo(lampX + w * 0.2, h);
    ctx.lineTo(lampX - w * 0.2, h);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(w * 0.32, h * 0.62, w * 0.12, h * 0.3);
    ctx.beginPath();
    ctx.arc(w * 0.38, h * 0.58, w * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    for (var r = 0; r < 70; r++) {
      var rx = (rand() * w + t * 30) % w;
      var ry = (rand() * h + t * 620) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3, ry + 16);
      ctx.stroke();
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, h * 0.93, w, h * 0.07);
  }

  var SCENES = {
    anime: drawAnime,
    minecraft: drawBlocks,
    battle: drawBattle,
    cinematic: drawCinematic,
    neon: drawNeon,
    trailer: drawTrailer,
    cartoon: drawCartoon,
    noir: drawNoir
  };

  function drawFrame(ctx, w, h, t, duration, options, rand, palette) {
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    cameraTransform(ctx, w, h, t, duration, options.camera, rand);
    var scene = SCENES[options.style] || SCENES.cinematic;
    scene(ctx, w, h, t, palette, rand);
    ctx.restore();
    drawOverlay(ctx, w, h, t, duration, options);
  }

  function drawOptionalLogo(ctx, w, h, options) {
    if (!options.addLogo) return;
    var text = String(options.logoText || 'XSX AI').replace(/[\r\n]/g, ' ').trim().slice(0, 40) || 'XSX AI';
    var m = Math.min(w, h);
    var pad = Math.round(m * 0.03);
    var fontSize = Math.max(12, Math.round(m * 0.026));
    var boxH = Math.round(fontSize * 1.8);
    ctx.save();
    ctx.font = '800 ' + fontSize + 'px "Segoe UI", system-ui, sans-serif';
    var boxW = Math.round(ctx.measureText(text).width + fontSize * 1.4);
    var position = String(options.logoPosition || 'top-right');
    var x = position.indexOf('left') !== -1 ? pad : w - pad - boxW;
    var y = position.indexOf('bottom') !== -1 ? h - pad - boxH : pad;
    ctx.fillStyle = 'rgba(5,6,10,.62)';
    ctx.fillRect(x, y, boxW, boxH);
    ctx.fillStyle = 'rgba(255,255,255,.96)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + fontSize * 0.7, y + boxH / 2);
    ctx.restore();
  }

  function drawOverlay(ctx, w, h, t, duration, options) {
    var dimLabel = options.dimension === '4d' ? '4D SAHNE' : (options.dimension === '3d' ? '3D SAHNE' : 'YEREL ANİMASYON');
    var shade = ctx.createLinearGradient(0, h * 0.7, 0, h);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, h * 0.7, w, h * 0.3);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 ' + Math.round(Math.min(w, h) * 0.038) + 'px "Segoe UI", system-ui, sans-serif';
    var text = String(options.prompt || 'XSX AI sahnesi');
    if (text.length > 74) text = text.slice(0, 71) + '…';
    ctx.fillText(text, w * 0.06, h - Math.round(h * 0.11));
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '600 ' + Math.round(Math.min(w, h) * 0.021) + 'px "Cascadia Code", Consolas, monospace';
    ctx.fillText(dimLabel + ' • AI DEĞİL • ' + duration + ' SN', w * 0.06, h - Math.round(h * 0.055));
    var progress = Math.min(1, t / duration);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, h - 4, w, 4);
    ctx.fillStyle = 'rgba(46,230,214,0.9)';
    ctx.fillRect(0, h - 4, w * progress, 4);
    drawOptionalLogo(ctx, w, h, options);
  }

  function generateLocal(options) {
    options = options || {};
    var prompt = String(options.prompt || '').trim() || 'XSX AI yerel animasyon';
    var ratio = options.ratio || '16:9';
    var duration = Math.max(3, Math.min(15, Math.round(Number(options.duration) || 4)));
    var dimension = DIMENSIONS[options.dimension] ? options.dimension : '2d';
    var renderQuality = RENDER_QUALITY[options.quality] || RENDER_QUALITY['720p'];
    var dims = canvasSize(ratio, options.quality);
    var palette = PALETTES[options.style] || PALETTES.cinematic;
    var rand = seeded(prompt + '|' + ratio + '|' + (options.style || '') + '|' + duration);
    var soundOn = options.sound !== false;

    return new Promise(function (resolve, reject) {
      if (typeof window.MediaRecorder !== 'function') {
        reject(new Error('Bu ortam video kaydı (MediaRecorder) desteklemiyor. Yerel animasyon için Chrome/Electron kullan.'));
        return;
      }
      var mime = pickMime(soundOn);
      if (!mime) {
        reject(new Error('Bu ortam video kaydını desteklemiyor.'));
        return;
      }
      var canvas = document.createElement('canvas');
      canvas.width = dims[0];
      canvas.height = dims[1];
      var ctx = canvas.getContext('2d');
      var stream;
      var canvasStream;
      var sound = null;
      var engine = null;
      var recorder;
      var chunks = [];
      if (dimension !== '2d') {
        if (!window.THREE || !XSX.video3d) {
          reject(new Error('3D motoru bu ortamda yüklenemedi. 2D boyutuyla tekrar dene.'));
          return;
        }
        try {
          engine = XSX.video3d.create(canvas, {
            style: options.style || 'cinematic',
            camera: options.camera || 'auto',
            dimension: dimension,
            duration: duration,
            palette: palette,
            rand: seeded(prompt + '|' + dimension + '|' + (options.style || '') + '|' + duration)
          });
        } catch (error) {
          reject(new Error('3D sahne başlatılamadı: ' + (error.message || 'WebGL kullanılamıyor') + '. 2D boyutuyla tekrar dene.'));
          return;
        }
      }
      try {
        canvasStream = canvas.captureStream(renderQuality.fps);
        stream = new MediaStream(canvasStream.getVideoTracks());
        if (soundOn) {
          sound = makeSoundtrack(duration, options.style, seeded(prompt + '|audio|' + (options.style || '') + '|' + duration));
          if (sound) sound.stream.getAudioTracks().forEach(function (track) { stream.addTrack(track); });
        }
        recorder = new MediaRecorder(stream, {
          mimeType: mime,
          videoBitsPerSecond: renderQuality.bitrate,
          audioBitsPerSecond: sound ? 96000 : undefined
        });
      } catch (error) {
        if (sound) sound.close();
        if (engine) engine.dispose();
        reject(new Error('Video kaydı başlatılamadı: ' + (error.message || 'bilinmeyen hata')));
        return;
      }
      var finished = false;
      var stopTimer = 0;
      function cleanup() {
        if (stopTimer) { clearTimeout(stopTimer); stopTimer = 0; }
        try { stream.getTracks().forEach(function (track) { track.stop(); }); } catch (e) { /* yoksay */ }
        if (sound) sound.close();
        if (engine) { try { engine.dispose(); } catch (e) { /* yoksay */ } }
        try { if (XSX.robot && XSX.robot.resume) XSX.robot.resume(); } catch (e) { /* yoksay */ }
      }
      recorder.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.onerror = function (event) {
        if (finished) return;
        finished = true;
        cleanup();
        reject(new Error('Video kaydı hatası: ' + ((event && event.error && event.error.message) || 'bilinmeyen')));
      };
      recorder.onstop = function () {
        if (finished) return;
        finished = true;
        cleanup();
        var blob = new Blob(chunks, { type: mime.indexOf('mp4') !== -1 ? 'video/mp4' : 'video/webm' });
        if (!blob.size) { reject(new Error('Yerel animasyon boş çıktı verdi.')); return; }
        var poster = '';
        try { poster = canvas.toDataURL('image/jpeg', 0.72); } catch (e) { poster = ''; }
        save(blob, {
          prompt: prompt, style: options.style, camera: options.camera, dimension: dimension, ratio: ratio,
          duration: duration, quality: options.quality || '720p', source: 'local',
          model: dimension === '2d' ? 'yerel-animasyon' : 'yerel-' + dimension + '-animasyon', poster: poster
        }).then(resolve, reject);
      };
      var start = 0;
      function frame(now) {
        if (finished) return;
        if (!start) start = now;
        var t = Math.min(duration, (now - start) / 1000);
        if (engine) {
          try {
            engine.draw(ctx, t);
          } catch (drawError) {
            if (!finished) {
              finished = true;
              try { recorder.stop(); } catch (e) { /* yoksay */ }
              cleanup();
              reject(new Error('3D kare çizilemedi: ' + (drawError.message || 'WebGL hatası')));
            }
            return;
          }
          drawOverlay(ctx, canvas.width, canvas.height, t, duration, {
            prompt: prompt, dimension: dimension,
            addLogo: !!options.addLogo, logoText: options.logoText, logoPosition: options.logoPosition
          });
        } else {
          drawFrame(ctx, canvas.width, canvas.height, t, duration, {
            prompt: prompt, style: options.style, camera: options.camera, dimension: dimension,
            addLogo: !!options.addLogo, logoText: options.logoText, logoPosition: options.logoPosition
          }, rand, palette);
        }
        if (t < duration + 0.18) {
          requestAnimationFrame(frame);
        } else {
          try { recorder.stop(); } catch (error) { /* onstop veya onerror yakalar */ }
        }
      }
      try {
        try { if (XSX.robot && XSX.robot.suspend) XSX.robot.suspend(); } catch (e) { /* yoksay */ }
        recorder.start(250);
        stopTimer = setTimeout(function () {
          if (finished) return;
          try { recorder.stop(); } catch (error) { /* onstop yakalar */ }
        }, (duration + 0.4) * 1000);
        requestAnimationFrame(frame);
      } catch (error) {
        finished = true;
        cleanup();
        reject(new Error('Video kaydı başlatılamadı: ' + (error.message || 'bilinmeyen hata')));
      }
    });
  }

  XSX.videos = {
    generateAI: generateAI,
    generateLocal: generateLocal,
    list: list,
    get: get,
    remove: remove,
    save: save,
    styles: STYLES,
    cameras: CAMERAS,
    dimensions: DIMENSIONS,
    MAX_CLIP: MAX_CLIP,
    MAX_TOTAL: MAX_TOTAL,
    RENDER_QUALITY: RENDER_QUALITY
  };
})(window.XSX = window.XSX || {});
