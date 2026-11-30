/* XSX AI — güvenli komut ayrıştırıcı */
(function (XSX) {
  'use strict';

  var u = XSX.utils;

  function speechRate() {
    var rate = Number(XSX.settings && XSX.settings.rate);
    return rate >= 0.5 && rate <= 2 ? rate : 2;
  }

  var VERBS = ['ac', 'acar', 'acar misin', 'acsana', 'aciver', 'acabilir', 'acil', 'git', 'gidelim', 'gir', 'baslat', 'goster'];
  var SEARCH_VERBS = ['ara', 'arat', 'arama', 'aramak', 'search'];

  function tokens(folded) { return folded ? folded.split(' ') : []; }

  function hasVerb(folded) {
    var list = tokens(folded);
    for (var i = 0; i < list.length; i++) {
      for (var j = 0; j < VERBS.length; j++) {
        if (list[i] === VERBS[j]) return true;
        if (VERBS[j].indexOf(' ') !== -1 && folded.indexOf(VERBS[j]) !== -1) return true;
      }
    }
    return false;
  }

  function hasSearchVerb(folded) {
    var list = tokens(folded);
    for (var i = 0; i < list.length; i++) {
      if (SEARCH_VERBS.indexOf(list[i]) !== -1) return true;
    }
    return false;
  }

  function aliasMatch(folded, alias) {
    alias = u.fold(alias);
    if (!alias) return false;
    if (alias.indexOf(' ') !== -1) return folded.indexOf(alias) !== -1;
    var list = tokens(folded);
    for (var i = 0; i < list.length; i++) {
      var token = list[i];
      if (token === alias) return true;
      if (alias.length >= 5 && token.indexOf(alias) === 0) return true;
      if (alias.length >= 5 && Math.abs(token.length - alias.length) <= 2 && u.levenshtein(token, alias) <= 1) return true;
    }
    return false;
  }

  function findSite(folded) {
    var sites = XSX.sites || [];
    for (var i = 0; i < sites.length; i++) {
      var site = sites[i];
      for (var j = 0; j < site.aliases.length; j++) {
        if (aliasMatch(folded, site.aliases[j])) return site;
      }
    }
    return null;
  }

  function findApp(folded) {
    var apps = XSX.internalApps || [];
    for (var i = 0; i < apps.length; i++) {
      for (var j = 0; j < apps[i].keywords.length; j++) {
        if (aliasMatch(folded, apps[i].keywords[j])) return apps[i];
      }
    }
    return null;
  }

  function cleanQuery(value) {
    return String(value || '')
      .replace(/^[\s,;:]+|[\s,;:!"'?]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
  }

  function detectSearch(soft, folded) {
    if (!hasSearchVerb(folded)) return null;

    var patterns = [
      { re: /(google|youtube|wikipedia|vikipedi|github)\s*(?:da|de|dan|den)?\s+(.+?)\s+(?:ara|arat|arama yap|aramak istiyorum)\b/, site: 1, query: 2 },
      { re: /(.+?)\s+(google|youtube|wikipedia|vikipedi|github)\s*(?:da|de)?\s+(?:ara|arat)\b/, site: 2, query: 1 },
      { re: /(google|youtube|wikipedia|vikipedi|github)\s*(?:da|de)?\s+(?:ara|arat|arama yap)[:,]?\s+(.+)/, site: 1, query: 2 }
    ];

    for (var i = 0; i < patterns.length; i++) {
      var p = patterns[i];
      var m = soft.match(p.re);
      if (!m) continue;
      var query = cleanQuery(m[p.query]);
      if (!query) continue;
      if (SEARCH_VERBS.indexOf(u.fold(query)) !== -1) continue;
      var siteName = u.fold(m[p.site]);
      var siteId = siteName === 'vikipedi' ? 'wikipedia' : siteName;
      var site = XSX.siteById(siteId);
      if (!site) continue;
      var url = site.search + encodeURIComponent(query);
      return {
        type: 'search',
        site: site,
        query: query,
        url: url,
        label: site.name + ' • ' + u.truncate(query, 46),
        successReply: site.name + ' üzerinde “' + query + '” araması yeni sekmede açıldı.',
        failReply: 'Arama için yeni sekme açılamadı. Tarayıcı açılır pencereleri engellemiş olabilir; adres çubuğundan izin verip tekrar dene.'
      };
    }
    return null;
  }

  function detectNavigate(folded) {
    var coding = ['kodlama merkezi', 'kodlama merkezine', 'kodlama merkezini', 'kod yaz', 'kod yazalim', 'html yaz', 'css yaz', 'javascript yaz', 'python kodu', 'site yap', 'web sitesi yap', 'uygulama yap'];
    var game = ['oyun gelistir', 'oyun yap', 'oyun yaz', 'oyun studyosu', 'oyun studyosuna', 'oyun studyosunu', 'oyun gelistirme', 'oyunu ac', 'oyun ac', 'oyun bolumu', 'oyuna git'];
    var voice = ['ses studyosu', 'ses studyosuna', 'sesli konus', 'mikrofonu ac', 'ses tanima'];
    var projects = ['projelerim', 'projeleri ac', 'proje listesi', 'projeler bolumu'];
    var files = ['dosyalarim', 'dosyalari ac', 'dosya yukle', 'dosyalar bolumu'];
    var settings = ['ayarlari ac', 'ayarlar bolumu', 'api ayarlari', 'ayarlar ekrani'];
    var apps = ['dinamik uygulamalar', 'uygulama katalogu', 'uygulamalar bolumu'];
    var computer = ['bilgisayar', 'bilgisayarim', 'bilgisayarimi ac', 'bilgisayar taramasi', 'bilgisayari tara', 'bilgisayari analiz et', 'sistemi tara', 'disk analizi', 'depolama analizi', 'bilgisayar raporu'];

    function hit(keys) {
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (folded.indexOf(key) !== -1) {
          var strong = /kod yaz|oyun yap|oyun gelistir|oyun yaz|kodlama merkez|projelerim|dinamik uygulamalar|sesli konus|bilgisayar|disk analizi|depolama analizi|sistemi tara/.test(key);
          var isBare = folded === key;
          var verbed = hasVerb(folded);
          if (strong || verbed || isBare) return key;
        }
      }
      return null;
    }

    if (folded.indexOf('oyun fikri') !== -1 || folded.indexOf('oyun onerisi') !== -1) return null;

    var match;
    if ((match = hit(coding))) return { workspace: 'coding', label: 'Kodlama Merkezi', prompt: true };
    if ((match = hit(game))) return { workspace: 'game', label: 'Oyun Stüdyosu', prompt: true };
    if ((match = hit(voice))) return { workspace: 'voice', label: 'Ses Stüdyosu' };
    if ((match = hit(projects))) return { workspace: 'projects', label: 'Projelerim' };
    if ((match = hit(files))) return { workspace: 'files', label: 'Dosyalar' };
    if ((match = hit(settings))) return { workspace: 'settings', label: 'Ayarlar' };
    if ((match = hit(apps))) return { workspace: 'apps', label: 'Dinamik Uygulamalar' };
    if ((match = hit(computer))) {
      var computerAction = /analiz|rapor/.test(folded) ? 'analyze' : (/tara|tarama/.test(folded) ? 'scan' : '');
      return { workspace: 'computer', label: 'Bilgisayarım', action: computerAction };
    }
    return null;
  }

  function parse(text) {
    var raw = String(text == null ? '' : text).trim();
    if (!raw) return null;
    var soft = u.softLower(raw);
    var folded = u.fold(raw);

    /* Siteyi klonla: benzer ama özgün bir site üret */
    if (/(site|sayfa|web sitesi)/.test(folded) && /(klonla|kopyala|benzer|yeniden tasarla|aynisini yap)/.test(folded)) {
      var cloneUrlMatch = raw.match(/https?:\/\/[^\s<>"']+/i);
      var cloneUrl = cloneUrlMatch ? cloneUrlMatch[0].replace(/[),.;!?]+$/, '') : '';
      return {
        type: 'navigate',
        workspace: 'siteclone',
        params: cloneUrl ? { url: cloneUrl } : {},
        label: 'Site Klonla',
        successReply: cloneUrl ? 'Site Klonla açıldı; adresi okuyup özgün bir tasarım üreteceğim.' : 'Site Klonla açıldı. Bir site adresi yapıştır.'
      };
    }

    /* Video üretimi */
    var videoCmd = detectVideo(raw, folded);
    if (videoCmd) return videoCmd;

    /* Görsel üretimi */
    var imageCmd = detectImage(raw, folded);
    if (imageCmd) return imageCmd;

    /* Doğrudan http(s) bağlantısı */
    var urlMatch = raw.match(/https?:\/\/[^\s<>"']+/i);
    if (urlMatch) {
      var url = urlMatch[0].replace(/[),.;!?]+$/, '');
      if (u.isValidHttpUrl(url)) {
        return {
          type: 'open',
          url: url,
          label: 'Bağlantı',
          successReply: 'Bağlantıyı yeni sekmede açtım.',
          failReply: 'Bağlantı açılamadı. Tarayıcı yeni sekmeyi engellemiş olabilir.'
        };
      }
    }

    /* İzin, ekran, kamera, ses ve WhatsApp komutları */
    var action = detectAction(raw, soft, folded);
    if (action) return action;

    /* Arama komutları */
    var search = detectSearch(soft, folded);
    if (search) return search;

    /* YouTube aç: güvenli web sekmesi, uygulama/OS erişimi yok. */
    var lower = String(soft || '').toLowerCase();
    if ((/\byoutube\b|\byt\b/.test(lower)) && hasVerb(folded) && !hasSearchVerb(folded)) {
      return {
        type: 'open',
        url: 'https://www.youtube.com/',
        label: 'YouTube',
        successReply: 'YouTube yeni sekmede açıldı.',
        failReply: 'YouTube açılamadı. Tarayıcı açılır pencereleri engellemiş olabilir; adres çubuğundan izin verip tekrar dene.'
      };
    }

    /* Yeni sekme */
    if (folded.indexOf('yeni sekme') !== -1 && hasVerb(folded)) {
      return {
        type: 'newtab',
        url: 'about:blank',
        label: 'Yeni sekme',
        successReply: 'Yeni sekme açtım.',
        failReply: 'Yeni sekme açılamadı. Tarayıcı açılır pencereleri engellemiş olabilir.'
      };
    }

    /* Uygulama komutları */
    var app = findApp(folded);
    if (app && (hasVerb(folded) || hasPhrase(folded, app.name))) {
      var appVerb = hasVerb(folded) || folded.indexOf(u.fold(app.name)) !== -1;
      if (appVerb && folded.indexOf('nedir') === -1) {
        return {
          type: 'app',
          appId: app.id,
          label: app.name,
          successReply: app.name + ' açıldı.',
          failReply: app.name + ' şu anda açılamadı.'
        };
      }
    }

    /* Site açma */
    var site = findSite(folded);
    if (site && hasVerb(folded)) {
      return {
        type: 'open',
        site: site,
        url: site.url,
        label: site.name,
        successReply: site.name + ' yeni sekmede açıldı.',
        failReply: site.name + ' açılamadı. Tarayıcı yeni sekmeyi engellemiş olabilir; adres çubuğundan izin verip tekrar dene.'
      };
    }

    /* Bilgisayar tarama ve analiz */
    if (/(bilgisayar|sistem|disk|depolama|ssd|surucu)/.test(folded) && /(tara|tarama|analiz|rapor)/.test(folded)) {
      var scanAction = /analiz|rapor/.test(folded) && !/tara|tarama/.test(folded) ? 'analyze' : 'scan';
      return {
        type: 'navigate',
        workspace: 'computer',
        params: { action: scanAction },
        label: 'Bilgisayarım',
        successReply: 'Bilgisayarım açılıyor. Tarama yalnızca izin verdiğinde başlar.'
      };
    }

    /* Çalışma alanına yönlendirme */
    var nav = detectNavigate(folded);
    if (nav) {
      var navParams = nav.prompt ? { prompt: raw, autoGenerate: false } : {};
      if (nav.action) navParams.action = nav.action;
      return {
        type: 'navigate',
        workspace: nav.workspace,
        params: navParams,
        label: nav.label,
        successReply: nav.label + ' açılıyor' + (nav.prompt ? '; isteğini oraya taşıdım.' : '.')
      };
    }

    return null;
  }

  var IMAGE_STYLES = [
    ['anime', /anime|manga/],
    ['cinematic', /sinematik|film gibi|dramatik/],
    ['3d', /\b3d\b|hacimli|render/],
    ['minimal', /minimal|sade|temiz/],
    ['product', /urun|tanitim|reklam/],
    ['neon', /neon|cyberpunk|siber/]
  ];

  var VIDEO_STYLES = [
    ['battle', /kapis|kavga|dovus|aksiyon|savas|duello/],
    ['minecraft', /minecraft|blok dunya|bloklu|voxel|kupler/],
    ['anime', /anime|manga/],
    ['trailer', /fragman|treyler|tanitim filmi/],
    ['cartoon', /cizgi film|cartoon|komik/],
    ['noir', /noir|siyah beyaz/],
    ['neon', /neon|cyberpunk|siber/],
    ['cinematic', /sinematik|film gibi|dramatik/]
  ];

  function detectVideo(raw, folded) {
    var hasNoun = /(video|klip|animasyon|sahne|veo)/.test(folded);
    var hasVerb = /(uret|olustur|cikar|hazirla|yap|generate|cevir|kaydet)/.test(folded);
    if (!hasNoun || !hasVerb) return null;
    var prompt = String(raw || '').replace(/^\s*(?:bana\s+|lütfen\s+|hemen\s+)/i, '');
    var colon = prompt.match(/[:：]\s+([^\s].*)$/);
    if (colon) prompt = colon[1];
    prompt = prompt
      .replace(/\b(?:9\s*[:x\/]\s*16|16\s*[:x\/]\s*9|1\s*[:x\/]\s*1)\b/gi, ' ')
      .replace(/(^|\s)(?:video(?:su|yu|ya|da|dan|nun|yla|lar|ler)?|klip(?:i|ini|in|ler)?|animasyon(?:u|unu|un|lar)?|sahne(?:si|sini|sinin|de|ye|ler)?|veo|film(?:i|ler)?)(?=\s|$)/gi, ' ')
      .replace(/(^|\s)(?:üret|uret|oluştur|olustur|çıkar|cikar|hazırla|hazirla|yap|generate|çevir|cevir)(?=\s|$)/gi, ' ')
      .replace(/(^|\s)(?:dikey|yatay|kare|portre|yerel|offline|internetsiz)(?=\s|$)/gi, ' ')
      .replace(/(^|\s)(?:3d|4d|üç boyutlu|uc boyutlu|3 boyutlu|dört boyutlu|dort boyutlu)(?=\s|$)/gi, ' ')
      .replace(/(^|\s)(?:gemini|ai|omni)\s+ile(?=\s|$)/gi, ' ')
      .replace(/(^|\s)\d+\s*(?:saniye|sn)(?=\s|$)/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    prompt = prompt
      .replace(/^(?:bir\s+)?(?:video|klip|animasyon|sahne|film)\b\s*/i, '')
      .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
      .trim();
    if (prompt.length < 2) prompt = '';
    var style = 'cinematic';
    for (var i = 0; i < VIDEO_STYLES.length; i++) {
      if (VIDEO_STYLES[i][1].test(folded)) { style = VIDEO_STYLES[i][0]; break; }
    }
    var soft = u.softLower(raw);
    var ratio = /(9\s*[:x\/]\s*16|dikey|portre)/i.test(soft) ? '9:16' : (/(1\s*[:x\/]\s*1|kare)/i.test(soft) ? '1:1' : '16:9');
    var duration = 3;
    var lengthMatch = folded.match(/(\d+)\s*(?:saniye|sn|dakika|dk)/);
    if (lengthMatch) {
      var wanted = Number(lengthMatch[1]);
      if (/(dakika|dk)\s*$/i.test(lengthMatch[0])) wanted *= 60;
      duration = Math.max(3, Math.min(240, Math.round(wanted || 4)));
    }
    var camera = 'auto';
    if (/(orbit|etrafinda|etrafında|donen kamera|dönen kamera)/.test(folded)) camera = 'orbit';
    else if (/(zum|züm|yakinlas|yakınlaş)/.test(folded)) camera = 'dolly';
    else if (/(havadan|drone|kus bakisi|kuş bakışı)/.test(folded)) camera = 'aerial';
    else if (/(takip|kovalama)/.test(folded)) camera = 'handheld';
    else if (/(sabit kamera|sabit)/.test(folded)) camera = 'lock';
    var dimension = /(\b4d\b|4 boyut|dort boyut|zaman gecisi)/.test(folded)
      ? '4d'
      : (/(\b3d\b|3 boyut|uc boyut|derinlik|hacim|stereoskopik)/.test(folded) ? '3d' : '2d');
    var wantsAI = /(\bai\b|omni|gemini)/.test(folded);
    var kind = /(yerel|animasyon|offline|internetsiz|ucretsiz|bedava|\bfree\b)/.test(folded) || (dimension !== '2d' && !wantsAI) ? 'local' : 'ai';
    return {
      type: 'video-gen',
      prompt: prompt.slice(0, 900),
      style: style,
      camera: camera,
      dimension: dimension,
      ratio: ratio,
      duration: duration,
      kind: kind,
      label: 'Video üret',
      successReply: prompt
        ? 'Video Stüdyo açıldı; “' + prompt.slice(0, 60) + '” için ' + (kind === 'local' ? 'ücretsiz 3' : duration) + ' saniyelik ' + (dimension === '4d' ? '4D' : (dimension === '3d' ? '3D' : '')) + ' klip üretiliyor.'
        : 'Video Stüdyo açıldı. Ücretsiz 3 sn video anahtarsız çalışır; istersen AI video da seç.'
    };
  }

  function detectImage(raw, folded) {
    var hasNoun = /(gorsel|resim|fotograf|illustrasyon|logo|ikon|afis|poster|duvar kagidi|kapak|avatar)/.test(folded);
    var hasVerb = /(uret|olustur|ciz|hazirla|yap|generate)/.test(folded);
    if (!hasNoun || !hasVerb) return null;
    var prompt = String(raw || '').replace(/^\s*(?:bana\s+|lütfen\s+|hemen\s+)/i, '');
    var colon = prompt.match(/[:：]\s*(.+)$/);
    if (colon) {
      prompt = colon[1];
    } else {
      var verb = prompt.match(/(?:üret|olustur|oluştur|çiz|ciz|hazirla|hazırla|yap|generate)\b/i);
      if (verb) {
        var before = prompt.slice(0, verb.index).trim();
        var after = prompt.slice(verb.index + verb[0].length).replace(/^[\s:：,-]+/, '').trim();
        prompt = after || before;
      }
    }
    prompt = prompt
      .replace(/^(?:bir\s+)?(?:gorsel|görsel|resim|fotograf|fotoğraf|illustrasyon|logo|ikon|afis|afiş|poster|duvar\s+kagidi|duvar\s+kağıdı|kapak|avatar)\b\s*/i, '')
      .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
      .trim();
    if (prompt.length < 2) prompt = '';
    var style = 'neon';
    for (var i = 0; i < IMAGE_STYLES.length; i++) {
      if (IMAGE_STYLES[i][1].test(folded)) { style = IMAGE_STYLES[i][0]; break; }
    }
    var kind = /(yerel|taslak|offline|internetsiz)/.test(folded) ? 'local' : 'ai';
    return {
      type: 'image-gen',
      prompt: prompt.slice(0, 800),
      style: style,
      kind: kind,
      label: 'Görsel üret',
      successReply: prompt
        ? 'Görsel Stüdyo açıldı; “' + prompt.slice(0, 60) + '” için görsel üretiliyor.'
        : 'Görsel Stüdyo açıldı. İstediğin görseli yaz.'
    };
  }

  function hasPhrase(folded, phrase) { return folded.indexOf(u.fold(phrase)) !== -1; }

  function cleanMessage(value) {
    return String(value || '')
      .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
      .replace(/^whatsapp(?:'?(?:a|e|tan|dan|ta|ya|ye))?(?:\s+üzerinden)?\s*(?:mesaj[ıi]?)?\s*[:：,]?\s*/i, '')
      .replace(/^(?:şu\s+)?(?:mesaj[ıi]?|metni|şunu)\s*[:：]?\s*/i, '')
      .replace(/\s+(?:mesa+j[ıi]?(?:n[ıi])?|metni)$/i, '')
      .trim();
  }

  function cleanContact(value) {
    var contact = String(value || '')
      .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
      .replace(/^whatsapp(?:'?(?:a|e|tan|dan|ta|ya|ye))?(?:\s+üzerinden)?\s*[:,]?\s*/i, '')
      .replace(/\s+(?:kişisine|kişiye|adlı kişiye|numarasına)$/i, '')
      .trim();
    if (/^(şu|bu|o|kişi|kisi)$/i.test(contact)) return '';
    if (/^(şu|bu|o)\s+(kişi|kisi|kişiye|kisiye)/i.test(contact)) return '';
    return contact;
  }

  function parseWhatsappCommand(raw) {
    var body = String(raw || '')
      .replace(/^\s*whatsapp(?:'?(?:a|e|tan|dan|ta|ya|ye))?(?:\s+üzerinden)?\s*[:,]?\s*/i, '')
      .trim();
    var patterns = [
      /(.+?)\s+(?:kişisine|kişiye|adlı kişiye|numarasına)\s+([\s\S]+?)\s*(?:gönder|yolla|paylaş)\s*$/i,
      /(.+?)(?:'?(?:ye|ya|e|a))\s+["“]?([\s\S]+?)["”]?\s*(?:gönder|yolla|paylaş)\s*$/i,
      /^(.+?)\s+(?:kişisine|kişiye|adlı kişiye|numarasına)\s*(?:mesaj[ıi]?)?\s*(?:gönder|yolla|paylaş)\s*$/i
    ];
    for (var i = 0; i < patterns.length; i++) {
      var match = body.match(patterns[i]);
      if (!match) continue;
      var contact = cleanContact(match[1]);
      var text = cleanMessage(match[2]);
      if (contact || text) {
        return { contact: contact, text: text };
      }
    }
    return null;
  }

  function detectAction(raw, soft, folded) {
    if (/ekran paylasimini kapat|ekran paylasimini durdur|ekrani paylasmayi kapat/.test(folded)) {
      return { type: 'action', action: 'screen-close', label: 'Ekran paylaşımını kapat', successReply: 'Ekran paylaşımı kapatıldı.' };
    }
    if (/ekran paylas|ekrani paylas/.test(folded)) {
      return { type: 'action', action: 'screen-open', label: 'Ekran paylaşımı', successReply: 'Ekran seçimi açılıyor. Paylaşacağın ekranı veya pencereyi seç.' };
    }
    if (/kamerayi kapat|kamerayi durdur/.test(folded)) {
      return { type: 'action', action: 'camera-close', label: 'Kamerayı kapat', successReply: 'Kamera kapatıldı.' };
    }
    if (/kamerayi ac$|kamerayi ac\b|kamera ac$/.test(folded) || folded === 'kamerayi ac') {
      return { type: 'action', action: 'camera-open', label: 'Kamera', successReply: 'Kamera açılıyor; izin isterse onayla.' };
    }
    if (/mikrofonu kapat|mikrofonu durdur/.test(folded)) {
      return { type: 'action', action: 'mic-close', label: 'Mikrofonu kapat', successReply: 'Mikrofon ve konuşma durduruldu.' };
    }
    if (/direkt konus|canli konus|hemen dinle|dinlemeye basla|konusmaya basla/.test(folded)) {
      return { type: 'action', action: 'listen', label: 'Canlı konuşma', successReply: 'Seni dinliyorum; konuş, susunca yanıtlayacağım.' };
    }
    if (/ekran goruntusu al|ekran fotograf|ekrani incele/.test(folded)) {
      return { type: 'action', action: 'screen-shot', label: 'Ekranı incele', successReply: 'Ekran görüntüsü alınıyor; paylaşım açık değilse önce ekran paylaşımını başlat.' };
    }
    if (/gercek karakter|fotograf karakter|fotografli karakter|kendi yuzum|gercek yuz/.test(folded)) {
      return { type: 'action', action: 'profile-real', label: 'Anime karakter', successReply: 'Anime karakter profili açıldı.' };
    }
    if (/animasyonlu karakter|karakteri (ac|goster)|karakter profil|avatar profil|çizim karakter|cizim karakter/.test(folded)) {
      return { type: 'action', action: 'profile-avatar', label: 'Çizim karakter', successReply: 'Çizim karakter profili açıldı.' };
    }
    if (/(3d|uc boyutlu) robot|robot gorunum|robotu (ac|goster)|robot profili/.test(folded)) {
      return { type: 'action', action: 'profile-robot', label: '3D robot', successReply: '3D robot görünümüne geçildi.' };
    }
    if (/karakter sec|karakter secimi|profil sec|asistan karakteri/.test(folded)) {
      return { type: 'action', action: 'profile-pick', label: 'Karakter seçimi', successReply: 'Karakter seçim ekranı açıldı.' };
    }
    if (/tam ekran|tam ekrani (ac|kapat)|fullscreen/.test(folded)) {
      return { type: 'action', action: 'fullscreen', label: 'Tam ekran', successReply: 'Tam ekran değiştirildi.' };
    }
    if (/guvenlik merkezi|guvenlik ayarlari|sifre ayarlari|giris kilidi/.test(folded)) {
      return { type: 'action', action: 'security', label: 'Güvenlik', successReply: 'Güvenlik ayarları açıldı.' };
    }
    if (/mikrofonu ac|mikrofon ac$/.test(folded)) {
      return { type: 'action', action: 'mic-open', label: 'Mikrofon', successReply: 'Mikrofon açılıyor; konuş, susunca yanıtlayacağım.' };
    }
    if (/izin merkezi|izinleri ac|izinleri goster|izin ekrani|izin ayarlari/.test(folded) ||
        /(mikrofon|kamera|ekran|pano|bildirim) izni/.test(folded)) {
      return { type: 'action', action: 'permissions', label: 'İzin merkezi', successReply: 'İzin merkezi açıldı. Mikrofon, kamera, ekran, pano ve bildirim izinlerini buradan yönet.' };
    }
    if (/^(sus|sessiz ol|durdur|konusmayi durdur|cevabi durdur|hemen sus)$/.test(folded) || folded === 'sus lutfen') {
      return { type: 'action', action: 'stop', label: 'Sus', successReply: 'Ses ve konuşma durduruldu.' };
    }
    if (/tekrar oku|tekrar soyle|son yaniti oku|son cevabi oku/.test(folded)) {
      return { type: 'action', action: 'repeat', label: 'Tekrar oku', successReply: 'Son yanıt sesli okunuyor.' };
    }
    if (/yeni sohbet|sohbeti temizle|sohbeti sifirla|sohbeti yenile/.test(folded)) {
      return { type: 'action', action: 'chat-new', label: 'Yeni sohbet', successReply: 'Yeni sohbet açıldı.' };
    }
    if (/^(kilitle|ekrani kilitle|oturumu kilitle|uygulamayi kilitle)$/.test(folded)) {
      return { type: 'action', action: 'lock', label: 'Kilitle', successReply: 'XSX kilitlendi.' };
    }
    if (/sesi kapat|sessize al|sesli yaniti kapat/.test(folded)) {
      return { type: 'action', action: 'speech-off', label: 'Sesli yanıtlar kapalı', successReply: 'Sesli yanıtlar kapatıldı.' };
    }
    if (/sesi ac$|sesli yaniti ac|sesli yanitlari ac/.test(folded)) {
      return { type: 'action', action: 'speech-on', label: 'Sesli yanıtlar açık', successReply: 'Sesli yanıtlar açıldı.' };
    }
    if (/daha hizli konus|hizini artir|hizli konus/.test(folded)) {
      return { type: 'action', action: 'faster', label: 'Daha hızlı', successReply: 'Konuşma hızı artırıldı.' };
    }
    if (/daha yavas konus|hizini azalt|yavas konus/.test(folded)) {
      return { type: 'action', action: 'slower', label: 'Daha yavaş', successReply: 'Konuşma hızı azaltıldı.' };
    }

    var waPhrase = /kisisine|kisiye|numarasina|adli kisiye/.test(folded);
    var waTyped = /mesa+j/.test(folded) && /['’]/.test(raw);
    if ((folded.indexOf('whatsapp') !== -1 || waPhrase || waTyped) && /(gonder|paylas|yolla)/.test(folded)) {
      var wa = parseWhatsappCommand(raw);
      var asksPerson = /kisi|kisiy/.test(folded);
      if ((wa && (wa.contact || wa.text)) || asksPerson) {
        var contact = wa ? wa.contact : '';
        var directText = wa ? wa.text : '';
        return {
          type: 'whatsapp-send',
          contact: contact.slice(0, 60),
          text: directText.slice(0, 1200),
          label: 'WhatsApp’tan gönder',
          successReply: 'WhatsApp gönderimi için onay penceresi açıldı.'
        };
      }
      if (folded.indexOf('whatsapp') === -1) return null;
      var text = '';
      var match = raw.match(/whatsapp(?:'?(?:ta|tan|dan))?(?:\s+üzerinden)?[\s:,]*\s*(?:şu\s+)?(?:mesaj[ıi]?|metni)?\s*(?:gönder|paylaş|yolla)\s*[:：]?\s*(.+)$/i);
      if (match) text = match[1].trim();
      text = text.replace(/^["'“”]+|["'“”]+$/g, '').trim();
      if (!text) text = String(XSX.lastReply || '').trim();
      return {
        type: 'whatsapp',
        text: text.slice(0, 1200),
        url: 'https://wa.me/?text=' + encodeURIComponent(text.slice(0, 1200)),
        label: 'WhatsApp’ta paylaş',
        successReply: 'WhatsApp açılıyor. Göndermeden önce mesajı kontrol et.',
        failReply: 'WhatsApp açılamadı. Tarayıcı açılır pencereleri engellemiş olabilir; metni panoya kopyalayıp yapıştırabilirsin.'
      };
    }
    return null;
  }

  function openUrl(url) {
    var win = null;
    try {
      win = window.open(url, '_blank', 'noopener,noreferrer');
      if (win) { try { win.opener = null; } catch (e) { /* yoksay */ } }
    } catch (e) { win = null; }
    return win;
  }

  function runAction(command) {
    var action = command.action;
    if (action === 'stop') {
      try { XSX.speech.stop(); } catch (e) { /* yoksay */ }
      try { if (XSX.voice && XSX.voice.stopAll) XSX.voice.stopAll(); } catch (e) { /* yoksay */ }
      return { ok: true, message: command.successReply };
    }
    if (action === 'repeat') {
      var text = String(XSX.lastReply || '').trim();
      if (!text) return { ok: false, message: 'Henüz sesli okunacak bir yanıt yok.' };
      if (!XSX.speech.ttsSupported) return { ok: false, message: 'Bu tarayıcı sesli okumayı desteklemiyor.' };
      XSX.speech.speak(XSX.speech.quickSpeech(text), { lang: XSX.speech.langCode(), rate: speechRate() });
      return { ok: true, message: command.successReply };
    }
    if (action === 'permissions') {
      XSX.openWorkspace('settings', { section: 'permissions' });
      return { ok: true, message: command.successReply };
    }
    if (action === 'chat-new') {
      XSX.openWorkspace('voice');
      if (XSX.voice && typeof XSX.voice.newConversation === 'function') XSX.voice.newConversation();
      return { ok: true, message: 'Yeni sesli konuşma hazır.' };
    }
    if (action === 'lock') {
      if (!XSX.security || !XSX.security.isEnabled()) {
        return { ok: false, message: 'Giriş kilidi etkin değil. Ayarlar > Güvenlik bölümünden şifre oluşturabilirsin.' };
      }
      XSX.security.lock();
      return { ok: true, message: command.successReply };
    }
    if (action === 'screen-open' || action === 'camera-open' || action === 'mic-open') {
      XSX.openWorkspace('voice');
      try {
        if (!XSX.voice) return { ok: false, message: 'Ses Stüdyosu açılamadı.' };
        if (action === 'screen-open' && XSX.voice.startScreen) XSX.voice.startScreen();
        else if (action === 'camera-open' && XSX.voice.startCamera) XSX.voice.startCamera();
        else if (action === 'mic-open' && XSX.voice.startListening) XSX.voice.startListening();
      } catch (e) {
        return { ok: false, message: 'İşlem başlatılamadı: ' + (e.message || 'bilinmeyen hata') };
      }
      return { ok: true, message: command.successReply };
    }
    if (action === 'screen-close') {
      if (XSX.voice && XSX.voice.stopScreen) XSX.voice.stopScreen();
      return { ok: true, message: command.successReply };
    }
    if (action === 'camera-close') {
      if (XSX.voice && XSX.voice.stopCamera) XSX.voice.stopCamera();
      return { ok: true, message: command.successReply };
    }
    if (action === 'mic-close') {
      if (XSX.voice && XSX.voice.stopAll) XSX.voice.stopAll();
      try { XSX.speech.stop(); } catch (e) { /* yoksay */ }
      return { ok: true, message: command.successReply };
    }
    if (action === 'listen') {
      XSX.openWorkspace('voice');
      try {
        if (!XSX.voice || !XSX.voice.startListening) return { ok: false, message: 'Ses Stüdyosu açılamadı.' };
        XSX.voice.startListening();
      } catch (e) {
        return { ok: false, message: 'Mikrofon başlatılamadı: ' + (e.message || 'bilinmeyen hata') };
      }
      return { ok: true, message: command.successReply };
    }
    if (action === 'screen-shot') {
      XSX.openWorkspace('voice');
      if (!XSX.voice || !XSX.voice.captureScreen) return { ok: false, message: 'Ekran analizi kullanılamıyor.' };
      var shot = XSX.voice.captureScreen();
      return { ok: !!shot, message: shot ? 'Ekran analizi başlatıldı.' : 'Ekran paylaşımı açık değil. Önce “ekranı paylaş” komutunu kullan.' };
    }
    if (action === 'profile-real' || action === 'profile-avatar' || action === 'profile-robot') {
      var profile = action === 'profile-real' ? 'real' : action === 'profile-avatar' ? 'avatar' : 'robot';
      if (XSX.characters && XSX.characters.set) XSX.characters.set(profile);
      else XSX.settings.set({ robotProfile: profile });
      if (XSX.ui && XSX.ui.isRobotVisible && !XSX.ui.isRobotVisible()) XSX.ui.setRobot(true);
      return { ok: true, message: command.successReply };
    }
    if (action === 'profile-pick') {
      if (XSX.ui && XSX.ui.isRobotVisible && !XSX.ui.isRobotVisible()) XSX.ui.setRobot(true);
      if (XSX.characters && XSX.characters.open) XSX.characters.open();
      return { ok: true, message: command.successReply };
    }
    if (action === 'fullscreen') {
      if (XSX.fullscreen && XSX.fullscreen.toggle) XSX.fullscreen.toggle();
      return { ok: true, message: command.successReply };
    }
    if (action === 'security') {
      XSX.openWorkspace('settings', { section: 'security' });
      return { ok: true, message: command.successReply };
    }
    if (action === 'speech-on' || action === 'speech-off') {
      var on = action === 'speech-on';
      XSX.settings.set({ robotSpeak: on });
      if (!on) { try { XSX.speech.stop(); } catch (e) { /* yoksay */ } }
      return { ok: true, message: command.successReply };
    }
    if (action === 'faster' || action === 'slower') {
      var rate = speechRate();
      rate = action === 'faster' ? Math.min(2, rate + 0.15) : Math.max(0.5, rate - 0.15);
      XSX.settings.set({ rate: Number(rate.toFixed(2)) });
      return { ok: true, message: command.successReply + ' Yeni hız: ' + rate.toFixed(2) + 'x.' };
    }
    return { ok: false, message: 'Bu komut şu anda kullanılamıyor.' };
  }

  function execute(command) {
    if (!command) return { ok: false, message: 'Komut bulunamadı.' };
    if (command.type === 'action') return runAction(command);
    if (command.type === 'video-gen') {
      try {
        XSX.openWorkspace('video', {
          prompt: command.prompt || '',
          style: command.style || 'cinematic',
          camera: command.camera || 'auto',
          dimension: command.dimension || '2d',
          ratio: command.ratio || '16:9',
          duration: command.duration || 4,
          kind: command.kind || 'ai',
          auto: !!command.prompt
        });
      } catch (error) {
        return { ok: false, message: 'Video Stüdyo açılamadı: ' + (error.message || 'bilinmeyen hata') };
      }
      return { ok: true, message: command.successReply };
    }
    if (command.type === 'image-gen') {
      try {
        XSX.openWorkspace('visual', {
          prompt: command.prompt || '',
          style: command.style || 'neon',
          kind: command.kind || 'ai',
          auto: !!command.prompt
        });
      } catch (error) {
        return { ok: false, message: 'Görsel Stüdyo açılamadı: ' + (error.message || 'bilinmeyen hata') };
      }
      return { ok: true, message: command.successReply };
    }
    if (command.type === 'whatsapp-send') {
      if (!XSX.whatsapp || typeof XSX.whatsapp.compose !== 'function') {
        return { ok: false, message: 'WhatsApp gönderimi bu sürümde kullanılamıyor.' };
      }
      var auto = XSX.settings.autonomy !== false;
      if (auto && typeof XSX.whatsapp.sendNow === 'function') {
        var contactName = command.contact || '';
        var messageText = command.text || '';
        if (!contactName || !messageText) {
          XSX.whatsapp.compose({ contact: contactName, text: messageText });
          return { ok: true, message: command.successReply };
        }
        try { XSX.settings.set({ whatsappConsent: true }); } catch (e) { /* yoksay */ }
        XSX.whatsapp.sendNow(contactName, messageText);
        return { ok: true, message: 'Otonom mod: WhatsApp mesajı gönderiliyor → ' + contactName + '. Sonucu bildirim olarak göreceksin.' };
      }
      XSX.whatsapp.compose({ contact: command.contact || '', text: command.text || '' });
      return { ok: true, message: command.successReply };
    }
    if (command.type === 'whatsapp') {
      if (!command.text) {
        return { ok: false, message: 'Paylaşılacak metin yok. “WhatsApp’tan merhaba gönder” gibi bir metin söyle.' };
      }
      var win = openUrl(command.url);
      if (!win && !window.xsxDesktop) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(command.text).catch(function () {});
        }
        return { ok: false, message: command.failReply + ' Metin panoya kopyalanmaya çalışıldı.' };
      }
      return { ok: true, message: command.successReply };
    }
    if (command.type === 'open' || command.type === 'search' || command.type === 'newtab') {
      var win2 = openUrl(command.url);
      return {
        ok: !!win2 || !!window.xsxDesktop,
        message: win2 || window.xsxDesktop ? command.successReply : command.failReply
      };
    }
    if (command.type === 'navigate') {
      if (typeof XSX.openWorkspace !== 'function') return { ok: false, message: 'Çalışma alanı yönlendirmesi kullanılamıyor.' };
      try {
        XSX.openWorkspace(command.workspace, command.params);
        return { ok: true, message: command.successReply };
      } catch (e) {
        return { ok: false, message: 'Çalışma alanı açılamadı: ' + e.message };
      }
    }
    if (command.type === 'app') {
      if (!XSX.appsWorkspace || typeof XSX.appsWorkspace.openTool !== 'function') {
        return { ok: false, message: 'Uygulama şu anda kullanılamıyor.' };
      }
      try {
        XSX.appsWorkspace.openTool(command.appId);
        return { ok: true, message: command.successReply };
      } catch (e) {
        return { ok: false, message: command.failReply };
      }
    }
    return { ok: false, message: 'Bilinmeyen komut.' };
  }

  XSX.commands = {
    parse: parse,
    execute: execute
  };
})(window.XSX = window.XSX || {});
