'use strict';
/* Dört indirme tek LZMA paketinde tutulur. Service Worker varsa dosya doğrudan
   gelir; yoksa tarayıcıda açılır. Her dosya SHA-256 ile doğrulanır. */
(function () {
  var XSX_FILES = {
    'XSX-AI-Windows.exe': { start: 0, size: 33520128 },
  'XSX-AI-Tum-Surumler-Web.zip': { start: 33520128, size: 33510412 },
  'XSX-AI-VR-3.1.0-Quest.zip': { start: 67030540, size: 16778292 },
  'XSX-AI-Windows-Guvenli.zip': { start: 83808832, size: 33524716 }
  };
  var XSX_HASHES = {
    'XSX-AI-Windows.exe': '8a8fdb176edff046a150e3d0126e63a59027f8900f2ac9d74d637139200d98bd',
    'XSX-AI-Tum-Surumler-Web.zip': '6eb094a21780d1497e5741c0079a590aab0e1d4419d2c64f99d0eca75624100d',
    'XSX-AI-VR-3.1.0-Quest.zip': '09b672fd7afe13cd0370b4817ceea12523369cd2cbbbbd5d390659ef4855fb60',
    'XSX-AI-Windows-Guvenli.zip': '85a7e51fe1a6fac66b4cb0f9fa188171f5d36a1a83c5bce41e8eb30dbd43f7a9'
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
