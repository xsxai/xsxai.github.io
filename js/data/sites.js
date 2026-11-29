/* XSX AI — dinamik uygulama kataloğu */
(function (XSX) {
  'use strict';

  var sites = [
    {
      id: 'youtube', name: 'YouTube', host: 'youtube.com',
      url: 'https://www.youtube.com/',
      search: 'https://www.youtube.com/results?search_query=',
      color: '#ff4d6d', icon: 'play', tag: 'Video',
      description: 'Video izle, müzik keşfet ve aramalarını yeni sekmede aç.',
      aliases: ['youtube', 'yuotube', 'youtub', 'yt']
    },
    {
      id: 'google', name: 'Google', host: 'google.com',
      url: 'https://www.google.com/',
      search: 'https://www.google.com/search?q=',
      color: '#5ea8ff', icon: 'search', tag: 'Arama',
      description: 'Web araması başlat, sonuçları güvenli biçimde yeni sekmede görüntüle.',
      aliases: ['google', 'gugil', 'gooogle']
    },
    {
      id: 'github', name: 'GitHub', host: 'github.com',
      url: 'https://github.com/',
      search: 'https://github.com/search?q=',
      color: '#d8e4f5', icon: 'code', tag: 'Kod',
      description: 'Açık kaynak projeleri ve kod depolarını incele.',
      aliases: ['github', 'git hub', 'githup']
    },
    {
      id: 'wikipedia', name: 'Wikipedia', host: 'tr.wikipedia.org',
      url: 'https://tr.wikipedia.org/',
      search: 'https://tr.wikipedia.org/w/index.php?search=',
      color: '#f3f6fb', icon: 'globe', tag: 'Bilgi',
      description: 'Özgür ansiklopedide konu ve kişi araştır.',
      aliases: ['wikipedia', 'vikipedi', 'wiki']
    },
    {
      id: 'spotify', name: 'Spotify', host: 'open.spotify.com',
      url: 'https://open.spotify.com/',
      search: 'https://open.spotify.com/search/',
      color: '#3ddc97', icon: 'volume', tag: 'Müzik',
      description: 'Müzik ve podcast dünyasına tarayıcıdan bağlan.',
      aliases: ['spotify', 'spotifay']
    },
    {
      id: 'mdn', name: 'MDN Web Docs', host: 'developer.mozilla.org',
      url: 'https://developer.mozilla.org/tr/',
      search: 'https://developer.mozilla.org/tr/search?q=',
      color: '#8ea8ff', icon: 'terminal', tag: 'Doküman',
      description: 'HTML, CSS ve JavaScript için güvenilir teknik kaynak.',
      aliases: ['mdn', 'mozilla docs', 'developer mozilla']
    },
    {
      id: 'stackoverflow', name: 'Stack Overflow', host: 'stackoverflow.com',
      url: 'https://stackoverflow.com/',
      search: 'https://stackoverflow.com/search?q=',
      color: '#ffb057', icon: 'list', tag: 'Topluluk',
      description: 'Yazılım sorularına topluluk çözümleri ara.',
      aliases: ['stackoverflow', 'stack overflow', 'stackover flow']
    },
    {
      id: 'figma', name: 'Figma', host: 'figma.com',
      url: 'https://www.figma.com/',
      search: 'https://www.figma.com/community/search?query=',
      color: '#f472b6', icon: 'palette', tag: 'Tasarım',
      description: 'Arayüz tasarımı ve topluluk kaynaklarını keşfet.',
      aliases: ['figma', 'figme']
    },
    {
      id: 'whatsapp', name: 'WhatsApp', host: 'web.whatsapp.com',
      url: 'https://web.whatsapp.com/',
      search: 'https://web.whatsapp.com/',
      color: '#25d366', icon: 'whatsapp', tag: 'İletişim',
      description: 'WhatsApp Web’i aç; mesaj gönderme işlemini sen onaylarsın.',
      aliases: ['whatsapp', 'whats app', 'wp']
    }
  ];

  var internalApps = [
    {
      id: 'calculator', name: 'Hesap Makinesi', icon: 'calculator',
      description: 'Klavye destekli, güvenli dört işlem makinesi.',
      keywords: ['hesap makinesi', 'hesaplama', 'calculator']
    },
    {
      id: 'notes', name: 'Not Defteri', icon: 'note',
      description: 'Notlarını bu cihazda sakla, dilediğinde geri dön.',
      keywords: ['not defteri', 'notlar', 'not al']
    },
    {
      id: 'stopwatch', name: 'Kronometre', icon: 'clock',
      description: 'Tur kaydı alabilen hassas kronometre.',
      keywords: ['kronometre', 'süre ölç', 'stopwatch']
    },
    {
      id: 'palette', name: 'Renk Paleti', icon: 'palette',
      description: 'Renk seç, uyumlu tonlar üret ve kodlarını kopyala.',
      keywords: ['renk paleti', 'renk seç', 'palet']
    }
  ];

  function siteById(id) { return sites.filter(function (s) { return s.id === id; })[0] || null; }
  function appById(id) { return internalApps.filter(function (a) { return a.id === id; })[0] || null; }

  XSX.sites = sites;
  XSX.internalApps = internalApps;
  XSX.siteById = siteById;
  XSX.appById = appById;
})(window.XSX = window.XSX || {});
