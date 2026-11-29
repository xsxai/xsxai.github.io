/* XSX AI — bildirimler */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var MAX = 4;
  var counter = 0;

  function dismiss(el) {
    if (!el || el.classList.contains('is-out')) return;
    el.classList.add('is-out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
  }

  function toast(message, type, options) {
    options = options || {};
    type = type || 'info';
    var root = document.getElementById('toast-root');
    if (!root) {
      console.log('[XSX toast] ' + message);
      return { dismiss: function () {} };
    }

    while (root.children.length >= MAX) root.removeChild(root.firstElementChild);

    var iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'warn' ? 'alert' : 'info';
    var title = options.title || '';
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.id = 'toast-' + (++counter);
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      '<span class="toast-icon">' + XSX.icon(iconName) + '</span>' +
      '<div class="grow">' + (title ? '<strong>' + u.escapeHTML(title) + '</strong>' : '') +
      '<span>' + u.escapeHTML(message) + '</span></div>';

    el.addEventListener('click', function () { dismiss(el); });
    root.appendChild(el);

    var duration = options.duration || (type === 'error' ? 5200 : 3400);
    var timer = setTimeout(function () { dismiss(el); }, duration);
    el.addEventListener('mouseenter', function () { clearTimeout(timer); });
    el.addEventListener('mouseleave', function () { timer = setTimeout(function () { dismiss(el); }, 1600); });

    return { dismiss: function () { clearTimeout(timer); dismiss(el); } };
  }

  XSX.toast = toast;
  XSX.notify = {
    info: function (msg, opts) { return toast(msg, 'info', opts); },
    success: function (msg, opts) { return toast(msg, 'success', opts); },
    warn: function (msg, opts) { return toast(msg, 'warn', opts); },
    error: function (msg, opts) { return toast(msg, 'error', opts); }
  };
})(window.XSX = window.XSX || {});
