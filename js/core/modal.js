/* XSX AI — modal sistemi */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var active = null;

  function closeModal() {
    if (!active) return;
    var ctx = active;
    active = null;
    document.removeEventListener('keydown', ctx.onKey, true);
    if (ctx.backdrop && ctx.backdrop.parentNode) ctx.backdrop.parentNode.removeChild(ctx.backdrop);
    document.body.classList.remove('modal-open');
    if (ctx.restoreFocus && typeof ctx.restoreFocus.focus === 'function') {
      try { ctx.restoreFocus.focus(); } catch (e) { /* yoksay */ }
    }
    if (typeof ctx.onClose === 'function') {
      try { ctx.onClose(); } catch (e) { console.error(e); }
    }
  }

  function openModal(config) {
    config = config || {};
    if (active) closeModal();

    var root = document.getElementById('modal-root');
    if (!root) return { close: function () {}, root: null };

    var restoreFocus = document.activeElement;
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    var size = config.size === 'sm' ? ' modal-sm' : config.size === 'lg' ? ' modal-lg' : config.size === 'xl' ? ' modal-xl' : '';
    backdrop.innerHTML =
      '<div class="modal' + size + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<div class="modal-head">' +
          '<div class="grow">' +
            '<h2 id="modal-title">' + u.escapeHTML(config.title || 'XSX AI') + '</h2>' +
            (config.subtitle ? '<p>' + u.escapeHTML(config.subtitle) + '</p>' : '') +
          '</div>' +
          '<button class="icon-btn" type="button" data-modal-close aria-label="Kapat">' + XSX.icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body" data-modal-body></div>' +
        (config.footer === false ? '' : '<div class="modal-actions" data-modal-actions></div>') +
      '</div>';

    var dialog = backdrop.querySelector('.modal');
    var body = backdrop.querySelector('[data-modal-body]');
    var actionsEl = backdrop.querySelector('[data-modal-actions]');
    if (body) {
      if (config.body instanceof Node) body.appendChild(config.body);
      else body.innerHTML = config.body || '';
    }

    var ctx = {
      root: root, dialog: dialog, body: body, backdrop: backdrop,
      close: closeModal, restoreFocus: restoreFocus, onClose: config.onClose,
      onKey: null
    };

    var actions = Array.isArray(config.actions) ? config.actions : [];
    if (actionsEl) {
      for (var i = 0; i < actions.length; i++) {
        (function (action) {
          var btn = document.createElement('button');
          var variant = action.variant || 'ghost';
          btn.type = 'button';
          btn.className = 'btn btn-' + variant;
          if (action.id) btn.id = action.id;
          btn.innerHTML = (action.icon ? XSX.icon(action.icon) : '') + '<span>' + u.escapeHTML(action.label || '') + '</span>';
          btn.addEventListener('click', function () {
            var keep = false;
            if (typeof action.onClick === 'function') {
              try { keep = action.onClick(ctx) === false; }
              catch (e) { console.error(e); XSX.notify.error(e.message || 'İşlem başarısız.'); }
            }
            if (action.close !== false && !keep) closeModal();
          });
          actionsEl.appendChild(btn);
        })(actions[i]);
      }
    }

    backdrop.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });
    backdrop.addEventListener('mousedown', function (e) {
      if (e.target === backdrop && config.backdropClose !== false) closeModal();
    });

    ctx.onKey = function (e) {
      if (e.key === 'Escape' && config.escapeClose !== false) {
        e.stopPropagation();
        closeModal();
        return;
      }
      if (e.key !== 'Tab') return;
      var focusables = Array.prototype.slice.call(dialog.querySelectorAll(
        'a[href], button:not([disabled]), textarea, input:not([disabled]), select, [tabindex]:not([tabindex="-1"])'
      )).filter(function (node) { return node.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', ctx.onKey, true);

    root.innerHTML = '';
    root.appendChild(backdrop);
    document.body.classList.add('modal-open');
    active = ctx;

    setTimeout(function () {
      if (!active) return;
      var target = dialog.querySelector('[data-autofocus]') ||
        dialog.querySelector('input:not([type="hidden"]), textarea, select') ||
        actionsEl && actionsEl.querySelector('.btn-primary') ||
        dialog.querySelector('[data-modal-close]');
      if (target) {
        try { target.focus(); } catch (e) { /* yoksay */ }
      }
    }, 60);

    if (typeof config.onMount === 'function') {
      try { config.onMount(ctx); } catch (e) { console.error(e); }
    }

    return ctx;
  }

  function confirmModal(options) {
    options = options || {};
    return new Promise(function (resolve) {
      var settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }
      openModal({
        title: options.title || 'Emin misin?',
        subtitle: options.subtitle || '',
        body: '<p>' + u.escapeHTML(options.message || '') + '</p>' +
          (options.detail ? '<p class="hint">' + u.escapeHTML(options.detail) + '</p>' : ''),
        size: 'sm',
        onClose: function () { finish(false); },
        actions: [
          { label: options.cancelLabel || 'Vazgeç', variant: 'ghost', onClick: function () { finish(false); } },
          {
            label: options.confirmLabel || 'Onayla',
            variant: options.danger ? 'danger' : 'primary',
            onClick: function () { finish(true); }
          }
        ]
      });
    });
  }

  XSX.modal = openModal;
  XSX.closeModal = closeModal;
  XSX.confirm = confirmModal;
})(window.XSX = window.XSX || {});
