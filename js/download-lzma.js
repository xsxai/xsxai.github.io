'use strict';
/* Üç indirme tek sıkıştırılmış pakette tutulur; tıklamada özgün dosya geri kurulur. */
(function () {
  var XSX_FILES = {
    'XSX-AI-Windows.exe': { start: 0, size: 33520128 },
  'XSX-AI-Tum-Surumler-Web.zip': { start: 33520128, size: 33510412 },
  'XSX-AI-VR-3.1.0-Quest.zip': { start: 67030540, size: 16778292 },
  'XSX-AI-Windows-Guvenli.zip': { start: 83808832, size: 33524716 }
  };
  var script = document.currentScript;
  var workerUrl = script && script.src ? new URL('lzma-worker.js', script.src).href : null;
  var decoder = (typeof LZMA === 'function' && workerUrl) ? new LZMA(workerUrl) : null;
  var rawPromise = null;

  function raw(assetUrl) {
    if (!rawPromise) {
      rawPromise = fetch(assetUrl).then(function (response) {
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

  function saveBlob(bytes, name) {
    var type = /\.zip$/i.test(name) ? 'application/zip' : 'application/octet-stream';
    var url = URL.createObjectURL(new Blob([bytes], { type: type }));
    var box = panel();
    box.textContent = '';

    /* Service Worker yoksa otomatik tıklama engellenebilir; elle tıklanabilir connector bırak. */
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

  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!anchor) return;
    var absolute;
    try { absolute = new URL(anchor.getAttribute('href'), document.baseURI); } catch (e) { return; }
    var name = decodeURIComponent(absolute.pathname.split('/').pop());
    var file = XSX_FILES[name];
    if (!file) return;

    /* Service Worker dosyayı zaten tam baytlarla sunuyor; tıklamayı engelleme. */
    if (navigator.serviceWorker && navigator.serviceWorker.controller) return;

    event.preventDefault();
    panel().textContent = 'İndirme paketi hazırlanıyor…';
    var assetUrl = new URL('xsx-ai-downloads.lzma', absolute.href).href;
    raw(assetUrl).then(function (all) {
      saveBlob(all.slice(file.start, file.start + file.size), name);
    }).catch(function () {
      panel().textContent = 'İndirme hazırlanamadı. Sayfayı yenileyip tekrar dene.';
    });
  }, true);
})();
