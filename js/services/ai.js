/* XSX AI — dil modeli API istemcisi (Gemini sadece) */
(function (XSX) {
  'use strict';

  function settings() { return XSX.settings || {}; }

  var PROVIDERS = {
    google: {
      id: 'google',
      label: 'Google AI Studio',
      short: 'Gemini',
      base: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-3.6-flash',
      example: 'AIza… veya AQ.…',
      pattern: /^(AIza[0-9A-Za-z_-]{8,}|AQ\.[A-Za-z0-9._-]{10,})$/
    }
    // openai removed — Tek gemini destekli
  };

  var FALLBACK_MODELS = {
    google: ['gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest']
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
    if (PROVIDERS.google.pattern.test(k) || /^AQ\.[A-Za-z0-9._-]{10,}$/.test(k)) return 'google';
    return k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k) ? 'google' : null;
  }

  function providerById(id) { return PROVIDERS[id] || null; }

  function modelFits(providerId, model) {
    model = String(model || '').trim();
    if (!model) return false;
    if (providerId === 'google') return /^gemini[-_.]/i.test(model);
    return false;
  }

  function keyFor(providerId, source) {
    var s = source || settings();
    var key = providerId === 'google' ? s.geminiApiKey : '';
    if (key == null && providerId === 'google') key = s.apiKey;
    return sanitizeKey(key);
  }

  function providerInfo(source) {
    var s = source || settings();
    var id = s.apiProvider;
    if (id !== 'google' && id !== 'auto') id = 'google';
    if (id === 'auto') id = keyFor('google', s) ? 'google' : 'google';
    var p = PROVIDERS.google;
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
    var p = PROVIDERS.google;
    return { apiProvider: id, apiBase: p.base, apiModel: p.model };
  }

  function isReady() {
    var info = providerInfo();
    return !!(info.key && info.base && detectProvider(info.key) === info.id);
  }

  function request(url, options, timeout) {
    return fetch(url, options);
  }

  function endpoint() {
    var base = String(providerInfo().base || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('API adresi tanımlı değil.');
    if (!/^https?:\/\//i.test(base)) throw new Error('API adresi http:// veya https:// ile başlamalı.');
    return base + '/models/' + (providerInfo().model || 'gemini-3.6-flash') + ':generateContent?key=' + encodeURIComponent(providerInfo().key || '');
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

  function mapError(raw) {
    var detail = extractDetail(raw);
    var suffix = detail ? ' (' + detail + ')' : '';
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
    if (/valid api key|api key not valid|api_key_invalid|invalid api key|incorrect api key|credential|unauthenticated|permission|expired|API_KEY/i.test(detail || String(raw || ''))) {
      return 'API anahtarı Google AI Studio tarafından reddedildi' + suffix + '. Google AI Studio’dan yeni bir anahtar oluşturup tekrar yapıştır.';
    }
    if (/insufficient_quota|exceeded your current quota/i.test(detail) || status === 429) {
      return 'Google AI Studio kota veya ücret limiti doldu' + suffix + '. Başka bir model otomatik denenecek; tümü dolduysa Google faturalandırma ayarını kontrol et.';
    }
    if (status === 401 || status === 403) return 'API anahtarı reddedildi' + suffix + '. Anahtarın Google AI Studio üzerinden alındığından emin ol.';
    if (status === 404) {
      if (/no longer available|not available to new users|has been retired|decommissioned/i.test(detail)) {
        return 'Bu Gemini modeli yeni kullanıcılara kapatılmış. Güncel model otomatik seçilecek.' + suffix;
      }
      return 'Gemini modeli bulunamadı; güncel model otomatik denenecek.' + suffix;
    }
    if (status === 400) return 'Google AI Studio isteği reddetti' + suffix + '.';
    if (status >= 500) return 'Google AI Studio sunucusu şu anda yanıt veremiyor. Daha sonra tekrar dene.';
    return 'API isteği başarısız oldu (HTTP ' + (raw.status || '') + ')' + suffix + '.';
  }

  function errorState(message) {
    var text = String(message || '');
    if (/anahtar.*(reddedildi|geçersiz)|geçersiz.*anahtar/i.test(text)) return 'rejected';
    if (/kota|istek sınırı|429/i.test(text)) return 'quota';
    if (/model.*(bulunamadı|kapatılmış|aranıyor|denenecek)|404/i.test(text)) return 'model';
    if (/zaman aşımı|ulaşılamadı|bağlantı|CORS|ağ/i.text) return 'network';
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
          var error = new Error(mapError(raw));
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
          var error = new Error(mapError(raw));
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

  function agentRules(lang) {
    if (lang === 'en') {
      return '\n\nFULL ACCESS: You control this Windows computer through tools. Actually perform the requested work (list, read, write, search files, run commands, open apps) instead of only describing it. Use the user\'s real paths; ~ is the home folder. Follow explicit user instructions exactly, including requested length and format; do not impose your own limits. Call the tools you need, then answer in Turkish or English matching the conversation. Report exact paths and command output. If a tool fails, state the real error; never invent results. Destructive actions trigger a confirmation dialog. Do not run a tool when the request is only a question.';
    }
    return '\n\nTAM ERİŞİM: Bu Windows bilgisayarı araçlarla gerçekten yönetebilirsin. İstenen işi yalnızca anlatmakla kalma; gerçekten yap (klasör listele, dosya oku/yaz, ara, komut çalıştır, uygulama aç). Gerçek yolları kullan; ~ ev klasörüdür. Kullanıcının açık talimatına birebir uy; uzunluk veya biçim sınırı koymadan işi tamamla. Gereken araçları çağır, sonra net Turkish cevap ver. Kullandığın yolu ve komut çıktığını olduğu gibi bildir. Araç hata verirse gerçek hatayı söyle; sonuç uydurma. Silme gibi yıkıcı işlemlerde kullanıcıdan onay istenir. Soru sadece bilgi istiyorsa araç çağırma.';
  }

  function agentModels() {
    var providerId = activeProviderId();
    return modelChain(providerInfo().model, 'google').slice(0, 3);
  }

  function nativeToolRound(model, contents, options) {
    options = options || {};
    var key = keyFor('google');
    var url = NATIVE_BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    var payload = {
      contents: contents,
      generationConfig: {
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.3,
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
    }, options.timeout || 30000).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) {
          var detail = extractDetail(raw);
          var error = new Error(mapError(raw));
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
    });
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

  function geminiToolRound(model, contents, options) {
    var payload = {
      contents: contents,
      generationConfig: {
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.3,
        maxOutputTokens: options.maxTokens || DEFAULT_MAX_TOKENS
      }
    };
    if (options.system) payload.systemInstruction = { parts: [{ text: String(options.system) }] };
    if (typeof options.thinkingBudget === 'number' && /^gemini-3/i.test(model)) {
      payload.generationConfig.thinkingConfig = { thinkingBudget: options.thinkingBudget };
    }

    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + (keyFor('google') || '');
    return request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }, options.timeout || 30000).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) {
          var detail = extractDetail(raw);
          var error = new Error(mapError(raw));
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
    });
  }

  function agentChat(text, history, mode, handlers) {
    handlers = handlers || {};
    if (!isReady()) {
      return Promise.reject(new Error('Gemini anahtarı gerekli.'));
    }
    if (!XSX.agent || !XSX.agent.available()) {
      return Promise.reject(new Error('AI araçları yalnızca masaüstü uygulamasında çalışır.'));
    }
    var s = settings();
    if (s.fullAccess === false || s.faAi === false) {
      return Promise.reject(new Error('AI araçları kapalı. Ayarlar > Tam erişim bölümünden aç.'));
    }
    var lang = s.assistantLang === 'en' ? 'en' : 'tr';
    var system = systemPrompt(mode, lang) + agentRules(lang);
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
      var model = models[index];
      return geminiToolRound(model, contents, {
        system: system, timeout: 9000, maxTokens: 700, thinkingBudget: 0, temperature: 0.3
      }).then(function (result) {
        usedModel = models[index];
        if (!result.calls.length) {
          if (model !== settings().apiModel) XSX.settings.set({ apiModel: model });
          setStatus('ok', '');
          return { text: result.text, actions: actions, model: model };
        }
        if (rounds >= 4) return { text: result.text || 'Araç kullanım sınırına ulaştım; işlemi küçük parcala tekrar dene.', actions: actions, model: model };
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
              messages.push({ functionResponse: { name: call.name, response: toolResult } });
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
        if (retryable && index + 1 < models.length) setStatus('model', 'Ajan için yedek model deneniyor: ' + models[index + 1]);
        return attempt(index + 1);
      });
    }

    return withDeadline(attempt(0), 30000, 'Ajan işlemi 30 saniyede tamamlanmadı.').catch(function (error) {
      setStatus(errorState((error && error.message) || ''), (error && error.message) || '');
      throw error;
    });
  }

  function generateFromParts(parts, options) {
    if (!isReady()) {
      return Promise.reject(new Error('Bu özellik için Gemini anahtarı gerekli.'));
    }
    var models = modelChain(providerInfo().model, providerInfo().id);
    function attempt(index) {
      return geminiToolRound(models[index], parts, {
        temperature: 0, maxTokens: 700, timeout: 60000, thinkingBudget: 0
      }).catch(function (error) {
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
    var lang = (settings().assistantLang === 'en') ? 'İngilizce' : 'Türkçe';
    return generateFromParts([
      { text: 'Bu ses kaydını olduğu gibi yazıya dök. Yalnızca duyduğun ' + lang + ' metni yaz; açıklama, etiket, tırnak veya çeviri ekleme. Konuşma yoksa boş yanıt ver.' },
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
      return Promise.reject(new Error('Bu özellik için Gemini anahtarı gerekli.'));
    }

    var info = providerInfo();
    var providerId = info.id;
    var apiKey = info.key;
    var url;
    try { url = endpoint(); }
    catch (e) { return Promise.reject(e); }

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
            var error = new Error(mapError(raw));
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
      return 'You are XSX AI, a helpful Turkish-speaking AI assistant. Today is ' + new Date().toLocaleDateString('en-US') + '. ' + nameLine + ' Assist the user in Turkish or English. Follow instructions exactly. Use tools when needed. Report results faithfully.';
    }
    return 'XSY SA'nın kullanıcısı için faydalı bir yapay zeka asistanısın. Bugünün tarihi: ' + new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) + '. ' + nameLine + ' Kullanıcıya Türkçe veya İngilizce yardımcı ol. Talimatları birebir uygula. Araç gerektiğinde kullan. Sonuçları güvenilirlikle raporla.';
  }

  window.XSXS = {
    init: function() {
      var s = settings();
      if (s.googleApiKey) $('xsx-helper-key').value = s.googleApiKey;
    },
    generate: function(key, model, prompt) {
      return geminiToolRound(model, [{ role: 'user', parts: [{ text: prompt }] }]);
    },
    hasKey: function() {
      return !!$('xsx-helper-key').value;
    },
    hasGoogleKey: function() {
      return !!$('xsx-helper-key').value && GEMINI_KEY_PATTERN.test($('xsx-helper-key').value);
    },
    complete: function() { return true; }
  };
})();