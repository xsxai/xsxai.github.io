/* XSX AI — video son işlem efektleri. Yerel çizim ve AI klibi birleştirme aynı motoru kullanır. */
(function () {
  'use strict';

  var PRESETS = ['yok', 'sinema', 'neon', 'retro', 'aksiyon', 'ruya'];
  var LABEL = {
    yok: 'Efekt yok',
    sinema: 'Sinematik · ışık sızıntısı, film greni, lenstag',
    neon: 'Neon · renk ayrımı, parlama, tarama çizgileri',
    retro: 'Retro · CRT, VHS kayması, piksel ızgarası',
    aksiyon: 'Aksiyon · hız çizgileri, darbe halkaları, flaş',
    ruya: 'Rüya · bokeh, yumuşak bulanıklık, pastel sis'
  };

  function num(v, d) {
    return typeof v === 'number' && isFinite(v) ? v : d;
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function rnd(i, seed) {
    var x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function radial(ctx, x, y, r, color, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('ALPHA', String(alpha)));
    g.addColorStop(1, color.replace('ALPHA', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function vignette(ctx, w, h, strength) {
    var m = Math.min(w, h);
    var g = ctx.createRadialGradient(w / 2, h / 2, m * 0.28, w / 2, h / 2, Math.hypot(w, h) * 0.63);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,' + strength.toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function grain(ctx, w, h, t, seed, amount) {
    var count = Math.round(90 * amount);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (var i = 0; i < count; i++) {
      var x = rnd(i * 3 + 1, seed + Math.floor(t * 8)) * w;
      var y = rnd(i * 3 + 2, seed + Math.floor(t * 8)) * h;
      var s = 1 + rnd(i * 3 + 3, seed) * 2;
      ctx.fillStyle = rnd(i, seed + 41) > 0.5
        ? 'rgba(255,255,255,' + (0.035 * amount).toFixed(3) + ')'
        : 'rgba(120,180,255,' + (0.03 * amount).toFixed(3) + ')';
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }

  function scanlines(ctx, w, h, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,' + alpha.toFixed(3) + ')';
    for (var y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
    ctx.restore();
  }

  function screenWash(ctx, w, h, a, b) {
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function sinema(ctx, w, h, t, level, seed) {
    var m = Math.min(w, h);
    screenWash(ctx, w, h,
      'rgba(0,180,220,' + (0.14 * level).toFixed(3) + ')',
      'rgba(255,140,40,' + (0.11 * level).toFixed(3) + ')');

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    var sy = h * (0.31 + 0.04 * Math.sin(t * 0.7));
    var streak = ctx.createLinearGradient(w * 0.08, 0, w * 0.92, 0);
    streak.addColorStop(0, 'rgba(120,220,255,0)');
    streak.addColorStop(0.5, 'rgba(190,240,255,' + (0.16 * level).toFixed(3) + ')');
    streak.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(w * 0.08, sy, w * 0.84, Math.max(2, m * 0.004));
    var fx = w * (0.72 + 0.05 * Math.sin(t * 0.45));
    var fy = h * (0.24 + 0.03 * Math.cos(t * 0.5));
    radial(ctx, fx, fy, m * 0.16, 'rgba(255,220,150,ALPHA)', 0.16 * level);
    radial(ctx, w - fx, h - fy, m * 0.13, 'rgba(120,200,255,ALPHA)', 0.12 * level);
    ctx.restore();

    grain(ctx, w, h, t, seed, level);
    vignette(ctx, w, h, 0.24 * level);
    var bar = m * 0.022 * level;
    ctx.fillStyle = 'rgba(0,0,0,.82)';
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
  }

  function neon(ctx, w, h, t, level, seed) {
    var m = Math.min(w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (var i = 0; i < 5; i++) {
      var x = w * (0.12 + i * 0.19) + Math.sin(t * 0.9 + i * 1.4) * w * 0.025;
      var y = h * (0.2 + rnd(i, seed) * 0.6);
      radial(ctx, x, y, m * (0.14 + rnd(i + 9, seed) * 0.1),
        i % 2 ? 'rgba(0,235,255,ALPHA)' : 'rgba(255,45,140,ALPHA)', 0.2 * level);
    }
    for (var j = 0; j < 4; j++) {
      var gx = w * (0.08 + j * 0.26) + Math.sin(t * 1.3 + j) * w * 0.02;
      ctx.fillStyle = j % 2 ? 'rgba(0,229,255,' + (0.055 * level).toFixed(3) + ')'
        : 'rgba(255,45,85,' + (0.06 * level).toFixed(3) + ')';
      ctx.fillRect(gx - w * 0.025, 0, w * 0.05, h);
    }
    ctx.restore();
    scanlines(ctx, w, h, 0.1 * level);
    screenWash(ctx, w, h,
      'rgba(255,0,140,' + (0.06 * level).toFixed(3) + ')',
      'rgba(0,220,255,' + (0.07 * level).toFixed(3) + ')');
    vignette(ctx, w, h, 0.3 * level);
  }

  function retro(ctx, w, h, t, level, seed) {
    var m = Math.min(w, h);
    scanlines(ctx, w, h, 0.2 * level);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    var bandY = ((t * 0.16 + rnd(1, seed)) % 1) * h;
    var band = ctx.createLinearGradient(0, bandY - m * 0.04, 0, bandY + m * 0.06);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.5, 'rgba(255,255,255,' + (0.1 * level).toFixed(3) + ')');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, bandY - m * 0.04, w, m * 0.1);
    ctx.fillStyle = 'rgba(255,45,85,' + (0.05 * level).toFixed(3) + ')';
    ctx.fillRect(-m * 0.006, 0, m * 0.006, h);
    ctx.fillStyle = 'rgba(0,235,255,' + (0.05 * level).toFixed(3) + ')';
    ctx.fillRect(w - m * 0.003, 0, m * 0.006, h);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.018 * level).toFixed(3) + ')';
    ctx.lineWidth = 1;
    var step = Math.max(16, Math.round(m / 32));
    ctx.beginPath();
    for (var x = 0; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (var y = 0; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.restore();
    var flicker = Math.max(0, Math.sin(t * 17)) * 0.025 * level;
    if (flicker > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flicker.toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    vignette(ctx, w, h, 0.42 * level);
  }

  function aksiyon(ctx, w, h, t, level, seed) {
    var m = Math.min(w, h);
    var cx = w * (0.5 + 0.03 * Math.sin(t * 1.7));
    var cy = h * (0.5 + 0.02 * Math.cos(t * 1.3));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineWidth = Math.max(1, m * 0.002);
    for (var i = 0; i < 34; i++) {
      var a = rnd(i, seed) * Math.PI * 2 + t * 0.35;
      var inner = m * (0.18 + rnd(i + 30, seed) * 0.32);
      var outer = inner + m * (0.12 + rnd(i + 60, seed) * 0.5) * level;
      ctx.strokeStyle = i % 3 === 0
        ? 'rgba(255,190,70,' + (0.18 * level).toFixed(3) + ')'
        : 'rgba(255,255,255,' + (0.09 * level).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();
    }
    for (var r = 0; r < 3; r++) {
      var phase = ((t * 0.55 + r / 3) % 1);
      ctx.strokeStyle = 'rgba(255,70,55,' + ((1 - phase) * 0.16 * level).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1, m * 0.003 * (1 - phase));
      ctx.beginPath();
      ctx.arc(cx, cy, m * (0.15 + phase * 0.72), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    var flash = Math.pow(Math.max(0, Math.sin(t * 4.2)), 12) * 0.1 * level;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,205,140,' + flash.toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    screenWash(ctx, w, h,
      'rgba(255,60,30,' + (0.05 * level).toFixed(3) + ')',
      'rgba(80,120,255,' + (0.04 * level).toFixed(3) + ')');
    grain(ctx, w, h, t, seed, 0.6 * level);
    vignette(ctx, w, h, 0.3 * level);
  }

  function ruya(ctx, w, h, t, level, seed) {
    var m = Math.min(w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (var i = 0; i < 18; i++) {
      var x = rnd(i * 2 + 1, seed) * w + Math.sin(t * (0.2 + rnd(i, seed + 3) * 0.3) + i) * m * 0.06;
      var y = rnd(i * 2 + 2, seed) * h + Math.cos(t * (0.15 + rnd(i + 7, seed) * 0.25) + i) * m * 0.05;
      var r = m * (0.025 + rnd(i + 11, seed) * 0.09);
      radial(ctx, x, y, r, i % 2 ? 'rgba(255,180,230,ALPHA)' : 'rgba(150,240,255,ALPHA)', 0.16 * level);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.05 * level).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    screenWash(ctx, w, h,
      'rgba(180,130,255,' + (0.1 * level).toFixed(3) + ')',
      'rgba(110,255,220,' + (0.08 * level).toFixed(3) + ')');
    vignette(ctx, w, h, 0.18 * level);
    var haze = ctx.createLinearGradient(0, h, 0, 0);
    haze.addColorStop(0, 'rgba(255,220,240,' + (0.06 * level).toFixed(3) + ')');
    haze.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
  }

  function apply(ctx, w, h, t, dur, options) {
    if (!ctx || !w || !h) return;
    var o = options || {};
    var fx = PRESETS.indexOf(o.fx) === -1 ? 'sinema' : o.fx;
    if (fx === 'yok') return;
    var level = clamp(num(o.level, 70) / 100, 0, 1);
    if (level <= 0) return;
    var seed = num(o.seed, 7);
    var time = num(t, 0);
    ctx.save();
    if (fx === 'neon') neon(ctx, w, h, time, level, seed);
    else if (fx === 'retro') retro(ctx, w, h, time, level, seed);
    else if (fx === 'aksiyon') aksiyon(ctx, w, h, time, level, seed);
    else if (fx === 'ruya') ruya(ctx, w, h, time, level, seed);
    else sinema(ctx, w, h, time, level, seed);
    ctx.restore();
  }

  window.XSXVFX = { apply: apply, PRESETS: PRESETS, LABEL: LABEL };
})();
