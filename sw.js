'use strict';

importScripts('./js/lzma-d.js');

/* Her yayında VERSION artırılmalı; eski önbellek activate sırasında silinir. */
var VERSION = '3.1.0-41';
var CACHE = 'xsx-ai-v' + VERSION;

var XSX_COMBINED = '/indir/xsx-ai-downloads.lzma';
var XSX_FILES = {
  '/indir/XSX-AI-Windows.exe': { start: 0, size: 33557311 },
  '/indir/XSX-AI-Tum-Surumler-Web.zip': { start: 33557311, size: 25483041 },
  '/indir/XSX-AI-VR-3.1.0-Quest.zip': { start: 59040352, size: 8535111 },
  '/indir/XSX-AI-Windows-Guvenli.zip': { start: 67575463, size: 33559342 }
};
var XSX_RAW_PROMISE = null;
function xsxScopeHref(path) { return new URL(path.replace(/^\//, ''), self.registration.scope).href; }
function xsxScopePath(path) { return new URL(xsxScopeHref(path)).pathname; }
var XSX_PATHS = {};
Object.keys(XSX_FILES).forEach(function (target) {
  XSX_PATHS[xsxScopePath(target)] = XSX_FILES[target];
});
function xsxRaw() {
  if (!XSX_RAW_PROMISE) {
    XSX_RAW_PROMISE = fetch(xsxScopeHref(XSX_COMBINED)).then(function (response) {
      if (!response || !response.ok) throw new Error('paylaşılan indirme paketi alınamadı');
      return response.arrayBuffer();
    }).then(function (buffer) {
      return new Promise(function (resolve, reject) {
        LZMA.decompress(new Uint8Array(buffer), function (result, error) {
          if (error) { reject(error); return; }
          if (typeof result === 'string' || !result.length) { reject(new Error('beklenmeyen çıktı')); return; }
          resolve(result instanceof Uint8Array ? result : new Uint8Array(result));
        });
      });
    }).catch(function (error) {
      XSX_RAW_PROMISE = null;
      throw error;
    });
  }
  return XSX_RAW_PROMISE;
}
async function xsxServeFile(url, request) {
  var file = XSX_PATHS[url.pathname];
  if (!file) return null;
  var all = await xsxRaw();
  var bytes = all.subarray(file.start, file.start + file.size);
  var fileName = decodeURIComponent(url.pathname.split('/').pop());
  var type = /\.zip$/i.test(fileName) ? 'application/zip' : 'application/octet-stream';
  var headers = {
    'Content-Type': type,
    'Content-Disposition': 'attachment; filename="' + fileName + '"',
    'Cache-Control': 'no-store',
    'Accept-Ranges': 'bytes'
  };
  var status = 200;
  var range = request.headers.get('range');
  var match = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (match) {
    var start = match[1] ? parseInt(match[1], 10) : 0;
    var end = match[2] ? parseInt(match[2], 10) : file.size - 1;
    if (start < file.size && end >= start) {
      end = Math.min(end, file.size - 1);
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + file.size;
      headers['Content-Length'] = String(end - start + 1);
      bytes = bytes.subarray(start, end + 1);
      status = 206;
    }
  }
  if (status === 200) headers['Content-Length'] = String(file.size);
  return new Response(bytes, { status: status, headers: headers });
}

var CORE = [
  './',
  './index.html',
  './BASLAT.html',
  './app.html',
  './css/site.css',
  './css/x31.css',
  './css/onboarding.css',
  './css/vr.css',
  './css/surum/ortak.css',
  './css/surum/v10.css',
  './css/surum/v20.css',
  './css/surum/v21.css',
  './css/surum/v22.css',
  './css/surum/v23.css',
  './css/surum/v30.css',
  './css/surum/v31.css',
  './game-run.html',
  './404.html',
  './troll.html',
  './js/troll.js',
  './js/fx.js',
  './js/site.js',
  './js/keytest.js',
  './js/versions.js',
  './js/releases.js',
  './js/vr.js',
  './js/vr-share.js',
  './js/vr-download.js',
  './js/vr-game.js',
  './js/vr-game-builder.js',
  './js/install-state.js',
  './js/app-download.js',
  './js/onboarding.js',
  './js/seo.js',
  './js/surum/core.js',
  './js/surum/videofx.js',
  './js/surum/video.js',
  './js/surum/aivideo.js',
  './js/surum/v10.js',
  './js/surum/v20.js',
  './js/surum/v21.js',
  './js/surum/v22.js',
  './js/surum/v23.js',
  './js/surum/v30.js',
  './js/surum/v31.js',
  './vendor/three.min.js',
  './surumler.html',
  './manifest.webmanifest',
  './robots.txt',
  './sitemap.xml',
  './googlefc61d5a3f855aa2a.html',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/icon-1024.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/icons/xsx-vr-logo.svg',
  './surum/1-0.html',
  './surum/2-0.html',
  './surum/2-1.html',
  './surum/2-2.html',
  './surum/2-3.html',
  './surum/3-0.html',
  './surum/3-1.html',
  './vr.html'
];

function absolute(url) {
  try { return new URL(url, self.registration.scope).href; } catch (e) { return ''; }
}

function cacheOne(cache, url) {
  return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
}

async function precache(cache) {
  var pages = ['./index.html', './app.html'];
  var seen = {};
  pages.forEach(function (page) { seen[absolute(page)] = true; });
  var urls = CORE.map(absolute).filter(function (url) { return !seen[url]; });
  urls.forEach(function (url) { seen[url] = true; });
  var pattern = /(?:src|href)="([^"]+)"/g;
  for (var p = 0; p < pages.length; p++) {
    try {
      var response = await fetch(pages[p], { cache: 'reload' });
      if (response && response.ok) {
        await cache.put(absolute(pages[p]), response.clone());
        if (p === 0) await cache.put(absolute('./'), response.clone());
        var html = await response.text();
        pattern.lastIndex = 0;
        var match;
        while ((match = pattern.exec(html))) {
          var href = match[1];
          if (!href || href.charAt(0) === '#' || /^(?:data|blob|mailto|javascript|https?):/i.test(href)) continue;
          var full = absolute(href);
          if (!full || full.indexOf(self.registration.scope) !== 0 || seen[full]) continue;
          if (full.indexOf('/indir/') !== -1) { seen[full] = true; continue; }
          seen[full] = true;
          urls.push(full);
        }
      }
    } catch (e) { /* çevrimdışı kurulum: çekirdek liste yeterli */ }
  }
  await Promise.all(urls.map(function (url) { return cacheOne(cache, url); }));
}

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(CACHE);
    await precache(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      if (key.indexOf('xsx-ai-v') === 0 && key !== CACHE) return caches.delete(key);
      return null;
    }));
    await self.clients.claim();
  })());
});

