window.XSX_RELEASES = [
  {
    version: '3.1.0', name: 'XSX AI 3.1 Nova', date: '2026-11-28', status: 'released', current: true,
    run: { href: 'surum/3-1.html', label: 'Nova 3.1’i tarayıcıda aç', note: 'AI video • konuşan karakter • meme • VR' },
    summary: 'Nova 3.1: gerçek Gemini Omni AI video (8/15 sn), OpenAI 45 sn kurgu (OpenAI senaryo + ses, Gemini/yerel görüntü), konuşan karakter, meme modu, Meta Quest 3 WebXR sineması, güncelleştirme ve yeni üretim araçları. Orijinal Nova 3.0 korunuyor.',
    tags: ['AI video', 'Konuşan karakter', 'Meme', 'VR', '45 sn'],
    features: [
      'Gemini Omni ile gerçek AI video: 8 saniye tek klib veya 30/45 saniyede otomatik zincir (Gemini Omni 1.1/1.2)',
      'OpenAI 45 sn kurgu: OpenAI senaryo üretimi + seslendirme (gpt-4o-mini-tts), görüntüyü Gemini Omni veya yerel konuşan karakter kullanır',
      'Konuşan karakter: kameraya doğrudan konuşan, doğal göz hareketi ve ağız hareketiyle konuşan yapay zekâ karakteri',
      'Meme modu: abartılı yüz ifadeleri, büyük Impact altyazı, komedi santajı',
      'Meta Quest 3 VR sineması: WebXR + Three.js, üretilen videoları IndexedDB depolamasından oynatır',
      'Yeni kısayollar: /video, /meme, /senaryo, /vr, /ses · üretim araçları paneli eklendi',
      'OpenAI video API’leri 24 Eylül 2026’da kapatıldı; bu yüzden “OpenAI 45 sn” yolu gerçek video üretmeye devam eder'
    ],
    fixes: ['Orijinal Nova 3.0 sürümü ve verileri korunuyor; yeni sürüm ayrı bir tarayıcı deposu kullanır.'],
    changelog: [{ date: '2026-11-28', text: 'Nova 3.1: Gemini Omni AI video, OpenAI 45 sn kurgu, konuşan karakter, meme, VR ve üretim araçları eklendi.' }]
  },
  {
    version: '3.0.0', name: 'XSX AI 3.0 Nova', date: '2026-11-16', status: 'released',
    run: { href: 'surum/3-0.html', label: 'Nova’yı tarayıcıda aç', note: 'uygulama • oyun • site • canlı ses' },
    summary: 'Nova: uygulama, oyun ve site oluşturucu; güvenli önizleme ve HTML indirme. Web araması, görsel, 2D/3D/4D yerel video, PDF/kod inceleme, proje seçimi, kalıcı notlar ve canlı sesli sohbet. Başlangıçta açık onay ister; yalnızca seçtiğin dosyaları kullanır.',
    tags: ['Uygulama oluştur', 'Canlı konuş', 'PDF / kod', 'ZIP'],
    features: [
      'Uygulama, oyun ve site: akışlı kod, izole önizleme, hata düzeltme ve HTML indirme',
      'İzinli proje klasöründen en fazla 40 kod/metin dosyası ekleme; 1 MB toplam sınır',
      'Web araması ve kaynaklar; Gemini / OpenAI görsel oluşturma ve düzenleme',
      '2D/3D/4D yerel animasyonlu video, 3/5/8 saniye, yatay/dikey/kare ve müzik (video modeli değildir)',
      'Canlı konuşma: mikrofon izniyle sesli giriş ve tarayıcı sesiyle yanıt',
      'PDF, görsel ve metin ekleri; 30 kalıcı not; 40 mesaj bağlamı; geçmişte arama',
      'Başlangıç onayı, isteğe bağlı tam ekran; tüm disk veya yönetici yetkisi istemez',
      'Windows ve telefon için EXE içermeyen ZIP; telefonda tarayıcı önerilir'
    ],
    fixes: ['Üretilen uygulamalar anahtar deposundan izole edilir; önizlemenin ağ erişimi engellenir.'],
    changelog: [{ date: '2026-11-16', text: 'Uygulama/oyun/site oluşturucu, canlı konuşma, proje seçimi, hafıza, PDF, 3D video ve ZIP paketleri eklendi.' }]
  },
  {
    version: '2.4.0', name: 'XSX AI 2.4.0', date: '2026-11-15', status: 'released',
    run: { href: 'app.html', label: '2.4’ü tarayıcıda aç', note: '3D asistan • stüdyolar' },
    summary: 'Mevcut 2.4 arayüzü korunuyor. Sohbet, 3D asistan, görsel ve video stüdyoları; yeni indirme ZIP web paketidir, EXE içermez. Windows’a özel sistem işlemleri web paketinde kullanılamaz.',
    tags: ['3D asistan', 'Stüdyolar', 'Ses', 'ZIP'],
    features: ['Gemini sohbeti ve sesli giriş/okuma', 'Görsel ve yerel 2D/3D/4D video stüdyoları', 'Telefon tarayıcısında kullanım ve ana ekrana ekleme'],
    fixes: [], changelog: [{ date: '2026-11-16', text: 'Windows ve telefon indirmeleri EXE içermeyen ZIP web paketine yönlendirildi.' }]
  },
  {
    version: '2.3.0', name: 'XSX AI 2.3.0', date: '2026-11-15', status: 'archived',
    run: { href: 'surum/2-3.html', label: '2.3’ü tarayıcıda aç', note: 'çift panel • görsel' },
    summary: 'Soru günlüğü ve yanıt görüntüleyicisi ayrı panellerde. Görsel üretme ve görsel ekleme, sesli giriş/okuma.',
    tags: ['Çift panel', 'Görsel', 'Ses'],
    features: ['Görsel oluşturma, ekleme ve indirme', 'İki panelli soru-cevap görünümü', 'Sesle yazma ve sesli okuma'], fixes: [], changelog: []
  },
  {
    version: '2.2.0', name: 'XSX AI 2.2.0', date: '2026-11-15', status: 'archived',
    run: { href: 'surum/2-2.html', label: '2.2’yi tarayıcıda aç', note: 'Mod Merkezi' },
    summary: 'Mod Merkezi: farklı görevler için kartlar, biçimlendirilmiş yanıtlar ve sesli kullanım.',
    tags: ['Modlar', 'Kartlar', 'Ses'], features: ['Göreve göre mod seçimi', 'Markdown yanıtlar', 'Sesle yazma ve sesli okuma'], fixes: [], changelog: []
  },
  {
    version: '2.1.0', name: 'XSX AI 2.1.0', date: '2026-11-15', status: 'archived',
    run: { href: 'surum/2-1.html', label: '2.1’i tarayıcıda aç', note: 'kenar çubuklu sohbet' },
    summary: 'Kayıtlı sohbetler, kenar çubuğu ve mesaj baloncukları. Sesle yazma ve yanıtları sesli okuma.',
    tags: ['Geçmiş', 'Baloncuklar', 'Ses'], features: ['Kayıtlı sohbetler', 'Sesle yazma ve sesli okuma'], fixes: [], changelog: []
  },
  {
    version: '2.0.0', name: 'XSX AI 2.0.0', date: '2026-11-15', status: 'archived',
    run: { href: 'surum/2-0.html', label: '2.0’ı tarayıcıda aç', note: 'klasik pencere' },
    summary: 'Klasik masaüstü penceresi; en yeni yanıt üstte, son iki soru-cevap hafızada. Sesle yazma ve sesli okuma eklendi.',
    tags: ['Klasik', 'Kısa hafıza', 'Ses'], features: ['Kısa ve sade yanıtlar', 'Son iki soru-cevap bağlamı', 'Sesle yazma ve sesli okuma'], fixes: [], changelog: []
  },
  {
    version: '1.0.0', name: 'XSX AI 1.0.0', date: '2026-11-14', status: 'archived',
    run: { href: 'surum/1-0.html', label: '1.0’ı tarayıcıda aç', note: 'nöral terminal' },
    summary: 'Yeşil terminal arayüzü; hafızasız, tek turlu ve kısa yanıtlar. Sesle yazma ve sesli okuma eklendi.',
    tags: ['Terminal', 'İlk sürüm', 'Ses'], features: ['Terminal komutları', 'Kısa, hafızasız sohbet', 'Sesle yazma ve sesli okuma'], fixes: [], changelog: []
  }
];
window.XSX_RELEASES.forEach(function (release) {
  var file = 'XSX-AI-Tum-Surumler-Web.zip';
  release.downloads = { windows: { href: 'https://xsxai.github.io/indir/XSX-AI-VR-3.1.0-Quest.zip' + file, file: file }, zip: { href: 'https://xsxai.github.io/indir/XSX-AI-VR-3.1.0-Quest.zip' + file } };
});
