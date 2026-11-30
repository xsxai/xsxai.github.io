/* XSX AI — anime karakter profili */
(function (XSX) {
  'use strict';

  var PHOTO = 'assets/avatar/xsx-anime-kesim.webp';
  var OPEN_PHOTO = 'assets/avatar/xsx-anime-agiz.webp';
  var host = null;
  var layer = null;
  var root = null;
  var spoken = null;
  var mounted = false;
  var active = false;
  var state = 'idle';
  var targetMouth = 0;
  var mouth = 0;
  var mouthOpen = false;
  var raf = 0;
  var lastTime = 0;
  var bound = false;

  function markup() {
    return '' +
      '<div class="ra-bg" aria-hidden="true"></div>' +
      '<div class="ra-stage" data-state="idle">' +
        '<span class="ra-ring" aria-hidden="true"></span>' +
        '<span class="ra-halo" aria-hidden="true"></span>' +
        '<div class="ra-float">' +
          '<div class="ra-sway">' +
            '<div class="ra-nod">' +
              '<div class="ra-photo">' +
                '<img class="ra-img" src="' + PHOTO + '" alt="" draggable="false" />' +
                '<div class="ra-jaw" aria-hidden="true"><img src="' + PHOTO + '" alt="" draggable="false" /></div>' +
                '<span class="ra-mouth-shade" aria-hidden="true"></span>' +
                '<div class="ra-spoken" aria-hidden="true"><img src="' + OPEN_PHOTO + '" alt="" draggable="false" /></div>' +
                '<span class="ra-scan" aria-hidden="true"></span>' +
                '<span class="ra-vignette" aria-hidden="true"></span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<span class="ra-spark s1" aria-hidden="true"></span>' +
        '<span class="ra-spark s2" aria-hidden="true"></span>' +
        '<span class="ra-spark s3" aria-hidden="true"></span>' +
      '</div>';
  }

  function setState(name) {
    var allowed = ['idle', 'listening', 'thinking', 'speaking', 'error'];
    if (allowed.indexOf(name) === -1) name = 'idle';
    state = name;
    if (root) root.setAttribute('data-state', name);
    if (name !== 'speaking' && name !== 'listening') targetMouth = 0;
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
      var wave = reduce ? 0 : 0.02 + 0.78 * Math.abs(Math.sin(now * 0.0085 + Math.sin(now * 0.0007) * 1.5));
      next = Math.max(targetMouth, wave);
      targetMouth *= Math.pow(0.86, dt / 16);
    } else if (state === 'listening') {
      next = reduce ? 0.07 : 0.08 + 0.05 * Math.abs(Math.sin(now * 0.0036));
    } else {
      next = 0;
    }
    mouth += (next - mouth) * Math.min(1, dt / 65);
    root.style.setProperty('--mouth', mouth.toFixed(3));
    if (spoken) {
      mouthOpen = mouth > (mouthOpen ? 0.42 : 0.52);
      spoken.style.opacity = mouthOpen ? '1' : '0';
    }
    var tilt = reduce ? 0 : Math.sin(now * 0.00052);
    var tilt2 = reduce ? 0 : Math.sin(now * 0.0009 + 1.2);
    root.style.setProperty('--tilt', tilt.toFixed(3));
    root.style.setProperty('--tilt2', tilt2.toFixed(3));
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
        if (state === 'speaking') targetMouth = 0.6 + Math.random() * 0.4;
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
      layer.className = 'real-avatar-layer';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = markup();
      container.appendChild(layer);
      root = layer.querySelector('.ra-stage');
      spoken = layer.querySelector('.ra-spoken');
      mounted = true;
    }
    bindBus();
    loop();
    setActive(active);
  }

  function setActive(on) {
    active = !!on;
    if (layer) layer.classList.toggle('is-active', active);
    if (host) host.classList.toggle('is-real', active);
    if (active) {
      if (!raf) loop();
      try {
        var current = XSX.robot && XSX.robot.getState ? XSX.robot.getState() : 'idle';
        setState(current);
      } catch (e) { /* yoksay */ }
    }
  }

  function ready() { return !!(mounted && root); }

  function destroy() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    layer = null; root = null; host = null; mounted = false; active = false;
  }

  XSX.realAvatar = {
    mount: mount,
    ready: ready,
    setActive: setActive,
    setState: setState,
    setMouth: setMouth,
    getState: function () { return state; },
    destroy: destroy
  };
})(window.XSX = window.XSX || {});