async function cachedPage(cache, request) {
  var cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  var path = new URL(request.url).pathname;
  if (path.charAt(path.length - 1) === '/' || /\/index\.html$/.test(path)) {
    return (await cache.match(absolute('./index.html'))) || (await cache.match(absolute('./'))) || null;
  }
  return null;
}

/* Sunucu 429 (günlük kota) ya da 5xx döndürürse daha önce kaydedilen sayfa gösterilir. */
async function networkFirst(request) {
  var cache = await caches.open(CACHE);
  var fresh = null;
  try {
    fresh = await fetch(request);
    if (fresh && fresh.ok) {
      cache.put(request, fresh.clone()).catch(function () {});
      return fresh;
    }
  } catch (e) { /* çevrimdışı */ }
  if (fresh && fresh.status === 404) return fresh;
  var cached = await cachedPage(cache, request);
  if (cached) return cached;
  return fresh || Response.error();
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (XSX_PATHS[url.pathname]) {
    event.respondWith(xsxServeFile(url, request).catch(function () { return fetch(request); }));
    return;
  }
  if (url.pathname === new URL('./sw.js', self.registration.scope).pathname) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  var cachePromise = caches.open(CACHE);
  if (url.pathname.indexOf('/assets/avatar/') !== -1) {
    event.respondWith(cachePromise.then(function (cache) { return cache.match(request); }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) cachePromise.then(function (cache) { cache.put(request, response.clone()).catch(function () {}); });
        return response;
      });
    }).catch(function () { return Response.error(); }));
    return;
  }

  var update = cachePromise.then(function (cache) {
    return fetch(request).then(function (response) {
      if (response && response.ok && response.type === 'basic') cache.put(request, response.clone()).catch(function () {});
      return response;
    });
  }).catch(function () { return null; });

  event.waitUntil(update);
  event.respondWith(cachePromise.then(function (cache) {
    return cache.match(request);
  }).then(function (cached) {
    return cached || update;
  }).then(function (response) {
    return response || Response.error();
  }));
});
