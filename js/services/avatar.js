/* XSX AI — animasyonlu nöral karakter profili */
(function (XSX) {
  'use strict';

  var host = null;
  var layer = null;
  var root = null;
  var mounted = false;
  var active = false;
  var state = 'idle';
  var targetMouth = 0;
  var mouth = 0;
  var raf = 0;
  var lastTime = 0;
  var bound = false;

  var STAR = 'M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z';

  function star(x, y, size, cls, delay) {
    return '<path class="av-star ' + cls + '" d="' + STAR + '" fill="url(#avStar)" transform="translate(' + x + ' ' + y + ') scale(' + size + ')" filter="url(#avGlowStar)" style="animation-delay:' + delay + 's"></path>';
  }

  function markup() {
    return '' +
      '<div class="av-aura"></div>' +
      '<svg class="av-svg" viewBox="0 0 320 420" role="img" aria-label="Animasyonlu XSX AI karakteri">' +
        '<defs>' +
          '<linearGradient id="avSkin" x1="0" y1="0" x2="0.4" y2="1">' +
            '<stop offset="0" stop-color="#f3cfae"/><stop offset="0.62" stop-color="#e6b48f"/><stop offset="1" stop-color="#cf9670"/>' +
          '</linearGradient>' +
          '<linearGradient id="avHair" x1="0" y1="0" x2="0.6" y2="1">' +
            '<stop offset="0" stop-color="#1b2433"/><stop offset="0.55" stop-color="#0b111c"/><stop offset="1" stop-color="#04070d"/>' +
          '</linearGradient>' +
          '<linearGradient id="avTee" x1="0" y1="0" x2="0.5" y2="1">' +
            '<stop offset="0" stop-color="#131c2c"/><stop offset="0.6" stop-color="#0a1220"/><stop offset="1" stop-color="#050a12"/>' +
          '</linearGradient>' +
          '<linearGradient id="avCup" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#1d2839"/><stop offset="0.6" stop-color="#0c1320"/><stop offset="1" stop-color="#050910"/>' +
          '</linearGradient>' +
          '<linearGradient id="avStar" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#ffd7ef"/><stop offset="0.55" stop-color="#ff7ac8"/><stop offset="1" stop-color="#ff3ea5"/>' +
          '</linearGradient>' +
          '<linearGradient id="avBow" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#ff9ad8"/><stop offset="0.55" stop-color="#ff5fbe"/><stop offset="1" stop-color="#e3339c"/>' +
          '</linearGradient>' +
          '<radialGradient id="avCheek" cx="0.5" cy="0.5" r="0.5">' +
            '<stop offset="0" stop-color="rgba(255,124,199,0.55)"/><stop offset="1" stop-color="rgba(255,124,199,0)"/>' +
          '</radialGradient>' +
          '<filter id="avGlowStar" x="-150%" y="-150%" width="400%" height="400%">' +
            '<feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
          '</filter>' +
          '<filter id="avGlowSoft" x="-80%" y="-80%" width="260%" height="260%">' +
            '<feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
          '</filter>' +
        '</defs>' +
        '<g class="av-float">' +
          /* Gövde */
          '<path class="av-body" d="M52 420 C56 358 96 322 160 322 C224 322 264 358 268 420 Z" fill="url(#avTee)"/>' +
          '<path class="av-body-rim" d="M52 420 C56 358 96 322 160 322 C224 322 264 358 268 420" fill="none" stroke="rgba(46,230,214,0.35)" stroke-width="1.4"/>' +
          '<path d="M132 300 h56 v34 c0 16 -56 16 -56 0 Z" fill="url(#avSkin)"/>' +
          '<path class="av-collar" d="M132 334 c10 14 18 20 28 20 c10 0 18 -6 28 -20" fill="none" stroke="#233149" stroke-width="2"/>' +
          '<g class="av-emblem" transform="translate(160 372)">' +
            '<circle r="19" fill="rgba(5,10,18,0.75)" stroke="rgba(46,230,214,0.45)" stroke-width="1.3"/>' +
            '<path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke="#2ee6d6" stroke-width="3" stroke-linecap="round" filter="url(#avGlowSoft)"/>' +
          '</g>' +
          /* Baş */
          '<g class="av-sway">' +
            '<g class="av-nod">' +
              /* Saç arka */
              '<path d="M96 168 C88 96 118 44 160 44 C204 44 234 96 226 172 C222 132 206 106 160 98 C116 106 100 132 96 168 Z" fill="url(#avHair)"/>' +
              /* Kulaklar */
              '<ellipse cx="98" cy="192" rx="12" ry="20" fill="#d8a17c"/>' +
              '<ellipse cx="222" cy="192" rx="12" ry="20" fill="#d8a17c"/>' +
              /* Yüz */
              '<path class="av-face" d="M108 150 C108 108 130 88 160 88 C190 88 212 108 212 150 L212 196 C212 240 190 268 160 272 C130 268 108 240 108 196 Z" fill="url(#avSkin)"/>' +
              /* Alın gölgesi */
              '<path d="M114 132 C132 112 188 112 206 132 C190 120 130 120 114 132 Z" fill="rgba(0,0,0,0.10)"/>' +
              /* Saç ön tutamlar */
              '<path d="M104 160 C100 106 128 70 162 68 C196 68 222 96 216 150 C206 128 196 116 178 110 C180 122 176 130 168 136 C166 120 156 110 144 106 C146 122 138 134 124 140 C120 130 116 124 112 120 C108 132 106 146 108 160 Z" fill="url(#avHair)"/>' +
              '<path d="M150 74 C162 82 168 92 170 104" fill="none" stroke="rgba(120,150,190,0.22)" stroke-width="2.4" stroke-linecap="round"/>' +
              /* Kaşlar */
              '<path class="av-brow left" d="M128 150 C136 144 146 144 152 148" fill="none" stroke="#141b27" stroke-width="4.2" stroke-linecap="round"/>' +
              '<path class="av-brow right" d="M168 148 C174 144 184 144 192 150" fill="none" stroke="#141b27" stroke-width="4.2" stroke-linecap="round"/>' +
              /* Gözler */
              '<g class="av-eye left">' +
                '<ellipse cx="140" cy="170" rx="13" ry="9.5" fill="#f8fbfd"/>' +
                '<circle class="av-iris" cx="141" cy="171" r="6.2" fill="#20334d"/>' +
                '<circle cx="143" cy="168" r="2" fill="#eaffff"/>' +
                '<ellipse class="av-lid" cx="140" cy="170" rx="13.5" ry="10" fill="url(#avSkin)"/>' +
              '</g>' +
              '<g class="av-eye right">' +
                '<ellipse cx="180" cy="170" rx="13" ry="9.5" fill="#f8fbfd"/>' +
                '<circle class="av-iris" cx="179" cy="171" r="6.2" fill="#20334d"/>' +
                '<circle cx="177" cy="168" r="2" fill="#eaffff"/>' +
                '<ellipse class="av-lid" cx="180" cy="170" rx="13.5" ry="10" fill="url(#avSkin)"/>' +
              '</g>' +
              /* Burun */
              '<path d="M160 182 C157 190 156 196 161 199 C165 197 165 192 163 186" fill="none" stroke="rgba(120,70,48,0.5)" stroke-width="2" stroke-linecap="round"/>' +
              /* Elmacık */
              '<ellipse cx="122" cy="200" rx="16" ry="10" fill="url(#avCheek)"/>' +
              '<ellipse cx="198" cy="200" rx="16" ry="10" fill="url(#avCheek)"/>' +
              /* Ağız */
              '<g class="av-mouth">' +
                '<ellipse class="av-mouth-inner" cx="160" cy="222" rx="15" ry="10" fill="#3a1018"/>' +
                '<path class="av-teeth" d="M148 219 C154 216 166 216 172 219 C166 221 154 221 148 219 Z" fill="#f3f7fa"/>' +
                '<path class="av-lips" d="M144 218 C152 213 168 213 176 218" fill="none" stroke="#a4585a" stroke-width="3" stroke-linecap="round"/>' +
                '<path class="av-lips-low" d="M146 228 C153 232 167 232 174 228" fill="none" stroke="#b76a6c" stroke-width="2.4" stroke-linecap="round"/>' +
              '</g>' +
              /* Çene gölgesi */
              '<path d="M138 252 C146 260 174 260 182 252" fill="none" stroke="rgba(0,0,0,0.10)" stroke-width="3" stroke-linecap="round"/>' +
              /* Pembe yıldız çıkartmalar */
              star(120, 203, 1.22, 'is-left', 0.2) +
              star(200, 203, 1.22, 'is-right', 0.9) +
              /* Kulaklık bandı */
              '<path d="M92 182 C84 96 116 42 160 42 C204 42 236 96 228 182" fill="none" stroke="#0b111c" stroke-width="16" stroke-linecap="round"/>' +
              '<path d="M92 182 C84 96 116 42 160 42 C204 42 236 96 228 182" fill="none" stroke="rgba(46,230,214,0.30)" stroke-width="2.4" stroke-linecap="round"/>' +
              '<path d="M96 118 C104 74 128 56 160 54" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="2.2" stroke-linecap="round"/>' +
              /* Kulaklık kupaları */
              '<g class="av-cup left">' +
                '<ellipse cx="90" cy="196" rx="25" ry="33" fill="url(#avCup)" stroke="rgba(46,230,214,0.35)" stroke-width="1.4"/>' +
                '<ellipse cx="90" cy="196" rx="16" ry="23" fill="#070c15" stroke="rgba(255,122,200,0.45)" stroke-width="1.6"/>' +
                '<ellipse class="av-cup-led" cx="90" cy="196" rx="7" ry="9" fill="rgba(255,122,200,0.22)" stroke="#ff7ac8" stroke-width="1.6"/>' +
              '</g>' +
              '<g class="av-cup right">' +
                '<ellipse cx="230" cy="196" rx="25" ry="33" fill="url(#avCup)" stroke="rgba(46,230,214,0.35)" stroke-width="1.4"/>' +
                '<ellipse cx="230" cy="196" rx="16" ry="23" fill="#070c15" stroke="rgba(46,230,214,0.45)" stroke-width="1.6"/>' +
                '<ellipse class="av-cup-led" cx="230" cy="196" rx="7" ry="9" fill="rgba(46,230,214,0.20)" stroke="#2ee6d6" stroke-width="1.6"/>' +
              '</g>' +
              /* Pembe fiyonk (sol kupa) */
              '<g class="av-bow" transform="translate(92 158) rotate(-14)">' +
                '<path d="M0 0 C-22 -18 -38 -2 -26 10 C-18 18 -6 12 0 2 Z" fill="url(#avBow)"/>' +
                '<path d="M0 0 C22 -18 38 -2 26 10 C18 18 6 12 0 2 Z" fill="url(#avBow)"/>' +
                '<path d="M-2 4 C-8 16 -14 24 -22 30 C-10 28 -2 20 3 8 Z" fill="#e8459f" opacity="0.85"/>' +
                '<circle cx="0" cy="2" r="6.5" fill="#ffb7e2" stroke="#ff5fbe" stroke-width="1.6"/>' +
              '</g>' +
              /* Mikrofon kolu */
              '<g class="av-mic">' +
                '<path d="M232 226 C236 258 224 274 202 280" fill="none" stroke="#0e1724" stroke-width="6" stroke-linecap="round"/>' +
                '<path d="M232 226 C236 258 224 274 202 280" fill="none" stroke="rgba(255,122,200,0.28)" stroke-width="1.6" stroke-linecap="round"/>' +
                '<ellipse cx="197" cy="281" rx="9" ry="12" fill="#101a28" stroke="rgba(255,122,200,0.5)" stroke-width="1.6"/>' +
                '<ellipse class="av-mic-tip" cx="197" cy="284" rx="5" ry="6" fill="rgba(255,122,200,0.35)"/>' +
              '</g>' +
            '</g>' +
          '</g>' +
        '</g>' +
        /* Çevredeki parıltılar */
        '<g class="av-sparks" aria-hidden="true">' +
          star(64, 96, 0.6, 'spark-1', 0) +
          star(256, 84, 0.75, 'spark-2', 0.7) +
          star(272, 268, 0.55, 'spark-3', 1.4) +
          star(48, 292, 0.5, 'spark-4', 2.1) +
          '<circle class="av-dot" cx="86" cy="52" r="2.4" fill="#2ee6d6" filter="url(#avGlowSoft)"/>' +
          '<circle class="av-dot" cx="240" cy="40" r="2" fill="#ff7ac8" filter="url(#avGlowSoft)" style="animation-delay:1.2s"/>' +
        '</g>' +
      '</svg>';
  }

  function setState(name) {
    var allowed = ['idle', 'listening', 'thinking', 'speaking', 'error'];
    if (allowed.indexOf(name) === -1) name = 'idle';
    state = name;
    if (root) root.setAttribute('data-state', name);
    if (name !== 'speaking') targetMouth = 0;
    if (!active) return;
    if (name === 'error') {
      targetMouth = 0;
    }
  }

  function setMouth(value) {
    if (state !== 'speaking' && state !== 'listening') return;
    targetMouth = Math.max(0, Math.min(1, Number(value) || 0));
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!root || !active) return;
    var dt = lastTime ? Math.min(120, now - lastTime) : 16;
    lastTime = now;
    var reduce = document.body.classList.contains('reduce-motion');
    var next;
    if (state === 'speaking') {
      var wave = reduce ? 0 : 0.32 + 0.34 * Math.abs(Math.sin(now * 0.011));
      next = Math.max(targetMouth, wave);
      targetMouth *= Math.pow(0.86, dt / 16);
    } else if (state === 'listening') {
      next = reduce ? 0.08 : 0.10 + 0.05 * Math.abs(Math.sin(now * 0.004));
    } else {
      next = 0;
    }
    mouth += (next - mouth) * Math.min(1, dt / 70);
    root.style.setProperty('--mouth', mouth.toFixed(3));
    root.style.setProperty('--tilt', (Math.sin(now * 0.0009) * 1).toFixed(3));
  }

  function loop() {
    if (raf) return;
    lastTime = 0;
    raf = requestAnimationFrame(tick);
  }

  function bindBus() {
    if (bound) return;
    bound = true;
    try {
      XSX.bus.on('robot:state', function (payload) {
        if (payload && payload.state) setState(payload.state);
      });
      XSX.bus.on('speech:state', function (payload) {
        if (!payload) return;
        if (payload.speaking) setState('speaking');
        else if (state === 'speaking') setState('idle');
      });
      XSX.bus.on('speech:boundary', function () {
        if (state === 'speaking') targetMouth = 0.55 + Math.random() * 0.45;
      });
      XSX.bus.on('speech:stt-state', function (payload) {
        if (!payload) return;
        if (payload.listening) setState('listening');
        else if (state === 'listening') setState('idle');
      });
    } catch (e) { /* yoksay */ }
  }

  function mount(container) {
    if (!container) return;
    host = container;
    if (!mounted || !layer || layer.parentNode !== container) {
      layer = document.createElement('div');
      layer.className = 'avatar-layer';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = '<div class="avatar-stage" data-state="' + state + '">' + markup() + '</div>';
      container.appendChild(layer);
      root = layer.querySelector('.avatar-stage');
      mounted = true;
    }
    bindBus();
    loop();
    setActive(active);
  }

  function setActive(on) {
    active = !!on;
    if (layer) layer.classList.toggle('is-active', active);
    if (host) host.classList.toggle('is-avatar', active);
    if (active) {
      if (!raf) loop();
      try {
        var current = XSX.robot && XSX.robot.getState ? XSX.robot.getState() : 'idle';
        setState(current);
      } catch (e) { /* yoksay */ }
      if (root) root.removeAttribute('aria-hidden');
    }
  }

  function ready() { return !!(mounted && root); }

  function destroy() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    layer = null; root = null; host = null; mounted = false; active = false;
  }

  XSX.avatar = {
    mount: mount,
    ready: ready,
    setActive: setActive,
    setState: setState,
    setMouth: setMouth,
    getState: function () { return state; },
    destroy: destroy
  };
})(window.XSX = window.XSX || {});
