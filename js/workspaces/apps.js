/* XSX AI — Dinamik Uygulamalar çalışma alanı */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var stor = XSX.storage;
  var el = null;
  var refs = {};
  var query = '';

  function openUrl(url) {
    var win = null;
    try { win = window.open(url, '_blank'); } catch (e) { win = null; }
    if (!win) {
      XSX.notify.warn('Yeni sekme açılamadı. Tarayıcı açılır pencereleri engellemiş olabilir.');
      return false;
    }
    try { win.opener = null; } catch (e) { /* yoksay */ }
    return true;
  }

  function matches(text) {
    if (!query) return true;
    return u.fold(String(text || '')).indexOf(query) !== -1;
  }

  function siteCard(site) {
    var card = document.createElement('article');
    card.className = 'app-card';
    card.style.setProperty('--app-color', site.color || '#2ee6d6');
    card.innerHTML =
      '<div class="app-card-top">' +
        '<span class="app-icon">' + XSX.icon(site.icon) + '</span>' +
        '<div class="app-card-id">' +
          '<h3>' + u.escapeHTML(site.name) + ' <span class="mini-tag">' + u.escapeHTML(site.tag) + '</span></h3>' +
          '<span class="app-host">' + u.escapeHTML(site.host) + '</span>' +
        '</div>' +
      '</div>' +
      '<p>' + u.escapeHTML(site.description) + '</p>' +
      '<div class="app-card-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-open>' + XSX.icon('external') + '<span>Yeni sekmede aç</span></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-search>' + XSX.icon('search') + '<span>Ara</span></button>' +
      '</div>';
    card.querySelector('[data-open]').addEventListener('click', function () {
      if (openUrl(site.url)) XSX.notify.success(site.name + ' yeni sekmede açıldı.');
    });
    card.querySelector('[data-search]').addEventListener('click', function () { siteSearchModal(site); });
    return card;
  }

  function toolCard(app) {
    var card = document.createElement('article');
    card.className = 'app-card app-card-tool';
    card.style.setProperty('--app-color', '#2ee6d6');
    card.innerHTML =
      '<div class="app-card-top">' +
        '<span class="app-icon">' + XSX.icon(app.icon) + '</span>' +
        '<div class="app-card-id">' +
          '<h3>' + u.escapeHTML(app.name) + '</h3>' +
          '<span class="app-host">Yerel araç • çevrimdışı</span>' +
        '</div>' +
      '</div>' +
      '<p>' + u.escapeHTML(app.description) + '</p>' +
      '<div class="app-card-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-tool>' + XSX.icon('play') + '<span>Aç</span></button>' +
      '</div>';
    card.querySelector('[data-tool]').addEventListener('click', function () { openTool(app.id); });
    return card;
  }

  function render() {
    if (!refs.webGrid) return;
    var sites = (XSX.sites || []).filter(function (site) {
      return matches(site.name) || matches(site.host) || matches(site.tag) || matches(site.description) || matches(site.aliases.join(' '));
    });
    var apps = (XSX.internalApps || []).filter(function (app) {
      return matches(app.name) || matches(app.description) || matches((app.keywords || []).join(' '));
    });

    refs.webGrid.innerHTML = '';
    sites.forEach(function (site) { refs.webGrid.appendChild(siteCard(site)); });
    refs.toolGrid.innerHTML = '';
    apps.forEach(function (app) { refs.toolGrid.appendChild(toolCard(app)); });

    refs.webEmpty.hidden = sites.length > 0;
    refs.toolEmpty.hidden = apps.length > 0;
    refs.webCount.textContent = sites.length + ' uygulama';
    if (refs.webCountPill) refs.webCountPill.textContent = sites.length;
    refs.toolCount.textContent = apps.length + ' araç';
    refs.noResults.hidden = !(query && !sites.length && !apps.length);
  }

  function siteSearchModal(site) {
    var body = document.createElement('div');
    body.innerHTML =
      '<p class="hint">Arama, ' + u.escapeHTML(site.name) + ' üzerinde yeni bir sekmede açılır. XSX tarayıcı izinlerini aşmaya çalışmaz.</p>' +
      '<div class="field" style="margin-top:10px">' +
        '<label class="label" for="site-search-input">Arama sorgusu</label>' +
        '<input class="input" id="site-search-input" data-autofocus maxlength="180" placeholder="Örn. yapay zeka haberleri" />' +
      '</div>';
    var input = body.querySelector('#site-search-input');

    function submit() {
      var value = input.value.trim();
      if (!value) {
        input.focus();
        XSX.notify.warn('Arama için bir şey yaz.');
        return false;
      }
      if (openUrl(site.search + encodeURIComponent(value))) {
        XSX.notify.success(site.name + ' üzerinde “' + u.truncate(value, 40) + '” aranıyor.');
        XSX.closeModal();
      }
      return true;
    }

    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); submit(); }
    });

    XSX.modal({
      title: site.name + ' üzerinde ara',
      subtitle: site.host,
      body: body,
      actions: [
        { label: 'Vazgeç', variant: 'ghost' },
        { label: 'Ara', icon: 'search', variant: 'primary', onClick: submit }
      ]
    });
  }

  /* — Hesap makinesi — */
  function openCalculator() {
    var expression = '';
    var body = document.createElement('div');
    body.className = 'calc';
    body.innerHTML =
      '<div class="calc-screen" aria-live="polite">' +
        '<div class="calc-expr" data-calc-expr>0</div>' +
        '<div class="calc-result" data-calc-result></div>' +
      '</div>' +
      '<div class="calc-grid">' +
        '<button type="button" class="calc-key is-fn" data-key="C">C</button>' +
        '<button type="button" class="calc-key is-fn" data-key="(">(</button>' +
        '<button type="button" class="calc-key is-fn" data-key=")">)</button>' +
        '<button type="button" class="calc-key is-op" data-key="÷">÷</button>' +
        '<button type="button" class="calc-key" data-key="7">7</button>' +
        '<button type="button" class="calc-key" data-key="8">8</button>' +
        '<button type="button" class="calc-key" data-key="9">9</button>' +
        '<button type="button" class="calc-key is-op" data-key="×">×</button>' +
        '<button type="button" class="calc-key" data-key="4">4</button>' +
        '<button type="button" class="calc-key" data-key="5">5</button>' +
        '<button type="button" class="calc-key" data-key="6">6</button>' +
        '<button type="button" class="calc-key is-op" data-key="−">−</button>' +
        '<button type="button" class="calc-key" data-key="1">1</button>' +
        '<button type="button" class="calc-key" data-key="2">2</button>' +
        '<button type="button" class="calc-key" data-key="3">3</button>' +
        '<button type="button" class="calc-key is-op" data-key="+">+</button>' +
        '<button type="button" class="calc-key is-wide" data-key="0">0</button>' +
        '<button type="button" class="calc-key" data-key=".">.</button>' +
        '<button type="button" class="calc-key" data-key="⌫">⌫</button>' +
        '<button type="button" class="calc-key is-eq" data-key="=">=</button>' +
      '</div>' +
      '<p class="hint calc-hint">Klavye de çalışır: sayılar, + − * / ( ) Enter, Backspace.</p>';

    var exprEl = body.querySelector('[data-calc-expr]');
    var resultEl = body.querySelector('[data-calc-result]');

    function paint() {
      exprEl.textContent = expression || '0';
    }

    function calculate() {
      if (!expression.trim()) return;
      var safe = expression.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
      try {
        var value = XSX.localEngine.evaluateExpression(safe);
        if (typeof value !== 'number' || !isFinite(value)) throw new Error('geçersiz sonuç');
        var rounded = Math.round(value * 1e10) / 1e10;
        resultEl.textContent = '= ' + String(rounded).replace('.', ',');
        expression = String(rounded);
        paint();
      } catch (error) {
        resultEl.textContent = 'Hatalı ifade';
        resultEl.classList.add('is-error');
        setTimeout(function () { resultEl.classList.remove('is-error'); }, 900);
        return;
      }
      resultEl.classList.add('is-ok');
      setTimeout(function () { resultEl.classList.remove('is-ok'); }, 500);
    }

    function press(key) {
      resultEl.textContent = '';
      if (key === 'C') { expression = ''; paint(); return; }
      if (key === '⌫') { expression = expression.slice(0, -1); paint(); return; }
      if (key === '=') { calculate(); return; }
      if (expression.length >= 42) return;
      expression += key;
      paint();
    }

    body.querySelectorAll('[data-key]').forEach(function (btn) {
      btn.addEventListener('click', function () { press(btn.getAttribute('data-key')); });
    });

    function onKey(event) {
      var key = event.key;
      var mapped = null;
      if (/^[0-9.]$/.test(key)) mapped = key;
      else if (key === '+' || key === '-' || key === '*' || key === '/') mapped = key === '-' ? '−' : key === '*' ? '×' : key === '/' ? '÷' : '+';
      else if (key === '(' || key === ')') mapped = key;
      else if (key === 'Enter' || key === '=') mapped = '=';
      else if (key === 'Backspace') mapped = '⌫';
      else if (key.toLowerCase() === 'c') mapped = 'C';
      if (!mapped) return;
      event.preventDefault();
      press(mapped);
    }

    XSX.modal({
      title: 'Hesap Makinesi',
      subtitle: 'Güvenli ifade değerlendirme • cihazında çalışır',
      body: body,
      size: 'sm',
      actions: [{ label: 'Kapat', variant: 'ghost' }],
      onMount: function () { document.addEventListener('keydown', onKey); },
      onClose: function () { document.removeEventListener('keydown', onKey); }
    });
  }

  /* — Not defteri — */
  function loadNote() {
    var value = stor.get(stor.KEYS.notes, null);
    if (typeof value === 'string') return value;
    if (value && typeof value.text === 'string') return value.text;
    return '';
  }

  function openNotes() {
    var body = document.createElement('div');
    body.className = 'notes-tool';
    body.innerHTML =
      '<textarea class="textarea notes-area" data-autofocus maxlength="20000" placeholder="Aklındakini buraya yaz. Notlar yalnızca bu tarayıcıda saklanır."></textarea>' +
      '<div class="notes-foot">' +
        '<span class="notes-status" data-note-status>Bu cihazda saklanır</span>' +
        '<span class="notes-count" data-note-count>0 karakter</span>' +
      '</div>';
    var area = body.querySelector('.notes-area');
    var status = body.querySelector('[data-note-status]');
    var count = body.querySelector('[data-note-count]');
    area.value = loadNote();
    count.textContent = area.value.length + ' karakter';

    var timer = null;
    function save() {
      timer = null;
      var ok = stor.set(stor.KEYS.notes, { text: area.value, updatedAt: Date.now() });
      status.textContent = ok ? 'Kaydedildi • yalnızca bu cihazda' : 'Kaydedilemedi (depolama dolu olabilir)';
      status.classList.toggle('is-error', !ok);
    }

    area.addEventListener('input', function () {
      count.textContent = area.value.length + ' karakter';
      status.textContent = 'Kaydediliyor…';
      status.classList.remove('is-error');
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, 450);
    });

    XSX.modal({
      title: 'Not Defteri',
      subtitle: 'Yerel not • otomatik kayıt',
      body: body,
      size: 'lg',
      actions: [
        { label: 'Kapat', variant: 'ghost' },
        {
          label: 'Temizle', icon: 'trash', variant: 'ghost',
          onClick: function () {
            if (!area.value.trim()) { XSX.notify.info('Not zaten boş.'); return false; }
            var first = area.dataset.confirmClear === '1';
            if (!first) {
              area.dataset.confirmClear = '1';
              XSX.notify.warn('Temizlemek için “Temizle” düğmesine bir kez daha bas.');
              return false;
            }
            area.value = '';
            delete area.dataset.confirmClear;
            count.textContent = '0 karakter';
            save();
            XSX.notify.success('Not temizlendi.');
            return false;
          }
        },
        {
          label: 'İndir', icon: 'download', variant: 'primary',
          onClick: function () {
            if (timer) { clearTimeout(timer); save(); }
            if (!area.value.trim()) { XSX.notify.warn('İndirilecek not yok.'); return false; }
            u.downloadText('xsx-not-' + Date.now() + '.txt', area.value);
            XSX.notify.success('Not indirildi.');
          }
        }
      ],
      onClose: function () {
        if (timer) { clearTimeout(timer); save(); }
      }
    });
  }

  /* — Kronometre — */
  function openStopwatch() {
    var body = document.createElement('div');
    body.className = 'stopwatch';
    body.innerHTML =
      '<div class="sw-time" data-sw-time>00:00.00</div>' +
      '<div class="sw-actions">' +
        '<button type="button" class="btn btn-primary" data-sw-toggle>' + XSX.icon('play') + '<span>Başlat</span></button>' +
        '<button type="button" class="btn btn-ghost" data-sw-lap disabled>' + XSX.icon('plus') + '<span>Tur</span></button>' +
        '<button type="button" class="btn btn-ghost" data-sw-reset>' + XSX.icon('refresh') + '<span>Sıfırla</span></button>' +
      '</div>' +
      '<div class="sw-laps" data-sw-laps><div class="empty-state small"><p>Henüz tur kaydı yok. Başlat ve “Tur” ile süreleri yakala.</p></div></div>';

    var timeEl = body.querySelector('[data-sw-time]');
    var toggleBtn = body.querySelector('[data-sw-toggle]');
    var lapBtn = body.querySelector('[data-sw-lap]');
    var resetBtn = body.querySelector('[data-sw-reset]');
    var lapsEl = body.querySelector('[data-sw-laps]');
    var startedAt = 0;
    var elapsed = 0;
    var running = false;
    var timer = null;
    var laps = [];

    function format(ms) {
      var total = Math.max(0, ms);
      var minutes = Math.floor(total / 60000);
      var seconds = Math.floor((total % 60000) / 1000);
      var cs = Math.floor((total % 1000) / 10);
      return (minutes < 10 ? '0' : '') + minutes + ':' +
        (seconds < 10 ? '0' : '') + seconds + '.' + (cs < 10 ? '0' : '') + cs;
    }

    function current() { return elapsed + (running ? Date.now() - startedAt : 0); }

    function paint() {
      timeEl.textContent = format(current());
    }

    function renderLaps() {
      if (!laps.length) {
        lapsEl.innerHTML = '<div class="empty-state small"><p>Henüz tur kaydı yok. Başlat ve “Tur” ile süreleri yakala.</p></div>';
        return;
      }
      lapsEl.innerHTML = '';
      laps.forEach(function (ms, index) {
        var row = document.createElement('div');
        row.className = 'sw-lap';
        row.innerHTML = '<span>Tur ' + (laps.length - index) + '</span><strong>' + format(ms) + '</strong>';
        lapsEl.appendChild(row);
      });
    }

    function start() {
      running = true;
      startedAt = Date.now();
      toggleBtn.innerHTML = XSX.icon('stop') + '<span>Duraklat</span>';
      lapBtn.disabled = false;
      timer = setInterval(paint, 33);
    }

    function pause() {
      if (!running) return;
      elapsed = current();
      running = false;
      clearInterval(timer);
      timer = null;
      toggleBtn.innerHTML = XSX.icon('play') + '<span>Devam et</span>';
      lapBtn.disabled = true;
      paint();
    }

    toggleBtn.addEventListener('click', function () { running ? pause() : start(); });
    lapBtn.addEventListener('click', function () {
      if (!running) return;
      laps.unshift(current());
      renderLaps();
    });
    resetBtn.addEventListener('click', function () {
      running = false;
      clearInterval(timer);
      timer = null;
      elapsed = 0;
      laps = [];
      toggleBtn.innerHTML = XSX.icon('play') + '<span>Başlat</span>';
      lapBtn.disabled = true;
      paint();
      renderLaps();
      XSX.notify.info('Kronometre sıfırlandı.');
    });

    XSX.modal({
      title: 'Kronometre',
      subtitle: 'Tur kaydı destekli',
      body: body,
      size: 'sm',
      actions: [{ label: 'Kapat', variant: 'ghost' }],
      onClose: function () { if (timer) clearInterval(timer); }
    });
  }

  /* — Renk paleti — */
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s /= 100; l /= 100;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs((h / 60) % 2 - 1));
    var m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    function part(v) {
      var value = Math.round((v + m) * 255);
      var hex = value.toString(16).toUpperCase();
      return hex.length === 1 ? '0' + hex : hex;
    }
    return '#' + part(r) + part(g) + part(b);
  }

  function hexToHsl(hex) {
    var clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return { h: 172, s: 72, l: 55 };
    var r = parseInt(clean.slice(0, 2), 16) / 255;
    var g = parseInt(clean.slice(2, 4), 16) / 255;
    var b = parseInt(clean.slice(4, 6), 16) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0;
    var l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function openPalette() {
    var body = document.createElement('div');
    body.className = 'palette-tool';
    body.innerHTML =
      '<div class="palette-controls">' +
        '<div class="field">' +
          '<label class="label" for="palette-base">Ana renk</label>' +
          '<input type="color" class="color-input" id="palette-base" value="#2EE6D6" />' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-palette-new>' + XSX.icon('refresh') + '<span>Yeni palet</span></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-palette-copy>' + XSX.icon('copy') + '<span>CSS kopyala</span></button>' +
      '</div>' +
      '<div class="palette-strip" data-palette-strip></div>' +
      '<p class="hint">Renk kutusuna tıklayarak kodu kopyalayabilirsin.</p>';

    var baseInput = body.querySelector('#palette-base');
    var strip = body.querySelector('[data-palette-strip]');
    var colors = [];

    function build(hue) {
      colors = [hue, hue + 16, hue - 16, hue + 38, hue - 38].map(function (h, i) {
        return hslToHex(h, [78, 68, 84, 62, 72][i], [58, 66, 48, 70, 40][i]);
      });
      strip.innerHTML = '';
      colors.forEach(function (color) {
        var swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'swatch';
        swatch.style.background = color;
        swatch.dataset.color = color;
        swatch.innerHTML = '<span>' + color + '</span>';
        swatch.addEventListener('click', function () {
          u.copyText(color).then(function () { XSX.notify.success(color + ' kopyalandı.'); })
            .catch(function () { XSX.notify.warn('Renk kopyalanamadı.'); });
        });
        strip.appendChild(swatch);
      });
    }

    baseInput.addEventListener('input', function () {
      build(hexToHsl(baseInput.value).h);
    });

    body.querySelector('[data-palette-new]').addEventListener('click', function () {
      var hue = Math.floor(Math.random() * 360);
      baseInput.value = hslToHex(hue, 78, 58);
      build(hue);
    });

    body.querySelector('[data-palette-copy]').addEventListener('click', function () {
      var css = ':root {\n' + colors.map(function (color, index) {
        return '  --color-' + (index + 1) + ': ' + color + ';';
      }).join('\n') + '\n}';
      u.copyText(css).then(function () { XSX.notify.success('CSS değişkenleri kopyalandı.'); })
        .catch(function () { XSX.notify.warn('Panoya kopyalanamadı.'); });
    });

    XSX.modal({
      title: 'Renk Paleti',
      subtitle: 'Uyumlu tonlar üret • kodu kopyala',
      body: body,
      size: 'lg',
      actions: [{ label: 'Kapat', variant: 'ghost' }]
    });

    build(172);
  }

  function openTool(id) {
    var app = XSX.appById(id);
    if (!app) {
      XSX.notify.warn('Bu araç bulunamadı.');
      return;
    }
    if (XSX.openWorkspace) XSX.openWorkspace('apps');
    if (id === 'calculator') openCalculator();
    else if (id === 'notes') openNotes();
    else if (id === 'stopwatch') openStopwatch();
    else if (id === 'palette') openPalette();
    else XSX.notify.warn('Bu araç henüz uygulanmadı.');
  }

  function runCommand(text) {
    var command = XSX.commands.parse(text);
    if (!command) {
      XSX.notify.info('Bu komut anlaşılamadı. Örnek: “YouTube aç”.');
      return;
    }
    var result = XSX.commands.execute(command);
    if (result.ok) XSX.notify.success(result.message);
    else XSX.notify.warn(result.message);
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">DİNAMİK UYGULAMALAR</span>' +
          '<h2>Tek komutla aç, tarayıcıda kal.</h2>' +
          '<p>Web uygulamaları yeni sekmede açılır; yerel araçlar bu sayfada çalışır. XSX tarayıcı güvenlik sınırlarını aşmaz, izinsiz uygulama yüklemez.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-apps-help>' + XSX.icon('info') + '<span>Komutlar</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="app-command-bar">' +
        '<span class="command-label">Hızlı komut:</span>' +
        '<button type="button" class="command-chip" data-cmd="YouTube aç">' + XSX.icon('play') + '<span>YouTube aç</span></button>' +
        '<button type="button" class="command-chip" data-cmd="Google\'da yapay zeka ara">' + XSX.icon('search') + '<span>Google’da ara</span></button>' +
        '<button type="button" class="command-chip" data-cmd="Hesap makinesi aç">' + XSX.icon('calculator') + '<span>Hesap makinesi</span></button>' +
        '<button type="button" class="command-chip" data-cmd="Yeni sekme aç">' + XSX.icon('plus') + '<span>Yeni sekme</span></button>' +
      '</div>' +
      '<div class="apps-toolbar">' +
        '<div class="search-field">' + XSX.icon('search') +
          '<input type="search" class="input" data-role="apps-search" placeholder="Uygulama veya araç ara…" aria-label="Uygulama ara" />' +
        '</div>' +
        '<span class="apps-stat" data-role="web-count">0 uygulama</span>' +
      '</div>' +
      '<div class="apps-section-head">' +
        '<h3>Web Uygulamaları</h3>' +
        '<span class="count-pill" data-role="web-count-pill">0</span>' +
      '</div>' +
      '<div class="apps-grid" data-role="web-grid"></div>' +
      '<div class="empty-state" data-role="web-empty" hidden><strong>Eşleşen web uygulaması yok</strong><p>Aramayı temizleyip tekrar dene.</p></div>' +
      '<div class="apps-section-head">' +
        '<h3>Yerel Araçlar</h3>' +
        '<span class="count-pill" data-role="tool-count-pill">0</span>' +
      '</div>' +
      '<div class="apps-grid" data-role="tool-grid"></div>' +
      '<div class="empty-state" data-role="tool-empty" hidden><strong>Eşleşen araç yok</strong><p>Aramayı temizleyip tekrar dene.</p></div>' +
      '<div class="empty-state" data-role="no-results" hidden><strong>Sonuç bulunamadı</strong><p>Farklı bir kelimeyle ara veya kataloğu temizle.</p></div>' +
      '<div class="notice notice-safe">' +
        XSX.icon('shield') +
        '<div><strong>Güvenlik notu</strong><p>XSX yalnızca senin onayınla yeni sekme açar. Bilgisayarına uygulama yüklemez, dosya silmez veya sistem ayarı değiştirmez.</p></div>' +
      '</div>';

    refs.webGrid = el.querySelector('[data-role="web-grid"]');
    refs.toolGrid = el.querySelector('[data-role="tool-grid"]');
    refs.webEmpty = el.querySelector('[data-role="web-empty"]');
    refs.toolEmpty = el.querySelector('[data-role="tool-empty"]');
    refs.noResults = el.querySelector('[data-role="no-results"]');
    refs.webCount = el.querySelector('[data-role="web-count"]');
    refs.webCountPill = el.querySelector('[data-role="web-count-pill"]');
    refs.toolCount = el.querySelector('[data-role="tool-count-pill"]');
    var search = el.querySelector('[data-role="apps-search"]');

    search.addEventListener('input', u.debounce(function () {
      query = u.fold(search.value.trim());
      render();
    }, 120));

    el.querySelectorAll('[data-cmd]').forEach(function (btn) {
      btn.addEventListener('click', function () { runCommand(btn.getAttribute('data-cmd')); });
    });

    el.querySelector('[data-apps-help]').addEventListener('click', function () {
      XSX.modal({
        title: 'Uygulama komutları',
        subtitle: 'Sohbette veya burada yazabilirsin',
        body:
          '<div class="command-help">' +
            '<div class="command-help-row"><code>YouTube aç</code><span>Siteyi yeni sekmede açar.</span></div>' +
            '<div class="command-help-row"><code>Google\'da hava durumu ara</code><span>Google araması başlatır.</span></div>' +
            '<div class="command-help-row"><code>Yeni sekme aç</code><span>Boş sekme açar.</span></div>' +
            '<div class="command-help-row"><code>Hesap makinesi aç</code><span>Yerel aracı başlatır.</span></div>' +
            '<div class="command-help-row"><code>Not defteri aç</code><span>Notlarını açar.</span></div>' +
            '<p class="hint">XSX, tarayıcı güvenlik duvarını aşmaya çalışmaz. Açılır pencereler engellenirse tarayıcı izinlerinden bu siteye izin ver.</p>' +
          '</div>',
        actions: [{ label: 'Anladım', variant: 'primary' }]
      });
    });

    render();
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.apps = {
    key: 'apps',
    title: 'Dinamik Uygulamalar',
    subtitle: 'Web siteleri ve yerel araçlar',
    icon: 'apps',
    group: 'ÜRETİM',
    order: 3,
    mount: mount
  };

  XSX.appsWorkspace = {
    openTool: openTool
  };
})(window.XSX = window.XSX || {});
