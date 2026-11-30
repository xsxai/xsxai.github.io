/* XSX AI 3.1 video motoru — seçili AI sağlayıcısı sahne planı yazar, konuşan karakter ve altyazıyla canvas/MediaRecorder videosu üretir */
(function () {
  'use strict';

  var S = window.XSXS;
  var MOTIFS = ['yildiz', 'dalga', 'parcacik', 'halka', 'izgara', 'sehir', 'dag', 'ates'];
  var CAMS = ['yakinlas', 'uzaklas', 'sola', 'saga', 'don', 'sabit'];
  var SIZES = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] };
  var QUALITY = {
    mobil: { label: 'Mobil 720p', width: 960, height: 540, square: 720, fps: 24, bitrate: 3500000 },
    sinema: { label: 'Sinema 1080p', width: 1280, height: 720, square: 960, fps: 30, bitrate: 6000000 },
    ultra: { label: 'Ultra 1080p', width: 1600, height: 900, square: 1080, fps: 30, bitrate: 9000000 }
  };
  var FPS = 30;

  function qualityOf(opts) { return QUALITY[opts && opts.quality] || QUALITY.sinema; }
  function sizeFor(ratio, opts) {
    var q = qualityOf(opts);
    if (ratio === '9:16') return [Math.round(q.width * 9 / 16), q.width];
    if (ratio === '1:1') return [q.square, q.square];
    return [q.width, q.height];
  }
  function sceneCount(seconds) {
    var s = Number(seconds) || 5;
    if (s >= 180) return 16;
    if (s >= 120) return 12;
    if (s >= 60) return 8;
    if (s >= 30) return 6;
    if (s >= 8) return 4;
    if (s >= 5) return 3;
    return 2;
  }
  var PALETTES = {
    yildiz: ['#05061a', '#2a1b6e', '#7fd6ff'],
    dalga: ['#031a2e', '#0b5f8a', '#7ff0e0'],
    parcacik: ['#0b0614', '#5b1a6e', '#ff5fa2'],
    halka: ['#07040f', '#3b0d5c', '#ffcc33'],
    izgara: ['#12001f', '#ff2d95', '#ffd23f'],
    sehir: ['#060a18', '#1d2a5c', '#00e5ff'],
    dag: ['#1a0f2e', '#ff7a59', '#ffd6a0'],
    ates: ['#140300', '#b3200b', '#ffb000']
  };
  var CUES = [
    [/uzay|yıldız|yildiz|galaksi|gezegen|roket|astronot|ay\b/, 'yildiz'],
    [/deniz|okyanus|dalga|nehir|göl|gol|yağmur|yagmur|su\b/, 'dalga'],
    [/şehir|sehir|neon|gece|siber|cyber|sokak|bina/, 'sehir'],
    [/dağ|dag|doğa|doga|orman|manzara|gün batımı|gun batimi|vadi/, 'dag'],
    [/ateş|ates|alev|yanardağ|yanardag|patlama|ejderha/, 'ates'],
    [/retro|80|synth|oyun|arcade|piksel/, 'izgara'],
    [/halka|portal|enerji|büyü|buyu|zaman/, 'halka']
  ];

  function supported() {
    return typeof window.MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }

  /* ---------- 3D/4D motoru (Three.js, ihtiyaç olunca yüklenir) ---------- */

  var ROOT = (function () {
    var src = document.currentScript && document.currentScript.src;
    return src ? new URL('../../', src).href : '../';
  })();
  var STYLE_OF = { yildiz: 'anime', dalga: 'cinematic', parcacik: 'trailer', halka: 'trailer', izgara: 'neon', sehir: 'neon', dag: 'cinematic', ates: 'battle' };
  var STYLE_CUES = [
    [/minecraft|blok|küp|kup|voxel/, 'minecraft'],
    [/çizgi film|cizgi film|cartoon|sevimli/, 'cartoon'],
    [/noir|siyah beyaz|dedektif/, 'noir'],
    [/anime|manga/, 'anime'],
    [/savaş|savas|kılıç|kilic|dövüş|dovus|ordu/, 'battle'],
    [/fragman|trailer/, 'trailer']
  ];
  var CAM_3D = { yakinlas: 'dolly', uzaklas: 'aerial', don: 'orbit', sola: 'orbit', saga: 'orbit', sabit: 'lock' };
  var engine3d = null;

  function can3d() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { s.remove(); reject(new Error('3D motoru yüklenemedi.')); };
      document.head.appendChild(s);
    });
  }

  function load3d() {
    if (window.THREE && window.XSX && window.XSX.video3d) return Promise.resolve();
    if (!engine3d) {
      engine3d = (window.THREE ? Promise.resolve() : loadScript(ROOT + 'vendor/three.min.js'))
        .then(function () { return window.XSX && window.XSX.video3d ? null : loadScript(ROOT + 'js/services/videoscene3d.js'); })
        .catch(function (error) { engine3d = null; throw error; });
    }
    return engine3d;
  }

  function lighten(hexColor, amount) {
    var n = parseInt(hexColor.slice(1), 16);
    var mix = function (v) { return Math.round(v + (255 - v) * amount); };
    return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return ('0' + mix(v).toString(16)).slice(-2); }).join('');
  }

  function style3d(prompt, P) {
    var t = String(prompt || '').toLocaleLowerCase('tr-TR');
    for (var i = 0; i < STYLE_CUES.length; i++) if (STYLE_CUES[i][0].test(t)) return STYLE_CUES[i][1];
    return STYLE_OF[P.sahneler[0].motif] || 'cinematic';
  }

  function pickMime(withAudio) {
    var list = withAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }

  /* ---------- sahne planı ---------- */

  function cueMotif(text) {
    var t = String(text || '').toLocaleLowerCase('tr-TR');
    for (var i = 0; i < CUES.length; i++) if (CUES[i][0].test(t)) return CUES[i][1];
    return 'parcacik';
  }

  function localPlan(prompt, count) {
    var motif = cueMotif(prompt);
    var words = String(prompt).replace(/\s+/g, ' ').trim();
    var title = words.length > 34 ? words.slice(0, 33).replace(/\s+\S*$/, '') + '…' : words;
    var base = [
      { metin: title, motif: motif, kamera: 'yakinlas' },
      { metin: '', motif: MOTIFS[(MOTIFS.indexOf(motif) + 3) % MOTIFS.length], kamera: 'sola' },
      { metin: 'XSX AI 3.1 Nova', motif: motif, kamera: 'uzaklas' },
      { metin: '', motif: 'halka', kamera: 'don' }
    ];
    var scenes = [];
    for (var i = 0; i < Math.max(2, count || 4); i++) {
      var source = base[i % base.length];
      var scene = { metin: source.metin, motif: source.motif, kamera: source.kamera };
      if (i >= base.length) {
        scene.metin = i % 2 === 0 ? 'Bölüm ' + (i + 1) + ' · ' + (title || 'XSX AI') : '';
        scene.motif = MOTIFS[(MOTIFS.indexOf(motif) + i) % MOTIFS.length];
        scene.kamera = CAMS[i % CAMS.length];
      }
      scenes.push(scene);
    }
    return { baslik: title || 'XSX AI', renkler: PALETTES[motif].slice(), sahneler: scenes };
  }

  function hex(value, fallback) { return /^#[0-9a-f]{6}$/i.test(String(value || '').trim()) ? String(value).trim() : fallback; }

  function clean(raw, prompt, count) {
    var base = localPlan(prompt, count);
    if (!raw || typeof raw !== 'object') return base;
    var colors = Array.isArray(raw.renkler) ? raw.renkler : [];
    var scenes = Array.isArray(raw.sahneler) ? raw.sahneler : [];
    var out = {
      baslik: String(raw.baslik || base.baslik).replace(/\s+/g, ' ').trim().slice(0, 40) || base.baslik,
      renkler: [0, 1, 2].map(function (i) { return hex(colors[i], base.renkler[i]); }),
      sahneler: []
    };
    for (var i = 0; i < count; i++) {
      var sc = scenes[i] || {};
      var fb = base.sahneler[i];
      out.sahneler.push({
        metin: String(sc.metin == null ? fb.metin : sc.metin).replace(/\s+/g, ' ').trim().slice(0, 60),
        motif: MOTIFS.indexOf(sc.motif) !== -1 ? sc.motif : fb.motif,
        kamera: CAMS.indexOf(sc.kamera) !== -1 ? sc.kamera : fb.kamera
      });
    }
    return out;
  }

  var PLAN_SYSTEM = 'Sen kısa video yönetmenisin. Kullanıcının isteğinden tarayıcıda çizilecek kısa bir animasyon için sahne planı yazarsın. ' +
    'Yalnızca JSON döndür: {"baslik": string (en fazla 40 karakter, Türkçe), "renkler": [3 adet #rrggbb: koyu arka plan, ana renk, vurgu], ' +
    '"sahneler": [{"metin": string (en fazla 50 karakter Türkçe altyazı, boş olabilir), "motif": "' + MOTIFS.join('|') + '", "kamera": "' + CAMS.join('|') + '"}]}. ' +
    'Motifler: yildiz=uzay/yıldız akışı, dalga=su/deniz, parcacik=parlayan parçacıklar, halka=enerji halkaları/portal, izgara=retro neon ızgara ve güneş, sehir=gece şehri silüeti, dag=dağ katmanları ve gün batımı, ates=alev ve kıvılcım. ' +
    'İsteğin ruhuna uyan motif, renk ve altyazıları seç; sahneler birbirini hikâye gibi izlesin.';

  async function plan(prompt, count, signal) {
    if (!S.hasKey()) return { plan: localPlan(prompt, count), source: 'yerel', note: 'Anahtar olmadığı için sahne planı yerel olarak çıkarıldı.' };
    try {
      var res = await S.generate({
        tier: 'v30', json: true, maxTokens: count > 8 ? 2600 : 700, temperature: 0.9, timeout: count > 8 ? 30000 : 15000, signal: signal,
        system: PLAN_SYSTEM,
        contents: [{ role: 'user', parts: [{ text: 'Video isteği: ' + prompt + '\nSahne sayısı: ' + count }] }]
      });
      var body = res.text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
      return { plan: clean(JSON.parse(body), prompt, count), source: 'ai', provider: res.provider || S.providerInfo().short, model: res.model };
    } catch (error) {
      if (error.aborted) throw error;
      var why = error instanceof SyntaxError ? 'plan okunamadı' : error.message;
      return { plan: localPlan(prompt, count), source: 'yerel', note: 'AI sahne planı yazamadı (' + why + '); yerel plan kullanıldı.' };
    }
  }

  /* ---------- çizim ---------- */

  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function hashOf(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function rgba(hexColor, a) {
    var n = parseInt(hexColor.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function makeField(seed) {
    var r = rng(seed);
    var pts = [];
    for (var i = 0; i < 260; i++) pts.push({ a: r(), b: r(), c: r(), d: r() });
    var ridges = [];
    for (var l = 0; l < 4; l++) {
      var row = [];
      for (var k = 0; k <= 24; k++) row.push(r());
      ridges.push(row);
    }
    var towers = [];
    for (var j = 0; j < 3; j++) {
      var layer = [];
      var x = -0.05;
      while (x < 1.6) { var w = 0.025 + r() * 0.06; layer.push({ x: x, w: w, h: 0.15 + r() * (0.25 + j * 0.15), s: r() }); x += w + 0.004; }
      towers.push(layer);
    }
    return { pts: pts, ridges: ridges, towers: towers };
  }

  var MOTIF_DRAW = {
    yildiz: function (ctx, w, h, c, t, F) {
      var cx = w / 2, cy = h / 2, max = Math.hypot(w, h) / 2;
      var neb = ctx.createRadialGradient(cx, cy, 0, cx, cy, max);
      neb.addColorStop(0, rgba(c[1], .55));
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);
      F.pts.forEach(function (p) {
        var z = (p.a + t * (0.12 + p.b * 0.25)) % 1;
        var r = z * z * max * 1.2;
        var ang = p.c * Math.PI * 2;
        var x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
        var size = 0.6 + z * 3.2;
        ctx.fillStyle = p.d > 0.7 ? rgba(c[2], 0.4 + z * 0.6) : 'rgba(255,255,255,' + (0.25 + z * 0.75) + ')';
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      });
    },
    dalga: function (ctx, w, h, c, t) {
      for (var l = 0; l < 6; l++) {
        var base = h * (0.42 + l * 0.1);
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (var x = 0; x <= w; x += 16) {
          var y = base + Math.sin(x / (120 + l * 30) + t * (1.2 + l * 0.3) + l) * (18 + l * 6) + Math.sin(x / 47 - t * 2) * 5;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = l % 2 ? rgba(c[1], 0.35 + l * 0.08) : rgba(c[2], 0.12 + l * 0.05);
        ctx.fill();
      }
    },
    parcacik: function (ctx, w, h, c, t, F) {
      ctx.globalCompositeOperation = 'lighter';
      F.pts.forEach(function (p, i) {
        if (i > 170) return;
        var x = ((p.a + t * (0.03 + p.b * 0.08)) % 1) * w;
        var y = p.c * h + Math.sin(t * (1 + p.d * 2) + i) * h * 0.06;
        var r = 2 + p.d * 9;
        var g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
        g.addColorStop(0, rgba(i % 3 ? c[2] : c[1], 0.9));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      });
      ctx.globalCompositeOperation = 'source-over';
    },
    halka: function (ctx, w, h, c, t) {
      var cx = w / 2, cy = h / 2, m = Math.min(w, h);
      ctx.lineCap = 'round';
      for (var i = 0; i < 8; i++) {
        var r = m * (0.08 + i * 0.055) * (1 + Math.sin(t * 2 + i) * 0.03);
        ctx.strokeStyle = rgba(i % 2 ? c[2] : c[1], 0.85 - i * 0.07);
        ctx.lineWidth = 3 + (i % 3) * 2;
        ctx.shadowColor = c[2];
        ctx.shadowBlur = 18;
        var start = t * (i % 2 ? 1.1 : -0.8) * (1 + i * 0.15);
        ctx.beginPath();
        ctx.arc(cx, cy, r, start, start + Math.PI * (1.1 + (i % 3) * 0.3));
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      var core = ctx.createRadialGradient(cx, cy, 0, cx, cy, m * 0.09);
      core.addColorStop(0, 'rgba(255,255,255,' + (0.7 + Math.sin(t * 6) * 0.2) + ')');
      core.addColorStop(1, rgba(c[2], 0));
      ctx.fillStyle = core;
      ctx.fillRect(cx - m * 0.1, cy - m * 0.1, m * 0.2, m * 0.2);
    },
    izgara: function (ctx, w, h, c, t) {
      var hor = h * 0.58;
      var sr = Math.min(w, h) * 0.22;
      var sun = ctx.createLinearGradient(0, hor - sr * 2, 0, hor);
      sun.addColorStop(0, c[2]);
      sun.addColorStop(1, c[1]);
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(w / 2, hor, sr, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = c[0];
      for (var s = 0; s < 6; s++) ctx.fillRect(w / 2 - sr, hor - sr * (0.12 + s * 0.15), sr * 2, 3 + s * 1.5);
      ctx.fillStyle = rgba(c[0], 0.92);
      ctx.fillRect(0, hor, w, h - hor);
      ctx.strokeStyle = rgba(c[1], 0.9);
      ctx.lineWidth = 2;
      ctx.shadowColor = c[1];
      ctx.shadowBlur = 10;
      for (var v = -12; v <= 12; v++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + v * 14, hor);
        ctx.lineTo(w / 2 + v * w * 0.12, h);
        ctx.stroke();
      }
      for (var k = 0; k < 12; k++) {
        var z = ((k + t * 1.6) % 12) / 12;
        var y = hor + (h - hor) * z * z;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    },
    sehir: function (ctx, w, h, c, t, F) {
      var moon = ctx.createRadialGradient(w * 0.75, h * 0.25, 0, w * 0.75, h * 0.25, h * 0.12);
      moon.addColorStop(0, 'rgba(255,255,255,.95)');
      moon.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = moon;
      ctx.fillRect(0, 0, w, h);
      F.towers.forEach(function (layer, li) {
        var shift = (t * (0.02 + li * 0.035)) % 0.5;
        layer.forEach(function (b, bi) {
          var x = (b.x - shift) * w;
          if (x > w || x + b.w * w < 0) return;
          var bh = b.h * h;
          ctx.fillStyle = li === 2 ? '#05060c' : rgba(c[1], 0.35 + li * 0.25);
          ctx.fillRect(x, h - bh, b.w * w, bh);
          if (li === 2) {
            for (var wy = h - bh + 10; wy < h - 8; wy += 14) {
              for (var wx = x + 5; wx < x + b.w * w - 6; wx += 10) {
                var on = Math.sin(wx * 0.37 + wy * 0.91 + bi + Math.floor(t * 2) * 0.7) > 0.35;
                if (on) { ctx.fillStyle = rgba(c[2], 0.85); ctx.fillRect(wx, wy, 4, 6); }
              }
            }
          }
        });
      });
    },
    dag: function (ctx, w, h, c, t, F) {
      var sun = ctx.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, h * 0.4);
      sun.addColorStop(0, rgba(c[2], 0.95));
      sun.addColorStop(1, rgba(c[2], 0));
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      F.ridges.forEach(function (row, li) {
        var shift = t * (8 + li * 14);
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (var k = 0; k <= 24; k++) {
          var x = (k / 24) * w * 1.2 - (shift % (w * 0.05));
          var y = h * (0.45 + li * 0.12) - row[k] * h * (0.18 - li * 0.025);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = li === 3 ? '#07040c' : rgba(c[1], 0.25 + li * 0.2);
        ctx.fill();
      });
    },
    ates: function (ctx, w, h, c, t, F) {
      var glow = ctx.createLinearGradient(0, h, 0, h * 0.3);
      glow.addColorStop(0, rgba(c[2], 0.85));
      glow.addColorStop(0.4, rgba(c[1], 0.5));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      F.pts.forEach(function (p, i) {
        var life = (p.a + t * (0.25 + p.b * 0.35)) % 1;
        var x = p.c * w + Math.sin(t * 3 + i) * 20 * life;
        var y = h - life * h * (0.7 + p.d * 0.3);
        var r = (1 - life) * (2 + p.d * 5);
        ctx.fillStyle = rgba(life < 0.5 ? c[2] : c[1], 1 - life);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  function camera(ctx, w, h, kind, k) {
    var e = k * k * (3 - 2 * k);
    ctx.translate(w / 2, h / 2);
    if (kind === 'yakinlas') ctx.scale(1 + 0.16 * e, 1 + 0.16 * e);
    else if (kind === 'uzaklas') ctx.scale(1.16 - 0.16 * e, 1.16 - 0.16 * e);
    else if (kind === 'don') { ctx.rotate((e - 0.5) * 0.14); ctx.scale(1.12, 1.12); }
    else if (kind === 'sola') { ctx.scale(1.1, 1.1); ctx.translate((0.5 - e) * w * 0.08, 0); }
    else if (kind === 'saga') { ctx.scale(1.1, 1.1); ctx.translate((e - 0.5) * w * 0.08, 0); }
    else ctx.scale(1.03, 1.03);
    ctx.translate(-w / 2, -h / 2);
  }

  function cover(ctx, img, w, h) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var s = Math.max(w / iw, h / ih);
    ctx.drawImage(img, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  }

  function drawScene(ctx, w, h, P, F, scene, k, t, key) {
    var c = P.renkler;
    var base = ctx.globalAlpha;
    ctx.save();
    camera(ctx, w, h, scene.kamera, k);
    var bg = ctx.createLinearGradient(0, 0, w * (0.6 + Math.sin(t * 0.4) * 0.2), h);
    bg.addColorStop(0, c[0]);
    bg.addColorStop(1, rgba(c[1], 0.9));
    ctx.fillStyle = bg;
    ctx.fillRect(-w * 0.1, -h * 0.1, w * 1.2, h * 1.2);
    if (key) {
      cover(ctx, key, w, h);
      ctx.globalAlpha = base * 0.55;
    }
    (MOTIF_DRAW[scene.motif] || MOTIF_DRAW.parcacik)(ctx, w, h, c, t, F);
    ctx.restore();
  }

  function wrap(ctx, text, max) {
    var words = text.split(' ');
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > max && line) { lines.push(line); line = word; } else line = test;
    });
    if (line) lines.push(line);
    return lines.slice(0, 3);
  }

  function overlay(ctx, w, h, P, scene, k, t, dur, hideText) {
    var m = Math.min(w, h);
    var vig = ctx.createRadialGradient(w / 2, h / 2, m * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (t < 1.3) {
      var a = Math.min(1, t / 0.35) * Math.min(1, (1.3 - t) / 0.35);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.7)';
      ctx.shadowBlur = 24;
      ctx.font = '800 ' + Math.round(m * 0.075) + 'px system-ui, "Segoe UI", sans-serif';
      var lines = wrap(ctx, P.baslik, w * 0.84);
      lines.forEach(function (ln, i) { ctx.fillText(ln, w / 2, h / 2 + (i - (lines.length - 1) / 2) * m * 0.09); });
      ctx.restore();
    } else if (scene.metin && !hideText) {
      var ca = Math.min(1, k * 6);
      ctx.save();
      ctx.globalAlpha = ca;
      ctx.font = '700 ' + Math.round(m * 0.042) + 'px system-ui, "Segoe UI", sans-serif';
      var cl = wrap(ctx, scene.metin, w * 0.8);
      var lh = m * 0.055;
      var boxH = cl.length * lh + m * 0.04;
      var y0 = h - boxH - m * 0.07;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(w * 0.08, y0, w * 0.84, boxH);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      cl.forEach(function (ln, i) { ctx.fillText(ln, w / 2, y0 + m * 0.02 + lh * (i + 0.5)); });
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#fff';
    ctx.font = '700 ' + Math.round(m * 0.024) + 'px system-ui, "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('XSX AI 3.1', w - m * 0.03, m * 0.05);
    ctx.restore();
    ctx.fillStyle = P.renkler[2];
    ctx.fillRect(0, h - 4, w * Math.min(1, t / dur), 4);

    var fade = t < 0.25 ? 1 - t / 0.25 : t > dur - 0.3 ? (t - (dur - 0.3)) / 0.3 : 0;
    if (fade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, fade) + ')'; ctx.fillRect(0, 0, w, h); }
  }

  /* ---------- konuşan karakter, baloncuk ve altyazı ---------- */

  function activeLine(lines, t) {
    if (!lines) return null;
    for (var i = 0; i < lines.length; i++) {
      if (t >= lines[i].start && t <= lines[i].end) return lines[i];
    }
    return null;
  }

  function roundBox(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawBubble(ctx, w, h, text, opts, cx, cy, size) {
    var m = Math.min(w, h);
    var portrait = h > w * 1.1;
    ctx.save();
    ctx.font = '700 ' + Math.round(m * 0.03) + 'px system-ui, "Segoe UI", sans-serif';
    var maxW = portrait ? w * 0.8 : Math.min(w * 0.52, m * 0.8);
    var lines = wrap(ctx, text, maxW - m * 0.04).slice(0, 3);
    if (!lines.length) { ctx.restore(); return; }
    var lh = m * 0.038;
    var pad = m * 0.022;
    var bw = 0;
    lines.forEach(function (line) { bw = Math.max(bw, ctx.measureText(line).width); });
    bw = Math.min(maxW, bw + pad * 2);
    var bh = lines.length * lh + pad * 2;
    var bx = portrait ? w / 2 - bw / 2 : cx + size * 0.34;
    var by = portrait ? cy - size * 0.92 - bh : cy - size * 0.32 - bh;
    if (bx + bw > w - m * 0.025) bx = w - bw - m * 0.025;
    if (bx < m * 0.025) bx = m * 0.025;
    if (by < m * 0.06) by = cy + size * 0.5;
    ctx.fillStyle = opts.meme ? '#fff' : 'rgba(12,13,20,.92)';
    ctx.strokeStyle = opts.meme ? '#000' : 'rgba(255,45,85,.65)';
    ctx.lineWidth = Math.max(2, m * 0.004);
    roundBox(ctx, bx, by, bw, bh, m * 0.022);
    ctx.fill();
    ctx.stroke();
    var tx = portrait ? w / 2 : bx + pad;
    ctx.textAlign = portrait ? 'center' : 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = opts.meme ? '#08080c' : '#fff';
    lines.forEach(function (line, i) { ctx.fillText(line, tx, by + pad + lh * (i + 0.5)); });
    ctx.restore();
  }

  function drawPresenter(ctx, w, h, t, opts) {
    var m = Math.min(w, h);
    var portrait = h > w * 1.1;
    var size = m * (opts.meme ? 0.27 : 0.23);
    var cx = portrait ? w * 0.5 : w * 0.18;
    var cy = portrait ? h * 0.66 : h * 0.72;
    var line = activeLine(opts.lines, t);
    var speaking = !!line;
    var mouth = speaking ? 0.35 + 0.65 * Math.abs(Math.sin(t * 14)) : 0.06;
    var bob = Math.sin(t * 2.1) * m * 0.006;
    ctx.save();
    ctx.translate(cx, cy + bob);

    var glow = ctx.createRadialGradient(0, 0, size * 0.08, 0, 0, size * 0.72);
    glow.addColorStop(0, 'rgba(255,45,85,.4)');
    glow.addColorStop(1, 'rgba(5,6,10,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#171725';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.5, size * 0.43, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff2d55';
    ctx.beginPath();
    ctx.moveTo(-size * 0.1, size * 0.27);
    ctx.lineTo(0, size * 0.38);
    ctx.lineTo(size * 0.1, size * 0.27);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e8a878';
    ctx.fillRect(-size * 0.08, size * 0.2, size * 0.16, size * 0.12);

    var skin = ctx.createLinearGradient(-size * 0.2, -size * 0.3, size * 0.2, size * 0.3);
    skin.addColorStop(0, '#ffd9b8');
    skin.addColorStop(1, '#e8a878');
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.31, size * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#14141d';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.19, size * 0.34, size * 0.23, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-size * 0.29, -size * 0.04, size * 0.045, size * 0.09, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(size * 0.29, -size * 0.04, size * 0.045, size * 0.09, -0.2, 0, Math.PI * 2);
    ctx.fill();

    var blink = (t % 4.3) < 0.1 ? 0.12 : 1;
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath();
    ctx.ellipse(-size * 0.12, -size * 0.035, size * 0.036, size * 0.047 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(size * 0.12, -size * 0.035, size * 0.036, size * 0.047 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-size * 0.108, -size * 0.05, size * 0.011, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size * 0.132, -size * 0.05, size * 0.011, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#14141d';
    ctx.lineWidth = size * 0.018;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-size * 0.19, -size * 0.12);
    ctx.lineTo(-size * 0.06, -size * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.06, -size * 0.15);
    ctx.lineTo(size * 0.19, -size * 0.12);
    ctx.stroke();

    ctx.fillStyle = '#3a0d14';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.135, size * 0.09, size * 0.018 + mouth * size * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    if (speaking) {
      ctx.fillStyle = '#ff7a8f';
      ctx.beginPath();
      ctx.ellipse(0, size * 0.15 + mouth * size * 0.02, size * 0.05, size * 0.008 + mouth * size * 0.02, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(255,45,85,.85)';
    ctx.lineWidth = Math.max(2, size * 0.014);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0c0d14';
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = Math.max(1, size * 0.008);
    ctx.beginPath();
    ctx.ellipse(size * 0.34, size * 0.23, size * 0.035, size * 0.07, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    if (line) drawBubble(ctx, w, h, line.text, opts, cx, cy, size);
  }

  function drawLineCaption(ctx, w, h, text, opts) {
    if (!text) return;
    var m = Math.min(w, h);
    ctx.save();
    if (opts.meme) {
      var font = '900 ' + Math.round(m * 0.062) + 'px Impact, "Arial Black", system-ui, sans-serif';
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var lines = wrap(ctx, text.toLocaleUpperCase('tr-TR'), w * 0.9).slice(0, 3);
      var lh = m * 0.075;
      var y0 = h - m * 0.08 - lh * lines.length;
      ctx.lineWidth = Math.max(5, m * 0.01);
      ctx.strokeStyle = '#000';
      ctx.fillStyle = '#fff';
      lines.forEach(function (line, i) {
        ctx.strokeText(line, w / 2, y0 + lh * (i + 0.5));
        ctx.fillText(line, w / 2, y0 + lh * (i + 0.5));
      });
    } else {
      ctx.font = '700 ' + Math.round(m * 0.033) + 'px system-ui, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var wrapLines = wrap(ctx, text, w * 0.84).slice(0, 3);
      var lineH = m * 0.046;
      var boxH = wrapLines.length * lineH + m * 0.032;
      var boxY = h - boxH - m * 0.055;
      ctx.fillStyle = 'rgba(5,6,10,.76)';
      roundBox(ctx, w * 0.07, boxY, w * 0.86, boxH, m * 0.018);
      ctx.fill();
      ctx.fillStyle = '#fff';
      wrapLines.forEach(function (line, i) { ctx.fillText(line, w / 2, boxY + m * 0.016 + lineH * (i + 0.5)); });
    }
    ctx.restore();
  }

  function drawFrame(ctx, w, h, P, F, t, dur, key, s3, opts) {
    var n = P.sahneler.length;
    var seg = dur / n;
    var idx = Math.min(n - 1, Math.floor(t / seg));
    var k = Math.min(1, (t - idx * seg) / seg);
    var hideText = !!(opts && opts.lines && opts.lines.length);
    if (s3) {
      s3.draw(ctx, t);
      overlay(ctx, w, h, P, P.sahneler[idx], k, t, dur, hideText);
    } else {
      drawScene(ctx, w, h, P, F, P.sahneler[idx], k, t, key);
      var fade = Math.min(0.4, seg / 3) / seg;
      if (idx < n - 1 && k > 1 - fade) {
        ctx.save();
        ctx.globalAlpha = (k - (1 - fade)) / fade;
        drawScene(ctx, w, h, P, F, P.sahneler[idx + 1], 0, t, key);
        ctx.restore();
      }
      overlay(ctx, w, h, P, P.sahneler[idx], k, t, dur, hideText);
    }
    if (window.XSXVFX) window.XSXVFX.apply(ctx, w, h, t, dur, opts);
    if (opts && opts.character !== false) drawPresenter(ctx, w, h, t, opts);
    if (opts && opts.lines && opts.lines.length) {
      var current = activeLine(opts.lines, t);
      if (current) drawLineCaption(ctx, w, h, current.text, opts);
    }
  }

  /* ---------- müzik ---------- */

  function music(ac, dest, dur, seed, level) {
    var master = ac.createGain();
    var volume = typeof level === 'number' ? level : 0.5;
    master.gain.setValueAtTime(0.0001, ac.currentTime);
    master.gain.exponentialRampToValueAtTime(volume, ac.currentTime + 0.3);
    master.gain.setValueAtTime(volume, ac.currentTime + dur - 0.4);
    master.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    master.connect(dest);
    var roots = [57, 53, 60, 55, 50, 52];
    var start = seed % roots.length;
    var beat = 60 / 100;
    var t0 = ac.currentTime + 0.05;
    function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    var bars = Math.ceil(dur / (beat * 4));
    for (var b = 0; b < bars; b++) {
      var root = roots[(start + b) % roots.length];
      var at = t0 + b * beat * 4;
      [0, 3, 7].forEach(function (iv) {
        var o = ac.createOscillator();
        var g = ac.createGain();
        var f = ac.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.value = hz(root + iv - 12);
        f.type = 'lowpass';
        f.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(0.07, at + 0.4);
        g.gain.linearRampToValueAtTime(0.0001, at + beat * 4);
        o.connect(f); f.connect(g); g.connect(master);
        o.start(at);
        o.stop(at + beat * 4 + 0.05);
      });
    }
    for (var i = 0; i * beat < dur; i++) {
      var kt = t0 + i * beat;
      var k = ac.createOscillator();
      var kg = ac.createGain();
      k.frequency.setValueAtTime(140, kt);
      k.frequency.exponentialRampToValueAtTime(42, kt + 0.18);
      kg.gain.setValueAtTime(0.6, kt);
      kg.gain.exponentialRampToValueAtTime(0.0001, kt + 0.22);
      k.connect(kg); kg.connect(master);
      k.start(kt);
      k.stop(kt + 0.25);
    }
  }

  /* ---------- kayıt ---------- */

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Kare görseli yüklenemedi.')); };
      img.src = src;
    });
  }

  /* opts: ratio, seconds, music, key (Image), three ({style, camera, dimension}), mount(canvas), onProgress(0..1), signal */
  function render(P, opts) {
    return new Promise(function (resolve, reject) {
      var quality = qualityOf(opts);
      var size = sizeFor(opts.ratio, opts);
      var w = size[0], h = size[1];
      var dur = opts.seconds || 5;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.className = 'v-live';
      var ctx = canvas.getContext('2d');
      var F = makeField(hashOf(P.baslik + P.renkler.join('')));
      var s3 = null;
      var fallback = '';
      if (opts.three) {
        try {
          s3 = window.XSX.video3d.create(canvas, {
            palette: [P.renkler[0], P.renkler[1], P.renkler[2], lighten(P.renkler[1], 0.55)],
            style: opts.three.style, camera: opts.three.camera, dimension: opts.three.dimension,
            duration: dur, rand: rng(hashOf(P.baslik))
          });
        } catch (error) {
          s3 = null;
          fallback = '3D sahne kurulamadı (' + error.message + '); video 2D çizildi.';
        }
      }
      function frame(t) { drawFrame(ctx, w, h, P, F, t, dur, opts.key, s3, opts); }
      function release() { if (s3) { s3.dispose(); s3 = null; } }
      frame(0);
      if (opts.mount) opts.mount(canvas);

      var stream = canvas.captureStream(quality.fps);
      var ac = null;
      var voiceSource = null;
      if ((opts.music || opts.voiceBuffer) && (window.AudioContext || window.webkitAudioContext)) {
        try {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          if (ac.state === 'suspended') ac.resume();
          var dest = ac.createMediaStreamDestination();
          if (opts.music) music(ac, dest, dur, hashOf(P.baslik), opts.voiceBuffer ? 0.12 : 0.5);
          if (opts.voiceBuffer) {
            voiceSource = ac.createBufferSource();
            voiceSource.buffer = opts.voiceBuffer;
            var voiceGain = ac.createGain();
            voiceGain.gain.value = 1;
            voiceSource.connect(voiceGain);
            voiceGain.connect(dest);
          }
          dest.stream.getAudioTracks().forEach(function (track) { stream.addTrack(track); });
        } catch (e) { ac = null; voiceSource = null; }
      }
      var withAudio = stream.getAudioTracks().length > 0;
      var mime = pickMime(withAudio);
      var recorder;
      try {
        recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: quality.bitrate } : { videoBitsPerSecond: quality.bitrate });
      } catch (error) {
        if (ac) ac.close();
        release();
        reject(new Error('Tarayıcı video kaydını başlatamadı.'));
        return;
      }
      var chunks = [];
      var finished = false;
      var aborted = false;
      var started = 0;
      var is3d = !!s3;
      recorder.ondataavailable = function (event) { if (event.data && event.data.size) chunks.push(event.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (track) { track.stop(); });
        if (ac) ac.close();
        release();
        if (aborted) {
          var stop = new Error('Durduruldu.');
          stop.aborted = true;
          reject(stop);
          return;
        }
        var type = (recorder.mimeType || mime || 'video/webm').split(';')[0];
        var blob = new Blob(chunks, { type: type });
        if (!blob.size) { reject(new Error('Video kaydı boş çıktı.')); return; }
        resolve({ blob: blob, mime: type, ext: /mp4/.test(type) ? 'mp4' : 'webm', width: w, height: h, seconds: dur, audio: withAudio, canvas: canvas, is3d: is3d, fallback: fallback, quality: opts.quality || 'sinema', fps: quality.fps });
      };
      function finish() {
        if (finished) return;
        finished = true;
        if (recorder.state !== 'inactive') recorder.stop();
      }
      if (opts.signal) opts.signal.addEventListener('abort', function () { aborted = true; finish(); });

      function tick() {
        if (finished) return;
        var t = (performance.now() - started) / 1000;
        if (t >= dur) {
          frame(dur);
          if (opts.onProgress) opts.onProgress(1);
          setTimeout(finish, 120);
          return;
        }
        frame(t);
        if (opts.onProgress) opts.onProgress(t / dur);
        setTimeout(tick, 1000 / quality.fps);
      }
      recorder.start(250);
      started = performance.now();
      if (voiceSource) {
        try { voiceSource.start(ac.currentTime + 0.06); } catch (e) { /* yoksay */ }
      }
      tick();
    });
  }

  /* opts: ratio, seconds, music, aiFrame, image (readFile görseli), dim ('2d'|'3d'|'4d'), signal, onStage(name, detail) */
  async function create(prompt, opts) {
    if (!supported()) throw new Error('Bu tarayıcı video kaydını desteklemiyor (MediaRecorder yok). Chrome, Edge veya güncel Safari dene.');
    var stage = opts.onStage || function () {};
    var notes = [];
    var count = sceneCount(opts.seconds);
    var hasImage = !!(opts.image && opts.image.data);
    var dim = opts.dim === '3d' || opts.dim === '4d' ? opts.dim : '2d';
    if (dim !== '2d' && hasImage) {
      notes.push('Eklediğin görseli canlandırmak için video 2D çizildi.');
      dim = '2d';
    }
    if (dim !== '2d' && !can3d()) {
      notes.push('Bu tarayıcıda WebGL yok; video 2D çizildi.');
      dim = '2d';
    }
    stage('plan');
    var planned = await plan(prompt, count, opts.signal);
    if (planned.note) notes.push(planned.note);

    var three = null;
    if (dim !== '2d') {
      stage('motor');
      try {
        await load3d();
        three = { style: style3d(prompt, planned.plan), camera: CAM_3D[planned.plan.sahneler[0].kamera] || 'auto', dimension: dim };
      } catch (error) {
        notes.push(error.message + ' Video 2D çizildi.');
        dim = '2d';
      }
    }

    var key = null;
    var frameModel = '';
    if (hasImage) {
      key = await loadImage('data:' + opts.image.mime + ';base64,' + opts.image.data);
    } else if (opts.aiFrame && three) {
      notes.push('3D/4D modunda AI kare kullanılmaz; sahne Three.js ile çizildi.');
    } else if (opts.aiFrame) {
      if (!S.hasKey()) {
        notes.push('AI kare için anahtar gerekli; kare olmadan çizildi.');
      } else {
        stage('kare');
        try {
          var shot = await S.generateImage({
            prompt: 'Sinematik, yüksek kaliteli, üzerinde hiç yazı olmayan tek bir video karesi: ' + prompt,
            aspect: opts.ratio, signal: opts.signal
          });
          key = await loadImage('data:' + shot.mime + ';base64,' + shot.data);
          frameModel = shot.model;
        } catch (error) {
          if (error.aborted) throw error;
          notes.push('AI kare üretilemedi (' + error.message + '); video kare olmadan çizildi.');
        }
      }
    }

    stage('cizim', 0);
    var fx = opts.fx || 'sinema';
    var fxLevel = typeof opts.fxLevel === 'number' ? opts.fxLevel : 70;
    var out = await render(planned.plan, {
      ratio: opts.ratio, seconds: opts.seconds, music: opts.music, key: key, three: three, signal: opts.signal,
      character: opts.character !== false, meme: !!opts.meme, lines: opts.lines || null,
      voiceBuffer: opts.voiceBuffer || null, title: opts.title || planned.plan.baslik, version: opts.version || '3.1',
      fx: fx, fxLevel: fxLevel, quality: opts.quality, seed: hashOf(planned.plan.baslik + '|fx'),
      mount: function (canvas) { stage('canvas', canvas); },
      onProgress: function (p) { stage('cizim', p); }
    });
    out.fx = fx;
    out.fxLevel = fxLevel;
    if (out.fallback) notes.push(out.fallback);
    out.dim = out.is3d ? dim : '2d';
    out.style3d = out.is3d ? three.style : '';
    out.plan = planned.plan;
    out.planSource = planned.source;
    out.planProvider = planned.provider || '';
    out.planModel = planned.model || '';
    out.frameModel = frameModel;
    out.userFrame = hasImage;
    out.notes = notes;
    return out;
  }

  window.XSXV = { supported: supported, can3d: can3d, create: create, localPlan: localPlan, clean: clean, MOTIFS: MOTIFS, QUALITY: QUALITY, sceneCount: sceneCount };
})();
