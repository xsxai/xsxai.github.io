/* XSX AI — Bilgisayar envanteri (salt okunur, izinli tarama) */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var bridge = window.xsxDesktop && window.xsxDesktop.computer ? window.xsxDesktop.computer : null;

  var CATEGORIES = [
    { key: 'Görsel', exts: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg', '.heic', '.tiff', '.psd', '.raw'] },
    { key: 'Video', exts: ['.mp4', '.mkv', '.avi', '.mov', '.webm', '.wmv', '.flv', '.m4v'] },
    { key: 'Ses', exts: ['.mp3', '.wav', '.flac', '.m4a', '.ogg', '.aac', '.wma', '.opus'] },
    { key: 'Belge', exts: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.md', '.csv', '.rtf', '.odt'] },
    { key: 'Kod', exts: ['.js', '.ts', '.jsx', '.tsx', '.html', '.css', '.json', '.py', '.java', '.c', '.cpp', '.cs', '.go', '.rs', '.php', '.sh', '.sql'] },
    { key: 'Arşiv', exts: ['.zip', '.rar', '.7z', '.tar', '.gz', '.iso', '.bz2'] },
    { key: 'Kurulum', exts: ['.exe', '.msi', '.appx', '.dmg'] },
    { key: 'Sistem', exts: ['.dll', '.sys', '.dat', '.log', '.tmp', '.bak'] }
  ];

  function categoryOf(ext) {
    var value = String(ext || '').toLowerCase();
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].exts.indexOf(value) !== -1) return CATEGORIES[i].key;
    }
    return 'Diğer';
  }

  function aggregate(scan) {
    var map = {};
    (scan && scan.byExt ? scan.byExt : []).forEach(function (row) {
      var key = categoryOf(row.ext);
      var item = map[key] || { key: key, bytes: 0, count: 0 };
      item.bytes += Number(row.bytes) || 0;
      item.count += Number(row.count) || 0;
      map[key] = item;
    });
    return Object.keys(map).map(function (key) { return map[key]; })
      .sort(function (a, b) { return b.bytes - a.bytes; });
  }

  function localInfo() {
    var mem = navigator.deviceMemory ? navigator.deviceMemory * 1024 * 1024 * 1024 : 0;
    return {
      ok: true,
      local: true,
      platform: 'web',
      osName: 'Tarayıcı (' + (navigator.userAgent.indexOf('Windows') !== -1 ? 'Windows' : navigator.platform || 'bilinmiyor') + ')',
      arch: '',
      cpuCores: navigator.hardwareConcurrency || 0,
      memTotal: mem,
      memFree: 0,
      memUsedPercent: 0,
      drives: [],
      gpu: null
    };
  }

  function info() {
    if (!bridge) return Promise.resolve(localInfo());
    return bridge.info().then(function (data) {
      if (!data || !data.ok) return Object.assign(localInfo(), { ok: true, error: (data && data.error) || '' });
      return data;
    }).catch(function () { return localInfo(); });
  }

  function scan(scope) {
    if (!bridge) {
      return Promise.reject(new Error('Derin tarama yalnızca masaüstü uygulamasında çalışır. Tarayıcı sürümü diske erişemez.'));
    }
    return bridge.scan({ scope: scope === 'drives' ? 'drives' : 'user' }).then(function (data) {
      if (!data || !data.ok) throw new Error((data && data.error) || 'Tarama tamamlanamadı.');
      return data;
    });
  }

  function reveal(target) {
    if (!bridge) return Promise.resolve({ ok: false, error: 'Klasör açma yalnızca masaüstü uygulamasında çalışır.' });
    return bridge.reveal(target);
  }

  function subscribe(callback) {
    if (!bridge || typeof bridge.onProgress !== 'function') return function () {};
    return bridge.onProgress(callback);
  }

  function summary(scan, sysInfo) {
    if (!scan) return '';
    var lines = [];
    var kind = scan.scope === 'drives' ? 'tüm sürücüler' : 'ev klasörü';
    lines.push('BİLGİSAYAR ENVANTER ÖZETİ (salt okunur; dosya içerikleri paylaşılmıyor)');
    if (sysInfo && sysInfo.ok) {
      var sys = [];
      if (sysInfo.osName) sys.push(sysInfo.osName);
      if (sysInfo.arch) sys.push(sysInfo.arch);
      if (sysInfo.cpuModel) sys.push(String(sysInfo.cpuModel).slice(0, 70));
      if (sysInfo.cpuCores) sys.push(sysInfo.cpuCores + ' mantıksal çekirdek');
      if (sysInfo.memTotal) sys.push(u.formatBytes(sysInfo.memTotal) + ' RAM (%' + (sysInfo.memUsedPercent || 0) + ' dolu)');
      if (sysInfo.gpu && sysInfo.gpu.label) sys.push('GPU: ' + sysInfo.gpu.label);
      lines.push('Sistem: ' + sys.join(' • '));
      if (sysInfo.drives && sysInfo.drives.length) {
        lines.push('Diskler: ' + sysInfo.drives.map(function (drive) {
          return drive.label + ' ' + u.formatBytes(drive.total) + ' toplam / ' + u.formatBytes(drive.free) + ' boş (%' + drive.percent + ' dolu)';
        }).join(' • '));
      }
    }
    lines.push('Tarama kapsamı: ' + kind + ' • ' + scan.files + ' dosya, ' + scan.dirs + ' klasör, ' + u.formatBytes(scan.bytes) + ' • ' + (scan.ms / 1000).toFixed(1) + ' sn');
    if (scan.roots && scan.roots.length) lines.push('Kökler: ' + scan.roots.join(', '));
    if (scan.skipped && scan.skipped.length) lines.push('Atlanan alanlar: ' + scan.skipped.join(', '));

    var cats = aggregate(scan).filter(function (row) { return row.bytes > 0; }).slice(0, 6);
    if (cats.length) {
      lines.push('Tür dağılımı: ' + cats.map(function (row) {
        return row.key + ' ' + u.formatBytes(row.bytes) + ' (' + row.count + ')';
      }).join(' • '));
    }
    if (scan.byExt && scan.byExt.length) {
      lines.push('Uzantılar: ' + scan.byExt.slice(0, 10).map(function (row) {
        return row.ext + ' ' + u.formatBytes(row.bytes) + ' (' + row.count + ')';
      }).join(' • '));
    }
    if (scan.topFolders && scan.topFolders.length) {
      lines.push('En büyük klasörler: ' + scan.topFolders.slice(0, 6).map(function (row) {
        return row.path + ' ' + u.formatBytes(row.bytes) + ' / ' + row.files + ' dosya';
      }).join(' • '));
    }
    if (scan.largest && scan.largest.length) {
      lines.push('En büyük dosyalar: ' + scan.largest.slice(0, 6).map(function (row) {
        return row.path + ' (' + u.formatBytes(row.size) + ')';
      }).join(' • '));
    }
    if (scan.recent && scan.recent.length) {
      lines.push('Son değişenler: ' + scan.recent.slice(0, 5).map(function (row) {
        return row.name + ' — ' + u.formatDate(row.mtime);
      }).join(' • '));
    }
    lines.push('Bir yıldan eski dosyalar: ' + (scan.staleFiles || 0) + ' dosya / ' + u.formatBytes(scan.staleBytes || 0));
    lines.push('Boş klasör: ' + (scan.emptyFolders || 0) + ' • Okunamayan öğe: ' + (scan.errors || 0));
    if (scan.truncated) lines.push('Not: Tarama ' + scan.truncated + ' sınırına ulaştı; sonuçlar kısmi.');
    return lines.join('\n');
  }

  function localFindings(scan, sysInfo) {
    var findings = [];
    if (!scan) return findings;
    var cats = aggregate(scan).filter(function (row) { return row.bytes > 0; });
    if (cats.length) {
      findings.push({
        tone: 'info',
        title: 'En çok yer kaplayan tür: ' + cats[0].key,
        text: u.formatBytes(cats[0].bytes) + ' • toplam alanın %' + Math.max(1, Math.round(cats[0].bytes / Math.max(1, scan.bytes) * 100)) + '’i. ' + cats[0].count + ' dosya.'
      });
    }
    var stalePercent = scan.bytes ? Math.round((scan.staleBytes || 0) / scan.bytes * 100) : 0;
    findings.push({
      tone: stalePercent >= 25 ? 'warn' : 'ok',
      title: 'Eski dosyalar',
      text: (scan.staleFiles || 0) + ' dosya bir yıldan uzun süredir değişmemiş • ' + u.formatBytes(scan.staleBytes || 0) + ' (%' + stalePercent + ').'
    });
    if (scan.emptyFolders > 0) {
      findings.push({ tone: 'info', title: 'Boş klasörler', text: scan.emptyFolders + ' boş klasör bulundu; düzeni sadeleştirmek için gözden geçirebilirsin.' });
    }
    if (scan.largest && scan.largest.length) {
      findings.push({
        tone: 'info',
        title: 'Tek başına büyük dosya',
        text: scan.largest[0].name + ' • ' + u.formatBytes(scan.largest[0].size) + ' — yer açmak için ilk aday.'
      });
    }
    var installers = (scan.byExt || []).filter(function (row) { return row.ext === '.exe' || row.ext === '.msi'; });
    if (installers.length) {
      var instBytes = installers.reduce(function (sum, row) { return sum + row.bytes; }, 0);
      findings.push({ tone: 'warn', title: 'Kurulum dosyaları', text: u.formatBytes(instBytes) + ' kurulum paketi duruyor; kurulumdan sonra silinebilir.' });
    }
    if (sysInfo && sysInfo.ok && sysInfo.drives && sysInfo.drives.length) {
      var tight = sysInfo.drives.filter(function (drive) { return drive.percent >= 85; }).map(function (drive) { return drive.label; });
      if (tight.length) {
        findings.push({ tone: 'warn', title: 'Disk doluluk uyarısı', text: tight.join(', ') + ' sürücüsü %85 üzerinde dolu; performans düşebilir.' });
      }
    }
    if (scan.truncated) {
      findings.push({ tone: 'info', title: 'Kısmi sonuç', text: 'Tarama ' + scan.truncated + ' sınırına ulaştı. Daha dar bir kapsam seçerek tekrar deneyebilirsin.' });
    }
    return findings;
  }

  XSX.computer = {
    available: function () { return !!bridge; },
    info: info,
    scan: scan,
    reveal: reveal,
    subscribe: subscribe,
    summary: summary,
    findings: localFindings,
    aggregate: aggregate,
    categoryOf: categoryOf,
    categories: CATEGORIES
  };
})(window.XSX = window.XSX || {});
