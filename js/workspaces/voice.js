/* XSX AI — Ses Stüdyosu */
(function (XSX) {
  'use strict';

  var u = XSX.utils;
  var el = null;
  var refs = {};

  function selectedRate() {
    var value = refs && refs.rate ? Number(refs.rate.value) : Number(XSX.settings && XSX.settings.rate);
    return value >= 0.5 && value <= 2 ? value : 2;
  }
  var listening = false;
  var recording = false;
  var thinking = false;
  var conversation = [];
  var autoReply = true;
  var handsFree = false;
  var handsFreePaused = false;
  var micFailures = 0;
  var voicesReady = false;
  var profileState = { profile: null, candidates: [] };
  var autoListenTimer = null;
  var lastError = '';
  var replySession = 0;
  var cameraStream = null;
  var camOn = false;
  var analyzing = false;
  var screenStream = null;
  var screenOn = false;
  var screenAnalyzing = false;
  var liveSendTimer = null;

  function clearLiveSend() {
    if (liveSendTimer) {
      clearTimeout(liveSendTimer);
      liveSendTimer = null;
    }
  }

  function langCode() {
    return (XSX.settings && XSX.settings.assistantLang === 'en') ? 'en-US' : 'tr-TR';
  }

  function inputMode() {
    var saved = XSX.settings.voiceInputMode || 'auto';
    if (saved === 'browser' || saved === 'gemini') return saved;
    if (window.xsxDesktop) return XSX.speech.recordSupported ? 'gemini' : 'browser';
    return XSX.speech.sttSupported ? 'browser' : 'gemini';
  }

  function geminiInputReady() {
    return XSX.ai.isReady() && XSX.speech.recordSupported;
  }

  function setOrb(state) {
    if (refs.orb) refs.orb.setAttribute('data-state', state);
    if (refs.micBtn) {
      refs.micBtn.classList.toggle('is-listening', state === 'listening' || !!recording);
      refs.micBtn.innerHTML = XSX.icon(state === 'listening' || recording ? 'stop' : 'mic');
    }
    try { if (XSX.avatar && XSX.avatar.setState) XSX.avatar.setState(state); }
    catch (e) { /* yoksay */ }
  }

  function setStatus(title, hint, tone) {
    if (refs.status) {
      refs.status.textContent = title;
      refs.status.classList.toggle('is-error', tone === 'error');
    }
    if (refs.hint) refs.hint.textContent = hint || '';
  }

  function refreshMode() {
    if (!refs.modeChip) return;
    var ready = XSX.ai.isReady();
    var info = XSX.ai.providerInfo();
    refs.modeChip.textContent = ready ? 'API bağlı • ' + info.short + ' • ' + (info.model || 'model') : 'Yerel mod • sınırlı yanıt';
    refs.modeChip.classList.toggle('is-api', ready);
  }

  function voiceOptions() {
    var list = XSX.speech.voicesForLang(langCode());
    var saved = XSX.settings.voiceName || '';
    var html = '<option value="">Otomatik (önerilen)</option>';
    var found = false;
    list.forEach(function (voice) {
      if (voice.name === saved) found = true;
      html += '<option value="' + u.escapeHTML(voice.name) + '">' + u.escapeHTML(voice.name) + ' — ' + u.escapeHTML(voice.lang || '') + '</option>';
    });
    if (saved && !found) html += '<option value="' + u.escapeHTML(saved) + '">' + u.escapeHTML(saved) + ' (kayıtlı)</option>';
    return html;
  }

  function refreshVoices() {
    if (!refs.voiceSelect) return;
    refs.voiceSelect.innerHTML = voiceOptions();
    refs.voiceSelect.value = XSX.settings.voiceName || '';
    var count = XSX.speech.voicesForLang(langCode()).length;
    if (refs.voiceCount) refs.voiceCount.textContent = count ? count + ' ses bulundu' : 'Bu dil için ses bulunamadı';
    if (profileState.profile && XSX.voiceProfile) {
      profileState.candidates = XSX.voiceProfile.buildCandidates(profileState.profile);
      renderCandidates();
    }
  }

  function updateSwitches() {
    if (refs.speakSwitch) {
      var speak = !!(XSX.settings && XSX.settings.robotSpeak);
      refs.speakSwitch.setAttribute('aria-checked', speak ? 'true' : 'false');
    }
    if (refs.autoSwitch) refs.autoSwitch.setAttribute('aria-checked', autoReply ? 'true' : 'false');
    if (refs.handsSwitch) refs.handsSwitch.setAttribute('aria-checked', handsFree ? 'true' : 'false');
  }

  function checkSupport() {
    var tts = XSX.speech.ttsSupported || XSX.speech.openAITtsReady();
    var mode = inputMode();
    var info = XSX.ai.providerInfo();
    if (refs.supportNotice) {
      if (mode === 'gemini') {
        if (!XSX.ai.isReady()) {
          refs.supportNotice.hidden = false;
          refs.supportNotice.classList.add('is-error');
          refs.supportNotice.innerHTML = XSX.icon('alert') +
            '<div><strong>AI ses kaydı için anahtar gerekli</strong><p>Konuşma girişi API ses kaydı olarak seçili. Ayarlar’dan Gemini veya OpenAI anahtarı ekle ya da giriş modunu “Tarayıcı ses tanıma” yap.</p></div>';
        } else if (!XSX.speech.recordSupported) {
          refs.supportNotice.hidden = false;
          refs.supportNotice.classList.add('is-error');
          refs.supportNotice.innerHTML = XSX.icon('alert') +
            '<div><strong>Ses kaydı desteklenmiyor</strong><p>Bu ortam mikrofon kaydını desteklemiyor. Metin yanıtları ve sesli okuma yine çalışır.</p></div>';
        } else {
          refs.supportNotice.hidden = true;
        }
      } else if (!XSX.speech.sttSupported) {
        refs.supportNotice.hidden = false;
        refs.supportNotice.classList.add('is-error');
        refs.supportNotice.innerHTML = XSX.icon('alert') +
          '<div><strong>Tarayıcı ses tanıması yok</strong><p>Chrome/Edge ve localhost dene ya da Ayarlar’dan Gemini veya OpenAI anahtarı ekleyip ses kaydıyla yazıya dökme modunu seç. Metin ve sesli okuma yine çalışır.</p></div>';
      } else {
        refs.supportNotice.hidden = true;
        refs.supportNotice.classList.remove('is-error');
      }
    }
    if (!tts && refs.testBtn) refs.testBtn.disabled = true;
    if (refs.inputChip) {
      refs.inputChip.textContent = mode === 'gemini'
        ? (geminiInputReady() ? 'Giriş: ' + info.short + ' ses kaydı' : 'Giriş: AI ses kaydı (anahtar yok)')
        : 'Giriş: Tarayıcı ses tanıma';
    }
    if (refs.hint && !listening && !recording && !thinking && !XSX.speech.isSpeaking()) {
      refs.hint.textContent = mode === 'gemini'
        ? 'Mikrofona bas ve konuş; susunca kayıt kendiliğinden biter ve ' + info.short + ' yazıya döker.'
        : 'Mikrofon düğmesine bas ve Türkçe konuş. Yazdığın metin canlı görünür; kısa sessizlikte otomatik gönderilir.';
    }
  }

  function permissionState() {
    XSX.speech.microphonePermission().then(function (info) {
      if (!refs.permChip) return;
      if (!info.supported) {
        refs.permChip.textContent = 'Mikrofon izni: tarayıcıya bağlı';
        return;
      }
      if (info.state === 'granted') { refs.permChip.textContent = 'Mikrofon izni: verildi'; refreshDevices(); }
      else if (info.state === 'denied') refs.permChip.textContent = 'Mikrofon izni: engellendi';
      else refs.permChip.textContent = 'Mikrofon izni: sorulacak';
    }).catch(function () {});
  }

  function displayReply(text, note, tone) {
    if (!refs.replyText) return;
    refs.replyText.textContent = text || '—';
    if (refs.replyNote) {
      refs.replyNote.textContent = note || '';
      refs.replyNote.hidden = !note;
      refs.replyNote.classList.toggle('is-warn', tone === 'warn');
    }
  }

  function speakReply(text) {
    if (!(XSX.settings && XSX.settings.robotSpeak)) return;
    if (!XSX.speech.ttsSupported && !XSX.speech.openAITtsReady()) {
      XSX.notify.warn('Bu tarayıcı sesli okumayı desteklemiyor.');
      return;
    }
    try { XSX.speech.speak(XSX.speech.quickSpeech(text), { lang: langCode(), rate: selectedRate() }); }
    catch (e) { /* yoksay */ }
  }

  function respond(text) {
    if (!text || thinking) return;
    replySession += 1;
    var session = replySession;
    thinking = true;
    setOrb('thinking');
    setStatus('Düşünüyor…', 'Yanıt hazırlanıyor');
    displayReply('Yanıt hazırlanıyor…', '', '');
    var prior = conversation.slice(0, -1).map(function (m) { return { role: m.role, text: m.text }; });
    var lang = langCode() === 'tr-TR' ? 'tr' : 'en';

    function finish(reply, source, note) {
      if (session !== replySession) return;
      thinking = false;
      var clean = String(reply || '').trim();
      if (!clean) clean = 'Bir yanıt üretemedim. Tekrar dener misin?';
      conversation.push({ role: 'assistant', text: clean });
      if (conversation.length > 24) conversation = conversation.slice(-24);
      XSX.lastReply = clean;
      displayReply(clean, note || '', note ? 'warn' : '');
      setOrb('idle');
      setStatus('Hazır', source === 'api' ? 'Yanıt API modelinden geldi; sesli okunuyor.' : 'Yerel mod yanıtı. API bağlarsan daha güçlü.');
      var willSpeak = !!(XSX.settings && XSX.settings.robotSpeak) && (XSX.speech.ttsSupported || XSX.speech.openAITtsReady());
      speakReply(clean);
      if (!willSpeak) resumeHandsFree(1100);
    }

    if (XSX.ai.isReady()) {
      XSX.ai.voiceChat(text, prior).then(function (reply) {
        if (session === replySession) finish(reply, 'api', '');
      }).catch(function (error) {
        console.warn('[XSX ses] API hatası:', error);
        try {
          var local = XSX.localEngine.respond(text, {
            history: conversation.map(function (m) { return { role: m.role, text: m.text }; }),
            recent: conversation.filter(function (m) { return m.role === 'assistant'; }).slice(-6).map(function (m) { return m.text; }),
            lang: lang,
            userName: XSX.memory.getUserName(),
            apiReady: true
          });
          finish(local.text, 'local', 'API yanıt vermedi (' + (error.message || 'hata') + '). Bu yanıt yerel moddan geldi.');
        } catch (localError) {
          thinking = false;
          setOrb('error');
          setStatus('Hata', 'Yanıt alınamadı. Bağlantıyı kontrol et.');
          displayReply('API yanıt vermedi ve yerel motor da yanıt üretemedi.', 'Hata: ' + (error.message || 'bilinmeyen'), 'warn');
          resumeHandsFree(1600);
        }
      });
      return;
    }

    setTimeout(function () {
      if (session !== replySession) return;
      try {
        var local = XSX.localEngine.respond(text, {
          history: conversation.map(function (m) { return { role: m.role, text: m.text }; }),
          recent: conversation.filter(function (m) { return m.role === 'assistant'; }).slice(-6).map(function (m) { return m.text; }),
          lang: lang,
          userName: XSX.memory.getUserName(),
          apiReady: false
        });
        if (local.memory && local.memory.userName) XSX.memory.setUserName(local.memory.userName);
        finish(local.text, 'local', '');
      } catch (error) {
        thinking = false;
        setOrb('error');
        setStatus('Hata', 'Yerel yanıt üretilemedi.');
        displayReply('Yerel yanıt üretilirken bir hata oluştu: ' + error.message, '', 'warn');
        resumeHandsFree(1500);
      }
    }, 380);
  }

  function stopAll() {
    replySession += 1;
    handsFreePaused = true;
    clearLiveSend();
    if (autoListenTimer) {
      clearTimeout(autoListenTimer);
      autoListenTimer = null;
    }
    if (recording) {
      recording = false;
      try { XSX.speech.abortRecording(); } catch (e) { /* yoksay */ }
    }
    setRecordingUi(false);
    if (listening) {
      try { XSX.speech.stopListening(); } catch (e) { /* yoksay */ }
      listening = false;
    }
    if (XSX.speech.isSpeaking()) XSX.speech.stop();
    thinking = false;
    if (refs.userText) refs.userText.classList.remove('is-live');
    setOrb('idle');
    setStatus('Hazır', inputMode() === 'gemini'
      ? 'Durduruldu. Kayıt için mikrofona bas.'
      : 'Durduruldu. Konuşmak için mikrofonu kullan.');
  }

  function scheduleAutoListen(delay) {
    if (!handsFree || handsFreePaused) return;
    if (autoListenTimer) clearTimeout(autoListenTimer);
    autoListenTimer = setTimeout(function () {
      autoListenTimer = null;
      if (!handsFree || handsFreePaused || thinking || listening || recording) return;
      if (XSX.speech.isSpeaking()) return;
      if (inputMode() === 'gemini') {
        if (geminiInputReady()) startGeminiRecording();
        return;
      }
      startBrowserListening();
    }, delay || 600);
  }

  function maybeAutoStart() {
    if (!handsFree) return;
    if (XSX.getActiveWorkspace && XSX.getActiveWorkspace() !== 'voice') return;
    handsFreePaused = false;
    if (thinking || listening || recording || XSX.speech.isSpeaking()) return;
    scheduleAutoListen(900);
  }

  function resumeHandsFree(delay) {
    if (!handsFree || !autoReply) return;
    setTimeout(function () {
      if (!handsFree || handsFreePaused) return;
      if (thinking || listening || recording || XSX.speech.isSpeaking()) return;
      scheduleAutoListen(delay || 900);
    }, 300);
  }

  function noteMicFailure(message) {
    micFailures += 1;
    if (micFailures < 3) return false;
    handsFreePaused = true;
    setOrb('idle');
    setStatus('Mikrofon bekleniyor', 'Mikrofon üç kez açılamadı; eller serbest duraklatıldı. Mikrofon düğmesine basınca yeniden denenecek.');
    XSX.notify.warn('Mikrofon açılamadı. İzin verip mikrofon düğmesine bas; eller serbest yeniden başlar.');
    return true;
  }

  function handleFinalText(text) {
    var finalText = String(text || '').trim();
    if (!finalText) {
      setOrb('idle');
      setStatus('Hazır', 'Ses algılanamadı. Mikrofon düğmesine basıp tekrar dene.');
      resumeHandsFree(1200);
      return;
    }
    if (refs.userText) refs.userText.textContent = finalText;
    conversation.push({ role: 'user', text: finalText });
    if (conversation.length > 24) conversation = conversation.slice(-24);
    if (autoReply) respond(finalText);
    else {
      setOrb('idle');
      setStatus('Hazır', 'Metni düzenleyip “Yanıtla” ile gönderebilirsin.');
      displayReply('Dinlemeyi bitirdin.', 'Otomatik yanıt kapalı.', '');
      if (handsFree) resumeHandsFree(1200);
    }
  }

  function setRecordingUi(on) {
    if (refs.sendRecBtn) refs.sendRecBtn.hidden = !on;
    if (refs.cancelRecBtn) refs.cancelRecBtn.hidden = !on;
    if (refs.micBtn) refs.micBtn.classList.toggle('is-recording', !!on);
    if (refs.orb) refs.orb.classList.toggle('is-recording', !!on);
    if (refs.hint && on) refs.hint.textContent = 'Kaydediyorum… Konuş; susunca otomatik göndereceğim. En fazla 9 saniye.';
  }

  function startGeminiRecording() {
    if (thinking) { XSX.notify.info('Yanıt hazırlanıyor; bir saniye bekle.'); return; }
    if (recording) { stopGeminiRecording(); return; }
    if (!geminiInputReady()) {
      setOrb('error');
      setStatus('AI ses kaydı hazır değil', 'Ayarlar > API bölümünden Gemini veya OpenAI anahtarı ekle.');
      XSX.notify.warn('AI ses kaydı için Ayarlar’dan API anahtarı ekle.');
      setTimeout(function () { if (refs.orb && refs.orb.getAttribute('data-state') === 'error') setOrb('idle'); }, 2200);
      return;
    }
    if (XSX.speech.isSpeaking()) XSX.speech.stop();
    if (autoListenTimer) { clearTimeout(autoListenTimer); autoListenTimer = null; }
    if (refs.userText) {
      refs.userText.textContent = '…';
      refs.userText.classList.add('is-live');
    }
    displayReply('Seni dinliyorum…', '', '');

    recording = true;
    setRecordingUi(true);
    setOrb('listening');
    setStatus('Kaydediyorum…', 'Konuş; susunca otomatik göndereceğim. En fazla 9 saniye.');
    XSX.speech.recordAudio({
      maxMs: 9000,
      silenceMs: 1300,
      minMs: 700,
      deviceId: XSX.settings.voiceDeviceId || '',
      onAutoStop: function (reason) {
        setStatus('Kayıt bitti', reason === 'silence'
          ? 'Sessizlik algılandı; hemen yazıya dökülüyor.'
          : 'Süre sınırına ulaşıldı; yazıya dökülüyor.');
      }
    }).then(function (audio) {
      recording = false;
      setRecordingUi(false);
      micFailures = 0;
      refreshDevices();
      if (refs.userText) refs.userText.classList.remove('is-live');
      if (!audio || audio.durationMs < 350) throw new Error('Kayıt çok kısa. Mikrofona basıp konuş.');
      setOrb('thinking');
      setStatus('Ses yazıya dökülüyor…', XSX.ai.providerInfo().short + ' sesi çözümlüyor');
      displayReply('Sesin çözümleniyor…', '', '');
      return XSX.ai.transcribeAudio(audio.base64, audio.mimeType);
    }).then(function (text) {
      var clean = String(text || '').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
      if (!clean) throw new Error('Ses anlaşılamadı. Daha net konuşup tekrar dene.');
      setStatus('Duyduğum:', clean.slice(0, 90));
      handleFinalText(clean);
    }).catch(function (error) {
      recording = false;
      setRecordingUi(false);
      if (refs.userText) refs.userText.classList.remove('is-live');
      var message = (error && error.message) || 'Ses yazıya dökülemedi.';
      if (/iptal edildi/i.test(message)) {
        setOrb('idle');
        setStatus('Hazır', 'Kayıt iptal edildi.');
        return;
      }
      setOrb('error');
      setStatus('Ses yazıya dökülemedi', message);
      displayReply('Sesini yazıya dökemedim.', message, 'warn');
      XSX.notify.warn(message);
      setTimeout(function () { if (refs.orb && refs.orb.getAttribute('data-state') === 'error') setOrb('idle'); }, 2400);
      if (/mikrofon|microphone|not-allowed|izin|NotFound|device/i.test(message) && noteMicFailure(message)) return;
      resumeHandsFree(1500);
    });
  }

  function stopGeminiRecording() {
    try { XSX.speech.finishRecording(); } catch (e) { /* yoksay */ }
    setStatus('Kayıt bitiriliyor…', 'Kısa bir an; ses yazıya dökülecek.');
  }

  function startBrowserListening() {
    if (thinking) { XSX.notify.info('Yanıt hazırlanıyor; bir saniye bekle.'); return; }
    if (listening) { stopAll(); return; }
    if (XSX.speech.isSpeaking()) XSX.speech.stop();
    var fallbackUsed = false;
    var sentLive = false;
    var latestFinal = '';

    function commitLive() {
      if (sentLive) return;
      var finalText = String(latestFinal || '').trim();
      if (!finalText) return;
      sentLive = true;
      clearLiveSend();
      if (refs.userText) refs.userText.classList.remove('is-live');
      listening = false;
      try { XSX.speech.stopListening(); } catch (e) { /* yoksay */ }
      handleFinalText(finalText);
    }

    var result = XSX.speech.startListening({
      lang: langCode(),
      interim: true,
      continuous: !!autoReply,
      onStart: function () {
        listening = true;
        lastError = '';
        micFailures = 0;
        setOrb('listening');
        setStatus('Dinliyor…', 'Canlı yazı açık. Konuş; kısa bir sessizlikte otomatik göndereceğim.');
        if (refs.userText) {
          refs.userText.textContent = '…';
          refs.userText.classList.add('is-live');
        }
        displayReply('Seni dinliyorum…', '', '');
      },
      onPartial: function (interim, finalText) {
        if (!refs.userText) return;
        refs.userText.textContent = (finalText + ' ' + interim).trim() || '…';
      },
      onResult: function (finalPart, all) {
        latestFinal = all || finalPart;
        if (refs.userText) refs.userText.textContent = latestFinal;
        if (autoReply && latestFinal) {
          clearLiveSend();
          liveSendTimer = setTimeout(commitLive, 700);
        }
      },
      onError: function (err) {
        listening = false;
        sentLive = true;
        clearLiveSend();
        if (refs.userText) refs.userText.classList.remove('is-live');
        lastError = err.message || 'Ses tanıma hatası.';
        if (!fallbackUsed && /tanın|destek|hizmet|ağ|network|not-allowed|izin/i.test(lastError)) {
          var fallback = XSX.speech.recordSupported && XSX.ai.isReady();
          if (fallback) {
            fallbackUsed = true;
            setStatus('Tarayıcı tanıması yok', 'AI ses kaydına geçiliyor…');
            setTimeout(startGeminiRecording, 300);
            return;
          }
        }
        setOrb('error');
        setStatus('Ses tanıma hatası', lastError);
        displayReply('Sesini anlayamadım.', lastError, 'warn');
        XSX.notify.warn(lastError);
        setTimeout(function () { if (refs.orb && refs.orb.getAttribute('data-state') === 'error') setOrb('idle'); }, 2200);
        if (/mikrofon|microphone|not-allowed|izin|NotFound|device/i.test(lastError) && noteMicFailure(lastError)) return;
        resumeHandsFree(1500);
      },
      onEnd: function (info) {
        listening = false;
        clearLiveSend();
        if (refs.userText) refs.userText.classList.remove('is-live');
        if (sentLive) return;
        if (!info || !info.gotResult || !info.text || !info.text.trim()) {
          if (!lastError) setStatus('Hazır', 'Ses algılanamadı. Mikrofon düğmesine basıp tekrar dene.');
          if (!lastError) setOrb('idle');
          resumeHandsFree(1200);
          return;
        }
        sentLive = true;
        handleFinalText(info.text);
      }
    });

    if (result && !result.ok) {
      listening = false;
      if (XSX.speech.recordSupported && XSX.ai.isReady()) {
        setStatus('AI ses kaydına geçiliyor…', result.message);
        setTimeout(startGeminiRecording, 250);
        return;
      }
      setOrb('error');
      setStatus('Mikrofon başlatılamadı', result.message);
      XSX.notify.warn(result.message);
      if (noteMicFailure(result.message)) return;
      resumeHandsFree(1600);
    }
  }

  function startListening() {
    handsFreePaused = false;
    micFailures = 0;
    var mode = inputMode();
    if (mode === 'gemini') startGeminiRecording();
    else if (mode === 'browser') startBrowserListening();
    else {
      if (geminiInputReady()) startGeminiRecording();
      else startBrowserListening();
    }
  }

  function manualReply() {
    if (!refs.userText) return;
    var text = refs.userText.textContent.trim();
    if (!text || text === '…' || text === 'Henüz konuşmadın.') {
      XSX.notify.info('Önce mikrofonla bir şey söyle.');
      return;
    }
    var last = conversation[conversation.length - 1];
    if (!last || last.role !== 'user' || last.text !== text) conversation.push({ role: 'user', text: text });
    if (!thinking) respond(text);
  }

  function testVoice() {
    if (!XSX.speech.ttsSupported) {
      XSX.notify.warn('Bu tarayıcı ses sentezini desteklemiyor.');
      return;
    }
    var text = (refs.testText.value || '').trim() || 'Merhaba, ben XSX. Türkçe sesli asistanın hazır.';
    XSX.speech.speak(XSX.speech.quickSpeech(text), { lang: langCode(), rate: selectedRate() });
  }

  function vpStatus(text, tone) {
    if (!refs.vpStatus) return;
    refs.vpStatus.hidden = !text;
    refs.vpStatus.textContent = text || '';
    refs.vpStatus.classList.toggle('is-error', tone === 'error');
  }

  function renderProfileMetrics(profile) {
    if (!refs.vpMetrics) return;
    var gender = profile.gender === 'male' ? 'erkek tınısı' : profile.gender === 'female' ? 'kadın tınısı' : 'belirsiz tını';
    refs.vpMetrics.hidden = false;
    refs.vpMetrics.innerHTML =
      '<span class="vp-chip"><strong>' + Math.round(profile.f0) + ' Hz</strong> perde · ' + u.escapeHTML(gender) + '</span>' +
      '<span class="vp-chip"><strong>' + Math.round(profile.centroid || 0) + ' Hz</strong> tizlik merkezi</span>' +
      '<span class="vp-chip"><strong>' + Number(profile.syllableRate).toFixed(1) + '/sn</strong> hece hızı</span>' +
      '<span class="vp-chip"><strong>' + Number(profile.duration).toFixed(1) + ' sn</strong> konuşma</span>' +
      '<span class="vp-chip"><strong>%' + profile.confidence + '</strong> ölçüm güveni</span>';
  }

  function candidateCard(item, active) {
    return '<article class="vp-card' + (active ? ' is-active' : '') + '" data-letter="' + item.letter + '">' +
      '<span class="vp-letter">' + item.letter + '</span>' +
      '<div class="vp-body">' +
        '<strong>' + u.escapeHTML(item.title) + '</strong>' +
        '<span>' + u.escapeHTML(item.voiceLabel) + '</span>' +
        '<small>' + u.escapeHTML(item.description) + ' Hız ' + item.rate.toFixed(2) + 'x · Perde ' + item.pitch.toFixed(2) + ' · Benzerlik ~%' + item.score + '</small>' +
      '</div>' +
      '<div class="vp-actions">' +
        '<button type="button" class="btn btn-ghost btn-xs" data-vp-play="' + item.letter + '">' + XSX.icon('play') + '<span>Dinle</span></button>' +
        '<button type="button" class="btn btn-primary btn-xs" data-vp-apply="' + item.letter + '">' + XSX.icon('check') + '<span>Uygula</span></button>' +
      '</div>' +
    '</article>';
  }

  function renderCandidates() {
    if (!refs.vpCandidates) return;
    var saved = XSX.settings.voiceProfile;
    var savedLetter = saved && saved.letter;
    if (!profileState.candidates.length) {
      refs.vpCandidates.innerHTML = '<p class="vp-empty">Ses dosyası yükleyince A, B, C ve D adayları burada listelenir.</p>';
      return;
    }
    refs.vpCandidates.innerHTML = profileState.candidates.map(function (item) {
      return candidateCard(item, savedLetter === item.letter);
    }).join('');
  }

  function analyzeVoiceFile(file) {
    if (!file) return;
    if (!XSX.voiceProfile) {
      vpStatus('Ses analiz motoru yüklenemedi.', 'error');
      return;
    }
    if (refs.vpFileLabel) refs.vpFileLabel.textContent = file.name + ' · ' + Math.round(file.size / 1024) + ' KB';
    if (refs.vpState) refs.vpState.textContent = 'Analiz…';
    if (refs.vpMetrics) refs.vpMetrics.hidden = true;
    if (refs.vpCandidates) refs.vpCandidates.innerHTML = '';
    vpStatus('Kayıt çözümleniyor; perde, tizlik ve hece hızı ölçülüyor…', '');
    XSX.voiceProfile.analyzeFile(file).then(function (profile) {
      profileState.profile = profile;
      profileState.candidates = XSX.voiceProfile.buildCandidates(profile);
      if (refs.vpState) refs.vpState.textContent = profileState.candidates.length + ' aday';
      renderProfileMetrics(profile);
      renderCandidates();
      vpStatus('Analiz tamam. ' + (profile.source || file.name) + ' için A–D adayları hazır. Gerçek klonlama yapılmaz; sistem sesleri arasından en yakın ton seçilir.', '');
      XSX.notify.success('Ses analizi tamamlandı; A–D adayları hazır.');
    }).catch(function (error) {
      profileState.profile = null;
      profileState.candidates = [];
      if (refs.vpState) refs.vpState.textContent = 'Hata';
      vpStatus((error && error.message) || 'Ses dosyası analiz edilemedi.', 'error');
      XSX.notify.warn((error && error.message) || 'Ses dosyası analiz edilemedi.');
    });
  }

  function findCandidate(letter) {
    return profileState.candidates.filter(function (item) { return item.letter === letter; })[0] || null;
  }

  function previewCandidate(letter) {
    var candidate = findCandidate(letter);
    if (!candidate) return;
    if (!XSX.speech.ttsSupported) {
      XSX.notify.warn('Bu ortam ses sentezini desteklemiyor.');
      return;
    }
    var text = (refs.testText && refs.testText.value || '').trim() || 'Merhaba, ben XSX. Bu, seçtiğin ses adayının kısa bir örneği.';
    XSX.speech.speak(XSX.speech.quickSpeech(text), {
      lang: langCode(),
      voiceName: candidate.voiceName,
      rate: candidate.rate,
      pitch: candidate.pitch
    });
    vpStatus(letter + ' adayı dinletiliyor: ' + candidate.voiceLabel, '');
  }

  function applyCandidate(letter) {
    var candidate = findCandidate(letter);
    if (!candidate) return;
    var profile = profileState.profile || {};
    XSX.settings.set({
      voiceName: candidate.voiceName,
      rate: candidate.rate,
      pitch: candidate.pitch,
      voiceProfile: {
        letter: candidate.letter,
        voiceName: candidate.voiceName,
        rate: candidate.rate,
        pitch: candidate.pitch,
        f0: profile.f0 || 0,
        centroid: profile.centroid || 0,
        syllableRate: profile.syllableRate || 0,
        source: profile.source || '',
        createdAt: new Date().toISOString()
      }
    });
    refreshVoices();
    if (refs.rate) {
      refs.rate.value = String(candidate.rate);
      if (refs.rateLabel) refs.rateLabel.textContent = candidate.rate.toFixed(2) + 'x';
    }
    if (refs.pitch) {
      refs.pitch.value = String(candidate.pitch);
      if (refs.pitchLabel) refs.pitchLabel.textContent = candidate.pitch.toFixed(2);
    }
    renderCandidates();
    vpStatus(letter + ' adayı uygulandı: ' + candidate.voiceLabel + ' · ' + candidate.rate.toFixed(2) + 'x · perde ' + candidate.pitch.toFixed(2), '');
    XSX.notify.success('Ses adayı ' + letter + ' uygulandı.');
  }

  function voiceChanged() {
    var value = refs.voiceSelect.value;
    XSX.settings.set({ voiceName: value });
    XSX.notify.info(value ? 'Ses seçildi: ' + value : 'Otomatik ses kullanılacak.');
  }

  function bindSwitch(node, getter, setter) {
    if (!node) return;
    node.addEventListener('click', function () {
      var next = !getter();
      setter(next);
      updateSwitches();
    });
  }

  function refreshDevices() {
    if (!refs.deviceSelect || !XSX.speech.inputDevices) return;
    XSX.speech.inputDevices().then(function (list) {
      if (!refs.deviceSelect) return;
      var current = XSX.settings.voiceDeviceId || '';
      var html = '<option value="">Varsayılan mikrofon</option>';
      var found = false;
      (list || []).forEach(function (device, index) {
        var id = String(device.deviceId || '');
        if (!id || id === 'default' || id === 'communications') return;
        if (id === current) found = true;
        var label = device.label || ('Mikrofon ' + (index + 1));
        html += '<option value="' + u.escapeHTML(id) + '">' + u.escapeHTML(label) + '</option>';
      });
      if (current && !found) html += '<option value="' + u.escapeHTML(current) + '">Seçili mikrofon (şu an görünmüyor)</option>';
      refs.deviceSelect.innerHTML = html;
      refs.deviceSelect.value = current;
    });
  }

  function setCameraUi(open) {
    if (refs.camChip) refs.camChip.textContent = open ? 'Kamera açık — izinli' : 'Kamera kapalı';
    if (refs.camEmpty) refs.camEmpty.hidden = !!open;
    if (refs.camVideo) refs.camVideo.classList.toggle('is-live', !!open);
    if (refs.camOpenBtn) refs.camOpenBtn.disabled = !!open;
    if (refs.camCloseBtn) refs.camCloseBtn.disabled = !open;
    if (refs.camShotBtn) refs.camShotBtn.disabled = !open || analyzing;
  }

  function stopCamera() {
    if (cameraStream) {
      try { cameraStream.getTracks().forEach(function (track) { track.stop(); }); }
      catch (e) { /* yoksay */ }
    }
    cameraStream = null;
    camOn = false;
    analyzing = false;
    if (refs.camVideo) {
      try { refs.camVideo.pause(); } catch (e) { /* yoksay */ }
      refs.camVideo.srcObject = null;
    }
    setCameraUi(false);
  }

  function startCamera() {
    if (camOn) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      XSX.notify.warn('Bu ortam kamera erişimini desteklemiyor.');
      return;
    }
    if (refs.camChip) refs.camChip.textContent = 'Kamera izni isteniyor…';
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    }).then(function (stream) {
      cameraStream = stream;
      camOn = true;
      if (refs.camVideo) {
        refs.camVideo.srcObject = stream;
        var played = refs.camVideo.play();
        if (played && played.catch) played.catch(function () {});
      }
      setCameraUi(true);
      if (refs.camResult) refs.camResult.hidden = true;
      if (refs.camHint) refs.camHint.textContent = 'Kamera açık. Bir kare çöz ya da soru yazıp “Kareyi çöz”e bas. Görüntü kaydedilmez.';
    }).catch(function (error) {
      camOn = false;
      var name = (error && error.name) || '';
      var message = 'Kamera açılamadı.';
      if (name === 'NotAllowedError' || name === 'SecurityError') message = 'Kamera izni verilmedi. Tarayıcı adres çubuğundan izin verip tekrar dene.';
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') message = 'Kamera bulunamadı. Bir web kamerası bağlı mı?';
      else if (name === 'NotReadableError' || name === 'TrackStartError') message = 'Kamera başka bir uygulama tarafından kullanılıyor.';
      setCameraUi(false);
      if (refs.camChip) refs.camChip.textContent = 'Kamera açılamadı';
      if (refs.camResult) {
        refs.camResult.hidden = false;
        refs.camResult.textContent = message;
        refs.camResult.classList.add('is-warn');
      }
      XSX.notify.warn(message);
    });
  }

  function captureFrame() {
    if (!camOn || !refs.camVideo || analyzing) return;
    if (!XSX.ai.isReady()) {
      XSX.notify.warn('Kareyi çözümlemek için Ayarlar’dan Gemini veya OpenAI API anahtarı ekle.');
      if (refs.camResult) {
        refs.camResult.hidden = false;
        refs.camResult.textContent = 'Kareyi çözümlemek için AI anahtarı gerekli. Ayarlar > API bölümünden ekleyebilirsin.';
        refs.camResult.classList.add('is-warn');
      }
      return;
    }
    var video = refs.camVideo;
    var width = video.videoWidth || 640;
    var height = video.videoHeight || 480;
    var scale = Math.min(1, 960 / Math.max(width, height));
    var canvas = refs.camCanvas;
    if (!canvas) return;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    try {
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    } catch (error) {
      XSX.notify.warn('Kare alınamadı: ' + (error.message || 'bilinmeyen hata'));
      return;
    }
    var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    var base64 = dataUrl.split(',')[1];
    var question = (refs.camQuestion && refs.camQuestion.value || '').trim();
    analyzing = true;
    setCameraUi(true);
    if (refs.camResult) {
      refs.camResult.hidden = false;
      refs.camResult.classList.remove('is-warn');
      refs.camResult.textContent = 'Kare ' + XSX.ai.providerInfo().label + ' sunucusuna gönderiliyor…';
    }
    setOrb('thinking');
    setStatus('Kamerayı inceliyor…', question || 'Kare çözümleniyor');
    XSX.ai.describeImage(base64, 'image/jpeg', question).then(function (text) {
      var clean = String(text || '').trim() || 'Kare için yanıt üretilemedi.';
      analyzing = false;
      setCameraUi(camOn);
      if (refs.camResult) refs.camResult.textContent = clean;
      if (refs.camHint) refs.camHint.textContent = 'Kare çözümlendi. Görüntü kaydedilmedi; yalnızca bu istek için gönderildi.';
      displayReply(clean, 'Kamera karesi', '');
      setOrb('idle');
      setStatus('Hazır', 'Kamera yanıtı hazır; sesli okunuyor.');
      speakReply(clean);
    }).catch(function (error) {
      analyzing = false;
      setCameraUi(camOn);
      var message = (error && error.message) || 'Kare çözümlenemedi.';
      if (refs.camResult) {
        refs.camResult.textContent = message;
        refs.camResult.classList.add('is-warn');
      }
      displayReply('Kareyi çözemedim.', message, 'warn');
      setOrb('error');
      setStatus('Kamera hatası', message);
      setTimeout(function () { if (refs.orb && refs.orb.getAttribute('data-state') === 'error') setOrb('idle'); }, 2400);
    });
  }

  function setScreenUi(open) {
    if (refs.screenChip) refs.screenChip.textContent = open ? 'Ekran açık — izinli' : 'Ekran kapalı';
    if (refs.screenEmpty) refs.screenEmpty.hidden = !!open;
    if (refs.screenVideo) refs.screenVideo.classList.toggle('is-live', !!open);
    if (refs.screenOpenBtn) refs.screenOpenBtn.disabled = !!open;
    if (refs.screenCloseBtn) refs.screenCloseBtn.disabled = !open;
    if (refs.screenShotBtn) refs.screenShotBtn.disabled = !open || screenAnalyzing;
  }

  function stopScreen(note) {
    if (screenStream) {
      try { screenStream.getTracks().forEach(function (track) { track.stop(); }); }
      catch (e) { /* yoksay */ }
    }
    screenStream = null;
    screenOn = false;
    screenAnalyzing = false;
    if (refs.screenVideo) {
      try { refs.screenVideo.pause(); } catch (e) { /* yoksay */ }
      refs.screenVideo.srcObject = null;
    }
    setScreenUi(false);
    if (refs.screenHint) refs.screenHint.textContent = note || 'Ekran paylaşımı kapalı. Yalnızca sen açtığında görüntü alınır.';
  }

  function startScreen() {
    if (screenOn) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      XSX.notify.warn('Bu ortam ekran paylaşımını desteklemiyor.');
      return;
    }
    if (refs.screenChip) refs.screenChip.textContent = 'Ekran seçimi bekleniyor…';
    if (refs.screenResult) refs.screenResult.hidden = true;
    navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 10, max: 15 } },
      audio: false
    }).then(function (stream) {
      screenStream = stream;
      screenOn = true;
      if (refs.screenVideo) {
        refs.screenVideo.srcObject = stream;
        var played = refs.screenVideo.play();
        if (played && played.catch) played.catch(function () {});
      }
      var track = stream.getVideoTracks()[0];
      if (track && track.addEventListener) {
        track.addEventListener('ended', function () {
          if (screenOn) stopScreen('Paylaşım tarayıcıdan durduruldu.');
          if (refs.screenChip) refs.screenChip.textContent = 'Paylaşım durduruldu';
        });
      }
      setScreenUi(true);
      if (refs.screenHint) refs.screenHint.textContent = 'Ekran paylaşılıyor. Bir kare çöz ya da soru yazıp “Kareyi çöz”e bas. Görüntü kaydedilmez.';
    }).catch(function (error) {
      screenOn = false;
      var name = (error && error.name) || '';
      var message = 'Ekran paylaşımı açılamadı.';
      if (name === 'NotAllowedError' || name === 'SecurityError') message = 'Ekran paylaşımına izin verilmedi veya pencere seçilmedi.';
      else if (name === 'NotFoundError') message = 'Paylaşılacak ekran veya pencere bulunamadı.';
      else if (name === 'NotSupportedError') message = 'Bu ortam ekran paylaşımını desteklemiyor.';
      setScreenUi(false);
      if (refs.screenChip) refs.screenChip.textContent = 'Ekran açılamadı';
      if (refs.screenResult) {
        refs.screenResult.hidden = false;
        refs.screenResult.textContent = message;
        refs.screenResult.classList.add('is-warn');
      }
      XSX.notify.warn(message);
    });
  }

  function captureScreenFrame() {
    if (!screenOn || !refs.screenVideo || screenAnalyzing) return;
    if (!XSX.ai.isReady()) {
      XSX.notify.warn('Ekran karesini çözümlemek için Ayarlar’dan Gemini veya OpenAI API anahtarı ekle.');
      if (refs.screenResult) {
        refs.screenResult.hidden = false;
        refs.screenResult.textContent = 'Ekran karesini çözümlemek için AI anahtarı gerekli.';
        refs.screenResult.classList.add('is-warn');
      }
      return;
    }
    var video = refs.screenVideo;
    var width = video.videoWidth || 1280;
    var height = video.videoHeight || 720;
    var scale = Math.min(1, 1280 / Math.max(width, height));
    var canvas = refs.screenCanvas;
    if (!canvas) return;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    try {
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    } catch (error) {
      XSX.notify.warn('Ekran karesi alınamadı: ' + (error.message || 'bilinmeyen hata'));
      return;
    }
    var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    var base64 = dataUrl.split(',')[1];
    var question = (refs.screenQuestion && refs.screenQuestion.value || '').trim() ||
      'Bu ekranda ne olduğunu ve dikkat edilmesi gereken şeyleri kısaca anlat.';
    screenAnalyzing = true;
    setScreenUi(true);
    if (refs.screenResult) {
      refs.screenResult.hidden = false;
      refs.screenResult.classList.remove('is-warn');
      refs.screenResult.textContent = 'Ekran karesi ' + XSX.ai.providerInfo().label + ' sunucusuna gönderiliyor…';
    }
    setOrb('thinking');
    setStatus('Ekranı inceliyor…', question);
    XSX.ai.describeImage(base64, 'image/jpeg', question).then(function (text) {
      var clean = String(text || '').trim() || 'Ekran karesi için yanıt üretilemedi.';
      screenAnalyzing = false;
      setScreenUi(screenOn);
      if (refs.screenResult) refs.screenResult.textContent = clean;
      if (refs.screenHint) refs.screenHint.textContent = 'Ekran karesi çözümlendi. Görüntü kaydedilmedi; yalnızca bu istek için gönderildi.';
      XSX.lastReply = clean;
      displayReply(clean, 'Ekran karesi', '');
      setOrb('idle');
      setStatus('Hazır', 'Ekran yanıtı hazır; sesli okunuyor.');
      speakReply(clean);
    }).catch(function (error) {
      screenAnalyzing = false;
      setScreenUi(screenOn);
      var message = (error && error.message) || 'Ekran karesi çözümlenemedi.';
      if (refs.screenResult) {
        refs.screenResult.textContent = message;
        refs.screenResult.classList.add('is-warn');
      }
      displayReply('Ekran karesini çözemedim.', message, 'warn');
      setOrb('error');
      setStatus('Ekran hatası', message);
      setTimeout(function () { if (refs.orb && refs.orb.getAttribute('data-state') === 'error') setOrb('idle'); }, 2400);
    });
  }

  function captureScreen() {
    if (!screenOn) {
      try { XSX.bus.emit('voice:focus-screen'); } catch (e) { /* yoksay */ }
      return false;
    }
    captureScreenFrame();
    return true;
  }

  function mount(host) {
    el = host;
    el.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<span class="eyebrow">SES STÜDYOSU</span>' +
          '<h2>Türkçe konuş, Türkçe yanıt al.</h2>' +
          '<p>Mikrofonla konuş; XSX yazıya döksün, yanıtlasın ve robotun ağzı sesle birlikte hareket etsin. Tarayıcı izinleri dışına çıkılmaz.</p>' +
        '</div>' +
        '<div class="page-actions"><span class="mode-chip" data-role="mode-chip">Yerel mod</span></div>' +
      '</div>' +
      '<div class="notice" data-role="support-notice" hidden></div>' +
      '<div class="voice-grid">' +
        '<section class="voice-stage card">' +
          '<div class="voice-orb" data-role="orb" data-state="idle">' +
            '<span class="orb-ring r1"></span><span class="orb-ring r2"></span><span class="orb-ring r3"></span>' +
            '<button type="button" class="voice-mic" data-role="mic" aria-label="Mikrofonu aç / kapat">' + XSX.icon('mic') + '</button>' +
          '</div>' +
          '<strong class="voice-status" data-role="status">Hazır</strong>' +
          '<p class="voice-hint" data-role="voice-hint">Mikrofon düğmesine bas ve Türkçe konuş.</p>' +
          '<div class="voice-transcript">' +
            '<div class="vt-row user"><span class="vt-label">Sen</span><p data-role="user-text">Henüz konuşmadın.</p></div>' +
            '<div class="vt-row ai"><span class="vt-label">XSX</span><p data-role="reply-text">Yanıtlar burada görünecek.</p></div>' +
            '<p class="vt-note" data-role="reply-note" hidden></p>' +
          '</div>' +
          '<div class="voice-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-role="reply">' + XSX.icon('send') + '<span>Yanıtla</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="send-rec" hidden>' + XSX.icon('send') + '<span>Şimdi gönder</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="cancel-rec" hidden>' + XSX.icon('stop') + '<span>Kaydı iptal et</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="stop">' + XSX.icon('stop') + '<span>Durdur</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-role="clear">' + XSX.icon('trash') + '<span>Temizle</span></button>' +
          '</div>' +
          '<div class="voice-switches">' +
            '<button type="button" class="switch-row" data-role="auto-switch" role="switch" aria-checked="true"><span class="switch" aria-hidden="true"></span><span>Otomatik yanıt</span></button>' +
            '<button type="button" class="switch-row" data-role="speak-switch" role="switch" aria-checked="true"><span class="switch" aria-hidden="true"></span><span>Yanıtı sesli oku</span></button>' +
            '<button type="button" class="switch-row" data-role="hands-switch" role="switch" aria-checked="false"><span class="switch" aria-hidden="true"></span><span>Eller serbest (açık bırak)</span></button>' +
          '</div>' +
          '<div class="voice-meta">' +
            '<span class="perm-chip" data-role="input-chip">Giriş: kontrol ediliyor…</span>' +
            '<span class="perm-chip" data-role="perm-chip">Mikrofon izni: kontrol ediliyor…</span>' +
            '<span class="perm-chip">Canlı yazı • susunca gönder</span>' +
            '<span class="perm-chip">Robot ağzı sesle senkron</span>' +
          '</div>' +
        '</section>' +
        '<aside class="voice-side">' +
          '<section class="card voice-match">' +
            '<div class="card-head"><h3>Ses eşleştirme (A–D)</h3><span class="count-pill" data-role="vp-state">MP3 / WAV</span></div>' +
            '<div class="card-pad voice-settings">' +
              '<p class="hint">Bir ses kaydı yükle; perde, tizlik ve konuşma hızını ölçüp sistemdeki en yakın sesi A, B, C ve D adayları olarak çıkarır. Gerçek ses klonlama değildir; sistem sesleri arasından en yakın tonu seçer.</p>' +
              '<label class="vp-drop" for="voice-profile-file">' +
                XSX.icon('upload') +
                '<span><strong>MP3 veya WAV seç</strong><small data-role="vp-file-label">Dosya seçilmedi · en fazla 32 MB</small></span>' +
              '</label>' +
              '<input class="sr-only" type="file" id="voice-profile-file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/*" data-role="vp-file" />' +
              '<p class="vp-status" data-role="vp-status" hidden></p>' +
              '<div class="vp-metrics" data-role="vp-metrics" hidden></div>' +
              '<div class="vp-candidates" data-role="vp-candidates"></div>' +
              '<p class="hint vp-note">Adayları dinle, beğendiğini uygula. Uygulanan ses hızı ve perdesi Ayarlar’a kaydedilir.</p>' +
            '</div>' +
          '</section>' +
          '<section class="card">' +
            '<div class="card-head"><h3>Ses ayarları</h3><span class="count-pill" data-role="voice-count">—</span></div>' +
            '<div class="card-pad voice-settings">' +
              '<div class="field">' +
                '<label class="label" for="voice-input-mode">Konuşma girişi</label>' +
                '<select class="select" id="voice-input-mode" data-role="input-mode">' +
                  '<option value="auto">Otomatik seç</option>' +
                  '<option value="browser">Tarayıcı ses tanıma</option>' +
                  '<option value="gemini">AI ses kaydı (Gemini / OpenAI)</option>' +
                '</select>' +
                '<span class="hint">Masaüstü uygulamasında API ses kaydı önerilir; tarayıcıda ses tanıma daha hızlıdır.</span>' +
              '</div>' +
              '<div class="field">' +
                '<div class="range-head"><label class="label" for="voice-device">Mikrofon cihazı</label><button type="button" class="voice-refresh" data-role="device-refresh">Yenile</button></div>' +
                '<select class="select" id="voice-device" data-role="device"><option value="">Varsayılan mikrofon</option></select>' +
                '<span class="hint">Cihaz adları yalnızca mikrofon izni verildikten sonra görünür.</span>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="voice-lang">Dil</label>' +
                '<select class="select" id="voice-lang" data-role="lang">' +
                  '<option value="tr">Türkçe (tr-TR)</option><option value="en">English (en-US)</option>' +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="voice-select">Ses</label>' +
                '<select class="select" id="voice-select" data-role="voice-select"></select>' +
                '<span class="hint">Ses listesi tarayıcıya ve işletim sistemine göre değişir.</span>' +
              '</div>' +
              '<div class="field">' +
                '<div class="range-head"><label class="label" for="voice-rate">Hız</label><span data-role="rate-label">2.00x</span></div>' +
                '<input type="range" id="voice-rate" min="0.5" max="2" step="0.05" data-role="rate" />' +
              '</div>' +
              '<div class="field">' +
                '<div class="range-head"><label class="label" for="voice-pitch">Perde</label><span data-role="pitch-label">1.00</span></div>' +
                '<input type="range" id="voice-pitch" min="0.5" max="1.6" step="0.05" data-role="pitch" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="voice-test-text">Test cümlesi</label>' +
                '<input class="input" id="voice-test-text" data-role="test-text" maxlength="180" value="Merhaba, ben XSX. Türkçe sesli asistanın hazır." />' +
              '</div>' +
              '<div class="voice-test-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="test">' + XSX.icon('volume') + '<span>Test et</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="stop-speech">' + XSX.icon('stop') + '<span>Sus</span></button>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<section class="card">' +
            '<div class="card-head"><h3>Nasıl çalışır?</h3></div>' +
            '<div class="card-pad voice-notes">' +
              '<p><strong>Mikrofon</strong> yalnızca sen izin verdiğinde açılır. Tarayıcıda yazdığın metin konuşurken canlı görünür; kısa sessizlikte otomatik gönderilir. Masaüstünde sessizlik algılanınca kayıt biter ve seçili AI sağlayıcısı yazıya döker.</p>' +
              '<p><strong>Kamera</strong> yalnızca “Kamerayı aç” dediğinde çalışır. Çözdüğün kare yalnızca seçili AI sağlayıcısına gönderilir; XSX görüntüyü kaydetmez.</p>' +
              '<p><strong>API anahtarı yoksa</strong> yanıtlar yerel motordan gelir ve bilgi sorularında sınırlıdır. Ayarlar’dan API bağlayabilirsin.</p>' +
              '<p><strong>Öneri:</strong> Chrome veya Edge, HTTPS ya da localhost. Ses tanıma bazı tarayıcılarda yalnızca çevrimiçi çalışır.</p>' +
            '</div>' +
          '</section>' +
        '</aside>' +
        '<section class="card voice-camera" data-role="camera-card">' +
          '<div class="card-head"><h3>Kamera</h3><span class="perm-chip" data-role="cam-chip">Kamera kapalı</span></div>' +
          '<div class="card-pad voice-camera-body">' +
            '<div class="cam-frame">' +
              '<video data-role="cam-video" playsinline muted></video>' +
              '<div class="cam-empty" data-role="cam-empty">Kamera kapalı. Yalnızca sen açtığında görüntü alınır; izin vermezsen hiçbir şey kaydedilmez.</div>' +
              '<canvas data-role="cam-canvas" hidden></canvas>' +
            '</div>' +
            '<div class="cam-panel">' +
              '<p class="hint" data-role="cam-hint">Kamerayı aç, bir kare çöz. Kare yalnızca seçili AI sağlayıcısına gönderilir; XSX görüntüyü kaydetmez.</p>' +
              '<div class="field">' +
                '<label class="label" for="cam-question">Soru (isteğe bağlı)</label>' +
                '<input class="input" id="cam-question" data-role="cam-question" maxlength="160" placeholder="Örn: Masamda ne var?" />' +
              '</div>' +
              '<div class="voice-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="cam-open">' + XSX.icon('eye') + '<span>Kamerayı aç</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="cam-shot" disabled>' + XSX.icon('send') + '<span>Kareyi çöz</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="cam-close" disabled>' + XSX.icon('stop') + '<span>Kapat</span></button>' +
              '</div>' +
              '<p class="cam-result" data-role="cam-result" hidden></p>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="card voice-camera" data-role="screen-card">' +
          '<div class="card-head"><h3>Ekran paylaşımı</h3><span class="perm-chip" data-role="screen-chip">Ekran kapalı</span></div>' +
          '<div class="card-pad voice-camera-body">' +
            '<div class="cam-frame">' +
              '<video data-role="screen-video" playsinline muted></video>' +
              '<div class="cam-empty" data-role="screen-empty">Ekran kapalı. “Ekranı paylaş”a bastığında tarayıcı hangi ekranı veya pencereyi seçeceğini sorar.</div>' +
              '<canvas data-role="screen-canvas" hidden></canvas>' +
            '</div>' +
            '<div class="cam-panel">' +
              '<p class="hint" data-role="screen-hint">Paylaşılan ekrandan bir kare çözebilirsin. Görüntü kaydedilmez; kare yalnızca seçili AI sağlayıcısına gönderilir.</p>' +
              '<div class="field">' +
                '<label class="label" for="screen-question">Soru (isteğe bağlı)</label>' +
                '<input class="input" id="screen-question" data-role="screen-question" maxlength="160" placeholder="Örn: Bu ekranda hata var mı?" />' +
              '</div>' +
              '<div class="voice-actions">' +
                '<button type="button" class="btn btn-primary btn-sm" data-role="screen-open">' + XSX.icon('monitor') + '<span>Ekranı paylaş</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="screen-shot" disabled>' + XSX.icon('send') + '<span>Kareyi çöz</span></button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-role="screen-close" disabled>' + XSX.icon('stop') + '<span>Paylaşımı bitir</span></button>' +
              '</div>' +
              '<p class="cam-result" data-role="screen-result" hidden></p>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>';

    refs.orb = el.querySelector('[data-role="orb"]');
    refs.micBtn = el.querySelector('[data-role="mic"]');
    refs.status = el.querySelector('[data-role="status"]');
    refs.hint = el.querySelector('[data-role="voice-hint"]');
    refs.userText = el.querySelector('[data-role="user-text"]');
    refs.replyText = el.querySelector('[data-role="reply-text"]');
    refs.replyNote = el.querySelector('[data-role="reply-note"]');
    refs.supportNotice = el.querySelector('[data-role="support-notice"]');
    refs.modeChip = el.querySelector('[data-role="mode-chip"]');
    refs.permChip = el.querySelector('[data-role="perm-chip"]');
    refs.inputChip = el.querySelector('[data-role="input-chip"]');
    refs.voiceSelect = el.querySelector('[data-role="voice-select"]');
    refs.voiceCount = el.querySelector('[data-role="voice-count"]');
    refs.langSelect = el.querySelector('[data-role="lang"]');
    refs.inputModeSelect = el.querySelector('[data-role="input-mode"]');
    refs.deviceSelect = el.querySelector('[data-role="device"]');
    refs.deviceRefresh = el.querySelector('[data-role="device-refresh"]');
    refs.rate = el.querySelector('[data-role="rate"]');
    refs.rateLabel = el.querySelector('[data-role="rate-label"]');
    refs.pitch = el.querySelector('[data-role="pitch"]');
    refs.pitchLabel = el.querySelector('[data-role="pitch-label"]');
    refs.testText = el.querySelector('[data-role="test-text"]');
    refs.testBtn = el.querySelector('[data-role="test"]');
    refs.autoSwitch = el.querySelector('[data-role="auto-switch"]');
    refs.speakSwitch = el.querySelector('[data-role="speak-switch"]');
    refs.handsSwitch = el.querySelector('[data-role="hands-switch"]');
    refs.sendRecBtn = el.querySelector('[data-role="send-rec"]');
    refs.cancelRecBtn = el.querySelector('[data-role="cancel-rec"]');
    refs.camChip = el.querySelector('[data-role="cam-chip"]');
    refs.camVideo = el.querySelector('[data-role="cam-video"]');
    refs.camCanvas = el.querySelector('[data-role="cam-canvas"]');
    refs.camEmpty = el.querySelector('[data-role="cam-empty"]');
    refs.camHint = el.querySelector('[data-role="cam-hint"]');
    refs.camQuestion = el.querySelector('[data-role="cam-question"]');
    refs.camResult = el.querySelector('[data-role="cam-result"]');
    refs.camOpenBtn = el.querySelector('[data-role="cam-open"]');
    refs.camShotBtn = el.querySelector('[data-role="cam-shot"]');
    refs.camCloseBtn = el.querySelector('[data-role="cam-close"]');
    refs.screenChip = el.querySelector('[data-role="screen-chip"]');
    refs.screenVideo = el.querySelector('[data-role="screen-video"]');
    refs.screenCanvas = el.querySelector('[data-role="screen-canvas"]');
    refs.screenEmpty = el.querySelector('[data-role="screen-empty"]');
    refs.screenHint = el.querySelector('[data-role="screen-hint"]');
    refs.screenQuestion = el.querySelector('[data-role="screen-question"]');
    refs.screenResult = el.querySelector('[data-role="screen-result"]');
    refs.screenOpenBtn = el.querySelector('[data-role="screen-open"]');
    refs.screenShotBtn = el.querySelector('[data-role="screen-shot"]');
    refs.screenCloseBtn = el.querySelector('[data-role="screen-close"]');
    refs.vpFile = el.querySelector('[data-role="vp-file"]');
    refs.vpFileLabel = el.querySelector('[data-role="vp-file-label"]');
    refs.vpState = el.querySelector('[data-role="vp-state"]');
    refs.vpStatus = el.querySelector('[data-role="vp-status"]');
    refs.vpMetrics = el.querySelector('[data-role="vp-metrics"]');
    refs.vpCandidates = el.querySelector('[data-role="vp-candidates"]');

    autoReply = XSX.settings.autoReply !== false;
    handsFree = !!XSX.settings.handsFree;
    handsFreePaused = false;

    refs.langSelect.value = XSX.settings.assistantLang === 'en' ? 'en' : 'tr';
    refs.rate.value = String(XSX.settings.rate || 2);
    refs.pitch.value = String(XSX.settings.pitch || 1);
    refs.rateLabel.textContent = Number(refs.rate.value).toFixed(2) + 'x';
    refs.pitchLabel.textContent = Number(refs.pitch.value).toFixed(2);

    if (refs.inputModeSelect) refs.inputModeSelect.value = XSX.settings.voiceInputMode || 'auto';
    refreshDevices();
    refreshVoices();
    refreshMode();
    checkSupport();
    updateSwitches();
    permissionState();

    refs.micBtn.addEventListener('click', startListening);
    if (refs.sendRecBtn) refs.sendRecBtn.addEventListener('click', stopGeminiRecording);
    if (refs.cancelRecBtn) refs.cancelRecBtn.addEventListener('click', function () {
      stopAll();
      XSX.notify.info('Kayıt iptal edildi.');
    });
    if (refs.camOpenBtn) refs.camOpenBtn.addEventListener('click', startCamera);
    if (refs.camCloseBtn) refs.camCloseBtn.addEventListener('click', function () {
      stopCamera();
      if (refs.camHint) refs.camHint.textContent = 'Kamera kapalı. Yalnızca sen açtığında görüntü alınır.';
    });
    if (refs.camShotBtn) refs.camShotBtn.addEventListener('click', captureFrame);
    if (refs.screenOpenBtn) refs.screenOpenBtn.addEventListener('click', startScreen);
    if (refs.screenCloseBtn) refs.screenCloseBtn.addEventListener('click', function () {
      stopScreen();
      if (refs.screenResult) refs.screenResult.hidden = true;
    });
    if (refs.screenShotBtn) refs.screenShotBtn.addEventListener('click', captureScreenFrame);
    el.querySelector('[data-role="reply"]').addEventListener('click', manualReply);
    el.querySelector('[data-role="stop"]').addEventListener('click', stopAll);
    el.querySelector('[data-role="clear"]').addEventListener('click', function () {
      conversation = [];
      if (refs.userText) refs.userText.textContent = 'Henüz konuşmadın.';
      displayReply('Yanıtlar burada görünecek.', '', '');
      setOrb('idle');
      setStatus('Hazır', 'Konuşma temizlendi.');
      XSX.speech.stop();
      XSX.notify.success('Ses konuşması temizlendi.');
    });
    el.querySelector('[data-role="test"]').addEventListener('click', testVoice);
    el.querySelector('[data-role="stop-speech"]').addEventListener('click', function () {
      XSX.speech.stop();
      setStatus('Hazır', 'Ses durduruldu.');
    });

    refs.langSelect.addEventListener('change', function () {
      XSX.settings.set({ assistantLang: refs.langSelect.value === 'en' ? 'en' : 'tr' });
      refreshVoices();
      refreshMode();
      XSX.notify.info(refs.langSelect.value === 'en' ? 'İngilizce ses moduna geçildi.' : 'Türkçe ses moduna geçildi.');
    });
    refs.voiceSelect.addEventListener('change', voiceChanged);
    if (refs.inputModeSelect) refs.inputModeSelect.addEventListener('change', function () {
      var value = refs.inputModeSelect.value;
      XSX.settings.set({ voiceInputMode: value === 'browser' || value === 'gemini' ? value : 'auto' });
      refreshMode();
      checkSupport();
      refreshDevices();
      XSX.notify.info(value === 'gemini' ? 'Giriş modu: AI ses kaydı (Gemini / OpenAI).' : value === 'browser' ? 'Giriş modu: tarayıcı ses tanıma.' : 'Giriş modu otomatik seçilecek.');
    });
    if (refs.deviceSelect) refs.deviceSelect.addEventListener('change', function () {
      XSX.settings.set({ voiceDeviceId: refs.deviceSelect.value || '' });
      XSX.notify.info(refs.deviceSelect.value ? 'Mikrofon seçildi.' : 'Varsayılan mikrofon kullanılacak.');
    });
    if (refs.deviceRefresh) refs.deviceRefresh.addEventListener('click', function () {
      permissionState();
      refreshDevices();
    });
    bindSwitch(refs.handsSwitch, function () { return handsFree; }, function (next) {
      handsFree = next;
      handsFreePaused = false;
      XSX.settings.set({ handsFree: next });
      if (!next && autoListenTimer) { clearTimeout(autoListenTimer); autoListenTimer = null; }
      XSX.notify.info(next ? 'Eller serbest açık: yanıt bittikten sonra mikrofon yeniden açılır ve bu ayar hatırlanır.' : 'Eller serbest kapalı.');
      if (next && !thinking && !listening && !recording && !XSX.speech.isSpeaking()) scheduleAutoListen();
    });
    if (refs.vpFile) {
      refs.vpFile.addEventListener('change', function () {
        var file = refs.vpFile.files && refs.vpFile.files[0];
        if (file) analyzeVoiceFile(file);
      });
    }
    if (refs.vpCandidates) {
      refs.vpCandidates.addEventListener('click', function (event) {
        var play = event.target.closest ? event.target.closest('[data-vp-play]') : null;
        var apply = event.target.closest ? event.target.closest('[data-vp-apply]') : null;
        if (play) previewCandidate(play.getAttribute('data-vp-play'));
        else if (apply) applyCandidate(apply.getAttribute('data-vp-apply'));
      });
    }
    renderCandidates();
    refs.rate.addEventListener('input', function () {
      refs.rateLabel.textContent = Number(refs.rate.value).toFixed(2) + 'x';
      XSX.settings.set({ rate: Number(refs.rate.value) });
    });
    refs.pitch.addEventListener('input', function () {
      refs.pitchLabel.textContent = Number(refs.pitch.value).toFixed(2);
      XSX.settings.set({ pitch: Number(refs.pitch.value) });
    });

    bindSwitch(refs.autoSwitch, function () { return autoReply; }, function (next) {
      autoReply = next;
      XSX.settings.set({ autoReply: next });
      XSX.notify.info(next ? 'Otomatik yanıt açık.' : 'Otomatik yanıt kapalı.');
      if (next && handsFree && !handsFreePaused) scheduleAutoListen(1000);
    });
    bindSwitch(refs.speakSwitch, function () { return !!(XSX.settings && XSX.settings.robotSpeak); }, function (next) {
      XSX.settings.set({ robotSpeak: next });
      if (!next) XSX.speech.stop();
    });

    XSX.bus.on('speech:state', function (payload) {
      if (!refs.orb) return;
      if (payload && payload.speaking) setOrb('speaking');
      else if (!listening && !thinking && refs.orb.getAttribute('data-state') === 'speaking') setOrb('idle');
      if (payload && payload.speaking) setStatus('Konuşuyor…', 'Sesli yanıt veriyor. Durdur ile kesebilirsin.');
      else if (payload && !payload.speaking && handsFree && autoReply && !listening && !recording) scheduleAutoListen();
    });
    XSX.bus.on('speech:stt-state', function (payload) {
      if (payload && payload.listening) setOrb('listening');
    });
    XSX.bus.on('voices:changed', refreshVoices);
    XSX.bus.on('workspace:open', function (payload) {
      if (payload && payload.key !== 'voice') {
        stopCamera();
        stopScreen();
        clearLiveSend();
        if (recording || listening) stopAll();
      } else if (payload && payload.key === 'voice' && handsFree) {
        handsFreePaused = false;
        setTimeout(maybeAutoStart, 700);
      }
    });
    XSX.bus.on('voice:focus-screen', function () {
      var card = el && el.querySelector('[data-role="screen-card"]');
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (refs.screenOpenBtn) refs.screenOpenBtn.focus();
    });
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopCamera();
        stopScreen();
      } else if (handsFree && !handsFreePaused) {
        maybeAutoStart();
      }
    });
    XSX.bus.on('settings:changed', function () {
      refreshMode();
      checkSupport();
      autoReply = XSX.settings.autoReply !== false;
      handsFree = !!XSX.settings.handsFree;
      updateSwitches();
      if (refs.langSelect) refs.langSelect.value = XSX.settings.assistantLang === 'en' ? 'en' : 'tr';
      if (refs.voiceSelect) refs.voiceSelect.value = XSX.settings.voiceName || '';
      if (refs.inputModeSelect) refs.inputModeSelect.value = XSX.settings.voiceInputMode || 'auto';
      if (refs.deviceSelect) refs.deviceSelect.value = XSX.settings.voiceDeviceId || '';
      if (refs.rate && document.activeElement !== refs.rate) {
        refs.rate.value = String(XSX.settings.rate || 2);
        if (refs.rateLabel) refs.rateLabel.textContent = Number(refs.rate.value).toFixed(2) + 'x';
      }
      if (refs.pitch && document.activeElement !== refs.pitch) {
        refs.pitch.value = String(XSX.settings.pitch || 1);
        if (refs.pitchLabel) refs.pitchLabel.textContent = Number(refs.pitch.value).toFixed(2);
      }
    });

    function newConversation() {
      replySession += 1;
      conversation = [];
      clearLiveSend();
      try { XSX.speech.stop(); } catch (e) { /* yoksay */ }
      if (refs.userText) refs.userText.textContent = 'Henüz konuşmadın.';
      displayReply('Yanıtlar burada görünecek.', '', '');
      setOrb('idle');
      setStatus('Hazır', 'Yeni konuşma başladı.');
      handsFreePaused = false;
      if (handsFree && autoReply) scheduleAutoListen(900);
    }

    XSX.voice = {
      startListening: startListening,
      stopAll: stopAll,
      startScreen: startScreen,
      stopScreen: stopScreen,
      captureScreen: captureScreen,
      startCamera: startCamera,
      stopCamera: stopCamera,
      newConversation: newConversation,
      analyzeVoiceFile: analyzeVoiceFile
    };

    setTimeout(function () {
      if (handsFree && !handsFreePaused) maybeAutoStart();
    }, 900);
  }

  XSX.workspaces = XSX.workspaces || {};
  XSX.workspaces.voice = {
    key: 'voice',
    title: 'Ses Stüdyosu',
    subtitle: 'Mikrofon, Türkçe tanıma ve sesli yanıt',
    icon: 'voice',
    group: 'ÜRETİM',
    order: 6,
    mount: mount
  };
})(window.XSX = window.XSX || {});
