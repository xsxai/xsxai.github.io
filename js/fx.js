(function () {
  'use strict';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  var hero = document.querySelector('.hero');
  var canvas = document.querySelector('.hero-fx');
  if (canvas && hero && !reduced) {
    var ctx = canvas.getContext('2d', { alpha: true });
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var width = 0, height = 0;
    var dots = [];
    var pointer = { x: -9999, y: -9999 };
    var frame = null;
    var visible = true;

    function resize() {
      var rect = hero.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var target = Math.max(26, Math.min(80, Math.round((width * height) / 22000)));
      dots = [];
      for (var i = 0; i < target; i++) {
        dots.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.32,
          vy: (Math.random() - 0.5) * 0.32,
          r: 1 + Math.random() * 1.6,
          warm: Math.random() < 0.28
        });
      }
    }

    function step() {
      frame = null;
      ctx.clearRect(0, 0, width, height);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < -20) d.x = width + 20;
        if (d.x > width + 20) d.x = -20;
        if (d.y < -20) d.y = height + 20;
        if (d.y > height + 20) d.y = -20;

        var dx = d.x - pointer.x;
        var dy = d.y - pointer.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 160 && dist > 0.1) {
          d.x += (dx / dist) * (1 - dist / 160) * 1.7;
          d.y += (dy / dist) * (1 - dist / 160) * 1.7;
        }
      }

      for (var a = 0; a < dots.length; a++) {
        for (var b = a + 1; b < dots.length; b++) {
          var ax = dots[a].x - dots[b].x;
          var ay = dots[a].y - dots[b].y;
          var sq = ax * ax + ay * ay;
          if (sq > 15000) continue;
          var alpha = (1 - sq / 15000) * 0.28;
          ctx.strokeStyle = 'rgba(255, 45, 45,' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(dots[a].x, dots[a].y);
          ctx.lineTo(dots[b].x, dots[b].y);
          ctx.stroke();
        }
      }

      for (var k = 0; k < dots.length; k++) {
        var dot = dots[k];
        ctx.beginPath();
        ctx.fillStyle = dot.warm ? 'rgba(255, 230, 0, 0.55)' : 'rgba(255, 255, 255, 0.42)';
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (visible) frame = window.requestAnimationFrame(step);
    }

    function start() {
      if (frame || !visible) return;
      frame = window.requestAnimationFrame(step);
    }
    function stop() {
      if (frame) { window.cancelAnimationFrame(frame); frame = null; }
    }

    resize();
    start();
    window.addEventListener('resize', function () {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      resize();
    });
    hero.addEventListener('pointermove', function (event) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    }, { passive: true });
    hero.addEventListener('pointerleave', function () { pointer.x = pointer.y = -9999; });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0] && entries[0].isIntersecting;
        if (visible) start();
        else stop();
      }, { threshold: 0.02 }).observe(hero);
    }
  }

  var art = document.querySelector('.hero-art');
  if (art && fine && !reduced) {
    var tiltFrame = null;
    var tiltX = 0, tiltY = 0;
    var paintTilt = function () {
      art.style.setProperty('--ry', tiltX.toFixed(2) + 'deg');
      art.style.setProperty('--rx', tiltY.toFixed(2) + 'deg');
      tiltFrame = null;
    };
    art.classList.add('is-tilt');
    window.addEventListener('pointermove', function (event) {
      var rect = art.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      tiltX = Math.max(-5, Math.min(5, (event.clientX - cx) / Math.max(1, rect.width) * 10));
      tiltY = Math.max(-4, Math.min(4, -(event.clientY - cy) / Math.max(1, rect.height) * 8));
      if (tiltFrame) return;
      tiltFrame = window.requestAnimationFrame(paintTilt);
    }, { passive: true });
  }

  var toggle = document.querySelector('.nav-toggle');
  var panel = document.getElementById('mobile-nav');
  if (toggle && panel) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
      document.documentElement.classList.toggle('nav-lock', open);
      panel.hidden = !open;
      panel.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    panel.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
  }
})();
