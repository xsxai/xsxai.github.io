/* XSX AI — Bilgisayarım (izinli, salt okunur tarama ve analiz) */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var sysInfo = null;
  var lastScan = null;
  var lastSummary = '';
  var busy = false;
  var analyzing = false;
  var aiText = '';
  var unsubscribe = null;

  function bridgeReady() {
    return !!(XSX.computer && XSX.computer.available());
  }

  function setStatus(text, tone) {
    if (!refs.scanPill) return;
    refs.scanPill.textContent = text;
    refs.scanPill.classList.toggle('is-busy', tone === 'busy');
  }

  function setProgress(text) {
    if (!refs.progress) return;
    refs.progress.hidden = !text;
    refs.progress.textContent = text || '';
  }

  function renderSystem() {
    if (!refs.specs) return;
    if (!sysInfo || !sysInfo.ok) {
      refs.specs.innerHTML = '<p class="hint">Sistem bilgisi okunamadı.</p>';
      return;
    }
    var rows = [];
    rows.push(['monitor', 'İşletim sistemi', sysInfo.osName || 'Bilinmiyor']);
    if (sysInfo.cpuModel) rows.push(['terminal', 'İşlemci', sysInfo.cpuModel + (sysInfo.cpuCores ? ' • ' + sysInfo.cpuCores + ' çekirdek' : '')]);
    if (sysInfo.memTotal) {
      rows.push(['database', 'Bellek', u.formatBytes(sysInfo.memTotal) + (sysInfo.memUsedPercent ? ' • %' + sysInfo.memUsedPercent + ' dolu' : '')]);
    }
    if (sysInfo.gpu && sysInfo.gpu.label) rows.push(['eye', 'Ekran kartı', sysInfo.gpu.label]);
    if (sysInfo.hostname) rows.push(['home', 'Cihaz', sysInfo.hostname + (sysInfo.user ? ' • ' + sysInfo.user : '')]);
    if (sysInfo.uptimeMs) rows.push(['clock', 'Açık kalma', Math.round(sysInfo.uptimeMs / 3600000) + ' saat']);
    refs.specs.innerHTML = rows.map(function (row) {
      return '<div class="cm-spec">' +
        '<span class="cm-spec-icon">' + XSX.icon(row[0]) + '</span>' +
        '<div><span>' + u.escapeHTML(row[1]) + '</span><strong>' + u.escapeHTML(row[2]) + '</strong></div>' +
      '</div>';
    }).join('');

    if (refs.sysPill) {
      refs.sysPill.textContent = sysInfo.local ? 'Tarayıcı bilgisi' : 'Masaüstü';
    }

    if (!refs.drives) return;
    if (!sysInfo.drives || !sysInfo.drives.length) {
      refs.drives.innerHTML = sysInfo.local
        ? '<p class="hint">Disk bilgisi yalnızca masaüstü uygulamasında okunur.</p>'
        : '';
      return;
    }
    refs.drives.innerHTML = sysInfo.drives.map(function (drive) {
      var tone = drive.percent >= 90 ? ' is-danger' : (drive.percent >= 75 ? ' is-warn' : '');
      return '<div class="cm-drive">' +
        '<div class="cm-drive-head"><strong>' + u.escapeHTML(drive.label) + '</strong>' +
          '<span>' + u.formatBytes(drive.free) + ' boş / ' + u.formatBytes(drive.total) + '</span></div>' +
        '<div class="cm-bar"><i class="' + tone.trim() + '" style="width:' + Math.min(100, Math.max(1, drive.percent)) + '%"></i></div>' +
      '</div>';
    }).join('');
  }

  function renderStats(scan) {
    if (!refs.stats) return;
    var tiles = [
      [String(scan.files), 'Dosya'],
      [String(scan.dirs), 'Klasör'],
      [u.formatBytes(scan.bytes), 'Toplam boyut'],
      [(scan.ms / 1000).toFixed(1) + ' sn', 'Tarama süresi']
    ];
    refs.stats.innerHTML = tiles.map(function (tile) {
      return '<div class="mini-stat"><strong>' + u.escapeHTML(tile[0]) + '</strong><span>' + u.escapeHTML(tile[1]) + '</span></div>';
    }).join('');
  }

  function loading(host, text) {
    if (!host) return;
    host.innerHTML = '<div class="files-loading"><span class="spinner"></span><span>' + u.escapeHTML(text) + '</span></div>';
  }

  function revealButton(target, label) {
    if (!bridgeReady() || !target) return '';
    return '<button type="button" class="cm-reveal" data-path="' + u.escapeHTML(target) + '" title="' + u.escapeHTML(label || 'Klasörde göster') + '" aria-label="' + u.escapeHTML(label || 'Klasörde göster') + '">' + XSX.icon('folder') + '</button>';
  }

  function renderFindings() {
    if (!refs.findings || !lastScan) return;
    var items = XSX.computer.findings(lastScan, sysInfo);
    if (!items.length) {
      refs.findings.innerHTML = '<p class="hint">Öneri üretmek için yeterli veri yok.</p>';
      return;
    }
    refs.findings.innerHTML = items.map(function (item) {
      return '<div class="cm-finding" data-tone="' + u.escapeHTML(item.tone) + '">' +
        '<span class="cm-dot"></span>' +
        '<div><strong>' + u.escapeHTML(item.title) + '</strong><p>' + u.escapeHTML(item.text) + '</p></div>' +
      '</div>';
    }).join('');
  }

  function rowsHTML(items, mapper) {
    return items.map(function (item, index) {
      return '<div class="cm-row">' +
        '<span class="cm-rank">' + (index + 1) + '</span>' +
        mapper(item) +
      '</div>';
    }).join('');
  }

  function renderLists() {
    if (!lastScan) return;
    var scan = lastScan;
    if (refs.folders) {
      loading(refs.folders, 'Klasörler hazırlanıyor…');
      var folders = scan.topFolders || [];
      refs.folders.innerHTML = folders.length
        ? rowsHTML(folders, function (row) {
            return '<div class="cm-row-main"><strong>' + u.escapeHTML(row.path) + '</strong><span>' + u.formatBytes(row.bytes) + ' • ' + row.files + ' dosya</span></div>' + revealButton(row.path);
          })
        : '<p class="hint">Klasör verisi yok.</p>';
    }
    if (refs.largest) {
      var largest = scan.largest || [];
      refs.largest.innerHTML = largest.length
        ? rowsHTML(largest, function (row) {
            return '<div class="cm-row-main"><strong>' + u.escapeHTML(row.name) + '</strong><span>' + u.escapeHTML(row.path) + ' • ' + u.formatBytes(row.size) + '</span></div>' + revealButton(row.path);
          })
        : '<p class="hint">Dosya verisi yok.</p>';
    }
    if (refs.recent) {
      var recent = scan.recent || [];
      refs.recent.innerHTML = recent.length
        ? rowsHTML(recent, function (row) {
            return '<div class="cm-row-main"><strong>' + u.escapeHTML(row.name) + '</strong><span>' + u.formatDate(row.mtime) + ' • ' + u.formatBytes(row.size) + '</span></div>' + revealButton(row.path);
          })
        : '<p class="hint">Tarih verisi yok.</p>';
    }
    if (refs.exts) {
      var exts = (scan.byExt || []).slice(0, 10);
      var top = Math.max.apply(null, exts.map(function (row) { return row.bytes; }).concat([1]));
      refs.exts.innerHTML = exts.length
        ? exts.map(function (row) {
            return '<div class="cm-ext">' +
              '<span>' + u.escapeHTML(row.ext) + '</span>' +
              '<div class="cm-bar"><i style="width:' + Math.max(2, Math.round(row.bytes / top * 100)) + '%"></i></div>' +
              '<em>' + u.formatBytes(row.bytes) + '</em>' +
            '</div>';
          }).join('')
        : '<p class="hint">Uzantı verisi yok.</p>';
    }
  }

  function renderAnalysis(text, note) {
    if (!refs.analysis) return;
    if (!text) {
      refs.analysis.innerHTML = '<p class="hint">Tarama sonrası “AI ile yorumla” düğmesine bas; özet yalnızca sayı istatistikleri olarak gönderilir.</p>';
      return;
    }
    var lines = String(text).split(/\r?\n/);
    var html = '';
    var inList = false;
    lines.forEach(function (line) {
      var value = line.trim();
      if (!value) {
        if (inList) { html += '</ul>'; inList = false; }
        return;
      }
      var heading = value.match(/^#{1,4}\s+(.+)$/);
      if (heading) {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<h4>' + inline(heading[1]) + '</h4>';
        return;
      }
      var bullet = value.match(/^[-*•]\s+(.+)$/);
      if (bullet) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += '<li>' + inline(bullet[1]) + '</li>';
        return;
      }
      if (inList) { html += '</ul>'; inList = false; }
      html += '<p>' + inline(value) + '</p>';
    });
    if (inList) html += '</ul>';
    if (note) html += '<p class="cm-note">' + u.escapeHTML(note) + '</p>';
    refs.analysis.innerHTML = html;
  }

  function inline(text) {
    return u.escapeHTML(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function updateButtons() {
    if (refs.scanBtn) {
      refs.scanBtn.disabled = busy || !bridgeReady();
      refs.scanBtn.innerHTML = XSX.icon(busy ? 'refresh' : 'search') + '<span>' + (busy ? 'Taranıyor…' : 'Taramayı başlat') + '</span>';
    }
    if (refs.analyzeBtn) {
      refs.analyzeBtn.disabled = busy || analyzing || !lastScan;
      refs.analyzeBtn.innerHTML = XSX.icon(analyzing ? 'refresh' : 'sparkles') + '<span>' + (analyzing ? 'Yorumlanıyor…' : 'AI ile yorumla') + '</span>';
    }
    if (refs.exportBtn) refs.exportBtn.disabled = !lastScan;
    if (refs.copyBtn) refs.copyBtn.disabled = !lastScan;
  }

  function updateConsent() {
    var scanOk = !!XSX.settings.computerScanConsent;
    var aiOk = !!XSX.settings.computerAiConsent;
    if (refs.scanConsent) refs.scanConsent.setAttribute('aria-checked', scanOk ? 'true' : 'false');
    if (refs.aiConsent) refs.aiConsent.setAttribute('aria-checked', aiOk ? 'true' : 'false');
    if (refs.consentHint) {
      refs.consentHint.textContent = scanOk
        ? 'Tarama izni açık. XSX yalnızca dosya adı, boyut, tür ve tarih bilgisi okur.'
        : 'Tarama izni kapalı. Açmadan hiçbir klasör okunmaz.';
      refs.consentHint.classList.toggle('is-ok', scanOk);
    }
  }

  function updateScope() {
    var scope = XSX.settings.computerScope === 'drives' ? 'drives' : 'user';
    if (refs.scope) {
      refs.scope.querySelectorAll('[data-scope]').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-scope') === scope);
      });
    }
  }

  function scan() {
    if (busy) return;
    if (!bridgeReady()) {
      XSX.notify.warn('Derin tarama masaüstü uygulamasında çalışır. Exe sürümünü aç.');
      return;
    }
    if (!XSX.settings.computerScanConsent) {
      XSX.notify.warn('Önce tarama iznini aç.');
      updateConsent();
      if (refs.scanConsent) refs.scanConsent.focus();
      return;
    }
    busy = true;
    updateButtons();
    setStatus('Taranıyor…', 'busy');
    setProgress('Klasörler okunuyor…');
    var started = Date.now();
    XSX.computer.scan(XSX.settings.computerScope).then(function (result) {
      lastScan = result;
      lastSummary = XSX.computer.summary(result, sysInfo);
      aiText = '';
      renderStats(result);
      renderFindings();
      renderLists();
      renderAnalysis('');
      setStatus('Tamamlandı');
      setProgress('Tarama bitti • ' + ((Date.now() - started) / 1000).toFixed(1) + ' sn' + (result.truncated ? ' • kısmi sonuç (' + result.truncated + ' sınırı)' : ''));
      XSX.notify.success(result.files + ' dosya tarandı.');
      try { XSX.bus.emit('computer:scanned', result); } catch (e) { /* yoksay */ }
    }).catch(function (error) {
      setStatus('Hata');
      setProgress('');
      XSX.notify.error(error.message || 'Tarama tamamlanamadı.');
    }).then(function () {
      busy = false;
      updateButtons();
    });
  }

  function analyze() {
    if (analyzing || !lastScan) return;
    if (!XSX.ai.isReady()) {
      XSX.notify.warn('AI analizi için Ayarlar’dan Gemini veya OpenAI anahtarı ekle.');
      return;
    }
    if (!XSX.settings.computerAiConsent) {
      XSX.notify.warn('Önce “Özeti seçili AI sağlayıcısına gönder” iznini aç.');
      if (refs.aiConsent) refs.aiConsent.focus();
      return;
    }
    analyzing = true;
    updateButtons();
    renderAnalysis('');
    loading(refs.analysis, XSX.ai.providerInfo().short + ' envanteri yorumluyor…');
    XSX.ai.analyzeComputer(lastSummary).then(function (text) {
      aiText = String(text || '').trim();
      if (!aiText) throw new Error('AI modeli boş yanıt döndürdü.');
      renderAnalysis(aiText);
      XSX.notify.success('Analiz hazır.');
    }).catch(function (error) {
      renderAnalysis('', 'Analiz üretilemedi: ' + (error.message || 'Bilinmeyen hata'));
      XSX.notify.error('Analiz üretilemedi: ' + (error.message || 'Bilinmeyen hata'));
    }).then(function () {
      analyzing = false;
      updateButtons();
    });
  }

  function report() {
    if (!lastScan) return '';
    var parts = [lastSummary];
    if (aiText) parts.push('\nAI ANALİZİ\n' + aiText);
    parts.push('\nOluşturma: ' + new Date().toLocaleString('tr-TR') + ' • XSX AI V1.0');
    return parts.join('\n');
  }

  function exportReport() {
    if (!lastScan) return;
    u.downloadText(report(), 'xsx-bilgisayar-raporu.txt', 'text/plain;charset=utf-8');
    XSX.notify.success('Rapor indirildi.');
  }

  function copyReport() {
    if (!lastScan) return;
    u.copyText(report()).then(function (ok) {
      if (ok) XSX.notify.success('Rapor panoya kopyalandı.');
      else XSX.notify.warn('Panoya kopyalanamadı.');
    });
  }

  function bind() {
    if (refs.scanBtn) refs.scanBtn.addEventListener('click', scan);
    if (refs.analyzeBtn) refs.analyzeBtn.addEventListener('click', analyze);
    if (refs.exportBtn) refs.exportBtn.addEventListener('click', exportReport);
    if (refs.copyBtn) refs.copyBtn.addEventListener('click', copyReport);

    if (refs.scanConsent) {
      refs.scanConsent.addEventListener('click', function () {
        var next = !XSX.settings.computerScanConsent;
        XSX.settings.set({ computerScanConsent: next });
        updateConsent();
        XSX.notify.info(next ? 'Tarama izni açıldı.' : 'Tarama izni kapatıldı.');
      });
    }
    if (refs.aiConsent) {
      refs.aiConsent.addEventListener('click', function () {
        var next = !XSX.settings.computerAiConsent;
        XSX.settings.set({ computerAiConsent: next });
        updateConsent();
        XSX.notify.info(next ? 'Envanter özeti seçili AI sağlayıcısına gönderilebilir.' : 'AI aktarımı kapatıldı.');
      });
    }
    if (refs.scope) {
      refs.scope.querySelectorAll('[data-scope]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          XSX.settings.set({ computerScope: btn.getAttribute('data-scope') });
          updateScope();
        });
      });
    }
    if (refs.lists) {
      refs.lists.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-path]');
        if (!btn) return;
        XSX.computer.reveal(btn.getAttribute('data-path')).then(function (res) {
          if (res && !res.ok) XSX.notify.warn(res.error || 'Klasör açılamadı.');
        }).catch(function () { XSX.notify.warn('Klasör açılamadı.'); });
      });
    }
  }

  function mount(host) {
    el = host;
    var desktop = bridgeReady();
    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">BİLGİSAYARIM</span>' +
          '<h2>Bilgisayarını tara, düzenini gör.</h2>' +
          '<p>Salt okunur envanter: dosya adları, boyutlar, türler ve tarihler. Dosya içerikleri okunmaz, hiçbir yere yüklenmez. Windows, Program Files ve AppData gibi sistem alanları taranmaz.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<span class="mode-chip" data-role="sys-pill">—</span>' +
          '<span class="mode-chip" data-role="scan-pill">Hazır</span>' +
        '</div>' +
      '</div>' +
      '<div class="notice notice-safe cm-safe">' + XSX.icon('shield') +
        '<div><strong>Gizlilik</strong><p>Tarama yalnızca senin izninle başlar. Seçili AI sağlayıcısına yalnızca sayısal özet gönderilir; dosya yolları “~” ile kısaltılır, içerik asla gönderilmez.</p></div>' +
      '</div>' +
      '<div class="cm-grid">' +
        '<section class="card cm-system">' +
          '<div class="card-head"><h3>Sistem</h3><span class="count-pill">Donanım</span></div>' +
          '<div class="card-pad">' +
            '<div class="cm-specs" data-role="specs"></div>' +
            '<div class="cm-drives" data-role="drives"></div>' +
          '</div>' +
        '</section>' +
        '<section class="card cm-scan">' +
          '<div class="card-head"><h3>Tarama</h3><span class="count-pill" data-role="scan-live">Salt okunur</span></div>' +
          '<div class="card-pad">' +
            '<button type="button" class="switch-row" data-role="scan-consent" role="switch" aria-checked="false"><span class="switch" aria-hidden="true"></span><span>Dosya envanteri taramasına izin ver</span></button>' +
            '<p class="hint cm-consent-hint" data-role="consent-hint"></p>' +
            '<div class="field">' +
              '<span class="label">Kapsam</span>' +
              '<div class="segmented cm-scope" data-role="scope">' +
                '<button type="button" class="seg-btn" data-scope="user">Ev klasörü</button>' +
                '<button type="button" class="seg-btn" data-scope="drives">Tüm sürücüler</button>' +
              '</div>' +
              '<span class="hint">Ev klasörü ~2-8 sn sürer. Tüm sürücüler daha uzun sürer ve daha fazla alan okur.</span>' +
            '</div>' +
            '<div class="cm-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" data-role="scan">' + XSX.icon('search') + '<span>Taramayı başlat</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="export" disabled>' + XSX.icon('download') + '<span>Rapor indir</span></button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-role="copy" disabled>' + XSX.icon('copy') + '<span>Kopyala</span></button>' +
            '</div>' +
            '<p class="cm-progress" data-role="progress" hidden></p>' +
            '<div class="cm-stats" data-role="stats"></div>' +
          '</div>' +
        '</section>' +
        '<section class="card cm-findings">' +
          '<div class="card-head"><h3>Yerel bulgular</h3><span class="count-pill">Anında</span></div>' +
          '<div class="card-pad cm-finding-list" data-role="findings">' +
            '<p class="hint">Tarama sonrası en büyük tür, eski dosyalar, boş klasörler ve disk doluluğu burada özetlenir.</p>' +
          '</div>' +
        '</section>' +
        '<section class="card cm-analysis">' +
          '<div class="card-head"><h3>AI analizi</h3><span class="count-pill" data-role="ai-pill">AI</span></div>' +
          '<div class="card-pad">' +
            '<button type="button" class="switch-row" data-role="ai-consent" role="switch" aria-checked="false"><span class="switch" aria-hidden="true"></span><span>Sayısal envanter özetini seçili AI sağlayıcısına gönder</span></button>' +
            '<div class="cm-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" data-role="analyze" disabled>' + XSX.icon('sparkles') + '<span>AI ile yorumla</span></button>' +
            '</div>' +
            '<div class="cm-analysis-body" data-role="analysis">' +
              '<p class="hint">Tarama sonrası “AI ile yorumla” düğmesine bas; özet yalnızca sayı istatistikleri olarak gönderilir.</p>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<div class="cm-lists" data-role="lists">' +
          '<section class="card">' +
            '<div class="card-head"><h3>En büyük klasörler</h3><span class="count-pill">yaklaşık</span></div>' +
            '<div class="card-pad cm-list" data-role="folders"><p class="hint">Tarama bekleniyor.</p></div>' +
          '</section>' +
          '<section class="card">' +
            '<div class="card-head"><h3>En büyük dosyalar</h3><span class="count-pill">ilk 14</span></div>' +
            '<div class="card-pad cm-list" data-role="largest"><p class="hint">Tarama bekleniyor.</p></div>' +
          '</section>' +
          '<section class="card">' +
            '<div class="card-head"><h3>Son değişenler</h3><span class="count-pill">ilk 14</span></div>' +
            '<div class="card-pad cm-list" data-role="recent"><p class="hint">Tarama bekleniyor.</p></div>' +
          '</section>' +
          '<section class="card">' +
            '<div class="card-head"><h3>Uzantı dağılımı</h3><span class="count-pill">boyuta göre</span></div>' +
            '<div class="card-pad cm-exts" data-role="exts"><p class="hint">Tarama bekleniyor.</p></div>' +
          '</section>' +
        '</div>' +
      '</div>';

    refs.specs = el.querySelector('[data-role="specs"]');
    refs.drives = el.querySelector('[data-role="drives"]');
    refs.sysPill = el.querySelector('[data-role="sys-pill"]');
    refs.scanPill = el.querySelector('[data-role="scan-pill"]');
    refs.scanConsent = el.querySelector('[data-role="scan-consent"]');
    refs.aiConsent = el.querySelector('[data-role="ai-consent"]');
    refs.consentHint = el.querySelector('[data-role="consent-hint"]');
    refs.scope = el.querySelector('[data-role="scope"]');
    refs.scanBtn = el.querySelector('[data-role="scan"]');
    refs.analyzeBtn = el.querySelector('[data-role="analyze"]');
    refs.exportBtn = el.querySelector('[data-role="export"]');
    refs.copyBtn = el.querySelector('[data-role="copy"]');
    refs.progress = el.querySelector('[data-role="progress"]');
    refs.stats = el.querySelector('[data-role="stats"]');
    refs.findings = el.querySelector('[data-role="findings"]');
    refs.analysis = el.querySelector('[data-role="analysis"]');
    refs.lists = el.querySelector('[data-role="lists"]');
    refs.folders = el.querySelector('[data-role="folders"]');
    refs.largest = el.querySelector('[data-role="largest"]');
    refs.recent = el.querySelector('[data-role="recent"]');
    refs.exts = el.querySelector('[data-role="exts"]');

    bind();
    updateConsent();
    updateScope();
    updateButtons();
    try {
      XSX.bus.on('settings:changed', function () {
        updateConsent();
        updateScope();
      });
    } catch (e) { /* yoksay */ }

    if (!desktop) {
      var notice = document.createElement('div');
      notice.className = 'notice is-error cm-not-supported';
      notice.innerHTML = XSX.icon('alert') + '<div><strong>Tarayıcı sürümünde disk taraması kapalı</strong><p>Güvenlik nedeniyle tarayıcılar sabit diske erişemez. Sistem bilgisi ve diğer özellikler çalışır; derin envanter için XSX AI masaüstü uygulamasını aç.</p></div>';
      var safe = el.querySelector('.cm-safe');
      if (safe) safe.insertAdjacentElement('afterend', notice);
    }

    unsubscribe = XSX.computer.subscribe(function (progress) {
      if (!busy) return;
      setProgress('Taranıyor: ' + progress.files + ' dosya • ' + progress.dirs + ' klasör • ' + u.formatBytes(progress.bytes));
    });

    XSX.computer.info().then(function (data) {
      sysInfo = data;
      renderSystem();
    });
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.computer = {
    key: 'computer',
    title: 'Bilgisayarım',
    subtitle: 'Salt okunur tarama, envanter ve analiz',
    icon: 'monitor',
    group: 'SİSTEM',
    order: 8.5,
    mount: mount,
    onShow: function (params) {
      updateConsent();
      updateScope();
      updateButtons();
      if (params && params.action === 'scan') scan();
      if (params && params.action === 'analyze') { if (lastScan) analyze(); else scan(); }
    },
    onHide: function () {
      if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    }
  };
})(window.XSX = window.XSX || {});
