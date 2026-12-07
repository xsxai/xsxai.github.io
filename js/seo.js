/* XSX AI — arama motorları için yapılandırılmış veri (domain bağımsız). */
(function () {
  'use strict';
  var data = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'XSX AI',
    url: 'https://xsx-ai-7wjm1cod60m.qoder.website/',
    alternateName: ['XSX AI 3.1 Nova'],
    description: 'Gemini ve OpenAI destekli Türkçe yapay zekâ uygulaması: sohbet, AI video, görsel üretimi, oyunlar ve kod atölyesi.',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Windows, Android, iOS, Web browser',
    browserRequirements: 'Modern tarayıcı',
    inLanguage: 'tr',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' },
    featureList: [
      'Türkçe sohbet (Gemini / OpenAI, kendi anahtarıyla)',
      'AI video ve efekt stüdyosu',
      'Görsel ve meme üretimi',
      'Nova 3.1 kod atölyesi',
      'Windows ve telefon için indirilebilir paketler'
    ],
    keywords: 'XSX AI, yapay zeka, Türkçe yapay zeka, Gemini, OpenAI, AI video, Nova'
  };
  try {
    var el = document.createElement('script');
    el.type = 'application/ld+json';
    el.textContent = JSON.stringify(data);
    document.head.appendChild(el);
  } catch (e) { /* SEO verisi arayüzü engellemez. */ }
})();
