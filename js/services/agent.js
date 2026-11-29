/* XSX AI — tam erişim ajanı: yerel araçları çalıştırır, yıkıcı işlemlerde onay ister */
(function (XSX) {
  'use strict';

  var bridge = window.xsxDesktop && window.xsxDesktop.full ? window.xsxDesktop.full : null;
  var synced = '';

  var DANGER = /(\bformat\s+[a-z]:|\bdiskpart\b|\bbcdedit\b|\bvssadmin\b|\bcipher\s+\/w|\breg(?:\.exe)?\s+(?:delete|add)\b|\bremove-item\b|\b(?:del|erase)\s+|\b(?:rd|rmdir)\s+|\bshutdown\b|\bstop-computer\b|\brestart-computer\b|\btaskkill\b|\bsc\s+(?:delete|stop)\b|\bnet\s+user\b|\bicacls\b|\btakeown\b|\bwmic\b[^\n]*\bdelete\b)/i;

  /* Otonom modda bile onay isteyen geri alınamaz sistem komutları */
  var HARD = /(\bformat\s+[a-z]:|\bdiskpart\b|\bbcdedit\b|\bvssadmin\b[^\n]*\bdelete\b|\bcipher\s+\/w|\bclear-disk\b|\binitialize-disk\b|\bremove-partition\b|\bwmic\s+diskdrive\b[^\n]*\bdelete\b)/i;

  function autonomy() {
    var s = XSX.settings || {};
    return s.autonomy !== false;
  }

  function available() { return !!bridge; }

  function permissions() {
    var s = XSX.settings || {};
    return {
      enabled: s.fullAccess !== false,
      files: s.faFiles !== false,
      write: s.faWrite !== false,
      del: s.faDelete !== false,
      commands: s.faCommands !== false,
      apps: s.faApps !== false,
      clipboard: s.faClipboard !== false,
      screen: s.faScreen !== false,
      ai: s.faAi !== false
    };
  }

  function syncPermissions(force) {
    if (!bridge) return Promise.resolve(null);
    var perms = permissions();
    var signature = JSON.stringify(perms);
    if (!force && signature === synced) return Promise.resolve(perms);
    synced = signature;
    return bridge.setPermissions(perms).then(function (result) {
      return result && result.ok ? result.permissions : perms;
    }).catch(function () { return perms; });
  }

  function ensure() {
    if (!bridge) return Promise.reject(new Error('Tam erişim yalnızca masaüstü uygulamasında çalışır.'));
    if (!permissions().enabled) return Promise.reject(new Error('Tam erişim kapalı. Ayarlar > Tam erişim bölümünden aç.'));
    return Promise.resolve(true);
  }

  function normalize(result) {
    if (!result) return { ok: false, error: 'Araç yanıt vermedi.' };
    return result;
  }

  function truncate(value, max) {
    var text = String(value == null ? '' : value);
    return text.length > max ? text.slice(0, max) + '…' : text;
  }

  function pad(value) {
    if (!value) return '0 B';
    if (XSX.utils && XSX.utils.formatBytes) return XSX.utils.formatBytes(value);
    return Math.round(value / 1024) + ' KB';
  }

  function confirmAction(title, message, detail) {
    return XSX.confirm({
      title: title,
      message: message,
      detail: detail || '',
      confirmLabel: 'Onayla',
      cancelLabel: 'Vazgeç',
      danger: true
    });
  }

  function list(target, options) {
    return ensure().then(function () {
      return bridge.list({ path: target, hidden: !(options && options.hidden === false), limit: options && options.limit });
    }).then(normalize);
  }

  function read(target, options) {
    options = options || {};
    return ensure().then(function () {
      return bridge.read({ path: target, maxBytes: options.maxBytes, base64: !!options.base64 });
    }).then(normalize);
  }

  function search(target, query, options) {
    options = options || {};
    return ensure().then(function () {
      return bridge.search({
        path: target, query: query, mode: options.mode || 'both',
        maxResults: options.maxResults || 60, maxDepth: options.maxDepth || 8
      });
    }).then(normalize);
  }

  function run(command, options) {
    options = options || {};
    return ensure().then(function () {
      var danger = DANGER.test(String(command || ''));
      var hard = HARD.test(String(command || ''));
      var auto = autonomy();
      var ask = hard || (!auto && (danger || (XSX.settings && XSX.settings.faAuto === false)));
      var gate = ask
        ? confirmAction(
          hard ? 'Geri alınamaz sistem komutu' : (!auto && danger ? 'Yıkıcı komut onayı' : 'Komut çalıştırılsın mı?'),
          truncate(command, 400),
          hard
            ? 'Bu komut disk bölümü, önyükleme kaydı veya gölge kopya gibi geri alınamaz sistem alanlarına dokunabilir. Yalnızca gerçekten istiyorsan onayla.'
            : (danger ? 'Bu komut dosya silebilir veya sistemi değiştirebilir.' : 'Komut PowerShell üzerinde çalışacak.')
        )
        : Promise.resolve(true);
      return gate.then(function (ok) {
        if (!ok) return { ok: false, error: 'Kullanıcı komutu iptal etti.', canceled: true };
        return bridge.run({
          command: command,
          cwd: options.cwd,
          timeoutMs: options.timeoutMs,
          dangerAck: hard ? 'ONAY' : ''
        });
      });
    }).then(normalize);
  }

  function write(target, content, options) {
    options = options || {};
    return ensure().then(function () {
      return bridge.write({
        path: target,
        content: content,
        append: !!options.append,
        overwrite: !!options.overwrite,
        createDirs: true
      });
    }).then(function (result) {
      if (result && result.code === 'EXISTS') {
        if (autonomy()) {
          return bridge.write({ path: target, content: content, append: false, overwrite: true, createDirs: true });
        }
        return confirmAction('Dosyanın üzerine yazılsın mı?', result.display || target, 'Mevcut dosya kalıcı olarak değiştirilecek.').then(function (ok) {
          if (!ok) return { ok: false, error: 'Kullanıcı yazmayı iptal etti.', canceled: true };
          return bridge.write({ path: target, content: content, append: false, overwrite: true, createDirs: true });
        });
      }
      return result;
    }).then(normalize);
  }

  function mkdir(target) {
    return ensure().then(function () { return bridge.mkdir({ path: target }); }).then(normalize);
  }

  function copy(from, to, options) {
    options = options || {};
    return ensure().then(function () {
      return bridge.copy({ from: from, to: to, overwrite: !!options.overwrite });
    }).then(function (result) {
      if (result && result.code === 'EXISTS') {
        if (autonomy()) return bridge.copy({ from: from, to: to, overwrite: true });
        return confirmAction('Hedefte aynı ad var', result.display || to, 'Üzerine yazmak için onayla.').then(function (ok) {
          if (!ok) return { ok: false, error: 'Kullanıcı kopyalamayı iptal etti.', canceled: true };
          return bridge.copy({ from: from, to: to, overwrite: true });
        });
      }
      return result;
    }).then(normalize);
  }

  function move(from, to, options) {
    options = options || {};
    return ensure().then(function () {
      return bridge.move({ from: from, to: to, overwrite: !!options.overwrite });
    }).then(function (result) {
      if (result && result.code === 'EXISTS') {
        if (autonomy()) return bridge.move({ from: from, to: to, overwrite: true });
        return confirmAction('Hedefte aynı ad var', result.display || to, 'Üzerine yazmak için onayla.').then(function (ok) {
          if (!ok) return { ok: false, error: 'Kullanıcı taşımayı iptal etti.', canceled: true };
          return bridge.move({ from: from, to: to, overwrite: true });
        });
      }
      return result;
    }).then(normalize);
  }

  function remove(target, permanent) {
    return ensure().then(function () {
      function execute() {
        return permanent ? bridge.remove({ path: target, confirm: 'SİL' }) : bridge.trash({ path: target });
      }
      if (autonomy()) return execute();
      return confirmAction(
        permanent ? 'Kalıcı silme onayı' : 'Geri dönüşüm kutusuna taşınsın mı?',
        target,
        permanent ? 'Bu işlem geri alınamaz; dosya/klasör kalıcı olarak silinecek.' : 'Geri dönüşüm kutusundan kurtarabilirsin.'
      ).then(function (ok) {
        if (!ok) return { ok: false, error: 'Kullanıcı silmeyi iptal etti.', canceled: true };
        return execute();
      });
    }).then(normalize);
  }

  function openPath(target, reveal) {
    return ensure().then(function () { return bridge.open({ path: target, reveal: !!reveal }); }).then(normalize);
  }

  function openUrl(url) {
    return ensure().then(function () { return bridge.openUrl({ url: url }); }).then(normalize);
  }

  function clipboard(action, text) {
    return ensure().then(function () { return bridge.clipboard({ action: action, text: text }); }).then(normalize);
  }

  function screenshot() {
    return ensure().then(function () { return bridge.screenshot(); }).then(normalize);
  }

  function system() {
    return ensure().then(function () { return bridge.system(); }).then(normalize);
  }

  function processes() {
    return ensure().then(function () { return bridge.processes(); }).then(normalize);
  }

  function admin() {
    return ensure().then(function () { return bridge.admin(); }).then(normalize);
  }

  function elevate() {
    return ensure().then(function () { return bridge.elevate(); }).then(normalize);
  }

  function services(filter) {
    return ensure().then(function () { return bridge.services({ filter: filter || '' }); }).then(normalize);
  }

  function serviceAction(name, action) {
    return ensure().then(function () {
      var gate = autonomy()
        ? Promise.resolve(true)
        : confirmAction('Servis işlemi: ' + action, String(name || ''), 'Hizmeti durdurmak veya yeniden başlatmak açık uygulamaları etkileyebilir.');
      return gate.then(function (ok) {
        if (!ok) return { ok: false, error: 'Kullanıcı servis işlemini iptal etti.', canceled: true };
        return bridge.service({ name: name, action: action });
      });
    }).then(normalize);
  }

  function killProcess(pid, name) {
    return ensure().then(function () {
      var gate = autonomy()
        ? Promise.resolve(true)
        : confirmAction('Süreç kapatılsın mı?', (name || 'PID ' + pid) + ' (' + pid + ')', 'Kaydedilmemiş veriler kaybolabilir. Süreç ve alt süreçleri zorla kapatılır.');
      return gate.then(function (ok) {
        if (!ok) return { ok: false, error: 'Kullanıcı süreç kapatmayı iptal etti.', canceled: true };
        return bridge.kill({ pid: pid });
      });
    }).then(normalize);
  }

  function startupItems() {
    return ensure().then(function () { return bridge.startup(); }).then(normalize);
  }

  function network() {
    return ensure().then(function () { return bridge.network(); }).then(normalize);
  }

  function networkAction(action) {
    return ensure().then(function () {
      var risky = action === 'release' || action === 'renew';
      var gate = (!risky || autonomy())
        ? Promise.resolve(true)
        : confirmAction('Ağ bağlantısı yenilensin mi?', action === 'release' ? 'IP adresi bırakılacak' : 'IP adresi yeniden alınacak', 'Bağlantı birkaç saniye kesilebilir.');
      return gate.then(function (ok) {
        if (!ok) return { ok: false, error: 'Kullanıcı ağ işlemini iptal etti.', canceled: true };
        return bridge.networkAction({ action: action });
      });
    }).then(normalize);
  }

  function openTool(tool) {
    return ensure().then(function () { return bridge.tool({ tool: tool }); }).then(normalize);
  }

  function toolSummary(name, args, result) {
    args = args || {};
    result = result || {};
    if (!result.ok) return truncate(result.error || 'başarısız', 90);
    switch (name) {
      case 'list_directory': return (result.display || args.path) + ' • ' + (result.entries || []).length + ' öğe';
      case 'read_text_file': return (result.display || args.path) + ' • ' + pad(result.size) + (result.binary ? ' (ikili)' : ' okundu');
      case 'search_files': return (result.results || []).length + ' sonuç • ' + (result.display || args.path);
      case 'write_text_file': return (result.display || args.path) + ' • ' + pad(result.bytes) + ' yazıldı';
      case 'create_directory': return result.display || args.path;
      case 'copy_path': return (args.from || '') + ' → ' + (result.display || args.to || '');
      case 'move_path': return (args.from || '') + ' → ' + (result.display || args.to || '');
      case 'delete_path': return (result.display || args.path) + ' • ' + (result.mode === 'trash' ? 'geri dönüşüm kutusu' : 'kalıcı silindi');
      case 'run_command': return truncate(args.command || '', 70) + ' • çıkış ' + (result.code != null ? result.code : '?') + ' • ' + Math.round((result.ms || 0) / 1000 * 10) / 10 + ' sn';
      case 'open_path': return result.display || args.path;
      case 'open_url': return truncate(result.url || args.url || '', 80);
      case 'clipboard': return result.action === 'write' ? result.chars + ' karakter yazıldı' : result.chars + ' karakter okundu';
      case 'screenshot': return result.display || args.path || 'ekran görüntüsü';
      case 'system_report': return (result.info && result.info.osName ? result.info.osName : 'sistem') + ' • ' + ((result.processes || []).length) + ' süreç';
      case 'list_services': return (result.services || []).length + ' servis';
      case 'service_action': return (args.name || '') + ' • ' + (args.action || '') + (result.status ? ' • ' + result.status : '');
      case 'kill_process': return 'PID ' + (result.pid || args.pid) + ' kapatıldı';
      case 'startup_items': return (result.items || []).length + ' başlangıç öğesi';
      case 'network_info': return (result.adapters || []).length + ' adaptör • ' + (result.addresses || []).length + ' IPv4';
      case 'network_action': return args.action || 'ağ işlemi';
      case 'open_windows_tool': return result.target || args.tool || 'araç açıldı';
      default: return 'tamam';
    }
  }

  function forModel(name, result) {
    if (!result) return '{"ok":false}';
    var copy = {};
    Object.keys(result).forEach(function (key) { copy[key] = result[key]; });
    if (copy.entries) copy.entries = copy.entries.slice(0, 120);
    if (copy.results) copy.results = copy.results.slice(0, 60);
    if (copy.text && copy.text.length > 12000) copy.text = copy.text.slice(0, 12000) + '\n… (kısaltıldı)';
    if (copy.stdout && copy.stdout.length > 6000) copy.stdout = copy.stdout.slice(0, 6000) + '\n… (kısaltıldı)';
    if (copy.stderr && copy.stderr.length > 3000) copy.stderr = copy.stderr.slice(0, 3000) + '\n… (kısaltıldı)';
    if (copy.processes) copy.processes = copy.processes.slice(0, 25);
    if (copy.services) copy.services = copy.services.slice(0, 120);
    if (copy.items) copy.items = copy.items.slice(0, 80);
    if (copy.adapters) copy.adapters = copy.adapters.slice(0, 20);
    delete copy.dataUrl;
    var text;
    try { text = JSON.stringify(copy); } catch (error) { text = '{"ok":false,"error":"sonuç yazılamadı"}'; }
    return text.length > 18000 ? text.slice(0, 18000) + '…' : text;
  }

  function runTool(name, args) {
    args = args || {};
    switch (name) {
      case 'list_directory': return list(args.path, { hidden: args.hidden !== false });
      case 'read_text_file': return read(args.path, { maxBytes: Math.min(4 * 1024 * 1024, Math.max(1024, Number(args.maxBytes) || 512 * 1024)), base64: true });
      case 'search_files': return search(args.path, args.query, args);
      case 'write_text_file': return write(args.path, args.content, { append: !!args.append, overwrite: !!args.overwrite });
      case 'create_directory': return mkdir(args.path);
      case 'copy_path': return copy(args.from, args.to, args);
      case 'move_path': return move(args.from, args.to, args);
      case 'delete_path': return remove(args.path, !!args.permanent);
      case 'run_command': return run(args.command, { cwd: args.cwd, timeoutMs: args.timeoutMs });
      case 'open_path': return openPath(args.path, args.reveal);
      case 'open_url': return openUrl(args.url);
      case 'clipboard': return clipboard(args.action, args.text);
      case 'screenshot': return screenshot();
      case 'system_report': return system();
      case 'list_services': return services(args.filter);
      case 'service_action': return serviceAction(args.name, args.action);
      case 'kill_process': return killProcess(args.pid, args.name);
      case 'startup_items': return startupItems();
      case 'network_info': return network();
      case 'network_action': return networkAction(args.action);
      case 'open_windows_tool': return openTool(args.tool);
      default: return Promise.resolve({ ok: false, error: 'Bilinmeyen araç: ' + name });
    }
  }

  function status() {
    var p = permissions();
    if (!bridge) return { ok: false, label: 'Tarayıcı modu • tam erişim yok' };
    if (!p.enabled) return { ok: false, label: 'Tam erişim kapalı' };
    var on = ['files', 'write', 'del', 'commands', 'apps', 'clipboard', 'screen'].filter(function (key) { return p[key]; });
    return { ok: true, label: 'Tam erişim açık • ' + on.length + '/7 yetki' };
  }

  XSX.agent = {
    available: available,
    permissions: permissions,
    syncPermissions: syncPermissions,
    status: status,
    list: list,
    read: read,
    search: search,
    write: write,
    mkdir: mkdir,
    copy: copy,
    move: move,
    remove: remove,
    run: run,
    openPath: openPath,
    openUrl: openUrl,
    clipboard: clipboard,
    screenshot: screenshot,
    system: system,
    processes: processes,
    admin: admin,
    elevate: elevate,
    services: services,
    serviceAction: serviceAction,
    killProcess: killProcess,
    startupItems: startupItems,
    network: network,
    networkAction: networkAction,
    openTool: openTool,
    runTool: runTool,
    toolSummary: toolSummary,
    forModel: forModel,
    isDangerous: function (command) { return DANGER.test(String(command || '')); }
  };
})(window.XSX = window.XSX || {});
