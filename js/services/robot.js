/* XSX AI — Three.js robot sahnesi */
(function (XSX) {
  'use strict';

  var THREE = window.THREE;
  var u = XSX.utils;

  var container = null;
  var wrap = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var root = null;
  var head = null;
  var eyeGroup = null;
  var eyes = [];
  var mouthBars = [];
  var halo = null;
  var coreMesh = null;
  var coreRing = null;
  var antennaGroup = null;
  var particles = null;
  var particleData = [];
  var floorRing = null;
  var earRings = [];
  var glowSprite = null;

  var eyeMat = null;
  var mouthMat = null;
  var coreMat = null;
  var haloMat = null;
  var floorMat = null;
  var earMat = null;

  var state = 'idle';
  var speaking = false;
  var motion = true;
  var mounted = false;
  var is3D = false;
  var raf = null;
  var clock = null;
  var t = 0;
  var stateTime = 0;
  var mouth = 0;
  var forcedMouth = 0;
  var blinkUntil = 0;
  var nextBlink = 2.5;
  var eyeOpen = 1;
  var pointer = { x: 0, y: 0 };
  var colorTarget = null;
  var intensityTarget = 2;
  var resizeObserver = null;
  var fallbackEl = null;
  var canvasEl = null;
  var lastFrame = 0;

  var STATES = {
    idle: { label: 'Bekliyor', hint: 'Seninle konuşmaya hazır', color: 0x2ee6d6, intensity: 2.0 },
    listening: { label: 'Dinliyor', hint: 'Sesini bekliyorum', color: 0x67e8f9, intensity: 2.7 },
    thinking: { label: 'Düşünüyor', hint: 'Yanıt hazırlanıyor', color: 0x9aa8ff, intensity: 2.2 },
    speaking: { label: 'Konuşuyor', hint: 'Sesli yanıt veriyor', color: 0x5cf5e4, intensity: 2.5 },
    error: { label: 'Hata', hint: 'Bir şeyler ters gitti', color: 0xff5c7a, intensity: 2.7 }
  };

  function updateDomStatus() {
    var meta = STATES[state] || STATES.idle;
    var rail = document.getElementById('robot-rail');
    if (rail) rail.setAttribute('data-state', state);
    var label = document.getElementById('robot-state');
    var hint = document.getElementById('robot-hint');
    if (label) label.textContent = meta.label;
    if (hint) hint.textContent = meta.hint;
    var badge = document.getElementById('render-badge');
    if (badge) badge.textContent = is3D ? '3D' : '2D';
  }

  function setState(name) {
    if (!STATES[name]) name = 'idle';
    if (name === state && stateTime > 0) return;
    state = name;
    stateTime = 0;
    if (colorTarget) colorTarget.setHex(STATES[name].color);
    intensityTarget = STATES[name].intensity;
    if (fallbackEl) fallbackEl.setAttribute('data-state', name);
    if (name !== 'speaking') {
      speaking = false;
      forcedMouth = 0;
    }
    updateDomStatus();
    XSX.bus.emit('robot:state', { state: state, label: STATES[name].label });
  }

  function setMouth(value) {
    if (!speaking) return;
    forcedMouth = u.clamp(Number(value) || 0, 0, 1);
  }

  function speak(on) {
    speaking = !!on;
    if (speaking) {
      setState('speaking');
    } else {
      forcedMouth = 0;
      if (state === 'speaking') setState('idle');
    }
    if (fallbackEl) fallbackEl.setAttribute('data-state', speaking ? 'speaking' : state);
  }

  function setMotion(on) {
    motion = !!on;
    document.body.classList.toggle('reduce-motion', !motion);
    if (particles) particles.visible = motion;
    if (halo) halo.visible = true;
  }

  function makeGlowTexture(inner, outer) {
    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, inner || 'rgba(255,255,255,0.9)');
    g.addColorStop(0.35, outer || 'rgba(46,230,214,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function buildRobot() {
    root = new THREE.Group();
    root.position.y = 0.05;
    scene.add(root);

    var shell = new THREE.MeshPhysicalMaterial({
      color: 0x0a1524, metalness: 0.88, roughness: 0.26,
      clearcoat: 0.65, clearcoatRoughness: 0.25
    });
    var shellDark = new THREE.MeshStandardMaterial({ color: 0x050b14, metalness: 0.65, roughness: 0.42 });
    var visor = new THREE.MeshPhysicalMaterial({
      color: 0x01050b, metalness: 0.5, roughness: 0.1,
      clearcoat: 1, clearcoatRoughness: 0.08
    });
    var trim = new THREE.MeshStandardMaterial({
      color: 0x102b3d, metalness: 0.8, roughness: 0.28,
      emissive: 0x0a2733, emissiveIntensity: 0.5
    });
    eyeMat = new THREE.MeshStandardMaterial({
      color: 0xa5feff, emissive: 0x2ee6d6, emissiveIntensity: 2.0, roughness: 0.18, metalness: 0.1
    });
    mouthMat = new THREE.MeshStandardMaterial({
      color: 0x9bffff, emissive: 0x1fd3d0, emissiveIntensity: 1.1, roughness: 0.3
    });
    coreMat = new THREE.MeshStandardMaterial({
      color: 0x9bfbff, emissive: 0x2ee6d6, emissiveIntensity: 1.9, roughness: 0.2
    });
    haloMat = new THREE.MeshBasicMaterial({
      color: 0x2ee6d6, transparent: true, opacity: 0.36,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    floorMat = new THREE.MeshBasicMaterial({
      color: 0x2ee6d6, transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    earMat = new THREE.MeshStandardMaterial({
      color: 0x0d3944, emissive: 0x2ee6d6, emissiveIntensity: 1.2, metalness: 0.5, roughness: 0.3
    });

    /* Gövde */
    var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 0.5, 12, 36), shell);
    torso.scale.set(1.16, 1, 0.76);
    torso.position.y = -0.56;
    root.add(torso);

    var chestPlate = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), visor);
    chestPlate.scale.set(1.42, 1.05, 0.32);
    chestPlate.position.set(0, -0.4, 0.44);
    root.add(chestPlate);

    coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.026, 12, 64), coreMat);
    coreRing.position.set(0, -0.4, 0.56);
    root.add(coreRing);

    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 18), coreMat);
    coreMesh.position.set(0, -0.4, 0.57);
    root.add(coreMesh);

    var chestGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(190,255,255,0.9)', 'rgba(46,230,214,0.32)'),
      color: 0x5cf5ea, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    chestGlow.scale.set(1.1, 1.1, 1);
    chestGlow.position.set(0, -0.4, 0.6);
    root.add(chestGlow);

    /* Omuzlar ve kollar */
    [-1, 1].forEach(function (side) {
      var shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.25, 28, 20), shell);
      shoulder.position.set(side * 0.78, -0.1, 0);
      shoulder.scale.set(1, 0.9, 0.9);
      root.add(shoulder);

      var shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 40), trim);
      shoulderRing.rotation.y = Math.PI / 2;
      shoulderRing.position.set(side * 0.9, -0.1, 0);
      root.add(shoulderRing);

      var arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 8, 20), shellDark);
      arm.position.set(side * 0.92, -0.5, 0.04);
      arm.rotation.z = side * 0.15;
      arm.rotation.x = -0.08;
      root.add(arm);

      var wrist = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.012, 8, 28), trim);
      wrist.rotation.x = Math.PI / 2;
      wrist.position.set(side * 0.99, -0.76, 0.06);
      root.add(wrist);

      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 16), shell);
      hand.position.set(side * 1.0, -0.86, 0.06);
      hand.scale.set(0.92, 1.08, 0.92);
      root.add(hand);
    });

    /* Boyun */
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.42, 24), shellDark);
    neck.position.y = 0.48;
    root.add(neck);
    var neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 40), trim);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.y = 0.6;
    root.add(neckRing);

    /* Kafa */
    head = new THREE.Group();
    head.position.y = 1.13;
    root.add(head);

    var skull = new THREE.Mesh(new THREE.SphereGeometry(0.82, 64, 48), shell);
    skull.scale.set(1.05, 0.97, 0.9);
    head.add(skull);

    var skullTop = new THREE.Mesh(new THREE.SphereGeometry(0.6, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), shellDark);
    skullTop.scale.set(1.14, 0.5, 0.96);
    skullTop.position.set(0, 0.37, 0.05);
    head.add(skullTop);

    var visorPlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.78, 10, 32), visor);
    visorPlate.rotation.z = Math.PI / 2;
    visorPlate.scale.set(1, 1.04, 0.42);
    visorPlate.position.set(0, 0.02, 0.60);
    head.add(visorPlate);

    var visorRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.014, 8, 72, Math.PI * 1.72), trim);
    visorRim.rotation.z = -Math.PI * 0.36;
    visorRim.position.set(0, 0.02, 0.75);
    visorRim.scale.set(1, 0.63, 1);
    head.add(visorRim);

    /* Gözler */
    eyeGroup = new THREE.Group();
    eyeGroup.position.set(0, 0.1, 0.77);
    head.add(eyeGroup);

    [-1, 1].forEach(function (side) {
      var eye = new THREE.Group();
      eye.position.x = side * 0.225;

      var oval = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 20), eyeMat);
      oval.scale.set(1.05, 1.42, 0.35);
      eye.add(oval);

      var spark = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      spark.position.set(side * 0.012, 0.03, 0.028);
      spark.scale.set(0.7, 0.9, 0.4);
      eye.add(spark);

      eyes.push(eye);
      eyeGroup.add(eye);
    });

    /* Ağız */
    var mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.235, 0.775);
    head.add(mouthGroup);
    for (var i = 0; i < 5; i++) {
      var bar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.025), mouthMat);
      bar.position.x = (i - 2) * 0.065;
      bar.scale.y = 0.35;
      mouthBars.push(bar);
      mouthGroup.add(bar);
    }

    /* Kulak podları */
    [-1, 1].forEach(function (side) {
      var pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 24), shellDark);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(side * 0.85, 0.04, 0.02);
      head.add(pod);

      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 8, 40), earMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * 0.93, 0.04, 0.02);
      head.add(ring);
      earRings.push(ring);

      var glow = new THREE.PointLight(0x2ee6d6, 0.5, 1.4);
      glow.position.set(side * 0.95, 0.04, 0.15);
      head.add(glow);
    });

    /* Anten */
    antennaGroup = new THREE.Group();
    antennaGroup.position.set(0, 0.76, 0.02);
    head.add(antennaGroup);
    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.3, 12), trim);
    stem.position.y = 0.15;
    antennaGroup.add(stem);
    var tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 14), coreMat);
    tip.position.y = 0.33;
    antennaGroup.add(tip);
    var tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(210,255,255,0.95)', 'rgba(46,230,214,0.3)'),
      transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    tipGlow.scale.set(0.55, 0.55, 1);
    tipGlow.position.y = 0.33;
    antennaGroup.add(tipGlow);

    /* Halo ve zemin */
    halo = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.012, 8, 96), haloMat);
    halo.position.set(0, 0.5, -0.72);
    halo.rotation.x = 0.12;
    halo.userData.xsxFx = true;
    root.add(halo);

    var backGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(46,230,214,0.65)', 'rgba(59,130,246,0.18)'),
      transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    backGlow.scale.set(3.6, 3.6, 1);
    backGlow.position.set(0, 0.9, -1.0);
    backGlow.userData.xsxFx = true;
    root.add(backGlow);

    floorRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.008, 8, 96), floorMat);
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.y = -1.62;
    floorRing.userData.xsxFx = true;
    root.add(floorRing);

    var floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({
      map: makeGlowTexture('rgba(46,230,214,0.35)', 'rgba(46,230,214,0.12)'),
      transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.y = -1.62;
    floorGlow.userData.xsxFx = true;
    root.add(floorGlow);

    /* Parçacıklar */
    var count = 110;
    var positions = new Float32Array(count * 3);
    for (var p = 0; p < count; p++) {
      var px = (Math.random() - 0.5) * 4.4;
      var py = Math.random() * 4 - 1.7;
      var pz = (Math.random() - 0.5) * 2.6 - 0.3;
      positions[p * 3] = px;
      positions[p * 3 + 1] = py;
      positions[p * 3 + 2] = pz;
      particleData.push({ speed: 0.03 + Math.random() * 0.07, phase: Math.random() * Math.PI * 2, baseX: px });
    }
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particles = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: 0x6ff5e7, size: 0.022, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    }));
    root.add(particles);

    colorTarget = new THREE.Color(STATES[state].color);
    intensityTarget = STATES[state].intensity;
  }

  function init3D() {
    if (!THREE) throw new Error('Three.js yüklenemedi.');
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      throw new Error('WebGL başlatılamadı: ' + e.message);
    }
    if (!renderer || !renderer.getContext()) throw new Error('WebGL bağlamı oluşturulamadı.');

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setClearColor(0x000000, 0);

    canvasEl = renderer.domElement;
    canvasEl.id = 'xsx-robot-canvas';
    canvasEl.setAttribute('aria-label', 'XSX AI 3D robot');
    canvasEl.addEventListener('webglcontextlost', function (event) {
      event.preventDefault();
      console.warn('[XSX robot] WebGL bağlamı kayboldu; 2D moda geçiliyor.');
      try { stopLoop(); } catch (e) { /* yoksay */ }
      mountFallback();
    }, false);

    wrap.appendChild(canvasEl);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050b15, 0.032);

    camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.25, 7.0);
    camera.lookAt(0, 0.25, 0);

    var hemi = new THREE.HemisphereLight(0x7ad9ff, 0x02040a, 0.85);
    scene.add(hemi);

    var key = new THREE.DirectionalLight(0xa9feff, 2.3);
    key.position.set(3, 4, 5);
    scene.add(key);

    var fill = new THREE.DirectionalLight(0x3b82f6, 1.15);
    fill.position.set(-4, 2, 2);
    scene.add(fill);

    var rim = new THREE.PointLight(0x7c5cff, 1.5, 9);
    rim.position.set(-2.4, 1.4, -3);
    scene.add(rim);

    var under = new THREE.PointLight(0x2ee6d6, 2.2, 8);
    under.position.set(0, -1.3, 2.6);
    scene.add(under);

    buildRobot();
    computeBounds();
    resize3D();
    is3D = true;
    updateDomStatus();
    XSX.bus.emit('robot:render-mode', { mode: 'webgl' });
    clock = new THREE.Clock();
    startLoop();
  }

  var fitBox = null;

  function computeBounds() {
    if (!root) return;
    try {
      root.updateMatrixWorld(true);
      var box = new THREE.Box3();
      root.traverse(function (node) {
        if (!node.isMesh || !node.visible || node.userData.xsxFx) return;
        box.expandByObject(node);
      });
      if (isFinite(box.min.x) && isFinite(box.max.x)) fitBox = box;
    } catch (error) {
      fitBox = null;
    }
  }

  function resize3D() {
    if (!renderer || !container) return;
    var width = container.clientWidth;
    var height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (!fitBox) computeBounds();
    if (fitBox && !fitBox.isEmpty()) {
      var center = fitBox.getCenter(new THREE.Vector3());
      var size = fitBox.getSize(new THREE.Vector3());
      var vFov = camera.fov * Math.PI / 180;
      var hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
      var distH = (size.y / 2) / Math.tan(vFov / 2);
      var distW = (size.x / 2) / Math.tan(hFov / 2);
      var dist = Math.max(distH, distW) * 1.18 + size.z / 2;
      camera.position.set(center.x, center.y, center.z + dist);
      camera.lookAt(center.x, center.y, center.z);
      camera.near = Math.max(0.1, dist - size.z - size.y * 2);
      camera.far = dist + size.z + size.y * 4;
    } else {
      camera.position.set(0, 0.25, 7.2);
      camera.lookAt(0, 0.25, 0);
    }
    camera.updateProjectionMatrix();
  }

  function applyPointer() {
    if (!head) return;
    var lookX = pointer.x;
    var lookY = pointer.y;
    var targetY = lookX * (state === 'listening' ? 0.24 : 0.17);
    var targetX = -lookY * 0.09;
    if (state === 'thinking') targetY += Math.sin(t * 0.9) * 0.04;

    head.rotation.y += (targetY - head.rotation.y) * 0.055;
    head.rotation.x += (targetX - head.rotation.x) * 0.055;

    var tilt = 0;
    if (state === 'listening') tilt = -0.055;
    else if (state === 'thinking') tilt = 0.07;
    else if (state === 'error') tilt = Math.sin(stateTime * 24) * 0.045 * Math.max(0, 1 - stateTime / 1.5);
    else tilt = Math.sin(t * 0.6) * 0.012;

    head.rotation.z += (tilt - head.rotation.z) * 0.06;
    if (eyeGroup) {
      eyeGroup.position.x += (lookX * 0.055 - eyeGroup.position.x) * 0.08;
      eyeGroup.position.y += ((0.1 - lookY * 0.02) - eyeGroup.position.y) * 0.08;
    }
  }

  function animateEyes(dt) {
    if (!eyeMat) return;
    var squint = state === 'thinking' ? 0.52 : 1;
    var openTarget = squint;
    if (t > nextBlink) {
      blinkUntil = t + 0.14;
      nextBlink = t + 2.4 + Math.random() * 3.4;
    }
    if (t < blinkUntil) openTarget = 0.07;
    eyeOpen += (openTarget - eyeOpen) * Math.min(1, dt * 26);
    eyes.forEach(function (eye) { eye.scale.y = eyeOpen; });

    var pulse = 1 + Math.sin(t * (state === 'listening' ? 4.4 : 1.9)) * (state === 'listening' ? 0.35 : 0.16);
    eyeMat.emissiveIntensity += ((intensityTarget * pulse) - eyeMat.emissiveIntensity) * Math.min(1, dt * 6);
    eyeMat.emissive.lerp(colorTarget, Math.min(1, dt * 5));
    eyeMat.color.lerp(colorTarget, Math.min(1, dt * 5));
  }

  function animateMouth(dt) {
    if (!mouthMat) return;
    var target = 0;
    if (speaking) {
      target = 0.2 + Math.abs(Math.sin(t * 10.5) * 0.52 + Math.sin(t * 16.7) * 0.22) + forcedMouth * 0.4;
      target = Math.min(1, target);
    }
    mouth += (target - mouth) * Math.min(1, dt * 18);
    if (!speaking) forcedMouth *= Math.max(0, 1 - dt * 8);

    mouthBars.forEach(function (bar, i) {
      var wave = 0.5 + 0.5 * Math.sin(t * 12 + i * 1.05);
      var scale = speaking ? 0.3 + mouth * (0.8 + wave * 0.55) : 0.3 + mouth * 0.5;
      bar.scale.y += (scale - bar.scale.y) * Math.min(1, dt * 22);
      bar.position.y = Math.sin(t * 9 + i) * mouth * 0.012;
    });

    mouthMat.emissiveIntensity += (((speaking ? 1.7 : 0.85) - mouthMat.emissiveIntensity)) * Math.min(1, dt * 5);
    mouthMat.emissive.lerp(colorTarget, Math.min(1, dt * 5));
  }

  function animateScene(dt) {
    t += dt * (motion ? 1 : 0.12);
    stateTime += dt;
    if (!root) return;

    var bob = motion ? Math.sin(t * 1.35) * 0.035 : 0;
    root.position.y = 0.05 + bob;

    applyPointer();
    animateEyes(dt);
    animateMouth(dt);

    if (coreMesh) {
      var corePulse = 1 + Math.sin(t * 2.2) * 0.08;
      coreMesh.scale.setScalar(corePulse);
      coreMat.emissiveIntensity += ((intensityTarget * 0.9) - coreMat.emissiveIntensity) * Math.min(1, dt * 4);
      coreMat.emissive.lerp(colorTarget, Math.min(1, dt * 4));
      coreMat.color.lerp(colorTarget, Math.min(1, dt * 4));
    }
    if (coreRing) {
      coreRing.rotation.z += dt * (state === 'thinking' ? 2.2 : 0.5);
      coreRing.scale.setScalar(1 + Math.sin(t * 2.4) * 0.045);
    }
    if (halo) {
      halo.rotation.z += dt * (state === 'thinking' ? 0.8 : 0.15);
      haloMat.opacity = 0.24 + Math.sin(t * 1.8) * 0.1;
      haloMat.color.lerp(colorTarget, Math.min(1, dt * 3));
    }
    if (floorRing) {
      floorRing.scale.setScalar(1 + Math.sin(t * 1.7) * 0.03);
      floorMat.color.lerp(colorTarget, Math.min(1, dt * 3));
    }
    if (earMat) {
      earMat.emissive.lerp(colorTarget, Math.min(1, dt * 4));
      earMat.emissiveIntensity = 1.0 + Math.sin(t * 3.1) * 0.25;
    }
    if (antennaGroup && motion) {
      antennaGroup.rotation.z = Math.sin(t * 2.1) * 0.06 + pointer.x * 0.02;
    }
    if (particles && motion) {
      var attr = particles.geometry.getAttribute('position');
      for (var i = 0; i < particleData.length; i++) {
        var data = particleData[i];
        var y = attr.getY(i) + data.speed * dt;
        if (y > 2.4) y = -1.7;
        attr.setY(i, y);
        attr.setX(i, data.baseX + Math.sin(t * 0.6 + data.phase) * 0.08);
      }
      attr.needsUpdate = true;
      particles.rotation.y = Math.sin(t * 0.12) * 0.15;
    }
  }

  function frame() {
    if (!renderer || !scene || !camera) return;
    raf = requestAnimationFrame(frame);
    var now = performance.now();
    var dt = Math.min((now - (lastFrame || now)) / 1000, 0.05);
    lastFrame = now;
    if (document.hidden || !container || container.clientWidth === 0) return;
    animateScene(dt);
    renderer.render(scene, camera);
  }

  var suspended = false;

  function startLoop() {
    if (suspended) return;
    if (raf) cancelAnimationFrame(raf);
    lastFrame = 0;
    raf = requestAnimationFrame(frame);
  }

  function suspend() {
    suspended = true;
    stopLoop();
  }

  function resume() {
    if (!suspended) return;
    suspended = false;
    if (!document.hidden && renderer && scene && camera) startLoop();
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  function onPointerMove(event) {
    pointer.x = u.clamp((event.clientX / window.innerWidth - 0.5) * 2, -1, 1);
    pointer.y = u.clamp((event.clientY / window.innerHeight - 0.5) * 2, -1, 1);
    if (fallbackEl) {
      fallbackEl.style.setProperty('--look-x', (pointer.x * 4).toFixed(2) + 'px');
      fallbackEl.style.setProperty('--look-y', (pointer.y * 3).toFixed(2) + 'px');
    }
  }

  function fallbackMarkup() {
    return '<div class="bot-fallback" data-state="' + state + '" aria-hidden="true">' +
      '<div class="bf-halo"></div>' +
      '<div class="bf-antenna"><i></i></div>' +
      '<div class="bf-head">' +
        '<span class="bf-ear left"></span><span class="bf-ear right"></span>' +
        '<div class="bf-visor">' +
          '<span class="bf-eye left"></span><span class="bf-eye right"></span>' +
          '<div class="bf-mouth"><i></i><i></i><i></i><i></i><i></i></div>' +
        '</div>' +
      '</div>' +
      '<div class="bf-body"><div class="bf-core"></div><div class="bf-chest"></div></div>' +
      '<div class="bf-base"></div>' +
      '</div>';
  }

  function mountFallback() {
    is3D = false;
    try { if (renderer) renderer.dispose(); } catch (e) { /* yoksay */ }
    renderer = null;
    scene = null;
    camera = null;
    if (container) {
      container.innerHTML = '<div class="robot-glow"></div>' + fallbackMarkup();
      fallbackEl = container.querySelector('.bot-fallback');
      if (fallbackEl) fallbackEl.setAttribute('data-state', speaking ? 'speaking' : state);
    }
    updateDomStatus();
    XSX.bus.emit('robot:render-mode', { mode: 'fallback' });
  }

  function mount(el) {
    if (mounted && container === el) return;
    container = el;
    if (!container) return;
    mounted = true;
    container.innerHTML = '<div class="robot-glow"></div><div class="robot-canvas-wrap"></div>';
    wrap = container.querySelector('.robot-canvas-wrap');

    try {
      init3D();
    } catch (error) {
      console.warn('[XSX robot] 3D başlatılamadı, 2D güvenli mod kullanılıyor:', error.message);
      mountFallback();
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(function () { if (is3D) resize3D(); });
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', function () { if (is3D) resize3D(); });
    setState('idle');
    updateDomStatus();
  }

  XSX.robot = {
    mount: mount,
    setState: setState,
    speak: speak,
    setMouth: setMouth,
    setMotion: setMotion,
    suspend: suspend,
    resume: resume,
    getState: function () { return state; },
    is3D: function () { return is3D; },
    states: STATES
  };
})(window.XSX = window.XSX || {});
