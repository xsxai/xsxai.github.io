/* XSX AI — ses dosyası analizi ve A/B/C/D sistem sesi eşleştirme */
(function (XSX) {
  'use strict';

  var TARGET_RATE = 16000;
  var MAX_SECONDS = 60;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function percentile(values, ratio) {
    if (!values.length) return 0;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var index = clamp(Math.round((sorted.length - 1) * ratio), 0, sorted.length - 1);
    return sorted[index];
  }

  function median(values) {
    return percentile(values, 0.5);
  }

  function downmix(buffer) {
    var channels = buffer.numberOfChannels;
    var length = Math.min(buffer.length, Math.floor(buffer.sampleRate * MAX_SECONDS));
    var mono = new Float32Array(length);
    for (var c = 0; c < channels; c++) {
      var data = buffer.getChannelData(c);
      for (var i = 0; i < length; i++) mono[i] += data[i] / channels;
    }
    return mono;
  }

  function resample(mono, fromRate) {
    if (fromRate === TARGET_RATE) return mono;
    var ratio = TARGET_RATE / fromRate;
    var length = Math.max(1, Math.floor(mono.length * ratio));
    var out = new Float32Array(length);
    for (var i = 0; i < length; i++) {
      var pos = i / ratio;
      var base = Math.floor(pos);
      var next = Math.min(mono.length - 1, base + 1);
      var frac = pos - base;
      out[i] = mono[base] * (1 - frac) + mono[next] * frac;
    }
    return out;
  }

  function rmsOf(frame) {
    var sum = 0;
    for (var i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    return Math.sqrt(sum / frame.length);
  }

  function fft(re, im) {
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        var tr = re[i]; re[i] = re[j]; re[j] = tr;
        var ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var angle = -2 * Math.PI / len;
      var wRe = Math.cos(angle);
      var wIm = Math.sin(angle);
      for (var start = 0; start < n; start += len) {
        var curRe = 1;
        var curIm = 0;
        for (var k = 0; k < len / 2; k++) {
          var a = start + k;
          var b = a + len / 2;
          var vRe = re[b] * curRe - im[b] * curIm;
          var vIm = re[b] * curIm + im[b] * curRe;
          re[b] = re[a] - vRe;
          im[b] = im[a] - vIm;
          re[a] += vRe;
          im[a] += vIm;
          var nextRe = curRe * wRe - curIm * wIm;
          curIm = curRe * wIm + curIm * wRe;
          curRe = nextRe;
        }
      }
    }
  }

  function spectralCentroid(frame) {
    var size = 512;
    if (frame.length < size) return 0;
    var re = new Float32Array(size);
    var im = new Float32Array(size);
    for (var i = 0; i < size; i++) {
      var hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
      re[i] = frame[i] * hann;
    }
    fft(re, im);
    var weighted = 0;
    var total = 0;
    for (var k = 1; k < size / 2; k++) {
      var mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      weighted += (k * TARGET_RATE / size) * mag;
      total += mag;
    }
    return total > 0 ? weighted / total : 0;
  }

  function detectPitch(frame, rate) {
    var minLag = Math.floor(rate / 500);
    var maxLag = Math.floor(rate / 70);
    if (frame.length < maxLag + 2) return 0;
    var bestLag = 0;
    var bestScore = 0;
    var energy = 0;
    for (var i = 0; i < frame.length; i++) energy += frame[i] * frame[i];
    if (energy <= 0) return 0;
    for (var lag = minLag; lag <= maxLag; lag++) {
      var sum = 0;
      var count = frame.length - lag;
      for (var j = 0; j < count; j++) sum += frame[j] * frame[j + lag];
      var score = sum / energy;
      if (score > bestScore) { bestScore = score; bestLag = lag; }
    }
    if (bestScore < 0.28 || !bestLag) return 0;
    return rate / bestLag;
  }

  function genderFromF0(f0) {
    if (f0 && f0 < 155) return 'male';
    if (f0 && f0 > 192) return 'female';
    return 'neutral';
  }

  function voiceGender(name) {
    var value = String(name || '').toLocaleLowerCase('tr');
    if (/tolga|ahmet|mehmet|cem|erkek|male|david|mark|george|daniel|alex|onur|emre|burak/.test(value)) return 'male';
    if (/yelda|emel|seda|zeynep|elif|kadın|kadin|female|zira|susan|hazel|ayla|filiz|sevim/.test(value)) return 'female';
    return 'neutral';
  }

  function analyzeBuffer(buffer) {
    var mono = resample(downmix(buffer), buffer.sampleRate);
    var frameSize = 640;
    var hop = 320;
    var frames = [];
    var rmsValues = [];
    if (mono.length < frameSize * 4) throw new Error('Ses dosyası analiz için çok kısa. En az 1 saniyelik bir kayıt yükle.');

    for (var start = 0; start + frameSize <= mono.length; start += hop) {
      var frame = mono.subarray(start, start + frameSize);
      var rms = rmsOf(frame);
      frames.push({ start: start, rms: rms });
      rmsValues.push(rms);
    }

    var noise = percentile(rmsValues, 0.2);
    var peak = percentile(rmsValues, 0.95);
    if (peak < 0.004) throw new Error('Kayıt neredeyse sessiz. Daha net bir ses dosyası dene.');
    var threshold = Math.max(0.006, noise + (peak - noise) * 0.28);
    var voiced = frames.filter(function (item) { return item.rms >= threshold; });
    if (voiced.length < 8) throw new Error('Konuşma bulunamadı. Müzik yerine net bir insan sesi içeren dosya yükle.');

    var pitches = [];
    var centroids = [];
    var step = Math.max(1, Math.floor(voiced.length / 180));
    for (var i = 0; i < voiced.length; i += step) {
      var seg = mono.subarray(voiced[i].start, voiced[i].start + frameSize);
      var f0 = detectPitch(seg, TARGET_RATE);
      if (f0) pitches.push(f0);
      if (centroids.length < 120) {
        var centroid = spectralCentroid(seg);
        if (centroid) centroids.push(centroid);
      }
    }

    var f0Median = median(pitches);
    if (!f0Median) throw new Error('Perde (ton) ölçülemedi. Daha temiz bir kayıt dene.');

    var speechSeconds = (voiced[voiced.length - 1].start - voiced[0].start + hop) / TARGET_RATE;
    var envelope = frames.map(function (item) { return item.rms; });
    var smooth = envelope.map(function (value, idx) {
      var a = envelope[Math.max(0, idx - 1)];
      var b = envelope[Math.min(envelope.length - 1, idx + 1)];
      return (a + value + b) / 3;
    });
    var peakCount = 0;
    var lastPeak = -999;
    var minGap = Math.round(0.13 * TARGET_RATE / hop);
    for (var p = 1; p < smooth.length - 1; p++) {
      if (smooth[p] >= threshold && smooth[p] > smooth[p - 1] && smooth[p] >= smooth[p + 1] && p - lastPeak >= minGap) {
        peakCount += 1;
        lastPeak = p;
      }
    }
    var syllableRate = speechSeconds > 0.4 ? peakCount / speechSeconds : 0;
    if (!isFinite(syllableRate) || syllableRate <= 0) syllableRate = 4.2;
    syllableRate = clamp(syllableRate, 2, 7.5);

    var spread = pitches.length > 4 ? (percentile(pitches, 0.75) - percentile(pitches, 0.25)) / f0Median : 0.4;
    var confidence = Math.round(clamp(96 - spread * 55, 45, 95));

    return {
      f0: Math.round(f0Median * 10) / 10,
      centroid: Math.round((centroids.length ? median(centroids) : 0) * 10) / 10,
      syllableRate: Math.round(syllableRate * 10) / 10,
      voicedRatio: Math.round((voiced.length / frames.length) * 100),
      duration: Math.round(speechSeconds * 10) / 10,
      gender: genderFromF0(f0Median),
      confidence: confidence
    };
  }

  function analyzeFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('Ses dosyası seçilmedi.')); return; }
      if (file.size > 32 * 1024 * 1024) { reject(new Error('Dosya çok büyük. 32 MB altında bir MP3 veya WAV yükle.')); return; }
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { reject(new Error('Ses çözümleme bu ortamda desteklenmiyor.')); return; }
      var ctx;
      try { ctx = new Ctx(); } catch (e) { reject(new Error('Ses motoru başlatılamadı.')); return; }
      var reader = new FileReader();
      reader.onerror = function () {
        try { ctx.close(); } catch (e) { /* yoksay */ }
        reject(new Error('Dosya okunamadı.'));
      };
      reader.onload = function () {
        ctx.decodeAudioData(reader.result).then(function (buffer) {
          var result;
          try {
            result = analyzeBuffer(buffer);
          } catch (error) {
            try { ctx.close(); } catch (e) { /* yoksay */ }
            reject(error);
            return;
          }
          result.source = String(file.name || '').slice(0, 120);
          try { ctx.close(); } catch (e) { /* yoksay */ }
          resolve(result);
        }).catch(function () {
          try { ctx.close(); } catch (e) { /* yoksay */ }
          reject(new Error('MP3/WAV çözülemedi. Dosyanın bozuk olmadığını kontrol et.'));
        });
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function clampPitch(value) { return clamp(Number(value) || 1, 0.5, 1.6); }
  function clampRate(value) { return clamp(Number(value) || 1, 0.5, 2); }

  function voiceList() {
    var all = [];
    try { all = XSX.speech && XSX.speech.getVoices ? XSX.speech.getVoices() : []; }
    catch (e) { all = []; }
    var tr = all.filter(function (v) { return /^tr/i.test(v.lang || ''); });
    return tr.length ? tr : all;
  }

  function candidateFor(letter, title, description, voice, rate, pitch, score) {
    return {
      letter: letter,
      title: title,
      description: description,
      voiceName: voice ? voice.name : '',
      voiceLabel: voice ? voice.name + ' · ' + voice.lang : 'Sistem varsayılanı',
      rate: Math.round(clampRate(rate) * 20) / 20,
      pitch: Math.round(clampPitch(pitch) * 20) / 20,
      score: score
    };
  }

  function buildCandidates(profile) {
    var voices = voiceList();
    if (!voices.length) {
      return [{
        letter: 'A', title: 'Varsayılan ses', description: 'Sistemde ses listesi yok; varsayılan ses kullanılacak.',
        voiceName: '', voiceLabel: 'Sistem varsayılanı',
        rate: Math.round(clampRate(profile.syllableRate / 4.3) * 100) / 100,
        pitch: 1, score: 50
      }];
    }
    var measuredGender = profile.gender;
    var scored = voices.map(function (voice) {
      var gender = voiceGender(voice.name);
      var genderMatch = measuredGender === 'neutral' ? 0.5 : (gender === measuredGender ? 1 : (gender === 'neutral' ? 0.45 : 0));
      var natural = /natural|neural|google|microsoft/i.test(voice.name) ? 0.12 : 0;
      var score = 0.5 + genderMatch * 0.34 + natural;
      return { voice: voice, gender: gender, score: clamp(score, 0, 1) };
    }).sort(function (a, b) { return b.score - a.score; });

    var best = scored[0];
    var alternate = scored.length > 1 ? scored[1] : best;
    var baseExpected = best.gender === 'male' ? 125 : best.gender === 'female' ? 200 : 165;
    var pitchCap = (measuredGender !== 'neutral' && best.gender !== 'neutral' && best.gender !== measuredGender) ? 1.15 : 1.32;
    var pitchFit = clamp(profile.f0 / baseExpected, 0.8, pitchCap);
    var rateBase = clamp(profile.syllableRate / 4.3, 0.82, 1.28);
    var confidence = profile.confidence || 70;
    var genderFit = measuredGender === 'neutral' ? 0.7 : (best.gender === measuredGender ? 1 : (best.gender === 'neutral' ? 0.7 : 0.45));
    var topScore = Math.round(clamp(52 + confidence * 0.34 * genderFit, 46, 94));
    var mismatchNote = (measuredGender !== 'neutral' && best.gender !== 'neutral' && best.gender !== measuredGender)
      ? ' Bu dilde ölçülen tınıya çok yakın bir sistem sesi yok; en yakın ton kullanılıyor.'
      : '';

    var list = [
      candidateFor('A', 'En yakın eşleşme',
        'Ölçülen perde ve konuşma hızına en yakın aday.' + mismatchNote,
        best.voice, rateBase, pitchFit, topScore),
      candidateFor('B', 'Daha tok',
        'Biraz daha kalın perde; sakin ve ağır bir ton.',
        (best.gender === 'female' && alternate.gender === 'male') ? alternate.voice : best.voice,
        rateBase * 0.95, pitchFit * 0.9, Math.round(clamp(topScore - 7, 45, 90))),
      candidateFor('C', 'Daha ince',
        'Biraz daha yüksek perde; hareketli ve canlı bir ton.',
        best.voice, rateBase * 1.05, pitchFit * 1.08, Math.round(clamp(topScore - 9, 44, 88))),
      candidateFor('D', 'Dengeli',
        'Sistemin doğal perdesi; konuşma hızı ölçüme yakın.',
        best.voice, rateBase, 1, Math.round(clamp(topScore - 16, 42, 84)))
    ];

    var seen = {};
    list.forEach(function (item) {
      var key = item.voiceName + '|' + item.rate + '|' + item.pitch;
      if (seen[key]) item.pitch = Math.round(clampPitch(item.pitch + 0.06) * 100) / 100;
      seen[key] = true;
    });
    return list;
  }

  XSX.voiceProfile = {
    analyzeFile: analyzeFile,
    analyzeBuffer: analyzeBuffer,
    buildCandidates: buildCandidates,
    voices: voiceList,
    genderFromF0: genderFromF0
  };
})(window.XSX = window.XSX || {});
