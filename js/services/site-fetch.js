/* XSX AI — site okuma ve içerik özeti */
(function (XSX) {
  'use strict';

  function normalizeUrl(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    try {
      var parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.toString();
    } catch (e) {
      return '';
    }
  }

  function unique(list, max) {
    var seen = {};
    var out = [];
    list.forEach(function (value) {
      var text = String(value || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2 || text.length > 300) return;
      var key = text.toLocaleLowerCase('tr');
      if (seen[key]) return;
      seen[key] = true;
      out.push(text);
    });
    return out.slice(0, max);
  }

  function extract(html, url) {
    var doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script,style,noscript,template,svg,iframe').forEach(function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
    function textOf(selector) {
      var node = doc.querySelector(selector);
      return node ? String(node.textContent || '').replace(/\s+/g, ' ').trim() : '';
    }
    var title = (doc.title || textOf('h1') || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    var description = String((doc.querySelector('meta[name="description"]') || {}).content || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    var headings = unique(Array.prototype.map.call(doc.querySelectorAll('h1,h2,h3'), function (node) { return node.textContent; }), 18);
    var nav = unique(Array.prototype.map.call(doc.querySelectorAll('nav a, header a, [role="navigation"] a'), function (node) { return node.textContent; }), 14);
    var actions = unique(Array.prototype.map.call(doc.querySelectorAll('button, a.btn, [role="button"]'), function (node) { return node.textContent; }), 12);
    var paragraphs = unique(Array.prototype.map.call(doc.querySelectorAll('main p, article p, section p, p'), function (node) { return node.textContent; }), 16);
    var images = unique(Array.prototype.map.call(doc.querySelectorAll('img[alt]'), function (node) { return node.getAttribute('alt'); }), 12);
    var lists = unique(Array.prototype.map.call(doc.querySelectorAll('li'), function (node) { return node.textContent; }), 20);
    var host = '';
    try { host = new URL(url).hostname.replace(/^www\./i, ''); } catch (e) { host = ''; }

    return {
      url: url,
      host: host,
      title: title,
      description: description,
      headings: headings,
      nav: nav,
      actions: actions,
      paragraphs: paragraphs,
      images: images,
      lists: lists
    };
  }

  function brief(source) {
    source = source || {};
    var lines = [];
    lines.push('Kaynak sitenin türü/konusu: ' + [source.title, source.description].filter(Boolean).join(' — '));
    lines.push('Alan adı (marka adını kopyalama): ' + (source.host || 'bilinmiyor'));
    if (source.headings.length) lines.push('Ana başlıklar:\n- ' + source.headings.join('\n- '));
    if (source.nav.length) lines.push('Gezinme etiketleri:\n- ' + source.nav.join('\n- '));
    if (source.actions.length) lines.push('Eylem düğmeleri:\n- ' + source.actions.join('\n- '));
    if (source.paragraphs.length) lines.push('İçerik paragrafları (anlamı koru, cümleleri kopyalama):\n- ' + source.paragraphs.join('\n- '));
    if (source.lists.length) lines.push('Liste öğeleri:\n- ' + source.lists.join('\n- '));
    if (source.images.length) lines.push('Görsel açıklamaları (görsel kullanma):\n- ' + source.images.join('\n- '));
    lines.push('Görev: Bu siteyle aynı amaca hizmet eden, aynı bölüm akışını koruyan ama görsel olarak belirgin biçimde farklı, tamamen özgün bir tek sayfa site üret. Yeni bir marka adı uydur. Kaynak markanın adını, logosunu, renklerini, tipografisini, metinlerini ve görsellerini kullanma. En az 6 anlamlı bölüm, çalışan mobil menü, erişilebilir odak durumları ve küçük bir etkileşim ekle.');
    return lines.join('\n\n').slice(0, 9000);
  }

  function fetchSite(url) {
    var clean = normalizeUrl(url);
    if (!clean) return Promise.reject(new Error('Site adresi geçersiz. https:// ile başlayan bir adres gir.'));
    if (window.xsxDesktop && typeof window.xsxDesktop.fetchSite === 'function') {
      return window.xsxDesktop.fetchSite(clean).then(function (result) {
        if (!result || !result.ok) throw new Error(result && result.error || 'Site okunamadı.');
        return result;
      });
    }
    return fetch(clean, { mode: 'cors', credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error('Site HTTP ' + response.status + ' döndürdü.');
      return response.text().then(function (text) {
        return { ok: true, status: response.status, url: response.url || clean, text: text.slice(0, 2500000) };
      });
    }).catch(function (error) {
      throw new Error((error && error.message ? error.message + ' · ' : '') + 'Tarayıcıda sitelerin çoğu CORS nedeniyle okunamaz; masaüstü uygulamasında tekrar dene.');
    });
  }

  XSX.siteFetch = fetchSite;
  XSX.siteExtract = extract;
  XSX.siteBrief = brief;
  XSX.normalizeSiteUrl = normalizeUrl;
})(window.XSX = window.XSX || {});
