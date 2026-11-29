/* XSX AI — arama motorları için yapılandırılmış veri (domain bağımsız). */
(function () {
  'use strict';
  var data = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'XSX AI',
    url: 'https://xsx-ai-7wjm1cod60m.qoder.website/',
    alternateName: ['XSX AI 3.1 Nova', 'XSX AI VR'],
    description: 'Gemini ve OpenAI destekli Türkçe yapay zekâ uygulaması: sohbet, AI video, görsel üretimi, oyunlar, kod atölyesi ve Meta Quest 3 için birleşik VR deneyimi.',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Windows, Android, iOS, Meta Quest 3, Web browser',
    browserRequirements: 'Modern tarayıcı; WebXR için HTTPS ve Meta Quest Browser',
    inLanguage: 'tr',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' },
    featureList: [
      'Türkçe sohbet (Gemini / OpenAI, kendi anahtarıyla)',
      'AI video ve efekt stüdyosu',
      'Görsel ve meme üretimi',
      'Nova 3.1 kod atölyesi',
      'VR sineması + Meta oyunları',
      'Windows, telefon ve Quest için indirilebilir paketler'
    ],
    keywords: 'XSX AI, yapay zeka, Türkçe yapay zeka, Gemini, OpenAI, AI video, VR, Meta Quest 3, Nova'
  };
  try {
    var el = document.createElement('script');
    el.type = 'application/ld+json';
    el.textContent = JSON.stringify(data);
    document.head.appendChild(el);
  } catch (e) { /* SEO verisi arayüzü engellemez. */ }
})();
