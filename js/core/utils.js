/* XSX AI — yardımcı araçlar */
(function (XSX) {
  'use strict';

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function h(html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = String(html).trim();
    return tpl.content.firstElementChild;
  }

  function trLower(value) {
    return String(value == null ? '' : value).toLocaleLowerCase('tr-TR');
  }

  function fold(value) {
    return trLower(value)
      .normalize('NFC')
      .replace(/[’'`´]/g, ' ')
      .replace(/ı/g, 'i')
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/â/g, 'a')
      .replace(/î/g, 'i')
      .replace(/û/g, 'u')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function softLower(value) {
    return trLower(value).replace(/[’'`´]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function levenshtein(a, b) {
    a = String(a); b = String(b);
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1);
    var curr = new Array(b.length + 1);
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      curr[0] = i;
      for (var k = 1; k <= b.length; k++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(k - 1) ? 0 : 1;
        curr[k] = Math.min(curr[k - 1] + 1, prev[k] + 1, prev[k - 1] + cost);
      }
      var swap = prev; prev = curr; curr = swap;
    }
    return prev[b.length];
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }

  function throttle(fn, wait) {
    var last = 0, timer = null;
    return function () {
      var now = Date.now(), args = arguments, self = this;
      var remaining = wait - (now - last);
      if (remaining <= 0) {
        clearTimeout(timer); timer = null; last = now;
        fn.apply(self, args);
      } else if (!timer) {
        timer = setTimeout(function () { last = Date.now(); timer = null; fn.apply(self, args); }, remaining);
      }
    };
  }

  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  function truncate(text, max) {
    text = String(text == null ? '' : text);
    return text.length > max ? text.slice(0, Math.max(0, max - 1)).trimEnd() + '…' : text;
  }

  function formatBytes(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function formatDate(timestamp, withTime) {
    var d = new Date(timestamp);
    if (isNaN(d.getTime())) return '—';
    var opts = { day: '2-digit', month: 'short', year: 'numeric' };
    if (withTime) { opts.hour = '2-digit'; opts.minute = '2-digit'; }
    try { return d.toLocaleDateString('tr-TR', opts); }
    catch (e) { return d.toLocaleDateString(); }
  }

  function formatRelative(timestamp) {
    var diff = Date.now() - new Date(timestamp).getTime();
    if (!isFinite(diff)) return '—';
    if (diff < 60000) return 'az önce';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' dk önce';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' sa önce';
    if (diff < 604800000) return Math.floor(diff / 86400000) + ' gün önce';
    return formatDate(timestamp);
  }

  function getExtension(name) {
    var m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }

  function isTextFile(name, type) {
    var ext = getExtension(name);
    var textExt = ['txt', 'md', 'markdown', 'json', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'css', 'scss', 'html', 'htm', 'xml', 'svg', 'py', 'csv', 'tsv', 'log', 'yml', 'yaml', 'ini', 'env', 'sql', 'sh', 'bat', 'ps1', 'java', 'c', 'h', 'cpp', 'hpp', 'cs', 'go', 'rs', 'php', 'rb', 'kt', 'swift', 'vue'];
    if (textExt.indexOf(ext) !== -1) return true;
    return !!(type && (type.indexOf('text/') === 0 || /json|javascript|xml|svg/.test(type)));
  }

  function isImageFile(name, type) {
    if (type && type.indexOf('image/') === 0) return true;
    return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].indexOf(getExtension(name)) !== -1;
  }

  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('Dosya okunamadı.')); };
      reader.readAsText(file);
    });
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('Dosya okunamadı.')); };
      reader.readAsDataURL(file);
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'xsx-download';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  }

  function downloadText(text, filename, mime) {
    downloadBlob(new Blob([String(text)], { type: mime || 'text/plain;charset=utf-8' }), filename);
  }

  function downloadJSON(data, filename) {
    downloadText(JSON.stringify(data, null, 2), filename, 'application/json;charset=utf-8');
  }

  function copyText(text) {
    var value = String(text == null ? '' : text);
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(value).then(function () { return true; }).catch(function () { return fallbackCopy(value); });
    }
    return Promise.resolve(fallbackCopy(value));
  }

  function fallbackCopy(value) {
    try {
      var ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function isValidHttpUrl(value) {
    try {
      var u = new URL(value);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) { return false; }
  }

  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  function safeJSON(value, fallback) {
    try { return JSON.parse(value); } catch (e) { return fallback; }
  }

  var busListeners = Object.create(null);
  function on(event, fn) {
    if (!busListeners[event]) busListeners[event] = [];
    busListeners[event].push(fn);
    return function () { off(event, fn); };
  }
  function off(event, fn) {
    var list = busListeners[event];
    if (!list) return;
    var i = list.indexOf(fn);
    if (i !== -1) list.splice(i, 1);
  }
  function emit(event, payload) {
    var list = busListeners[event];
    if (!list) return;
    list.slice().forEach(function (fn) {
      try { fn(payload); }
      catch (e) { console.error('[XSX bus] ' + event, e); }
    });
  }

  XSX.utils = {
    $: $, $$: $$, escapeHTML: escapeHTML, h: h,
    trLower: trLower, fold: fold, softLower: softLower, levenshtein: levenshtein,
    uid: uid, clamp: clamp, debounce: debounce, throttle: throttle, sleep: sleep,
    truncate: truncate, formatBytes: formatBytes, formatDate: formatDate, formatRelative: formatRelative,
    getExtension: getExtension, isTextFile: isTextFile, isImageFile: isImageFile,
    readFileAsText: readFileAsText, readFileAsDataURL: readFileAsDataURL,
    downloadBlob: downloadBlob, downloadText: downloadText, downloadJSON: downloadJSON,
    copyText: copyText, escapeRegExp: escapeRegExp, isValidHttpUrl: isValidHttpUrl,
    prefersReducedMotion: prefersReducedMotion, safeJSON: safeJSON
  };
  XSX.bus = { on: on, off: off, emit: emit };
})(window.XSX = window.XSX || {});
