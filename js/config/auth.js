/* XSX AI — Google giriş yapılandırması
   googleClientId: Google Cloud Console > APIs & Services > Credentials > OAuth client ID (Web)
   allowedEmails: boşsa tüm doğrulanmış Google hesapları kabul edilir. */
(function (root) {
  'use strict';
  var cfg = root.XSX_AUTH || {};
  root.XSX_AUTH = {
    googleClientId: typeof cfg.googleClientId === 'string' ? cfg.googleClientId.trim() : '',
    allowedEmails: Array.isArray(cfg.allowedEmails)
      ? cfg.allowedEmails.map(function (value) { return String(value || '').trim().toLowerCase(); }).filter(Boolean)
      : [],
    sessionDays: Number(cfg.sessionDays) > 0 ? Math.min(30, Number(cfg.sessionDays)) : 7
  };
})(window);
