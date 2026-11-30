/* XSX AI — Meta VR oyunu: ev içi, kırılabilir bloklar, yerel AI zombiler, yumruk / enerji silahı.
   Bağımsız, anahtarsız, özgün WebXR kodu. Sinemayla aynı sayfada, ayrı canvas'ta çalışır. */
(function () {
  'use strict';

  var THREE = window.THREE;
  var canvas = document.getElementById('vr-game-canvas');
  if (!THREE || !canvas) return;

  var renderer = null;
  var scene = null;
  var camera = null;
  var dolly = null;
  var controllers = [];
  var grips = [];
  var hands = [];
  var handWeapons = [];
  var weaponStation = null;
  var stationGun = null;
  var holster = null;
  var holsterGun = null;
  var snapReady = {};
  var xrSession = null;
  var active = false;
  var started = false;

  var blocks = [];
  var zombies = [];
  var particles = [];
  var tracers = [];
  var keys = {};
  var yaw = 0;
  var pitch = 0;
  var dragging = false;
  var lastPointer = { x: 0, y: 0 };
  var cooldownUntil = 0;
  var nextSpawnAt = 0;
  var health = 100;
  var score = 0;
  var weapon = false;
  var last = 0;
  var frames = 0;
  var onStatus = function () {};

  function $(id) { return document.getElementById(id); }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function hud(id, value) {
    var node = $(id);
    if (node) node.textContent = String(value);
  }

  function updateHud() {
    hud('game-health', Math.max(0, Math.round(health)));
    hud('game-score', score);
    hud('game-weapon', weapon ? 'ENERJİ' : 'YUMRUK');
    var bar = $('game-health-bar');
    if (bar) bar.style.width = clamp(health, 0, 100) + '%';
  }

  function status(text) {
    hud('game-status', text);
    onStatus(text);
  }

  function texture(kind) {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var i, x, y;
    if (kind === 'floor') {
      g.fillStyle = '#2c211b'; g.fillRect(0, 0, 128, 128);
      for (i = 0; i < 8; i++) {
        y = i * 16;
        g.fillStyle = i % 2 ? '#3a2b21' : '#33261e';
        g.fillRect(0, y, 128, 15);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 15, 128, 1);
        for (x = (i % 2) * 32; x < 128; x += 64) g.fillRect(x, y, 1, 15);
      }
    } else if (kind === 'brick') {
      g.fillStyle = '#3a3a40'; g.fillRect(0, 0, 128, 128);
      for (y = 0; y < 128; y += 24) {
        for (x = (y / 24) % 2 ? -24 : 0; x < 128; x += 48) {
          g.fillStyle = '#6a5a50'; g.fillRect(x + 2, y + 2, 44, 20);
          g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 2, y + 2, 44, 3);
        }
      }
    } else if (kind === 'wood') {
      g.fillStyle = '#7a5230'; g.fillRect(0, 0, 128, 128);
      for (i = 0; i < 18; i++) {
        g.strokeStyle = i % 3 ? 'rgba(40,22,10,.35)' : 'rgba(220,170,110,.18)';
        g.lineWidth = i % 3 ? 1 : 2;
        g.beginPath();
        y = (i * 17) % 128;
        g.moveTo(0, y);
        g.bezierCurveTo(40, y + 5, 80, y - 5, 128, y + 2);
        g.stroke();
      }
    } else {
      g.fillStyle = '#b8ab96'; g.fillRect(0, 0, 128, 128);
      for (i = 0; i < 700; i++) {
        g.fillStyle = 'rgba(70,60,48,' + (0.02 + Math.random() * 0.06) + ')';
        g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
      }
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (t.colorSpace !== undefined && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function mat(kind, repeatX, repeatY) {
    var m = new THREE.MeshLambertMaterial({ map: texture(kind) });
    if (m.map) m.map.repeat.set(repeatX || 1, repeatY || 1);
    return m;
  }

  function box(w, h, d, material, x, y, z, parent) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    (parent || scene).add(mesh);
    return mesh;
  }

  function buildHouse() {
    var floorTex = texture('floor'); floorTex.repeat.set(8, 8);
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    var plaster = mat('plaster', 4, 2);
    var brick = mat('brick', 4, 1);
    box(16, 3.4, .2, plaster, 0, 1.7, -8);
    box(16, 3.4, .2, plaster, 0, 1.7, 8);
    box(.2, 3.4, 16, plaster, -8, 1.7, 0);
    box(.2, 3.4, 16, plaster, 8, 1.7, 0);
    box(16, .2, 16, new THREE.MeshLambertMaterial({ color: 0x1b1c24 }), 0, 3.5, 0);

    var lower = new THREE.MeshLambertMaterial({ color: 0x6a4b38 });
    box(16, .3, .25, lower, 0, .15, -7.86);
    box(16, .3, .25, lower, 0, .15, 7.86);
    box(.25, .3, 16, lower, -7.86, .15, 0);
    box(.25, .3, 16, lower, 7.86, .15, 0);

    var wood = mat('wood', 2, 1);
    var dark = new THREE.MeshLambertMaterial({ color: 0x20242e });
    box(2.4, .14, 1.2, wood, -2.5, .78, -1.5);
    box(.14, .75, .14, dark, -3.5, .38, -2);
    box(.14, .75, .14, dark, -1.5, .38, -2);
    box(.14, .75, .14, dark, -3.5, .38, -1);
    box(.14, .75, .14, dark, -1.5, .38, -1);

    box(2.6, .5, 1.1, new THREE.MeshLambertMaterial({ color: 0x35435a }), 3.2, .45, 1.6);
    box(2.6, .9, .25, new THREE.MeshLambertMaterial({ color: 0x2a3446 }), 3.2, .95, 2.1);
    box(1.6, .9, .1, new THREE.MeshLambertMaterial({ color: 0x111820 }), 3.2, 1.75, -7.83);

    box(3, 1.8, .35, wood, -4.2, 1.2, -7.7);
    for (var i = 0; i < 5; i++) box(.28, .34, .3, dark, -5.2 + i * .5, 1.2, -7.4);

    var lamp = new THREE.Mesh(
      new THREE.SphereGeometry(.18, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe7b0 })
    );
    lamp.position.set(0, 3.05, 0);
    scene.add(lamp);
  }

  function buildBlocks() {
    var wood = mat('wood', 1, 1);
    var stone = mat('brick', 1, 1);
    for (var row = 0; row < 5; row++) {
      for (var col = 0; col < 6; col++) {
        var material = (row + col) % 3 === 0 ? stone : wood;
        var mesh = box(.72, .72, .72, material, -1.8 + col * .75, .36 + row * .74, -6.6);
        mesh.userData.breakable = true;
        mesh.userData.hp = 1;
        blocks.push(mesh);
      }
    }
    for (var s = 0; s < 8; s++) {
      var crate = box(.82, .82, .82, wood, 5.6, .41 + (s % 2) * .84, -4.6 + Math.floor(s / 2) * .9);
      crate.userData.breakable = true;
      crate.userData.hp = 1;
      blocks.push(crate);
    }
  }

  function makePistol() {
    var gun = new THREE.Group();
    var shell = new THREE.MeshLambertMaterial({ color: 0x1b2432 });
    var trim = new THREE.MeshLambertMaterial({ color: 0x33445c });
    var glow = new THREE.MeshBasicMaterial({ color: 0x2ee6d6 });

    var body = new THREE.Mesh(new THREE.BoxGeometry(.075, .08, .2), shell);
    body.position.set(0, .01, -.06);
    gun.add(body);

    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .17, 10), trim);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, .02, -.21);
    gun.add(barrel);

    var core = new THREE.Mesh(new THREE.BoxGeometry(.022, .022, .11), glow);
    core.position.set(0, .02, -.22);
    gun.add(core);

    var grip = new THREE.Mesh(new THREE.BoxGeometry(.052, .1, .055), shell);
    grip.position.set(0, -.08, .015);
    grip.rotation.x = -.22;
    gun.add(grip);

    var sight = new THREE.Mesh(new THREE.BoxGeometry(.014, .018, .03), glow);
    sight.position.set(0, .06, -.11);
    gun.add(sight);
    return gun;
  }

  function makeHand(right) {
    var hand = new THREE.Group();
    var glove = new THREE.MeshLambertMaterial({ color: right ? 0x263a52 : 0x2a403d });
    var skin = new THREE.MeshLambertMaterial({ color: 0xcaa98c });
    var cuff = new THREE.MeshBasicMaterial({ color: 0x2ee6d6 });

    var palm = new THREE.Mesh(new THREE.BoxGeometry(.09, .095, .05), glove);
    palm.position.set(0, 0, -.02);
    hand.add(palm);

    for (var i = 0; i < 4; i++) {
      var finger = new THREE.Mesh(new THREE.BoxGeometry(.018, .02, .075), skin);
      finger.position.set(-.032 + i * .021, .012, -.09);
      hand.add(finger);
    }
    var thumb = new THREE.Mesh(new THREE.BoxGeometry(.022, .022, .06), skin);
    thumb.position.set(right ? -.058 : .058, -.01, -.045);
    thumb.rotation.z = right ? -.5 : .5;
    hand.add(thumb);

    var band = new THREE.Mesh(new THREE.CylinderGeometry(.052, .06, .05, 12), cuff);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0, .045);
    hand.add(band);
    return hand;
  }

  function buildWeaponStation() {
    var station = new THREE.Group();
    station.position.set(5.1, 0, 1.1);

    var metal = new THREE.MeshLambertMaterial({ color: 0x273244 });
    var glow = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
    var base = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, .16, 18), metal);
    base.position.y = .08;
    station.add(base);

    var pillar = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, .82, 12), metal);
    pillar.position.y = .5;
    station.add(pillar);

    var ring = new THREE.Mesh(new THREE.TorusGeometry(.22, .018, 8, 24), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.03;
    station.add(ring);

    stationGun = makePistol();
    stationGun.scale.setScalar(1.45);
    stationGun.position.set(0, 1.03, 0);
    stationGun.rotation.y = Math.PI;
    station.add(stationGun);

    station.traverse(function (node) {
      if (node.isMesh) node.userData.weaponPickup = true;
    });
    scene.add(station);
    weaponStation = station;
  }

  function buildHolster() {
    var group = new THREE.Group();
    group.position.set(.3, 1.08, -.18);
    group.rotation.y = -.25;

    var dark = new THREE.MeshLambertMaterial({ color: 0x161c27 });
    var glow = new THREE.MeshBasicMaterial({ color: 0x2ee6d6 });
    var belt = new THREE.Mesh(new THREE.BoxGeometry(.32, .055, .13), dark);
    belt.position.set(0, .04, 0);
    group.add(belt);

    var slot = new THREE.Mesh(new THREE.BoxGeometry(.14, .16, .045), glow);
    slot.position.set(0, -.07, -.02);
    group.add(slot);

    holsterGun = makePistol();
    holsterGun.scale.setScalar(.72);
    holsterGun.position.set(0, -.09, -.05);
    holsterGun.rotation.x = .35;
    group.add(holsterGun);

    group.visible = false;
    dolly.add(group);
    holster = group;
  }

  function rightGripIndex() {
    for (var i = 0; i < grips.length; i++) {
      var h = grips[i] && grips[i].userData ? grips[i].userData.handedness : '';
      if (h === 'right') return i;
    }
    return grips.length > 1 ? 1 : 0;
  }

  function syncHands() {
    var inXR = !!xrSession;
    var rightIndex = rightGripIndex();
    hands.forEach(function (hand, i) { if (hand) hand.visible = inXR; });
    handWeapons.forEach(function (gun, i) { if (gun) gun.visible = inXR && weapon && i === rightIndex; });
    if (holster) holster.visible = inXR;
    if (holsterGun) holsterGun.visible = !weapon;
    if (stationGun) stationGun.visible = !weapon;
  }

  function bodyPart(geometry, material, x, y, z, parent, zombie) {
    var mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.userData.zombie = zombie;
    parent.add(mesh);
    return mesh;
  }

  function createZombie(x, z) {
    var zombie = { hp: 3, speed: .42 + Math.random() * .28, attackAt: 0, group: new THREE.Group(), parts: [] };
    var skin = new THREE.MeshLambertMaterial({ color: 0x66805a });
    var cloth = new THREE.MeshLambertMaterial({ color: 0x3b4452 });
    var eye = new THREE.MeshBasicMaterial({ color: 0xff3355 });
    zombie.group.position.set(x, 0, z);

    zombie.parts.push(bodyPart(new THREE.BoxGeometry(.52, .74, .3), cloth, 0, 1.12, 0, zombie.group, zombie));
    zombie.parts.push(bodyPart(new THREE.SphereGeometry(.25, 14, 12), skin, 0, 1.68, 0, zombie.group, zombie));
    zombie.parts.push(bodyPart(new THREE.BoxGeometry(.16, .68, .16), cloth, -.36, 1.08, 0, zombie.group, zombie));
    zombie.parts.push(bodyPart(new THREE.BoxGeometry(.16, .68, .16), cloth, .36, 1.08, 0, zombie.group, zombie));
    zombie.leftLeg = bodyPart(new THREE.BoxGeometry(.18, .7, .18), cloth, -.14, .36, 0, zombie.group, zombie);
    zombie.rightLeg = bodyPart(new THREE.BoxGeometry(.18, .7, .18), cloth, .14, .36, 0, zombie.group, zombie);
    zombie.parts.push(zombie.leftLeg, zombie.rightLeg);
    zombie.parts.push(bodyPart(new THREE.SphereGeometry(.045, 8, 8), eye, -.09, 1.72, .23, zombie.group, zombie));
    zombie.parts.push(bodyPart(new THREE.SphereGeometry(.045, 8, 8), eye, .09, 1.72, .23, zombie.group, zombie));

    scene.add(zombie.group);
    zombies.push(zombie);
    return zombie;
  }

  function spreadZombies(count) {
    for (var i = 0; i < count; i++) {
      var side = i % 2 === 0;
      createZombie(side ? -5.5 + Math.random() * 2 : 4 + Math.random() * 2, -5 + Math.random() * 9);
    }
  }

  function burst(position, color, count) {
    var geo = new THREE.BoxGeometry(.09, .09, .09);
    for (var i = 0; i < count; i++) {
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: color, transparent: true }));
      m.position.copy(position);
      scene.add(m);
      particles.push({
        mesh: m,
        velocity: new THREE.Vector3((Math.random() - .5) * 3, Math.random() * 3 + .5, (Math.random() - .5) * 3),
        life: .7 + Math.random() * .4
      });
    }
  }

  function tracer(from, to) {
    var geometry = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    var material = new THREE.LineBasicMaterial({ color: weapon ? 0x2ee6d6 : 0xffd36e, transparent: true, opacity: .9 });
    var line = new THREE.Line(geometry, material);
    scene.add(line);
    tracers.push({ line: line, life: .16 });
  }

  function removeZombie(zombie) {
    scene.remove(zombie.group);
    var idx = zombies.indexOf(zombie);
    if (idx >= 0) zombies.splice(idx, 1);
  }

  function hurtZombie(zombie, amount, point) {
    zombie.hp -= amount;
    burst(point || zombie.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x88dd66, 5);
    if (zombie.hp <= 0) {
      score += 50;
      burst(zombie.group.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xff5577, 12);
      removeZombie(zombie);
      updateHud();
    }
  }

  function breakBlock(block, point) {
    var idx = blocks.indexOf(block);
    if (idx < 0) return;
    blocks.splice(idx, 1);
    scene.remove(block);
    score += 10;
    burst(point || block.position, 0xb89162, 9);
    updateHud();
  }

  var raycaster = new THREE.Raycaster();
  var tmpOrigin = new THREE.Vector3();
  var tmpDir = new THREE.Vector3();

  function rayFromController(controller) {
    controller.getWorldPosition(tmpOrigin);
    tmpDir.set(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(new THREE.Quaternion())).normalize();
    raycaster.set(tmpOrigin, tmpDir);
  }

  function rayFromCamera() {
    camera.getWorldPosition(tmpOrigin);
    camera.getWorldDirection(tmpDir);
    raycaster.set(tmpOrigin, tmpDir);
  }

  function attack(source) {
    var now = performance.now();
    if (now < cooldownUntil) return;
    cooldownUntil = now + (weapon ? 210 : 360);

    if (source && source.isXR) rayFromController(source.object);
    else rayFromCamera();

    var targets = blocks.slice();
    zombies.forEach(function (z) { z.parts.forEach(function (p) { targets.push(p); }); });
    if (weaponStation) {
      weaponStation.traverse(function (node) { if (node.isMesh) targets.push(node); });
    }
    var hits = raycaster.intersectObjects(targets, false);
    var maxDistance = weapon ? 14 : 2.1;
    var hit = null;
    for (var i = 0; i < hits.length; i++) {
      if (hits[i].distance <= maxDistance) { hit = hits[i]; break; }
    }

    var end = hit ? hit.point : tmpOrigin.clone().addScaledVector(tmpDir, maxDistance);
    tracer(tmpOrigin, end);
    if (!hit) return;
    if (hit.object.userData.weaponPickup) {
      if (weapon) {
        status('Silah zaten elinde · kapatmak için F veya kavrama tuşu');
      } else {
        weapon = true;
        updateHud();
        syncHands();
        status('Enerji tabancası alındı · sağ elinde, tetikle ateş et');
      }
      return;
    }
    if (hit.object.userData.breakable) breakBlock(hit.object, hit.point);
    else if (hit.object.userData.zombie) hurtZombie(hit.object.userData.zombie, weapon ? 2 : 1, hit.point);
  }

  function resetWorld(announce) {
    blocks.forEach(function (b) { scene.remove(b); });
    zombies.forEach(function (z) { scene.remove(z.group); });
    particles.forEach(function (p) { scene.remove(p.mesh); });
    tracers.forEach(function (t) { scene.remove(t.line); });
    blocks = []; zombies = []; particles = []; tracers = [];
    health = 100; score = 0; weapon = false;
    buildBlocks();
    spreadZombies(5);
    updateHud();
    syncHands();
    if (announce) status('Dünya yenilendi · 5 zombi, ' + blocks.length + ' kırılabilir blok');
  }

  function disposeWorld() {
    blocks.slice().forEach(function (b) { scene.remove(b); });
    zombies.slice().forEach(function (z) { scene.remove(z.group); });
    particles.slice().forEach(function (p) { scene.remove(p.mesh); });
    tracers.slice().forEach(function (t) { scene.remove(t.line); });
  }

  function init() {
    if (started) return true;
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.shadowMap.enabled = false;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0c12);
    scene.fog = new THREE.Fog(0x0a0c12, 12, 28);

    dolly = new THREE.Group();
    dolly.position.set(0, 1.6, 4.5);
    scene.add(dolly);

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, .05, 80);
    camera.rotation.order = 'YXZ';
    dolly.add(camera);

    scene.add(new THREE.HemisphereLight(0xcdd8ff, 0x2a2018, 1.05));
    var sun = new THREE.DirectionalLight(0xffe3b5, 1.15);
    sun.position.set(2, 6, 1);
    scene.add(sun);

    buildHouse();
    buildWeaponStation();
    resetWorld(false);
    buildHolster();

    for (var i = 0; i < 2; i++) {
      (function (index) {
        var controller = renderer.xr.getController(index);
        controller.addEventListener('selectstart', function () { attack({ isXR: true, object: controller }); });
        controller.addEventListener('squeezestart', function () { toggleWeapon(); });
        dolly.add(controller);
        controllers.push(controller);

        var grip = renderer.xr.getControllerGrip(index);
        var hand = makeHand(index === 1);
        hand.visible = false;
        grip.add(hand);
        hands.push(hand);

        var gun = makePistol();
        gun.scale.setScalar(.95);
        gun.position.set(0, -.01, -.045);
        gun.visible = false;
        grip.add(gun);
        handWeapons.push(gun);

        grip.addEventListener('connected', function (event) {
          grip.userData.handedness = event.data && event.data.handedness ? event.data.handedness : '';
          syncHands();
        });
        grip.addEventListener('disconnected', function () {
          grip.userData.handedness = '';
          syncHands();
        });
        dolly.add(grip);
        grips.push(grip);
      })(i);
    }
    syncHands();

    canvas.addEventListener('pointerdown', function (event) {
      dragging = true;
      lastPointer.x = event.clientX;
      lastPointer.y = event.clientY;
      if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointerup', function () { dragging = false; });
    canvas.addEventListener('pointermove', function (event) {
      if (!dragging || xrSession) return;
      yaw -= (event.clientX - lastPointer.x) * .003;
      pitch = clamp(pitch - (event.clientY - lastPointer.y) * .003, -1.2, 1.2);
      lastPointer.x = event.clientX;
      lastPointer.y = event.clientY;
      camera.rotation.set(pitch, yaw, 0);
    });
    canvas.addEventListener('click', function () { if (!xrSession) attack(null); });

    document.addEventListener('keydown', function (event) {
      var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      keys[event.code] = true;
      if (event.code === 'KeyF') toggleWeapon();
      if (event.code === 'KeyR') resetWorld(true);
      if (event.code === 'Space') { event.preventDefault(); attack(null); }
    });
    document.addEventListener('keyup', function (event) { keys[event.code] = false; });
    window.addEventListener('resize', function () {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    });

    started = true;
    updateHud();
    status('Önizleme hazır · WASD hareket, fare bakış, tık/boşluk vuruş, F silah, R yenile');
    return true;
  }

  function toggleWeapon() {
    weapon = !weapon;
    updateHud();
    syncHands();
    status(weapon
      ? 'Enerji tabancası sağ elde · tık/tetik ateş, silah standından da alınabilir'
      : 'Yumruk modu · yakına gir ve vur, silah kılıfa döndü');
  }

  function enterVR() {
    if (!started && !init()) return;
    if (!navigator.xr || typeof navigator.xr.requestSession !== 'function') {
      status('WebXR yok · 3D önizleme modundasın. Quest Browser + HTTPS gerekir.');
      return;
    }
    status('WebXR oturumu isteniyor…');
    var request;
    try {
      request = navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'plane-detection', 'mesh-detection', 'scene', 'anchors']
      });
    } catch (error) {
      status('VR başlatılamadı: ' + (error && error.message ? error.message : 'bilinmeyen'));
      return;
    }
    Promise.resolve(request).then(function (session) {
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType('local-floor');
      return Promise.resolve(renderer.xr.setSession(session)).then(function () { return session; });
    }).then(function (session) {
      xrSession = session;
      dolly.position.y = 0;
      dolly.rotation.y = 0;
      camera.rotation.set(0, 0, 0);
      snapReady = {};
      session.addEventListener('end', function () {
        xrSession = null;
        dolly.position.y = 1.6;
        dolly.rotation.y = 0;
        snapReady = {};
        syncHands();
        status('VR oturumu kapandı · 3D önizleme hazır');
      });
      syncHands();
      status('VR oyunu aktif · eller görünür · sol çubuk yürür, sağ çubuk döner, tetik vurur, kavrama silahı değiştirir');
    }).catch(function (error) {
      status('VR başlatılamadı: ' + (error && error.message ? error.message : 'bilinmeyen hata'));
    });
  }

  function exitVR() {
    if (xrSession) xrSession.end().catch(function () {});
  }

  function scanHome() {
    var space = renderer && renderer.xr ? renderer.xr.getReferenceSpace() : null;
    var bounds = space && space.boundsGeometry
      ? Array.prototype.slice.call(space.boundsGeometry).map(function (p) { return { x: p.x || 0, y: p.y || 0, z: p.z || 0 }; })
      : [];
    return {
      xr: !!xrSession,
      referenceSpaceType: renderer && renderer.xr && renderer.xr.getReferenceSpaceType ? renderer.xr.getReferenceSpaceType() : 'local-floor',
      boundedFloor: !!(space && space.boundsGeometry),
      boundsGeometry: bounds,
      note: 'Oda taraması WebXR bounded-floor/plane-detection/mesh-detection/scene desteğine bağlıdır; Meta güvenlik sınırları korunur.'
    };
  }

  function moveBy(x, z, dt, forwardObject) {
    var len = Math.hypot(x, z);
    if (len < .12) return;
    var speed = 2.7 * dt;
    var fwd = new THREE.Vector3();
    if (forwardObject && forwardObject.getWorldQuaternion) {
      fwd.set(0, 0, -1).applyQuaternion(forwardObject.getWorldQuaternion(new THREE.Quaternion()));
    } else if (xrSession) camera.getWorldDirection(fwd);
    else fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    fwd.y = 0; fwd.normalize();
    var right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    dolly.position.addScaledVector(fwd, -z * speed);
    dolly.position.addScaledVector(right, x * speed);
    dolly.position.x = clamp(dolly.position.x, -6.8, 6.8);
    dolly.position.z = clamp(dolly.position.z, -6.8, 6.8);
  }

  function stickAxes(gamepad) {
    if (!gamepad || !gamepad.axes || !gamepad.axes.length) return { x: 0, y: 0 };
    if (gamepad.axes.length >= 4) return { x: gamepad.axes[2] || 0, y: gamepad.axes[3] || 0 };
    return { x: gamepad.axes[0] || 0, y: gamepad.axes[1] || 0 };
  }

  function deadzone(value) {
    var limit = .16;
    if (Math.abs(value) < limit) return 0;
    return (value - (value > 0 ? limit : -limit)) / (1 - limit);
  }

  function readLocomotion(dt) {
    if (xrSession && xrSession.inputSources) {
      var sources = Array.prototype.slice.call(xrSession.inputSources || []);
      var leftIndex = -1;
      var rightIndex = -1;
      sources.forEach(function (source, i) {
        var hand = String((source && source.handedness) || '').toLowerCase();
        if (hand === 'left') leftIndex = i;
        if (hand === 'right') rightIndex = i;
      });
      if (sources.length === 1) {
        leftIndex = 0;
        rightIndex = -1;
      } else {
        if (leftIndex < 0) leftIndex = rightIndex === 0 ? 1 : 0;
        if (rightIndex < 0) rightIndex = leftIndex === 0 ? 1 : 0;
      }

      sources.forEach(function (source, i) {
        var axes = stickAxes(source.gamepad);
        var x = deadzone(axes.x);
        var y = deadzone(axes.y);
        if (i === leftIndex) {
          if (x || y) moveBy(x, y, dt, controllers[i]);
        } else if (i === rightIndex) {
          if (Math.abs(x) > .62 && !snapReady[i]) {
            dolly.rotation.y -= (x > 0 ? 1 : -1) * Math.PI / 6;
            snapReady[i] = true;
          }
          if (Math.abs(x) < .3) snapReady[i] = false;
        }
      });
    }
    if (!xrSession) {
      var x2 = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      var z2 = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      moveBy(x2, z2, dt);
    }
  }

  function update(dt, now) {
    readLocomotion(dt);

    var target = new THREE.Vector3(dolly.position.x, 0, dolly.position.z);
    zombies.slice().forEach(function (zombie) {
      var pos = zombie.group.position;
      var dir = target.clone().sub(pos); dir.y = 0;
      var dist = dir.length();
      if (dist > 1.25 && dist < 14) {
        dir.normalize();
        pos.addScaledVector(dir, zombie.speed * dt);
        zombie.group.lookAt(target.x, pos.y, target.z);
        var swing = Math.sin(now * .006 + zombie.speed * 10) * .5;
        zombie.leftLeg.rotation.x = swing;
        zombie.rightLeg.rotation.x = -swing;
      } else if (dist <= 1.35 && now > zombie.attackAt) {
        zombie.attackAt = now + 900;
        health -= 9;
        updateHud();
        if (health <= 0) { resetWorld(true); status('Yenildin · dünya yenilendi'); }
      }
    });

    particles.slice().forEach(function (p) {
      p.life -= dt;
      p.velocity.y -= 7 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.material.opacity = Math.max(0, p.life);
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(particles.indexOf(p), 1);
      }
    });

    tracers.slice().forEach(function (t) {
      t.life -= dt;
      t.line.material.opacity = Math.max(0, t.life / .16);
      if (t.life <= 0) {
        scene.remove(t.line);
        tracers.splice(tracers.indexOf(t), 1);
      }
    });

    if (zombies.length < 3 && now > nextSpawnAt) {
      nextSpawnAt = now + 4000;
      var side = Math.random() > .5;
      createZombie(side ? -6 : 6, -5 + Math.random() * 9);
    }
  }

  function loop(now) {
    if (!active || !renderer) return;
    var dt = last ? Math.min(.05, (now - last) / 1000) : .016;
    last = now;
    frames++;
    update(dt, now);
    renderer.render(scene, camera);
  }

  function setActive(next, statusFn) {
    if (statusFn) onStatus = statusFn;
    active = !!next;
    if (active) {
      if (!init()) return false;
      last = 0;
      canvas.hidden = false;
      renderer.setAnimationLoop(loop);
      if (!started) status('Oyun hazır');
    } else {
      if (xrSession) exitVR();
      if (renderer) renderer.setAnimationLoop(null);
      canvas.hidden = true;
    }
    return true;
  }

  window.XSXGame = {
    init: init,
    setActive: setActive,
    enterVR: enterVR,
    exitVR: exitVR,
    reset: function () { if (started) resetWorld(true); },
    toggleWeapon: toggleWeapon,
    scanHome: scanHome,
    isXR: function () { return !!xrSession; },
    stats: function () {
      return {
        health: health, score: score, zombies: zombies.length, blocks: blocks.length, weapon: weapon,
        frames: frames, hands: hands.length, weaponSlot: !!holster, weaponStand: !!weaponStation, locomotion: xrSession ? 'controller' : 'klavye',
        position: dolly ? { x: Math.round(dolly.position.x * 100) / 100, z: Math.round(dolly.position.z * 100) / 100 } : null
      };
    }
  };
})();
