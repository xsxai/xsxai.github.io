/* XSX AI 3.1 — gerçek AI video (Gemini Omni), OpenAI 45 sn kurgu, konuşan karakter ve yerel motor köprüsü */
(function () {
  'use strict';

  var GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
  var OPENAI = 'https://api.openai.com/v1';
  var OMNI_MODELS = ['gemini-omni-1.2-flash', 'gemini-omni-1.1-flash'];
  var TTS_MODELS = ['gpt-4o-mini-tts', 'tts-1'];
  var POLL_MS = 3500;
  var DEADLINE_MS = 3600000;
  var MAX_CLIP = 15;
  var MAX_TOTAL = 240;
  var QUALITY = {
    mobil: { label: 'Mobil 720p', resolution: '720p', width: 960, height: 540, square: 720, fps: 24, bitrate: 3500000, grade: 'clean handheld-friendly framing, simple compositions, battery-friendly motion' },
    sinema: { label: 'Sinema 1080p', resolution: '1080p', width: 1280, height: 720, square: 960, fps: 30, bitrate: 6500000, grade: 'anamorphic 2.39:1 composition, shallow depth of field, dramatic rim light, subtle film grain' },
    ultra: { label: 'Ultra 1080p', resolution: '1080p', width: 1600, height: 900, square: 1080, fps: 30, bitrate: 9000000, grade: 'high-detail cinematic grade, volumetric light, precise lens bloom, rich contrast and clean shadows' }
  };
  var $ = function (id) { return document.getElementById(id); };

  function qualityOf(opts) {
    return QUALITY[opts && opts.quality] || QUALITY.sinema;
  }

  function storyCount(seconds) {
    var s = Number(seconds) || 8;
    if (s >= 180) return 16;
    if (s >= 120) return 12;
    if (s >= 60) return 8;
    if (s >= 40) return 6;
    if (s >= 25) return 4;
    if (s >= 12) return 3;
    return 2;
  }

  function canvasSize(ratio, quality) {
    var q = qualityOf(quality);
    if (ratio === '9:16') return [Math.round(q.width * 9 / 16), q.width];
    if (ratio === '1:1') return [q.square, q.square];
    return [q.width, q.height];
  }

  function S() { return window.XSXS; }
  function V() { return window.XSXV; }

  function keyFor(provider) {
    try { return S() && S().keyFor ? S().keyFor(provider) : ''; } catch (e) { return ''; }
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function clean(text) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  }

  function clip(text, max) {
    var value = clean(text);
    return value.length > max ? value.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : value;
  }

  function detailOf(raw) {
    try {
      var data = JSON.parse(raw);
      return clean(
        (data.error && (data.error.message || data.error.status)) ||
        (data.message) ||
        (data.rai_media_filtered_reasons && String(data.rai_media_filtered_reasons)) ||
        raw
      ).slice(0, 320);
    } catch (e) {
      return clean(raw).slice(0, 320);
    }
  }

  function apiError(status, raw, provider) {
    var detail = detailOf(raw);
    var error = new Error('');
    error.status = status;
    error.detail = detail;
    var p = provider === 'openai' ? 'OpenAI' : 'Gemini';
    if (status === 401) error.message = p + ' anahtarı reddetti. Geçerli bir anahtar gir. (' + detail + ')';
    else if (status === 403) error.message = p + ' bu anahtara izin vermiyor. Faturalandırma, model erişimi ve bölge ayarını kontrol et. (' + detail + ')';
    else if (status === 429) error.message = p + ' kotası doldu. Bir süre bekle veya faturalandırmayı aç. (' + detail + ')';
    else if (status === 404) error.message = p + ' modeli/bitiş noktası bulunamadı. (' + detail + ')';
    else if (status === 400) error.message = p + ' isteği reddetti: ' + detail;
    else error.message = p + ' isteği başarısız (' + status + '): ' + detail;
    return error;
  }

  function requestJSON(url, options, timeoutMs, externalSignal) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs || 120000);
    var onAbort = function () { controller.abort(); };
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', onAbort);
    }
    return fetch(url, {
      method: (options && options.method) || 'GET',
      headers: (options && options.headers) || {},
      body: options && options.body,
      signal: controller.signal,
      cache: 'no-store'
    }).then(function (response) {
      return response.text().then(function (raw) {
        var data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
        return { ok: response.ok, status: response.status, data: data, raw: raw, response: response };
      });
    }).catch(function (error) {
      if (error && error.name === 'AbortError') {
        var stop = new Error('İstek zaman aşımına uğradı veya durduruldu.');
        stop.aborted = true;
        throw stop;
      }
      throw new Error('Sunucuya ulaşılamadı. İnternet, CORS veya güvenlik duvarı engeli olabilir. (' + (error.message || 'ağ hatası') + ')');
    }).then(function (result) {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
      return result;
    }, function (error) {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
      throw error;
    });
  }

  function bytesFromBase64(data) {
    var raw = String(data || '').replace(/^data:[^,]*,/, '');
    var bin = atob(raw);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function blobFromBase64(data, mime) {
    return new Blob([bytesFromBase64(data)], { type: mime || 'video/mp4' });
  }

  function downloadURI(uri, provider) {
    var key = keyFor(provider);
    var url = String(uri || '');
    if (!url) return Promise.reject(new Error('Video adresi boş geldi.'));
    if (!/^https?:/i.test(url)) url = GEMINI + '/' + url.replace(/^\/?(?:v1beta\/)?/, '');
    var headers = provider === 'google' ? { 'x-goog-api-key': key } : { 'Authorization': 'Bearer ' + key };
    return fetch(url, { headers: headers, cache: 'no-store' }).then(function (response) {
      if (!response.ok && provider === 'google') {
        return fetch(url, { cache: 'no-store' }).then(function (second) {
          if (!second.ok) throw new Error('Video dosyası indirilemedi (' + second.status + ').');
          return second.blob();
        });
      }
      if (!response.ok) throw new Error('Video dosyası indirilemedi (' + response.status + ').');
      return response.blob();
    });
  }

  function extractVideo(data) {
    if (!data || typeof data !== 'object') throw new Error('Video yanıtı boş geldi.');
    if (data.output_video && (data.output_video.uri || data.output_video.data)) {
      return { uri: data.output_video.uri || '', data: data.output_video.data || '', mime: data.output_video.mime_type || data.output_video.mimeType || 'video/mp4' };
    }
    var steps = data.steps || [];
    for (var i = 0; i < steps.length; i++) {
      var content = (steps[i] && steps[i].content) || [];
      for (var c = 0; c < content.length; c++) {
        var item = content[c] || {};
        var inline = item.inlineData || item.inline_data;
        if (item.type === 'video' && (item.uri || item.data || (inline && inline.data))) {
          return { uri: item.uri || '', data: item.data || (inline && inline.data) || '', mime: item.mime_type || item.mimeType || (inline && (inline.mimeType || inline.mime_type)) || 'video/mp4' };
        }
        if (inline && inline.data && /^video\//i.test(inline.mimeType || inline.mime_type || '')) {
          return { uri: '', data: inline.data, mime: inline.mimeType || inline.mime_type };
        }
      }
    }
    if (data.output && data.output.video) {
      var out = data.output.video;
      return { uri: out.uri || '', data: out.data || '', mime: out.mime_type || out.mimeType || 'video/mp4' };
    }
    var filtered = data.rai_media_filtered_reasons || data.raiMediaFilteredReasons;
    if (filtered) throw new Error('Video isteği güvenlik filtresine takıldı: ' + clean(filtered).slice(0, 200));
    throw new Error('Model video dosyası döndürmedi.');
  }

  function geminiPrompt(prompt, opts) {
    opts = opts || {};
    var parts = [];
    var style = opts.meme
      ? 'Internet meme energy: exaggerated comic reaction, punch-in zooms, absurd but friendly humor, bold caption composition, expressive faces.'
      : 'Cinematic, high quality, coherent motion, natural lighting, detailed environment.';
    parts.push('Create a ' + (opts.seconds || 8) + '-second ' + (opts.ratio === '9:16' ? 'vertical 9:16' : opts.ratio === '1:1' ? 'square 1:1' : 'horizontal 16:9') + ' video.');
    if (opts.character !== false) {
      parts.push('Include one original, charismatic human character (not a real celebrity or real person) who looks directly into the camera and speaks Turkish with clear lip-sync, natural facial expressions and expressive hand gestures. The character must be the visual anchor of the shot.');
    }
    if (opts.dialogue) {
      parts.push('The character says in Turkish: "' + clip(opts.dialogue, 260) + '". The mouth movement must match the spoken Turkish words.');
    }
    if (opts.ambientOnly) {
      parts.push('Audio: only room tone, footsteps, wind, city ambience and a soft cinematic bed. No dialogue, no voice-over, no singing.');
    } else if (opts.character !== false) {
      parts.push('Audio: clear Turkish dialogue from the character, natural room tone and a subtle cinematic bed. Native synchronized audio.');
    } else {
      parts.push('Audio: cinematic ambient sound and a subtle music bed. No dialogue.');
    }
    parts.push('Scene: ' + clip(prompt, 900));
    parts.push(style);
    parts.push('Cinematography: ' + qualityOf(opts).grade + '. Smooth motivated camera motion, stable subject tracking, physically consistent shadows, clean edges, no warping or flicker.');
    if (opts.chapter) parts.push('Storyboard chapter: ' + clip(opts.chapter, 180) + '. Build a clear beginning, middle and payoff across the scene.');
    if (opts.continuity) parts.push('Continuity: ' + clip(opts.continuity, 500));
    parts.push('No on-screen text overlays, no captions, no subtitles, no watermark, no logo, no user interface, no borders.');
    return parts.join('\n');
  }

  function interactionBody(model, prompt, opts) {
    var ratio = opts.ratio === '9:16' ? '9:16' : opts.ratio === '1:1' ? '1:1' : '16:9';
    var seconds = Math.max(3, Math.min(MAX_CLIP, Math.round(opts.seconds || 8)));
    var body = {
      model: model,
      input: prompt,
      response_format: {
        type: 'video',
        aspect_ratio: ratio === '1:1' ? '16:9' : ratio,
        resolution: opts.resolution === '1080p' || qualityOf(opts).resolution === '1080p' ? '1080p' : '720p',
        duration: seconds + 's'
      }
    };
    if (opts.deliveryURI !== false) body.response_format.delivery = 'uri';
    return body;
  }

  function pollInteraction(id, opts) {
    var started = Date.now();
    function step() {
      if (opts.signal && opts.signal.aborted) {
        var stop = new Error('Video üretimi durduruldu.');
        stop.aborted = true;
        throw stop;
      }
      if (Date.now() - started > (opts.deadline || DEADLINE_MS)) {
        throw new Error('Video üretimi zaman aşımına uğradı. Daha kısa bir süre dene veya yerel motoru kullan.');
      }
      if (opts.onProgress) opts.onProgress('Sahne üretiliyor… ' + Math.round((Date.now() - started) / 1000) + ' sn');
      return requestJSON(GEMINI + '/interactions/' + encodeURIComponent(id) + '?key=' + encodeURIComponent(keyFor('google')), null, 90000, opts.signal).then(function (result) {
        if (!result.ok) throw apiError(result.status, result.raw, 'google');
        var data = result.data || {};
        if (data.status === 'completed') return data;
        if (data.status === 'failed') {
          throw new Error('Video üretimi başarısız: ' + detailOf(JSON.stringify(data.error || data)));
        }
        return delay(POLL_MS).then(step);
      });
    }
    return Promise.resolve().then(step);
  }

  function createInteraction(model, prompt, opts) {
    var url = GEMINI + '/interactions?key=' + encodeURIComponent(keyFor('google'));
    var body = interactionBody(model, prompt, opts);
    if (opts.onProgress) opts.onProgress('Gemini Omni sahnesi oluşturuluyor…');
    return requestJSON(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, 360000, opts.signal).then(function (result) {
      if (!result.ok && result.status === 400 && body.response_format.delivery) {
        delete body.response_format.delivery;
        return requestJSON(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }, 360000, opts.signal);
      }
      return result;
    }).then(function (result) {
      if (!result.ok) throw apiError(result.status, result.raw, 'google');
      var data = result.data || {};
      if (data.error) throw apiError(400, result.raw, 'google');
      if (!data.id && !data.steps && !data.output_video) throw new Error('Video işlemi başlatılamadı.');
      return data;
    });
  }

  function geminiClip(prompt, opts) {
    opts = opts || {};
    var models = (opts.models || OMNI_MODELS).slice();
    var lastError = null;
    function attempt(index) {
      if (index >= models.length) throw lastError || new Error('Gemini Omni modeli yanıt vermedi.');
      var model = models[index];
      var full = geminiPrompt(prompt, opts);
      return createInteraction(model, full, opts).then(function (data) {
        if (data.status && data.status !== 'completed' && data.id) return pollInteraction(data.id, opts);
        return data;
      }).then(function (finished) {
        var payload = extractVideo(finished);
        if (opts.onProgress) opts.onProgress('Video dosyası hazırlanıyor…');
        if (payload.data) return { blob: blobFromBase64(payload.data, payload.mime), mime: payload.mime, model: model, seconds: opts.seconds || 8 };
        return downloadURI(payload.uri, 'google').then(function (blob) {
          return { blob: blob, mime: blob.type || payload.mime || 'video/mp4', model: model, seconds: opts.seconds || 8 };
        });
      }).catch(function (error) {
        lastError = error;
        if (error.aborted) throw error;
        if (error.status === 401 || error.status === 403 || error.status === 429) throw error;
        if (opts.onProgress) opts.onProgress(model + ' olmadı; sıradaki model deneniyor…');
        return attempt(index + 1);
      });
    }
    return Promise.resolve().then(function () { return attempt(0); });
  }

  function localLines(prompt, seconds) {
    var theme = clip(prompt || 'yapay zekâ dünyası', 80);
    var pool = [
      'Selam, ben Nova. Bugün sana şunu getirdim: ' + theme + '.',
      'Bak, burada işler biraz karıştı ama ben toparladım.',
      'Bu sahneyi görünce beynim kısa devre yaptı, dürüst olayım.',
      'Herkes panik yapmasın; plan hâlâ ayakta.',
      'Sahne güzel, ama benim esprilerim daha güzel.',
      'Tamam, bu kadar yeter. Beğendiysen videoyu kaydet, arkadaşına gönder.',
      'Sahne değişti ama hikâye aynı: ' + theme + ' etrafında dönüp duruyoruz.',
      'İkinci perde başladı; kamera biraz daha yakınlaşsın.',
      'Bu bölümde her şey biraz daha büyük ve biraz daha çılgın.',
      'Nabzı biraz düşürelim; son vuruşa hazırlanıyoruz.',
      'Son sahne: karakter kameraya bakıp şunu der: görüşmek üzere.'
    ];
    var count = storyCount(seconds);
    var out = [];
    for (var i = 0; i < count; i++) out.push(pool[i % pool.length]);
    return out;
  }

  function parseJSON(text) {
    var raw = String(text || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    try { return JSON.parse(raw); } catch (e) { /* dene */ }
    var start = raw.indexOf('{');
    var end = raw.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try { return JSON.parse(raw.slice(start, end + 1)); } catch (e) { /* dene */ }
    }
    return null;
  }

  function openAIScript(prompt, seconds, opts) {
    opts = opts || {};
    var count = storyCount(seconds);
    var fallback = {
      baslik: clip(prompt, 48) || 'Nova ile 45 saniye',
      replikler: localLines(prompt, seconds),
      sahneler: localLines(prompt, seconds)
    };
    if (!keyFor('openai') || !S() || !S().generate) return Promise.resolve({ title: fallback.baslik, lines: fallback.replikler, scenes: fallback.sahneler, source: 'local' });
    var system = 'Sen XSX AI Nova için kısa video senaristisin. Türkçe, doğal, esprili ve meme enerjili replikler yazarsın. ' +
      'Yanıtını SADECE geçerli JSON olarak ver: {"baslik":"kısa başlık","replikler":["..."],"sahneler":["..."]}. ' +
      'replikler ve sahneler aynı uzunlukta olmalı. Her replik 5-9 saniyede okunacak kadar kısa olmalı. ' +
      'Replikler bir karakterin kameraya doğrudan konuşması gibi, samimi ve komik olsun. Hakaret, nefret söylemi, cinsellik, tehdit veya gerçek kişi taklidi yok. ' +
      'Uzun kurgularda sahneler birbirini izleyen bölümler gibi ilerlesin; aynı karakter ve mekân korunsun, tekrar etme.';
    var user = 'Konu: ' + prompt + '\nSüre: ' + seconds + ' saniye\nReplik sayısı: ' + count + '\nSahneleri de aynı sayıda yaz.';
    return S().generate({
      system: system,
      contents: [{ role: 'user', parts: [{ text: user }] }],
      temperature: 0.9,
      maxTokens: count > 8 ? 2600 : 900,
      signal: opts.signal
    }).then(function (res) {
      var parsed = parseJSON(res.text);
      if (!parsed) return { title: fallback.baslik, lines: fallback.replikler, scenes: fallback.sahneler, source: 'local' };
      var lines = Array.isArray(parsed.replikler) ? parsed.replikler.map(clean).filter(Boolean) : [];
      var scenes = Array.isArray(parsed.sahneler) ? parsed.sahneler.map(clean).filter(Boolean) : [];
      if (!lines.length) lines = fallback.replikler;
      while (scenes.length < lines.length) scenes.push(lines[scenes.length] || prompt);
      return {
        title: clean(parsed.baslik) || fallback.baslik,
        lines: lines.slice(0, count),
        scenes: scenes.slice(0, count),
        source: 'openai',
        model: res.model
      };
    }).catch(function () {
      return { title: fallback.baslik, lines: fallback.replikler, scenes: fallback.sahneler, source: 'local' };
    });
  }

  function pcmToWav(base64, rate) {
    var pcm = bytesFromBase64(base64);
    var sampleRate = rate || 24000;
    var header = new ArrayBuffer(44);
    var view = new DataView(header);
    function writeString(offset, text) { for (var i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); }
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + pcm.length, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, pcm.length, true);
    var wav = new Uint8Array(44 + pcm.length);
    wav.set(new Uint8Array(header), 0);
    wav.set(pcm, 44);
    return new Blob([wav], { type: 'audio/wav' });
  }

  function openAITTS(text, opts) {
    var key = keyFor('openai');
    if (!key) return Promise.reject(new Error('OpenAI TTS için anahtar yok.'));
    function attempt(index) {
      if (index >= TTS_MODELS.length) throw new Error('OpenAI TTS modeli bulunamadı.');
      var body = {
        model: TTS_MODELS[index],
        input: clip(text, 3500),
        voice: (opts && opts.voice) || 'alloy',
        response_format: 'mp3',
        instructions: 'Türkçe konuş. Enerjik, samimi, hafif alaycı ve net telaffuzlu bir video anlatıcısı gibi oku. Kelimeleri yutma.'
      };
      function call(payload) {
        return requestJSON(OPENAI + '/audio/speech', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
          body: JSON.stringify(payload)
        }, 120000, opts && opts.signal).then(function (result) {
          if (!result.ok && result.status === 400 && payload.instructions) {
            delete payload.instructions;
            return call(payload);
          }
          if (!result.ok) throw apiError(result.status, result.raw, 'openai');
          return result.response.blob();
        });
      }
      return call(body).catch(function (error) {
        if (error.aborted || error.status === 401 || error.status === 429) throw error;
        if (index + 1 < TTS_MODELS.length) return attempt(index + 1);
        throw error;
      });
    }
    return Promise.resolve().then(function () { return attempt(0); });
  }

  function geminiTTS(text, opts) {
    var key = keyFor('google');
    if (!key) return Promise.reject(new Error('Gemini TTS için anahtar yok.'));
    var models = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
    function attempt(index) {
      if (index >= models.length) throw new Error('Gemini TTS modeli bulunamadı.');
      var url = GEMINI + '/models/' + encodeURIComponent(models[index]) + ':generateContent?key=' + encodeURIComponent(key);
      return requestJSON(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: clip(text, 3500) }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
          }
        })
      }, 120000, opts && opts.signal).then(function (result) {
        if (!result.ok) throw apiError(result.status, result.raw, 'google');
        var data = result.data || {};
        var parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
        for (var i = 0; i < parts.length; i++) {
          var inline = parts[i].inlineData || parts[i].inline_data;
          if (inline && inline.data) {
            var mime = inline.mimeType || inline.mime_type || 'audio/L16;rate=24000';
            var rate = /rate=(\d+)/i.exec(mime);
            if (/pcm|l16/i.test(mime)) return pcmToWav(inline.data, rate ? Number(rate[1]) : 24000);
            return blobFromBase64(inline.data, mime);
          }
        }
        throw new Error('Gemini TTS ses dosyası döndürmedi.');
      }).catch(function (error) {
        if (index + 1 < models.length) return attempt(index + 1);
        throw error;
      });
    }
    return Promise.resolve().then(function () { return attempt(0); });
  }

  function decodeAudio(blob) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.reject(new Error('Bu tarayıcı ses çözmeyi desteklemiyor.'));
    var ac = new AC();
    return blob.arrayBuffer().then(function (buffer) {
      return new Promise(function (resolve, reject) {
        ac.decodeAudioData(buffer, function (audio) { resolve({ audio: audio, context: ac }); }, function () { reject(new Error('Ses dosyası çözülemedi.')); });
      });
    });
  }

  function concatAudio(buffers, gap) {
    if (!buffers.length) return null;
    var rate = buffers[0].sampleRate;
    var channels = Math.min(2, Math.max(1, buffers[0].numberOfChannels));
    var gapSamples = Math.round((gap || 0) * rate);
    var total = buffers.reduce(function (n, b) { return n + b.length; }, 0) + gapSamples * Math.max(0, buffers.length - 1);
    var AC = window.AudioContext || window.webkitAudioContext;
    var out = new AC().createBuffer(channels, total, rate);
    var offset = 0;
    buffers.forEach(function (b, index) {
      for (var ch = 0; ch < channels; ch++) {
        var src = b.getChannelData(Math.min(ch, b.numberOfChannels - 1));
        out.getChannelData(ch).set(src, offset);
      }
      offset += b.length;
      if (index < buffers.length - 1) offset += gapSamples;
    });
    return out;
  }

  function buildVoice(lines, opts) {
    opts = opts || {};
    var seconds = Math.max(3, Number(opts.seconds) || 8);
    var provider = keyFor('openai') ? 'openai' : keyFor('google') ? 'google' : '';
    if (!provider) {
      return Promise.resolve({ buffer: null, provider: '', lines: estimateLines(lines, seconds), note: 'Ses için Gemini veya OpenAI anahtarı yok; video altyazılı ve sessiz olacak.' });
    }
    var voiceCap = seconds >= 120 ? 16 : seconds >= 60 ? 12 : 8;
    var speechLines = lines.slice(0, voiceCap).map(function (line) { return clip(line, 420); }).filter(Boolean);
    if (!speechLines.length) speechLines = ['XSX AI'];
    function tts(text) { return provider === 'openai' ? openAITTS(text, opts) : geminiTTS(text, opts); }
    var buffers = [];
    var aligned = true;
    function decodeInto(blob) {
      return decodeAudio(blob).then(function (decoded) {
        var audio = decoded.audio;
        try { decoded.context.close(); } catch (e) { /* yoksay */ }
        return audio;
      });
    }
    function next(index) {
      if (index >= speechLines.length) return Promise.resolve();
      return tts(speechLines[index]).then(function (blob) {
        return decodeInto(blob).then(function (audio) { buffers.push(audio); return next(index + 1); });
      }).catch(function (error) {
        if (error.aborted) throw error;
        aligned = false;
        return tts(speechLines.join(' ')).then(function (blob) {
          return decodeInto(blob).then(function (audio) { buffers = [audio]; });
        }).catch(function () { buffers = []; });
      });
    }
    return next(0).then(function () {
      if (!buffers.length) {
        return { buffer: null, provider: '', lines: estimateLines(lines, seconds), note: 'Ses üretilemedi; video altyazılı ve sessiz devam ediyor.' };
      }
      var rate = buffers[0].sampleRate;
      var channels = Math.min(2, Math.max(1, buffers[0].numberOfChannels));
      var speech = buffers.reduce(function (n, b) { return n + b.length; }, 0);
      var gap = aligned
        ? Math.max(0.18, Math.min(1.2, (seconds - speech / rate) / Math.max(2, buffers.length + 1)))
        : 0.2;
      var total = Math.max(seconds, speech / rate + gap * 2 + 0.25);
      var AC = window.AudioContext || window.webkitAudioContext;
      var out = new AC().createBuffer(channels, Math.ceil(total * rate), rate);
      var cursor = gap;
      var timeline = [];
      buffers.forEach(function (b, index) {
        for (var ch = 0; ch < channels; ch++) {
          out.getChannelData(ch).set(b.getChannelData(Math.min(ch, b.numberOfChannels - 1)), Math.round(cursor * rate));
        }
        if (aligned && speechLines[index]) {
          timeline.push({ text: speechLines[index], start: cursor, end: cursor + b.length / rate });
        }
        cursor += b.length / rate + gap;
      });
      return {
        buffer: out,
        provider: provider,
        lines: timeline.length ? timeline : estimateLines(lines, seconds, out.duration),
        blob: null,
        seconds: out.duration
      };
    }).catch(function (error) {
      if (error.aborted) throw error;
      return { buffer: null, provider: '', lines: estimateLines(lines, seconds), note: 'Ses üretilemedi (' + error.message + '); video altyazılı devam ediyor.' };
    });
  }

  function estimateLines(lines, seconds, audioDuration) {
    var total = audioDuration || Math.max(3, Number(seconds) || 8);
    var weights = lines.map(function (line) { return Math.max(8, line.length); });
    var sum = weights.reduce(function (a, b) { return a + b; }, 0) || 1;
    var cursor = 0;
    return lines.map(function (line, index) {
      var dur = total * (weights[index] / sum);
      var item = { text: line, start: cursor, end: Math.min(total, cursor + dur) };
      cursor += dur;
      return item;
    });
  }

  function pickMime(withAudio) {
    var list = withAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < list.length; i++) {
      try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* yoksay */ }
    }
    return '';
  }

  function loadVideo(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var video = document.createElement('video');
      video.src = url;
      video.playsInline = true;
      video.preload = 'auto';
      video.muted = false;
      video.volume = 1;
      video.onloadedmetadata = function () { resolve({ video: video, url: url }); };
      video.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Video klipi açılamadı.')); };
      setTimeout(function () { if (!video.videoWidth) { URL.revokeObjectURL(url); reject(new Error('Video klipi zamanında yüklenmedi.')); } }, 20000);
    });
  }

  function drawRounded(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapText(ctx, text, maxWidth) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [];
    var current = '';
    words.forEach(function (word) {
      var next = current ? current + ' ' + word : word;
      if (ctx.measureText(next).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    });
    if (current) lines.push(current);
    return lines;
  }

  function drawCaption(ctx, w, h, text, opts) {
    if (!text) return;
    var m = Math.min(w, h);
    var meme = opts.meme;
    var font = meme
      ? '900 ' + Math.round(m * 0.062) + 'px Impact, "Arial Black", system-ui, sans-serif'
      : '700 ' + Math.round(m * 0.034) + 'px system-ui, "Segoe UI", sans-serif';
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var lines = wrapText(ctx, text, w * (meme ? 0.88 : 0.82)).slice(0, 3);
    var lineH = m * (meme ? 0.075 : 0.046);
    var boxH = lines.length * lineH + m * 0.035;
    var y0 = h - boxH - m * 0.055;
    if (!meme) {
      ctx.fillStyle = 'rgba(0,0,0,.62)';
      drawRounded(ctx, w * 0.07, y0, w * 0.86, boxH, m * 0.02);
      ctx.fill();
      ctx.fillStyle = '#fff';
      lines.forEach(function (line, i) { ctx.fillText(line, w / 2, y0 + m * 0.0175 + lineH * (i + 0.5)); });
    } else {
      ctx.lineWidth = Math.max(4, m * 0.008);
      ctx.strokeStyle = '#000';
      ctx.fillStyle = '#fff';
      lines.forEach(function (line, i) {
        var y = y0 + lineH * (i + 0.5);
        ctx.strokeText(line.toLocaleUpperCase('tr-TR'), w / 2, y);
        ctx.fillText(line.toLocaleUpperCase('tr-TR'), w / 2, y);
      });
    }
    ctx.restore();
  }

  function drawStitchFrame(ctx, w, h, video, elapsed, opts) {
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, w, h);
    var layers = [];
    if (opts.prevVideo && opts.prevVideo.videoWidth) layers.push({ video: opts.prevVideo, alpha: 1 - (typeof opts.fade === 'number' ? opts.fade : 1) });
    if (video && video.videoWidth) layers.push({ video: video, alpha: opts.prevVideo ? (typeof opts.fade === 'number' ? opts.fade : 1) : 1 });
    layers.forEach(function (layer) {
      if (layer.alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      var vw = layer.video.videoWidth, vh = layer.video.videoHeight;
      var scale = Math.max(w / vw, h / vh);
      var dw = vw * scale, dh = vh * scale;
      ctx.drawImage(layer.video, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.restore();
    });
    if (window.XSXVFX) {
      window.XSXVFX.apply(ctx, w, h, elapsed, opts.seconds || 45, {
        fx: opts.fx, level: opts.fxLevel, seed: 23
      });
    }
    var m = Math.min(w, h);
    if (elapsed < 2.4 && opts.title) {
      var a = Math.min(1, elapsed / 0.4) * Math.min(1, (2.4 - elapsed) / 0.5);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(0, h * 0.36, w, h * 0.2);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.round(m * 0.07) + 'px system-ui, "Segoe UI", sans-serif';
      ctx.fillText(opts.title, w / 2, h * 0.46);
      ctx.restore();
    }
    var current = null;
    (opts.lines || []).forEach(function (line) { if (elapsed >= line.start && elapsed <= line.end) current = line.text; });
    if (current) drawCaption(ctx, w, h, current, opts);
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#fff';
    ctx.font = '700 ' + Math.round(m * 0.022) + 'px system-ui, "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('XSX AI 3.1 · NOVA', w - m * 0.03, m * 0.045);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,45,45,.9)';
    ctx.fillRect(0, h - 5, w * Math.min(1, elapsed / (opts.seconds || 45)), 5);
  }

  function stitch(clips, opts) {
    opts = opts || {};
    if (!clips.length) return Promise.reject(new Error('Birleştirilecek video klipi yok.'));
    var q = qualityOf(opts);
    var size = canvasSize(opts.ratio, opts);
    var w = size[0], h = size[1];
    var canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext('2d');
    var stream = canvas.captureStream(q.fps);
    var AC = window.AudioContext || window.webkitAudioContext;
    var ac = null;
    var dest = null;
    var voiceSource = null;
    if (AC) {
      try {
        ac = new AC();
        if (ac.state === 'suspended') ac.resume();
        dest = ac.createMediaStreamDestination();
        dest.stream.getAudioTracks().forEach(function (track) { stream.addTrack(track); });
        if (opts.voiceBuffer) {
          voiceSource = ac.createBufferSource();
          voiceSource.buffer = opts.voiceBuffer;
          voiceSource.connect(dest);
        }
      } catch (e) { ac = null; dest = null; }
    }
    var withAudio = stream.getAudioTracks().length > 0;
    var mime = pickMime(withAudio);
    var recorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: q.bitrate } : { videoBitsPerSecond: q.bitrate });
    } catch (e) {
      if (ac) ac.close();
      return Promise.reject(new Error('Tarayıcı video kaydını başlatamadı.'));
    }
    var chunks = [];
    var finished = false;
    var aborted = false;
    var total = Math.max(3, Number(opts.seconds) || 45);
    var startAt = 0;
    var progressTimer = null;

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(progressTimer);
      if (recorder.state !== 'inactive') recorder.stop();
    }

    return new Promise(function (resolve, reject) {
      recorder.ondataavailable = function (event) { if (event.data && event.data.size) chunks.push(event.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (track) { track.stop(); });
        if (ac) ac.close();
        if (aborted) {
          var stop = new Error('Durduruldu.');
          stop.aborted = true;
          reject(stop);
          return;
        }
        var type = (recorder.mimeType || mime || 'video/webm').split(';')[0];
        var blob = new Blob(chunks, { type: type });
        if (!blob.size) { reject(new Error('Video kaydı boş çıktı.')); return; }
        resolve({ blob: blob, mime: type, ext: /mp4/.test(type) ? 'mp4' : 'webm', width: w, height: h, seconds: total, audio: withAudio, canvas: canvas, fx: opts.fx || 'sinema', fxLevel: typeof opts.fxLevel === 'number' ? opts.fxLevel : 70, quality: opts.quality || 'sinema', fps: q.fps });
      };
      if (opts.signal) opts.signal.addEventListener('abort', function () { aborted = true; finish(); });

      /* Uzun kurgularda 16 klip birden bellekte tutulmaz: yalnızca oynatılan
         ve bir sonraki klip yüklenir. Böylece 4 dakikalık film telefonlarda
         da çalışır. Geçişlerde kısa çapraz erime uygulanır. */
      var videos = [];
      var loading = {};
      var FADE = 0.42;
      function loadAt(index) {
        if (index < 0 || index >= clips.length) return null;
        if (videos[index]) return videos[index];
        if (loading[index]) return null;
        loading[index] = true;
        loadVideo(clips[index].blob).then(function (record) {
          videos[index] = record;
          loading[index] = false;
          if (opts.onProgress && index === 0) opts.onProgress('Klip 1/' + clips.length + ' hazır');
        }).catch(function () {
          videos[index] = null;
          loading[index] = false;
        });
        return null;
      }
      function playAll() {
        return Promise.resolve().then(function () {
          recorder.start(250);
          startAt = performance.now();
          if (voiceSource) voiceSource.start(ac.currentTime + 0.12);
          loadAt(0);
          loadAt(1);
          var elapsed = 0;
          var index = -1;
          var current = null;
          var currentGain = null;
          var previous = null;
          var previousGain = null;
          var previousIndex = -1;
          var switchAt = 0;

          function releasePrevious() {
            if (previous) {
              try { previous.video.pause(); } catch (e) { /* yoksay */ }
              try { previous.video.removeAttribute('src'); previous.video.load(); } catch (e) { /* yoksay */ }
              try { URL.revokeObjectURL(previous.url); } catch (e) { /* yoksay */ }
              if (previousIndex >= 0) videos[previousIndex] = null;
              previous = null;
              previousIndex = -1;
            }
            if (previousGain && ac) {
              try { previousGain.disconnect(); } catch (e) { /* yoksay */ }
              previousGain = null;
            }
          }

          function step() {
            if (finished) return;
            elapsed = (performance.now() - startAt) / 1000;
            if (elapsed >= total) {
              var lastOpts = { lines: opts.lines, title: opts.title, meme: opts.meme, seconds: total, fx: opts.fx, fxLevel: opts.fxLevel };
              drawStitchFrame(ctx, w, h, current && current.video.readyState >= 2 ? current.video : null, total, lastOpts);
              if (opts.onProgress) opts.onProgress('Son kare yazılıyor…', 1);
              setTimeout(finish, 250);
              return;
            }
            var targetIndex = 0;
            var cursor = 0;
            for (var i = 0; i < clips.length; i++) {
              var len = Math.min(clips[i].seconds || 8, total - cursor);
              if (elapsed < cursor + len) { targetIndex = i; break; }
              cursor += len;
              targetIndex = i + 1;
            }
            if (targetIndex !== index) {
              releasePrevious();
              previous = current;
              previousGain = currentGain;
              previousIndex = index;
              switchAt = elapsed;
              if (previousGain) { try { previousGain.gain.value = 0; } catch (e) { /* yoksay */ } }
              current = null;
              currentGain = null;
              index = targetIndex;
              loadAt(index + 1);
            }
            var record = loadAt(index);
            if (record && !current) {
              current = record;
              if (ac && dest) {
                try {
                  var source = ac.createMediaElementSource(current.video);
                  currentGain = ac.createGain();
                  currentGain.gain.value = opts.clipAudio === false ? 0 : (opts.clipAudio || 0.22);
                  source.connect(currentGain);
                  currentGain.connect(dest);
                } catch (e) { currentGain = null; }
              }
              current.video.muted = !ac;
              current.video.currentTime = 0;
              var play = current.video.play();
              if (play && play.catch) play.catch(function () { current.video.muted = true; current.video.play().catch(function () {}); });
            }
            var alpha = previous ? Math.min(1, Math.max(0, (elapsed - switchAt) / FADE)) : 1;
            var sourceVideo = current && current.video.readyState >= 2 ? current.video : null;
            if (!sourceVideo && previous && previous.video.readyState >= 2) sourceVideo = previous.video;
            drawStitchFrame(ctx, w, h, sourceVideo, elapsed, {
              lines: opts.lines, title: opts.title, meme: opts.meme, seconds: total,
              fx: opts.fx, fxLevel: opts.fxLevel,
              prevVideo: previous && alpha < 1 && previous.video.readyState >= 2 ? previous.video : null,
              fade: previous ? alpha : 1
            });
            if (previous && alpha >= 1) releasePrevious();
            if (opts.onProgress) opts.onProgress('Kurgu kaydediliyor… %' + Math.round((elapsed / total) * 100), elapsed / total);
            setTimeout(step, 1000 / q.fps);
          }
          step();
        });
      }

      playAll().catch(function (error) {
        finish();
        reject(error);
      });
    });
  }

  function localGenerate(prompt, opts) {
    var v = V();
    if (!v || !v.create) return Promise.reject(new Error('Yerel video motoru yüklenemedi.'));
    return v.create(prompt, {
      ratio: opts.ratio,
      seconds: opts.seconds,
      music: opts.music !== false,
      aiFrame: false,
      dim: opts.dim || '3d',
      image: opts.image || null,
      character: opts.character !== false,
      meme: !!opts.meme,
      lines: opts.lines || null,
      voiceBuffer: opts.voiceBuffer || null,
      title: opts.title || '',
      version: '3.1',
      fx: opts.fx, fxLevel: opts.fxLevel, quality: opts.quality,
      signal: opts.signal,
      onStage: function (name, detail) {
        if (opts.onProgress) {
          if (name === 'plan') opts.onProgress('Sahne planı yazılıyor…', 0.03);
          else if (name === 'motor') opts.onProgress('3D motoru hazırlanıyor…', 0.05);
          else if (name === 'canvas') opts.onProgress('Canlı önizleme hazır…', 0.08);
          else if (name === 'cizim') opts.onProgress('Konuşan karakter çiziliyor… %' + Math.round((detail || 0) * 100), 0.08 + (detail || 0) * 0.92);
        }
      }
    }).then(function (out) {
      out.engine = 'local';
      out.visualEngine = 'local';
      return out;
    });
  }

  function generateGemini(prompt, opts) {
    opts = opts || {};
    var seconds = Math.max(3, Math.min(MAX_TOTAL, Number(opts.seconds) || 8));
    var count = Math.max(1, Math.ceil(seconds / MAX_CLIP));
    var per = Math.min(MAX_CLIP, Math.ceil(seconds / count));
    var script = opts.script || null;
    var prepare = script ? Promise.resolve(script) : openAIScript(prompt, seconds, opts);
    return prepare.then(function (story) {
      var clips = [];
      function next(index) {
        if (index >= count) {
          return stitch(clips, {
            ratio: opts.ratio, seconds: seconds, title: story.title, lines: opts.captions !== false ? estimateLines(story.lines, seconds) : null,
            meme: !!opts.meme, clipAudio: 0.9, signal: opts.signal,
            fx: opts.fx, fxLevel: opts.fxLevel, quality: opts.quality,
            onProgress: function (detail, pct) { if (opts.onProgress) opts.onProgress(detail, 0.8 + (pct || 0) * 0.2); }
          }).then(function (out) {
            out.engine = 'gemini';
            out.visualEngine = 'gemini';
            out.script = story;
            out.clips = clips;
            out.model = clips[0] && clips[0].model ? clips[0].model : '';
            return out;
          });
        }
        var line = story.lines[index % story.lines.length] || '';
        var scene = story.scenes[index % story.scenes.length] || prompt;
        var clipSeconds = Math.min(per, seconds - index * per);
        if (clipSeconds < 3) clipSeconds = 3;
        if (opts.onProgress) opts.onProgress('Gemini Omni klipi ' + (index + 1) + '/' + count + ' üretiliyor…', 0.05 + (index / count) * 0.75);
        return geminiClip(scene, {
          ratio: opts.ratio,
          seconds: clipSeconds,
          character: opts.character !== false,
          meme: !!opts.meme,
          dialogue: opts.character !== false ? line : '',
          continuity: index === 0 ? 'Opening shot. Establish the character and location.' : 'Same character, same outfit, same location, continuous time of day. Continue seamlessly from the previous shot.',
          chapter: 'Bölüm ' + (index + 1) + '/' + count + ': ' + (story.scenes[index % story.scenes.length] || prompt),
          quality: opts.quality,
          deadline: 300000,
          signal: opts.signal,
          onProgress: function (detail) { if (opts.onProgress) opts.onProgress(detail, 0.05 + (index / count) * 0.75); }
        }).then(function (result) {
          result.seconds = clipSeconds;
          clips.push(result);
          return next(index + 1);
        });
      }
      return next(0).then(function (out) {
        out.script = story;
        out.engine = 'gemini';
        out.visualEngine = 'gemini';
        out.seconds = seconds;
        out.notes = [];
        if (story.source === 'local') out.notes.push('Senaryo yerel olarak yazıldı; Gemini anahtarı sadece görüntü için kullanıldı.');
        if (opts.character === false) out.notes.push('Konuşan karakter kapalı; video doğal sesle üretildi.');
        return out;
      });
    });
  }

  function generateOpenAI45(prompt, opts) {
    opts = opts || {};
    var seconds = Math.max(8, Math.min(MAX_TOTAL, Number(opts.seconds) || 45));
    var notes = [];
    return openAIScript(prompt, seconds, opts).then(function (story) {
      return buildVoice(story.lines, { seconds: seconds, signal: opts.signal, voice: opts.voice }).then(function (voice) {
        if (voice.note) notes.push(voice.note);
        var finalSeconds = Math.max(seconds, Math.min(MAX_TOTAL, Math.ceil((voice.buffer ? voice.buffer.duration : 0) + 0.4)));
        if (finalSeconds > seconds + 1) notes.push('Seslendirme ' + finalSeconds + ' saniye sürdü; kurgu konuşma bitmeden kesilmedi.');
        var canGemini = !!keyFor('google');
        if (canGemini) {
          var count = Math.max(1, Math.ceil(finalSeconds / MAX_CLIP));
          var per = Math.min(MAX_CLIP, Math.ceil(finalSeconds / count));
          var clips = [];
          function next(index) {
            if (index >= count) {
              return stitch(clips, {
                ratio: opts.ratio, seconds: finalSeconds, title: story.title, lines: voice.lines,
                meme: !!opts.meme, clipAudio: 0.16, voiceBuffer: voice.buffer, signal: opts.signal,
                fx: opts.fx, fxLevel: opts.fxLevel, quality: opts.quality,
                onProgress: function (detail, pct) { if (opts.onProgress) opts.onProgress(detail, 0.78 + (pct || 0) * 0.22); }
              }).then(function (out) {
                out.engine = 'openai45';
                out.visualEngine = 'gemini';
                out.script = story;
                out.voiceProvider = voice.provider;
                out.notes = notes;
                out.clips = clips;
                out.model = clips[0] && clips[0].model ? clips[0].model : '';
                return out;
              });
            }
            var line = story.lines[index % story.lines.length] || '';
            var scene = story.scenes[index % story.scenes.length] || prompt;
            var clipSeconds = Math.min(per, finalSeconds - index * per);
            if (clipSeconds < 3) clipSeconds = 3;
            if (opts.onProgress) opts.onProgress('OpenAI senaryosu + Gemini görüntüsü ' + (index + 1) + '/' + count + '…', 0.12 + (index / count) * 0.64);
            return geminiClip(scene, {
              ratio: opts.ratio,
              seconds: clipSeconds,
              character: opts.character !== false,
              meme: !!opts.meme,
              dialogue: '',
              ambientOnly: true,
              continuity: index === 0 ? 'Opening shot. Establish the character and location.' : 'Same character, same outfit, same location. Continue seamlessly from the previous shot.',
              chapter: 'Bölüm ' + (index + 1) + '/' + count + ': ' + (story.scenes[index % story.scenes.length] || prompt),
              quality: opts.quality,
              deadline: 300000,
              signal: opts.signal,
              onProgress: function (detail) { if (opts.onProgress) opts.onProgress(detail, 0.12 + (index / count) * 0.64); }
            }).then(function (result) {
              result.seconds = clipSeconds;
              clips.push(result);
              return next(index + 1);
            }).catch(function (error) {
              if (error.aborted) throw error;
              notes.push('Gemini görüntüsü alınamadı (' + error.message + '); yerel konuşan karakter motoruna geçildi.');
              return null;
            });
          }
          return next(0).then(function (out) {
            if (out) return out;
            return localFallback();
          });
        }
        return localFallback();

        function localFallback() {
          if (opts.onProgress) opts.onProgress('Yerel konuşan karakter sahnesi çiziliyor…', 0.1);
          return localGenerate(prompt, {
            ratio: opts.ratio,
            seconds: finalSeconds,
            music: opts.music !== false,
            dim: opts.dim || '3d',
            character: opts.character !== false,
            meme: !!opts.meme,
            lines: voice.lines,
            voiceBuffer: voice.buffer,
            title: story.title,
            fx: opts.fx, fxLevel: opts.fxLevel, quality: opts.quality,
            signal: opts.signal,
            onProgress: opts.onProgress
          }).then(function (out) {
            out.engine = 'openai45';
            out.visualEngine = 'local';
            out.script = story;
            out.voiceProvider = voice.provider;
            out.notes = notes;
            if (voice.note) out.notes.push(voice.note);
            return out;
          });
        }
      });
    });
  }

  function generate(opts) {
    opts = opts || {};
    var prompt = clean(opts.prompt);
    if (!prompt) return Promise.reject(new Error('Video için bir sahne istemi yaz.'));
    var engine = opts.engine || 'auto';
    var hasGoogle = !!keyFor('google');
    var hasOpenAI = !!keyFor('openai');
    if (engine === 'auto') {
      if (hasGoogle) engine = 'gemini';
      else if (hasOpenAI) engine = 'openai45';
      else engine = 'local';
    }
    if (engine === 'gemini' && !hasGoogle) {
      if (opts.onProgress) opts.onProgress('Gemini anahtarı yok; yerel motor kullanılıyor…', 0.02);
      engine = 'local';
    }
    if (engine === 'openai45' && !hasOpenAI && !hasGoogle) {
      if (opts.onProgress) opts.onProgress('AI anahtarı yok; yerel motor kullanılıyor…', 0.02);
      engine = 'local';
    }
    if (engine === 'local') {
      var lines = opts.lines || localLines(prompt, opts.seconds || 8);
      var voicePromise = opts.voiceBuffer !== undefined
        ? Promise.resolve({ buffer: opts.voiceBuffer, provider: '', lines: estimateLines(lines, opts.seconds) })
        : buildVoice(lines, { seconds: opts.seconds || 8, signal: opts.signal, voice: opts.voice });
      return voicePromise.then(function (voice) {
        var finalSeconds = Math.max(opts.seconds || 8, Math.min(MAX_TOTAL, Math.ceil((voice.buffer ? voice.buffer.duration : 0) + 0.4)));
        return localGenerate(prompt, {
          ratio: opts.ratio,
          seconds: finalSeconds,
          music: opts.music !== false,
          dim: opts.dim || '3d',
          character: opts.character !== false,
          meme: !!opts.meme,
          lines: voice.lines,
          voiceBuffer: voice.buffer,
          title: opts.title || clip(prompt, 48),
          fx: opts.fx, fxLevel: opts.fxLevel, quality: opts.quality,
          signal: opts.signal,
          onProgress: opts.onProgress
        }).then(function (out) {
          out.engine = 'local';
          out.visualEngine = 'local';
          out.voiceProvider = voice.provider;
          out.notes = voice.note ? [voice.note] : [];
          if (finalSeconds > (opts.seconds || 8) + 1) out.notes.push('Seslendirme ' + finalSeconds + ' saniye sürdü; video konuşma bitmeden kesilmedi.');
          return out;
        });
      });
    }
    if (engine === 'gemini') return generateGemini(prompt, opts);
    return generateOpenAI45(prompt, opts);
  }

  function validateKey(provider, rawKey, signal) {
    var key = String(rawKey == null ? '' : rawKey).trim();
    if (!key) return Promise.resolve({ ok: false, message: 'Anahtar boş.' });
    var url, headers;
    if (provider === 'openai') {
      url = OPENAI + '/models';
      headers = { 'Authorization': 'Bearer ' + key };
    } else {
      url = GEMINI + '/models?key=' + encodeURIComponent(key);
      headers = { 'x-goog-api-key': key };
    }
    return requestJSON(url, { headers: headers }, 45000, signal).then(function (result) {
      if (result.ok) {
        var count = result.data && Array.isArray(result.data.data) ? result.data.data.length : result.data && Array.isArray(result.data.models) ? result.data.models.length : 0;
        return { ok: true, status: result.status, count: count, message: 'Anahtar geçerli' + (count ? ' · ' + count + ' model görünüyor' : '') + '.' };
      }
      var error = apiError(result.status, result.raw, provider);
      return { ok: false, status: result.status, message: error.message };
    }).catch(function (error) {
      return { ok: false, status: 0, message: error.message };
    });
  }

  function testKeys(keys, provider, onResult, signal) {
    var list = (keys || []).map(function (key) { return String(key || '').trim(); }).filter(Boolean);
    var out = [];
    function next(index) {
      if (index >= list.length) return Promise.resolve(out);
      if (signal && signal.aborted) return Promise.resolve(out);
      return validateKey(provider, list[index], signal).then(function (result) {
        result.key = list[index];
        result.masked = list[index].slice(0, 7) + '…' + list[index].slice(-4);
        out.push(result);
        if (onResult) onResult(result, index, list.length);
        return delay(220).then(function () { return next(index + 1); });
      });
    }
    return next(0);
  }

  function available() {
    return { gemini: !!keyFor('google'), openai: !!keyFor('openai'), local: !!(V() && V().create) };
  }

  window.XSXAIVideo = {
    generate: generate,
    generateGemini: generateGemini,
    generateOpenAI45: generateOpenAI45,
    localGenerate: localGenerate,
    openAIScript: openAIScript,
    buildVoice: buildVoice,
    openAITTS: openAITTS,
    geminiTTS: geminiTTS,
    stitch: stitch,
    validateKey: validateKey,
    testKeys: testKeys,
    available: available,
    geminiClip: geminiClip,
    OMNI_MODELS: OMNI_MODELS,
    MAX_CLIP: MAX_CLIP,
    MAX_TOTAL: MAX_TOTAL,
    QUALITY: QUALITY,
    storyCount: storyCount,
    estimateLines: estimateLines
  };
})();
