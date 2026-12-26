/**
 * Peristal Virtual Prototype - 3D Virtual Human Patient Visualization
 * Clean, medical-illustration-style full-body 3D human lying supine on a hospital bed:
 * breathing chest motion, subtle cardiac pulse, peristaltic intestines, RLQ pod,
 * surgical dressing, bedside tablet with animated BLE telemetry link, and camera presets.
 * NOTE: Strictly illustrative; does not claim physiological accuracy.
 */

window.Peristal = window.Peristal || {};

(function() {
  var scene, camera, renderer, controls, animId, activeContainer = null;
  var torsoMesh, ribGroup, heartPulseMesh, intestineGroup, smallIntestineSegments = [];
  var dressingMesh, podGroup, podLedMesh, contactRingMesh;
  var waveRings = [], bleParticles = [];
  var targetCamPos = null, targetLookAt = null;
  var currentViewMode = "transparent"; // 'external', 'anatomical', 'transparent', 'acoustic'
  var podPlacement = "rlq";
  var isInitialized = false;
  var clock = 0;

  function createOrganicLimb(points, segs, mat) {
    var vecs = points.map(function(p) { return new THREE.Vector2(p[0], p[1]); });
    return new THREE.Mesh(new THREE.LatheGeometry(vecs, segs || 28), mat);
  }

  function initPatient3D(containerEl) {
    if (!containerEl) return;
    dispose();

    if (!window.THREE || !window.THREE.WebGLRenderer) {
      renderFallback(containerEl);
      return;
    }

    try {
      activeContainer = containerEl;
      var w = containerEl.clientWidth || 720;
      var h = containerEl.clientHeight || 420;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x070b14);

      camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 500);
      camera.position.set(16, 22, 23);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      containerEl.innerHTML = "";
      containerEl.appendChild(renderer.domElement);

      if (window.THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.minDistance = 8;
        controls.maxDistance = 68;
        controls.target.set(0, 1.8, 0.5);
      }

      scene.add(new THREE.AmbientLight(0xf8fafc, 0.72));
      var keyLight = new THREE.DirectionalLight(0xfff4e6, 0.85);
      keyLight.position.set(16, 32, 16);
      scene.add(keyLight);
      var fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.42);
      fillLight.position.set(-20, 16, -12);
      scene.add(fillLight);

      buildHospitalBedAndTablet();
      buildHumanBody();
      buildStylizedIntestines();
      buildDressingAndPod();
      buildAcousticAndBleEffects();

      setViewMode(currentViewMode);
      isInitialized = true;

      function animate() {
        animId = requestAnimationFrame(animate);
        clock += 0.03;
        updateSimulationSync();
        if (targetCamPos && camera) {
          camera.position.lerp(targetCamPos, 0.1);
          if (controls && targetLookAt) controls.target.lerp(targetLookAt, 0.1);
          if (camera.position.distanceTo(targetCamPos) < 0.15) targetCamPos = null;
        }
        if (controls) controls.update();
        renderer.render(scene, camera);
      }
      animate();
    } catch (e) {
      console.warn("Patient 3D WebGL init failed, using SVG fallback:", e);
      renderFallback(containerEl);
    }
  }

  function buildHospitalBedAndTablet() {
    var bed = new THREE.Group();
    var frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
    var railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.7 });
    var mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
    var pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });

    var mattress = new THREE.Mesh(new THREE.BoxGeometry(20, 1.6, 48), mattressMat);
    mattress.position.set(0, -0.8, 1.5);
    bed.add(mattress);

    var frame = new THREE.Mesh(new THREE.BoxGeometry(21, 0.9, 49), frameMat);
    frame.position.set(0, -2.05, 1.5);
    bed.add(frame);

    var headboard = new THREE.Mesh(new THREE.BoxGeometry(21.2, 5.8, 0.8), frameMat);
    headboard.position.set(0, 0.6, -23);
    bed.add(headboard);
    var footboard = new THREE.Mesh(new THREE.BoxGeometry(21.2, 3.8, 0.8), frameMat);
    footboard.position.set(0, -0.4, 26);
    bed.add(footboard);

    [-10.3, 10.3].forEach(function(rx) {
      var topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 24, 12), railMat);
      topRail.rotation.x = Math.PI / 2;
      topRail.position.set(rx, 2.0, -3);
      bed.add(topRail);
      [-13, -3, 7].forEach(function(pz) {
        var post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.4, 10), railMat);
        post.position.set(rx, 0.8, pz);
        bed.add(post);
      });
    });

    var pillowGeom = new THREE.SphereGeometry(3.8, 24, 16);
    pillowGeom.scale(1.45, 0.28, 0.92);
    var pillow = new THREE.Mesh(pillowGeom, pillowMat);
    pillow.position.set(0, 0.3, -17.6);
    bed.add(pillow);

    // Bedside Monitoring Tablet Stand on right side (x = 12.2, z = -1.5)
    var standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 11, 12), railMat);
    standPole.position.set(12.2, 3.0, -1.5);
    bed.add(standPole);
    var tabletBody = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 5.4), frameMat);
    tabletBody.position.set(12.0, 8.6, -1.5);
    tabletBody.rotation.z = 0.22;
    bed.add(tabletBody);
    var tabletScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 3.2),
      new THREE.MeshBasicMaterial({ color: 0x0d9488 })
    );
    tabletScreen.rotation.y = -Math.PI / 2;
    tabletScreen.position.set(-0.2, 0, 0);
    tabletBody.add(tabletScreen);

    scene.add(bed);
  }

  function buildHumanBody() {
    var skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c296, roughness: 0.62, metalness: 0.02 });
    var body = new THREE.Group();

    // 1. Head & Ears
    var headGroup = new THREE.Group();
    headGroup.position.set(0, 2.0, -17.3);
    var cranium = new THREE.Mesh(new THREE.SphereGeometry(1.95, 32, 24), skinMat);
    cranium.scale.set(0.84, 0.9, 1.15);
    headGroup.add(cranium);
    var jaw = new THREE.Mesh(new THREE.SphereGeometry(1.38, 24, 18), skinMat);
    jaw.scale.set(0.76, 0.72, 1.05);
    jaw.position.set(0, -0.18, 1.05);
    headGroup.add(jaw);
    [-1.58, 1.58].forEach(function(ex) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), skinMat);
      ear.scale.set(0.42, 0.8, 1.05);
      ear.position.set(ex, 0.0, 0.05);
      headGroup.add(ear);
    });
    body.add(headGroup);

    var neck = createOrganicLimb([
      [0.01, -2.0], [1.05, -1.8], [1.02, -0.3], [1.28, 0.9], [2.45, 1.8], [0.01, 2.0]
    ], 28, skinMat);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(0, 1.75, -13.3);
    body.add(neck);

    // 2. Seamless Contoured Torso
    var torsoProfile = [
      new THREE.Vector2(0.01, -11.4),
      new THREE.Vector2(2.7, -11.0),
      new THREE.Vector2(4.45, -9.4),
      new THREE.Vector2(4.15, -6.4),
      new THREE.Vector2(3.35, -2.8),
      new THREE.Vector2(3.75, 0.8),
      new THREE.Vector2(4.1, 3.6),
      new THREE.Vector2(2.2, 5.1),
      new THREE.Vector2(0.01, 5.4)
    ];
    var torsoGeom = new THREE.LatheGeometry(torsoProfile, 44);
    torsoGeom.scale(1.16, 1.0, 0.56);
    var torsoMat = new THREE.MeshStandardMaterial({
      color: 0xf1c296, roughness: 0.62, transparent: true, opacity: 0.34, depthWrite: false
    });
    torsoMesh = new THREE.Mesh(torsoGeom, torsoMat);
    torsoMesh.rotation.x = Math.PI / 2;
    torsoMesh.position.set(0, 1.8, -1.2);
    scene.add(torsoMesh);

    // 3. Angled Arms & Open Hands
    [-1, 1].forEach(function(side) {
      var armGroup = new THREE.Group();
      var shoulder = new THREE.Mesh(new THREE.SphereGeometry(1.18, 22, 18), skinMat);
      shoulder.scale.set(1.0, 0.8, 1.12);
      shoulder.position.set(side * 4.7, 1.8, -9.6);
      armGroup.add(shoulder);

      var armLimb = createOrganicLimb([
        [0.01, -6.2], [1.05, -5.8], [0.98, -2.8], [0.76, -0.4],
        [0.82, 1.2], [0.68, 3.8], [0.48, 5.9], [0.01, 6.2]
      ], 24, skinMat);
      armLimb.rotation.x = Math.PI / 2;
      armLimb.rotation.z = -side * 0.22;
      armLimb.position.set(side * 6.0, 1.35, -3.6);
      armGroup.add(armLimb);

      var handGroup = new THREE.Group();
      handGroup.position.set(side * 7.55, 0.85, 2.75);
      handGroup.rotation.y = side * 0.22;
      handGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.3, 1.25), skinMat));
      var fingerAngles = [-0.26, -0.09, 0.04, 0.18], fingerLens = [0.8, 0.98, 0.92, 0.72];
      for (var f = 0; f < 4; f++) {
        var fLen = fingerLens[f];
        var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, fLen, 10), skinMat);
        finger.rotation.x = Math.PI / 2;
        finger.rotation.z = side * fingerAngles[f];
        finger.position.set((-0.38 + f * 0.26) * side, 0, 0.65 + fLen / 2);
        handGroup.add(finger);
      }
      var thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.76, 10), skinMat);
      thumb.rotation.x = Math.PI / 2;
      thumb.rotation.z = side * 0.65;
      thumb.position.set(side * 0.72, 0, 0.25);
      handGroup.add(thumb);
      armGroup.add(handGroup);
      body.add(armGroup);
    });

    // 4. Full Tapered Legs & Feet
    [-1, 1].forEach(function(side) {
      var legGroup = new THREE.Group();
      var legLimb = createOrganicLimb([
        [0.01, -9.4], [1.95, -8.8], [1.62, -4.6], [1.15, -0.8],
        [1.38, 2.2], [1.18, 4.8], [0.68, 8.8], [0.01, 9.4]
      ], 28, skinMat);
      legLimb.rotation.x = Math.PI / 2;
      legLimb.rotation.z = side * 0.03;
      legLimb.position.set(side * 2.1, 1.2, 13.4);
      legGroup.add(legLimb);

      var footGroup = new THREE.Group();
      footGroup.position.set(side * 1.85, 1.15, 23.1);
      var footBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.85), skinMat);
      footBody.position.set(0, 0.4, 0.25);
      footBody.rotation.x = -0.15;
      footGroup.add(footBody);
      var heel = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 14), skinMat);
      heel.position.set(0, -0.4, 0.08);
      footGroup.add(heel);
      for (var t = 0; t < 5; t++) {
        var toe = new THREE.Mesh(new THREE.SphereGeometry(0.12 - t * 0.01, 10, 10), skinMat);
        toe.position.set((-0.36 + t * 0.18) * side, 1.38 - t * 0.04, 0.5);
        footGroup.add(toe);
      }
      legGroup.add(footGroup);
      body.add(legGroup);
    });

    // Ribcage + Subtle Cardiac Pulse Marker (shows source of <180 Hz cardiac interference)
    ribGroup = new THREE.Group();
    var boneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6, transparent: true, opacity: 0.34 });
    for (var r = 0; r < 4; r++) {
      var ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.4, 1.3, -7.8 + r * 1.1),
        new THREE.Vector3(-1.8, 3.8, -7.8 + r * 1.1),
        new THREE.Vector3(0, 4.0, -7.6 + r * 1.1),
        new THREE.Vector3(1.8, 3.8, -7.8 + r * 1.1),
        new THREE.Vector3(3.4, 1.3, -7.8 + r * 1.1)
      ]);
      ribGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 24, 0.15, 8, false), boneMat));
    }
    heartPulseMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.45 })
    );
    heartPulseMesh.position.set(-1.1, 2.6, -6.2);
    ribGroup.add(heartPulseMesh);
    scene.add(ribGroup);
    scene.add(body);
  }

  function buildStylizedIntestines() {
    intestineGroup = new THREE.Group();
    smallIntestineSegments = [];

    var colonMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5, transparent: true, opacity: 0.88 });
    var colonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.6, 1.6, 2.0),
      new THREE.Vector3(2.8, 1.9, -2.0),
      new THREE.Vector3(0, 2.2, -2.8),
      new THREE.Vector3(-2.8, 1.9, -2.0),
      new THREE.Vector3(-2.6, 1.6, 2.0),
      new THREE.Vector3(-0.8, 1.35, 3.0)
    ]);
    intestineGroup.add(new THREE.Mesh(new THREE.TubeGeometry(colonCurve, 48, 0.48, 12, false), colonMat));

    var smallMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.42, emissive: 0x042f2e });
    for (var i = 0; i < 6; i++) {
      var zOff = -1.9 + i * 0.8;
      var segCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.7, 1.65, zOff),
        new THREE.Vector3(-0.55, 2.0, zOff + 0.26),
        new THREE.Vector3(0.55, 1.7, zOff - 0.26),
        new THREE.Vector3(1.7, 1.95, zOff)
      ]);
      var segMesh = new THREE.Mesh(new THREE.TubeGeometry(segCurve, 20, 0.32, 10, false), smallMat.clone());
      intestineGroup.add(segMesh);
      smallIntestineSegments.push(segMesh);
    }
    scene.add(intestineGroup);
  }

  function buildDressingAndPod() {
    var dressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    dressingMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 4.2), dressMat);
    dressingMesh.position.set(0, 4.15, -0.4);
    scene.add(dressingMesh);
    dressingMesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 3.2), new THREE.MeshBasicMaterial({ color: 0xef4444 })));

    podGroup = new THREE.Group();
    podGroup.add(new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.22, 0.36, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 })
    ));
    var podRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.32, 1.32, 0.1, 32),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    podRing.position.y = -0.17;
    podGroup.add(podRing);

    podLedMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    podLedMesh.position.set(0, 0.2, 0);
    podGroup.add(podLedMesh);

    contactRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 1.68, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    contactRingMesh.rotation.x = -Math.PI / 2;
    contactRingMesh.position.y = -0.18;
    podGroup.add(contactRingMesh);

    updatePodPlacementPosition();
    scene.add(podGroup);
  }

  function buildAcousticAndBleEffects() {
    waveRings = [];
    for (var i = 0; i < 4; i++) {
      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.56, 32),
        new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(2.25, 1.8, 1.4);
      ring.userData = { phase: i * 0.25 };
      scene.add(ring);
      waveRings.push(ring);
    }

    // Animated BLE wireless telemetry packets flying from RLQ Pod -> Bedside Tablet
    bleParticles = [];
    for (var b = 0; b < 5; b++) {
      var dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      dot.userData = { phase: b * 0.2 };
      scene.add(dot);
      bleParticles.push(dot);
    }
  }

  function updatePodPlacementPosition() {
    if (!podGroup) return;
    if (podPlacement === "dressing") {
      podGroup.position.set(0, 4.44, -0.4);
      podGroup.rotation.z = 0;
    } else {
      podGroup.position.set(2.35, 3.8, 1.4);
      podGroup.rotation.z = -0.32;
    }
  }

  function updateSimulationSync() {
    var app = window.Peristal.App;
    var score = app && app.getCurrentScoreData ? app.getCurrentScoreData() : null;
    var dev = app && app.getDevice ? app.getDevice() : null;
    var settings = app && app.getSettings ? app.getSettings() : null;

    var contact = settings ? settings.contactQuality : 95;
    var burstRate = score ? score.burstRate : 6;
    var isListening = dev && dev.state.currentState === "LISTENING";
    var isConnected = dev ? dev.state.isConnected : true;
    var isContactLoss = contact < 40 || podPlacement === "dressing";

    // Gentle 0.25 Hz breathing chest motion
    var breathScale = 1.0 + 0.025 * Math.sin(clock * 0.55);
    if (torsoMesh) torsoMesh.scale.set(1.16, 1.0, 0.56 * breathScale);

    // Subtle 1.2 Hz cardiac pulse
    if (heartPulseMesh) {
      var hb = 0.85 + 0.35 * Math.pow(Math.max(0, Math.sin(clock * 2.5)), 4);
      heartPulseMesh.scale.set(hb, hb, hb);
    }

    // Intestinal peristalsis
    var motilitySpeed = Math.max(0.2, Math.min(2.5, burstRate / 3.0));
    for (var i = 0; i < smallIntestineSegments.length; i++) {
      var seg = smallIntestineSegments[i];
      var wave = Math.sin(clock * motilitySpeed + i * 0.9);
      var scale = 1.0 + 0.09 * wave * (burstRate > 0.5 ? 1 : 0.2);
      seg.scale.set(1, scale, scale);
      seg.material.emissive.setHex(wave > 0.65 && burstRate > 1 ? 0x14b8a6 : 0x042f2e);
    }

    // Acoustic propagation waves
    var showWaves = (currentViewMode === "acoustic" || currentViewMode === "transparent") && burstRate > 0.2;
    for (var w = 0; w < waveRings.length; w++) {
      var r = waveRings[w];
      if (!showWaves) { r.material.opacity = 0; continue; }
      var p = (clock * 0.35 * motilitySpeed + r.userData.phase) % 1.0;
      r.position.y = 1.7 + p * 2.2;
      var sc = 0.55 + p * 1.75;
      r.scale.set(sc, sc, 1);
      r.material.opacity = (1.0 - p) * 0.65;
      r.material.color.setHex(isContactLoss ? 0xf59e0b : 0x2dd4bf);
    }

    // BLE telemetry arc from pod to bedside tablet
    for (var b = 0; b < bleParticles.length; b++) {
      var bp = bleParticles[b];
      if (!isConnected) { bp.visible = false; continue; }
      bp.visible = true;
      var t = (clock * 0.28 + bp.userData.phase) % 1.0;
      var start = podGroup ? podGroup.position : { x: 2.35, y: 3.8, z: 1.4 };
      bp.position.x = start.x + (11.7 - start.x) * t;
      bp.position.z = start.z + (-1.5 - start.z) * t;
      bp.position.y = start.y + (8.6 - start.y) * t + Math.sin(t * Math.PI) * 2.5;
      bp.material.opacity = Math.sin(t * Math.PI) * 0.9;
    }

    if (podLedMesh) {
      if (dev && dev.state.batteryPct <= 20) podLedMesh.material.color.setHex(0xf59e0b);
      else if (isListening) podLedMesh.material.color.setHex(0x10b981);
      else podLedMesh.material.color.setHex(0x334155);
    }
    if (contactRingMesh) {
      contactRingMesh.material.color.setHex(isContactLoss ? 0xef4444 : 0x10b981);
      contactRingMesh.material.opacity = 0.45 + 0.35 * Math.sin(clock * 2.5);
    }
  }

  function setViewMode(mode) {
    currentViewMode = mode;
    if (!torsoMesh || !intestineGroup) return;

    if (mode === "external") {
      torsoMesh.material.opacity = 0.97;
      torsoMesh.material.depthWrite = true;
      intestineGroup.visible = false;
      if (ribGroup) ribGroup.visible = false;
    } else if (mode === "anatomical") {
      torsoMesh.material.opacity = 0.14;
      torsoMesh.material.depthWrite = false;
      intestineGroup.visible = true;
      if (ribGroup) ribGroup.visible = true;
    } else if (mode === "transparent") {
      torsoMesh.material.opacity = 0.34;
      torsoMesh.material.depthWrite = false;
      intestineGroup.visible = true;
      if (ribGroup) ribGroup.visible = true;
    } else if (mode === "acoustic") {
      torsoMesh.material.opacity = 0.24;
      torsoMesh.material.depthWrite = false;
      intestineGroup.visible = true;
      if (ribGroup) ribGroup.visible = true;
    }
  }

  function setCameraPreset(preset) {
    if (!window.THREE) return;
    if (preset === "abdomen") {
      targetCamPos = new THREE.Vector3(7, 13, 10);
      targetLookAt = new THREE.Vector3(1.0, 2.5, 0.5);
    } else if (preset === "top") {
      targetCamPos = new THREE.Vector3(0, 34, 1);
      targetLookAt = new THREE.Vector3(0, 1.8, 0.5);
    } else {
      targetCamPos = new THREE.Vector3(16, 22, 23);
      targetLookAt = new THREE.Vector3(0, 1.8, 0.5);
    }
  }

  function setPodPlacement(location) {
    podPlacement = location === "dressing" ? "dressing" : "rlq";
    updatePodPlacementPosition();
  }

  function renderFallback(containerEl) {
    containerEl.innerHTML = '<div class="p-4 text-center space-y-2">' +
      '<div class="text-xs text-amber-400">WebGL unavailable — Illustrative 2D Patient Schematic</div>' +
      '<svg viewBox="0 0 420 220" class="w-full h-64 mx-auto bg-slate-950 rounded-lg border border-slate-800">' +
      '<rect x="30" y="30" width="360" height="160" rx="14" fill="#1e293b" stroke="#334155"/>' +
      '<circle cx="95" cy="110" r="24" fill="#f1c296"/>' +
      '<rect x="125" y="70" width="140" height="80" rx="20" fill="#f1c296" fill-opacity="0.4" stroke="#38bdf8"/>' +
      '<rect x="175" y="80" width="40" height="60" rx="4" fill="#f8fafc" stroke="#94a3b8"/>' +
      '<circle cx="225" cy="128" r="14" fill="#0f766e" stroke="#10b981" stroke-width="2.5"/>' +
      '</svg></div>';
  }

  function resize() {
    if (!activeContainer || !renderer || !camera) return;
    var w = activeContainer.clientWidth;
    var h = activeContainer.clientHeight;
    if (w > 0 && h > 0) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
  }
  window.addEventListener("resize", resize);

  function dispose() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    if (renderer) { try { renderer.dispose(); } catch (e) {} renderer = null; }
    if (controls) { try { controls.dispose(); } catch (e) {} controls = null; }
    isInitialized = false;
  }

  window.Peristal.Patient3D = {
    init: initPatient3D,
    resize: resize,
    setViewMode: setViewMode,
    setCameraPreset: setCameraPreset,
    setPodPlacement: setPodPlacement,
    dispose: dispose,
    isInitialized: function() { return isInitialized; }
  };
})();
