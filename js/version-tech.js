'use strict';
/* Sürüm kartlarına basınca o sürümün kullandığı teknolojileri gösterir. */
(function () {
  var ALL_ZIP = 'https://xsxai.github.io/indir/XSX-AI-Tum-Surumler-Web.zip';
  var VR_ZIP = 'https://xsxai.github.io/indir/';

  var versions = {
    '1-0': {
      title: 'XSX AI 1.0.0',
      tagline: 'Yeşil terminal: en saf haliyle sohbet.',
      image: 'assets/foto/gelistirici.png',
      alt: 'XSX AI 1.0 terminal arayüzünü temsil eden geliştirici görseli',
      note: '1.0 döneminde arayüz tamamen tarayıcıda çalışır; sunucu tarafında sohbet saklanmaz.',
      stack: ['HTML', 'CSS', 'JavaScript', 'Gemini API', 'localStorage', 'Terminal UI'],
      details: [
        'Terminal benzeri tek ekran; komut satırı hissi.',
        'Gemini istekleri doğrudan tarayıcıdan, kendi anahtarınla yapılır.',
        'Hafıza yoktur; sohbet kısa tutulur ve sayfa yenilenince sıfırlanır.',
        'Sesli okuma tarayıcının konuşma motorunu kullanır.'
      ],
      open: 'surum/1-0.html',
      zip: ALL_ZIP
    },
    '2-0': {
      title: 'XSX AI 2.0.0',
      tagline: 'Retro pencere: ilk kalıcı sohbet düzeni.',
      image: 'assets/foto/xsx-sokak.png',
      alt: 'XSX AI 2.0 retro masaüstü temasını temsil eden sokak görseli',
      note: '2.0, pencere ve görev çubuğu metaforunu tarayıcıya taşır; hafıza hâlâ sınırlıdır.',
      stack: ['HTML', 'CSS', 'JavaScript', 'Gemini API', 'Web Speech API', '2 tur hafıza'],
      details: [
        'Gerçek pencere, başlık çubuğu ve retro masaüstü görünümü.',
        'Son iki mesajı bağlam olarak tutan kısa hafıza.',
        'Mikrofonla yazma ve tarayıcı sesiyle okuma.',
        'Kendi Gemini anahtarınla çalışır; anahtar yalnızca bu tarayıcıda kalır.'
      ],
      open: 'surum/2-0.html',
      zip: ALL_ZIP
    },
    '2-1': {
      title: 'XSX AI 2.1.0',
      tagline: 'Kenar çubuklu sohbetler: kayıt ve düzen gelir.',
      image: 'assets/avatar/xsx-karakter.jpg',
      alt: 'XSX AI 2.1 sohbet düzenini temsil eden karakter fotoğrafı',
      note: '2.1 ile sohbetler tarayıcıda saklanır; Gemini ve OpenAI yan yana seçilebilir.',
      stack: ['HTML', 'CSS', 'JavaScript', 'localStorage', 'SpeechSynthesis', 'Gemini + OpenAI'],
      details: [
        'Sol tarafta kalıcı sohbet listesi ve oturum geçmişi.',
        'Gemini veya OpenAI anahtarı aynı depoda tutulur.',
        'Mesajlar tarayıcı localStorage alanında saklanır.',
        'Sesli okuma Web Speech API üzerinden çalışır.'
      ],
      open: 'surum/2-1.html',
      zip: ALL_ZIP
    },
    '2-2': {
      title: 'XSX AI 2.2.0',
      tagline: 'Mod merkezi: tek sohbettən çok amaçlı çalışma.',
      image: 'assets/avatar/xsx-anime.webp',
      alt: 'XSX AI 2.2 mod merkezini temsil eden anime karakter görseli',
      note: '2.2, farklı görevler için hazır modlar getirir; ses etkileşimi belirginleşir.',
      stack: ['HTML', 'CSS', 'JavaScript', 'SpeechRecognition', 'SpeechSynthesis', 'Mod motoru'],
      details: [
        'Beş hazır mod ile sohbet, çeviri, kod ve yaratıcı yazım.',
        'Konuşarak yazma ve sesli yanıt okuma.',
        'Daha uzun bağlam penceresi; 10 mesaja kadar hatırlama.',
        'Tüm işlemler tarayıcıda, anahtar yine sende.'
      ],
      open: 'surum/2-2.html',
      zip: ALL_ZIP
    },
    '2-3': {
      title: 'XSX AI 2.3.0',
      tagline: 'Çift panel: görsel anlama ve çizim dönemi.',
      image: 'assets/foto/xsx-noronal.png',
      alt: 'XSX AI 2.3 görsel yeteneklerini temsil eden nöral görsel',
      note: '2.3, dosya ve görsel girdisini sohbet akışına sokar; çizim Canvas üzerinde yapılır.',
      stack: ['HTML', 'CSS', 'JavaScript', 'Canvas API', 'FileReader', 'Gemini Vision', 'Web Speech API'],
      details: [
        'İki panel: sohbet ve görsel/görev alanı.',
        'Yüklenen görseli Gemini Vision ile anlama.',
        'Canvas API ile basit çizim ve görsel düzenleme.',
        'Daha uzun oturum ve çoklu dosya okuma.'
      ],
      open: 'surum/2-3.html',
      zip: ALL_ZIP
    },
    '2-4': {
      title: 'XSX AI 2.4.0',
      tagline: 'Tam uygulama: 3D robot, stüdyolar, Windows.',
      image: 'assets/avatar/xsx-anime-konusma.webp',
      alt: 'XSX AI 2.4 konuşan karakter ve stüdyo arayüzü görseli',
      note: '2.4 artık bir PWA; 3D karakter ve yerel proje araçları WebGL tarafında çalışır.',
      stack: ['HTML', 'CSS', 'JavaScript', 'PWA', 'Three.js / WebGL', 'IndexedDB', 'BYOK'],
      details: [
        'Üç boyutlu robot karakter ve çalışma stüdyoları.',
        'Görsel, video, kod ve proje dosyaları için tek çalışma alanı.',
        'IndexedDB ile daha büyük yerel veri ve proje saklama.',
        'Windows EXE ve tarayıcı PWA aynı anahtar deposunu kullanır.'
      ],
      open: 'app.html',
      zip: ALL_ZIP
    },
    '3-0': {
      title: 'XSX AI 3.0 Nova',
      tagline: 'Nova doğuyor: ajan, web arama, 3D video.',
      image: 'assets/foto/xsx-noronal.png',
      alt: 'XSX AI 3.0 Nova ajan yapısını temsil eden nöral görsel',
      note: '3.0, sohbeti eyleme çevirir: site, uygulama, kod inceleme ve web arama aynı akışta.',
      stack: ['HTML', 'CSS', 'JavaScript', 'PWA', 'Three.js / WebGL', 'Web Search', 'PDF / kod analizi', 'IndexedDB'],
      details: [
        'Uygulama, oyun ve site oluşturma araçları.',
        'Web’de arama, PDF ve proje kodlarını inceleme.',
        '3D video sahnesi ve canlı ses akışı.',
        'Gemini ve OpenAI eşit şekilde seçilebilir; ücret anahtarınla ilgilidir.'
      ],
      open: 'surum/3-0.html',
      zip: ALL_ZIP
    },
    '3-1': {
      title: 'XSX AI 3.1 Nova',
      tagline: 'Güncel sürüm: AI video, meme ve Meta Quest 3 VR.',
      image: 'assets/foto/xsx-sokak.png',
      alt: 'XSX AI 3.1 AI video ve VR dünyasını temsil eden neon sokak görseli',
      note: '3.1, Gemini Omni video ve WebXR sinesmasını tek pakette birleştirir; indirmeler LZMA ile tek dosyadan kurulur.',
      stack: ['HTML', 'CSS', 'JavaScript', 'PWA', 'Gemini Omni', 'WebXR / Quest 3', 'Canvas + WebGL', 'Service Worker + LZMA'],
      details: [
        'Gerçek AI video: Gemini Omni 8/15 sn, OpenAI senaryolu 45 sn kurgu.',
        'Konuşan karakter ve meme videosu modu.',
        'Meta Quest 3 için WebXR sineması ve Meta oyunları.',
        'Dosyalar tek sıkıştırılmış paketten Service Worker ile tam bayt olarak kurulur.'
      ],
      open: 'surum/3-1.html',
      zip: ALL_ZIP,
      vr: true
    },
    vr: {
      title: 'XSX AI VR · Meta Quest 3',
      tagline: 'WebXR sineması: AI videoları ve oyunlar başına gelir.',
      image: 'assets/icons/xsx-vr-logo.svg',
      alt: 'XSX AI WebXR Quest 3 logosu',
      note: 'VR paketi yerel kurulum gerektirmez; Quest Browser içinde WebXR olarak açılır.',
      stack: ['WebXR', 'WebGL / Three.js', 'Web Audio', 'PWA', 'Quest Browser'],
      details: [
        '1.0 ve 3.1 VR dünyaları aynı pakette gelir.',
        'AI videolarını sinema ekranında, Meta oyunlarını ev ortamında oynatır.',
        'Kulaklık, yumruk ve enerji silahı gibi etkileşimler WebXR üzerindedir.',
        'APK veya native sideload yoktur; ZIP içindeki BASLAT-VR.html ile açılır.'
      ],
      open: 'vr.html',
      zip: ''
    }
  };

  var dialog = document.getElementById('tech-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  var elTitle = document.getElementById('tech-title');
  var elTagline = document.getElementById('tech-tagline');
  var elImage = document.getElementById('tech-image');
  var elNote = document.getElementById('tech-note');
  var elStack = document.getElementById('tech-stack');
  var elDetails = document.getElementById('tech-details');
  var elOpen = document.getElementById('tech-open');
  var elZip = document.getElementById('tech-zip');
  var elVr = document.getElementById('tech-vr');
  var closeBtn = dialog.querySelector('.tech-dialog-close');
  var lastTrigger = null;

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function fill(data) {
    elTitle.textContent = data.title;
    elTagline.textContent = data.tagline;
    elImage.src = data.image;
    elImage.alt = data.alt;
    elNote.textContent = data.note;

    clear(elStack);
    data.stack.forEach(function (item) {
      var chip = document.createElement('span');
      chip.textContent = item;
      elStack.appendChild(chip);
    });

    clear(elDetails);
    data.details.forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = item;
      elDetails.appendChild(li);
    });

    elOpen.href = data.open;
    elZip.href = data.zip;
    elVr.hidden = !data.vr;
  }

  function openFrom(trigger) {
    var key = trigger.getAttribute('data-tech-version');
    var data = versions[key];
    if (!data) return;
    lastTrigger = trigger;
    fill(data);
    if (!dialog.open) dialog.showModal();
    if (closeBtn) closeBtn.focus();
  }

  document.addEventListener('click', function (event) {
    var trigger = event.target && event.target.closest ? event.target.closest('[data-tech-version]') : null;
    if (!trigger) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (trigger.tagName === 'A') event.preventDefault();
    openFrom(trigger);
  }, true);

  if (closeBtn) {
    closeBtn.addEventListener('click', function () { dialog.close(); });
  }
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', function () {
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    lastTrigger = null;
  });
})();
