/* XSX AI V2.1 — gerçek 3D video sahneleri (Three.js) */
(function (XSX) {
  'use strict';

  var THREE = window.THREE;

  function makeGlowTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function create(canvas, options) {
    if (!THREE) throw new Error('3D motoru (Three.js) yüklenemedi.');
    options = options || {};
    var w = canvas.width;
    var h = canvas.height;
    var palette = options.palette || ['#0b0f14', '#1f2937', '#f59e0b', '#93c5fd'];
    var style = options.style || 'cinematic';
    var cameraMode = options.camera || 'auto';
    var dimension = options.dimension === '4d' ? '4d' : '3d';
    var duration = Math.max(1, Number(options.duration) || 4);
    var rand = options.rand || Math.random;
    var bright = style === 'minecraft' || style === 'cartoon';
    var pool = [];
    var updates = [];
    var glowMap = makeGlowTexture();

    var renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = bright ? 0.82 : 1.06;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(palette[0]);
    scene.fog = new THREE.Fog(new THREE.Color(palette[0]), 24, 105);

    var camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 300);
    camera.position.set(0, 3.4, 15);

    scene.add(new THREE.HemisphereLight(new THREE.Color(palette[3]), new THREE.Color(palette[0]), bright ? 0.42 : 0.6));
    var key = new THREE.DirectionalLight(0xffffff, bright ? 0.95 : 1.35);
    key.position.set(8, 14, 9);
    scene.add(key);
    var rim = new THREE.PointLight(new THREE.Color(palette[2]), 2.6, 70);
    rim.position.set(-9, 6, -5);
    scene.add(rim);
    var accent = new THREE.PointLight(new THREE.Color(palette[3]), 1.8, 60);
    accent.position.set(9, 4, 7);
    scene.add(accent);

    function material(color, extra) {
      extra = extra || {};
      var m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness: extra.roughness == null ? 0.55 : extra.roughness,
        metalness: extra.metalness == null ? 0.22 : extra.metalness,
        flatShading: !!extra.flat,
        transparent: !!extra.transparent,
        opacity: extra.opacity == null ? 1 : extra.opacity
      });
      if (extra.emissive) {
        m.emissive = new THREE.Color(extra.emissive);
        m.emissiveIntensity = extra.emissiveIntensity == null ? 1 : extra.emissiveIntensity;
      }
      return m;
    }

    function basic(color, opacity) {
      return new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: opacity != null && opacity < 1,
        opacity: opacity == null ? 1 : opacity
      });
    }

    function track(mesh) { pool.push(mesh); return mesh; }

    function addBox(parent, wx, hy, dz, color, x, y, z, extra) {
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(wx, hy, dz), material(color, extra));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return track(mesh);
    }

    function addSphere(parent, radius, color, x, y, z, extra) {
      var mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, extra && extra.seg ? extra.seg : 24, extra && extra.seg ? extra.seg : 18), material(color, extra));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return track(mesh);
    }

    function addCone(parent, radius, height, seg, color, x, y, z, extra) {
      var mesh = new THREE.Mesh(new THREE.ConeGeometry(radius, height, seg), material(color, extra));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return track(mesh);
    }

    function addCylinder(parent, rTop, rBottom, height, seg, color, x, y, z, extra) {
      var mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, seg), material(color, extra));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return track(mesh);
    }

    function addCapsule(parent, radius, length, color, x, y, z, extra) {
      var mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 16), material(color, extra));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return track(mesh);
    }

    function edgesOf(mesh, color, opacity) {
      var line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({
        color: new THREE.Color(color), transparent: true, opacity: opacity == null ? 0.55 : opacity
      }));
      mesh.add(line);
      return line;
    }

    function addGlow(parent, color, x, y, z, scale, opacity) {
      var sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowMap, color: new THREE.Color(color), transparent: true,
        opacity: opacity == null ? 0.65 : opacity, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sprite.position.set(x, y, z);
      sprite.scale.set(scale, scale, 1);
      parent.add(sprite);
      return sprite;
    }

    function addGround(color, extra) {
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), material(color, extra));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.02;
      scene.add(ground);
      track(ground);
      return ground;
    }

    function addGrid(colorA, colorB, y) {
      var grid = new THREE.GridHelper(220, 88, new THREE.Color(colorA), new THREE.Color(colorB));
      grid.position.y = y == null ? 0.02 : y;
      if (grid.material) {
        grid.material.transparent = true;
        grid.material.opacity = 0.32;
      }
      scene.add(grid);
      return grid;
    }

    function addStars(count, radius, color, size) {
      var positions = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        var r = radius * (0.35 + rand() * 0.65);
        var theta = rand() * Math.PI * 2;
        var phi = Math.acos(2 * rand() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.7 + 0.5;
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      var points = new THREE.Points(geo, new THREE.PointsMaterial({
        color: new THREE.Color(color), size: size || 0.34, transparent: true, opacity: 0.8, depthWrite: false
      }));
      scene.add(points);
      return points;
    }

    function particleCloud(count, spread, color, size, opacity, extra) {
      extra = extra || {};
      var positions = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        positions[i * 3] = (rand() - 0.5) * spread[0];
        positions[i * 3 + 1] = rand() * spread[1] + (extra.minY || 0);
        positions[i * 3 + 2] = (rand() - 0.5) * spread[2];
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      var mat = new THREE.PointsMaterial({
        color: new THREE.Color(color), size: size, transparent: true,
        opacity: opacity == null ? 0.7 : opacity, depthWrite: false,
        blending: extra.additive ? THREE.AdditiveBlending : THREE.NormalBlending
      });
      var points = new THREE.Points(geo, mat);
      scene.add(points);
      if (extra.bob) {
        points.userData.baseY = 0;
        updates.push(function (t) { points.position.y = Math.sin(t * (extra.bob || 0.6)) * 0.6; });
      }
      return points;
    }

    function buildAnime() {
      addGround('#1a0b2e', { roughness: 0.7, metalness: 0.3 });
      addStars(90, 90, '#fef08a', 0.3);
      addSphere(scene, 4.2, '#fef08a', 8, 8.5, -28, { emissive: '#fde68a', emissiveIntensity: 0.6 });
      addGlow(scene, '#fef08a', 8, 8.5, -27, 34, 0.7);
      var gate = new THREE.Group();
      gate.position.set(0, 0, -5);
      addCylinder(gate, 0.32, 0.38, 6.4, 10, '#b91c1c', -3.2, 3.2, 0, { flat: true, roughness: 0.6 });
      addCylinder(gate, 0.32, 0.38, 6.4, 10, '#b91c1c', 3.2, 3.2, 0, { flat: true, roughness: 0.6 });
      addBox(gate, 8.4, 0.42, 0.7, '#7f1d1d', 0, 5.9, 0, { flat: true });
      addBox(gate, 7, 0.34, 0.55, '#991b1b', 0, 4.85, 0, { flat: true });
      addBox(gate, 9.2, 0.5, 0.9, '#450a0a', 0, 6.35, 0, { flat: true });
      scene.add(gate);
      for (var m = 0; m < 7; m++) {
        addCone(scene, 6 + rand() * 6, 12 + rand() * 10, 6, m % 2 ? '#2e1065' : '#4c1d95',
          (rand() - 0.5) * 60, 2, -26 - rand() * 26, { flat: true, roughness: 0.9 });
      }
      var petals = particleCloud(160, [34, 18, 30], '#fda4af', 0.18, 0.8, { minY: 0.5 });
      updates.push(function (t) {
        petals.rotation.y = t * 0.12;
        petals.position.y = Math.sin(t * 0.7) * 0.4;
      });
      var lantern = addSphere(scene, 0.28, '#fbbf24', -4.4, 2.6, 1.5, { emissive: '#f59e0b', emissiveIntensity: 1.4 });
      addGlow(scene, '#fbbf24', -4.4, 2.6, 1.5, 3.2, 0.5);
      updates.push(function (t) { lantern.position.y = 2.6 + Math.sin(t * 1.3) * 0.1; });
      updates.push(function (t) { gate.rotation.y = Math.sin(t * 0.25) * 0.05; });
    }

    function buildMinecraft() {
      scene.fog = new THREE.Fog(new THREE.Color('#bae6fd'), 42, 165);
      scene.background = new THREE.Color('#bae6fd');
      addGround('#22c55e', { roughness: 0.85, metalness: 0.02 });
      addBox(scene, 5, 5, 5, '#fde047', 18, 14, -30, { flat: true });
      addGlow(scene, '#fde047', 18, 14, -30, 22, 0.45);
      var heights = {};
      for (var x = -7; x <= 7; x++) {
        for (var z = -12; z <= 3; z++) {
          var key2 = x + ':' + z;
          var hgt = Math.max(0, Math.round(1.6 + Math.sin(x * 0.7) * 1.4 + Math.cos(z * 0.55) * 1.2 + (rand() - 0.5)));
          heights[key2] = hgt;
          if (hgt <= 0) continue;
          var top = hgt > 1 ? '#22c55e' : '#65a30d';
          addBox(scene, 1.9, hgt * 0.9, 1.9, top, x * 2, hgt * 0.45, z * 2, { flat: true, roughness: 0.9 });
        }
      }
      addBox(scene, 2.2, 5.4, 2.2, '#7c2d12', -9, 2.7, -8, { flat: true });
      addBox(scene, 4.4, 3.4, 4.4, '#15803d', -9, 7.1, -8, { flat: true });
      addBox(scene, 3.4, 2.6, 3.4, '#166534', -9, 9.4, -8, { flat: true });
      var floaters = [];
      for (var f = 0; f < 9; f++) {
        var cube = addBox(scene, 0.9 + rand() * 0.8, 0.9 + rand() * 0.8, 0.9 + rand() * 0.8,
          f % 3 === 0 ? '#fbbf24' : (f % 3 === 1 ? '#f472b6' : '#38bdf8'),
          (rand() - 0.5) * 24, 3 + rand() * 7, -6 - rand() * 16, { flat: true, emissive: '#000000' });
        floaters.push({ mesh: cube, base: cube.position.y, phase: rand() * 6.28 });
      }
      updates.push(function (t) {
        floaters.forEach(function (item) {
          item.mesh.position.y = item.base + Math.sin(t * 0.9 + item.phase) * 0.5;
          item.mesh.rotation.y = t * 0.35 + item.phase;
        });
      });
      var clouds = new THREE.Group();
      for (var c = 0; c < 7; c++) {
        var cloud = new THREE.Group();
        cloud.position.set((rand() - 0.5) * 50, 12 + rand() * 5, -18 - rand() * 24);
        addBox(cloud, 5, 1.2, 2.4, '#f8fafc', 0, 0, 0, { flat: true, emissive: '#e2e8f0', emissiveIntensity: 0.25 });
        addBox(cloud, 3.2, 1, 2, '#f8fafc', 2.2, 0.5, 0, { flat: true });
        clouds.add(cloud);
      }
      scene.add(clouds);
      updates.push(function (t) { clouds.position.x = Math.sin(t * 0.15) * 2; });
    }

    function fighter(x, swordColor, flip) {
      var g = new THREE.Group();
      g.position.set(x, 0, 0);
      addCapsule(g, 0.34, 1.2, '#0f172a', 0, 2.1, 0, { roughness: 0.4, metalness: 0.6 });
      addSphere(g, 0.3, '#0b1220', 0, 3.25, 0, { roughness: 0.4, metalness: 0.5 });
      addBox(g, 0.16, 1.5, 0.16, '#0b1220', -0.42, 1.65, 0, {});
      addBox(g, 0.16, 1.5, 0.16, '#0b1220', 0.42, 1.65, 0, {});
      addBox(g, 0.16, 1.4, 0.16, '#0b1220', -0.2, 0.7, 0, {});
      addBox(g, 0.16, 1.4, 0.16, '#0b1220', 0.2, 0.7, 0, {});
      var sword = addBox(g, 0.09, 2.6, 0.09, '#e2e8f0', flip ? -0.9 : 0.9, 2.5, 0.35, { emissive: swordColor, emissiveIntensity: 1.1, metalness: 0.85, roughness: 0.2 });
      sword.rotation.z = flip ? 0.7 : -0.7;
      addGlow(g, swordColor, flip ? -0.9 : 0.9, 2.5, 0.35, 2.6, 0.55);
      return { group: g, sword: sword };
    }

    function buildBattle() {
      scene.fog = new THREE.Fog(new THREE.Color('#0b0f14'), 26, 95);
      addGround('#080c10', { roughness: 0.3, metalness: 0.75 });
      addGrid('#1e293b', '#334155', 0.03);
      addSphere(scene, 5, '#f8fafc', -12, 12, -34, { emissive: '#e2e8f0', emissiveIntensity: 0.4 });
      addGlow(scene, '#93c5fd', -12, 12, -33, 26, 0.4);
      for (var b = 0; b < 14; b++) {
        addBox(scene, 2 + rand() * 5, 3 + rand() * 16, 2 + rand() * 5, '#0f172a',
          (rand() - 0.5) * 60, 1.5 + rand() * 8, -18 - rand() * 30, { flat: true });
      }
      var left = fighter(-2.4, '#22d3ee', false);
      var right = fighter(2.4, '#fbbf24', true);
      scene.add(left.group);
      scene.add(right.group);
      var sparks = particleCloud(110, [7, 4, 7], '#fbbf24', 0.12, 0.95, { additive: true, minY: 2.4 });
      var shock = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 8, 64), basic('#f59e0b', 0.75));
      shock.position.set(0, 2.7, 0);
      shock.rotation.x = Math.PI / 2;
      scene.add(shock);
      var ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.03, 8, 64), basic('#22d3ee', 0.45));
      ring2.position.set(0, 2.7, 0);
      ring2.rotation.x = Math.PI / 2;
      scene.add(ring2);
      updates.push(function (t) {
        var clash = (Math.sin(t * 2.1) + 1) / 2;
        left.group.position.x = -2.4 + clash * 1.1;
        right.group.position.x = 2.4 - clash * 1.1;
        left.group.rotation.y = -0.35 + Math.sin(t * 1.7) * 0.15;
        right.group.rotation.y = 0.35 - Math.sin(t * 1.7) * 0.15;
        left.sword.rotation.z = -0.7 + Math.sin(t * 3.1) * 0.5;
        right.sword.rotation.z = 0.7 - Math.sin(t * 3.1 + 0.8) * 0.5;
        var s = 1 + clash * 0.5;
        shock.scale.set(s, s, s);
        ring2.scale.set(1 + clash * 0.9, 1 + clash * 0.9, 1);
        sparks.rotation.y = t * 0.8;
        sparks.rotation.z = t * 0.3;
      });
    }

    function buildCinematic() {
      addGround('#10151c', { roughness: 0.55, metalness: 0.3 });
      addStars(120, 100, '#93c5fd', 0.28);
      addSphere(scene, 5.5, '#fbbf24', 14, 9, -40, { emissive: '#f59e0b', emissiveIntensity: 0.7 });
      addGlow(scene, '#fbbf24', 14, 9, -39, 45, 0.6);
      for (var m = 0; m < 10; m++) {
        addCone(scene, 8 + rand() * 9, 14 + rand() * 16, 5, m % 2 ? '#1f2937' : '#111827',
          (rand() - 0.5) * 80, 3, -28 - rand() * 34, { flat: true, roughness: 0.95 });
      }
      for (var r = 0; r < 5; r++) {
        var ray = new THREE.Mesh(new THREE.ConeGeometry(3.2, 34, 12, 1, true), new THREE.MeshBasicMaterial({
          color: new THREE.Color('#fde68a'), transparent: true, opacity: 0.055,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        }));
        ray.position.set(4 + r * 3, 17, -14 - r * 4);
        ray.rotation.z = -0.22;
        scene.add(ray);
      }
      var dust = particleCloud(130, [36, 16, 30], '#fde68a', 0.09, 0.55, { minY: 0.4 });
      updates.push(function (t) { dust.rotation.y = t * 0.05; });
    }

    function buildNeon() {
      addGround('#05060f', { roughness: 0.18, metalness: 0.92 });
      addGrid('#22d3ee', '#7c3aed', 0.03);
      var towers = [];
      for (var i = 0; i < 34; i++) {
        var side = i % 2 ? 1 : -1;
        var tw = 2 + rand() * 4;
        var th = 3 + rand() * 19;
        var td = 2 + rand() * 4;
        var tx = side * (6 + rand() * 26);
        var tz = -4 - rand() * 46;
        var color = rand() > 0.5 ? '#0f172a' : '#1e1b4b';
        var tower = addBox(scene, tw, th, td, color, tx, th / 2, tz, { roughness: 0.35, metalness: 0.7 });
        edgesOf(tower, rand() > 0.5 ? '#22d3ee' : '#f472b6', 0.7);
        if (rand() > 0.55) {
          var strip = addBox(scene, tw * 0.72, 0.12, 0.06, rand() > 0.5 ? '#22d3ee' : '#f472b6', tx, 1 + rand() * Math.max(1, th - 1), tz + td / 2 + 0.02, { emissive: '#22d3ee', emissiveIntensity: 1.6 });
          towers.push({ mesh: strip, phase: rand() * 6.28 });
        }
      }
      addBox(scene, 18, 0.2, 0.2, '#22d3ee', 0, 9, -22, { emissive: '#22d3ee', emissiveIntensity: 1.8 });
      var traffic = particleCloud(90, [44, 16, 40], '#22d3ee', 0.16, 0.85, { additive: true, minY: 2 });
      updates.push(function (t) {
        traffic.rotation.y = -t * 0.12;
        towers.forEach(function (item) { item.mesh.material.emissiveIntensity = 0.8 + (Math.sin(t * 2 + item.phase) + 1) * 0.7; });
      });
    }

    function buildTrailer() {
      addGround('#05060a', { roughness: 0.4, metalness: 0.5 });
      addStars(150, 90, '#a5b4fc', 0.3);
      var monolith = addBox(scene, 4.2, 9, 1.1, '#0b1020', 0, 4.5, -12, { roughness: 0.35, metalness: 0.8 });
      edgesOf(monolith, '#fbbf24', 0.85);
      addBox(scene, 0.12, 7.6, 0.06, '#fbbf24', 0, 4.5, -11.4, { emissive: '#fbbf24', emissiveIntensity: 2 });
      var ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.08, 10, 96), basic('#fbbf24', 0.75));
      ring.position.set(0, 5, -12);
      scene.add(ring);
      var ring2 = new THREE.Mesh(new THREE.TorusGeometry(9, 0.04, 8, 96), basic('#a5b4fc', 0.4));
      ring2.position.set(0, 5, -12);
      scene.add(ring2);
      addGlow(scene, '#fbbf24', 0, 4.5, -11.2, 20, 0.45);
      var dust = particleCloud(140, [40, 20, 34], '#fbbf24', 0.08, 0.5, { minY: 0.5 });
      updates.push(function (t) {
        ring.rotation.z = t * 0.22;
        ring2.rotation.z = -t * 0.14;
        dust.rotation.y = t * 0.08;
        monolith.position.y = 4.5 + Math.sin(t * 0.5) * 0.15;
      });
    }

    function buildCartoon() {
      scene.fog = new THREE.Fog(new THREE.Color('#fef3c7'), 40, 120);
      scene.background = new THREE.Color('#fef3c7');
      addGround('#86efac', { roughness: 0.9, metalness: 0.02 });
      addSphere(scene, 4.5, '#fbbf24', -12, 12, -30, { emissive: '#fde68a', emissiveIntensity: 0.6 });
      var hills = [];
      for (var i = 0; i < 7; i++) {
        var hill = addSphere(scene, 5 + rand() * 4, i % 2 ? '#4ade80' : '#22c55e',
          (rand() - 0.5) * 50, 1.2, -12 - rand() * 24, { seg: 20 });
        hill.scale.y = 0.45;
        hills.push(hill);
      }
      var balloons = [];
      for (var b = 0; b < 7; b++) {
        var group = new THREE.Group();
        group.position.set((rand() - 0.5) * 24, 5 + rand() * 6, -6 - rand() * 14);
        addSphere(group, 0.85, b % 2 ? '#fb7185' : '#60a5fa', 0, 0, 0, { roughness: 0.35 });
        addBox(group, 0.06, 1.6, 0.06, '#78350f', 0, -1.4, 0, {});
        scene.add(group);
        balloons.push({ group: group, base: group.position.y, phase: rand() * 6.28 });
      }
      for (var c = 0; c < 6; c++) {
        var cloud = new THREE.Group();
        cloud.position.set((rand() - 0.5) * 44, 10 + rand() * 4, -20 - rand() * 20);
        addSphere(cloud, 1.8, '#ffffff', 0, 0, 0, { roughnes: 0.9 });
        addSphere(cloud, 1.2, '#ffffff', 1.7, 0.2, 0, {});
        addSphere(cloud, 1.1, '#ffffff', -1.6, 0.1, 0, {});
        scene.add(cloud);
      }
      updates.push(function (t) {
        balloons.forEach(function (item) {
          item.group.position.y = item.base + Math.sin(t * 0.8 + item.phase) * 0.7;
          item.group.rotation.z = Math.sin(t * 0.5 + item.phase) * 0.12;
        });
      });
    }

    function buildNoir() {
      scene.fog = new THREE.Fog(new THREE.Color('#0a0a0a'), 18, 80);
      addGround('#111111', { roughness: 0.5, metalness: 0.4 });
      for (var i = 0; i < 10; i++) {
        addBox(scene, 3 + rand() * 6, 6 + rand() * 18, 3 + rand() * 6, '#1a1a1a',
          (rand() - 0.5) * 50, 3 + rand() * 8, -14 - rand() * 26, { flat: true });
      }
      addCylinder(scene, 0.12, 0.16, 6.4, 10, '#262626', -4, 3.2, 0, { metalness: 0.7, roughness: 0.4 });
      addBox(scene, 2.4, 0.14, 0.14, '#262626', -2.9, 6.3, 0, {});
      addSphere(scene, 0.32, '#e5e5e5', -1.8, 6.2, 0, { emissive: '#ffffff', emissiveIntensity: 2 });
      var lamp = new THREE.PointLight(new THREE.Color('#ffffff'), 4, 30);
      lamp.position.set(-1.8, 6.2, 0);
      scene.add(lamp);
      addGlow(scene, '#e5e5e5', -1.8, 6.2, 0, 5, 0.5);
      addCapsule(scene, 0.3, 1.1, '#050505', 0.8, 2, 0, { roughness: 0.8 });
      addSphere(scene, 0.27, '#050505', 0.8, 3.1, 0, {});
      var rain = particleCloud(420, [36, 22, 34], '#a3a3a3', 0.055, 0.55, { minY: 0 });
      updates.push(function (t) {
        rain.position.y = -((t * 2.2) % 2);
        rain.rotation.y = t * 0.01;
      });
    }

    var builders = {
      anime: buildAnime,
      minecraft: buildMinecraft,
      battle: buildBattle,
      cinematic: buildCinematic,
      neon: buildNeon,
      trailer: buildTrailer,
      cartoon: buildCartoon,
      noir: buildNoir
    };

    (builders[style] || buildCinematic)();

    if (dimension === '4d') {
      var rings = new THREE.Group();
      for (var r = 0; r < 7; r++) {
        var torus = new THREE.Mesh(new THREE.TorusGeometry(2.2 + r * 1.15, 0.035, 8, 72), basic(r % 2 ? palette[3] : palette[2], 0.22));
        torus.position.z = -3 - r * 2.6;
        rings.add(torus);
      }
      scene.add(rings);
      updates.push(function (t) {
        rings.children.forEach(function (torus, index) {
          torus.position.z = -3 - ((index * 2.6 + t * 5) % 18);
          torus.rotation.z = t * 0.25 + index * 0.4;
        });
        rings.position.x = Math.sin(t * 0.5) * 1.4;
      });
    }

    function updateCamera(t) {
      var p = Math.min(1, t / duration);
      var easeP = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      var mode = cameraMode;
      if (mode === 'auto') mode = (style === 'anime' || style === 'minecraft' || style === 'cartoon') ? 'orbit' : (style === 'battle' ? 'handheld' : 'dolly');
      var x = 0, y = 3.4, z = 15, roll = 0;
      if (mode === 'orbit') {
        var angle = -0.55 + t * 0.24;
        x = Math.sin(angle) * 14;
        z = Math.cos(angle) * 14;
        y = 4 + Math.sin(t * 0.6) * 1.2;
      } else if (mode === 'dolly') {
        z = 18 - easeP * 8.5;
        y = 3.2 + easeP * 0.8;
      } else if (mode === 'aerial') {
        y = 14 - easeP * 8;
        z = 18 - easeP * 4;
        x = Math.sin(t * 0.35) * 3;
      } else if (mode === 'handheld') {
        x = Math.sin(t * 7.3) * 0.22;
        y = 3.2 + Math.cos(t * 6.1) * 0.14;
        z = 14;
        roll = Math.sin(t * 4.7) * 0.012;
      } else if (mode === 'lock') {
        x = 0; y = 3.2; z = 14;
      }
      if (dimension === '4d') {
        var a4 = t * 0.3;
        x += Math.sin(a4) * 3.4;
        z += Math.cos(a4 * 0.7) * 1.8;
        y += Math.sin(t * 1.4) * 0.7;
        roll += Math.sin(t * 1.1) * 0.025;
      }
      camera.position.set(x, y, z);
      camera.lookAt(0, 1.8, 0);
      camera.rotation.z = roll;
    }

    function draw(ctx, t) {
      for (var i = 0; i < updates.length; i++) updates[i](t);
      updateCamera(t);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, 0, 0, w, h);
    }

    function dispose() {
      try {
        scene.traverse(function (node) {
          if (node.geometry) node.geometry.dispose();
          if (node.material) {
            var materials = Array.isArray(node.material) ? node.material : [node.material];
            materials.forEach(function (m) {
              if (m.map && m.map !== glowMap) m.map.dispose();
              m.dispose();
            });
          }
        });
        glowMap.dispose();
        renderer.dispose();
        if (renderer.forceContextLoss) renderer.forceContextLoss();
      } catch (e) { /* yoksay */ }
    }

    return { draw: draw, dispose: dispose, is3d: true };
  }

  XSX.video3d = { create: create };
})(window.XSX = window.XSX || {});
