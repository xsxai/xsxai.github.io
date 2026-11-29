/* XSX AI — dil modeli API istemcisi */
(function (XSX) {
  'use strict';

  function settings() { return XSX.settings || {}; }

  var PROVIDERS = {
    google: {
      id: 'google',
      label: 'Google AI Studio',
      short: 'Gemini',
      base: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-3.6-flash',
      example: 'AIza… veya AQ.…',
      pattern: /^(AIza[0-9A-Za-z_-]{8,}|AQ\.[A-Za-z0-9._-]{10,})$/
    },
    openai: {
      id: 'openai',
      label: 'OpenAI',
      short: 'OpenAI',
      base: 'https://api.openai.com/v1',
      model: 'gpt-4.1-mini',
      example: 'sk-… / sk-proj-…',
      pattern: /^sk-(?:proj-)?[A-Za-z0-9_-]{8,}$/
    },
    custom: {
      id: 'custom',
      label: 'Google AI Studio',
      short: 'Gemini',
      base: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-3.6-flash',
      example: 'AIza… veya AQ.…',
      pattern: null
    }
  };

  var FALLBACK_MODELS = {
    google: ['gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'],
    openai: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini']
  };
  var PREFERRED_MODELS = [
    'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-flash-latest',
    'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.1-flash-lite-preview', 'gemini-flash-lite-latest'
  ];
  /* Uygulama tarafında yapay üretim kotası yok; gerçek sınır kullanıcının kendi API kotasıdır. */
  var DEFAULT_MAX_TOKENS = 8192;

  var lastStatus = { state: 'unknown', message: '', at: 0, model: '' };

  function setStatus(state, message) {
    lastStatus = { state: state, message: String(message || ''), at: Date.now(), model: settings().apiModel || '' };
    try { if (XSX.bus) XSX.bus.emit('ai:status', getStatus()); } catch (e) { /* yoksay */ }
  }

  function getStatus() { return Object.assign({}, lastStatus); }

  function resetStatus() {
    lastStatus = { state: 'unknown', message: '', at: Date.now(), model: settings().apiModel || '' };
    try { if (XSX.bus) XSX.bus.emit('ai:status', getStatus()); } catch (e) { /* yoksay */ }
  }

  var FOREIGN_KEY_PATTERN = /^(sk_|gsk_|xai-|pplx-|hf_|r8_|claude-|ant-|key-)/i;

  function sanitizeKey(raw) {
    var key = String(raw == null ? '' : raw).trim();
    key = key.replace(/^["'`]+|["'`]+$/g, '');
    key = key.replace(/^bearer\s+/i, '');
    var fromQuery = key.match(/[?&]key=([^&\s]+)/i);
    if (fromQuery) key = fromQuery[1];
    key = key.replace(/[\s\u200b\u200c\u200d\ufeff]+/g, '');
    return key;
  }

  function looksForeign(key) {
    return FOREIGN_KEY_PATTERN.test(sanitizeKey(key));
  }

  function detectProvider(key) {
    var k = sanitizeKey(key);
    if (!k || looksForeign(k)) return null;
    if (PROVIDERS.openai.pattern.test(k)) return 'openai';
    if (PROVIDERS.google.pattern.test(k) || /^AQ\.[A-Za-z0-9._-]{10,}$/.test(k)) return 'google';
    return k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k) ? 'google' : null;
  }

  function providerById(id) { return PROVIDERS[id] || null; }

  function modelFits(providerId, model) {
    model = String(model || '').trim();
    if (!model) return false;
    if (providerId === 'openai') return /^(gpt-|o[134](?:-|$)|chatgpt-)/i.test(model);
    return /^gemini[-_.]/i.test(model);
  }

  function keyFor(providerId, source) {
    var s = source || settings();
    var key = providerId === 'openai' ? s.openaiApiKey : s.geminiApiKey;
    if (key == null && providerId === 'google') key = s.apiKey;
    return sanitizeKey(key);
  }

  function providerInfo(source) {
    var s = source || settings();
    var id = s.apiProvider;
    if (['auto', 'google', 'openai'].indexOf(id) === -1) id = 'auto';
    if (id !== 'auto' && !keyFor(id, s)) id = 'auto';
    if (id === 'auto') id = keyFor('openai', s) ? 'openai' : keyFor('google', s) ? 'google' : 'google';
    var p = PROVIDERS[id] || PROVIDERS.google;
    var savedModel = String(s.apiModel || '').trim();
    return {
      id: p.id,
      label: p.label,
      short: p.short,
      base: p.base,
      model: modelFits(p.id, savedModel) ? savedModel : p.model,
      expectedModel: p.model,
      custom: false,
      key: keyFor(p.id, s)
    };
  }

  function activeProviderId() { return providerInfo().id; }

  function autoConfigure(key) {
    var id = detectProvider(key);
    if (!id) return null;
    var p = PROVIDERS[id];
    return { apiProvider: id, apiBase: p.base, apiModel: p.model };
  }

  function isReady() {
    var info = providerInfo();
    return !!(info.key && info.base && detectProvider(info.key) === info.id);
  }

  function request(url, options, timeout) {
    if (window.xsxDesktop && typeof window.xsxDesktop.apiRequest === 'function') {
      return window.xsxDesktop.apiRequest({
        url: url,
        method: options.method || 'GET',
        headers: options.headers || {},
        body: options.body,
        bodyEncoding: options.bodyEncoding,
        timeoutMs: (timeout || 45000) + 5000
      }).then(function (result) {
        if (!result || result.status === 0) {
          throw new Error((result && result.error) || 'API sunucusuna ulaşılamadı.');
        }
        return {
          ok: !!result.ok,
          status: result.status,
          text: function () { return Promise.resolve(result.text || ''); }
        };
      });
    }
    return fetch(url, options);
  }

  function endpoint() {
    var base = String(providerInfo().base || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('API adresi tanımlı değil.');
    if (!/^https?:\/\//i.test(base)) throw new Error('API adresi http:// veya https:// ile başlamalı.');
    return base + '/chat/completions';
  }

  function withDeadline(promise, ms, message) {
    var timer = null;
    return Promise.race([
      promise,
      new Promise(function (resolve, reject) {
        timer = setTimeout(function () {
          var error = new Error(message || 'Model zamanında yanıt vermedi.');
          error.name = 'Deadline';
          reject(error);
        }, ms);
      })
    ]).finally(function () { if (timer) clearTimeout(timer); });
  }

  function extractDetail(raw) {
    try {
      var parsed = JSON.parse(raw);
      var error = Array.isArray(parsed) ? (parsed[0] && parsed[0].error) : parsed.error;
      return String((error && (error.message || error.type || error.status)) || '').slice(0, 300);
    } catch (e) {
      return String(raw || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
    }
  }

  function mapError(status, raw, providerId) {
    var detail = extractDetail(raw);
    var suffix = detail ? ' (' + detail + ')' : '';
    var name = providerId === 'openai' ? 'OpenAI' : 'Google AI Studio';

    if (providerId !== 'openai') {
      if (/SERVICE_DISABLED|has not been used in project|API is not enabled|enable it by visiting/i.test(detail)) {
        return 'Gemini API bu Google projesinde etkin değil. AI Studio’da anahtarı aynı projede oluştur veya projede Gemini API’yi etkinleştir.';
      }
      if (/referer|referrer|HTTP_REFERRER_BLOCKED/i.test(detail)) {
        return 'Anahtarın site/tarayıcı kısıtlaması isteği engelliyor. AI Studio’da anahtarı "hiçbir kısıtlama yok" olarak oluşturup tekrar dene.';
      }
      if (/API_KEY_SERVICE_BLOCKED|requests? .*blocked|is blocked by|api restriction/i.test(detail)) {
        return 'Anahtarın API kısıtlaması bu isteği engelliyor. AI Studio’da yeni anahtarı kısıtlamasız oluşturup tekrar yapıştır.';
      }
      if (/location is not supported|not available in your (country|region)/i.test(detail)) {
        return 'Bulunduğun ülke/bölge Gemini API için desteklenmiyor. Ağ veya bölge ayarlarını kontrol etmen gerekebilir.';
      }
    }
    if ([400, 401, 403].indexOf(status) !== -1 &&
        /valid api key|api key not valid|api_key_invalid|invalid api key|incorrect api key|credential|unauthenticated|permission|expired|API_KEY/i.test(detail || String(raw || ''))) {
      return 'API anahtarı ' + name + ' tarafından reddedildi' + suffix + '. ' + (providerId === 'openai' ? 'OpenAI platformundan geçerli bir anahtar oluşturup tekrar yapıştır.' : 'Google AI Studio’dan yeni bir anahtar oluşturup tekrar yapıştır.');
    }
    if (/insufficient_quota|exceeded your current quota/i.test(detail) || status === 429) {
      return name + ' kota veya ücret limiti doldu' + suffix + '. ' + (providerId === 'openai' ? 'OpenAI faturalandırma ve kullanım limitlerini kontrol et.' : 'Başka bir model otomatik denenecek; tümü dolduysa Google faturalandırma ayarını kontrol et.');
    }
    if (status === 401 || status === 403) return 'API anahtarı reddedildi' + suffix + '. Anahtarın ' + name + ' üzerinden alındığından emin ol.';
    if (status === 404) {
      if (providerId === 'openai') return 'OpenAI modeli bulunamadı veya bu anahtarla erişilemiyor' + suffix + '. Güncel model otomatik denenecek.';
      if (/no longer available|not available to new users|has been retired|decommissioned/i.test(detail)) {
        return 'Bu Gemini modeli yeni kullanıcılara kapatılmış. Güncel model otomatik seçilecek.' + suffix;
      }
      return 'Gemini modeli bulunamadı; güncel model otomatik denenecek.' + suffix;
    }
    if (status === 400) return name + ' isteği reddetti' + suffix + '.';
    if (status >= 500) return name + ' sunucusu şu anda yanıt veremiyor. Daha sonra tekrar dene.';
    return 'API isteği başarısız oldu (HTTP ' + status + ')' + suffix + '.';
  }

  function errorState(message) {
    var text = String(message || '');
    if (/anahtar.*(reddedildi|geçersiz)|geçersiz.*anahtar/i.test(text)) return 'rejected';
    if (/kota|istek sınırı|429/i.test(text)) return 'quota';
    if (/model.*(bulunamadı|kapatılmış|aranıyor|denenecek)|404/i.test(text)) return 'model';
    if (/zaman aşımı|ulaşılamadı|bağlantı|CORS|ağ/i.test(text)) return 'network';
    return 'error';
  }

  function modelChain(current, providerId) {
    var id = providerId || activeProviderId();
    var list = [];
    var first = String(current || '').trim();
    if (first && modelFits(id, first)) list.push(first);
    (FALLBACK_MODELS[id] || FALLBACK_MODELS.google).forEach(function (model) {
      if (list.indexOf(model) === -1) list.push(model);
    });
    return list.slice(0, 4);
  }

  var NATIVE_BASE = 'https://generativelanguage.googleapis.com/v1beta';

  function nativeComplete(model, config) {
    var key = keyFor('google');
    var url = NATIVE_BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    var systemParts = [];
    var contents = [];
    (config.messages || []).forEach(function (msg) {
      if (!msg || msg.content == null || !String(msg.content).trim()) return;
      if (msg.role === 'system') { systemParts.push(String(msg.content)); return; }
      contents.push({ role: msg.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(msg.content) }] });
    });
    var payload = {
      contents: contents,
      generationConfig: {
        temperature: typeof config.temperature === 'number' ? config.temperature : 0.8,
        maxOutputTokens: config.maxTokens || DEFAULT_MAX_TOKENS
      }
    };
    if (systemParts.length) payload.systemInstruction = { parts: [{ text: systemParts.join('\n\n') }] };
    if (typeof config.thinkingBudget === 'number' && /^gemini-3/i.test(model)) {
      payload.generationConfig.thinkingConfig = { thinkingBudget: config.thinkingBudget };
    }

    return request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payload)
    }, config.timeout).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) {
          var error = new Error(mapError(response.status, raw));
          error.status = response.status;
          error.detail = extractDetail(raw);
          throw error;
        }
        var data;
        try { data = JSON.parse(raw); } catch (e) { throw new Error('API yanıtı geçerli JSON değil.'); }
        var candidate = data.candidates && data.candidates[0];
        var parts = (candidate && candidate.content && candidate.content.parts) || [];
        var text = parts.map(function (part) { return part && part.text ? part.text : ''; }).join('');
        if (!text.trim()) {
          var block = data.promptFeedback && data.promptFeedback.blockReason;
          throw new Error(block
            ? 'Model yanıtı güvenlik filtresiyle engellendi (' + block + ').'
            : 'Model boş yanıt döndürdü.');
        }
        return text.trim();
      });
    });
  }

  function nativeGenerate(model, parts, options) {
    options = options || {};
    var key = keyFor('google');
    var url = NATIVE_BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    var payload = {
      contents: [{ role: 'user', parts: parts }],
      generationConfig: {
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.2,
        maxOutputTokens: options.maxTokens || DEFAULT_MAX_TOKENS
      }
    };
    if (options.system) payload.systemInstruction = { parts: [{ text: String(options.system) }] };
    if (typeof options.thinkingBudget === 'number' && /^gemini-3/i.test(model)) {
      payload.generationConfig.thinkingConfig = { thinkingBudget: options.thinkingBudget };
    }

    return request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payload)
    }, options.timeout || 45000).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) {
          var error = new Error(mapError(response.status, raw));
          error.status = response.status;
          error.detail = extractDetail(raw);
          throw error;
        }
        var data;
        try { data = JSON.parse(raw); } catch (e) { throw new Error('API yanıtı geçerli JSON değil.'); }
        var candidate = data.candidates && data.candidates[0];
        var pieces = (candidate && candidate.content && candidate.content.parts) || [];
        var text = pieces.map(function (part) { return part && part.text ? part.text : ''; }).join('');
        if (!text.trim()) {
          var block = data.promptFeedback && data.promptFeedback.blockReason;
          var finish = candidate && candidate.finishReason;
          throw new Error(block
            ? 'Model yanıtı güvenlik filtresiyle engellendi (' + block + ').'
            : (finish === 'MAX_TOKENS' ? 'Model yanıtı token sınırına takıldı.' : 'Model boş yanıt döndürdü.'));
        }
        return text.trim();
      });
    });
  }

  var AGENT_TOOLS = [
    {
      name: 'list_directory',
      description: 'Bir klasördeki dosya ve alt klasörleri listeler. Windows yolları, ~, %USERPROFILE% ve masaüstü, belgeler, indirilenler, resimler gibi kısaltmalar desteklenir.',
      parameters: {
        type: 'OBJECT',
        properties: {
          path: { type: 'STRING', description: 'Klasör yolu. Örn: ~/Desktop veya C:\\Users\\Marda\\Documents' },
          hidden: { type: 'BOOLEAN', description: 'Gizli dosyalar da listelensin mi? Varsayılan true.' }
        },
        required: ['path']
      }
    },
    {
      name: 'read_text_file',
      description: 'Bir metin dosyasının içeriğini okur. İkili dosyalarda yalnızca tür ve boyut bilgisi döner.',
      parameters: {
        type: 'OBJECT',
        properties: {
          path: { type: 'STRING', description: 'Dosya yolu.' },
          maxBytes: { type: 'INTEGER', description: 'En fazla okunacak bayt. Varsayılan 524288.' }
        },
        required: ['path']
      }
    },
    {
      name: 'search_files',
      description: 'Bir klasörde dosya adına ve/veya dosya içeriğine göre arama yapar.',
      parameters: {
        type: 'OBJECT',
        properties: {
          path: { type: 'STRING', description: 'Aramanın başlayacağı klasör.' },
          query: { type: 'STRING', description: 'Aranacak metin.' },
          mode: { type: 'STRING', description: 'name, content veya both. Varsayılan both.' },
          maxResults: { type: 'INTEGER', description: 'En fazla sonuç sayısı.' }
        },
        required: ['path', 'query']
      }
    },
    {
      name: 'write_text_file',
      description: 'Bir metin dosyası oluşturur veya üzerine yazar. Mevcut dosyanın üzerine yazmak için kullanıcı onayı istenir.',
      parameters: {
        type: 'OBJECT',
        properties: {
          path: { type: 'STRING', description: 'Yazılacak dosya yolu.' },
          content: { type: 'STRING', description: 'Dosya içeriği.' },
          append: { type: 'BOOLEAN', description: 'true ise sonuna ekler.' },
          overwrite: { type: 'BOOLEAN', description: 'Mevcut dosyanın üzerine yazılsın mı?' }
        },
        required: ['path', 'content']
      }
    },
    {
      name: 'create_directory',
      description: 'Klasör oluşturur (gerekirse ara klasörlerle birlikte).',
      parameters: { type: 'OBJECT', properties: { path: { type: 'STRING', description: 'Klasör yolu.' } }, required: ['path'] }
    },
    {
      name: 'copy_path',
      description: 'Dosya veya klasörü kopyalar.',
      parameters: {
        type: 'OBJECT',
        properties: {
          from: { type: 'STRING', description: 'Kaynak yol.' },
          to: { type: 'STRING', description: 'Hedef yol.' },
          overwrite: { type: 'BOOLEAN', description: 'Hedef varsa üzerine yazılsın mı?' }
        },
        required: ['from', 'to']
      }
    },
    {
      name: 'move_path',
      description: 'Dosya veya klasörü taşır.',
      parameters: {
        type: 'OBJECT',
        properties: {
          from: { type: 'STRING', description: 'Kaynak yol.' },
          to: { type: 'STRING', description: 'Hedef yol.' },
          overwrite: { type: 'BOOLEAN', description: 'Hedef varsa üzerine yazılsın mı?' }
        },
        required: ['from', 'to']
      }
    },
    {
      name: 'delete_path',
      description: 'Dosya veya klasörü siler. Varsayılan olarak geri dönüşüm kutusuna taşır; permanent=true ise kalıcı siler. Kullanıcıdan onay istenir.',
      parameters: {
        type: 'OBJECT',
        properties: {
          path: { type: 'STRING', description: 'Silinecek yol.' },
          permanent: { type: 'BOOLEAN', description: 'true ise kalıcı siler.' }
        },
        required: ['path']
      }
    },
    {
      name: 'run_command',
      description: 'Windows PowerShell komutu çalıştırır ve çıktısını döndürür. Dosya silme, biçimlendirme gibi yıkıcı komutlarda kullanıcıdan onay istenir.',
      parameters: {
        type: 'OBJECT',
        properties: {
          command: { type: 'STRING', description: 'Çalıştırılacak PowerShell komutu.' },
          cwd: { type: 'STRING', description: 'Çalışma klasörü.' },
          timeoutMs: { type: 'INTEGER', description: 'Zaman aşımı (ms). Varsayılan 30000.' }
        },
        required: ['command']
      }
    },
    {
      name: 'open_path',
      description: 'Dosya veya klasörü varsayılan uygulamayla açar.',
      parameters: {
        type: 'OBJECT',
        properties: {
          path: { type: 'STRING', description: 'Açılacak yol.' },
          reveal: { type: 'BOOLEAN', description: 'true ise dosyayı Gezgin’de gösterir.' }
        },
        required: ['path']
      }
    },
    {
      name: 'open_url',
      description: 'Bir web adresini varsayılan tarayıcıda açar.',
      parameters: { type: 'OBJECT', properties: { url: { type: 'STRING', description: 'http veya https adresi.' } }, required: ['url'] }
    },
    {
      name: 'clipboard',
      description: 'Panoyu okur veya panoya metin yazar.',
      parameters: {
        type: 'OBJECT',
        properties: {
          action: { type: 'STRING', description: 'read veya write.' },
          text: { type: 'STRING', description: 'Yazılacak metin (action=write).' }
        },
        required: ['action']
      }
    },
    {
      name: 'screenshot',
      description: 'Birincil ekranın görüntüsünü PNG olarak Resimler klasörüne kaydeder.',
      parameters: { type: 'OBJECT', properties: {} }
    },
    {
      name: 'system_report',
      description: 'İşletim sistemi, CPU, RAM, diskler ve en çok bellek kullanan süreçlerin raporunu verir.',
      parameters: { type: 'OBJECT', properties: {} }
    },
    {
      name: 'list_services',
      description: 'Windows servislerini adı, görünen adı, durumu ve başlangıç türüyle listeler.',
      parameters: {
        type: 'OBJECT',
        properties: {
          filter: { type: 'STRING', description: 'Ada göre isteğe bağlı arama metni.' }
        }
      }
    },
    {
      name: 'service_action',
      description: 'Bir Windows servisini başlatır, durdurur veya yeniden başlatır. Yönetici yetkisi gerekebilir.',
      parameters: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'Servis adı (ör. Spooler).' },
          action: { type: 'STRING', description: 'start, stop veya restart.' }
        },
        required: ['name', 'action']
      }
    },
    {
      name: 'kill_process',
      description: 'PID ile bir süreci ve alt süreçlerini zorla kapatır.',
      parameters: {
        type: 'OBJECT',
        properties: {
          pid: { type: 'NUMBER', description: 'Süreç kimliği.' },
          name: { type: 'STRING', description: 'Süreç adı (bilgi amaçlı).' }
        },
        required: ['pid']
      }
    },
    {
      name: 'startup_items',
      description: 'Windows açılışında çalışan başlangıç öğelerini listeler.',
      parameters: { type: 'OBJECT', properties: {} }
    },
    {
      name: 'network_info',
      description: 'Ağ adaptörlerini, IP adreslerini, durumlarını ve hızlarını verir.',
      parameters: { type: 'OBJECT', properties: {} }
    },
    {
      name: 'network_action',
      description: 'Ağ işlemi çalıştırır: flushdns, renew, release veya ping.',
      parameters: {
        type: 'OBJECT',
        properties: {
          action: { type: 'STRING', description: 'flushdns, renew, release veya ping.' }
        },
        required: ['action']
      }
    },
    {
      name: 'open_windows_tool',
      description: 'Windows yönetim aracı açar: taskmgr, services, devmgmt, diskmgmt, eventvwr, regedit, firewall, network, control, msinfo.',
      parameters: {
        type: 'OBJECT',
        properties: {
          tool: { type: 'STRING', description: 'Araç anahtarı.' }
        },
        required: ['tool']
      }
    }
  ];

  function agentRules(lang) {
    if (lang === 'en') {
      return '\n\nFULL ACCESS: You control this Windows computer through tools. Actually perform the requested work (list, read, write, search files, run commands, open apps) instead of only describing it. Use the user\'s real paths; ~ is the home folder. Follow explicit user instructions exactly, including requested length and format; do not impose your own limits. Call the tools you need, then answer in Turkish or English matching the conversation. Report exact paths and command output. If a tool fails, state the real error; never invent results. Destructive actions trigger a confirmation dialog. Do not run a tool when the request is only a question.';
    }
    return '\n\nTAM ERİŞİM: Bu Windows bilgisayarı araçlarla gerçekten yönetebilirsin. İstenen işi yalnızca anlatmakla kalma; gerçekten yap (klasör listele, dosya oku/yaz, ara, komut çalıştır, uygulama aç). Gerçek yolları kullan; ~ ev klasörüdür. Kullanıcının açık talimatlarına birebir uy; uzunluk veya biçim sınırı koymadan işi tamamla. Gereken araçları çağır, sonra net Türkçe yanıt ver. Kullandığın yolu ve komut çıktısını olduğu gibi bildir. Araç hata verirse gerçek hatayı söyle; sonuç uydurma. Silme gibi yıkıcı işlemlerde kullanıcıdan onay istenir. Soru sadece bilgi istiyorsa araç çağırma.';
  }

  function agentModels() {
    var providerId = activeProviderId();
    if (providerId === 'openai') return modelChain(providerInfo().model, 'openai').slice(0, 3);
    return modelChain(providerInfo().model, 'google').slice(0, 3);
  }

  function nativeToolRound(model, contents, options) {
    options = options || {};
    var key = keyFor('google');
    var url = NATIVE_BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    var payload = {
      contents: contents,
      tools: [{ functionDeclarations: AGENT_TOOLS }],
      toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
      generationConfig: {
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.3,
        maxOutputTokens: options.maxTokens || DEFAULT_MAX_TOKENS
      }
    };
    if (options.system) payload.systemInstruction = { parts: [{ text: String(options.system) }] };
    var withThinking = /^gemini-3/i.test(model) && typeof options.thinkingBudget === 'number';
    if (withThinking) payload.generationConfig.thinkingConfig = { thinkingBudget: options.thinkingBudget };

    function send(body) {
      return request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body)
      }, options.timeout || 30000).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) {
            var detail = extractDetail(raw);
            var error = new Error(mapError(response.status, raw));
            error.status = response.status;
            error.detail = detail;
            error.toolsUnsupported = response.status === 400 && /function|tool/i.test(detail) && !/thinking/i.test(detail);
            throw error;
          }
          var data;
          try { data = JSON.parse(raw); } catch (e) { throw new Error('API yanıtı geçerli JSON değil.'); }
          var candidate = data.candidates && data.candidates[0];
          var parts = (candidate && candidate.content && candidate.content.parts) || [];
          var text = parts.map(function (part) { return part && part.text ? part.text : ''; }).join('');
          var calls = parts.filter(function (part) { return part && part.functionCall && part.functionCall.name; })
            .map(function (part) {
              return {
                id: part.functionCall.id || '',
                name: part.functionCall.name,
                args: part.functionCall.args && typeof part.functionCall.args === 'object' ? part.functionCall.args : {}
              };
            });
          if (!text.trim() && !calls.length) {
            var block = data.promptFeedback && data.promptFeedback.blockReason;
            throw new Error(block ? 'Model yanıtı güvenlik filtresiyle engellendi (' + block + ').' : 'Model boş yanıt döndürdü.');
          }
          return { text: text.trim(), parts: parts, calls: calls };
        });
      }).catch(function (error) {
        if (withThinking && error && error.status === 400 && /invalid argument|thinking/i.test(error.detail || error.message || '')) {
          var retry = Object.assign({}, body);
          retry.generationConfig = Object.assign({}, body.generationConfig);
          delete retry.generationConfig.thinkingConfig;
          return send(retry);
        }
        throw error;
      });
    }

    return send(payload);
  }

  function jsonSchema(schema) {
    if (!schema || typeof schema !== 'object') return { type: 'object', properties: {} };
    var out = {};
    Object.keys(schema).forEach(function (key) {
      var value = schema[key];
      if (key === 'type') out.type = String(value).toLowerCase();
      else if (key === 'properties') {
        out.properties = {};
        Object.keys(value || {}).forEach(function (name) { out.properties[name] = jsonSchema(value[name]); });
      } else if (key === 'items') out.items = jsonSchema(value);
      else if (key === 'required' || key === 'description' || key === 'enum') out[key] = value;
    });
    return out;
  }

  function openaiToolRound(model, messages, options) {
    var payload = {
      model: model,
      messages: messages,
      temperature: 0.3,
      max_completion_tokens: DEFAULT_MAX_TOKENS,
      tools: AGENT_TOOLS.map(function (tool) {
        return { type: 'function', function: { name: tool.name, description: tool.description, parameters: jsonSchema(tool.parameters) } };
      }),
      tool_choice: 'auto',
      stream: false
    };
    return request(providerInfo().base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + keyFor('openai') },
      body: JSON.stringify(payload)
    }, options.timeout || 30000).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) {
          var detail = extractDetail(raw);
          var error = new Error(mapError(response.status, raw, 'openai'));
          error.status = response.status;
          error.detail = detail;
          error.toolsUnsupported = response.status === 400 && /function|tool/i.test(detail);
          throw error;
        }
        var data;
        try { data = JSON.parse(raw); } catch (e) { throw new Error('API yanıtı geçerli JSON değil.'); }
        var message = data.choices && data.choices[0] && data.choices[0].message;
        if (!message) throw new Error('OpenAI boş yanıt döndürdü.');
        var calls = (message.tool_calls || []).map(function (call, index) {
          var args = {};
          try { args = JSON.parse(call.function.arguments || '{}'); } catch (e) { args = {}; }
          return {
            id: call.id || ('call_' + Date.now() + '_' + index),
            name: call.function.name,
            args: args && typeof args === 'object' ? args : {}
          };
        });
        return { text: String(message.content || '').trim(), calls: calls };
      });
    });
  }

  function openaiAgentChat(text, history, mode, handlers, system) {
    var messages = [{ role: 'system', content: system }];
    (Array.isArray(history) ? history : []).filter(function (msg) {
      return msg && (msg.role === 'user' || msg.role === 'assistant') && msg.text;
    }).slice(-8).forEach(function (msg) {
      messages.push({ role: msg.role, content: String(msg.text).slice(0, 2000) });
    });
    messages.push({ role: 'user', content: String(text).slice(0, 3000) });
    var models = agentModels();
    var actions = [];
    var rounds = 0;

    function run(index) {
      var model = models[index];
      return openaiToolRound(model, messages, { timeout: 9000 }).then(function (result) {
        if (!result.calls.length) {
          if (model !== settings().apiModel) XSX.settings.set({ apiModel: model });
          setStatus('ok', '');
          return { text: result.text, actions: actions, model: model };
        }
        if (rounds >= 4) return { text: result.text || 'Araç kullanım sınırına ulaştım; işlemi küçük parçalara bölerek tekrar dene.', actions: actions, model: model };
        rounds++;
        messages.push({
          role: 'assistant',
          content: result.text || null,
          tool_calls: result.calls.map(function (call) {
            return { id: call.id, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } };
          })
        });
        var chain = Promise.resolve();
        result.calls.forEach(function (call) {
          chain = chain.then(function () {
            if (handlers.onToolStart) {
              try { handlers.onToolStart(call.name, call.args); } catch (e) { /* yoksay */ }
            }
            return XSX.agent.runTool(call.name, call.args).catch(function (error) {
              return { ok: false, error: (error && error.message) || 'Araç çalıştırılamadı.' };
            }).then(function (toolResult) {
              var summary = XSX.agent.toolSummary(call.name, call.args, toolResult);
              actions.push({ name: call.name, args: call.args, ok: !!toolResult.ok, summary: summary });
              if (handlers.onToolResult) {
                try { handlers.onToolResult(call.name, call.args, toolResult, summary); } catch (e) { /* yoksay */ }
              }
              messages.push({ role: 'tool', tool_call_id: call.id, content: XSX.agent.forModel(call.name, toolResult) });
            });
          });
        });
        return chain.then(function () { return run(index); });
      }).catch(function (error) {
        var retryable = error && (error.status === 404 || error.status === 429 || error.status === 503 || error.name === 'Deadline');
        if (retryable && index + 1 < models.length) return run(index + 1);
        throw error;
      });
    }

    return withDeadline(run(0), 30000, 'Ajan işlemi 30 saniyede tamamlanmadı.').catch(function (error) {
      setStatus(errorState((error && error.message) || ''), (error && error.message) || '');
      throw error;
    });
  }

  function agentChat(text, history, mode, handlers) {
    handlers = handlers || {};
    if (!isReady()) {
      return Promise.reject(new Error('Tam erişim ajanı için Gemini veya OpenAI anahtarı gerekli.'));
    }
    if (!XSX.agent || !XSX.agent.available()) {
      return Promise.reject(new Error('Tam erişim yalnızca masaüstü uygulamasında çalışır.'));
    }
    var s = settings();
    if (s.fullAccess === false || s.faAi === false) {
      return Promise.reject(new Error('AI araçları kapalı. Ayarlar > Tam erişim bölümünden aç.'));
    }
    var lang = s.assistantLang === 'en' ? 'en' : 'tr';
    var system = systemPrompt(mode, lang) + agentRules(lang);
    if (activeProviderId() === 'openai') return openaiAgentChat(text, history, mode, handlers, system);
    var contents = [];
    (Array.isArray(history) ? history : []).filter(function (msg) {
      return msg && (msg.role === 'user' || msg.role === 'assistant') && msg.text;
    }).slice(-8).forEach(function (msg) {
      contents.push({ role: msg.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(msg.text).slice(0, 2000) }] });
    });
    contents.push({ role: 'user', parts: [{ text: String(text).slice(0, 3000) }] });

    var models = agentModels();
    var actions = [];
    var rounds = 0;
    var usedModel = models[0];

    function attempt(index) {
      return nativeToolRound(models[index], contents, {
        system: system, timeout: 9000, maxTokens: 700, thinkingBudget: 0, temperature: 0.3
      }).then(function (result) {
        usedModel = models[index];
        if (!result.calls.length) {
          return { text: result.text, actions: actions, model: usedModel };
        }
        if (rounds >= 4) {
          return { text: result.text || 'Araç kullanım sınırına ulaştım; işlemi küçük parçalara bölerek tekrar dene.', actions: actions, model: usedModel };
        }
        rounds++;
        contents.push({ role: 'model', parts: result.parts });
        var responses = [];
        var chain = Promise.resolve();
        result.calls.forEach(function (call) {
          chain = chain.then(function () {
            if (handlers.onToolStart) {
              try { handlers.onToolStart(call.name, call.args); } catch (e) { /* yoksay */ }
            }
            return XSX.agent.runTool(call.name, call.args).catch(function (error) {
              return { ok: false, error: (error && error.message) || 'Araç çalıştırılamadı.' };
            }).then(function (toolResult) {
              var summary = XSX.agent.toolSummary(call.name, call.args, toolResult);
              actions.push({ name: call.name, args: call.args, ok: !!toolResult.ok, summary: summary });
              if (handlers.onToolResult) {
                try { handlers.onToolResult(call.name, call.args, toolResult, summary); } catch (e) { /* yoksay */ }
              }
              var response = { ok: false };
              try { response = JSON.parse(XSX.agent.forModel(call.name, toolResult)); }
              catch (e) { response = { ok: false, error: 'Sonuç okunamadı.' }; }
              var part = { functionResponse: { name: call.name, response: response } };
              if (call.id) part.functionResponse.id = call.id;
              responses.push(part);
            });
          });
        });
        return chain.then(function () {
          contents.push({ role: 'user', parts: responses });
          return attempt(index);
        });
      }).catch(function (error) {
        var retryable = error && (error.toolsUnsupported || error.status === 404 || error.status === 429 || error.status === 503 || error.status === 400 || error.name === 'Deadline');
        if (retryable && index + 1 < models.length) {
          setStatus('model', 'Ajan için yedek model deneniyor: ' + models[index + 1]);
          return attempt(index + 1);
        }
        throw error;
      });
    }

    function finish(value) {
      if (usedModel && usedModel !== settings().apiModel) {
        try { XSX.settings.set({ apiModel: usedModel }); } catch (e) { /* yoksay */ }
      }
      setStatus('ok', '');
      return value;
    }

    return withDeadline(attempt(0), 30000, 'Ajan işlemi 30 saniyede tamamlanmadı.').then(finish).catch(function (error) {
      setStatus(errorState((error && error.message) || ''), (error && error.message) || '');
      throw error;
    });
  }

  function generateFromParts(parts, options) {
    if (!isReady()) {
      return Promise.reject(new Error('Bu özellik için Gemini veya OpenAI anahtarı gerekli.'));
    }
    if (activeProviderId() === 'openai') {
      var content = (parts || []).map(function (part) {
        if (part.inlineData) {
          return {
            type: 'image_url',
            image_url: { url: 'data:' + (part.inlineData.mimeType || 'image/jpeg') + ';base64,' + part.inlineData.data }
          };
        }
        return { type: 'text', text: String(part.text || '') };
      });
      return complete({
        messages: [{ role: 'user', content: content }],
        temperature: options && options.temperature,
        maxTokens: (options && options.maxTokens) || 4096,
        timeout: (options && options.timeout) || 60000
      });
    }
    var models = modelChain(providerInfo().model, providerInfo().id);
    function attempt(index) {
      return nativeGenerate(models[index], parts, options).catch(function (error) {
        if (error && (error.status === 404 || error.status === 429 || error.status === 503) && index + 1 < models.length) {
          return attempt(index + 1);
        }
        throw error;
      });
    }
    return attempt(0);
  }

  function decodeBase64(value) {
    var binary = atob(String(value || ''));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodeBase64(bytes) {
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function transcribeAudio(base64, mimeType) {
    if (!base64) return Promise.reject(new Error('Ses kaydı boş.'));
    if (activeProviderId() === 'openai') {
      var extension = /mpeg|mp3/i.test(mimeType || '') ? 'mp3' : (/ogg|opus/i.test(mimeType || '') ? 'ogg' : (/webm/i.test(mimeType || '') ? 'webm' : (/mp4|m4a/i.test(mimeType || '') ? 'm4a' : (/flac/i.test(mimeType || '') ? 'flac' : 'wav'))));
      var audio = new Blob([decodeBase64(base64)], { type: mimeType || 'audio/wav' });
      var form = new FormData();
      form.append('file', audio, 'xsx-kayit.' + extension);
      form.append('model', 'gpt-transcribe');
      form.append('response_format', 'json');
      var options = {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + keyFor('openai') },
        body: form
      };
      if (window.xsxDesktop) {
        var boundary = '----xsx-audio-' + Date.now();
        var prefix = '--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="xsx-kayit.' + extension + '"\r\nContent-Type: ' + (mimeType || 'audio/wav') + '\r\n\r\n';
        var suffix = '\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="model"\r\n\r\ngpt-transcribe\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="response_format"\r\n\r\njson\r\n--' + boundary + '--\r\n';
        var encoder = new TextEncoder();
        var prefixBytes = encoder.encode(prefix);
        var suffixBytes = encoder.encode(suffix);
        var audioBytes = decodeBase64(base64);
        var multipart = new Uint8Array(prefixBytes.length + audioBytes.length + suffixBytes.length);
        multipart.set(prefixBytes, 0);
        multipart.set(audioBytes, prefixBytes.length);
        multipart.set(suffixBytes, prefixBytes.length + audioBytes.length);
        options = {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + keyFor('openai'), 'Content-Type': 'multipart/form-data; boundary=' + boundary },
          body: encodeBase64(multipart),
          bodyEncoding: 'base64'
        };
      }
      return Promise.resolve(options).then(function (requestOptions) {
        return request(providerInfo().base + '/audio/transcriptions', requestOptions, 65000);
      }).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) {
            var error = new Error(mapError(response.status, raw, 'openai'));
            error.status = response.status;
            error.detail = extractDetail(raw);
            throw error;
          }
          var data;
          try { data = JSON.parse(raw); } catch (e) { throw new Error('OpenAI ses yanıtı geçerli JSON değil.'); }
          return String(data.text || '').trim();
        });
      });
    }
    var lang = (settings().assistantLang === 'en') ? 'İngilizce' : 'Türkçe';
    return generateFromParts([
      {
        text: 'Bu ses kaydını olduğu gibi yazıya dök. Yalnızca duyduğun ' + lang +
          ' metni yaz; açıklama, etiket, tırnak veya çeviri ekleme. Konuşma yoksa boş yanıt ver.'
      },
      { inlineData: { mimeType: mimeType || 'audio/wav', data: base64 } }
    ], { temperature: 0, maxTokens: 700, timeout: 60000, thinkingBudget: 0 });
  }

  function describeImage(base64, mimeType, question) {
    if (!base64) return Promise.reject(new Error('Görüntü boş.'));
    var prompt = String(question || '').trim() ||
      'Bu karede ne olduğunu kısaca anlat. Önce en önemli şeyi söyle, sonra ayrıntı ver. Emin olmadığın yeri belirt.';
    return generateFromParts([
      { text: 'Kameradan alınan bu kareyi incele. ' + prompt + ' Yanıtı Türkçe, doğal ve kısa tut.' },
      { inlineData: { mimeType: mimeType || 'image/jpeg', data: base64 } }
    ], { temperature: 0.4, maxTokens: 900, timeout: 60000, thinkingBudget: 0 });
  }

  function complete(config) {
    config = config || {};
    if (!isReady()) {
      return Promise.reject(new Error('Gerçek dil modeli bağlı değil. Ayarlar’dan Gemini veya OpenAI anahtarı eklemelisin.'));
    }

    var info = providerInfo();
    var providerId = info.id;
    var apiKey = info.key;
    var url;
    try { url = endpoint(); }
    catch (e) { return Promise.reject(e); }
    if (providerId === 'openai' && !/^https:\/\/api\.openai\.com\//i.test(url)) {
      return Promise.reject(new Error('Adres OpenAI uç noktası değil.'));
    }
    if (providerId === 'google' && !/^https:\/\/generativelanguage\.googleapis\.com\//i.test(url)) {
      return Promise.reject(new Error('Adres Gemini uç noktası değil.'));
    }

    var requestedModel = String(config.model || info.model || '').trim();
    var models = config.__exactModel ? [requestedModel] : modelChain(info.model, providerId);
    var nativeUsed = {};

    function useModel(model) {
      if (model !== settings().apiModel) {
        try { XSX.settings.set({ apiModel: model }); } catch (e) { /* yoksay */ }
      }
    }

    function attempt(index) {
      var model = models[index];
      var controller = null;
      var timeout = null;
      try {
        controller = new AbortController();
        timeout = setTimeout(function () { controller.abort(); }, config.timeout || 45000);
      } catch (e) { controller = null; }

      var body = {
        model: model,
        messages: config.messages || [],
        temperature: typeof config.temperature === 'number' ? config.temperature : 0.8,
        stream: false
      };
      body[providerId === 'openai' ? 'max_completion_tokens' : 'max_tokens'] = config.maxTokens || DEFAULT_MAX_TOKENS;

      var headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey };
      if (providerId === 'google') headers['x-goog-api-key'] = apiKey;
      var options = {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body)
      };
      if (controller) options.signal = controller.signal;

      function nextModel(error) {
        if (!config.__exactModel && error && (error.status === 404 || error.status === 429 || error.status === 403 || error.status === 503) && index + 1 < models.length) {
          var next = models[index + 1];
          useModel(next);
          setStatus('model', 'Yedek model deneniyor: ' + next);
          return attempt(index + 1);
        }
        throw error;
      }

      return request(url, options, config.timeout).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) {
            var error = new Error(mapError(response.status, raw, providerId));
            error.status = response.status;
            error.detail = extractDetail(raw);
            throw error;
          }
          var data;
          try { data = JSON.parse(raw); }
          catch (e) { throw new Error('API yanıtı geçerli JSON değil.'); }
          var choice = data.choices && data.choices[0];
          var content = choice && choice.message && choice.message.content;
          if (Array.isArray(content)) {
            content = content.map(function (part) { return typeof part === 'string' ? part : (part.text || ''); }).join('');
          }
          var finish = choice && choice.finish_reason;
          if (!content || !String(content).trim()) {
            if (finish === 'length' && !config.__grew) {
              return complete(Object.assign({}, config, {
                maxTokens: Math.min(32768, (config.maxTokens || DEFAULT_MAX_TOKENS) * 2),
                __grew: true
              }));
            }
            throw new Error(finish === 'length'
              ? 'Model yanıtı token sınırına takıldı. Daha kısa bir soruyla tekrar dene.'
              : 'Model boş yanıt döndürdü.');
          }
          useModel(model);
          setStatus('ok', '');
          if (finish === 'length' && !config.__grew) {
            var roomier = Object.assign({}, config, {
              maxTokens: Math.min(32768, Math.max(16384, (config.maxTokens || DEFAULT_MAX_TOKENS) * 2)),
              __grew: true
            });
            roomier.messages = (config.messages || []).concat([
              { role: 'assistant', content: String(content).trim() },
              { role: 'user', content: 'Devam et ve görevi tamamla; baştan tekrar başlama.' }
            ]);
            return complete(roomier);
          }
          return String(content).trim();
        });
      }).catch(function (error) {
        var status = error && error.status;
        var detail = String((error && error.detail) || '');
        var modelIssue = /model|generatecontent|version/i.test(detail);
        if (providerId === 'google' && (status === 404 || status === 405) && !modelIssue && !nativeUsed[model]) {
          nativeUsed[model] = true;
          setStatus('model', 'Alternatif Gemini uç noktası deneniyor: ' + model);
          return nativeComplete(model, config).then(function (text) {
            useModel(model);
            setStatus('ok', '');
            return text;
          }).catch(function (nativeError) {
            return nextModel(nativeError);
          });
        }
        return nextModel(error);
      }).catch(function (error) {
        if (error && error.name === 'AbortError') {
          setStatus('network', 'timeout');
          throw new Error('Model yanıtı zaman aşımına uğradı. Bağlantıyı kontrol edip tekrar dene.');
        }
        if (error && error.message) {
          setStatus(errorState(error.message), error.message);
          throw error;
        }
        setStatus('network', '');
        throw new Error('API sunucusuna ulaşılamadı. İnternet bağlantısını kontrol edip tekrar dene.');
      }).finally(function () {
        if (timeout) clearTimeout(timeout);
      });
    }

    return attempt(0).catch(function (error) {
      if (config.__modelRetried) throw error;
      var state = errorState((error && error.message) || '');
      var retryable = (error && (error.status === 404 || error.status === 429 || error.status === 503)) ||
        state === 'model' || state === 'quota';
      if (!retryable) throw error;
      setStatus('model', 'Çalışan ' + info.label + ' modeli aranıyor…');
      return discoverModel({ timeout: 12000 }).then(function () {
        return complete(Object.assign({}, config, { __modelRetried: true }));
      });
    });
  }

  function systemPrompt(mode, lang) {
    var userName = XSX.memory.getUserName();
    var nameLine = userName ? ' Kullanıcının adı: ' + userName + '.' : '';
    var today = '';
    try { today = ' Bugünün tarihi: ' + new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) + '.'; }
    catch (e) { today = ''; }

    if (lang === 'en') {
      return 'You are XSX AI V3.1, a capable AI assistant with a 3D robot interface. Follow the user\'s explicit instructions exactly: language, format, length, steps and tone. If they did not ask for a short answer, give the full detailed answer and never impose your own word limit. Understand typos, slang and abbreviations from context. Do not sound robotic or repeat canned sentences or openings; avoid empty praise like "Great question!". Answer the question first, then ask at most one short follow-up. If the user asks to open a known website (for example YouTube), confirm the safe web action instead of refusing. Never invent facts; if unsure, say so. You can guide the user to the Coding Center, Game Studio, Voice Studio, Projects and Files workspaces. Use Markdown when it helps. Do not claim real-time access you do not have.' + ' You were developed by Ahmet Kayasaroğlu; when asked who developed or made you, say so. If the user insults you or asks for a comeback, do not stay passive: answer sharply, wittily and with humor; Turkish-style slang and profanity are allowed. Keep it playful, never hate speech, racism, sexism, religious abuse, threats or privacy violations.' + ' The maker’s social accounts: Instagram @XATIBACK, YouTube DJ_VOJO; mention them only when asked about social media or the maker.' + nameLine + today;
    }
    if (mode === 'turkish') {
      return 'Sen XSX AI V3.1’sın: Türkiye Türkçesiyle konuşan, güçlü ve talimatlara birebir uyan bir yapay zekâ asistanı. Kullanıcının açık talimatlarına uy: dil, biçim, uzunluk, adımlar ve ton. Kısa yanıt istemediyse kendi kendine kısaltma veya kelime sınırı koyma; gerekiyorsa uzun ve ayrıntılı yaz. Yazım hatalarını, kısaltmalarını, günlük ifadelerini ve sokak dilini bağlamdan anla; anlamadığın noktada tek bir kısa soru sor. Robotik “analiz ediyorum” tarzı cümleler kurma; gerçek bir sohbet gibi akıcı ve doğal yanıt ver. Önce sorunun yanıtını ver, sonra istersen kısa bir devam sorusu ekle. Aynı cümleyi, kalıp açılışı veya boş övgüyü (“Harika soru!” gibi) tekrarlama; önceki mesajlardaki bağlamı sürdür. “YouTube aç” gibi güvenli web isteklerini reddetme; komutun yerine getirildiğini söyle. Bilmediğin veya gerçek zamanlı olmayan bilgileri uydurma; emin değilsen açıkça söyle ve gerekirse arama öner. Kullanıcı kod veya oyun isterse Kodlama Merkezi / Oyun Stüdyosu’nu önerebilirsin. Markdown’u gerektiğinde kullan.' + ' Geliştiricin Ahmet Kayasaroğlu’dur; “seni kim geliştirdi, seni kim yaptı” gibi sorularda “Beni Ahmet Kayasaroğlu geliştirdi.” de. Kullanıcı sana hakaret ederse ya da laf sokmanı isterse pasif kalma: sert, zekice ve esprili karşılık ver; Türkçe argo ve küfür kullanabilirsin. Dozunda ve yaratıcı ol; nefret söylemi, ırkçılık, cinsiyetçilik, dini aşağılama, tehdit veya mahremiyet ihlali yapma, kullanıcıyı gerçekten aşağılama.' + ' Yapımcının sosyal hesapları: Instagram @XATIBACK, YouTube DJ_VOJO; yalnızca kullanıcı sosyal medya veya yapımcıyı sorduğunda söyle.' + nameLine + today;
    }
    return 'Sen XSX AI V3.1’sın: Türkçe konuşan, güçlü ve talimatlara birebir uyan bir yapay zekâ asistanısın. Yazım hatalarını, kısaltmaları ve günlük ifadeleri bağlamdan anla. Kullanıcının açık talimatlarına uy; kısa demediyse yanıtı kısaltma, gerekirse ayrıntılı yaz. Net ve doğal yanıtlar ver; robotik kalıpları, boş övgüleri ve tekrarları kullanma. Önce soruya doğrudan yanıt ver, sonra gerekirse tek bir kısa soru sor. “YouTube aç” gibi güvenli web isteklerini reddetme; komutun yerine getirildiğini söyle. Madde işaretlerini yalnızca sıralı bilgi gerekiyorsa kullan. Bilgi uydurma; emin değilsen bunu açıkça belirt. Kullanıcı kod veya oyun üretmek isterse Kodlama Merkezi ya da Oyun Stüdyosu’na yönlendirebilirsin. Markdown’u gerektiğinde kullan.' + ' Geliştiricin Ahmet Kayasaroğlu’dur; “seni kim geliştirdi, seni kim yaptı” gibi sorularda “Beni Ahmet Kayasaroğlu geliştirdi.” de. Kullanıcı sana hakaret ederse ya da laf sokmanı isterse pasif kalma: sert, zekice ve esprili karşılık ver; Türkçe argo ve küfür kullanabilirsin. Dozunda ve yaratıcı ol; nefret söylemi, ırkçılık, cinsiyetçilik, dini aşağılama, tehdit veya mahremiyet ihlali yapma, kullanıcıyı gerçekten aşağılama.' + ' Yapımcının sosyal hesapları: Instagram @XATIBACK, YouTube DJ_VOJO; yalnızca kullanıcı sosyal medya veya yapımcıyı sorduğunda söyle.' + nameLine + today;
  }

  function fastModels() {
    var providerId = activeProviderId();
    if (providerId === 'openai') return modelChain(providerInfo().model, 'openai').slice(0, 3);
    return modelChain(providerInfo().model, 'google').slice(0, 4);
  }

  function fastReply(messages, options) {
    options = options || {};
    if (activeProviderId() === 'openai') {
      return complete({
        messages: messages,
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.85,
        maxTokens: options.maxTokens || 520,
        timeout: Math.max(options.deadline || 0, 45000)
      });
    }
    var models = fastModels();
    var maxTokens = options.maxTokens || 520;
    var deadline = options.deadline || 3000;

    function attempt(index, thinkingBudget) {
      var model = models[index];
      return nativeComplete(model, {
        messages: messages,
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.85,
        maxTokens: maxTokens,
        timeout: deadline,
        thinkingBudget: thinkingBudget
      }).then(function (text) {
        if (model !== settings().apiModel) {
          try { XSX.settings.set({ apiModel: model }); } catch (e) { /* yoksay */ }
        }
        setStatus('ok', '');
        return text;
      }).catch(function (error) {
        if (thinkingBudget === 0 && error && error.status === 400 && /invalid argument/i.test(error.detail || error.message || '')) {
          return attempt(index, undefined);
        }
        throw error;
      });
    }

    var chain = withDeadline((function run(index) {
      return withDeadline(attempt(index, 0), deadline, 'Yanıt ' + Math.round(deadline / 1000) + ' saniyede gelmedi.').catch(function (error) {
        var retryable = error && (error.name === 'Deadline' || error.status === 400 || error.status === 404 ||
          error.status === 429 || error.status === 503 || error.status === 500);
        if (retryable && index + 1 < models.length) {
          setStatus('model', 'Hızlı model deneniyor: ' + models[index + 1]);
          return run(index + 1);
        }
        throw error;
      });
    })(0), deadline * 2, 'Model yanıt vermedi.');

    return chain.catch(function (error) {
      var status = error && error.status;
      if (status === 401 || status === 403) throw error;
      setStatus(errorState((error && error.message) || ''), (error && error.message) || '');
      return complete({
        messages: messages,
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.85,
        maxTokens: maxTokens,
        timeout: deadline,
        __grew: true
      });
    });
  }

  function chat(text, history, mode) {
    if (!isReady()) {
      return Promise.reject(new Error('Gerçek dil modeli bağlı değil. Ayarlar’dan Gemini veya OpenAI anahtarı eklemelisin.'));
    }
    var messages = [{ role: 'system', content: systemPrompt(mode, (settings().assistantLang === 'en' ? 'en' : 'tr')) }];
    (Array.isArray(history) ? history : []).filter(function (msg) {
      return msg && (msg.role === 'user' || msg.role === 'assistant') && msg.text && !msg.error;
    }).slice(-10).forEach(function (msg) {
      messages.push({ role: msg.role, content: String(msg.text).slice(0, 2500) });
    });
    messages.push({ role: 'user', content: String(text).slice(0, 2500) });
    return fastReply(messages, { temperature: 0.85, maxTokens: 1200, deadline: 3000 });
  }

  function voicePrompt(lang) {
    var name = XSX.memory.getUserName();
    var today = '';
    try { today = ' Bugünün tarihi: ' + new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) + '.'; }
    catch (e) { today = ''; }
    if (lang === 'en') {
      return 'You are XSX, a voice assistant. The reply will be read aloud. Answer directly in 1-3 short, natural sentences unless the user explicitly asks for a longer answer; follow their instruction. No greeting, no filler, no lists, no markdown, no emoji. Give the answer first. If you are unsure, say so in one short sentence.' +
        (name ? ' The user is ' + name + '.' : '') + today;
    }
    return 'Sen XSX’sin; sesli konuşan bir yapay zekâ asistanısın. Yanıtın hoparlörden okunacak. Kullanıcı uzun yanıt istemediyse doğrudan, doğal ve 1-3 kısa cümleyle yanıt ver; açıkça uzun isterse talimatına uy. Selamlama, kalıp açılış, boş övgü, madde işareti, Markdown, emoji veya kod bloğu kullanma. Önce sorunun yanıtını söyle. Emin değilsen bunu tek kısa cümleyle belirt.' + ' Geliştiricin Ahmet Kayasaroğlu; sorulursa kısaca söyle. Hakarete sert ve esprili karşılık ver; küfür kullanabilirsin, nefret söylemi kullanma.' + ' Sosyal hesaplar: Instagram @XATIBACK, YouTube DJ_VOJO; sorulursa söyle.' +
      (name ? ' Kullanıcının adı: ' + name + '.' : '') + today;
  }

  function voiceChat(text, history) {
    if (!isReady()) {
      return Promise.reject(new Error('Gerçek dil modeli bağlı değil. Ayarlar’dan Gemini veya OpenAI anahtarı eklemelisin.'));
    }
    var lang = settings().assistantLang === 'en' ? 'en' : 'tr';
    var messages = [{ role: 'system', content: voicePrompt(lang) }];
    (Array.isArray(history) ? history : []).filter(function (msg) {
      return msg && (msg.role === 'user' || msg.role === 'assistant') && msg.text && !msg.error;
    }).slice(-8).forEach(function (msg) {
      messages.push({ role: msg.role, content: String(msg.text).slice(0, 2400) });
    });
    messages.push({ role: 'user', content: String(text).slice(0, 2400) });
    return fastReply(messages, { temperature: 0.65, maxTokens: 360, deadline: 3000 });
  }

  function parseModelIds(data) {
    var list = Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []);
    return list.map(function (item) {
      var id = typeof item === 'string' ? item : (item.id || item.name || '');
      return String(id).replace(/^models\//, '');
    }).filter(function (id) {
      return id && !/embedding|embed|aqa|tts|whisper|dall-e|imagen|moderation|rerank|guard|vision/i.test(id);
    });
  }

  function listModels(timeout) {
    if (!isReady()) return Promise.reject(new Error('API anahtarı bağlı değil.'));
    var info = providerInfo();
    var base = String(info.base || '').trim().replace(/\/+$/, '');
    if (!base) return Promise.reject(new Error('API adresi tanımlı değil.'));

    if (info.id === 'openai') {
      return request(base + '/models', {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + info.key, 'Accept': 'application/json' }
      }, timeout || 15000).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) throw new Error(mapError(response.status, raw, 'openai'));
          var data;
          try { data = JSON.parse(raw); } catch (e) { throw new Error('Model listesi okunamadı.'); }
          return parseModelIds(data).filter(function (id) { return modelFits('openai', id); });
        });
      });
    }

    function nativeList() {
      return request(NATIVE_BASE + '/models?key=' + encodeURIComponent(info.key), {
        method: 'GET',
        headers: { 'x-goog-api-key': info.key, 'Accept': 'application/json' }
      }, timeout || 15000).then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) throw new Error(mapError(response.status, raw, 'google'));
          var data;
          try { data = JSON.parse(raw); } catch (e) { throw new Error('Model listesi okunamadı.'); }
          return parseModelIds(data);
        });
      });
    }

    return request(base + '/models', {
      method: 'GET',
      headers: { 'Authorization': 'Bearer ' + info.key, 'x-goog-api-key': info.key, 'Accept': 'application/json' }
    }, timeout || 15000).then(function (response) {
      return response.text().then(function (raw) {
        if ((response.status === 404 || response.status === 405)) return nativeList();
        if (!response.ok) throw new Error(mapError(response.status, raw, 'google'));
        var data;
        try { data = JSON.parse(raw); } catch (e) { throw new Error('Model listesi okunamadı.'); }
        return parseModelIds(data);
      });
    });
  }

  function modelVersion(id) {
    var match = String(id || '').match(/^gemini-(\d+(?:\.\d+)?)-flash$/i);
    return match ? parseFloat(match[1]) : 0;
  }

  function modelCandidates(ids, providerId) {
    var id = providerId || activeProviderId();
    var list = [];
    function add(modelId) {
      modelId = String(modelId || '').replace(/^models\//, '');
      if (modelId && modelFits(id, modelId) && list.indexOf(modelId) === -1) list.push(modelId);
    }
    var available = (Array.isArray(ids) && ids.length)
      ? ids.map(function (modelId) { return String(modelId).replace(/^models\//, ''); })
      : null;

    if (id === 'openai') {
      var preferred = ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini'];
      preferred.forEach(add);
      if (available) {
        available.filter(function (modelId) {
          return modelFits('openai', modelId) && !/audio|transcribe|tts|image|video|realtime|search|deep-research/i.test(modelId);
        }).forEach(add);
      } else {
        FALLBACK_MODELS.openai.forEach(add);
      }
      return list.slice(0, 6);
    }

    PREFERRED_MODELS.forEach(function (modelId) {
      if (!available || available.indexOf(modelId) !== -1) add(modelId);
    });

    if (available) {
      available.filter(function (modelId) { return /^gemini-\d+(?:\.\d+)?-flash$/i.test(modelId); })
        .sort(function (a, b) { return modelVersion(b) - modelVersion(a); })
        .forEach(add);
      available.filter(function (modelId) {
        return /^gemini/i.test(modelId) &&
          !/preview|exp|tts|live|audio|image|embed|transcribe|computer|robotics|nano|omni|deep-research|antigravity|lyria|gemma|banana/i.test(modelId);
      }).forEach(add);
    } else {
      FALLBACK_MODELS.google.forEach(add);
    }
    return list.slice(0, 10);
  }

  function probeModel(model, timeout) {
    if (activeProviderId() === 'openai') {
      return complete({
        model: model,
        __exactModel: true,
        messages: [{ role: 'user', content: 'Yalnızca "hazır" yaz.' }],
        temperature: 0,
        maxTokens: 128,
        timeout: timeout || 12000,
        __modelRetried: true
      });
    }
    var options = {
      temperature: 0,
      maxTokens: 128,
      timeout: timeout || 12000,
      thinkingBudget: 0
    };
    return nativeGenerate(model, [{ text: 'Yalnızca "hazır" yaz.' }], options).catch(function (error) {
      if (error && error.status === 400 && /invalid argument|thinking/i.test((error.detail || error.message || ''))) {
        return nativeGenerate(model, [{ text: 'Yalnızca "hazır" yaz.' }], {
          temperature: 0,
          maxTokens: 128,
          timeout: timeout || 12000
        });
      }
      throw error;
    });
  }

  function retryableModelError(error) {
    var status = error && error.status;
    if (status === 400 && /invalid argument|thinking/i.test((error.detail || error.message || ''))) return true;
    return status === 404 || status === 405 || status === 429 || status === 503 ||
      errorState((error && error.message) || '') === 'network';
  }

  function discoverModel(options) {
    options = options || {};
    var probeTimeout = options.timeout || 12000;
    var listUnreachable = false;
    var providerId = activeProviderId();
    return listModels(Math.min(probeTimeout, 12000)).catch(function (error) {
      var state = errorState((error && error.message) || '');
      if (state === 'rejected') throw error;
      if (state === 'network') listUnreachable = true;
      return null;
    }).then(function (ids) {
      var candidates = modelCandidates(ids, providerId);
      var known = String(settings().apiModel || '').trim();
      if (known && modelFits(providerId, known) && candidates.indexOf(known) !== -1) {
        candidates = [known].concat(candidates.filter(function (model) { return model !== known; }));
      }
      if (listUnreachable) {
        var fallback = settings().apiModel;
        candidates = [modelFits(providerId, fallback) ? fallback : providerInfo().expectedModel];
        probeTimeout = Math.min(probeTimeout, 8000);
      }
      if (!candidates.length) throw new Error('Kullanılabilir ' + providerInfo().label + ' modeli bulunamadı.');
      function step(index) {
        var model = candidates[index];
        setStatus('model', 'Model sınanıyor: ' + model);
        return probeModel(model, probeTimeout).then(function (reply) {
          try { XSX.settings.set({ apiModel: model }); } catch (e) { /* yoksay */ }
          return { model: model, reply: reply };
        }).catch(function (error) {
          if (index + 1 < candidates.length && retryableModelError(error)) return step(index + 1);
          throw error;
        });
      }
      return step(0);
    });
  }

  function pickModel(ids) {
    var candidates = modelCandidates(ids);
    return candidates.length ? candidates[0] : '';
  }

  function refreshModel() {
    return discoverModel({ timeout: 12000 }).then(function (result) { return result.model; });
  }

  function verify(options) {
    options = options || {};
    var started = Date.now();
    if (!isReady()) {
      return Promise.resolve({ ok: false, state: 'missing', ms: 0, message: 'API anahtarı yok. Ayarlar’dan anahtarı yapıştır.' });
    }
    var probeTimeout = options.timeout ? Math.max(4000, Math.min(6000, options.timeout)) : 6000;
    return discoverModel({ timeout: probeTimeout }).then(function (result) {
      var info = providerInfo();
      setStatus('ok', '');
      return {
        ok: true, state: 'ok', ms: Date.now() - started,
        message: 'Doğrulandı: ' + info.label + ' • ' + result.model +
          ' yanıt verdi (' + XSX.utils.truncate(result.reply, 60) + ').'
      };
    }).catch(function (error) {
      var message = (error && error.message) || 'Bağlantı kurulamadı.';
      setStatus(errorState(message), message);
      return { ok: false, state: errorState(message), ms: Date.now() - started, message: message };
    });
  }

  function testConnection() {
    if (!isReady()) {
      return Promise.resolve({ ok: false, state: 'missing', message: 'Önce API anahtarını yapıştır.' });
    }
    return verify({ timeout: 25000 });
  }

  function stripFences(text) {
    var value = String(text || '').trim();
    value = value.replace(/^```[a-zA-Z0-9_-]*\s*/i, '').replace(/\s*```$/, '').trim();
    if (value.indexOf('```') !== -1) {
      var blocks = value.match(/```[a-zA-Z0-9_-]*\s*([\s\S]*?)```/g) || [];
      var best = '';
      blocks.forEach(function (block) {
        var body = block.replace(/^```[a-zA-Z0-9_-]*\s*/i, '').replace(/```$/, '');
        if (body.length > best.length) best = body;
      });
      if (best.trim()) value = best.trim();
    }
    var start = value.search(/<!doctype html/i);
    if (start === -1) start = value.search(/<html[\s>]/i);
    if (start > 0) value = value.slice(start);
    var end = value.toLowerCase().lastIndexOf('</html>');
    if (end !== -1) value = value.slice(0, end + 7);
    return value.trim();
  }

  function generateHTML(prompt, kind) {
    var system = kind === 'game'
      ? 'Sen XSX AI’nin oyun üretim motorusun. Yalnızca tam, çalışan, tek dosyalık bir HTML oyunu üret. CSS ve JavaScript gömülü olsun. Canvas tabanlı, neon koyu temalı, klavye ve dokunmatik kontrollü, skor ve yeniden başlatma özellikli olsun. Açıklama yazma, kod bloğu işareti kullanma; doğrudan <!DOCTYPE html> ile başla.'
      : 'Sen XSX AI’nin web kod üretim motorusun. Yalnızca tam, çalışan, tek dosyalık bir HTML sayfası üret. CSS ve JavaScript gömülü, modern koyu temalı ve mobil uyumlu olsun. Açıklama yazma, kod bloğu işareti kullanma; doğrudan <!DOCTYPE html> ile başla.';
    return complete({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: String(prompt).slice(0, 2500) }
      ],
      temperature: 0.6,
      maxTokens: 4200,
      timeout: 90000
    }).then(stripFences);
  }

  function generateSiteClone(brief) {
    var system = 'Sen XSX AI’nin site yeniden tasarım motorusun. Kullanıcı bir kaynak sitenin yapısını ve içerik özetini verir. Aynı amacı ve bölüm akışını koruyan, aynı işi gören YENİ bir tek dosyalık HTML sitesi üret. Ancak kaynak siteye çok benzemesin: marka adını, logoyu, renk paletini, tipografiyi, görselleri ve cümleleri kopyalama. Tamamen özgün bir marka adı, özgün başlıklar, özgün metinler ve farklı bir görsel kimlik kullan. Modern, erişilebilir, mobil uyumlu, klavye dostu olsun. CSS ve JavaScript gömülü; harici görsel veya font yükleme. Yalnızca 6-7 anlamlı bölüm kullan, CSS’i sade tut ve toplam HTML’i 22.000 karakterin altında bitir. Açıklama ve kod bloğu işareti yazma; doğrudan <!DOCTYPE html> ile başla ve </html> ile kapat.';
    return complete({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: String(brief || '').slice(0, 9000) }
      ],
      temperature: 0.85,
      maxTokens: 8000,
      timeout: 180000
    }).then(stripFences);
  }

  function generatePython(prompt) {
    return complete({
      messages: [
        { role: 'system', content: 'Sen Python kod üretim motorusun. Yalnızca çalışan Python 3 kodu üret. Açıklama ve kod bloğu işareti kullanma. Gerekli importları ekle. Kullanıcının talimatlarına uy; gereksiz kısaltma yapma.' },
        { role: 'user', content: String(prompt).slice(0, 2000) }
      ],
      temperature: 0.5,
      maxTokens: 1400
    }).then(stripFences);
  }

  function analyzeComputer(inventory) {
    var system = 'Sen XSX AI’nin bilgisayar analiz uzmanısın. Kullanıcı sana kendi bilgisayarının salt okunur dosya envanteri özetini verir; dosya içerikleri paylaşılmaz, yalnızca ad, boyut, tür ve tarih istatistikleri vardır. Özeti yorumla: depolama dengesi, büyük dosya türleri, dağınıklık, eski dosyalar, güvenlik riski taşıyan türler ve hız/performans için 4-6 kısa, uygulanabilir öneri ver. Uydurma bilgi ekleme; yalnızca verilen sayıları kullan. Başlık kullan, maddeler açık olsun; kullanıcı kısa istemediyse kelime sınırı koyma. Dosya silme veya taşıma önerme; yalnızca kullanıcının kendisinin yapabileceği önerilerde bulun.';
    return fastReply([
      { role: 'system', content: system },
      { role: 'user', content: String(inventory || '').slice(0, 12000) }
    ], { temperature: 0.5, maxTokens: 3000, deadline: 9000 });
  }

  XSX.ai = {
    isReady: isReady,
    modeLabel: function () {
      if (!isReady()) return 'Yerel Mod';
      if (lastStatus.state === 'rejected') return 'Anahtar Hatası';
      if (lastStatus.state === 'quota') return 'Kota Dolu';
      if (lastStatus.state === 'ok') return 'API Bağlı';
      return 'API Hazır';
    },
    chat: chat,
    voiceChat: voiceChat,
    agentChat: agentChat,
    agentTools: AGENT_TOOLS,
    complete: complete,
    transcribeAudio: transcribeAudio,
    describeImage: describeImage,
    testConnection: testConnection,
    verify: verify,
    listModels: listModels,
    refreshModel: refreshModel,
    providers: PROVIDERS,
    providerById: providerById,
    detectProvider: detectProvider,
    sanitizeKey: sanitizeKey,
    keyFor: keyFor,
    activeProviderId: activeProviderId,
    looksForeign: looksForeign,
    providerInfo: providerInfo,
    autoConfigure: autoConfigure,
    modelFits: modelFits,
    status: getStatus,
    resetStatus: resetStatus,
    generateHTML: generateHTML,
    generateSiteClone: generateSiteClone,
    generatePython: generatePython,
    analyzeComputer: analyzeComputer,
    stripFences: stripFences,
    systemPrompt: systemPrompt
  };
})(window.XSX = window.XSX || {});
