/**
 * Peristal Virtual Prototype - 3D Virtual Human Patient Visualization
 * Illustrative anatomical visualization on a hospital bed using Three.js.
 * Synchronized with the synthetic acoustic simulation engine.
 * NOTE: Strictly illustrative; does not claim physiological accuracy.
 */

window.Peristal = window.Peristal || {};

(function() {
  var scene, camera, renderer, controls, animId;
  var torsoMesh, skinShell, bedGroup, intestineGroup, smallIntestineSegments = [];
  var dressingMesh, podGroup, podLedMesh, contactRingMesh;
  var waveRings = [];
  var currentViewMode = "transparent"; // 'external', 'anatomical', 'transparent', 'acoustic'
  var podPlacement = "rlq"; // 'rlq' (valid) or 'dressing' (invalid)
  var isInitialized = false;
  var clock = 0;

  /**
   * Initialize 3D Virtual Patient scene.
   */
  function initPatient3D(containerEl) {
    if (!containerEl) return;
    dispose();

    if (!window.THREE || !window.THREE.WebGLRenderer) {
      renderFallback(containerEl);
      return;
    }

    try {
      var w = containerEl.clientWidth || 640;
      var h = containerEl.clientHeight || 400;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x070b14);

      camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 500);
      camera.position.set(22, 24, 28);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      containerEl.innerHTML = "";
      containerEl.appendChild(renderer.domElement);

      if (window.THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.minDistance = 12;
        controls.maxDistance = 65;
        controls.target.set(0, 2, 0);
      }

      // Lighting
      scene.add(new THREE.AmbientLight(0xdbeafe, 0.65));
      var keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
      keyLight.position.set(18, 30, 20);
      scene.add(keyLight);
      var rimLight = new THREE.PointLight(0x14b8a6, 0.8, 60);
      rimLight.position.set(-15, 14, -10);
      scene.add(rimLight);

      buildHospitalBed();
      buildPatientTorso();
      buildStylizedIntestines();
      buildDressingAndPod();
      buildAcousticWaves();

      setViewMode(currentViewMode);
      isInitialized = true;

      function animate() {
        animId = requestAnimationFrame(animate);
        clock += 0.03;
        updateSimulationSync();
        if (controls) controls.update();
        renderer.render(scene, camera);
      }
      animate();
    } catch (e) {
      console.warn("Patient 3D WebGL init failed, using SVG fallback:", e);
      renderFallback(containerEl);
    }
  }

  function buildHospitalBed() {
    bedGroup = new THREE.Group();
    var frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
    var mattressMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    var sheetMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });

    var mattress = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 36), mattressMat);
    mattress.position.set(0, -1.2, 0);
    bedGroup.add(mattress);

    var frame = new THREE.Mesh(new THREE.BoxGeometry(23, 0.8, 37), frameMat);
    frame.position.set(0, -2.6, 0);
    bedGroup.add(frame);

    var pillow = new THREE.Mesh(new THREE.BoxGeometry(10, 1.4, 5), sheetMat);
    pillow.position.set(0, 0.4, -14);
    bedGroup.add(pillow);

    scene.add(bedGroup);
  }

  function buildPatientTorso() {
    // Stylized supine torso + shoulders + pelvis
    var skinMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.55,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    });
    var torsoGeom = new THREE.CylinderGeometry(6.8, 6.4, 22, 32);
    torsoGeom.scale(1.25, 1, 0.68);
    torsoMesh = new THREE.Mesh(torsoGeom, skinMat);
    torsoMesh.rotation.x = Math.PI / 2;
    torsoMesh.position.set(0, 2.2, 0);
    scene.add(torsoMesh);

    // Subtle wireframe anatomical contour
    var wireMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.14 });
    skinShell = new THREE.Mesh(torsoGeom, wireMat);
    skinShell.rotation.x = Math.PI / 2;
    skinShell.position.set(0, 2.2, 0);
    scene.add(skinShell);
  }

  function buildStylizedIntestines() {
    intestineGroup = new THREE.Group();
    smallIntestineSegments = [];

    // Large intestine frame (ascending, transverse, descending colon)
    var colonMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5, transparent: true, opacity: 0.85 });
    var colonPoints = [
      new THREE.Vector3(3.6, 2.0, 4.5),
      new THREE.Vector3(3.8, 2.4, -2.5),
      new THREE.Vector3(0, 2.6, -3.4),
      new THREE.Vector3(-3.8, 2.4, -2.5),
      new THREE.Vector3(-3.6, 2.0, 4.5),
      new THREE.Vector3(-1.2, 1.8, 6.2)
    ];
    var colonCurve = new THREE.CatmullRomCurve3(colonPoints);
    var colonMesh = new THREE.Mesh(new THREE.TubeGeometry(colonCurve, 48, 0.72, 12, false), colonMat);
    intestineGroup.add(colonMesh);

    // Stylized coiled small intestine segments for peristaltic animation
    var smallMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.45, emissive: 0x042f2e });
    for (var i = 0; i < 6; i++) {
      var zOff = -1.5 + i * 1.1;
      var segCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.4, 2.1, zOff),
        new THREE.Vector3(-0.8, 2.5, zOff + 0.35),
        new THREE.Vector3(0.8, 2.1, zOff - 0.35),
        new THREE.Vector3(2.4, 2.4, zOff)
      ]);
      var segMesh = new THREE.Mesh(new THREE.TubeGeometry(segCurve, 20, 0.44, 10, false), smallMat.clone());
      intestineGroup.add(segMesh);
      smallIntestineSegments.push(segMesh);
    }

    scene.add(intestineGroup);
  }

  function buildDressingAndPod() {
    // Midline surgical dressing
    var dressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    dressingMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 6.2), dressMat);
    dressingMesh.position.set(0, 6.65, 0.5);
    scene.add(dressingMesh);

    // Incision marker line on dressing
    var lineMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.28, 4.8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    dressingMesh.add(lineMesh);

    // Peristal wearable pod (stylized 40mm x 9mm scale on abdomen)
    podGroup = new THREE.Group();
    var podBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.65, 0.45, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 })
    );
    podGroup.add(podBody);

    var podRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
    );
    podRing.position.y = -0.22;
    podGroup.add(podRing);

    podLedMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    podLedMesh.position.set(0, 0.24, 0);
    podGroup.add(podLedMesh);

    // Skin-to-sensor contact visualization ring
    contactRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.2, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    contactRingMesh.rotation.x = -Math.PI / 2;
    contactRingMesh.position.y = -0.24;
    podGroup.add(contactRingMesh);

    updatePodPlacementPosition();
    scene.add(podGroup);
  }

  function buildAcousticWaves() {
    waveRings = [];
    for (var i = 0; i < 4; i++) {
      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.7, 32),
        new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(2.8, 2.5, 2.8);
      ring.userData = { phase: i * 0.25 };
      scene.add(ring);
      waveRings.push(ring);
    }
  }

  function updatePodPlacementPosition() {
    if (!podGroup) return;
    if (podPlacement === "dressing") {
      podGroup.position.set(0, 7.05, 0.5);
      podGroup.rotation.z = 0;
    } else {
      // Right Lower Quadrant (RLQ) beside surgical dressing
      podGroup.position.set(3.2, 6.05, 2.8);
      podGroup.rotation.z = -0.35;
    }
  }

  /**
   * Synchronize 3D patient animations with live window.Peristal.App simulation state.
   */
  function updateSimulationSync() {
    var app = window.Peristal.App;
    var score = app && app.getCurrentScoreData ? app.getCurrentScoreData() : null;
    var dev = app && app.getDevice ? app.getDevice() : null;
    var settings = app && app.getSettings ? app.getSettings() : null;

    var contact = settings ? settings.contactQuality : 95;
    var burstRate = score ? score.burstRate : 6;
    var isListening = dev && dev.state.currentState === "LISTENING";
    var isContactLoss = contact < 40 || podPlacement === "dressing";

    // 1. Peristaltic contraction wave speed proportional to simulated burst rate
    var motilitySpeed = Math.max(0.2, Math.min(2.5, burstRate / 3.0));
    for (var i = 0; i < smallIntestineSegments.length; i++) {
      var seg = smallIntestineSegments[i];
      var wave = Math.sin(clock * motilitySpeed + i * 0.9);
      var scale = 1.0 + 0.09 * wave * (burstRate > 0.5 ? 1 : 0.2);
      seg.scale.set(1, scale, scale);
      seg.material.emissive.setHex(wave > 0.65 && burstRate > 1 ? 0x14b8a6 : 0x042f2e);
    }

    // 2. Acoustic propagation rings rising from intestines -> skin -> pod
    var showWaves = (currentViewMode === "acoustic" || currentViewMode === "transparent") && burstRate > 0.2;
    for (var w = 0; w < waveRings.length; w++) {
      var r = waveRings[w];
      if (!showWaves) {
        r.material.opacity = 0;
        continue;
      }
      var p = (clock * 0.35 * motilitySpeed + r.userData.phase) % 1.0;
      r.position.y = 2.4 + p * 3.6;
      var sc = 0.6 + p * 2.2;
      r.scale.set(sc, sc, 1);
      r.material.opacity = (1.0 - p) * 0.65;
      r.material.color.setHex(isContactLoss ? 0xf59e0b : 0x2dd4bf);
    }

    // 3. Sensor LED & skin contact ring color
    if (podLedMesh) {
      if (dev && dev.state.batteryPct <= 20) {
        podLedMesh.material.color.setHex(0xf59e0b);
      } else if (isListening) {
        podLedMesh.material.color.setHex(0x10b981);
      } else {
        podLedMesh.material.color.setHex(0x334155);
      }
    }
    if (contactRingMesh) {
      contactRingMesh.material.color.setHex(isContactLoss ? 0xef4444 : 0x10b981);
      contactRingMesh.material.opacity = 0.45 + 0.35 * Math.sin(clock * 2.5);
    }
  }

  function setViewMode(mode) {
    currentViewMode = mode;
    if (!torsoMesh || !intestineGroup || !skinShell) return;

    if (mode === "external") {
      torsoMesh.material.opacity = 0.95;
      torsoMesh.material.depthWrite = true;
      skinShell.visible = false;
      intestineGroup.visible = false;
    } else if (mode === "anatomical") {
      torsoMesh.material.opacity = 0.12;
      torsoMesh.material.depthWrite = false;
      skinShell.visible = true;
      intestineGroup.visible = true;
    } else if (mode === "transparent") {
      torsoMesh.material.opacity = 0.35;
      torsoMesh.material.depthWrite = false;
      skinShell.visible = true;
      intestineGroup.visible = true;
    } else if (mode === "acoustic") {
      torsoMesh.material.opacity = 0.22;
      torsoMesh.material.depthWrite = false;
      skinShell.visible = true;
      intestineGroup.visible = true;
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
      '<ellipse cx="210" cy="110" rx="110" ry="60" fill="#0f172a" stroke="#38bdf8" stroke-dasharray="4,4"/>' +
      '<rect x="190" y="65" width="40" height="85" rx="4" fill="#f8fafc" stroke="#94a3b8"/>' +
      '<line x1="210" y1="72" x2="210" y2="143" stroke="#ef4444" stroke-width="2"/>' +
      '<circle cx="265" cy="130" r="16" fill="#0f766e" stroke="#10b981" stroke-width="2.5"/>' +
      '<text x="265" y="158" fill="#2dd4bf" font-size="10" text-anchor="middle">Peristal Pod (RLQ)</text>' +
      '</svg></div>';
  }

  function dispose() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    if (renderer) {
      try { renderer.dispose(); } catch (e) {}
      renderer = null;
    }
    if (controls) {
      try { controls.dispose(); } catch (e) {}
      controls = null;
    }
    isInitialized = false;
  }

  window.Peristal.Patient3D = {
    init: initPatient3D,
    setViewMode: setViewMode,
    setPodPlacement: setPodPlacement,
    dispose: dispose,
    isInitialized: function() { return isInitialized; }
  };
})();
