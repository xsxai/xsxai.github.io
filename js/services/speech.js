/* XSX AI — konuşma sentezi ve tanıma servisi */
(function (XSX) {
  'use strict';

  var synth = window.speechSynthesis || null;
  var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var voices = [];
  var speaking = false;
  var activeSession = 0;
  var chunkQueue = [];
  var chunkIndex = 0;
  var listening = false;
  var recognition = null;
  var speechLang = null;
  var activeOverride = null;
  var isIOS = /iP(hone|ad|od)/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(navigator.userAgent);
  var mobile = isIOS || isAndroid;
  var unlocked = false;
  var chunkTimer = null;
  var retryTimer = null;
  var keepAlive = null;
  var silentNotified = false;
  var openAIAudio = null;
  var openAIUrl = '';

  function refreshVoices() {
    if (!synth) return;
    try { voices = synth.getVoices() || []; }
    catch (e) { voices = []; }
    XSX.bus.emit('voices:changed', voices);
  }

  if (synth) {
    refreshVoices();
    try { synth.addEventListener('voiceschanged', refreshVoices); }
    catch (e) { synth.onvoiceschanged = refreshVoices; }
    [300, 900, 2000].forEach(function (ms) { setTimeout(refreshVoices, ms); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      refreshVoices();
      try { if (synth.paused && speaking) synth.resume(); } catch (e) { /* yoksay */ }
    });
  }

  // iOS ve Chrome mobil, kullanıcı hareketi olmadan gelen konuşmayı sessizce engeller.
  // İlk dokunuşta duyulmayan kısa bir cümle ile motoru aç.
  function prime() {
    if (!synth || unlocked) return;
    unlocked = true;
    try {
      refreshVoices();
      var utterance = new SpeechSynthesisUtterance('.');
      utterance.lang = langCode();
      utterance.volume = 0;
      utterance.rate = 1.4;
      var voice = pickVoice(utterance.lang, '');
      if (voice) utterance.voice = voice;
      synth.speak(utterance);
      setTimeout(function () {
        try { if (!speaking) synth.cancel(); } catch (e) { /* yoksay */ }
      }, 160);
    } catch (e) { /* yoksay */ }
  }

  if (synth) {
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (name) {
      window.addEventListener(name, prime, { passive: true });
    });
  }

  function clearTimers() {
    if (chunkTimer) { clearTimeout(chunkTimer); chunkTimer = null; }
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    if (keepAlive) { clearInterval(keepAlive); keepAlive = null; }
  }

  function langCode(lang) {
    if (!lang) lang = (XSX.settings && XSX.settings.assistantLang) === 'en' ? 'en-US' : 'tr-TR';
    return lang;
  }

  function voicesForLang(lang) {
    var code = langCode(lang).slice(0, 2);
    return voices.filter(function (v) { return (v.lang || '').toLowerCase().indexOf(code) === 0; });
  }

  function pickVoice(lang, preferredName) {
    var preferred = preferredName || (XSX.settings && XSX.settings.voiceName);
    if (preferred) {
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].name === preferred) return voices[i];
      }
    }
    var matching = voicesForLang(lang);
    for (var j = 0; j < matching.length; j++) {
      if (/tr[-_]?tr/i.test(matching[j].lang) && /google|microsoft|natural|yelda|tolga/i.test(matching[j].name)) return matching[j];
    }
    return matching[0] || null;
  }

  function cleanForSpeech(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' Kod bloğu. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/https?:\/\/\S+/g, ' bağlantı ')
      .replace(/[*_#>~|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Nova’nın otomatik sesli yanıtı ~2 saniyede bitsin: 2x hız + kelime sınırında kısa metin. */
  function quickSpeech(text, maxChars) {
    var clean = cleanForSpeech(text);
    var limit = Math.max(40, Number(maxChars) || 72);
    if (clean.length <= limit) return clean;
    var part = clean.slice(0, limit);
    var cut = part.lastIndexOf(' ');
    return (cut > limit / 2 ? part.slice(0, cut) : part).trim();
  }

  function splitChunks(text, max) {
    max = max || 190;
    var clean = cleanForSpeech(text);
    if (!clean) return [];
    var sentences = clean.split(/(?<=[.!?…])\s+/);
    var chunks = [];
    var buffer = '';
    sentences.forEach(function (sentence) {
      if (!sentence) return;
      if ((buffer + ' ' + sentence).trim().length <= max) {
        buffer = (buffer ? buffer + ' ' : '') + sentence;
      } else {
        if (buffer) chunks.push(buffer);
        while (sentence.length > max) {
          var cut = sentence.lastIndexOf(' ', max);
          if (cut < 60) cut = max;
          chunks.push(sentence.slice(0, cut).trim());
          sentence = sentence.slice(cut).trim();
        }
        buffer = sentence;
      }
    });
    if (buffer) chunks.push(buffer);
    return chunks;
  }

  function robotSet(state) {
    try { if (XSX.robot && typeof XSX.robot.setState === 'function') XSX.robot.setState(state); }
    catch (e) { /* robot opsiyonel */ }
  }

  function robotSpeaking(on) {
    try {
      if (XSX.robot && typeof XSX.robot.speak === 'function') XSX.robot.speak(on);
      else if (!on) robotSet('idle');
    } catch (e) { /* yoksay */ }
  }

  function finishSpeech(session, error) {
    if (session !== activeSession) return;
    clearTimers();
    speaking = false;
    speechLang = null;
    activeOverride = null;
    robotSpeaking(false);
    if (openAIAudio) { try { openAIAudio.pause(); } catch (e) { /* yoksay */ } openAIAudio = null; }
    if (openAIUrl) { try { URL.revokeObjectURL(openAIUrl); } catch (e) { /* yoksay */ } openAIUrl = ''; }
    if ((error === 'silent-mobile' || error === 'silent-engine') && !silentNotified) {
      silentNotified = true;
      var hint = isIOS
        ? 'Ses başlamadı. iPhone sessiz modunu kapat, medya sesini yükselt ve ekrana bir kez dokunup tekrar dene.'
        : 'Ses başlamadı. Medya sesini yükseltip ekrana bir kez dokunarak tekrar dene.';
      XSX.bus.emit('speech:error', { code: 'silent', message: hint, hint: true });
    }
    XSX.bus.emit('speech:state', { speaking: false, error: error || null });
  }

  function keepAliveStart(session) {
    if (keepAlive) return;
    keepAlive = setInterval(function () {
      if (session !== activeSession || !speaking) { clearTimers(); return; }
      try { if (synth.paused) synth.resume(); } catch (e) { /* yoksay */ }
    }, 5000);
  }

  function speakChunk(session, text, attempt) {
    if (session !== activeSession) return;

    var settings = XSX.settings || {};
    var override = activeOverride || {};
    var lang = langCode(speechLang);
    var rate = Math.min(2, Math.max(0.5, Number(override.rate != null ? override.rate : settings.rate) || 2));
    var pitch = Math.min(1.6, Math.max(0.5, Number(override.pitch != null ? override.pitch : settings.pitch) || 1));

    var utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;

    var voice = pickVoice(lang, override.voiceName || '');
    if (voice) utterance.voice = voice;

    var started = false;
    var settled = false;

    function advance(interrupted) {
      if (settled || session !== activeSession) return;
      settled = true;
      if (chunkTimer) { clearTimeout(chunkTimer); chunkTimer = null; }
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      if (interrupted) { try { synth.cancel(); } catch (e) { /* yoksay */ } }
      speakNext(session);
    }

    utterance.onstart = function () {
      started = true;
      if (chunkTimer) { clearTimeout(chunkTimer); chunkTimer = null; }
      keepAliveStart(session);
      // iOS uzun cümlede onend göndermez; tahmini süreyle emniyet kemeri kur.
      var estimate = 2400 + (text.length * 150) / rate;
      chunkTimer = setTimeout(function () {
        if (!settled && session === activeSession) advance(true);
      }, Math.max(3000, estimate));
    };
    utterance.onboundary = function (event) {
      if (session !== activeSession) return;
      started = true;
      try { if (XSX.robot && XSX.robot.setMouth) XSX.robot.setMouth(0.45 + Math.random() * 0.5); }
      catch (e) { /* yoksay */ }
      try {
        XSX.bus.emit('speech:boundary', {
          charIndex: event && typeof event.charIndex === 'number' ? event.charIndex : 0,
          text: text
        });
      } catch (e) { /* yoksay */ }
    };
    utterance.onend = function () { advance(false); };
    utterance.onerror = function (event) {
      if (settled || session !== activeSession) return;
      var code = event && event.error ? event.error : '';
      if (code === 'interrupted' || code === 'canceled') return;
      finishSpeech(session, code || 'speech-error');
    };

    try { synth.speak(utterance); }
    catch (e) { finishSpeech(session, 'speech-engine'); return; }

    // Motor hiç başlamadıysa (mobil otoplay engeli) bir kez daha dene.
    retryTimer = setTimeout(function () {
      if (started || settled || session !== activeSession) return;
      try { synth.cancel(); } catch (e) { /* yoksay */ }
      try { if (synth.paused) synth.resume(); } catch (e) { /* yoksay */ }
      if (attempt === 0) {
        retryTimer = setTimeout(function () { speakChunk(session, text, 1); }, 180);
      } else {
        finishSpeech(session, mobile ? 'silent-mobile' : 'silent-engine');
      }
    }, mobile ? 1600 : 1200);
  }

  function speakNext(session) {
    if (session !== activeSession) return;
    if (chunkIndex >= chunkQueue.length) { finishSpeech(session); return; }

    if (!voices.length) refreshVoices();
    if (!voices.length && !unlocked) {
      // Ses listesi henüz yüklenmediyse kısa süre bekle, sonra yine de konuş.
      if (!speakNext._waits) speakNext._waits = 0;
      if (speakNext._waits < 3) {
        speakNext._waits += 1;
        setTimeout(function () { if (session === activeSession) speakNext(session); }, 220);
        return;
      }
    }
    speakNext._waits = 0;

    var text = chunkQueue[chunkIndex++];
    speakChunk(session, text, 0);
  }

  function base64Body(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function openAITtsReady() {
    try { return XSX.ai && XSX.ai.activeProviderId() === 'openai' && !!XSX.ai.providerInfo().key; }
    catch (e) { return false; }
  }

  function speakOpenAI(text, options) {
    options = options || {};
    var clean = cleanForSpeech(text).slice(0, 4000);
    if (!clean) return { ok: false, message: 'Okunacak metin boş.' };
    try { if (synth) synth.cancel(); } catch (e) { /* yoksay */ }
    if (openAIAudio) { try { openAIAudio.pause(); } catch (e) { /* yoksay */ } }
    activeSession += 1;
    var session = activeSession;
    clearTimers();
    speechLang = options.lang || null;
    speaking = true;
    robotSpeaking(true);
    XSX.bus.emit('speech:state', { speaking: true, error: null });
    var rate = Math.min(2, Math.max(0.5, Number(options.rate || XSX.settings.rate) || 2));
    var payload = {
      model: 'gpt-4o-mini-tts',
      voice: options.voice || 'alloy',
      input: clean,
      response_format: 'mp3',
      speed: rate
    };
    var requestOptions = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + XSX.ai.providerInfo().key },
      body: JSON.stringify(payload)
    };
    var pending;
    if (window.xsxDesktop && typeof window.xsxDesktop.apiBinary === 'function') {
      pending = window.xsxDesktop.apiBinary({
        url: XSX.ai.providerInfo().base + '/audio/speech',
        method: 'POST',
        headers: requestOptions.headers,
        body: base64Body(requestOptions.body),
        bodyEncoding: 'base64',
        timeoutMs: 65000
      }).then(function (result) {
        if (!result || result.status === 0) throw new Error((result && result.error) || 'OpenAI ses sunucusuna ulaşılamadı.');
        if (!result.ok) throw new Error('OpenAI konuşma isteği başarısız (HTTP ' + result.status + ').');
        return new Blob([result.bytes || new Uint8Array()], { type: result.contentType || 'audio/mpeg' });
      });
    } else {
      pending = fetch(XSX.ai.providerInfo().base + '/audio/speech', requestOptions).then(function (response) {
        if (!response.ok) return response.text().then(function (raw) { throw new Error('OpenAI konuşma isteği başarısız (HTTP ' + response.status + '): ' + raw.slice(0, 180)); });
        return response.blob();
      });
    }
    pending.then(function (blob) {
      if (session !== activeSession) return;
      if (!blob.size) {
        if (session === activeSession) finishSpeech(session, 'speech-error');
        return;
      }
      openAIUrl = URL.createObjectURL(blob);
      var audio = new Audio(openAIUrl);
      openAIAudio = audio;
      audio.onended = function () {
        if (session !== activeSession) return;
        openAIAudio = null;
        finishSpeech(session);
      };
      audio.onerror = function () {
        if (session === activeSession) finishSpeech(session, 'speech-playback');
      };
      keepAliveStart(session);
      return audio.play().catch(function (error) {
        if (session === activeSession) finishSpeech(session, error && error.name === 'NotAllowedError' ? 'silent-mobile' : 'speech-playback');
      });
    }).catch(function (error) {
      if (session === activeSession) {
        var message = (error && error.message) || 'OpenAI sesi oynatılamadı.';
        XSX.bus.emit('speech:error', { message: message });
        finishSpeech(session, 'speech-error');
        if (typeof options.onError === 'function') options.onError(message);
      }
    });
    return { ok: true, session: session, stop: stop };
  }

  function speak(text, options) {
    options = options || {};
    if (openAITtsReady()) return speakOpenAI(text, options);
    if (!synth) {
      var message = 'Bu tarayıcı konuşma sentezini desteklemiyor.';
      XSX.bus.emit('speech:error', { message: message });
      if (typeof options.onError === 'function') options.onError(message);
      return { ok: false, message: message };
    }
    var clean = cleanForSpeech(text);
    if (!clean) return { ok: false, message: 'Okunacak metin boş.' };

    var wasActive = !!(speaking || synth.speaking || synth.pending);
    if (wasActive) {
      // iOS'ta cancel() ile speak() aynı tikte çalışırsa ilk cümle yutulur.
      try { synth.cancel(); } catch (e) { /* yoksay */ }
      clearTimers();
    }
    activeSession += 1;
    var session = activeSession;
    speechLang = options.lang || null;
    activeOverride = {
      voiceName: options.voiceName || '',
      rate: options.rate,
      pitch: options.pitch
    };
    chunkQueue = splitChunks(clean, mobile ? 120 : 190);
    chunkIndex = 0;
    speaking = true;
    robotSpeaking(true);
    XSX.bus.emit('speech:state', { speaking: true, error: null });

    try { if (synth.paused) synth.resume(); } catch (e) { /* yoksay */ }
    keepAliveStart(session);
    if (wasActive) {
      setTimeout(function () { if (session === activeSession) speakNext(session); }, mobile ? 140 : 40);
    } else {
      speakNext(session);
    }

    return {
      ok: true,
      session: session,
      stop: stop
    };
  }

  function stop() {
    activeSession += 1;
    clearTimers();
    chunkQueue = [];
    chunkIndex = 0;
    var was = speaking;
    speaking = false;
    speechLang = null;
    activeOverride = null;
    try { if (openAIAudio) { openAIAudio.pause(); openAIAudio = null; } } catch (e) { /* yoksay */ }
    if (openAIUrl) { try { URL.revokeObjectURL(openAIUrl); } catch (e) { /* yoksay */ } openAIUrl = ''; }
    try { if (synth) synth.cancel(); } catch (e) { /* yoksay */ }
    robotSpeaking(false);
    if (was) XSX.bus.emit('speech:state', { speaking: false, error: null });
    return was;
  }

  var sttErrors = {
    'not-allowed': 'Mikrofon izni verilmedi. Tarayıcı adres çubuğundan izin verebilirsin.',
    'service-not-allowed': 'Ses tanıma servisi bu sayfada kullanılamıyor. HTTPS veya localhost üzerinden dene.',
    'audio-capture': 'Mikrofon bulunamadı. Bir mikrofon bağlayıp tekrar dene.',
    'no-speech': 'Ses algılanamadı. Biraz daha yakın ve net konuşmayı dene.',
    'network': 'Ses tanıma servisine ulaşılamadı. İnternet bağlantısını kontrol et.',
    'language-not-supported': 'Seçili dilde ses tanıma desteklenmiyor.',
    'aborted': 'Dinleme iptal edildi.'
  };

  function startListening(options) {
    options = options || {};
    if (!Recognition) {
      var unsupported = 'Bu tarayıcı ses tanımayı desteklemiyor. Chrome veya Edge kullanabilirsin.';
      XSX.bus.emit('speech:stt-error', { message: unsupported });
      if (typeof options.onError === 'function') options.onError({ code: 'unsupported', message: unsupported });
      return { ok: false, message: unsupported };
    }
    if (listening) stopListening();

    var finalText = '';
    var gotResult = false;
    var rec;
    try { rec = new Recognition(); }
    catch (e) {
      var err = { code: 'init', message: 'Ses tanıma başlatılamadı: ' + e.message };
      if (typeof options.onError === 'function') options.onError(err);
      return { ok: false, message: err.message };
    }

    rec.lang = options.lang || langCode();
    rec.continuous = !!options.continuous;
    rec.interimResults = options.interim !== false;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      listening = true;
      robotSet('listening');
      XSX.bus.emit('speech:stt-state', { listening: true });
      if (typeof options.onStart === 'function') options.onStart();
    };

    rec.onresult = function (event) {
      var interim = '';
      var finalPart = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var result = event.results[i];
        var transcript = result[0] ? result[0].transcript : '';
        if (result.isFinal) finalPart += transcript;
        else interim += transcript;
      }
      if (finalPart) { finalText = (finalText + ' ' + finalPart).trim(); gotResult = true; }
      if (typeof options.onPartial === 'function') options.onPartial(interim, finalText);
      if (finalPart && typeof options.onResult === 'function') {
        options.onResult(finalPart.trim(), finalText);
      }
    };

    rec.onerror = function (event) {
      var code = event && event.error ? event.error : 'unknown';
      if (code === 'aborted') return;
      var message = sttErrors[code] || ('Ses tanıma hatası: ' + code);
      XSX.bus.emit('speech:stt-error', { code: code, message: message });
      if (typeof options.onError === 'function') options.onError({ code: code, message: message });
    };

    rec.onend = function () {
      listening = false;
      recognition = null;
      if (!speaking) robotSet('idle');
      XSX.bus.emit('speech:stt-state', { listening: false });
      if (typeof options.onEnd === 'function') options.onEnd({ text: finalText, gotResult: gotResult });
    };

    recognition = rec;
    try { rec.start(); }
    catch (e) {
      recognition = null;
      var startErr = { code: 'start', message: 'Mikrofon dinlemesi başlatılamadı: ' + e.message };
      if (typeof options.onError === 'function') options.onError(startErr);
      return { ok: false, message: startErr.message };
    }
    return { ok: true, stop: stopListening };
  }

  function stopListening() {
    if (recognition) {
      try { recognition.stop(); } catch (e) { /* yoksay */ }
      recognition = null;
    }
    listening = false;
    XSX.bus.emit('speech:stt-state', { listening: false });
  }

  function microphonePermission() {
    if (!navigator.permissions || !navigator.permissions.query) {
      return Promise.resolve({ state: 'unknown', supported: false });
    }
    return navigator.permissions.query({ name: 'microphone' })
      .then(function (status) { return { state: status.state, supported: true }; })
      .catch(function () { return { state: 'unknown', supported: false }; });
  }

  var recordSupported = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var activeRecording = null;
  var recordCancelled = false;

  function downmix(buffer) {
    var channels = buffer.numberOfChannels;
    var length = buffer.length;
    if (channels === 1) return buffer.getChannelData(0);
    var out = new Float32Array(length);
    for (var c = 0; c < channels; c++) {
      var data = buffer.getChannelData(c);
      for (var i = 0; i < length; i++) out[i] += data[i] / channels;
    }
    return out;
  }

  function encodeWav(samples, sampleRate) {
    var buffer = new ArrayBuffer(44 + samples.length * 2);
    var view = new DataView(buffer);
    function writeString(offset, text) {
      for (var i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    }
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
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
    view.setUint32(40, samples.length * 2, true);
    var offset = 44;
    for (var j = 0; j < samples.length; j++) {
      var sample = Math.max(-1, Math.min(1, samples[j]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
      offset += 2;
    }
    return buffer;
  }

  function toBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function recordError(error) {
    var name = error && error.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return new Error('Mikrofon izni verilmedi. İzin verip tekrar dene.');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return new Error('Mikrofon bulunamadı. Bir mikrofon bağlayıp tekrar dene.');
    if (name === 'NotReadableError') return new Error('Mikrofon başka bir uygulama tarafından kullanılıyor.');
    return new Error((error && error.message) || 'Mikrofon açılamadı.');
  }

  function recordAudio(options) {
    options = options || {};
    if (!recordSupported) return Promise.reject(new Error('Ses kaydı bu ortamda desteklenmiyor.'));
    var audioConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (options.deviceId) audioConstraints.deviceId = { exact: options.deviceId };

    return navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false }).then(function (stream) {
      return new Promise(function (resolve, reject) {
        var mime = '';
        ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].some(function (candidate) {
          if (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(candidate)) { mime = candidate; return true; }
          return false;
        });
        var recorder;
        try { recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
        catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); reject(new Error('Kayıt başlatılamadı.')); return; }

        var chunks = [];
        var stopped = false;
        var timer = null;
        var vadCtx = null;
        var vadTimer = null;
        var autoStopSent = false;

        function autoStop(reason) {
          if (autoStopSent) return;
          autoStopSent = true;
          if (typeof options.onAutoStop === 'function') {
            try { options.onAutoStop(reason || 'limit'); } catch (e) { /* yoksay */ }
          }
        }

        function cleanup() {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* yoksay */ }
          if (timer) clearTimeout(timer);
          if (vadTimer) clearInterval(vadTimer);
          vadTimer = null;
          if (vadCtx) { try { vadCtx.close(); } catch (e) { /* yoksay */ } }
          vadCtx = null;
          activeRecording = null;
        }
        function stop() {
          if (stopped) return;
          stopped = true;
          if (vadTimer) clearInterval(vadTimer);
          vadTimer = null;
          try { recorder.stop(); } catch (e) { cleanup(); reject(new Error('Kayıt durdurulamadı.')); }
        }

        function startSilenceWatch() {
          var silenceMs = Number(options.silenceMs) || 0;
          if (!silenceMs) return;
          var Ctx = window.AudioContext || window.webkitAudioContext;
          var analyser;
          var samples;
          try {
            vadCtx = new Ctx();
            analyser = vadCtx.createAnalyser();
            analyser.fftSize = 512;
            vadCtx.createMediaStreamSource(stream).connect(analyser);
            samples = new Uint8Array(analyser.fftSize);
          } catch (e) { vadCtx = null; return; }
          var began = Date.now();
          var spoke = false;
          var lastVoiceAt = began;
          vadTimer = setInterval(function () {
            if (stopped) return;
            analyser.getByteTimeDomainData(samples);
            var sum = 0;
            for (var i = 0; i < samples.length; i++) {
              var value = (samples[i] - 128) / 128;
              sum += value * value;
            }
            var rms = Math.sqrt(sum / samples.length);
            var now = Date.now();
            if (rms > 0.015) { spoke = true; lastVoiceAt = now; }
            if (!spoke || now - began < (Number(options.minMs) || 700)) return;
            if (now - lastVoiceAt < silenceMs) return;
            autoStop('silence');
            stop();
          }, 100);
        }

        recordCancelled = false;
        recorder.ondataavailable = function (event) { if (event.data && event.data.size) chunks.push(event.data); };
        recorder.onerror = function () { cleanup(); reject(new Error('Kayıt sırasında hata oluştu.')); };
        recorder.onstop = function () {
          var cancelled = recordCancelled;
          cleanup();
          if (cancelled) { reject(new Error('Kayıt iptal edildi.')); return; }
          var blob = new Blob(chunks, { type: (recorder.mimeType || mime || 'audio/webm') });
          var Ctx = window.AudioContext || window.webkitAudioContext;
          var ctx;
          try { ctx = new Ctx(); } catch (e) { reject(new Error('Ses kaydı çözümlenemedi.')); return; }
          blob.arrayBuffer()
            .then(function (data) { return ctx.decodeAudioData(data); })
            .then(function (audio) {
              var wav = encodeWav(downmix(audio), audio.sampleRate);
              try { ctx.close(); } catch (e) { /* yoksay */ }
              resolve({ base64: toBase64(wav), mimeType: 'audio/wav', durationMs: Math.round(audio.duration * 1000) });
            })
            .catch(function (error) {
              try { ctx.close(); } catch (e) { /* yoksay */ }
              reject(new Error('Ses kaydı çözümlenemedi: ' + (error && error.message ? error.message : 'bilinmeyen hata')));
            });
        };

        try { recorder.start(200); }
        catch (e) { cleanup(); reject(new Error('Kayıt başlatılamadı.')); return; }

        activeRecording = {
          finish: stop,
          abort: function () { recordCancelled = true; stop(); }
        };
        if (typeof options.onStart === 'function') options.onStart();
        startSilenceWatch();
        timer = setTimeout(function () {
          if (!stopped) autoStop('limit');
          stop();
        }, options.maxMs || 15000);
      });
    }).catch(function (error) { throw recordError(error); });
  }

  function finishRecording() {
    if (activeRecording) activeRecording.finish();
  }

  function abortRecording() {
    if (activeRecording) activeRecording.abort();
  }

  function inputDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return Promise.resolve([]);
    return navigator.mediaDevices.enumerateDevices().then(function (list) {
      return list.filter(function (device) { return device.kind === 'audioinput'; });
    }).catch(function () { return []; });
  }

  XSX.speech = {
    ttsSupported: !!synth,
    openAITtsReady: openAITtsReady,
    sttSupported: !!Recognition,
    mobile: mobile,
    platform: isIOS ? 'ios' : (isAndroid ? 'android' : 'desktop'),
    prime: prime,
    isUnlocked: function () { return unlocked; },
    getVoices: function () { return voices.slice(); },
    voicesForLang: voicesForLang,
    refreshVoices: refreshVoices,
    speak: speak,
    stop: stop,
    isSpeaking: function () { return speaking; },
    startListening: startListening,
    stopListening: stopListening,
    isListening: function () { return listening; },
    recordSupported: recordSupported,
    recordAudio: recordAudio,
    finishRecording: finishRecording,
    abortRecording: abortRecording,
    isRecording: function () { return !!activeRecording; },
    inputDevices: inputDevices,
    microphonePermission: microphonePermission,
    langCode: langCode,
    splitChunks: splitChunks,
    cleanForSpeech: cleanForSpeech,
    quickSpeech: quickSpeech
  };
})(window.XSX = window.XSX || {});
