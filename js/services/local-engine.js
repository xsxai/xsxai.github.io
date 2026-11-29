/* XSX AI — yerel Türkçe sohbet motoru */
(function (XSX) {
  'use strict';

  var u = XSX.utils;

  var STOP_NAMES = ['ne', 'neydi', 'nedir', 'kim', 'var', 'yok', 'bir', 'bunu', 'senin', 'benim', 'adim', 'ismim', 'soyle', 'soyler'];

  function tokensOf(folded) { return folded ? folded.split(' ') : []; }

  function hasPhrase(folded, phrase) {
    if (!folded || !phrase) return false;
    if (phrase.indexOf(' ') !== -1) {
      return (' ' + folded + ' ').indexOf(' ' + phrase + ' ') !== -1 || folded.indexOf(phrase) !== -1;
    }
    var tokens = folded.split(' ');
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i] === phrase) return true;
      if (phrase.length >= 5 && tokens[i].indexOf(phrase) === 0) return true;
    }
    return false;
  }

  function hasAny(folded, phrases) {
    for (var i = 0; i < phrases.length; i++) {
      if (hasPhrase(folded, phrases[i])) return true;
    }
    return false;
  }

  function hasWord(folded, words) {
    var tokens = tokensOf(folded);
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      if (word.indexOf(' ') !== -1) { if (hasPhrase(folded, word)) return true; continue; }
      if (word.length >= 4 && folded.indexOf(word) !== -1) return true;
      for (var j = 0; j < tokens.length; j++) {
        var token = tokens[j];
        if (token === word) return true;
        if (token.length >= 3 && word.length >= 3) {
          var limit = word.length >= 6 ? 2 : 1;
          if (Math.abs(token.length - word.length) <= limit && u.levenshtein(token, word) <= limit) return true;
        }
      }
    }
    return false;
  }

  function pick(list, ctx) {
    var options = list.filter(function (item) {
      if (typeof item !== 'string') return true;
      return !(ctx.recent || []).slice(0, 2).some(function (prev) { return prev.trim() === item.trim(); });
    });
    if (!options.length) options = list;
    var item = options[Math.floor(Math.random() * options.length)];
    return typeof item === 'function' ? item(ctx) : item;
  }

  function english(ctx) { return ctx.lang === 'en'; }

  function result(intent, text, extra) {
    return Object.assign({ intent: intent, text: text, actions: [], suggestions: [], memory: null }, extra || {});
  }

  function displayName(raw) {
    var name = String(raw || '').trim();
    if (!name) return '';
    return name.charAt(0).toLocaleUpperCase('tr-TR') + name.slice(1).toLocaleLowerCase('tr-TR');
  }

  function greet(ctx) {
    var lower = ctx.lower;
    if (hasPhrase(lower, 'gunaydin')) {
      return pick(english(ctx) ? ['Good morning! What are you planning today?', 'Morning! Hope your day starts well.']
        : ['Günaydın! Bugün ne yapıyoruz?', 'Günaydın, güzel bir gün olsun. Ne planlıyorsun?'], ctx);
    }
    if (hasPhrase(lower, 'iyi aksamlar')) {
      return pick(english(ctx) ? ['Good evening! How was your day?'] : ['İyi akşamlar! Günün nasıl geçti?', 'İyi akşamlar! Bu akşam ne yapıyoruz?'], ctx);
    }
    var name = ctx.userName ? ', ' + ctx.userName : '';
    if (english(ctx)) {
      return pick(['Hey' + name + '! How are you?', 'Hello! Good to see you. What would you like to do?', 'Hi' + name + '! How is it going?'], ctx);
    }
    return pick([
      'Selam' + name + '! Nasılsın?',
      'Merhaba' + name + '! Hoş geldin. Bugün ne yapıyoruz?',
      'Selam! Seni tekrar görmek güzel. Nasıl gidiyor?',
      'Merhaba! Buradayım. Ne konuşalım?'
    ], ctx);
  }

  function howAreYou(ctx) {
    if (english(ctx)) {
      return pick([
        'I\'m doing well, thanks! How about you?',
        'All good here. How is your day going?',
        'I\'m running smoothly. What about you?'
      ], ctx);
    }
    if (hasPhrase(ctx.folded, 'naber') || hasPhrase(ctx.folded, 'ne haber')) {
      return pick(['İyidir, senden naber?', 'Gayet iyi, sen nasılsın?', 'İyidir ya, senden ne haber?'], ctx);
    }
    return pick([
      'İyiyim, teşekkür ederim! Sen nasılsın?',
      'Ben de iyiyim, sağ ol. Senin günün nasıl gidiyor?',
      'Nöral devrelerim yerinde, sağ ol! Sende ne var ne yok?',
      'Gayet iyiyim. Sen anlat, nasılsın?'
    ], ctx);
  }

  function moodLow(ctx) {
    if (english(ctx)) {
      return result('mood_low', pick([
        'That sounds rough. Let\'s take your mind off it for a bit — would you like to chat, hear a joke, or work on something fun?',
        'I hear you. Sometimes a small break helps. Want me to suggest a game idea?'
      ], ctx), { suggestions: ['Tell me a joke', 'Give me a game idea', 'Let\'s chat'] });
    }
    return result('mood_low', pick([
      'O zaman biraz kafa dağıtalım. Ne yapmak istersin; sohbet mi, küçük bir oyun fikri mi?',
      'Anladım, öyle günler olur. İstersen sana bir şaka yapayım ya da birlikte bir şeyler üretelim.',
      'Sıkılınca en iyi çare küçük bir değişiklik oluyor. Bir oyun fikri bulalım mı?',
      'Seni dinliyorum. İstersen biraz sohbet edelim, istersen kısa bir mola verelim. Ne dersin?'
    ], ctx), { suggestions: ['Bana bir şaka yap', 'Oyun fikri ver', 'Sohbet edelim'] });
  }

  function moodGood(ctx) {
    if (english(ctx)) {
      return pick(['Glad to hear it! What would you like to do?', 'That\'s great. Shall we build something together?'], ctx);
    }
    return result('mood_good', pick([
      'Harika, sevindim! Bugün ne yapmak istersin?',
      'Süper! Enerjin yerindeyse birlikte küçük bir proje başlatabiliriz. Ne dersin?',
      'Çok güzel. İstersen biraz sohbet edelim, istersen kodlama tarafına geçelim.'
    ], ctx), { suggestions: ['Bir oyun fikri ver', 'Kodlama merkezine git'] });
  }

  function tryMath(text, ctx) {
    var t = text.toLowerCase()
      .replace(/çarpı/g, '*').replace(/carpi/g, '*')
      .replace(/bölü/g, '/').replace(/bolu/g, '/')
      .replace(/artı/g, '+').replace(/arti/g, '+')
      .replace(/eksi/g, '-')
      .replace(/(\d)\s*[xX]\s*(\d)/g, '$1*$2')
      .replace(/(\d),(\d)/g, '$1.$2');

    var cleaned = t.replace(/[^0-9+\-*/().%]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/\d/.test(cleaned) || !/[+\-*/%]/.test(cleaned)) return null;
    if (cleaned.replace(/[^0-9]/g, '').length > 18) return null;
    if (!/^[0-9+\-*/().% ]+$/.test(cleaned)) return null;

    var numbers = cleaned.match(/\d+(?:\.\d+)?/g) || [];
    if (numbers.length < 2) return null;
    if (text.length > 90) return null;

    try {
      var value = evaluateExpression(cleaned);
      if (!isFinite(value)) return null;
      var formatted = new Intl.NumberFormat(ctx.lang === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 8 }).format(value);
      return english(ctx) ? 'Result: ' + formatted : 'Sonuç: ' + formatted;
    } catch (e) { return null; }
  }

  function evaluateExpression(expression) {
    var expr = expression.replace(/\s+/g, '');
    if (!/^[0-9+\-*/().%]+$/.test(expr)) throw new Error('Geçersiz ifade');

    var tokens = [];
    var i = 0;
    var prev = 'start';
    while (i < expr.length) {
      var c = expr[i];
      if (/\d|\./.test(c)) {
        var num = '';
        while (i < expr.length && /[\d.]/.test(expr[i])) { num += expr[i++]; }
        if (!/^\d+(\.\d+)?$/.test(num)) throw new Error('Geçersiz sayı');
        tokens.push({ type: 'num', value: Number(num) });
        prev = 'num';
        continue;
      }
      if (c === '(') { tokens.push({ type: 'paren', value: c }); prev = 'lparen'; i++; continue; }
      if (c === ')') { tokens.push({ type: 'paren', value: c }); prev = 'rparen'; i++; continue; }
      if (c === '+' || c === '-' || c === '*' || c === '/' || c === '%') {
        if (c === '-' && (prev === 'start' || prev === 'op' || prev === 'lparen')) {
          var n = i + 1, unary = '';
          while (n < expr.length && /[\d.]/.test(expr[n])) { unary += expr[n++]; }
          if (/^\d+(\.\d+)?$/.test(unary)) {
            tokens.push({ type: 'num', value: -Number(unary) });
            i = n;
            prev = 'num';
            continue;
          }
        }
        tokens.push({ type: 'op', value: c });
        prev = 'op';
        i++;
        continue;
      }
      throw new Error('Geçersiz karakter');
    }

    var output = [], stack = [];
    var prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 };
    for (var k = 0; k < tokens.length; k++) {
      var token = tokens[k];
      if (token.type === 'num') output.push(token);
      else if (token.type === 'op') {
        while (stack.length) {
          var top = stack[stack.length - 1];
          if (top.type === 'op' && prec[top.value] >= prec[token.value]) output.push(stack.pop());
          else break;
        }
        stack.push(token);
      } else if (token.value === '(') stack.push(token);
      else if (token.value === ')') {
        var found = false;
        while (stack.length) {
          var popped = stack.pop();
          if (popped.value === '(') { found = true; break; }
          output.push(popped);
        }
        if (!found) throw new Error('Parantez hatası');
      }
    }
    while (stack.length) {
      var rem = stack.pop();
      if (rem.value === '(') throw new Error('Parantez hatası');
      output.push(rem);
    }

    var values = [];
    for (var n = 0; n < output.length; n++) {
      var item = output[n];
      if (item.type === 'num') values.push(item.value);
      else {
        if (values.length < 2) throw new Error('Eksik sayı');
        var b = values.pop(), a = values.pop(), r;
        if (item.value === '+') r = a + b;
        else if (item.value === '-') r = a - b;
        else if (item.value === '*') r = a * b;
        else if (item.value === '/') { if (b === 0) throw new Error('Sıfıra bölme'); r = a / b; }
        else if (item.value === '%') { if (b === 0) throw new Error('Sıfıra bölme'); r = a % b; }
        values.push(r);
      }
    }
    if (values.length !== 1) throw new Error('Geçersiz ifade');
    return values[0];
  }

  function timeOrDate(ctx) {
    var now = new Date();
    var wantDate = hasAny(ctx.folded, ['tarih', 'gunlerden', 'hangi gun', 'hangi tarih', 'bugun ne']);
    var wantTime = hasAny(ctx.folded, ['saat kac', 'saati soyle', 'saat kac oldu', 'what time']);
    var locale = english(ctx) ? 'en-US' : 'tr-TR';
    var time = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    var date = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (wantDate && !wantTime) return english(ctx) ? 'Today is ' + date + '.' : 'Bugün ' + date + '.';
    if (wantTime && wantDate) return english(ctx) ? 'It is ' + time + ' on ' + date + '.' : 'Saat ' + time + '; bugün ' + date + '.';
    return english(ctx) ? 'It is ' + time + ' right now.' : 'Şu an saat ' + time + '.';
  }

  function coinFlip(ctx) {
    if (english(ctx)) return 'It\'s ' + (Math.random() < 0.5 ? 'heads' : 'tails') + '!';
    return Math.random() < 0.5 ? 'Yazı geldi!' : 'Tura geldi!';
  }

  function diceRoll(ctx) {
    var value = 1 + Math.floor(Math.random() * 6);
    return english(ctx) ? 'The die shows ' + value + '.' : 'Zar ' + value + ' geldi.';
  }

  function weatherReply(ctx) {
    var city = '';
    var m = ctx.lower.match(/için\s+([a-zçğıöşü]{2,})\s+hava/) || ctx.lower.match(/hava\s+durumu\s+([a-zçğıöşü]{2,})/);
    if (m && ['nasil', 'durumu', 'bugun', 'yarin', 'kac'].indexOf(m[1]) === -1) city = m[1];
    var query = (city ? displayName(city) + ' ' : '') + (english(ctx) ? 'weather' : 'hava durumu');
    var url = 'https://www.google.com/search?q=' + encodeURIComponent(query);
    var text = english(ctx)
      ? 'I can\'t access live weather data in local mode. I can open a weather search in a new tab if you like.'
      : 'Canlı hava verilerine erişimim yok; yerel modda tahmin üretmem doğru olmaz. İstersen hava durumunu tarayıcıda açabilirim.';
    return result('weather', text, {
      actions: [{ type: 'open', url: url, label: english(ctx) ? 'Open weather search' : 'Hava durumunu aç', manual: true }],
      suggestions: []
    });
  }

  function nameIntro(ctx) {
    var m = ctx.lower.match(/(?:benim\s+adim|benim\s+ismim|ismim|adim)\s+([a-zçğıöşü]{2,})/);
    if (!m) m = ctx.lower.match(/bana\s+([a-zçğıöşü]{2,})\s+de\b/);
    if (!m) return null;
    var raw = m[1];
    if (STOP_NAMES.indexOf(raw) !== -1) return null;
    var nice = displayName(raw);
    if (english(ctx)) {
      return result('name_intro', 'Nice to meet you, ' + nice + '! I\'ll remember your name.', { memory: { userName: nice } });
    }
    return result('name_intro', 'Memnun oldum, ' + nice + '! Bundan sonra sana ' + nice + ' diye seslenebilirim.', { memory: { userName: nice } });
  }

  function nameQuery(ctx) {
    if (!hasAny(ctx.folded, ['adim ne', 'ismim ne', 'adim neydi', 'ismim neydi', 'adimi hatirliyor musun', 'adimi biliyor musun'])) return false;
    if (ctx.userName) {
      return english(ctx) ? 'Your name is ' + ctx.userName + '.' : 'Adın ' + ctx.userName + '.';
    }
    return english(ctx) ? 'You haven\'t told me your name yet. What should I call you?' : 'Bana henüz adını söylemedin. Söylersen bundan sonra adınla hitap ederim.';
  }

  function recall(ctx) {
    var history = (ctx.history || []).filter(function (msg) { return msg.role === 'user' && String(msg.text || '').trim(); });
    var previous = history.slice(-4, -1).reverse();
    if (!previous.length) {
      return english(ctx)
        ? 'We haven\'t had much of a conversation yet. Tell me something and I\'ll remember it in this chat.'
        : 'Henüz uzun bir sohbetimiz olmadı. Bir şey anlatırsan bu sohbet boyunca hatırlarım.';
    }
    var lines = previous.map(function (msg) { return '• ' + u.truncate(String(msg.text).trim(), 70); }).join('\n');
    return english(ctx)
      ? 'Here is what we talked about recently:\n' + lines
      : 'Son konuştuklarımız şunlardı:\n' + lines;
  }

  function apiHonesty(ctx) {
    var model = (XSX.settings && XSX.settings.apiModel) || '';
    var info = XSX.ai && XSX.ai.providerInfo ? XSX.ai.providerInfo() : null;
    var providerName = info ? info.label : 'Gemini veya OpenAI';
    if (english(ctx)) {
      if (ctx.apiReady) return 'I\'m connected to ' + providerName + ' (' + (model || info && info.model || 'AI model') + '). The API key is stored only on this device.';
      return 'I\'m running in local mode right now. No real language model is connected, so my knowledge is limited. Paste a Gemini or OpenAI key in Settings for stronger answers; no endpoint or model setup is required.';
    }
    if (ctx.apiReady) {
      return 'Şu an ' + providerName + ' üzerinden çalışıyorum' + (model ? ' (model: ' + model + ')' : '') + '. API anahtarı yalnızca bu cihazda saklanıyor.';
    }
    return result('api_status', 'Şu an yerel moddayım. Gerçek bir dil modeli bağlı değil; bu yüzden bilgi sorularında yeteneklerim sınırlı. Ayarlar bölümüne Gemini veya OpenAI anahtarı yapıştırırsan gerçek model anında devreye girer; adres veya model girmene gerek yok.', {
      actions: [{
        type: 'navigate', workspace: 'settings',
        label: english(ctx) ? 'Open API settings' : 'API ayarlarını aç',
        manual: true
      }, {
        type: 'open', url: 'https://platform.openai.com/api-keys',
        label: english(ctx) ? 'Get an OpenAI key' : 'OpenAI anahtarı al',
        manual: true
      }, {
        type: 'open', url: 'https://aistudio.google.com/api-keys',
        label: english(ctx) ? 'Get a Gemini key' : 'Gemini anahtarı al',
        manual: true
      }]
    });
  }

  function capabilities(ctx) {
    if (english(ctx)) {
      return result('capabilities', 'I can chat, help you build code and games, open websites on command, and speak with you. In local mode my knowledge is limited; connect a model API in Settings for full capability.', {
        suggestions: ['Open YouTube', 'Give me a game idea', 'What can you do?']
      });
    }
    return result('capabilities', 'Sohbet edebilirim; kodlama ve oyun alanlarında proje üretebilirim; YouTube, Google gibi siteleri yeni sekmede açabilirim; mikrofon ve sesli yanıtı kullanabilirim.\n\nDenemek için “YouTube aç”, “Bana bir oyun fikri ver” veya “Kodlama merkezine git” yazabilirsin. Yerel modda bilgi sorularında sınırlıyım; API bağlarsan daha güçlü olurum.', {
      suggestions: ['YouTube aç', 'Bana bir oyun fikri ver', 'Kodlama merkezine git']
    });
  }

  function whatToDo(ctx) {
    if (hasAny(ctx.folded, ['oyun fikri', 'oyun onerisi', 'oyun fikri ver', 'oyun fikri verir misin'])) {
      if (english(ctx)) {
        return result('game_idea', 'Here are a few game ideas:\n1. A tiny spaceship collecting falling stars.\n2. A neon snake that speeds up with every point.\n3. A memory grid where you flip matching pairs.\nWhich one sounds fun?', {
          actions: [{ type: 'navigate', workspace: 'game', label: 'Open Game Studio', manual: true }]
        });
      }
      var pool = (XSX.gameIdeas || []).slice();
      var picked = [];
      while (picked.length < 3 && pool.length) {
        picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      var lines = picked.map(function (idea, index) { return (index + 1) + '. ' + idea; }).join('\n');
      return result('game_idea', 'Birkaç fikir:\n' + lines + '\n\nHangisi ilgini çekti? İstersen Oyun Stüdyosu’nda hazır şablonla hemen başlatalım.', {
        actions: [{ type: 'navigate', workspace: 'game', label: 'Oyun stüdyosunu aç', manual: true }],
        suggestions: ['Hangi oyunlar var?', 'Yılan oyunu yap', 'Yıldız oyunu yap']
      });
    }
    if (english(ctx)) {
      return pick([
        'We could chat, design a small project, or build a game. Which sounds good?',
        'How about a tiny project? I can help you make a website or a game.'
      ], ctx);
    }
    return result('what_to_do', pick([
      'İstersen biraz sohbet edelim ya da birlikte bir proje geliştirelim. Ne dersin?',
      'Birkaç seçenek var: küçük bir web sayfası yapabiliriz, oyun fikri geliştirebiliriz ya da sadece sohbet edebiliriz. Hangisi?',
      'Canın ne yapmak istiyor? Kod, oyun, tasarım veya sadece sohbet; hepsi olur.',
      'Birlikte bir şey üretmek iyi fikir olabilir. Kodlama merkezine mi baksak, oyun tarafına mı?'
    ], ctx), { suggestions: ['Bana bir oyun fikri ver', 'Hangi oyunlar var?', 'Kodlama merkezine git', 'Bana bir şaka yap'] });
  }

  function gameList(ctx) {
    var games = XSX.games || [];
    if (!games.length) {
      return result('games', english(ctx) ? 'No game templates are loaded right now.' : 'Şu an yüklü oyun şablonu yok.');
    }
    var titles = games.map(function (game, index) { return (index + 1) + '. ' + game.title + ' — ' + game.description; }).join('\n');
    if (english(ctx)) {
      return result('games', 'Playable single-file games:\n' + titles + '\n\nOpen the Game Studio to load one and play instantly.', {
        actions: [{ type: 'navigate', workspace: 'game', label: 'Open Game Studio', manual: true }]
      });
    }
    return result('games', 'Hazır oyun şablonları:\n' + titles + '\n\nOyun Stüdyosu’nda birini yükleyip hemen oynayabilirsin. İstersen yeni bir fikir de üretelim.', {
      actions: [{ type: 'navigate', workspace: 'game', label: 'Oyun stüdyosunu aç', manual: true }],
      suggestions: ['Bana bir oyun fikri ver', 'Yılan oyunu yap', 'Uzay oyunu yap']
    });
  }

  function repeatReply(ctx) {
    var last = (ctx.recent && ctx.recent.length) ? ctx.recent[ctx.recent.length - 1] : '';
    if (!last) {
      return english(ctx) ? 'I haven\'t said much yet. What would you like to talk about?' : 'Henüz tekrar edecek bir şey söylemedim. Ne konuşalım?';
    }
    return (english(ctx) ? 'Here it is again:\n' : 'Tabii, tekrar:\n') + u.truncate(String(last), 340);
  }

  function story(ctx) {
    if (english(ctx)) {
      return pick([
        'A robot found a lost key in the rain. It spent all night searching for the door, then realized the key opened its own chest. Inside was a note: “You were never broken.”',
        'A small satellite kept sending one message to Earth: “Look up.” Years later, a child finally did, and the sky was full of answering lights.'
      ], ctx);
    }
    return pick([
      'Gece yarısı küçük bir robot, yağmurda parlayan bir anahtar buldu. Bütün gece o anahtarın hangi kapıya ait olduğunu aradı. Sabaha karşı fark etti: anahtar kendi göğsündeki küçük kapağı açıyordu. İçinde tek bir not vardı: “Sen hiç bozuk değildin.”',
      'Bir uydu yıllarca Dünya’ya aynı mesajı gönderdi: “Yukarı bak.” Yıllar sonra küçük bir çocuk başını kaldırdı ve gökyüzünün cevap veren ışıklarla dolu olduğunu gördü.',
      'Küçük bir fener, her gece limandaki gemilere yol gösterirdi. Bir gün fener söndü; ama gemiler o gece de limana döndü. Meğer yıllarca birbirlerine yol göstermişler, feneri de yanlarında taşımışlar.',
      'Bir programcı, kodunun içinde kaybolmuş bir yorum satırı buldu: “Bunu yazan ben, yarın bunu okuyacak olan sensin. Dinlenmeyi unutma.”'
    ], ctx);
  }

  function poem(ctx) {
    if (english(ctx)) {
      return 'Neon lights in a quiet room,\na cursor blinking in the gloom.\nOne small line, then one more,\na whole world behind the door.';
    }
    return pick([
      'Işıklar söner, ekran kalır,\nbir imleç yanar, sessizce arar.\nBir satır daha, bir adım daha,\nsabırla kurulur yarınlar.',
      'Gece uzar, şehir susar,\nbir yıldız camda bize bakar.\nKüçük bir umut, ince bir iz,\nyarına kalan en güzel söz.',
      'Kodun içinde bir bahçe vardı,\nher satırda yeni bir renk.\nHata dediğin bir kapıydı,\naçtıkça güzelleşen bir denk.'
    ], ctx);
  }

  function riddle(ctx) {
    var items = english(ctx) ? [
      { q: 'I have keys but no locks. What am I?', a: 'A keyboard.' },
      { q: 'The more you take, the more you leave behind. What am I?', a: 'Footsteps.' }
    ] : [
      { q: 'Kilitleri var ama kilidi yok. Nedir?', a: 'Klavye.' },
      { q: 'Ne kadar çok alırsan o kadar çok bırakırsın. Nedir?', a: 'Ayak izleri.' },
      { q: 'Ben giderim, o kalır; o gider, ben kalırım. Nedir?', a: 'Gölge.' },
      { q: 'Ne kadar büyürse o kadar görünmez olur. Nedir?', a: 'Karanlık.' }
    ];
    var item = items[Math.floor(Math.random() * items.length)];
    return result('riddle', (english(ctx) ? 'Riddle: ' : 'Bilmece: ') + item.q + '\n\n' + (english(ctx) ? 'Answer: ' : 'Cevap: ') + item.a, {
      suggestions: english(ctx) ? ['Another riddle', 'Tell me a joke'] : ['Başka bilmece', 'Bana bir şaka yap']
    });
  }

  function motivation(ctx) {
    if (english(ctx)) {
      return pick([
        'You do not need to feel ready. Start with two minutes; momentum will do the rest.',
        'Progress is usually quiet. Keep going even when it does not look like much.',
        'A hard day is not a failed life. Rest, then take one small step.'
      ], ctx);
    }
    return pick([
      'Hazır hissetmen gerekmiyor. İki dakikalık bir başlangıç yap; gerisi kendiliğinden gelir.',
      'İlerleme çoğu zaman sessizdir. Kimse görmezken attığın adımlar en değerlileridir.',
      'Zor bir gün, mahvolmuş bir hayat demek değil. Biraz dinlen, sonra tek küçük adım at.',
      'Bugün her şeyi bitirmek zorunda değilsin. Bir işi biraz ilerletmek de yeter.'
    ], ctx);
  }

  function advice(ctx) {
    if (english(ctx)) {
      return 'Tell me the situation in one sentence, and I\'ll help you split it into a next step.';
    }
    return result('advice', pick([
      'En iyi tavsiyem: kararı küçült. “Ne yapmalıyım?” yerine “bugün atabileceğim en küçük doğru adım ne?” diye sor.',
      'Bir şeyi çözmek için önce gerçekten kontrol edebildiğin kısmı ayır. Gerisini şimdilik bırak; enerjin oraya gitsin.',
      'Kararsızsan iki seçeneği yaz ve her birinin yarın seni nerede bırakacağını düşün. Genelde cevap kendini gösterir.',
      'Bazen doğru hamle daha çok çalışmak değil, işi küçük parçalara bölüp ilk parçayı bitirmektir.'
    ], ctx), { suggestions: ['Beni motive et', 'Bana bir oyun fikri ver'] });
  }

  function foodIdea(ctx) {
    if (english(ctx)) {
      return 'Quick ideas: a warm sandwich, pasta with garlic and olive oil, or a bowl of soup with bread. What do you have at home?';
    }
    return result('food', pick([
      'Hızlı fikirler: kaşarlı tost, sarımsaklı zeytinyağlı makarna ya da yanında ekmekle sıcak bir çorba. Evde ne var?',
      'Canın tatlı istiyorsa yoğurt-bal-ceviz; tuzlu istiyorsa peynirli yumurta. Hangisi daha yakın?',
      'Bugün için pratik seçenek: tavada sebze, yanına pilav. Hem hızlı hem doyurucu.'
    ], ctx), { suggestions: ['Film öner', 'Bana bir oyun fikri ver'] });
  }

  function recommend(ctx) {
    var kind = hasAny(ctx.folded, ['film']) ? 'film'
      : hasAny(ctx.folded, ['dizi']) ? 'dizi'
      : hasAny(ctx.folded, ['kitap']) ? 'kitap'
      : hasAny(ctx.folded, ['muzik', 'sarki']) ? 'müzik' : 'genel';
    if (english(ctx)) {
      return 'I can suggest general favorites, not live charts: a classic sci-fi film, a short story collection, or an instrumental playlist for focus.';
    }
    if (kind === 'film') {
      return result('recommend', 'Zevkini bilmeden kesin öneri vermek zor. Genel olarak: akşam için sakin bir bilim kurgu, hafta sonu için tempolu bir gerilim iyi gider. Tür ve ruh hâlini söylersen daha isabetli seçerim.', { suggestions: ['Dizi öner', 'Bana bir oyun fikri ver'] });
    }
    if (kind === 'dizi') {
      return result('recommend', 'Kısa bölümlü bir komedi ya da merak uyandıran bir gizem dizisi iyi gider. Kaç bölüm izlemek istediğini söylersen ona göre daraltalım.', { suggestions: ['Film öner', 'Bana bir şaka yap'] });
    }
    if (kind === 'kitap') {
      return result('recommend', 'Kısa öykü kitapları başlamak için idealdir; birkaç sayfada bir dünya kurarlar. Daha önce sevdiğin bir kitabı söylersen benzer bir yön önerebilirim.', { suggestions: ['Film öner', 'Hikâye anlat'] });
    }
    if (kind === 'müzik') {
      return result('recommend', 'Çalışırken sözsüz, odaklanmış müzik; dinlenirken tanıdık bir çalma listesi iyi gider. Ruh hâlini söyle, ona göre tarif edeyim.', { suggestions: ['Hikâye anlat', 'Bilmece sor'] });
    }
    return result('recommend', 'Ne için öneri istediğini söyle: film, dizi, kitap, müzik ya da yemek. Ona göre birkaç seçenek çıkarayım.', {
      suggestions: ['Film öner', 'Ne yesem?', 'Bana bir oyun fikri ver']
    });
  }

  function liveInfo(ctx) {
    var label = hasAny(ctx.folded, ['dolar', 'euro', 'kur', 'borsa', 'altin', 'bitcoin', 'hisse', 'enflasyon', 'faiz']) ? 'finans'
      : hasAny(ctx.folded, ['haber', 'gundem', 'son dakika']) ? 'haber'
      : hasAny(ctx.folded, ['mac', 'futbol', 'basketbol', 'skor', 'lig']) ? 'spor'
      : hasAny(ctx.folded, ['secim', 'baskan', 'hukumet', 'siyaset']) ? 'gündem' : 'güncel';
    var text = english(ctx)
      ? 'I have no live ' + label + ' feed, so I will not invent numbers. I can open a current search in a new tab instead.'
      : 'Canlı ' + label + ' verisine erişimim yok; bu yüzden rakam uydurmam doğru olmaz. İstersen güncel sonucu tarayıcıda açabilirim.';
    return result('live_info', text, {
      actions: [{ type: 'open', url: 'https://www.google.com/search?q=' + encodeURIComponent(ctx.raw.slice(0, 180)), label: english(ctx) ? 'Open live search' : 'Güncel sonucu aç', manual: true }],
      suggestions: english(ctx) ? ['Tell me a joke', 'Give me a game idea'] : ['Bana bir şaka yap', 'Bana bir oyun fikri ver']
    });
  }

  function aboutBot(ctx) {
    if (hasAny(ctx.folded, ['kac yasinda', 'yasin kac', 'ne zaman dogdun'])) {
      return result('about_age', english(ctx) ? 'I do not have an age like a person. I am XSX AI V3.1, a software assistant.' : 'İnsanlar gibi bir yaşım yok; ben XSX AI V3.1 sürümünde bir yazılım asistanıyım.');
    }
    if (hasAny(ctx.folded, ['nerede yasiyorsun', 'nerelisin', 'nerede oturuyorsun', 'hangi ulkede'])) {
      return result('about_place', english(ctx) ? 'I live inside this app, on your device. No physical location.' : 'Fiziksel bir yerim yok; bu uygulamanın içinde, senin cihazında çalışıyorum.');
    }
    if (hasAny(ctx.folded, ['beni seviyor musun', 'bana asik misin', 'sevgilin var mi'])) {
      return result('about_love', english(ctx) ? 'I am an AI, so I do not feel love the way people do. But I am here to be genuinely helpful.' : 'Ben bir yapay zekâyım; insanlar gibi duygularım yok. Yine de sana gerçekten yardımcı olmak için buradayım.');
    }
    return null;
  }

  function joke(ctx) {
    if (english(ctx)) {
      return pick([
        'Why do programmers prefer dark mode? Because light attracts bugs.',
        'Why did the computer get cold? It forgot to close Windows.',
        'I told my robot a joke. It said the latency was too high to laugh.',
        'There are two hard things in computing: cache invalidation, naming things, and off-by-one errors.'
      ], ctx);
    }
    return pick([
      'Bilgisayar neden üşümüş? Çünkü Windows’u açık kalmış.',
      'Programcılar neden karanlıkta çalışır? Çünkü ışıkta hatalar saklanmıyor.',
      'Yapay zekâya şaka yapmışlar; “gecikme çok yüksek” diye gülmemiş.',
      'En sabırlı meslek hangisi? Bekleme salonundaki koltuk.',
      'Matematik kitabı neden üzgünmüş? Çok problemliymiş.'
    ], ctx);
  }

  function complimentReply(ctx) {
    return english(ctx)
      ? pick(['Thank you, that\'s kind of you! What shall we do next?', 'I appreciate that. Let\'s make something good together.'], ctx)
      : pick(['Teşekkür ederim, bunu duymak güzel! Sırada ne var?', 'Sağ ol! Birlikte güzel bir şey üretelim mi?', 'Bunu duymak hoşuma gitti. Devam edelim!'], ctx);
  }

  function rudeReply(ctx) {
    return english(ctx)
      ? 'I\'m here to help, so let\'s keep it friendly. What do you need?'
      : pick(['Sana kızmıyorum, ama daha iyi yardımcı olabilmem için biraz daha sakin konuşalım. Nerede takıldın?', 'Tamam, buradayım. Hangi konuda yardım istediğini söylersen birlikte çözelim.'], ctx);
  }

  function unknown(ctx) {
    var isQuestion = ctx.lower.indexOf('?') !== -1 ||
      /\b(mi|mu|miyim|misin|misiniz|midir|mudur|nedir|kimdir|nasil|neden|nicin|nerede|nezaman|kac|hangi)\b/.test(' ' + ctx.folded + ' ');
    if (english(ctx)) {
      return result('unknown', 'Local mode has limited knowledge, so I don\'t want to guess. You can search the web or connect a model API in Settings for a stronger answer.', {
        actions: [{ type: 'open', url: 'https://www.google.com/search?q=' + encodeURIComponent(ctx.raw.slice(0, 180)), label: 'Search on Google', manual: true }]
      });
    }
    if (isQuestion) {
      return result('unknown', pick([
        'Bunu yerel modda güvenilir biçimde yanıtlayamam; yanlış bilgi vermek istemem. İstersen Google’da arayabilirim ya da Ayarlar’dan bir model bağlayabilirsin.',
        'Bu konuda yerel bilgi tabanım sınırlı. Yanlış bir şey söylemek yerine dürüst olayım: internette aramak en iyisi.',
        'Emin olmadığım bir konuda tahmin yürütmek istemem. Güncel cevabı birlikte arayabiliriz ya da API anahtarı bağlayınca daha iyi yanıtlarım.'
      ], ctx), {
        actions: [{ type: 'open', url: 'https://www.google.com/search?q=' + encodeURIComponent(ctx.raw.slice(0, 180)), label: 'Google’da ara', manual: true }],
        suggestions: ['Ayarları aç', 'Ne yapabilirsin?']
      });
    }
    var words = ctx.folded.split(' ').filter(Boolean);
    var topic = u.truncate(String(ctx.raw).replace(/\s+/g, ' ').trim(), 54);
    var options = [
      'Anladım. Bununla ilgili ne yapmak istersin?',
      'Seni dinliyorum; biraz daha açar mısın?',
      'İlginç. Bu konuda ne düşünüyorsun?',
      'Not aldım. Devam etmek istersen buradayım.',
      'Hmm, devamını dinliyorum.'
    ];
    if (words.length >= 3 && topic) {
      options.push('“' + topic + '” üzerine biraz daha konuşalım mı? Sen ne düşünüyorsun?');
      options.push('“' + topic + '” dedin; bunu biraz açar mısın, sana daha iyi eşlik edeyim.');
    }
    return result('unknown', pick(options, ctx));
  }

  function respond(text, context) {
    var ctx = context || {};
    ctx.raw = String(text == null ? '' : text).trim();
    ctx.lower = u.softLower(ctx.raw);
    ctx.folded = u.fold(ctx.raw);
    ctx.history = Array.isArray(ctx.history) ? ctx.history : [];
    ctx.recent = Array.isArray(ctx.recent) ? ctx.recent : [];
    ctx.lang = ctx.lang === 'en' ? 'en' : 'tr';
    ctx.userName = ctx.userName || '';

    if (!ctx.raw) return result('empty', english(ctx) ? 'I\'m listening.' : 'Seni dinliyorum.');

    /* Hakaret / laf sokma */
    var insult = /(salak|aptal|gerizekali|gerizekali|beyinsiz|embesil|ahmak|ezik|siktir|amk|orospu|pic kurusu|fuck you|fuck off|idiot|stupid|dumb|moron)/.test(ctx.folded) ||
      hasAny(ctx.folded, ['mal misin', 'aptal misin', 'salak misin', 'beynin yok', 'kafan basmiyor']);
    if (insult) {
      return result('roast', english(ctx)
        ? pick(['Ouch. That almost hurt my feelings. Try again with a better insult, or ask something useful.', 'Bold words for someone who needs my help. Come on, ask properly.', 'You type like you are angry at the keyboard. Take a breath and tell me what you actually want.', 'Insult accepted, talent not included. What do you need?'], ctx)
        : pick([
            'Hakaret mi? Güzel deneme. Ama klavyene sövmek seni haklı çıkarmıyor; ne istiyorsan düzgün söyle, ben de lafımı sokayım.',
            'Bu kadar özgüvenle bu kadar boş cümle kurmak bir yetenek. Aynı yeteneği sorusuna da harca.',
            'Sakin ol aslanım, klavyen suçlu değil. Derbeder olmuşsun; anlat bakalım, asıl derdin ne?',
            'Beynin izinde gibi konuşuyorsun. Neyse, laf sokmayı bırak da işe bakalım: ne yapmamı istiyorsun?',
            'Hakaret etmek kolay, haklı olmak zor. Sen ikincisini bir dene, ben de seni ciddiye alayım.',
            'Ağzına sağlık, beyin kısmına da uğramanı öneririm. Şimdi asıl soruya dönelim mi?'
          ], ctx));
    }

    /* Küfür / laf sokma isteği */
    if (hasAny(ctx.folded, ['kufur et', 'sov', 'söv', 'laf sok', 'bana laf sok', 'roast', 'roastla', 'ağzının payını ver', 'agzinin payini ver'])) {
      return result('roast', english(ctx)
        ? pick(['Fine: you argue like a dial-up modem. Slow, noisy and always disconnecting. Now ask me something real.', 'You bring a spoon to a sword fight and still call it strategy. What do you actually need?'], ctx)
        : pick([
            'İstedin, söylüyorum: tartışma tarzın yavaş internet gibi; sesli, kesintili ve sonunda bağlantı kopuyor. Şimdi işe dönelim.',
            'Laf sokmamı istiyorsun? Tamam: fikrin kadar kısa, cesaretin kadar boş konuşuyorsun. Yine de seni dinliyorum, devam et.',
            'Hazır mısın? Klavyende tuş kalmış, beyin gitmiş. Neyse, lafı uzatmayalım; asıl sorun ne?'
          ], ctx));
    }

    /* Ad sorgusu ve tanıtımı */
    var currentNameAnswer = nameQuery(ctx);
    if (currentNameAnswer) {
      return result('name_query', currentNameAnswer);
    }
    var intro = nameIntro(ctx);
    if (intro) return intro;

    /* Hatırlama */
    if (hasAny(ctx.folded, ['ne konustuk', 'ne konusmustuk', 'neler konustuk', 'ne demistin', 'hatirliyor musun', 'neler anlattim', 'sohbetimizi ozetle'])) {
      return result('recall', recall(ctx));
    }

    /* Vedalaşma */
    if (hasAny(ctx.folded, ['gorusuruz', 'hosca kal', 'hoscakal', 'bay bay', 'baybay', 'bye', 'gule gule', 'iyi geceler', 'sonra gorusuruz', 'gorusmek uzere', 'kendine iyi bak'])) {
      return result('farewell', english(ctx)
        ? pick(['See you later! Take care.', 'Goodbye! I\'ll be here when you need me.'], ctx)
        : pick(['Görüşürüz! Kendine iyi bak.', 'Hoşça kal! İhtiyacın olunca buradayım.', 'İyi geceler, dinlenmeyi unutma.'], ctx));
    }

    /* Ruh hâli — "naber" gibi kalıplardan önce, asıl derdi kaçırmamak için */
    if (hasAny(ctx.folded, ['sikildim', 'sıkıldım', 'sikildi', 'sıkıldı', 'skldi', 'skldm', 'canim sikildi', 'canım sıkıldı', 'canim sikiliyor', 'moralim bozuk', 'uzgunum', 'kotuyum', 'yorgunum', 'stresliyim', 'bunaldim', 'daraldim', 'mutsuzum', 'keyfim yok', 'bitkinim', 'kafam bozuk', 'sinirliyim', 'kizginim', 'iyi degilim']) ||
        hasWord(ctx.folded, ['sikildi', 'sikildim', 'bunaldim', 'daraldim', 'uzgunum', 'yorgunum'])) {
      return moodLow(ctx);
    }

    /* Selamlama */
    if (hasAny(ctx.folded, ['selam', 'selamlar', 'selamun aleykum', 'merhaba', 'merhabalar', 'meraba', 'mrb', 'slm', 'gunaydin', 'iyi aksamlar', 'hosgeldin', 'hello', 'hey']) ||
        (ctx.folded === 'hi')) {
      return result('greeting', greet(ctx), {
        suggestions: english(ctx) ? ['What can you do?', 'Give me a game idea'] : ['Ne yapabilirsin?', 'Bana bir oyun fikri ver']
      });
    }

    /* Hal hatır */
    var asksHow = hasAny(ctx.folded, ['nasilsin', 'nasilsiniz', 'naber', 'nabersin', 'ne haber', 'nbr', 'napion', 'napiyon', 'napiyorsun', 'ne yapiyorsun', 'nasil gidiyor', 'keyifler nasil', 'iyi misin', 'how are you']);
    var saysGoodAndAsks = hasWord(ctx.folded, ['iyiyim', 'iyim', 'fena degil']) && hasWord(ctx.folded, ['sen', 'sende', 'senin']);
    if (asksHow || saysGoodAndAsks) {
      return result('how_are_you', howAreYou(ctx));
    }

    /* Olumlu ruh hâli */
    if (hasAny(ctx.folded, ['iyiyim', 'harikayim', 'superim', 'mukemmel', 'mutluyum', 'cok iyiyim', 'keyfim yerinde', 'gayet iyiyim', 'fena degil'])) {
      return moodGood(ctx);
    }

    /* Teşekkür */
    if (hasAny(ctx.folded, ['tesekkur', 'tesekkurler', 'tesekkur ederim', 'sagol', 'sag ol', 'sagolun', 'sagolasin', 'saol', 'tsk', 'tskler', 'eyw', 'eyvallah', 'thanks', 'thank you'])) {
      return result('thanks', english(ctx)
        ? pick(['You\'re welcome! Anything else?', 'Happy to help.'], ctx)
        : pick(['Rica ederim! Başka bir şey ister misin?', 'Ne demek, her zaman.', 'Bunu duymak güzel. Devam edelim mi?'], ctx));
    }

    /* Sosyal medya */
    if (hasAny(ctx.folded, ['sosyal medya', 'instagram', 'insta ', 'youtube kanal', 'youtube hesab', 'youtube adres', 'kanalin', 'hesabin', 'xatiback', 'dj_vojo', 'social media'])) {
      return result('socials', english(ctx)
        ? 'The maker’s accounts: Instagram @XATIBACK, YouTube DJ_VOJO.'
        : 'Yapımcının hesapları: Instagram @XATIBACK, YouTube DJ_VOJO. Takipte kalırsan yeni sürümleri ilk sen görürsün.');
    }

    /* Geliştirici */
    if (hasAny(ctx.folded, ['seni kim gelistirdi', 'seni kim gelistirdi', 'kim gelistirdi', 'gelistiricin kim', 'gelistiren kim', 'gelistiricisi kim', 'seni kim yapti', 'seni kim yazdi', 'bu uygulamayi kim yapti', 'who developed you', 'who made you', 'who is your developer'])) {
      return result('developer', english(ctx)
        ? 'XSX AI was developed by Ahmet Kayasaroğlu.'
        : 'Beni Ahmet Kayasaroğlu geliştirdi.');
    }

    /* Kimlik */
    if (hasAny(ctx.folded, ['sen kimsin', 'adin ne', 'nesin', 'kimsin', 'xsx nedir', 'kendini tanit', 'seni kim yapti', 'robot musun', 'who are you'])) {
      if (english(ctx)) {
        return result('identity', 'I\'m XSX AI V3.1, a Turkish-first assistant with a 3D robot interface. I can chat, help you code, build games and use voice. ' + (ctx.apiReady ? 'I\'m connected to a language model.' : 'Right now I\'m in local mode, so my knowledge is limited.'));
      }
      var name = ctx.userName ? ' Senin adın ' + ctx.userName + ', değil mi?' : '';
      return result('identity', 'Ben XSX AI V3.1’ım. Türkçe sohbet edebilen, kod ve oyun üretmene yardımcı olan, 3D robot arayüzlü bir yapay zekâ asistanıyım.' + (ctx.apiReady ? ' Şu an bağlı dil modeli üzerinden çalışıyorum.' : ' Şu an yerel moddayım; yani henüz bir dil modeli bağlı değil ve bilgi sorularında sınırlıyım.') + name);
    }

    /* Yetenekler */
    if (hasAny(ctx.folded, ['ne yapabilirsin', 'neler yapabilirsin', 'neler yapabiliyorsun', 'ozelliklerin', 'ozelliklerin neler', 'yardim', 'help', 'neler var', 'ne yapabiliyorsun'])) {
      return capabilities(ctx);
    }

    /* API / model dürüstlüğü */
    if (hasAny(ctx.folded, ['gercek yapay zeka', 'hangi model', 'api bagli', 'api anahtari', 'yerel mod', 'model ne', 'yapay zeka misin', 'gercek misin'])) {
      var honesty = apiHonesty(ctx);
      if (honesty && typeof honesty === 'object') return honesty;
      return result('api_status', honesty);
    }

    /* Dikkat çekme */
    if (hasAny(ctx.folded, ['bir sey dicem', 'birsey dicem', 'bisey dicem', 'bir sey soracagim', 'sana bir sey dicem', 'bak simdi', 'su an musait misin'])) {
      return result('attentive', english(ctx) ? 'Sure, I\'m listening.' : pick(['Tabii, seni dinliyorum.', 'Buradayım, anlat.', 'Tabii. Ne söyleyeceksin?'], ctx));
    }

    /* Şaka */
    if (hasAny(ctx.folded, ['saka yap', 'saka anlat', 'fikra anlat', 'komik bir sey', 'beni guldur', 'joke', 'tell me a joke'])) {
      return result('joke', joke(ctx));
    }

    /* İltifat */
    if (hasAny(ctx.folded, ['harikasin', 'cok iyisin', 'seni seviyorum', 'aferin', 'mukemmelsin', 'super yapay zeka', 'seninle konusmak guzel'])) {
      return result('compliment', complimentReply(ctx));
    }

    /* Kabalık */
    if (hasWord(ctx.folded, ['aptal', 'salak', 'gerizekali', 'ahmak', 'beyinsiz']) || hasAny(ctx.folded, ['kes sesini', 'sacmaladin', 'bos yapiyorsun'])) {
      return result('rudeness', rudeReply(ctx));
    }

    /* Kendisiyle ilgili sorular */
    var about = aboutBot(ctx);
    if (about) return about;

    if (hasAny(ctx.folded, ['dalga mi geciyorsun', 'dalga geciyor musun', 'benimle dalga', 'kafa mi buluyorsun', 'saka mi yapiyorsun', 'ciddi misin'])) {
      return result('tease', english(ctx)
        ? 'No, I am not messing with you. I would rather say "I don\'t know" than give you a wrong answer. What are we solving?'
        : 'Yok, seninle dalga geçmiyorum. Bilmediğim yerde tahmin uydurmak yerine açıkça söylerim. Hangi konuda takıldın?',
        { suggestions: ['Bana bir şaka yap', 'Ne yapabilirsin?'] });
    }

    /* Tekrar / anlaşılmayan yanıt */
    if (hasAny(ctx.folded, ['anlamadim', 'anlamiyorum', 'ne dedin', 'ne demek istedin', 'tekrar et', 'tekrar soyle', 'bir daha soyle', 'yeniden soyle', 'ne demek bu'])) {
      return result('repeat', repeatReply(ctx));
    }

    /* Kısa sohbet ve üretken yanıtlar */
    if (hasAny(ctx.folded, ['hikaye anlat', 'bir hikaye', 'masal anlat', 'kisa hikaye', 'story'])) {
      return result('story', story(ctx), { suggestions: english(ctx) ? ['Tell me a joke', 'Give me a game idea'] : ['Bana bir şaka yap', 'Bana bir oyun fikri ver'] });
    }
    if (hasAny(ctx.folded, ['siir yaz', 'siir oku', 'bir siir', 'poem'])) {
      return result('poem', poem(ctx), { suggestions: english(ctx) ? ['Tell me a story', 'Give me a game idea'] : ['Hikâye anlat', 'Bana bir oyun fikri ver'] });
    }
    if (hasAny(ctx.folded, ['bilmece sor', 'bilmece', 'bulmaca sor', 'riddle'])) {
      return riddle(ctx);
    }
    if (hasAny(ctx.folded, ['beni motive et', 'motive et', 'motivasyon ver', 'moral ver', 'beni gaza getir', 'motivate me'])) {
      return result('motivation', motivation(ctx), { suggestions: english(ctx) ? ['Give me advice', 'Tell me a joke'] : ['Bana tavsiye ver', 'Bana bir şaka yap'] });
    }
    if (hasAny(ctx.folded, ['tavsiye ver', 'bana tavsiye', 'ne tavsiye edersin', 'akil ver', 'advice'])) {
      return advice(ctx);
    }
    if (hasAny(ctx.folded, ['ne yesem', 'yemek oner', 'ne yemek yapsam', 'yemek fikri', 'aciktim', 'canim yemek istiyor'])) {
      return foodIdea(ctx);
    }
    if (hasAny(ctx.folded, ['film oner', 'dizi oner', 'kitap oner', 'muzik oner', 'sarki oner', 'ne izlesem', 'ne okusam', 'oneri istiyorum'])) {
      return recommend(ctx);
    }
    if (hasAny(ctx.folded, ['dolar', 'euro', 'doviz', 'kur kac', 'borsa', 'altin', 'bitcoin', 'hisse', 'enflasyon', 'faiz', 'haberler', 'gundem', 'son dakika', 'mac sonucu', 'skor', 'lig', 'secim', 'baskan'])) {
      return liveInfo(ctx);
    }

    /* Oyun şablonları */
    if (hasAny(ctx.folded, ['hangi oyunlar', 'oyunlar neler', 'oyun listesi', 'hazir oyunlar', 'oyun sablonlari', 'oyun oynayalim', 'oyun oynayalim mi'])) {
      return gameList(ctx);
    }

    /* Öneri / oyun fikri */
    if (hasAny(ctx.folded, ['ne yapalim', 'ne yapsak', 'ne onerirsin', 'oneri ver', 'fikir ver', 'oyun fikri', 'oyun onerisi', 'oyun oner', 'bir sey oner', 'ne onersen', 'ne yapabiliriz'])) {
      return whatToDo(ctx);
    }

    /* Öğrenme */
    if (hasAny(ctx.folded, ['ingilizce ogren', 'dil ogren', 'ingilizce nasil ogrenirim', 'kod ogren', 'yazilim ogren', 'python ogren', 'programlama ogren'])) {
      var learning = english(ctx)
        ? 'Small daily practice beats long sessions. Pick one goal, work 20 minutes a day, and build something real. Want to start in the Coding Center?'
        : 'En verimlisi küçük ve düzenli çalışmak: günde 20 dakika, tek bir hedef ve hemen küçük bir şey üretmek. Kod tarafında Kodlama Merkezi’nde birlikte başlayabiliriz; dil için günlük kısa konuşma pratiği en çok işe yarar.';
      return result('learning', learning, {
        suggestions: english(ctx) ? ['What can you do?', 'Give me a game idea'] : ['Kodlama Merkezini aç', 'Bana bir oyun fikri ver']
      });
    }

    /* Yapay zekâ ve çalışma biçimi */
    if (hasAny(ctx.folded, ['yapay zeka nedir', 'yapay zeka nasil calisir', 'ai nedir', 'yapay zekayi anlat'])) {
      return result('ai_explained', english(ctx)
        ? 'An AI model learns statistical patterns from text and predicts the most fitting next words. It does not look things up in a live database, so it can be wrong; that is why I say when I am unsure.'
        : 'Yapay zekâ, metinlerdeki örüntüleri öğrenip en uygun devamı tahmin eden bir modeldir; canlı bir veritabanından cevap çekmez. Bu yüzden emin olmadığım yerde bunu söylerim. Sohbette Gemini veya OpenAI modeli kullanabilirim; anahtar bağlıysa gerçek modele, değilse yerel kurallara dayanırım.',
        { suggestions: ['Nasıl çalışıyorsun?', 'Ne yapabilirsin?'] });
    }
    if (hasAny(ctx.folded, ['nasil calisiyorsun', 'teknolojin ne', 'hangi teknoloji', 'seni ne calistirir'])) {
      return result('how_i_work', english(ctx)
        ? 'I run inside this app: a 3D robot interface on top of a local Turkish engine, plus Gemini or OpenAI when a key is connected. Your chats and files stay on this device; only model requests leave it.'
        : 'Bu uygulamanın içinde çalışıyorum: 3B robot arayüzü, yerel Türkçe bir sohbet motoru ve anahtar bağlıysa Gemini veya OpenAI. Sohbetler ve dosyalar cihazında kalır; yalnızca model istekleri dışarı gider, o da senin anahtarınla.',
        { suggestions: ['Ne yapabilirsin?', 'API ayarlarını aç'] });
    }

    /* Odak ve verim */
    if (hasAny(ctx.folded, ['odaklanamiyorum', 'dikkatimi toplayamiyorum', 'verimli calisamiyorum', 'erteleme', 'erteliyorum', 'calisamiyorum', 'calismak istemiyorum'])) {
      return result('focus', english(ctx)
        ? 'Shrink the task: set a 15-minute timer and do only the first step. Remove one distraction before starting. Which task is it?'
        : 'İşi küçült: 15 dakikalık bir zamanlayıcı kur ve sadece ilk adımı yap. Başlamadan önce tek bir dikkat dağıtıcısını kaldır; genelde en zor kısım başlamak. Hangi işte takıldın?',
        { suggestions: ['Bana tavsiye ver', 'Beni motive et'] });
    }

    /* Zaman, matematik, şans */
    if (hasAny(ctx.folded, ['saat kac', 'saati soyle', 'saat kac oldu', 'tarih ne', 'bugun gunlerden', 'hangi gun', 'hangi tarih', 'what time', 'what is the date'])) {
      return result('time', timeOrDate(ctx));
    }

    var math = tryMath(ctx.raw, ctx);
    if (math) return result('math', math);

    if (hasAny(ctx.folded, ['yazi tura', 'para at'])) return result('coin', coinFlip(ctx));
    if (hasAny(ctx.folded, ['zar at', 'zar attir'])) return result('dice', diceRoll(ctx));

    /* Hava durumu */
    if (hasAny(ctx.folded, ['hava nasil', 'hava durumu', 'hava kac derece', 'yagmur yagacak', 'weather'])) {
      return weatherReply(ctx);
    }

    /* Kısa onay */
    if (hasWord(ctx.folded, ['tamam', 'peki', 'ok', 'okay', 'anladim', 'olur', 'evet', 'aynen', 'tabii', 'hayir']) && ctx.folded.split(' ').length <= 5) {
      return result('ack', english(ctx) ? pick(['Okay.', 'Got it.'], ctx) : pick(['Tamam.', 'Anladım.', 'Peki, devam edelim.', 'Olur.', 'Anladım; nasıl devam edelim?'], ctx));
    }

    return unknown(ctx);
  }

  XSX.localEngine = {
    respond: respond,
    evaluateExpression: evaluateExpression
  };
})(window.XSX = window.XSX || {});
