/* XSX AI V2 — görsel üretimi (Gemini / OpenAI görsel modelleri + yerel taslak) */
(function (XSX) {
  'use strict';

  var DB_NAME = 'xsx-ai-images';
  var STORE = 'images';
  var dbPromise = null;
  var NATIVE = 'https://generativelanguage.googleapis.com/v1beta';
  /* Ücretsiz katman modeli. Ücretli görsel modeli bilinçli olarak kullanılmaz. */
  var MODELS = ['gemini-2.5-flash-image'];

  var STYLES = {
    neon: 'neon cyberpunk, cyan and violet glow, dark background, high contrast',
    cinematic: 'cinematic photo, dramatic lighting, shallow depth of field, film grain',
    '3d': 'polished 3D render, soft studio lighting, octane style, clean background',
    minimal: 'minimal flat vector, generous negative space, two-color palette',
    anime: 'anime illustration, clean line art, vivid colors, detailed background',
    product: 'premium product shot, studio backdrop, soft shadows, sharp focus'
  };

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) { reject(new Error('Bu tarayıcı IndexedDB desteklemiyor.')); return; }
      var req;
      try { req = indexedDB.open(DB_NAME, 1); }
      catch (e) { reject(new Error('Görsel deposu açılamadı: ' + e.message)); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = function () { dbPromise = null; reject(new Error('Görsel deposu açılamadı.')); };
    });
    return dbPromise;
  }

  function tx(mode, work) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var transaction = db.transaction(STORE, mode);
        var store = transaction.objectStore(STORE);
        var output = work(store);
        transaction.oncomplete = function () { resolve(output); };
        transaction.onerror = function () { reject(transaction.error || new Error('Görsel işlemi başarısız.')); };
      });
    });
  }

  function save(blob, meta) {
    meta = meta || {};
    var record = {
      id: XSX.utils.uid('img'),
      prompt: String(meta.prompt || '').slice(0, 500),
      style: String(meta.style || 'neon'),
      ratio: String(meta.ratio || '1:1'),
      source: meta.source === 'local' ? 'local' : 'ai',
      model: String(meta.model || ''),
      mime: blob.type || 'image/png',
      size: blob.size,
      createdAt: Date.now(),
      blob: blob
    };
    return tx('readwrite', function (store) { store.put(record); }).then(function () {
      try { XSX.bus.emit('images:changed', { id: record.id }); } catch (e) { /* yoksay */ }
      return record;
    });
  }

  function list() {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        req.onsuccess = function () {
          var rows = (req.result || []).slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
          resolve(rows.map(function (row) {
            var url = '';
            try { url = URL.createObjectURL(row.blob); } catch (e) { url = ''; }
            return {
              id: row.id, prompt: row.prompt, style: row.style, ratio: row.ratio,
              source: row.source, model: row.model, mime: row.mime, size: row.size,
              createdAt: row.createdAt, url: url, blob: row.blob
            };
          }));
        };
        req.onerror = function () { reject(new Error('Galeri okunamadı.')); };
      });
    });
  }

  function get(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(new Error('Görsel okunamadı.')); };
      });
    });
  }

  function remove(id) {
    return tx('readwrite', function (store) { store.delete(id); }).then(function () {
      try { XSX.bus.emit('images:changed', { id: id, removed: true }); } catch (e) { /* yoksay */ }
      return true;
    });
  }

  function key() {
    if (!XSX.ai || !XSX.ai.isReady || !XSX.ai.isReady()) {
      throw new Error('AI görsel üretimi için Ayarlar’da Gemini veya OpenAI anahtarı gerekli.');
    }
    return XSX.ai.providerInfo().key;
  }

  function transport(url, body, timeout, providerId) {
    var headers = { 'Content-Type': 'application/json' };
    if (providerId === 'openai') headers.Authorization = 'Bearer ' + key();
    if (window.xsxDesktop && typeof window.xsxDesktop.apiRequest === 'function') {
      return window.xsxDesktop.apiRequest({
        url: url, method: 'POST', headers: headers, body: body, timeoutMs: (timeout || 90000) + 5000
      }).then(function (result) {
        if (!result || result.status === 0) throw new Error((result && result.error) || 'Görsel sunucusuna ulaşılamadı.');
        return { ok: !!result.ok, status: result.status, text: function () { return Promise.resolve(result.text || ''); } };
      });
    }
    return fetch(url, { method: 'POST', headers: headers, body: body });
  }

  function parseImage(raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { throw new Error('Görsel yanıtı geçerli JSON değil.'); }
    var candidate = data.candidates && data.candidates[0];
    var parts = (candidate && candidate.content && candidate.content.parts) || [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (part && part.inlineData && part.inlineData.data) {
        var mime = part.inlineData.mimeType || 'image/png';
        var binary = atob(part.inlineData.data);
        var bytes = new Uint8Array(binary.length);
        for (var b = 0; b < binary.length; b++) bytes[b] = binary.charCodeAt(b);
        return new Blob([bytes], { type: mime });
      }
    }
    var block = data.promptFeedback && data.promptFeedback.blockReason;
    if (block) throw new Error('İstek güvenlik filtresine takıldı (' + block + ').');
    throw new Error('Model görsel döndürmedi.');
  }

  function parseOpenAIImage(raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { throw new Error('OpenAI görsel yanıtı geçerli JSON değil.'); }
    var item = data.data && data.data[0];
    var base64 = item && (item.b64_json || (item.output && item.output[0] && item.output[0].b64_json));
    if (!base64) throw new Error('OpenAI görsel döndürmedi.');
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var b = 0; b < binary.length; b++) bytes[b] = binary.charCodeAt(b);
    return new Blob([bytes], { type: 'image/png' });
  }

  function errorOf(status, raw) {
    var detail = '';
    try {
      var parsed = JSON.parse(raw);
      detail = String((parsed.error && parsed.error.message) || '');
    } catch (e) { detail = String(raw || '').slice(0, 200); }
    var error = new Error('');
    error.status = status;
    error.detail = detail;
    if (status === 429) {
      error.code = 'quota';
      error.message = XSX.ai.activeProviderId() === 'openai'
        ? 'OpenAI görsel kotası veya ücret limiti doldu. OpenAI faturalandırma ayarını kontrol et.'
        : 'Ücretsiz görsel kotası doldu. Ücretsiz yerel taslak üreticisi devreye giriyor.';
    } else if (status === 404) {
      error.code = 'model';
      error.message = 'Bu anahtar için görsel modeli bulunamadı (' + detail.slice(0, 80) + ').';
    } else if (status === 400) {
      error.code = 'request';
      error.message = 'Görsel isteği reddedildi: ' + detail.slice(0, 160);
    } else {
      error.code = 'api';
      error.message = 'Görsel üretimi başarısız (' + status + '): ' + detail.slice(0, 160);
    }
    return error;
  }

  function attempt(model, prompt, ratio, modalities) {
    if (XSX.ai.activeProviderId() === 'openai') {
      var size = ratio === '16:9' ? '1536x1024' : (ratio === '9:16' ? '1024x1536' : '1024x1024');
      var openAIPayload = {
        model: model,
        prompt: prompt,
        n: 1,
        size: size,
        quality: 'medium',
        output_format: 'png'
      };
      return transport(XSX.ai.providerInfo().base + '/images/generations', JSON.stringify(openAIPayload), 120000, 'openai').then(function (response) {
        return response.text().then(function (raw) {
          if (!response.ok) throw errorOf(response.status, raw);
          return parseOpenAIImage(raw);
        });
      });
    }
    var payload = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: modalities }
    };
    if (ratio && ratio !== '1:1') {
      payload.generationConfig.imageConfig = { aspectRatio: ratio };
    }
    var url = NATIVE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key());
    return transport(url, JSON.stringify(payload), 90000).then(function (response) {
      return response.text().then(function (raw) {
        if (!response.ok) throw errorOf(response.status, raw);
        return parseImage(raw);
      });
    });
  }

  function withStyle(prompt, style) {
    var extra = STYLES[style] || STYLES.neon;
    return String(prompt || '').trim() + '\n\nStyle: ' + extra + '. No text, no watermark, no logo.';
  }

  function generateAI(options) {
    options = options || {};
    var prompt = String(options.prompt || '').trim();
    if (!prompt) return Promise.reject(new Error('Görsel için bir istem yaz.'));
    var styled = withStyle(prompt, options.style);
    var providerId = XSX.ai.activeProviderId();
    var models = providerId === 'openai' ? ['gpt-image-2.6-flare', 'gpt-image-2.5-flare'] : MODELS;
    var lastError = null;

    function tryModel(index) {
      if (index >= models.length) {
        throw lastError || new Error('Bu anahtar görsel modeli döndürmedi.');
      }
      var model = models[index];
      return attempt(model, styled, options.ratio, ['TEXT', 'IMAGE']).catch(function (error) {
        if (providerId === 'google' && error.status === 400) {
          return attempt(model, styled, options.ratio, ['IMAGE']);
        }
        throw error;
      }).then(function (blob) {
        return save(blob, { prompt: prompt, style: options.style, ratio: options.ratio, source: 'ai', model: model });
      }).catch(function (error) {
        lastError = error;
        if (error.code === 'quota' || error.code === 'request') throw error;
        return tryModel(index + 1);
      });
    }

    return tryModel(0);
  }

  function seeded(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () {
      h += 0x6d2b79f5;
      var t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var PALETTES = {
    neon: ['#12082b', '#3b0764', '#22d3ee', '#f472b6'],
    cinematic: ['#0b0f14', '#1f2937', '#f59e0b', '#93c5fd'],
    '3d': ['#0a0f1e', '#312e81', '#a5b4fc', '#f0abfc'],
    minimal: ['#0d0d12', '#1b1b24', '#e5e7eb', '#a78bfa'],
    anime: ['#1a0b2e', '#7e22ce', '#fda4af', '#fef08a'],
    product: ['#08080c', '#1c1917', '#e7e5e4', '#facc15']
  };

  function wrapText(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').split(/\s+/);
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
        if (lines.length >= maxLines) break;
      } else {
        line = test;
      }
    }
    if (line && lines.length < maxLines) lines.push(line);
    return lines;
  }

  function generateLocal(options) {
    options = options || {};
    var prompt = String(options.prompt || '').trim() || 'XSX AI görsel taslağı';
    var ratio = options.ratio || '1:1';
    var parts = ratio.split(':');
    var base = 1024;
    var w = base;
    var h = base;
    if (parts.length === 2) {
      var rw = Number(parts[0]) || 1;
      var rh = Number(parts[1]) || 1;
      if (rw >= rh) h = Math.round(base * rh / rw);
      else w = Math.round(base * rw / rh);
    }
    var palette = PALETTES[options.style] || PALETTES.neon;
    var rand = seeded(prompt + '|' + ratio + '|' + (options.style || 'neon'));
    return new Promise(function (resolve, reject) {
      try {
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        var gradient = ctx.createLinearGradient(0, 0, w, h);
        gradient.addColorStop(0, palette[0]);
        gradient.addColorStop(0.55, palette[1]);
        gradient.addColorStop(1, palette[0]);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);

        for (var g = 0; g < 3; g++) {
          var cx = w * (0.2 + rand() * 0.6);
          var cy = h * (0.2 + rand() * 0.6);
          var radius = Math.max(w, h) * (0.24 + rand() * 0.3);
          var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
          glow.addColorStop(0, (g % 2 ? palette[2] : palette[3]) + 'aa');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, w, h);
        }

        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = palette[2];
        ctx.lineWidth = 1;
        for (var x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (var y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        ctx.restore();

        for (var s = 0; s < 9; s++) {
          var size = 40 + rand() * Math.min(w, h) * 0.28;
          var px = rand() * (w - size);
          var py = rand() * (h - size);
          ctx.save();
          ctx.translate(px + size / 2, py + size / 2);
          ctx.rotate((rand() - 0.5) * 1.6);
          ctx.globalAlpha = 0.14 + rand() * 0.24;
          ctx.strokeStyle = s % 2 ? palette[3] : palette[2];
          ctx.lineWidth = 2 + rand() * 5;
          if (s % 3 === 0) {
            ctx.beginPath();
            ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
            ctx.stroke();
          } else if (s % 3 === 1) {
            ctx.strokeRect(-size / 2, -size / 2, size, size);
          } else {
            ctx.beginPath();
            ctx.moveTo(-size / 2, size / 2);
            ctx.lineTo(0, -size / 2);
            ctx.lineTo(size / 2, size / 2);
            ctx.closePath();
            ctx.stroke();
          }
          ctx.restore();
        }

        var shade = ctx.createLinearGradient(0, h * 0.55, 0, h);
        shade.addColorStop(0, 'rgba(0,0,0,0)');
        shade.addColorStop(1, 'rgba(0,0,0,0.86)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, h * 0.4, w, h * 0.6);

        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = '700 ' + Math.round(Math.min(w, h) * 0.052) + 'px "Segoe UI", system-ui, sans-serif';
        var lines = wrapText(ctx, prompt, w * 0.84, 3);
        var lineHeight = Math.round(Math.min(w, h) * 0.075);
        lines.forEach(function (line, index) {
          ctx.fillText(line, w * 0.08, h - Math.round(h * 0.1) - (lines.length - 1 - index) * lineHeight);
        });
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = '600 ' + Math.round(Math.min(w, h) * 0.025) + 'px "Cascadia Code", Consolas, monospace';
        ctx.fillText('XSX AI • YEREL TASLAK • ' + ratio, w * 0.08, h - Math.round(h * 0.04));

        canvas.toBlob(function (blob) {
          if (!blob) { reject(new Error('Yerel taslak oluşturulamadı.')); return; }
          save(blob, { prompt: prompt, style: options.style, ratio: ratio, source: 'local', model: 'yerel-taslak' })
            .then(resolve, reject);
        }, 'image/png');
      } catch (error) {
        reject(error);
      }
    });
  }

  XSX.images = {
    generateAI: generateAI,
    generateLocal: generateLocal,
    list: list,
    get: get,
    remove: remove,
    save: save,
    styles: STYLES
  };
})(window.XSX = window.XSX || {});
