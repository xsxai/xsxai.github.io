/* XSX AI sürüm motoru — 1.0 → 3.0 web sürümlerinin ortak Gemini / OpenAI çekirdeği */
(function () {
  'use strict';

  var SETTINGS_KEY = 'xsx.settings.v1';
  var MODEL_MEMO_KEY = 'xsx.surum.models.v1';
  var BASE = 'https://generativelanguage.googleapis.com/v1beta';
  var OPENAI_BASE = 'https://api.openai.com/v1';
  var GEMINI_KEY_PATTERN = /^(AIza[0-9A-Za-z_-]{20,}|AQ\.[A-Za-z0-9._-]{10,})$/;
  var OPENAI_KEY_PATTERN = /^sk-(?:proj-)?[A-Za-z0-9_-]{8,}$/;
  var PROVIDERS = {
    google: { id: 'google', label: 'Gemini', short: 'Gemini', base: BASE, model: 'gemini-3.6-flash' },
    openai: { id: 'openai', label: 'OpenAI', short: 'OpenAI', base: OPENAI_BASE, model: 'gpt-6.2-astra' }
  };

  var TIERS = {
    google: {
      v10: ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3-flash-preview'],
      v20: ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3-flash-preview'],
      v21: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview'],
      v22: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-flash-lite-latest'],
      v23: ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
      v30: ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-3.1-flash-lite']
    },
    openai: {
      v10: ['gpt-4.1-mini', 'gpt-4o-mini'],
      v20: ['gpt-4.1-mini', 'gpt-4o-mini'],
      v21: ['gpt-4.1-mini', 'gpt-4o-mini'],
      v22: ['gpt-4.1-mini', 'gpt-4o-mini'],
      v23: ['gpt-4.1-mini', 'gpt-4o-mini'],
      v30: ['gpt-6.2-astra', 'gpt-5.4', 'gpt-4.1-mini', 'gpt-4o-mini']
    }
  };

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  function cleanKey(raw) {
    var key = String(raw == null ? '' : raw).trim();
    key = key.replace(/^["'`]+|["'`]+$/g, '').replace(/^bearer\s+/i, '');
    var q = key.match(/[?&]key=([^&\s]+)/i);
    if (q) key = q[1];
    return key.replace(/[\s\u200b\u200c\u200d\ufeff]+/g, '');
  }

  function settings() {
    var s = readJSON(SETTINGS_KEY, {}) || {};
    if (s.apiKey && s.apiKeyMigrated !== true) {
      var id = detectProvider(s.apiKey);
      if (id) s[id === 'openai' ? 'openaiApiKey' : 'geminiApiKey'] = cleanKey(s.apiKey);
      delete s.apiKey;
      s.apiKeyMigrated = true;
      if (!s.apiProvider && id) s.apiProvider = id;
      writeJSON(SETTINGS_KEY, s);
    }
    return s;
  }

  function detectProvider(raw) {
    var key = cleanKey(raw);
    if (OPENAI_KEY_PATTERN.test(key)) return 'openai';
    if (GEMINI_KEY_PATTERN.test(key)) return 'google';
    return '';
  }

  function keyFor(providerId) {
    var s = settings();
    var key = cleanKey(providerId === 'openai' ? s.openaiApiKey : s.geminiApiKey);
    return detectProvider(key) === (providerId === 'openai' ? 'openai' : 'google') ? key : '';
  }

  function activeProviderId() {
    var s = settings();
    if (s.apiProvider === 'google' || s.apiProvider === 'openai') return keyFor(s.apiProvider) ? s.apiProvider : '';
    return keyFor('openai') ? 'openai' : keyFor('google') ? 'google' : '';
  }

  function providerPreference() {
    var value = settings().apiProvider;
    return value === 'google' || value === 'openai' ? value : 'auto';
  }

  function providerInfo() {
    return PROVIDERS[activeProviderId() || 'google'];
  }

  function getKey() { return keyFor(activeProviderId()); }

  function saveKey(raw, requestedProvider) {
    var key = cleanKey(raw);
    if (!key) return { ok: false, error: 'Anahtar boş.' };
    var id = requestedProvider === 'google' || requestedProvider === 'openai' ? requestedProvider : detectProvider(key);
    if (!id) return { ok: false, error: 'Anahtar biçimi tanınmadı. Gemini anahtarı AIza… / AQ.…, OpenAI anahtarı sk-… ile başlar.' };
    var pattern = id === 'openai' ? OPENAI_KEY_PATTERN : GEMINI_KEY_PATTERN;
    if (!pattern.test(key)) return { ok: false, error: id === 'openai' ? 'Bu alan bir OpenAI anahtarı bekliyor (sk-… / sk-proj-…).' : 'Bu alan bir Gemini anahtarı bekliyor (AIza… / AQ.…).' };
    var s = settings();
    s[id === 'openai' ? 'openaiApiKey' : 'geminiApiKey'] = key;
    s.apiProvider = id;
    s.apiKeyMigrated = true;
    delete s.apiKey;
    s.apiModel = PROVIDERS[id].model;
    s[id === 'openai' ? 'openaiApiModel' : 'googleApiModel'] = PROVIDERS[id].model;
    if (!writeJSON(SETTINGS_KEY, s)) return { ok: false, error: 'Tarayıcı depolaması kullanılamıyor (gizli mod olabilir).' };
    return { ok: true, provider: id };
  }

  function saveProvider(providerId) {
    if (providerId !== 'auto' && providerId !== 'google' && providerId !== 'openai') return { ok: false, error: 'Sağlayıcı seçimi geçersiz.' };
    if (providerId !== 'auto' && !keyFor(providerId)) return { ok: false, error: PROVIDERS[providerId].label + ' anahtarı kayıtlı değil.' };
    var s = settings();
    s.apiProvider = providerId;
    s.apiKeyMigrated = true;
    delete s.apiKey;
    if (providerId !== 'auto') {
      s.apiModel = s[providerId === 'openai' ? 'openaiApiModel' : 'googleApiModel'] || PROVIDERS[providerId].model;
    }
    if (!writeJSON(SETTINGS_KEY, s)) return { ok: false, error: 'Tarayıcı depolaması kullanılamıyor.' };
    return { ok: true };
  }

  function removeKey(providerId) {
    if (providerId !== 'google' && providerId !== 'openai') return { ok: false, error: 'Sağlayıcı geçersiz.' };
    var s = settings();
    delete s[providerId === 'openai' ? 'openaiApiKey' : 'geminiApiKey'];
    if (activeProviderId() === providerId) s.apiProvider = 'auto';
    if (!writeJSON(SETTINGS_KEY, s)) return { ok: false, error: 'Tarayıcı depolaması kullanılamıyor.' };
    return { ok: true };
  }

  function savedModel(providerId) {
    var s = settings();
    var value = s[providerId === 'openai' ? 'openaiApiModel' : 'googleApiModel'] || s.apiModel || '';
    var prefix = providerId === 'openai' ? /^(gpt-|o[1-9])/i : /^gemini[-_.]/i;
    return prefix.test(String(value)) ? String(value).slice(0, 120) : '';
  }

  function rememberModel(tier, model, providerId) {
    var memo = readJSON(MODEL_MEMO_KEY, {}) || {};
    var key = (providerId || activeProviderId()) + ':' + tier;
    if (memo[key] === model) return;
    memo[key] = model;
    writeJSON(MODEL_MEMO_KEY, memo);
  }

  function chainFor(tier) {
    var providerId = activeProviderId() || 'google';
    var memo = readJSON(MODEL_MEMO_KEY, {}) || {};
    var list = [];
    function add(m) { if (m && list.indexOf(m) === -1) list.push(m); }
    add(memo[providerId + ':' + tier]);
    ((TIERS[providerId] || {})[tier] || TIERS[providerId].v30).forEach(add);
    add(savedModel(providerId));
    return list;
  }

  function detailOf(raw) {
    try {
      var parsed = JSON.parse(raw);
      var err = Array.isArray(parsed) ? (parsed[0] && parsed[0].error) : parsed.error;
      return String((err && (err.message || err.status)) || '').slice(0, 260);
    } catch (e) {
      return String(raw || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260);
    }
  }

  function messageFor(status, detail, providerId) {
    var d = detail || '';
    if (providerId === 'openai') {
      if (status === 401 || /invalid api key|incorrect api key|authentication/i.test(d)) return 'OpenAI anahtarı reddetti. Platformdan geçerli bir anahtar oluşturup tekrar gir.';
      if (status === 403 || /permission|not allowed|access denied/i.test(d)) return 'Bu OpenAI anahtarı istenen modele erişemiyor. Kota ve model erişimini kontrol et.';
      if (status === 429 || /insufficient_quota|rate limit/i.test(d)) return 'OpenAI kotası doldu ya da bu anahtarda ücretlendirme/bakiye yok. Platformdaki kota ve faturalandırmayı kontrol et.';
      if (status === 404 || /model_not_found|does not exist/i.test(d)) return 'OpenAI modeli bulunamadı. Anahtarının erişim verdiği bir model deneniyor.';
      if (status >= 500) return 'OpenAI sunucusu şu an yanıt vermiyor. Biraz sonra tekrar dene.';
      if (status === 400) return 'OpenAI isteği reddetti' + (d ? ' (' + d + ')' : '') + '.';
      return 'İstek başarısız oldu (HTTP ' + status + ').';
    }
    if (/SERVICE_DISABLED|has not been used in project|API is not enabled/i.test(d)) return 'Gemini API bu Google projesinde etkin değil. AI Studio’da yeni anahtar oluştur.';
    if (/referer|referrer/i.test(d)) return 'Anahtarın site kısıtlaması bu sayfayı engelliyor. AI Studio’da kısıtlamasız anahtar oluştur.';
    if (/location is not supported|not available in your (country|region)/i.test(d)) return 'Bulunduğun bölge Gemini API için desteklenmiyor.';
    if (status === 401 || status === 403 || /api key not valid|API_KEY_INVALID|invalid api key/i.test(d)) return 'Google anahtarı reddetti. AI Studio’dan yeni bir anahtar oluşturup tekrar gir.';
    if (status === 429) return 'Gemini ücretsiz kotası doldu (denenen bütün modellerde). Kota yenilenince tekrar dene.';
    if (status === 404) return 'Gemini modeli bulunamadı.';
    if (status >= 500) return 'Gemini sunucusu şu an yanıt vermiyor. Biraz sonra tekrar dene.';
    if (status === 400) return 'Google isteği reddetti' + (d ? ' (' + d + ')' : '') + '.';
    return 'İstek başarısız oldu (HTTP ' + status + ').';
  }

  function httpError(status, raw, providerId) {
    var detail = detailOf(raw);
    var error = new Error(messageFor(status, detail, providerId || activeProviderId()));
    error.status = status;
    error.detail = detail;
    return error;
  }

  function textOf(data) {
    var c = data && data.candidates && data.candidates[0];
    var parts = (c && c.content && c.content.parts) || [];
    return parts.map(function (p) { return p && p.text && !p.thought ? p.text : ''; }).join('');
  }

  function emptyError(data) {
    var c = data && data.candidates && data.candidates[0];
    var block = data && data.promptFeedback && data.promptFeedback.blockReason;
    var finish = c && c.finishReason;
    var error = new Error(block ? 'Yanıt güvenlik filtresine takıldı (' + block + ').'
      : finish === 'MAX_TOKENS' ? 'Yanıt bu sürümün token sınırına takıldı.'
      : finish === 'SAFETY' ? 'Yanıt güvenlik filtresine takıldı.'
      : 'Model boş yanıt döndürdü.');
    error.status = 0;
    error.empty = true;
    return error;
  }

  function payloadFor(opts, model, withThinking) {
    var payload = {
      contents: opts.contents,
      generationConfig: {
        temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.7,
        maxOutputTokens: opts.maxTokens || 800
      }
    };
    if (opts.system) payload.systemInstruction = { parts: [{ text: String(opts.system) }] };
    if (withThinking && /^gemini-3/i.test(model)) payload.generationConfig.thinkingConfig = { thinkingBudget: 0 };
    if (opts.search) payload.tools = [{ google_search: {} }];
    if (opts.json) payload.generationConfig.responseMimeType = 'application/json';
    return payload;
  }

  function collectSources(data, into) {
    var c = data && data.candidates && data.candidates[0];
    var meta = c && c.groundingMetadata;
    if (!meta) return;
    (meta.groundingChunks || []).forEach(function (chunk) {
      var web = chunk && chunk.web;
      if (!web || !/^https:\/\//i.test(String(web.uri || ''))) return;
      if (into.some(function (s) { return s.uri === web.uri; })) return;
      into.push({ uri: String(web.uri), title: String(web.title || web.uri).slice(0, 120) });
    });
  }

  function openAIInput(contents) {
    if (typeof contents === 'string') return contents;
    return (contents || []).map(function (item) {
      var role = item.role === 'model' || item.role === 'assistant' ? 'assistant' : 'user';
      var source = item.content || item.parts || item.text || '';
      var content;
      if (typeof source === 'string') {
        content = [{ type: role === 'assistant' ? 'output_text' : 'input_text', text: source }];
      } else {
        content = source.map(function (part) {
          if (typeof part === 'string') return { type: role === 'assistant' ? 'output_text' : 'input_text', text: part };
          if (part && part.text != null) return { type: role === 'assistant' ? 'output_text' : 'input_text', text: String(part.text) };
          var inline = part && (part.inlineData || part.inline_data);
          var mime = inline && (inline.mimeType || inline.mime_type);
          if (inline && inline.data && /^image\//i.test(String(mime))) {
            return { type: 'input_image', image_url: 'data:' + mime + ';base64,' + inline.data };
          }
          if (inline && inline.data && /^application\/pdf$/i.test(String(mime))) {
            return { type: 'input_file', filename: part.name || 'ek.pdf', file_data: 'data:application/pdf;base64,' + inline.data };
          }
          return { type: role === 'assistant' ? 'output_text' : 'input_text', text: '' };
        }).filter(function (part) { return part.text !== '' || part.type !== 'output_text' && part.type !== 'input_text'; });
      }
      return { role: role, content: content };
    });
  }

  function openAIPayload(model, opts) {
    var payload = {
      model: model,
      input: openAIInput(opts.contents),
      max_output_tokens: Math.max(16, opts.maxTokens || 800),
      stream: !!opts.onText,
      store: false
    };
    if (opts.system) payload.instructions = String(opts.system);
    var reasoning = /^(gpt-5|gpt-6|o[1-9])/i.test(model);
    if (!reasoning && typeof opts.temperature === 'number') payload.temperature = opts.temperature;
    if (opts.think && reasoning) payload.reasoning = { effort: 'high' };
    if (opts.search) {
      payload.tools = [{ type: 'web_search', search_context_size: 'medium' }];
      payload.tool_choice = 'required';
      payload.include = ['web_search_call.action.sources'];
    }
    return payload;
  }

  function openAIText(data) {
    var out = data && data.output;
    if (!Array.isArray(out)) return '';
    return out.filter(function (item) { return item && item.type === 'message'; }).map(function (item) {
      return (item.content || []).map(function (part) {
        return part && (part.type === 'output_text' || part.type === 'text') ? String(part.text || '') : '';
      }).join('');
    }).join('');
  }

  function collectOpenAISources(data, into) {
    function add(url, title) {
      var uri = String(url || '');
      if (!/^https:\/\//i.test(uri) || into.some(function (s) { return s.uri === uri; })) return;
      into.push({ uri: uri, title: String(title || uri).slice(0, 120) });
    }
    var output = data && data.output;
    if (!Array.isArray(output)) return;
    output.forEach(function (item) {
      if (!item) return;
      if (item.type === 'message') {
        (item.content || []).forEach(function (part) {
          (part && part.annotations || []).forEach(function (a) {
            if (a && a.type === 'url_citation') add(a.url, a.title);
          });
        });
      }
      if (item.type === 'web_search_call' && item.action && Array.isArray(item.action.sources)) {
        item.action.sources.forEach(function (source) { if (source) add(source.url, source.title); });
      }
    });
  }

  async function onceOpenAI(model, opts, signal) {
    var response = await fetch(OPENAI_BASE + '/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + keyFor('openai') },
      body: JSON.stringify(openAIPayload(model, opts)),
      signal: signal
    });
    if (!response.ok) throw httpError(response.status, await response.text(), 'openai');
    var sources = [];
    if (!opts.onText) {
      var data;
      try { data = JSON.parse(await response.text()); } catch (e) { throw new Error('OpenAI yanıtı okunamadı.'); }
      if (data.status === 'failed') throw httpError(500, JSON.stringify(data.error || {}), 'openai');
      var text = openAIText(data).trim();
      if (!text) {
        var err = new Error(data.error ? messageFor(500, detailOf(JSON.stringify(data.error)), 'openai') : 'OpenAI boş yanıt döndürdü.');
        err.empty = true;
        throw err;
      }
      collectOpenAISources(data, sources);
      return { text: text, sources: sources };
    }

    if (!response.body) throw new Error('OpenAI akış yanıtı okunamadı.');
    var reader = response.body.getReader();
    var decoder = new TextDecoder();
    var buffer = '';
    var full = '';
    var lastData = null;
    function handle(line) {
      line = line.replace(/\r$/, '');
      if (line.indexOf('data:') !== 0) return;
      var body = line.slice(5).trim();
      if (!body || body === '[DONE]') return;
      var event;
      try { event = JSON.parse(body); } catch (e) { return; }
      if (event.type === 'error') throw httpError(event.code || 500, JSON.stringify(event.error || event), 'openai');
      if (event.type === 'response.output_text.delta' && typeof event.delta === 'string') {
        full += event.delta;
        if (event.delta) opts.onText(full, event.delta);
      } else if (event.type === 'response.completed') {
        lastData = event.response;
        collectOpenAISources(lastData, sources);
      } else if (event.type === 'response.failed') {
        throw httpError(500, JSON.stringify((event.response && event.response.error) || event.error || {}), 'openai');
      } else if (event.type === 'response.incomplete') {
        var incomplete = new Error('OpenAI yanıtı token ya da süre sınırında kesildi.');
        incomplete.status = 0;
        throw incomplete;
      }
    }
    try {
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        var idx;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          handle(buffer.slice(0, idx));
          buffer = buffer.slice(idx + 1);
        }
      }
      buffer += decoder.decode();
      if (buffer) handle(buffer);
    } catch (error) {
      if (full) error.partial = full;
      throw error;
    }
    if (!full.trim() && lastData) full = openAIText(lastData);
    if (!full.trim()) {
      var empty = new Error('OpenAI boş yanıt döndürdü.');
      empty.empty = true;
      throw empty;
    }
    return { text: full, sources: sources };
  }

  async function once(model, opts, withThinking, signal) {
    var key = keyFor('google');
    var url = BASE + '/models/' + encodeURIComponent(model) + (opts.onText ? ':streamGenerateContent?alt=sse' : ':generateContent');
    var response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payloadFor(opts, model, withThinking)),
      signal: signal
    });
    if (!response.ok) throw httpError(response.status, await response.text());
    var sources = [];

    if (!opts.onText) {
      var raw = await response.text();
      var data;
      try { data = JSON.parse(raw); } catch (e) { throw new Error('Gemini yanıtı okunamadı.'); }
      var text = textOf(data);
      if (!text.trim()) throw emptyError(data);
      collectSources(data, sources);
      return { text: text.trim(), sources: sources };
    }

    var reader = response.body.getReader();
    var decoder = new TextDecoder();
    var buffer = '';
    var full = '';
    var last = null;
    function handle(line) {
      line = line.replace(/\r$/, '');
      if (line.indexOf('data:') !== 0) return;
      var body = line.slice(5).trim();
      if (!body || body === '[DONE]') return;
      var chunk;
      try { chunk = JSON.parse(body); } catch (e) { return; }
      if (chunk.error) throw httpError(chunk.error.code || 500, body);
      last = chunk;
      collectSources(chunk, sources);
      var piece = textOf(chunk);
      if (piece) {
        full += piece;
        opts.onText(full, piece);
      }
    }
    try {
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        var idx;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          handle(buffer.slice(0, idx));
          buffer = buffer.slice(idx + 1);
        }
      }
      buffer += decoder.decode();
      if (buffer) handle(buffer);
    } catch (error) {
      if (full) error.partial = full;
      throw error;
    }
    if (!full.trim()) throw emptyError(last);
    return { text: full, sources: sources };
  }

  function retryable(error) {
    if (!error || error.partial) return false;
    if (error.name === 'Deadline' || error.empty) return true;
    var s = error.status;
    if (s === 404 || s === 429 || s >= 500) return true;
    return s === 400 && /model|not found|not supported|unsupported/i.test(error.detail || '');
  }

  /* opts: tier, system, contents, temperature, maxTokens, think (bool), search, onText, onModel, signal, timeout */
  async function generate(opts) {
    var providerId = activeProviderId();
    if (!providerId || !getKey()) {
      var none = new Error('AI anahtarı yok. Önce Gemini veya OpenAI anahtarını gir.');
      none.noKey = true;
      throw none;
    }
    var tier = opts.tier || 'v30';
    var chain = chainFor(tier);
    var started = Date.now();
    var lastError = null;
    for (var i = 0; i < chain.length; i++) {
      var model = chain[i];
      if (opts.onModel) opts.onModel(model, i);
      var controller = new AbortController();
      var onAbort = function () { controller.abort(); };
      if (opts.signal) {
        if (opts.signal.aborted) controller.abort();
        else opts.signal.addEventListener('abort', onAbort);
      }
      var timedOut = false;
      var timer = setTimeout(function () { timedOut = true; controller.abort(); }, opts.timeout || (opts.onText ? 90000 : 45000));
      try {
        var out;
        if (providerId === 'openai') {
          out = await onceOpenAI(model, opts, controller.signal);
        } else {
          try {
            out = await once(model, opts, !opts.think, controller.signal);
          } catch (first) {
            if (!opts.think && first && first.status === 400 && !first.partial && /thinking|invalid argument/i.test(first.detail || '')) {
              out = await once(model, opts, false, controller.signal);
            } else {
              throw first;
            }
          }
        }
        rememberModel(tier, model, providerId);
        return { text: out.text, sources: out.sources, model: model, provider: providerId, ms: Date.now() - started };
      } catch (error) {
        if (opts.signal && opts.signal.aborted) {
          var stop = new Error('Durduruldu.');
          stop.aborted = true;
          stop.partial = error && error.partial;
          throw stop;
        }
        if (timedOut && !(error && error.partial)) {
          error = new Error('Model zamanında yanıt vermedi.');
          error.name = 'Deadline';
        }
        if (error && error.name === 'TypeError' && !error.status) {
          error = new Error(PROVIDERS[providerId].label + '’ye ulaşılamadı. İnternet bağlantını kontrol et.');
          error.network = true;
        }
        lastError = error;
        if (!retryable(error)) throw error;
      } finally {
        clearTimeout(timer);
        if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
      }
    }
    throw lastError || new Error('Hiçbir ' + PROVIDERS[providerId].label + ' modeli yanıt vermedi.');
  }

  /* ---------- görsel üretimi ---------- */

  var IMAGE_MODELS = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview'];

  function imageOf(data) {
    var c = data && data.candidates && data.candidates[0];
    var parts = (c && c.content && c.content.parts) || [];
    var image = null;
    var note = '';
    parts.forEach(function (p) {
      var inline = p && (p.inlineData || p.inline_data);
      if (inline && inline.data && /^image\//i.test(inline.mimeType || inline.mime_type || '') && !image) {
        image = { mime: inline.mimeType || inline.mime_type, data: inline.data };
      } else if (p && p.text && !p.thought) {
        note += p.text;
      }
    });
    return { image: image, note: note.trim() };
  }

  function blobFromBase64(data, mime) {
    var binary = atob(data);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function openAIImageSize(aspect) {
    if (aspect === '16:9') return '1536x1024';
    if (aspect === '9:16') return '1024x1536';
    return '1024x1024';
  }

  async function callOpenAIImage(model, opts, signal) {
    var images = (opts.images || []).filter(function (a) { return a.kind === 'image' && a.data; });
    var body;
    var url = OPENAI_BASE + (images.length ? '/images/edits' : '/images/generations');
    if (images.length) {
      body = new FormData();
      body.append('model', model);
      body.append('prompt', String(opts.prompt || 'Eklediğin görseli düzenle.'));
      images.forEach(function (a) {
        body.append('image[]', blobFromBase64(a.data, a.mime || 'image/png'), a.name || 'gorsel.png');
      });
      body.append('size', openAIImageSize(opts.aspect));
      body.append('quality', 'medium');
      body.append('output_format', 'png');
    } else {
      body = JSON.stringify({
        model: model,
        prompt: String(opts.prompt || ''),
        n: 1,
        size: openAIImageSize(opts.aspect),
        quality: 'medium',
        output_format: 'png'
      });
    }
    var headers = { 'Authorization': 'Bearer ' + keyFor('openai') };
    if (!images.length) headers['Content-Type'] = 'application/json';
    var response = await fetch(url, { method: 'POST', headers: headers, body: body, signal: signal });
    if (!response.ok) throw httpError(response.status, await response.text(), 'openai');
    var data;
    try { data = JSON.parse(await response.text()); } catch (e) { throw new Error('OpenAI görsel yanıtı okunamadı.'); }
    var first = data && data.data && data.data[0];
    if (!first || !first.b64_json) {
      var err = new Error(first && first.revised_prompt ? 'OpenAI görsel döndürmedi: ' + first.revised_prompt.slice(0, 180) : 'OpenAI görsel döndürmedi.');
      err.empty = true;
      throw err;
    }
    return { image: { mime: 'image/png', data: first.b64_json }, note: first.revised_prompt || '' };
  }

  /* opts: prompt, aspect ('1:1' | '16:9' …), images (readFile sonuçları), signal */
  async function generateImage(opts) {
    var providerId = activeProviderId();
    if (!providerId || !getKey()) {
      var none = new Error('AI anahtarı yok. Önce Gemini veya OpenAI anahtarını gir.');
      none.noKey = true;
      throw none;
    }
    var memo = readJSON(MODEL_MEMO_KEY, {}) || {};
    var chain = [];
    if (providerId === 'openai') {
      [memo['openai:image'], 'gpt-image-2.6-flare', 'gpt-image-2.5-flare'].forEach(function (m) { if (m && chain.indexOf(m) === -1) chain.push(m); });
    } else {
      [memo['google:image'] || memo.image].concat(IMAGE_MODELS).forEach(function (m) { if (m && chain.indexOf(m) === -1) chain.push(m); });
    }
    var parts = [];
    (opts.images || []).forEach(function (a) {
      if (a.kind === 'image' && a.data) parts.push({ inlineData: { mimeType: a.mime, data: a.data } });
    });
    parts.push({ text: String(opts.prompt) });
    var started = Date.now();
    var lastError = null;

    async function call(model, withAspect, signal) {
      if (providerId === 'openai') return callOpenAIImage(model, opts, signal);
      var config = { responseModalities: ['TEXT', 'IMAGE'] };
      if (withAspect && opts.aspect) config.imageConfig = { aspectRatio: opts.aspect };
      var response = await fetch(BASE + '/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': keyFor('google') },
        body: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: config }),
        signal: signal
      });
      if (!response.ok) throw httpError(response.status, await response.text(), 'google');
      var data;
      try { data = JSON.parse(await response.text()); } catch (e) { throw new Error('Görsel yanıtı okunamadı.'); }
      var got = imageOf(data);
      if (!got.image) {
        var err = new Error(got.note ? 'Model görsel yerine metin döndürdü: ' + got.note.slice(0, 200) : emptyError(data).message);
        err.empty = true;
        throw err;
      }
      return got;
    }

    for (var i = 0; i < chain.length; i++) {
      var model = chain[i];
      if (opts.onModel) opts.onModel(model, i);
      var controller = new AbortController();
      var onAbort = function () { controller.abort(); };
      if (opts.signal) {
        if (opts.signal.aborted) controller.abort();
        else opts.signal.addEventListener('abort', onAbort);
      }
      var timedOut = false;
      var timer = setTimeout(function () { timedOut = true; controller.abort(); }, 120000);
      try {
        var got;
        try {
          got = await call(model, true, controller.signal);
        } catch (first) {
          if (providerId === 'google' && first && first.status === 400 && /aspect|image_?config/i.test(first.detail || '')) got = await call(model, false, controller.signal);
          else throw first;
        }
        memo = readJSON(MODEL_MEMO_KEY, {}) || {};
        var memoKey = providerId + ':image';
        if (memo[memoKey] !== model) { memo[memoKey] = model; writeJSON(MODEL_MEMO_KEY, memo); }
        return { mime: got.image.mime, data: got.image.data, note: got.note, model: model, provider: providerId, ms: Date.now() - started };
      } catch (error) {
        if (opts.signal && opts.signal.aborted) {
          var stop = new Error('Durduruldu.');
          stop.aborted = true;
          throw stop;
        }
        if (timedOut) { error = new Error('Görsel modeli zamanında yanıt vermedi.'); error.name = 'Deadline'; }
        if (error && error.name === 'TypeError' && !error.status) error = new Error(PROVIDERS[providerId].label + '’ye ulaşılamadı. İnternet bağlantını kontrol et.');
        if (error.status === 429) {
          error.message = providerId === 'openai'
            ? 'OpenAI görsel kotası doldu ya da bu anahtarda görsel modeli kullanılamıyor. Platformdaki kota ve faturalandırmayı kontrol et.'
            : 'Görsel üretim kotası doldu ya da bu anahtarda görsel modeli kullanılamıyor (Google ücretsiz katmanda görsel kotası düşük veya kapalı olabilir).';
        }
        lastError = error;
        if (!retryable(error)) throw error;
      } finally {
        clearTimeout(timer);
        if (opts.signal) opts.signal.removeEventListener('abort', onAbort);
      }
    }
    throw lastError || new Error('Hiçbir görsel modeli yanıt vermedi.');
  }

  /* ---------- güvenli Markdown ---------- */

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function inline(src, level) {
    var slots = [];
    var out = esc(src).replace(/`([^`\n]+)`/g, function (_, code) {
      slots.push('<code>' + code + '</code>');
      return '\u0000' + (slots.length - 1) + '\u0000';
    });
    if (level === 'full') {
      out = out.replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g, function (_, label, href) {
        slots.push('<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + '</a>');
        return '\u0000' + (slots.length - 1) + '\u0000';
      });
      out = out.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, function (_, pre, href) {
        slots.push('<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + href + '</a>');
        return pre + '\u0000' + (slots.length - 1) + '\u0000';
      });
      out = out.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    }
    out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    return out.replace(/\u0000(\d+)\u0000/g, function (_, n) { return slots[Number(n)]; });
  }

  function codeBlock(lang, code, copy) {
    var head = '<div class="md-code-head"><span>' + esc(lang || 'kod') + '</span>' +
      (copy ? '<button type="button" class="md-copy">Kopyala</button>' : '') + '</div>';
    return '<div class="md-code">' + head + '<pre><code>' + esc(code) + '</code></pre></div>';
  }

  function tableHTML(rows) {
    function cells(line) {
      return line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (c) { return c.trim(); });
    }
    var head = cells(rows[0]);
    var html = '<div class="md-table"><table><thead><tr>' + head.map(function (c) { return '<th>' + inline(c, 'full') + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.slice(2).forEach(function (r) {
      html += '<tr>' + cells(r).map(function (c) { return '<td>' + inline(c, 'full') + '</td>'; }).join('') + '</tr>';
    });
    return html + '</tbody></table></div>';
  }

  function blocks(text, opts) {
    var lines = text.split('\n');
    var html = '';
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }
      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) { var lv = Math.min(h[1].length + 2, 6); html += '<h' + lv + '>' + inline(h[2], 'full') + '</h' + lv + '>'; i++; continue; }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { html += '<hr />'; i++; continue; }
      if (opts.tables && /^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        var rows = [lines[i], lines[i + 1]];
        i += 2;
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        html += tableHTML(rows);
        continue;
      }
      if (/^\s*>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) { quote.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        html += '<blockquote>' + inline(quote.join(' '), 'full') + '</blockquote>';
        continue;
      }
      if (/^\s*([-*•+])\s+/.test(line)) {
        html += '<ul>';
        while (i < lines.length && /^\s*([-*•+])\s+/.test(lines[i])) { html += '<li>' + inline(lines[i].replace(/^\s*([-*•+])\s+/, ''), 'full') + '</li>'; i++; }
        html += '</ul>';
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        html += '<ol>';
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { html += '<li>' + inline(lines[i].replace(/^\s*\d+[.)]\s+/, ''), 'full') + '</li>'; i++; }
        html += '</ol>';
        continue;
      }
      var para = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,4})\s|^\s*>|^\s*([-*•+])\s+|^\s*\d+[.)]\s+/.test(lines[i])) { para.push(lines[i]); i++; }
      if (!para.length) { para.push(line); i++; }
      html += '<p>' + para.map(function (p) { return inline(p, 'full'); }).join('<br />') + '</p>';
    }
    return html;
  }

  /* level: plain | basic | full ; opts: { copy: bool, tables: bool } */
  function md(src, level, opts) {
    var text = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    opts = opts || {};
    if (level === 'plain') return esc(text).replace(/\n/g, '<br />');
    if (level === 'basic') return inline(text, 'basic').replace(/\n/g, '<br />');
    var html = '';
    var parts = text.split(/^```/m);
    for (var i = 0; i < parts.length; i++) {
      if (i % 2 === 0) { html += blocks(parts[i], opts); continue; }
      var nl = parts[i].indexOf('\n');
      var lang = nl === -1 ? '' : parts[i].slice(0, nl).trim();
      var code = nl === -1 ? parts[i] : parts[i].slice(nl + 1);
      html += codeBlock(lang, code.replace(/\n$/, ''), opts.copy);
    }
    return html;
  }

  function plainText(src) {
    return String(src || '')
      .replace(/```[\s\S]*?```/g, ' kod bloğu ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_#>|~]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Nova’nın sesli yanıtı varsayılan ~2 saniyede biter; hız ayarı kullanıcıda saklanır. */
  function quickSpeech(src, maxChars) {
    var text = plainText(src);
    var limit = Math.max(40, Number(maxChars) || 72);
    if (text.length <= limit) return text;
    var part = text.slice(0, limit);
    var cut = part.lastIndexOf(' ');
    return (cut > limit / 2 ? part.slice(0, cut) : part).trim();
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      area.remove();
      if (ok) resolve(); else reject(new Error('Kopyalanamadı.'));
    });
  }

  document.addEventListener('click', function (event) {
    var btn = event.target.closest && event.target.closest('.md-copy');
    if (!btn) return;
    var pre = btn.closest('.md-code') && btn.closest('.md-code').querySelector('pre');
    if (!pre) return;
    copyText(pre.textContent).then(function () {
      btn.textContent = 'Kopyalandı';
      setTimeout(function () { btn.textContent = 'Kopyala'; }, 1400);
    }, function () { btn.textContent = 'Kopyalanamadı'; });
  });

  /* ---------- ses ---------- */

  var activeAudio = null;
  var speakToken = 0;

  function speechRate() {
    var s = readJSON(SETTINGS_KEY, {}) || {};
    var rate = Number(s.rate);
    return rate >= 0.5 && rate <= 2 ? rate : 2;
  }

  function setSpeechRate(rate) {
    var value = Math.min(2, Math.max(0.5, Number(rate) || 2));
    var s = readJSON(SETTINGS_KEY, {}) || {};
    s.rate = value;
    writeJSON(SETTINGS_KEY, s);
    return value;
  }

  function browserCanSpeak() { return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function'; }
  function canSpeak() { return browserCanSpeak() || (activeProviderId() === 'openai' && !!keyFor('openai')); }

  function browserSpeak(text, onEnd) {
    if (!browserCanSpeak()) return false;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(quickSpeech(text));
    u.lang = 'tr-TR';
    u.rate = speechRate();
    var voices = window.speechSynthesis.getVoices() || [];
    var tr = voices.filter(function (v) { return /^tr/i.test(v.lang); })[0];
    if (tr) u.voice = tr;
    u.onend = u.onerror = function () { if (onEnd) onEnd(); };
    window.speechSynthesis.speak(u);
    return true;
  }

  function speak(text, onEnd) {
    stopSpeaking();
    var token = ++speakToken;
    if (activeProviderId() !== 'openai' || !keyFor('openai')) return browserSpeak(text, onEnd);
    fetch(OPENAI_BASE + '/audio/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + keyFor('openai') },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', input: quickSpeech(text), voice: 'alloy', response_format: 'mp3', speed: speechRate() })
    }).then(function (response) {
      if (!response.ok) throw httpError(response.status, null, 'openai');
      return response.blob();
    }).then(function (blob) {
      if (token !== speakToken) return;
      if (!blob.size) throw new Error('OpenAI ses yanıtı boş.');
      activeAudio = new Audio(URL.createObjectURL(blob));
      var done = false;
      var failed = false;
      var clear = function () {
        if (activeAudio) { URL.revokeObjectURL(activeAudio.src); activeAudio = null; }
      };
      var fallback = function () {
        if (done || failed) return;
        failed = true;
        clear();
        browserSpeak(text, onEnd);
      };
      activeAudio.onended = function () {
        if (done) return;
        done = true;
        clear();
        if (onEnd) onEnd();
      };
      activeAudio.onerror = fallback;
      var played = activeAudio.play();
      if (played && played.catch) played.catch(fallback);
    }).catch(function () {
      if (token === speakToken) browserSpeak(text, onEnd);
    });
    return true;
  }

  function stopSpeaking() {
    speakToken++;
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.onended = activeAudio.onerror = null;
      URL.revokeObjectURL(activeAudio.src);
      activeAudio = null;
    }
    if (browserCanSpeak()) window.speechSynthesis.cancel();
  }

  var activeSpeakBtn = null;

  function speakButton(className, getText) {
    if (!canSpeak()) return null;
    var b = el('button', className, 'Sesli oku');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    function mark(btn, on) {
      btn.textContent = on ? 'Durdur' : 'Sesli oku';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    b.addEventListener('click', function () {
      var was = activeSpeakBtn;
      if (was) { activeSpeakBtn = null; mark(was, false); stopSpeaking(); }
      if (was === b) return;
      var ok = speak(getText(), function () {
        if (activeSpeakBtn === b) { activeSpeakBtn = null; mark(b, false); }
      });
      if (ok) { activeSpeakBtn = b; mark(b, true); }
    });
    return b;
  }

  async function transcribe(blob, signal) {
    if (activeProviderId() !== 'openai' || !keyFor('openai')) throw new Error('OpenAI ses tanıma için OpenAI anahtarı gerekli.');
    var body = new FormData();
    body.append('model', 'gpt-transcribe');
    body.append('response_format', 'json');
    body.append('file', blob, 'ses.' + (/mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm'));
    var response = await fetch(OPENAI_BASE + '/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + keyFor('openai') },
      body: body,
      signal: signal
    });
    if (!response.ok) throw httpError(response.status, await response.text(), 'openai');
    var data;
    try { data = JSON.parse(await response.text()); } catch (e) { throw new Error('OpenAI ses yanıtı okunamadı.'); }
    return String(data.text || '').trim();
  }

  /* button: mikrofon düğmesi, input: textarea; onError(text), onInput() */
  function attachMic(button, input, onError, onInput) {
    if (!button) return false;
    var rec = null;
    var listening = false;
    var base = '';
    var apiRecorder = null;
    var apiStream = null;
    var apiChunks = [];
    var apiRecording = false;
    var apiBase = '';
    var apiTimer = null;
    var apiController = null;
    button.hidden = false;

    function report(error) { if (onError) onError(error || ''); }
    function inputText(text) {
      input.value = (base ? base + ' ' : '') + text;
      if (onInput) onInput();
    }
    function reset() {
      listening = false;
      button.setAttribute('aria-pressed', 'false');
      button.disabled = false;
    }
    function browserRecognizer() {
      if (rec) return rec;
      rec = recognizer();
      if (!rec) return null;
      rec.lang = 'tr-TR';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = function (event) {
        var said = '';
        for (var i = 0; i < event.results.length; i++) said += event.results[i][0].transcript;
        input.value = (base ? base + ' ' : '') + said.trim();
        if (onInput) onInput();
      };
      rec.onerror = function (event) {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') report('Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.');
        else if (event.error !== 'no-speech' && event.error !== 'aborted') report('Ses tanıma hatası: ' + event.error);
      };
      rec.onend = function () { if (!apiRecording) reset(); };
      return rec;
    }
    async function startAPI() {
      base = input.value.trim();
      apiBase = base;
      report('');
      button.disabled = true;
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder !== 'function') throw new Error('Bu tarayıcı OpenAI ses kaydını desteklemiyor.');
        apiStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].filter(function (type) { return MediaRecorder.isTypeSupported(type); })[0] || '';
        apiRecorder = new MediaRecorder(apiStream, mime ? { mimeType: mime } : undefined);
        apiChunks = [];
        apiRecorder.ondataavailable = function (event) { if (event.data && event.data.size) apiChunks.push(event.data); };
        apiRecorder.onerror = function () { report('Ses kaydı başarısız oldu.'); reset(); };
        apiRecorder.onstop = function () {
          clearTimeout(apiTimer);
          apiRecording = false;
          if (apiStream) apiStream.getTracks().forEach(function (track) { track.stop(); });
          apiStream = null;
          var blob = new Blob(apiChunks, { type: apiRecorder && apiRecorder.mimeType || 'audio/webm' });
          apiRecorder = null;
          if (!blob.size) { report('Ses kaydedilmedi. Tekrar dene.'); reset(); return; }
          report('Ses metne çevriliyor…');
          apiController = new AbortController();
          transcribe(blob, apiController.signal).then(function (text) {
            if (text) inputText(text); else report('Seste konuşma anlaşılamadı.');
            report('');
          }).catch(function (error) { report(error.message); }).then(reset);
        };
        apiRecorder.start();
        apiRecording = true;
        listening = true;
        button.disabled = false;
        button.setAttribute('aria-pressed', 'true');
        apiTimer = setTimeout(function () { if (apiRecording && apiRecorder) apiRecorder.stop(); }, 60000);
      } catch (error) {
        if (apiStream) apiStream.getTracks().forEach(function (track) { track.stop(); });
        apiStream = null;
        apiRecording = false;
        reset();
        report(error && error.name === 'NotAllowedError' ? 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.' : 'OpenAI ses kaydı başlatılamadı: ' + (error.message || error));
      }
    }
    button.addEventListener('click', function () {
      if (apiRecording && apiRecorder) { apiRecorder.stop(); return; }
      if (listening && rec) { rec.stop(); return; }
      if (activeProviderId() === 'openai' && keyFor('openai') && navigator.mediaDevices && typeof window.MediaRecorder === 'function') { startAPI(); return; }
      var recognition = browserRecognizer();
      if (!recognition) { report('Bu tarayıcı ses tanımayı desteklemiyor.'); return; }
      base = input.value.trim();
      report('');
      try { recognition.start(); listening = true; button.setAttribute('aria-pressed', 'true'); }
      catch (e) { report('Ses tanıma başlatılamadı.'); }
    });
    return true;
  }

  function recognizer() {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition;
    return R ? new R() : null;
  }

  /* ---------- dosyalar ---------- */

  var TEXT_EXT = /\.(txt|md|csv|json|js|ts|html|css|py|java|c|cpp|cs|xml|yml|yaml|ini|log|sql)$/i;

  function readFile(file, opts) {
    return new Promise(function (resolve, reject) {
      if (opts && opts.pdf && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name))) {
        if (file.size > 10 * 1024 * 1024) { reject(new Error(file.name + ': PDF 10 MB’tan büyük.')); return; }
        var p = new FileReader();
        p.onload = function () { resolve({ kind: 'pdf', name: file.name, mime: 'application/pdf', data: String(p.result).split(',')[1] || '' }); };
        p.onerror = function () { reject(new Error(file.name + ' okunamadı.')); };
        p.readAsDataURL(file);
        return;
      }
      if (/^image\/(png|jpe?g|webp|gif|heic|heif)$/i.test(file.type)) {
        if (file.size > 7 * 1024 * 1024) { reject(new Error(file.name + ': görsel 7 MB’tan büyük.')); return; }
        var r = new FileReader();
        r.onload = function () {
          var data = String(r.result).split(',')[1] || '';
          resolve({ kind: 'image', name: file.name, mime: file.type, data: data, url: URL.createObjectURL(file) });
        };
        r.onerror = function () { reject(new Error(file.name + ' okunamadı.')); };
        r.readAsDataURL(file);
        return;
      }
      if (TEXT_EXT.test(file.name) || /^text\//.test(file.type)) {
        if (file.size > 200 * 1024) { reject(new Error(file.name + ': metin dosyası 200 KB’tan büyük.')); return; }
        var t = new FileReader();
        t.onload = function () { resolve({ kind: 'text', name: file.name, text: String(t.result) }); };
        t.onerror = function () { reject(new Error(file.name + ' okunamadı.')); };
        t.readAsText(file);
        return;
      }
      reject(new Error(file.name + ': desteklenmeyen dosya türü (görsel' + (opts && opts.pdf ? ', PDF' : '') + ' veya metin dosyası seç).'));
    });
  }

  function partsFor(text, attachments) {
    var parts = [];
    (attachments || []).forEach(function (a) {
      if ((a.kind === 'image' || a.kind === 'pdf') && a.data) parts.push({ inlineData: { mimeType: a.mime, data: a.data } });
      if (a.kind === 'text') parts.push({ text: 'Ek dosya: ' + a.name + '\n```\n' + a.text + '\n```' });
    });
    parts.push({ text: String(text || (attachments && attachments.length ? 'Bu eki incele.' : '')) });
    return parts;
  }

  /* ---------- yardımcılar ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function today() {
    try { return new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return ''; }
  }

  var DEV = ' Geliştiricin Ahmet Kayasaroğlu’dur; “seni kim yaptı” sorusuna “Beni Ahmet Kayasaroğlu geliştirdi.” de.';

  window.XSXS = {
    getKey: getKey,
    keyFor: keyFor,
    hasKey: function () { return !!getKey(); },
    hasProviderKey: function (providerId) { return !!keyFor(providerId); },
    saveKey: saveKey,
    saveProvider: saveProvider,
    removeKey: removeKey,
    detectProvider: detectProvider,
    providerInfo: providerInfo,
    providerPreference: providerPreference,
    keyLink: 'https://aistudio.google.com/apikey',
    openAIKeyLink: 'https://platform.openai.com/api-keys',
    generate: generate,
    generateImage: generateImage,
    chainFor: chainFor,
    md: md,
    esc: esc,
    plainText: plainText,
    quickSpeech: quickSpeech,
    speechRate: speechRate,
    setSpeechRate: setSpeechRate,
    copyText: copyText,
    canSpeak: canSpeak,
    speakButton: speakButton,
    attachMic: attachMic,
    speak: speak,
    stopSpeaking: stopSpeaking,
    transcribe: transcribe,
    recognizer: recognizer,
    readFile: readFile,
    partsFor: partsFor,
    readJSON: readJSON,
    writeJSON: writeJSON,
    el: el,
    uid: uid,
    today: today,
    DEV: DEV
  };
})();
