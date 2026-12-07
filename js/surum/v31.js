/* XSX AI 3.1 Nova — akışlı yanıt, web araması, görsel, gerçek AI video, konuşan karakter, meme, uygulama/oyun oluşturma, canlı ses, hafıza, PDF ve dosya ekleri */
(function () {
  'use strict';

  var S = window.XSXS || {};
  var ENGINES = ['auto', 'gemini'];

  function system() {
    return {
      apiProvider: S.apiProvider || 'google',
      apiBase: 'https://generativelanguage.googleapis.com/v1beta',
      apiModel: S.apiModel || 'gemini-3.6-flash'
    };
  }

  function providerInfo() {
    var s = S || {};
    var id = s.apiProvider || 'google';
    var p = { google: { id: 'google', label: 'Google AI Studio', short: 'Gemini', base: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-3.6-flash' } };
    var provider = p[id] || p.google;
    var savedModel = String(s.apiModel || '').trim();
    return {
      id: provider.id,
      label: provider.label,
      short: provider.short,
      base: provider.base,
      model: /^gemini[-_.]/i.test(savedModel) ? savedModel : provider.model,
      expectedModel: provider.model,
      custom: false,
      key: s.geminiApiKey || s.apiKey || ''
    };
  }

  function detectProvider(key) {
    var k = (key || '').toString().trim();
    if (!k) return null;
    if (/^(AIza[0-9A-Za-z_-]{8,}|AQ\.[A-Za-z0-9._-]{10,})$/.test(k)) return 'google';
    if (k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k)) return 'google';
    return null;
  }

  function modelFits(providerId, model) {
    model = (model || '').toString().trim();
    if (!model) return false;
    if (providerId === 'google') return /^gemini[-_.]/i.test(model);
    return false;
  }

  function keyFor(providerId) {
    var s = S || {};
    return providerId === 'google' ? (s.geminiApiKey || s.apiKey || '') : '';
  }

  function apiUrl(providerId) {
    return (providerId === 'google' ? 'https://generativelanguage.googleapis.com/v1beta' : '') +
      '/models/' + (providerId === 'google' ? (S.apiModel || 'gemini-3.6-flash') : '') + ':generateContent?key=' + (providerId === 'google' ? (S.apiKey || '') : '');
  }

  function fetchGemini(url, opts) {
    var init = {
      method: (opts && opts.method) || 'POST',
      headers: { 'Content-Type': 'application/json' }
    };
    if (opts && opts.body && typeof opts.body !== 'string') {
      init.body = JSON.stringify(opts.body);
    } else if (opts && opts.body) {
      init.body = opts.body;
    }
    return fetch(url, init);
  }

  function callGemini(model, prompt, opts) {
    var url = apiUrl('google');
    var payload = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: typeof opts?.temperature === 'number' ? opts.temperature : 0.7,
        maxOutputTokens: opts?.maxTokens || 8192
      }
    };
    if (opts && opts.system) payload.systemInstruction = { parts: [{ text: String(opts.system) }] };
    if (opts && opts.thinkingBudget && /^gemini-3/i.test(model)) {
      payload.generationConfig.thinkingConfig = { thinkingBudget: opts.thinkingBudget };
    }
    return fetchGemini(url, { body: payload });
  }

  function modelChain(current, providerId) {
    var id = providerId || 'google';
    var list = [];
    var first = String(current || '').trim();
    if (first && modelFits(id, first)) list.push(first);
    ['gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'].forEach(function (model) {
      if (list.indexOf(model) === -1) list.push(model);
    });
    return list.slice(0, 4);
  }

  function vidEngineNote() {
    var p = providerInfo();
    var vidEngine = (S && S.prefs && S.prefs.vidEngine) || 'auto';
    var note = '';
    if (vidEngine === 'gemini') {
      note = 'Gemini Omni 8/15 sn; anahtarsız yerel konuşturma';
    }
    return note;
  }

  function tagEngine(out) {
    if (!out) return '';
    var engine = (out.engine || 'gemini');
    if (engine === 'gemini') return '**Senaryo — Gemini**';
    return '**Senaryo — ' + engine.toUpperCase() + '**';
  }

  function modelChipText(out) {
    if (!out) return '';
    var engine = (out.engine || 'gemini');
    var dim = (out.dim || '').toUpperCase();
    var ext = (out.ext || '').toUpperCase();
    return 'video — ' + engine + ' — ' + dim + ' — ' + ext;
  }

  function senaryoRegex() {
    return [/^\/senaryo/i, 'senaryo'];
  }

  function runCommand(cmd) {
    if (window.xsxDesktop && typeof window.xsxDesktop.runCommand === 'function') {
      return window.xsxDesktop.runCommand({ command: cmd });
    }
    return Promise.reject(new Error('Massüstü komutları tarayıcıda desteklenmez.'));
  }

  function onSentence(text, opts) {
    opts = opts || {};
    var engine = opts.engine || 'auto';
    var textNorm = String(text || '').trim();
    if (!textNorm) return Promise.reject(new Error('Metin boş.'));
    var models = modelChain(opts.model, engine);
    var usedModel = models[0];
    var apiUrl = apiUrl('google');
    var payload = {
      model: usedModel,
      messages: [{ role: 'user', content: textNorm }],
      temperature: typeof opts?.temperature === 'number' ? opts.temperature : 0.7,
      max_tokens: opts?.maxTokens || 8192
    };
    return fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (response) {
      if (!response.ok) {
        var txt = response.status + ' ' + response.statusText;
        return Promise.reject(new Error('Model yanıt hatası: ' + txt));
      }
      return response.text();
    }).then(function (raw) {
      var data;
      try { data = JSON.parse(raw); } catch (e) { throw new Error('API yanıtı JSON değil.'); }
      var candidate = data && data.candidates && data.candidates[0];
      var parts = (candidate && candidate.content && candidate.content.parts) || [];
      var txt = parts.map(function (p) { return p && p.text ? p.text : ''; }).join('');
      if (!txt.trim()) {
        var block = data && data.promptFeedback && data.promptFeedback.blockReason;
        throw new Error(block ? 'Güvenlik filtresiyle engellendi (' + block + ').' : 'Model boş yanıt döndürdü.');
      }
      return txt.trim();
    });
  }

  function saveKey(key, provider) {
    var s = S || {};
    if (provider === 'google') {
      s.geminiApiKey = key;
      S = Object.assign(S, s);
    }
    return { ok: true };
  }

  function removeKey(provider) {
    var s = S || {};
    if (provider === 'google') {
      s.geminiApiKey = '';
      S = Object.assign(S, s);
    }
    return { ok: true };
  }

  function apiKeyFormSubmit() {
    var keyInp = $('openai-keyinput');
    if (!keyInp) return;
    var key = keyInp.value;
    var result = saveKey(key, 'google');
    if (!result.ok) { $('openai-keyerr').textContent = result.error; return; }
    keyInp.value = '';
    $('openai-keyerr').textContent = 'Gemini anahtarı kaydedildi.';
    if (window.XSXS) window.XSXS.init();
  }

  function clearKey() {
    var result = removeKey('google');
    if (result.ok) { $('openai-keyerr').textContent = 'Gemini anahtarı silindi.'; }
    $('openai-keyinput').value = '';
    $('openai-keyerr').textContent = '';
  }

  function applyVideoEngine() {
    var vidEngine = (S && S.prefs && S.prefs.vidEngine) || 'auto';
    var sec = (S && S.prefs && S.prefs.vidSec) || 8;
    if (vidEngine === 'gemini') {
      if (sec < 8) sec = 8;
    }
    return { vidEngine: vidEngine, vidSec: sec };
  }

  function parseTool(text) {
    var normalized = String(text || '').toLowerCase().trim();
    if (!normalized) return null;
    if ([/^\/(?:senaryo|kurgu|meme|cap)(?:\s+|$)/i, 'senaryo'].includes(normalized)) return { tool: 'senaryo', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:video|klip)(?:\s+|$)/i, 'video'].includes(normalized)) return { tool: 'video', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:meme|cap)(?:\s+|$)/i, 'meme'].includes(normalized)) return { tool: 'meme', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:uygulama|oyun|site|app)(?:\s+|$)/i, 'uygulama'].includes(normalized)) return { tool: 'uygulama', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:ara|web)(?:\s+|$)/i, 'web'].includes(normalized)) return { tool: 'web', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:ses|oku|sesli)(?:\s+|$)/i, 'ses'].includes(normalized)) return { tool: 'ses', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:görsel|resim)(?:\s+|$)/i, 'görsel'].includes(normalized)) return { tool: 'görsel', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:karakter|konuşan|karakterli)(?:\s+|$)/i, 'karakter'].includes(normalized)) return { tool: 'karakter', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:yardım|komut|nasıl)(?:\s+|$)/i]).includes(normalized)) return { tool: 'yardım', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:vr|quest|sanal)(?:\s+|$)/i, 'vr'].includes(normalized)) return { tool: 'vr', text: normalized.replace(/^\/\//i, '') };
    if ([/^\/(?:çıkış|kapat|iptal)(?:\s+|$)/i]).includes(normalized)) return { tool: 'kapat', text: normalized.replace(/^\/\//i, '') };
    return null;
  }

  function parseUser(text) {
    var parsed = parseTool(text);
    if (parsed) { text = parsed.text; }
    return { tool: parsed ? parsed.tool : 'sohbet', text: text };
  }

  function session() {
    var storage = window.localStorage;
    var id = 'xsx-session';
    return {
      id: id,
      messages: JSON.parse(localStorage.getItem(id + '_msgs') || '[]'),
      add: function(msg) {
        var msgs = this.messages;
        msgs.push(msg);
        if (msgs.length > 200) msgs.shift();
        localStorage.setItem(id + '_msgs', JSON.stringify(msgs));
      },
      clear: function() {
        this.messages = [];
        localStorage.removeItem(id + '_msgs');
      }
    };
  }

  function uiButton(text, cls, handler) {
    var b = document.createElement('button');
    b.textContent = text;
    b.className = cls || '';
    if (handler) b.onclick = handler;
    return b;
  }

  function onSentenceDone(text, opts) {
    return onSentence(text, opts).then(function (r) {
      if (window.XSX && typeof window.XSX.settings.set === 'function') {
        window.XSX.settings.set({ lastResponse: r });
      }
      return r;
    });
  }

  window.XSXS = Object.assign(window.XSXS || {}, {
    generate: function(text, opts) {
      return onSentence(text, opts);
    },
    settings: S,
    saveKey: saveKey,
    removeKey: removeKey,
    providerInfo: providerInfo,
    activeProviderId: function() { return providerInfo().id; },
    hasKey: function() { return !!providerInfo().key; },
    complete: function() { return true; }
  });
})();