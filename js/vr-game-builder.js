/* XSX AI 3.1 — VR oyun üreticisi (yerel, tek dosya, anahtarsız) */
(function () {
  'use strict';

  var STORE_KEY = 'xsx.vr.games.v1';
  var THEMES = {
    space: { label: 'Uzay', bg: '#050814', accent: '#2ee6d6', hazard: '#ff2d55', detail: '#8b5cf6' },
    city: { label: 'Neon şehir', bg: '#0b0618', accent: '#ff2d9c', hazard: '#ffb020', detail: '#2ee6d6' },
    forest: { label: 'Orman', bg: '#06140d', accent: '#7dff9b', hazard: '#ff5c5c', detail: '#c9a227' },
    dungeon: { label: 'Zindan', bg: '#110d09', accent: '#ffb020', hazard: '#e0394b', detail: '#b98cff' }
  };
  var GOALS = { topla: 'Enerji topla', kac: 'Kovalamacadan kaç', savas: 'Hedef vur' };
  var LEVELS = { kolay: 1, normal: 2, zor: 3 };
  var host = null;
  var frame = null;
  var pendingHTML = null;

  function $(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function scriptJSON(value) {
    return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  }
  function clamp(value, min, max) {
    var n = Number(value);
    if (!isFinite(n)) n = min;
    return Math.max(min, Math.min(max, Math.round(n)));
  }
  function readStore() {
    try {
      var list = window.XSXS && window.XSXS.readJSON ? window.XSXS.readJSON(STORE_KEY, []) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) { return []; }
  }
  function writeStore(list) {
    try {
      return !!(window.XSXS && window.XSXS.writeJSON && window.XSXS.writeJSON(STORE_KEY, list.slice(0, 24)));
    } catch (error) { return false; }
  }
  function status(text) {
    var node = $('vg-status');
    if (node) node.textContent = text;
  }
  function slug(value) {
    return String(value || '').toLowerCase().replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
      .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'xsx-oyun';
  }
  function normalize(raw) {
    raw = raw || {};
    var theme = THEMES[raw.theme] ? raw.theme : 'space';
    var goal = GOALS[raw.goal] ? raw.goal : 'topla';
    var level = LEVELS[raw.level] ? raw.level : 'normal';
    return {
      title: String(raw.title || 'XSX Macerası').trim().slice(0, 60) || 'XSX Macerası',
      theme: theme,
      goal: goal,
      level: level,
      seconds: clamp(raw.seconds || 60, 30, 180),
      lives: clamp(raw.lives || 3, 1, 9),
      accent: /^#[0-9a-f]{6}$/i.test(raw.accent || '') ? raw.accent : THEMES[theme].accent,
      hazard: /^#[0-9a-f]{6}$/i.test(raw.hazard || '') ? raw.hazard : THEMES[theme].hazard,
      detail: /^#[0-9a-f]{6}$/i.test(raw.detail || '') ? raw.detail : THEMES[theme].detail,
      bg: /^#[0-9a-f]{6}$/i.test(raw.bg || '') ? raw.bg : THEMES[theme].bg,
      addLogo: raw.addLogo === true || raw.logo === true || raw.logo === 'ekle' || raw.logo === 'add',
      logoText: String(raw.logoText || (typeof raw.logo === 'string' && raw.logo !== 'ekle' && raw.logo !== 'add' ? raw.logo : '') || 'XSX AI').replace(/[\r\n]/g, ' ').trim().slice(0, 40) || 'XSX AI',
      logoPosition: /^(top-left|top-right|bottom-left|bottom-right)$/.test(raw.logoPosition || '') ? raw.logoPosition : 'top-right',
      realistic: raw.realistic === true || raw.realistic === 'true' || raw.homeScan === true,
      homeScan: raw.homeScan === true || raw.scanHome === true || raw.realistic === true,
      version: 1
    };
  }
  function currentConfig() {
    return normalize({
      title: $('vg-name') ? $('vg-name').value : '',
      theme: $('vg-theme') ? $('vg-theme').value : 'space',
      goal: $('vg-goal') ? $('vg-goal').value : 'topla',
      level: $('vg-level') ? $('vg-level').value : 'normal',
      seconds: $('vg-seconds') ? $('vg-seconds').value : 60,
      addLogo: $('vg-add-logo') ? $('vg-add-logo').checked : false,
      logoText: $('vg-logo-text') ? $('vg-logo-text').value : 'XSX AI',
      logoPosition: $('vg-logo-position') ? $('vg-logo-position').value : 'top-right',
      realistic: $('vg-realistic') ? $('vg-realistic').checked : false,
      homeScan: $('vg-home-scan') ? $('vg-home-scan').checked : false
    });
  }
  function fillForm(cfg) {
    if ($('vg-name')) $('vg-name').value = cfg.title;
    if ($('vg-theme')) $('vg-theme').value = cfg.theme;
    if ($('vg-goal')) $('vg-goal').value = cfg.goal;
    if ($('vg-level')) $('vg-level').value = cfg.level;
    if ($('vg-seconds')) $('vg-seconds').value = String(cfg.seconds);
    if ($('vg-add-logo')) $('vg-add-logo').checked = !!cfg.addLogo;
    if ($('vg-logo-text')) $('vg-logo-text').value = cfg.logoText || 'XSX AI';
    if ($('vg-logo-position')) $('vg-logo-position').value = cfg.logoPosition || 'top-right';
    if ($('vg-realistic')) $('vg-realistic').checked = !!cfg.realistic;
    if ($('vg-home-scan')) $('vg-home-scan').checked = !!cfg.homeScan;
  }

  function gameScript(cfg) {
    return [
      '(function () {',
      'var CFG = ' + scriptJSON(cfg) + ';',
      'var canvas = document.getElementById("g"), ctx = canvas.getContext("2d");',
      'var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);',
      'var running = false, score = 0, lives = CFG.lives, left = CFG.seconds, last = 0, session = null;',
      'var player = { x: 0, y: 0, r: 16 }, items = [], keys = {}, aim = { x: 0, y: 0 };',
      'function resize() { W = window.innerWidth; H = window.innerHeight; canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr); canvas.style.width = W + "px"; canvas.style.height = H + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!player.x) { player.x = W / 2; player.y = H / 2; } }',
      'window.addEventListener("resize", resize); resize();',
      'function hud() { document.getElementById("score").textContent = score; document.getElementById("lives").textContent = lives; document.getElementById("time").textContent = Math.max(0, Math.ceil(left)); }',
      'function rand(a, b) { return a + Math.random() * (b - a); }',
      'function spawn() {',
      '  var kind = CFG.goal === "kac" ? "enemy" : (CFG.goal === "savas" ? "target" : "coin");',
      '  var edge = Math.floor(Math.random() * 4), x, y;',
      '  if (edge === 0) { x = rand(0, W); y = -24; } else if (edge === 1) { x = W + 24; y = rand(0, H); } else if (edge === 2) { x = rand(0, W); y = H + 24; } else { x = -24; y = rand(0, H); }',
      '  items.push({ x: x, y: y, r: kind === "coin" ? 11 : 15, vx: rand(-55, 55), vy: rand(55, 130), kind: kind, life: rand(5, 9) });',
      '}',
      'function shoot(x, y) {',
      '  if (CFG.goal !== "savas") return;',
      '  for (var i = items.length - 1; i >= 0; i--) {',
      '    var it = items[i];',
      '    if (it.kind === "target" && Math.hypot(it.x - x, it.y - y) < it.r + 22) { items.splice(i, 1); score += 10; spawn(); return; }',
      '  }',
      '}',
      'canvas.addEventListener("pointerdown", function (event) { aim.x = event.clientX; aim.y = event.clientY; shoot(aim.x, aim.y); });',
      'canvas.addEventListener("pointermove", function (event) { aim.x = event.clientX; aim.y = event.clientY; });',
      'window.addEventListener("keydown", function (event) { keys[event.key.toLowerCase()] = true; if (event.key === " ") { event.preventDefault(); shoot(aim.x || W / 2, aim.y || H / 2); } if (event.key.toLowerCase() === "r") reset(); });',
      'window.addEventListener("keyup", function (event) { keys[event.key.toLowerCase()] = false; });',
      'function input() {',
      '  var pads = navigator.getGamepads ? navigator.getGamepads() : [];',
      '  for (var i = 0; i < pads.length; i++) {',
      '    var pad = pads[i]; if (!pad) continue;',
      '    if (pad.axes[0]) player.x += pad.axes[0] * 6;',
      '    if (pad.axes[1]) player.y += pad.axes[1] * 6;',
      '    if (pad.buttons[0] && pad.buttons[0].pressed) { shoot(aim.x || player.x, aim.y || player.y); break; }',
      '  }',
      '  var sx = (keys.arrowleft || keys.a ? -1 : 0) + (keys.arrowright || keys.d ? 1 : 0);',
      '  var sy = (keys.arrowup || keys.w ? -1 : 0) + (keys.arrowdown || keys.s ? 1 : 0);',
      '  if (sx || sy) { var n = Math.hypot(sx, sy) || 1; player.x += sx / n * 6; player.y += sy / n * 6; }',
      '  player.x = Math.max(player.r, Math.min(W - player.r, player.x));',
      '  player.y = Math.max(player.r, Math.min(H - player.r, player.y));',
      '}',
      'function hit(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r; }',
      'function tick(dt) {',
      '  left -= dt; if (left <= 0) { finish(true); return; }',
      '  if (Math.random() < dt * (CFG.goal === "kac" ? 1.4 + CFG.level * .4 : .9 + CFG.level * .2)) spawn();',
      '  input();',
      '  for (var i = items.length - 1; i >= 0; i--) {',
      '    var it = items[i];',
      '    if (it.kind === "enemy") { var dx = player.x - it.x, dy = player.y - it.y, n = Math.hypot(dx, dy) || 1, sp = 42 + CFG.level * 20; it.x += dx / n * sp * dt; it.y += dy / n * sp * dt; }',
      '    else { it.x += it.vx * dt; it.y += it.vy * dt; }',
      '    it.life -= dt;',
      '    if (hit(player, it)) {',
      '      if (it.kind === "coin" || it.kind === "target") { score += it.kind === "coin" ? 10 : 8; items.splice(i, 1); continue; }',
      '      lives--; items.splice(i, 1); hud(); if (lives <= 0) { finish(false); return; } continue;',
      '    }',
      '    if (it.y > H + 32 || it.x < -32 || it.x > W + 32 || it.life <= 0) items.splice(i, 1);',
      '  }',
      '  hud();',
      '}',
      'function drawBack(t) {',
      '  ctx.fillStyle = CFG.bg; ctx.fillRect(0, 0, W, H);',
      '  if (CFG.theme === "space" || CFG.theme === "city") {',
      '    for (var i = 0; i < 70; i++) { var x = (i * 137.5 + t * 8) % W, y = (i * 79.3 + t * 3) % H; ctx.fillStyle = i % 6 === 0 ? CFG.accent : "rgba(255,255,255,.32)"; ctx.fillRect(x, y, 1.5, 1.5); }',
      '  } else {',
      '    ctx.strokeStyle = "rgba(255,255,255,.05)";',
      '    for (var g = 0; g < W; g += 40) { ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, H); ctx.stroke(); }',
      '    for (var h = 0; h < H; h += 40) { ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(W, h); ctx.stroke(); }',
      '  }',
      '}',
      'function draw(t) {',
      '  drawBack(t);',
      '  for (var i = 0; i < items.length; i++) {',
      '    var it = items[i]; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);',
      '    ctx.fillStyle = it.kind === "coin" ? CFG.accent : (it.kind === "target" ? CFG.detail : CFG.hazard); ctx.fill();',
      '    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 2; ctx.stroke();',
      '    if (it.kind === "target") { ctx.beginPath(); ctx.moveTo(it.x - 20, it.y); ctx.lineTo(it.x + 20, it.y); ctx.moveTo(it.x, it.y - 20); ctx.lineTo(it.x, it.y + 20); ctx.stroke(); }',
      '  }',
      '  ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();',
      '  ctx.strokeStyle = CFG.accent; ctx.lineWidth = 3; ctx.stroke();',
      '  if (aim.x) { ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(aim.x, aim.y); ctx.stroke(); }',
      '}',
      'function loop(now) { if (!running) return; var dt = Math.min(.05, (now - last) / 1000 || 0); last = now; tick(dt); draw(now / 1000); requestAnimationFrame(loop); }',
      'function reset() { score = 0; lives = CFG.lives; left = CFG.seconds; items = []; player.x = W / 2; player.y = H / 2; document.getElementById("msg").hidden = true; hud(); }',
      'function start() { if (running) return; reset(); running = true; last = performance.now(); document.getElementById("start").textContent = "Duraklat"; requestAnimationFrame(loop); }',
      'function finish(win) { running = false; document.getElementById("start").textContent = "Yeniden başlat"; var msg = document.getElementById("msg"); msg.textContent = win ? ("Bölüm tamamlandı · " + score + " puan") : ("Oyun bitti · " + score + " puan"); msg.hidden = false; }',
      'document.getElementById("start").addEventListener("click", function () {',
      '  if (running) { running = false; this.textContent = "Devam et"; return; }',
      '  if (items.length && left < CFG.seconds) { running = true; last = performance.now(); this.textContent = "Duraklat"; requestAnimationFrame(loop); } else start();',
      '});',
      'document.getElementById("again").addEventListener("click", function () { reset(); start(); });',
      'document.getElementById("full").addEventListener("click", function () { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); });',
      'var vrBtn = document.getElementById("vr");',
      'if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported("immersive-vr").then(function (ok) { vrBtn.hidden = !ok; }); else vrBtn.hidden = true;',
      'vrBtn.addEventListener("click", function () {',
      '  if (session) { var old = session; session = null; old.end(); vrBtn.textContent = "VR’a gir"; return; }',
      '  if (!navigator.xr || !navigator.xr.requestSession) return;',
      '  navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["dom-overlay", "gamepad", "hand-tracking", "local-floor", "bounded-floor", "plane-detection", "mesh-detection", "scene", "anchors"], domOverlay: { root: document.body } }).then(function (next) {',
      '    session = next; window.XSXHands = []; vrBtn.textContent = "VR’dan çık";',
      '    next.addEventListener("inputsourceschange", function () { window.XSXHands = Array.prototype.slice.call(next.inputSources || []).map(function (s) { return { handedness: s.handedness || "", targetRayMode: s.targetRayMode || "", hasGrip: !!s.gripSpace, hasHand: !!s.hand, joints: s.hand ? Array.from(s.hand.keys ? s.hand.keys() : []) : [], gamepad: !!s.gamepad }; }); });',
      '    next.addEventListener("end", function () { session = null; vrBtn.textContent = "VR’a gir"; }); start();',
      '  }).catch(function () { vrBtn.textContent = "VR açılamadı"; });',
      '});',
      'reset(); draw(0);',
      '})();'
    ].join('\n');
  }

  function buildGameHTML(cfg) {
    cfg = normalize(cfg);
    var style = [
      'html,body{margin:0;height:100%;overflow:hidden;background:#05060a;color:#eaf5ff;font-family:system-ui,"Segoe UI",sans-serif}',
      'canvas{display:block;touch-action:none}',
      '#hud{position:fixed;top:10px;left:12px;right:12px;display:flex;gap:14px;pointer-events:none;font-size:13px;text-shadow:0 2px 8px #000}',
      '#hud b{color:' + cfg.accent + '}',
      '#bar{position:fixed;left:12px;right:12px;bottom:12px;display:flex;gap:8px;flex-wrap:wrap}',
      'button{font:600 12px system-ui,sans-serif;color:#05060a;background:' + cfg.accent + ';border:0;border-radius:999px;padding:9px 15px;cursor:pointer}',
      'button#again,button#full{background:rgba(255,255,255,.16);color:#fff}',
      '#msg{position:fixed;top:44%;left:50%;transform:translate(-50%,-50%);padding:14px 20px;border-radius:12px;background:rgba(5,6,10,.86);border:1px solid ' + cfg.accent + ';font-weight:700}',
      '#tip{position:fixed;top:34px;left:12px;font-size:11px;color:#b9c0c6;pointer-events:none}',
      '#logo{position:fixed;padding:7px 10px;border-radius:8px;background:rgba(5,6,10,.62);color:#fff;font:800 12px system-ui,sans-serif;pointer-events:none;z-index:4}',
      '#logo.top-left{top:12px;left:12px}#logo.top-right{top:12px;right:12px}#logo.bottom-left{bottom:58px;left:12px}#logo.bottom-right{bottom:58px;right:12px}'
    ].join('');
    return [
      '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
      '<title>' + esc(cfg.title) + ' · XSX AI VR Oyunu</title>',
      '<style>' + style + '</style></head><body>',
      '<canvas id="g"></canvas>',
      '<div id="hud"><span>Puan <b id="score">0</b></span><span>Can <b id="lives">' + cfg.lives + '</b></span><span>Süre <b id="time">' + cfg.seconds + '</b></span></div>',
      '<div id="tip">WASD / ok tuşları · fare dokunuş · gamepad · boşluk: ateş · R: yenile</div>',
      '<p id="msg" hidden></p>',
      (cfg.addLogo ? '<div id="logo" class="' + esc(cfg.logoPosition || 'top-right') + '">' + esc(cfg.logoText || 'XSX AI') + '</div>' : ''),
      '<div id="bar"><button type="button" id="start">Başlat</button><button type="button" id="again">Yeniden başlat</button><button type="button" id="vr">VR’a gir</button><button type="button" id="full">Tam ekran</button></div>',
      '<script>', gameScript(cfg), '</scr' + 'ipt>',
      '</body></html>'
    ].join('\n');
  }

  function formMarkup() {
    var themeOptions = Object.keys(THEMES).map(function (key) {
      return '<option value="' + key + '">' + esc(THEMES[key].label) + '</option>';
    }).join('');
    var goalOptions = Object.keys(GOALS).map(function (key) {
      return '<option value="' + key + '">' + esc(GOALS[key]) + '</option>';
    }).join('');
    var levelOptions = Object.keys(LEVELS).map(function (key) {
      return '<option value="' + key + '">' + esc(key.charAt(0).toUpperCase() + key.slice(1)) + '</option>';
    }).join('');
    return [
      '<h3>Oyun üretici · 3.1</h3>',
      '<p>Bir fikri seç, oyunu oluştur; tek dosyalık HTML olarak kaydedilir, önizlenir ve indirilir. Anahtar gerekmez; Nova ile fikir istersen kendi anahtarın kullanılır.</p>',
      '<div class="vr-game-fields">',
      '<label class="wide">Oyun adı<input id="vg-name" type="text" maxlength="60" value="XSX Macerası"></label>',
      '<label>Dünya<select id="vg-theme">' + themeOptions + '</select></label>',
      '<label>Hedef<select id="vg-goal">' + goalOptions + '</select></label>',
      '<label>Zorluk<select id="vg-level">' + levelOptions + '</select></label>',
      '<label>Süre (sn)<input id="vg-seconds" type="number" min="30" max="180" step="10" value="60"></label>',
      '<label class="wide"><input id="vg-add-logo" type="checkbox"> Logo ekle (varsayılan kapalı; alt/üst logo yok)</label>',
      '<label>Logo metni<input id="vg-logo-text" type="text" maxlength="40" value="XSX AI"></label>',
      '<label>Logo konumu<select id="vg-logo-position"><option value="top-right">Sağ üst</option><option value="top-left">Sol üst</option><option value="bottom-right">Sağ alt</option><option value="bottom-left">Sol alt</option></select></label>',
      '<label class="wide"><input id="vg-realistic" type="checkbox"> Gerçekçi mod (WebXR el/room desteği iste; cihaz desteği korunur)</label>',
      '<label class="wide"><input id="vg-home-scan" type="checkbox"> Ev taraması iste · odaya zombiler ekle (WebXR/bounded-floor; Meta sınırları korunur)</label>',
      '</div>',
      '<div class="vr-actions">',
      '<button type="button" class="vr-btn" id="vg-create">Oyunu oluştur</button>',
      '<button type="button" class="vr-btn vr-btn-ghost" id="vg-idea">Nova’dan fikir al</button>',
      '</div>',
      '<p id="vg-status" role="status">Oyun hazır.</p>',
      '<ul class="vr-game-list" id="vg-list"></ul>',
      '<iframe class="vr-game-frame" id="vg-frame" title="Oyun önizleme" src="game-run.html" sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock" allow="gamepad; xr-spatial-tracking"></iframe>'
    ].join('');
  }

  function renderList() {
    var listNode = $('vg-list');
    if (!listNode) return;
    var games = readStore();
    if (!games.length) {
      listNode.innerHTML = '<li><span>Henüz kayıtlı oyun yok.</span></li>';
      return;
    }
    listNode.innerHTML = games.map(function (game) {
      var id = esc(game.id);
      var meta = esc(game.cfg && game.cfg.title ? game.cfg.title : 'Oyun') + ' · ' +
        esc(game.cfg && THEMES[game.cfg.theme] ? THEMES[game.cfg.theme].label : '') + ' · ' +
        esc(game.cfg && GOALS[game.cfg.goal] ? GOALS[game.cfg.goal] : '');
      return '<li><span>' + meta + '</span><span>' +
        '<button type="button" data-vg-action="play" data-id="' + id + '">Oyna</button> ' +
        '<button type="button" data-vg-action="download" data-id="' + id + '">İndir</button> ' +
        '<button type="button" data-vg-action="delete" data-id="' + id + '">Sil</button></span></li>';
    }).join('');
  }

  function preview(html) {
    if (!frame || !frame.contentWindow) return;
    pendingHTML = html;
    try { frame.contentWindow.postMessage({ __xsxGameRun: true, html: html }, '*'); } catch (error) { /* iframe hazır değil */ }
  }

  function download(name, html) {
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = slug(name) + '.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function create(silent) {
    var cfg = currentConfig();
    var html = buildGameHTML(cfg);
    var games = readStore();
    var record = {
      id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 8),
      at: Date.now(),
      name: cfg.title,
      cfg: cfg,
      html: html
    };
    games.unshift(record);
    if (!writeStore(games)) {
      status('Oyun oluşturuldu ama cihazda kaydedilemedi; yine de indirebilirsin.');
    } else if (!silent) {
      status(cfg.title + ' oluşturuldu · önizleme başlatıldı · tek dosya olarak indirilebilir.');
    }
    renderList();
    preview(html);
    return record;
  }

  function novaIdea() {
    var S = window.XSXS;
    var hasKey = !!(S && S.generate && (S.hasProviderKey ? (S.hasProviderKey('openai') || S.hasProviderKey('google')) : false));
    if (!hasKey) {
      var localThemes = Object.keys(THEMES);
      var localGoals = Object.keys(GOALS);
      var picked = {
        title: 'Nova’nın fikri · ' + ['Yıldız Kaçakçısı', 'Neon Kovalamaca', 'Ormanın Kalbi', 'Zindan Koşusu'][Math.floor(Math.random() * 4)],
        theme: localThemes[Math.floor(Math.random() * localThemes.length)],
        goal: localGoals[Math.floor(Math.random() * localGoals.length)],
        level: ['kolay', 'normal', 'zor'][Math.floor(Math.random() * 3)],
        seconds: [60, 90, 120][Math.floor(Math.random() * 3)],
        addLogo: false,
        realistic: true,
        homeScan: false
      };
      fillForm(normalize(picked));
      status('Yerel fikir seçildi. Kendi Gemini/OpenAI anahtarını kaydedersen Nova özel fikir yazabilir.');
      return;
    }
    status('Nova oyun fikri yazıyor…');
    var system = 'Sen XSX AI VR için oyun fikri tasarımcısısın. SADECE geçerli JSON ver: ' +
      '{"title":"kısa oyun adı","theme":"space|city|forest|dungeon","goal":"topla|kac|savas","level":"kolay|normal|zor","seconds":60,"addLogo":false,"logoText":"XSX AI","logoPosition":"top-right","realistic":true,"homeScan":false}. ' +
      'seconds 30 ile 180 arasında olsun. Logo varsayılan kapalı; kullanıcı istemedikçe addLogo=false. Meta/WebXR sınırları, erişilebilirlik ve performans korunmalı. Şiddet, nefret veya telifli karakter yok.';
    S.generate({
      system: system,
      contents: [{ role: 'user', parts: [{ text: 'Meta Quest 3 ve tarayıcı için eğlenceli, özgün bir arcade oyun fikri öner.' }] }],
      temperature: 0.9,
      maxTokens: 300
    }).then(function (res) {
      var raw = String((res && res.text) || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '');
      var start = raw.indexOf('{');
      var end = raw.lastIndexOf('}');
      var parsed = null;
      if (start !== -1 && end > start) { try { parsed = JSON.parse(raw.slice(start, end + 1)); } catch (error) { parsed = null; } }
      if (!parsed) { status('Nova fikri okunamadı; yerel fikir kullanıldı.'); novaIdea(); return; }
      fillForm(normalize(parsed));
      status('Nova yeni bir oyun fikri önerdi. “Oyunu oluştur” ile tamamla.');
    }).catch(function (error) {
      status('Nova yanıt vermedi (' + (error && error.message ? error.message : 'bilinmeyen hata') + '); yerel fikir kullanıldı.');
      novaIdea();
    });
  }

  function init() {
    host = $('vr-game-builder');
    if (!host || host.dataset.ready === '1') return;
    host.dataset.ready = '1';
    host.innerHTML = formMarkup();
    frame = $('vg-frame');
    if (frame) frame.addEventListener('load', function () {
      if (pendingHTML) { try { frame.contentWindow.postMessage({ __xsxGameRun: true, html: pendingHTML }, '*'); } catch (error) { /* yoksay */ } pendingHTML = null; }
    });
    var createBtn = $('vg-create');
    if (createBtn) createBtn.addEventListener('click', function () { create(false); });
    var ideaBtn = $('vg-idea');
    if (ideaBtn) ideaBtn.addEventListener('click', novaIdea);
    var listNode = $('vg-list');
    if (listNode) listNode.addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-vg-action]');
      if (!btn) return;
      var games = readStore();
      var record = null;
      for (var i = 0; i < games.length; i++) { if (games[i].id === btn.getAttribute('data-id')) { record = games[i]; break; } }
      if (!record) return;
      var action = btn.getAttribute('data-vg-action');
      if (action === 'play') { fillForm(normalize(record.cfg)); preview(record.html); status(record.name + ' önizleniyor.'); }
      else if (action === 'download') { download(record.name, record.html); status(record.name + ' indirildi.'); }
      else if (action === 'delete') {
        writeStore(games.filter(function (item) { return item.id !== record.id; }));
        renderList();
        status(record.name + ' silindi.');
      }
    });
    renderList();
  }

  window.XSXVRGameBuilder = {
    init: init,
    build: buildGameHTML,
    normalize: normalize,
    onShow: renderList,
    create: create
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
