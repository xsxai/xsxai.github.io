/* XSX AI V2 — yönetici konsolu */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};
  var tab = 'services';
  var cache = { services: [], processes: [], startup: [], network: null };

  var TABS = [
    ['services', 'Servisler'],
    ['processes', 'Süreçler'],
    ['startup', 'Başlangıç'],
    ['network', 'Ağ'],
    ['tools', 'Araçlar']
  ];

  var TOOLS = [
    ['taskmgr', 'Görev Yöneticisi', 'monitor'],
    ['services', 'Hizmetler', 'list'],
    ['devmgmt', 'Aygıt Yöneticisi', 'settings'],
    ['diskmgmt', 'Disk Yönetimi', 'database'],
    ['eventvwr', 'Olay Görüntüleyici', 'note'],
    ['regedit', 'Kayıt Defteri', 'key'],
    ['firewall', 'Güvenlik Duvarı', 'shield'],
    ['network', 'Ağ Bağlantıları', 'globe'],
    ['control', 'Denetim Masası', 'apps'],
    ['msinfo', 'Sistem Bilgisi', 'info']
  ];

  function bridgeReady() {
    return !!(XSX.agent && XSX.agent.available && XSX.agent.available());
  }

  function tabHTML() {
    return TABS.map(function (pair) {
      return '<button type="button" class="ad-tab' + (pair[0] === tab ? ' is-on' : '') + '" data-tab="' + pair[0] + '">' + pair[1] + '</button>';
    }).join('');
  }

  function panelHTML() {
    if (!bridgeReady()) {
      return '<div class="ad-empty">Yönetici Konsolu yalnızca masaüstü uygulamasında çalışır. Tarayıcı sürümünde dosya ve sistem yetkileri yoktur.</div>';
    }
    if (tab === 'tools') {
      return '<div class="ad-tools">' + TOOLS.map(function (tool) {
        return '<button type="button" class="ad-tool" data-tool="' + tool[0] + '">' + XSX.icon(tool[2]) + '<span>' + tool[1] + '</span></button>';
      }).join('') + '</div>' +
      '<p class="ad-note">Araçlar Windows’un kendi pencerelerinde açılır. Kayıt Defteri ve Disk Yönetimi yönetici yetkisi isteyebilir; yükseltilmiş XSX bu araçları da yükseltilmiş açar.</p>';
    }
    if (tab === 'network') {
      return '<div class="ad-toolbar"><button type="button" class="btn btn-ghost btn-sm" data-net="flushdns">' + XSX.icon('refresh') + '<span>DNS önbelleğini temizle</span></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-net="renew">' + XSX.icon('globe') + '<span>IP yenile</span></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-net="ping">' + XSX.icon('play') + '<span>Ping (1.1.1.1)</span></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-refresh="network">' + XSX.icon('refresh') + '<span>Yenile</span></button></div>' +
        '<div class="ad-list" data-role="net-list"><div class="ad-empty">Ağ bilgisi yükleniyor…</div></div>';
    }
    if (tab === 'startup') {
      return '<div class="ad-toolbar"><button type="button" class="btn btn-ghost btn-sm" data-refresh="startup">' + XSX.icon('refresh') + '<span>Yenile</span></button></div>' +
        '<div class="ad-list" data-role="startup-list"><div class="ad-empty">Başlangıç öğeleri yükleniyor…</div></div>';
    }
    if (tab === 'processes') {
      return '<div class="ad-toolbar"><input class="input ad-search" data-role="proc-search" placeholder="Süreç ara…" />' +
        '<button type="button" class="btn btn-ghost btn-sm" data-refresh="processes">' + XSX.icon('refresh') + '<span>Yenile</span></button></div>' +
        '<div class="ad-list" data-role="proc-list"><div class="ad-empty">Süreçler yükleniyor…</div></div>';
    }
    return '<div class="ad-toolbar"><input class="input ad-search" data-role="svc-search" placeholder="Servis ara (ör. spooler)…" />' +
      '<button type="button" class="btn btn-ghost btn-sm" data-refresh="services">' + XSX.icon('refresh') + '<span>Yenile</span></button></div>' +
      '<div class="ad-list" data-role="svc-list"><div class="ad-empty">Servisler yükleniyor…</div></div>';
  }

  function paintPanel() {
    var host = el.querySelector('[data-role="ad-panel"]');
    if (!host) return;
    host.innerHTML = panelHTML();
    bindPanel();
    if (tab === 'tools') return;
    if (tab === 'services') { loadServices(); return; }
    if (tab === 'processes') { loadProcesses(); return; }
    if (tab === 'startup') { loadStartup(); return; }
    if (tab === 'network') loadNetwork();
  }

  function row(main, title, sub, meta, actions) {
    return '<div class="ad-row"><div class="ad-main"><strong>' + u.escapeHTML(title) + '</strong><span>' + u.escapeHTML(sub || '') + '</span></div>' +
      '<div class="ad-meta">' + meta + '</div><div class="ad-actions">' + (actions || '') + '</div></div>';
  }

  function svcStatus(status) {
    var s = String(status || '');
    if (/running/i.test(s)) return 'Çalışıyor';
    if (/stopped/i.test(s)) return 'Durduruldu';
    if (/paused/i.test(s)) return 'Duraklatıldı';
    if (/pending/i.test(s)) return 'Geçişte';
    return s || '—';
  }

  function svcStart(type) {
    var t = String(type || '');
    if (/automatic/i.test(t)) return /delayed/i.test(t) ? 'Gecikmeli otomatik' : 'Otomatik';
    if (/manual/i.test(t)) return 'Elle';
    if (/disabled/i.test(t)) return 'Devre dışı';
    return t;
  }

  function paintServices() {
    var box = el.querySelector('[data-role="svc-list"]');
    if (!box) return;
    var filter = String((refs.svcSearch && refs.svcSearch.value) || '').toLowerCase();
    var rows = cache.services.filter(function (item) {
      if (!filter) return true;
      return item.name.toLowerCase().indexOf(filter) !== -1 || item.label.toLowerCase().indexOf(filter) !== -1;
    });
    if (!rows.length) { box.innerHTML = '<div class="ad-empty">Servis bulunamadı.</div>'; return; }
    box.innerHTML = rows.map(function (item) {
      var running = /running/i.test(item.status);
      var actions = '';
      if (running) {
        actions += '<button type="button" data-svc="restart" data-name="' + u.escapeHTML(item.name) + '">Yeniden başlat</button>';
        actions += '<button type="button" class="is-danger" data-svc="stop" data-name="' + u.escapeHTML(item.name) + '">Durdur</button>';
      } else {
        actions += '<button type="button" data-svc="start" data-name="' + u.escapeHTML(item.name) + '">Başlat</button>';
      }
      return row('',
        item.label || item.name,
        item.name,
        '<span><i class="ad-dot ' + (running ? 'is-run' : 'is-stop') + '"></i>' + u.escapeHTML(svcStatus(item.status)) + '</span><span>' + u.escapeHTML(svcStart(item.startType)) + '</span>',
        actions);
    }).join('');
  }

  function loadServices() {
    var box = el.querySelector('[data-role="svc-list"]');
    if (box) box.innerHTML = '<div class="ad-empty">Servisler okunuyor…</div>';
    XSX.agent.services('').then(function (result) {
      if (!result || !result.ok) {
        if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML((result && result.error) || 'Servisler okunamadı.') + '</div>';
        return;
      }
      cache.services = result.services || [];
      paintServices();
    }).catch(function (error) {
      if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML(error.message || 'Servisler okunamadı.') + '</div>';
    });
  }

  function paintProcesses() {
    var box = el.querySelector('[data-role="proc-list"]');
    if (!box) return;
    var filter = String((refs.procSearch && refs.procSearch.value) || '').toLowerCase();
    var rows = cache.processes.filter(function (item) { return !filter || item.name.toLowerCase().indexOf(filter) !== -1; });
    if (!rows.length) { box.innerHTML = '<div class="ad-empty">Süreç bulunamadı.</div>'; return; }
    box.innerHTML = rows.map(function (item) {
      var mem = u.formatBytes ? u.formatBytes(item.mem) : Math.round((item.mem || 0) / 1048576) + ' MB';
      return row('',
        item.name,
        'PID ' + item.pid,
        '<span>' + mem + '</span><span>' + (item.responding === false ? 'yanıt vermiyor' : 'çalışıyor') + '</span>',
        '<button type="button" class="is-danger" data-kill="' + item.pid + '" data-name="' + u.escapeHTML(item.name) + '">Kapat</button>');
    }).join('');
  }

  function loadProcesses() {
    var box = el.querySelector('[data-role="proc-list"]');
    if (box) box.innerHTML = '<div class="ad-empty">Süreçler okunuyor…</div>';
    XSX.agent.processes().then(function (result) {
      if (!result || !result.ok) {
        if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML((result && result.error) || 'Süreçler okunamadı.') + '</div>';
        return;
      }
      cache.processes = (result.processes || []).slice(0, 200);
      paintProcesses();
    }).catch(function (error) {
      if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML(error.message || 'Süreçler okunamadı.') + '</div>';
    });
  }

  function paintStartup() {
    var box = el.querySelector('[data-role="startup-list"]');
    if (!box) return;
    if (!cache.startup.length) { box.innerHTML = '<div class="ad-empty">Başlangıç öğesi bulunamadı.</div>'; return; }
    box.innerHTML = cache.startup.map(function (item) {
      return row('', item.name, item.command, '<span>' + u.escapeHTML(item.location || '') + '</span>', '');
    }).join('');
  }

  function loadStartup() {
    var box = el.querySelector('[data-role="startup-list"]');
    if (box) box.innerHTML = '<div class="ad-empty">Başlangıç öğeleri okunuyor…</div>';
    XSX.agent.startupItems().then(function (result) {
      if (!result || !result.ok) {
        if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML((result && result.error) || 'Başlangıç öğeleri okunamadı.') + '</div>';
        return;
      }
      cache.startup = result.items || [];
      paintStartup();
    }).catch(function (error) {
      if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML(error.message || 'Başlangıç öğeleri okunamadı.') + '</div>';
    });
  }

  function paintNetwork() {
    var box = el.querySelector('[data-role="net-list"]');
    if (!box) return;
    var net = cache.network;
    if (!net || !net.ok) { box.innerHTML = '<div class="ad-empty">' + u.escapeHTML((net && net.error) || 'Ağ bilgisi yok.') + '</div>'; return; }
    var rows = (net.adapters || []).map(function (item) {
      var up = /up/i.test(item.status);
      return row('', item.name, item.description, '<span><i class="ad-dot ' + (up ? 'is-run' : 'is-stop') + '"></i>' + u.escapeHTML(item.status || '—') + '</span><span>' + u.escapeHTML(item.speed || '') + '</span>', '');
    });
    var ips = (net.addresses || []).map(function (item) {
      return row('', item.ip + '/' + item.prefix, item.alias, '', '');
    });
    box.innerHTML = rows.concat(ips).join('') || '<div class="ad-empty">Ağ bilgisi boş.</div>';
  }

  function loadNetwork() {
    var box = el.querySelector('[data-role="net-list"]');
    if (box) box.innerHTML = '<div class="ad-empty">Ağ bilgisi okunuyor…</div>';
    XSX.agent.network().then(function (result) {
      cache.network = result;
      paintNetwork();
    }).catch(function (error) {
      if (box) box.innerHTML = '<div class="ad-empty">' + u.escapeHTML(error.message || 'Ağ bilgisi okunamadı.') + '</div>';
    });
  }

  function bindPanel() {
    refs.svcSearch = el.querySelector('[data-role="svc-search"]');
    refs.procSearch = el.querySelector('[data-role="proc-search"]');
    if (refs.svcSearch) refs.svcSearch.addEventListener('input', paintServices);
    if (refs.procSearch) refs.procSearch.addEventListener('input', paintProcesses);

    el.querySelectorAll('[data-refresh]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var which = btn.getAttribute('data-refresh');
        if (which === 'services') loadServices();
        if (which === 'processes') loadProcesses();
        if (which === 'startup') loadStartup();
        if (which === 'network') loadNetwork();
      });
    });

    el.querySelectorAll('[data-svc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = btn.getAttribute('data-svc');
        var name = btn.getAttribute('data-name');
        btn.disabled = true;
        XSX.agent.serviceAction(name, action).then(function (result) {
          btn.disabled = false;
          if (!result || !result.ok) { XSX.notify.error((result && result.error) || 'Servis işlemi başarısız.'); return; }
          XSX.notify.success(name + ' • ' + (result.status || action));
          loadServices();
        }).catch(function (error) {
          btn.disabled = false;
          XSX.notify.error(error.message || 'Servis işlemi başarısız.');
        });
      });
    });

    el.querySelectorAll('[data-kill]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = Number(btn.getAttribute('data-kill'));
        var name = btn.getAttribute('data-name');
        btn.disabled = true;
        XSX.agent.killProcess(pid, name).then(function (result) {
          btn.disabled = false;
          if (!result || !result.ok) { XSX.notify.error((result && result.error) || 'Süreç kapatılamadı.'); return; }
          XSX.notify.success(name + ' (PID ' + pid + ') kapatıldı.');
          loadProcesses();
        }).catch(function (error) {
          btn.disabled = false;
          XSX.notify.error(error.message || 'Süreç kapatılamadı.');
        });
      });
    });

    el.querySelectorAll('[data-net]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = btn.getAttribute('data-net');
        btn.disabled = true;
        XSX.agent.networkAction(action).then(function (result) {
          btn.disabled = false;
          if (!result || !result.ok) { XSX.notify.error((result && result.error) || 'Ağ işlemi başarısız.'); return; }
          XSX.notify.success(action === 'ping' ? 'Ping tamamlandı.' : (action === 'flushdns' ? 'DNS önbelleği temizlendi.' : 'Ağ adresi yenilendi.'));
          if (action !== 'ping') loadNetwork();
        }).catch(function (error) {
          btn.disabled = false;
          XSX.notify.error(error.message || 'Ağ işlemi başarısız.');
        });
      });
    });

    el.querySelectorAll('[data-tool]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tool = btn.getAttribute('data-tool');
        XSX.agent.openTool(tool).then(function (result) {
          if (!result || !result.ok) { XSX.notify.error((result && result.error) || 'Araç açılamadı.'); return; }
          XSX.notify.success((result.target || tool) + ' açıldı.');
        }).catch(function (error) { XSX.notify.error(error.message || 'Araç açılamadı.'); });
      });
    });
  }

  function paintAdmin() {
    var badge = el.querySelector('[data-role="admin-badge"]');
    if (!badge) return;
    if (!bridgeReady()) {
      badge.className = 'ad-badge is-warn';
      badge.textContent = 'TARAYICI MODU';
      return;
    }
    XSX.agent.admin().then(function (info) {
      var isAdmin = !!(info && info.ok && info.isAdmin);
      badge.className = 'ad-badge' + (isAdmin ? '' : ' is-warn');
      badge.innerHTML = '<i class="ad-dot ' + (isAdmin ? 'is-run' : 'is-stop') + '"></i>' + (isAdmin ? 'YÖNETİCİ' : 'STANDART KULLANICI');
      var elevate = el.querySelector('[data-role="admin-elevate"]');
      if (elevate) elevate.hidden = isAdmin;
    }).catch(function () {
      badge.className = 'ad-badge is-warn';
      badge.textContent = 'DURUM OKUNAMADI';
    });
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head"><div><span class="eyebrow">YÖNETİCİ KONSOLU</span><h2>Sistemi tek panelden yönet.</h2>' +
        '<p>Servisler, süreçler, başlangıç öğeleri, ağ ve Windows araçları. Otonom mod açıkken onay sorulmadan uygulanır; yalnızca geri alınamaz disk komutları korunur.</p></div>' +
        '<div class="page-actions"><span class="ad-badge is-warn" data-role="admin-badge">KONTROL EDİLİYOR…</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-role="admin-elevate" hidden>' + XSX.icon('shield') + '<span>Yönetici olarak yeniden başlat</span></button></div></div>' +
      '<div class="ad-head"><div class="ad-tabs" data-role="ad-tabs">' + tabHTML() + '</div></div>' +
      '<div data-role="ad-panel"></div>';
    refs.tabs = el.querySelector('[data-role="ad-tabs"]');
    refs.tabs.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-tab]');
      if (!btn) return;
      var next = btn.getAttribute('data-tab');
      if (next === tab) return;
      tab = next;
      refs.tabs.innerHTML = tabHTML();
      paintPanel();
    });
    var elevate = el.querySelector('[data-role="admin-elevate"]');
    if (elevate) elevate.addEventListener('click', function () {
      if (!XSX.agent || !XSX.agent.elevate) return;
      XSX.confirm({
        title: 'Yönetici olarak yeniden başlatılsın mı?',
        message: 'Windows UAC penceresi açılacak. “Evet” dersen XSX yönetici yetkisiyle yeniden açılır.',
        confirmLabel: 'Yönetici olarak aç'
      }).then(function (ok) {
        if (!ok) return;
        XSX.agent.elevate().then(function (result) {
          if (!result || !result.ok) { XSX.notify.error((result && result.error) || 'Yükseltme başlatılamadı.'); return; }
          XSX.notify.success(result.already ? 'Zaten yönetici.' : 'UAC penceresinde “Evet”e bas.');
        });
      });
    });
    paintAdmin();
    paintPanel();
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.admin = {
    key: 'admin',
    title: 'Yönetici Konsolu',
    subtitle: 'Servis, süreç, ağ ve Windows araçları',
    icon: 'shield',
    group: 'SİSTEM',
    order: 9.5,
    fixed: true,
    mount: mount,
    onShow: function (params) {
      paintAdmin();
      if (params && params.tab && TABS.some(function (pair) { return pair[0] === params.tab; })) {
        tab = params.tab;
        refs.tabs.innerHTML = tabHTML();
        paintPanel();
      }
    }
  };
})(window.XSX = window.XSX || {});
