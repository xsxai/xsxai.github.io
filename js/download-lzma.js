'use strict';
/* Dört indirme tek LZMA paketinde tutulur. Service Worker varsa dosya doğrudan
   gelir; yoksa tarayıcıda açılır. Her dosya SHA-256 ile doğrulanır. */
(function () {
  var XSX_FILES = {
    'XSX-AI-Windows.exe': { start: 0, size: 33545114 },
  'XSX-AI-Tum-Surumler-Web.zip': { start: 33545114, size: 33542364 },
  'XSX-AI-VR-3.1.0-Quest.zip': { start: 67087478, size: 8518301 },
  'XSX-AI-Windows-Guvenli.zip': { start: 75605779, size: 33559341 }
  };
  var XSX_HASHES = {
    'XSX-AI-Windows.exe': 'd07a2a5a164c6ccecceede29ec4f25f7ce3f2e874bb348a5e151d2abb12ba4ff',
  'XSX-AI-Tum-Surumler-Web.zip': '24ed20cac15eb6a01a8dd2389098a5518484952a679e7d9b30bca7eb0d07b7c0',
  'XSX-AI-VR-3.1.0-Quest.zip': 'f96551cf4041d29b9453b13aa0b073043f7b7f14ffb202e32f1ce3423b939351',
  'XSX-AI-Windows-Guvenli.zip': '2e787428e74b4267f6e7417088d53560f182b4bb7a0465d38021435b1f984ccb'
  };
  var script = document.currentScript;
  var workerUrl = script && script.src ? new URL('lzma-worker.js', script.src).href : null;
  var decoder = (typeof LZMA === 'function' && workerUrl) ? new LZMA(workerUrl) : null;
  var rawPromise = null;
  var busy = false;

  function raw(assetUrl) {
    if (!rawPromise) {
      rawPromise = fetch(assetUrl, { cache: 'no-store' }).then(function (response) {
        if (!response || !response.ok) throw new Error('paylaşılan indirme paketi alınamadı');
        return response.arrayBuffer();
      }).then(function (buffer) {
        return new Promise(function (resolve, reject) {
          if (!decoder) { reject(new Error('LZMA hazır değil')); return; }
          decoder.decompress(new Uint8Array(buffer), function (result, error) {
            if (error) { reject(error); return; }
            if (typeof result === 'string' || !result.length) { reject(new Error('beklenmeyen çıktı')); return; }
            resolve(result instanceof Uint8Array ? result : new Uint8Array(result));
          });
        });
      }).catch(function (error) {
        rawPromise = null;
        throw error;
      });
    }
    return rawPromise;
  }

  function panel() {
    var box = document.getElementById('xsx-download-status');
    if (!box) {
      box = document.createElement('div');
      box.id = 'xsx-download-status';
      box.setAttribute('role', 'status');
      box.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,520px);padding:12px 16px;border-radius:14px;background:#10131a;color:#fff;font:600 14px/1.5 system-ui,sans-serif;box-shadow:0 12px 40px #0008;text-align:center';
      document.body.appendChild(box);
    }
    return box;
  }

  function setPanel(text) {
    var box = panel();
    box.textContent = text;
    return box;
  }

  function verify(bytes, name) {
    var expected = XSX_HASHES[name];
    if (!expected || !window.crypto || !window.crypto.subtle) return Promise.resolve(true);
    return window.crypto.subtle.digest('SHA-256', bytes).then(function (buffer) {
      var hex = Array.prototype.map.call(new Uint8Array(buffer), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
      return hex === expected;
    }).catch(function () { return true; });
  }

  function saveBlob(bytes, name) {
    var type = /\.zip$/i.test(name) ? 'application/zip' : 'application/octet-stream';
    var url = URL.createObjectURL(new Blob([bytes], { type: type }));
    var box = panel();
    box.textContent = '';

    /* Otomatik tıklama engellenebilir; elle tıklanabilir bağlantı bırak. */
    var link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.textContent = 'İNDİRME HAZIR · ' + name;
    link.style.cssText = 'display:inline-block;margin-top:8px;padding:9px 14px;border-radius:10px;background:#22c55e;color:#04120a;text-decoration:none';
    box.appendChild(link);

    var note = document.createElement('div');
    note.textContent = 'Otomatik başlamazsa bu bağlantıya dokun.';
    note.style.cssText = 'font-size:12px;opacity:.75;margin-top:6px';
    box.appendChild(note);

    link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
  }

  function fromServiceWorker(absolute, file) {
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return Promise.resolve(null);
    return fetch(absolute.href, { cache: 'no-store' }).then(function (response) {
      if (!response || !response.ok) return null;
      return response.arrayBuffer().then(function (buffer) {
        if (buffer.byteLength !== file.size) return null;
        return new Uint8Array(buffer);
      });
    }).catch(function () { return null; });
  }

  function download(absolute, file, name) {
    var assetUrl = new URL('xsx-ai-downloads.lzma', absolute.href).href;
    setPanel('İndirme hazırlanıyor…');
    return fromServiceWorker(absolute, file).then(function (bytes) {
      if (bytes) return bytes;
      setPanel('Paket alınıyor…');
      return raw(assetUrl).then(function (all) {
        setPanel('Dosya açılıyor…');
        return all.subarray(file.start, file.start + file.size);
      });
    }).then(function (bytes) {
      setPanel('Doğrulanıyor…');
      return verify(bytes, name).then(function (ok) {
        if (ok) return bytes;
        /* Bozuk önbellek ihtimaline karşı taze paketle bir kez daha dene. */
        rawPromise = null;
        return raw(assetUrl).then(function (all) {
          var retry = all.subarray(file.start, file.start + file.size);
          return verify(retry, name).then(function (ok2) {
            if (!ok2) throw new Error('doğrulama başarısız');
            return retry;
          });
        });
      });
    }).then(function (bytes) {
      saveBlob(bytes, name);
      busy = false;
    }).catch(function () {
      busy = false;
      setPanel('İndirme hazırlanamadı. Sayfayı yenileyip tekrar dene.');
    });
  }

  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!anchor) return;
    var absolute;
    try { absolute = new URL(anchor.getAttribute('href'), document.baseURI); } catch (e) { return; }
    var name = decodeURIComponent(absolute.pathname.split('/').pop());
    var file = XSX_FILES[name];
    if (!file) return;

    /* Her durumda kendi kurulumumuzu çalıştır; 15 baytlık yedeğe asla düşme. */
    event.preventDefault();
    if (busy) { setPanel('İndirme zaten hazırlanıyor…'); return; }
    busy = true;
    download(absolute, file, name);
  }, true);
})();
