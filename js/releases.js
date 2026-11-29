(function () {
  'use strict';

  var list = document.getElementById('release-list');
  var releases = window.XSX_RELEASES;
  if (!list || !Array.isArray(releases)) return;

  var STATUS = {
    released: { label: 'Yayınlandı', group: 'released' },
    development: { label: 'Geliştiriliyor', group: 'development' },
    planned: { label: 'Planlandı', group: 'development' },
    archived: { label: 'Arşiv', group: 'archived' }
  };
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return 'Tarih belirlenmedi';
    return Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1];
  }

  function compareVersion(a, b) {
    var pa = String(a).split('.').map(Number);
    var pb = String(b).split('.').map(Number);
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  function sortReleases(items) {
    return items.slice().sort(function (a, b) {
      if (!a.date !== !b.date) return a.date ? 1 : -1;
      if (a.date && b.date && a.date !== b.date) return a.date < b.date ? 1 : -1;
      return compareVersion(b.version, a.version);
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function listBlock(title, items, emptyText) {
    var col = el('div', 'rel-col');
    col.appendChild(el('h4', null, title));
    if (items && items.length) {
      var ul = el('ul', 'rel-list');
      items.forEach(function (item) { ul.appendChild(el('li', null, item)); });
      col.appendChild(ul);
    } else {
      col.appendChild(el('p', 'rel-empty', emptyText));
    }
    return col;
  }

  function runLink(release) {
    if (!release.run || !release.run.href) return null;
    var a = el('a', 'rel-btn rel-btn-run', release.run.label || 'Tarayıcıda çalıştır');
    a.href = release.run.href;
    if (release.run.note) a.appendChild(el('small', null, release.run.note));
    return a;
  }

  function downloadLinks(release, compact) {
    var box = el('div', compact ? 'rel-actions' : 'rel-downloads');
    var dl = release.downloads;
    if (compact) {
      var run = runLink(release);
      if (run) box.appendChild(run);
    }
    if (dl && dl.windows) {
      var win = el('a', 'rel-btn rel-btn-win', 'Windows için indir · ZIP');
      win.href = dl.windows.href;
      win.setAttribute('download', dl.windows.file || '');
      if (dl.windows.size) win.appendChild(el('small', null, dl.windows.size));
      box.appendChild(win);
    }
    if (dl && dl.zip) {
      var zip = el('a', 'rel-btn rel-btn-zip', 'Telefona indir · ZIP');
      zip.href = dl.zip.href;
      zip.setAttribute('download', '');
      if (dl.zip.size) zip.appendChild(el('small', null, dl.zip.size));
      box.appendChild(zip);
    }
    var hasVR = Array.isArray(release.tags) && release.tags.some(function (tag) {
      return String(tag).toLowerCase() === 'vr';
    });
    if (hasVR) {
      var vr = el('button', 'rel-btn rel-btn-vr', 'VR İNDİR · Meta Quest 3');
      vr.type = 'button';
      vr.setAttribute('data-vr-download', '');
      vr.setAttribute('data-vr-from', 'surumler-list');
      vr.appendChild(el('small', null, '1.0 + 3.1 + VR sineması'));
      box.appendChild(vr);
    }
    if (!compact && (!dl || (!dl.windows && !dl.zip))) {
      var web = release.run ? ' Web sürümü yukarıdaki düğmeyle tarayıcıda çalışır.' : '';
      var note = release.status === 'archived'
        ? 'Arşiv sürümü • Windows paketi sitede tutulmuyor.' + web
        : 'Windows paketi henüz hazır değil • test edilip yayınlanınca indirme burada açılacak.' + web;
      box.appendChild(el('p', 'rel-nodl', note));
    }
    return box;
  }

  function renderCard(release) {
    var status = STATUS[release.status] || STATUS.planned;
    var slug = 'surum-' + String(release.version).replace(/[^0-9a-z]+/gi, '-');

    var li = el('li', 'rel-item');
    li.dataset.status = release.status;
    li.dataset.group = status.group;
    li.id = slug;
    li.appendChild(el('span', 'rel-dot'));

    var card = el('article', 'rel-card rel-' + release.status + (release.current ? ' is-current' : ''));
    var head = el('header', 'rel-head');
    var badges = el('div', 'rel-badges');
    badges.appendChild(el('span', 'rel-status', status.label));
    if (release.current) badges.appendChild(el('span', 'rel-current', 'Güncel sürüm'));
    head.appendChild(badges);
    head.appendChild(el('h3', null, release.name));
    var meta = el('p', 'rel-meta');
    meta.appendChild(el('span', 'rel-ver', 'v' + release.version));
    var time = el('time', null, formatDate(release.date));
    if (release.date) time.setAttribute('datetime', release.date);
    meta.appendChild(time);
    head.appendChild(meta);
    card.appendChild(head);

    if (release.summary) card.appendChild(el('p', 'rel-summary', release.summary));
    if (release.tags && release.tags.length) {
      var tags = el('ul', 'rel-tags');
      release.tags.forEach(function (tag) { tags.appendChild(el('li', null, tag)); });
      card.appendChild(tags);
    }
    if (release.status === 'released' || release.run) card.appendChild(downloadLinks(release, true));

    var details = el('details', 'rel-details');
    var summary = el('summary');
    summary.appendChild(el('span', 'when-closed', 'Ayrıntıları görüntüle'));
    summary.appendChild(el('span', 'when-open', 'Ayrıntıları gizle'));
    details.appendChild(summary);

    var body = el('div', 'rel-body');
    var unreleased = release.status === 'development' || release.status === 'planned';
    body.appendChild(listBlock(unreleased ? 'Planlanan özellikler' : 'Yeni özellikler', release.features, 'Kayıtlı özellik yok.'));
    body.appendChild(listBlock('Düzeltilen hatalar', release.fixes, unreleased ? 'Sürüm yayınlanınca eklenecek.' : 'Bu sürümde kayıtlı hata düzeltmesi yok.'));

    var log = el('div', 'rel-col rel-log');
    log.appendChild(el('h4', null, 'Değişiklik geçmişi'));
    var ol = el('ol', 'rel-history');
    (release.changelog || []).forEach(function (entry) {
      var item = el('li');
      var t = el('time', null, formatDate(entry.date));
      if (entry.date) t.setAttribute('datetime', entry.date);
      item.appendChild(t);
      item.appendChild(el('span', null, entry.text));
      ol.appendChild(item);
    });
    if (ol.children.length) log.appendChild(ol); else log.appendChild(el('p', 'rel-empty', 'Kayıt yok.'));
    body.appendChild(log);

    var dlCol = el('div', 'rel-col');
    dlCol.appendChild(el('h4', null, 'İndirme'));
    dlCol.appendChild(downloadLinks(release, false));
    body.appendChild(dlCol);

    details.appendChild(body);
    card.appendChild(details);
    li.appendChild(card);
    return li;
  }

  var sorted = sortReleases(releases);
  var fragment = document.createDocumentFragment();
  sorted.forEach(function (release) { fragment.appendChild(renderCard(release)); });
  list.textContent = '';
  list.appendChild(fragment);

  var counts = { all: sorted.length, released: 0, development: 0, archived: 0 };
  sorted.forEach(function (release) {
    var group = (STATUS[release.status] || STATUS.planned).group;
    counts[group] = (counts[group] || 0) + 1;
  });

  var filterButtons = document.querySelectorAll('[data-rel-filter]');
  Array.prototype.forEach.call(filterButtons, function (button) {
    var key = button.getAttribute('data-rel-filter');
    var count = button.querySelector('.rel-count');
    if (count) count.textContent = String(counts[key] || 0);
    button.addEventListener('click', function () {
      Array.prototype.forEach.call(filterButtons, function (b) { b.setAttribute('aria-pressed', b === button ? 'true' : 'false'); });
      Array.prototype.forEach.call(list.children, function (item) {
        item.hidden = !(key === 'all' || item.dataset.group === key);
      });
    });
  });

  function openFromHash() {
    var id = decodeURIComponent((location.hash || '').slice(1));
    if (id.indexOf('surum-') !== 0) return;
    var target = document.getElementById(id);
    if (!target) return;
    target.hidden = false;
    var details = target.querySelector('details');
    if (details) details.open = true;
    target.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
})();
