/**
 * Peristal Virtual Prototype - 3D Pod Visualizer & 2D Abdomen Placement
 * Detailed 40mm x 9mm wearable abdominal acoustic pod using Three.js (or SVG fallback).
 * Supports Assembled, Exploded, Transparent Shell, Cross-Section, and On-Patient views.
 */

window.Peristal = window.Peristal || {};

(function() {
  var LAYERS = [
    {
      id: "top_shell",
      name: "Top Shell (40 mm × 9 mm Envelope)",
      material: "Medical-grade Polycarbonate (IPX5 conceptual)",
      dimensions: "40.0 mm Ø × 2.4 mm dome",
      signalRole: "Mechanical protection & splash-resistant enclosure",
      desc: "Beveled sealed disposable housing protecting internal electronics for single-patient postoperative use.",
      color: 0x1e293b,
      radius: 20,
      height: 2.2,
      yAssembled: 3.4,
      yExploded: 22,
      yPatient: 4.4
    },
    {
      id: "led",
      name: "Status LED & Light Pipe",
      material: "Diffused optical PMMA + Low-current SMD LED",
      dimensions: "3.2 mm Ø optical window",
      signalRole: "Bedside visual state indicator (Listening / Low Bat / Sleep)",
      desc: "Green during active 2-min listening window, amber on low battery (≤20%), dark during 8-min sleep.",
      color: 0x10b981,
      radius: 1.8,
      height: 0.7,
      yAssembled: 4.5,
      yExploded: 26.5,
      yPatient: 5.5
    },
    {
      id: "pcb",
      name: "Electronics Board (MCU + ADC + BLE SoC)",
      material: "4-Layer FR4 PCB + QFN BLE SoC + 2.4 GHz Chip/Trace Antenna",
      dimensions: "35.0 mm Ø × 1.0 mm",
      signalRole: "Analog front-end (+20 dB), 12-bit 8 kHz ADC, 200-1000 Hz DSP & BLE TX",
      desc: "Houses the analog pre-amp, 12-bit ADC, 24-hour flash ring buffer, and Bluetooth Low Energy radio.",
      color: 0x0f766e,
      radius: 17.5,
      height: 1.0,
      yAssembled: 1.8,
      yExploded: 14.5,
      yPatient: 2.8
    },
    {
      id: "battery",
      name: "Disposable Coin Cell (CR2032-class)",
      material: "3V Lithium Primary Coin Cell + Gold-plated retaining clip",
      dimensions: "20.0 mm Ø × 3.2 mm (225 mAh ref.)",
      signalRole: "Powers 20% duty cycle (~0.05 mA sleep / 2.8 mA listen / 5.3 mA BLE TX)",
      desc: "Single-use disposable CR2032-class cell (~15 days at 20% duty cycle) — eliminates ward recharging and cross-contamination risk.",
      color: 0x94a3b8,
      radius: 10,
      height: 2.6,
      yAssembled: 0.0,
      yExploded: 7.5,
      yPatient: 1.0
    },
    {
      id: "piezo",
      name: "Piezo Contact Acoustic Sensor",
      material: "Brass diaphragm + PZT Piezoceramic disc + shielded leads",
      dimensions: "27.0 mm Ø × 0.6 mm",
      signalRole: "Transduces abdominal-wall vibrations into electrical waveform",
      desc: "Passive piezoelectric transducer capturing simulated 200-1000 Hz peristaltic acoustic bursts without emitting energy.",
      color: 0xd97706,
      radius: 13.5,
      height: 0.8,
      yAssembled: -1.6,
      yExploded: 1.0,
      yPatient: -0.6
    },
    {
      id: "membrane",
      name: "Acoustic Coupling Membrane",
      material: "Medical-grade acoustic elastomer",
      dimensions: "31.0 mm Ø × 0.4 mm",
      signalRole: "Impedance matching & moisture barrier under piezo disc",
      desc: "Thin flexible membrane protecting the piezo ceramic while efficiently transferring skin vibrations.",
      color: 0x64748b,
      radius: 15.5,
      height: 0.4,
      yAssembled: -2.3,
      yExploded: -4.5,
      yPatient: -1.3
    },
    {
      id: "adhesive",
      name: "Hydrogel Adhesive Ring",
      material: "Biocompatible skin-safe hydrogel + release peel-tab",
      dimensions: "38.0 mm OD / 26.0 mm ID × 1.0 mm",
      signalRole: "Maintains shear-stable skin contact (≥60% valid coupling)",
      desc: "Hollow annular adhesive ring securing the pod beside the surgical dressing without blocking the center acoustic window.",
      color: 0x38bdf8,
      radius: 19,
      height: 1.0,
      yAssembled: -3.0,
      yExploded: -10.5,
      yPatient: -2.0
    },
    {
      id: "skirt",
      name: "Silicone Sealing Skirt",
      material: "Soft Shore-30A Medical Silicone",
      dimensions: "42.0 mm OD × 1.4 mm flange",
      signalRole: "Perimeter acoustic seal & patient comfort cushion",
      desc: "Flexible outer skirt shielding the acoustic coupling boundary from bedsheet friction and hospital wash.",
      color: 0x334155,
      radius: 21,
      height: 1.4,
      yAssembled: -3.1,
      yExploded: -16.5,
      yPatient: -2.1
    }
  ];

  var scene, camera, renderer, controls, animId, activeContainer = null;
  var meshMap = {};
  var targetYMap = {};
  var currentMode = "device";
  var patientMesh = null;
  var isThreeAvailable = false;
  var onLayerSelected = null;

  function tagGroup(group, layer) {
    group.userData = layer;
    group.traverse(function(child) {
      if (child.isMesh) child.userData = layer;
    });
  }

  function init3DPod(containerEl, onSelectCallback) {
    onLayerSelected = onSelectCallback;
    if (!containerEl) return;
    dispose();

    if (!window.THREE || !window.THREE.WebGLRenderer) {
      renderSvgFallback(containerEl);
      return;
    }

    try {
      activeContainer = containerEl;
      isThreeAvailable = true;
      var w = containerEl.clientWidth || 500;
      var h = containerEl.clientHeight || 350;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x090d16);

      camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 1000);
      camera.position.set(38, 28, 48);

      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      containerEl.innerHTML = "";
      containerEl.appendChild(renderer.domElement);

      if (window.THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.maxDistance = 120;
        controls.minDistance = 20;
      }

      scene.add(new THREE.AmbientLight(0xffffff, 0.72));
      var dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
      dirLight.position.set(40, 60, 40);
      scene.add(dirLight);
      var pointLight = new THREE.PointLight(0x2dd4bf, 0.65, 100);
      pointLight.position.set(-30, 20, -30);
      scene.add(pointLight);

      buildLayers(false);

      var skinGeom = new THREE.PlaneGeometry(80, 80, 24, 24);
      var skinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, wireframe: true });
      patientMesh = new THREE.Mesh(skinGeom, skinMat);
      patientMesh.rotation.x = -Math.PI / 2;
      patientMesh.position.y = -4.0;
      patientMesh.visible = false;
      scene.add(patientMesh);

      var raycaster = new THREE.Raycaster();
      var mouse = new THREE.Vector2();
      renderer.domElement.addEventListener("click", function(event) {
        var rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);
        var intersects = raycaster.intersectObjects(scene.children, true);
        for (var j = 0; j < intersects.length; j++) {
          var obj = intersects[j].object;
          if (obj.userData && obj.userData.id) {
            if (onLayerSelected) onLayerSelected(obj.userData);
            highlightLayer(obj.userData.id);
            break;
          }
        }
      });

      function animate() {
        animId = requestAnimationFrame(animate);
        for (var k = 0; k < LAYERS.length; k++) {
          var id = LAYERS[k].id;
          var m = meshMap[id];
          if (m && targetYMap[id] !== undefined) {
            m.position.y += (targetYMap[id] - m.position.y) * 0.14;
          }
        }
        if (controls) controls.update();
        renderer.render(scene, camera);
      }
      animate();
    } catch (e) {
      console.warn("Three.js init failed, falling back to SVG:", e);
      renderSvgFallback(containerEl);
    }
  }

  function buildLayers(cutaway) {
    for (var key in meshMap) {
      if (meshMap[key]) scene.remove(meshMap[key]);
    }
    meshMap = {};
    var thetaLen = cutaway ? Math.PI * 1.35 : Math.PI * 2;

    for (var i = 0; i < LAYERS.length; i++) {
      var l = LAYERS[i];
      var grp = new THREE.Group();
      var baseMat = new THREE.MeshStandardMaterial({
        color: l.color,
        roughness: 0.35,
        metalness: l.id === "battery" ? 0.85 : (l.id === "piezo" ? 0.55 : 0.22),
        transparent: l.id === "adhesive" || currentMode === "transparent",
        opacity: l.id === "adhesive" ? 0.72 : 1.0,
        side: cutaway ? THREE.DoubleSide : THREE.FrontSide
      });

      if (l.id === "top_shell") {
        var dome = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 20, l.height, 48, 1, false, 0, thetaLen), baseMat);
        grp.add(dome);
        var accentRing = new THREE.Mesh(
          new THREE.TorusGeometry(15.5, 0.35, 10, 48, thetaLen),
          new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.3 })
        );
        accentRing.rotation.x = Math.PI / 2;
        accentRing.position.y = l.height / 2 + 0.05;
        grp.add(accentRing);
      } else if (l.id === "led") {
        var bezel = new THREE.Mesh(
          new THREE.CylinderGeometry(2.4, 2.6, 0.4, 24),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 })
        );
        grp.add(bezel);
        var ledDome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), baseMat);
        ledDome.scale.y = 0.55;
        ledDome.position.y = 0.2;
        grp.add(ledDome);
      } else if (l.id === "pcb") {
        var board = new THREE.Mesh(new THREE.CylinderGeometry(l.radius, l.radius, l.height, 48, 1, false, 0, thetaLen), baseMat);
        grp.add(board);
        // BLE SoC IC
        var bleIc = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.9, 6.5), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
        bleIc.position.set(-4, 0.9, -2);
        grp.add(bleIc);
        // 2.4 GHz Gold PCB Antenna trace
        var ant = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.25, 2.2), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }));
        ant.position.set(-11, 0.6, -2);
        grp.add(ant);
        // 12-bit ADC + Flash ICs
        var adcIc = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 4.2), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        adcIc.position.set(5, 0.8, 4);
        grp.add(adcIc);
        var flashIc = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.7, 3.6), new THREE.MeshStandardMaterial({ color: 0x334155 }));
        flashIc.position.set(5, 0.8, -4.5);
        grp.add(flashIc);
      } else if (l.id === "battery") {
        var cell = new THREE.Mesh(new THREE.CylinderGeometry(l.radius, l.radius, l.height, 36, 1, false, 0, thetaLen), baseMat);
        grp.add(cell);
        var clip = new THREE.Mesh(new THREE.BoxGeometry(22, 0.5, 4.5), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 }));
        clip.position.y = l.height / 2 + 0.2;
        grp.add(clip);
      } else if (l.id === "piezo") {
        var brass = new THREE.Mesh(new THREE.CylinderGeometry(l.radius, l.radius, 0.45, 48, 1, false, 0, thetaLen), baseMat);
        grp.add(brass);
        var pzt = new THREE.Mesh(
          new THREE.CylinderGeometry(9.2, 9.2, 0.5, 36, 1, false, 0, thetaLen),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        pzt.position.y = 0.28;
        grp.add(pzt);
      } else if (l.id === "adhesive") {
        // True hollow ring via Torus + flat rim
        var ringMesh = new THREE.Mesh(new THREE.TorusGeometry(15.5, 3.2, 12, 48, thetaLen), baseMat);
        ringMesh.rotation.x = Math.PI / 2;
        ringMesh.scale.z = 0.25;
        grp.add(ringMesh);
      } else {
        var cyl = new THREE.Mesh(new THREE.CylinderGeometry(l.radius, l.radius, l.height, 48, 1, false, 0, thetaLen), baseMat);
        grp.add(cyl);
      }

      grp.position.y = l.yAssembled;
      targetYMap[l.id] = l.yAssembled;
      tagGroup(grp, l);
      scene.add(grp);
      meshMap[l.id] = grp;
    }
  }

  function setViewMode(mode) {
    var prevCutaway = (currentMode === "cross_section");
    var nextCutaway = (mode === "cross_section");
    currentMode = mode;
    if (!isThreeAvailable) return;

    if (prevCutaway !== nextCutaway) {
      buildLayers(nextCutaway);
    }

    for (var i = 0; i < LAYERS.length; i++) {
      var l = LAYERS[i];
      var grp = meshMap[l.id];
      if (!grp) continue;

      var tY = l.yAssembled;
      if (mode === "exploded") tY = l.yExploded;
      if (mode === "patient") tY = l.yPatient;
      targetYMap[l.id] = tY;

      if (l.id === "top_shell" || l.id === "skirt") {
        grp.traverse(function(c) {
          if (c.isMesh && c.material) {
            c.material.transparent = (mode === "transparent");
            c.material.opacity = (mode === "transparent") ? 0.24 : 1.0;
            c.material.depthWrite = (mode !== "transparent");
          }
        });
      }
    }

    if (patientMesh) patientMesh.visible = (mode === "patient");

    if (camera) {
      if (mode === "exploded") camera.position.set(48, 16, 62);
      else if (mode === "cross_section") camera.position.set(34, 18, 38);
      else if (mode === "patient") camera.position.set(30, 35, 45);
      else camera.position.set(38, 26, 46);
      camera.lookAt(0, 0, 0);
    }
  }

  function highlightLayer(layerId) {
    if (!isThreeAvailable) return;
    for (var i = 0; i < LAYERS.length; i++) {
      var l = LAYERS[i], grp = meshMap[l.id];
      if (grp) {
        grp.traverse(function(c) {
          if (c.isMesh && c.material && c.material.emissive) {
            c.material.emissive.setHex(l.id === layerId ? 0x0f766e : 0x000000);
          }
        });
      }
    }
  }

  function selectLayerById(layerId) {
    highlightLayer(layerId);
    for (var i = 0; i < LAYERS.length; i++) {
      if (LAYERS[i].id === layerId) {
        if (onLayerSelected) onLayerSelected(LAYERS[i]);
        return LAYERS[i];
      }
    }
    return null;
  }

  function renderSvgFallback(containerEl) {
    var svg = '<div class="p-4 text-center">' +
      '<p class="text-xs text-amber-400 mb-2">3D WebGL fallback: Static Exploded Diagram</p>' +
      '<svg viewBox="0 0 400 340" class="w-full h-72 mx-auto">';
    for (var s = 0; s < LAYERS.length; s++) {
      var sl = LAYERS[s], y = 24 + s * 40, col = "#" + sl.color.toString(16).padStart(6, "0");
      svg += '<g class="cursor-pointer layer-item" data-id="' + sl.id + '">' +
        '<ellipse cx="200" cy="' + y + '" rx="145" ry="14" fill="' + col + '" stroke="#38bdf8" stroke-width="1.5" />' +
        '<text x="200" y="' + (y + 4) + '" fill="#ffffff" font-size="10" text-anchor="middle" font-family="sans-serif">' + sl.name + '</text>' +
        '</g>';
    }
    svg += '</svg></div>';
    containerEl.innerHTML = svg;
    containerEl.querySelectorAll(".layer-item").forEach(function(item) {
      item.addEventListener("click", function() { selectLayerById(this.getAttribute("data-id")); });
    });
  }

  function initPlacementTool(svgContainerEl, statusEl) {
    if (!svgContainerEl || !statusEl) return;
    var podState = { x: 290, y: 260, isDragging: false, startX: 0, startY: 0 };

    function updatePlacementStatus() {
      var inDressing = (podState.x >= 180 && podState.x <= 300 && podState.y >= 130 && podState.y <= 230);
      var inValid = (
        (podState.x >= 110 && podState.x <= 200 && podState.y >= 230 && podState.y <= 330) ||
        (podState.x >= 270 && podState.x <= 360 && podState.y >= 230 && podState.y <= 330) ||
        (podState.x >= 120 && podState.x <= 180 && podState.y >= 120 && podState.y <= 220) ||
        (podState.x >= 290 && podState.x <= 350 && podState.y >= 120 && podState.y <= 220)
      );

      var podElem = svgContainerEl.querySelector("#placement-pod");
      if (!podElem) return;
      podElem.setAttribute("transform", "translate(" + podState.x + "," + podState.y + ")");

      if (inDressing) {
        statusEl.innerHTML = '<div class="p-3 bg-red-950/80 border border-red-500 rounded text-red-200 text-xs font-semibold flex items-center gap-2">' +
          '<span>⚠️</span><span>Suboptimal placement: Acoustic pod placed OVER surgical dressing! Relocate to intact skin in RLQ.</span></div>';
        podElem.querySelector("circle").setAttribute("stroke", "#ef4444");
      } else if (inValid) {
        statusEl.innerHTML = '<div class="p-3 bg-emerald-950/80 border border-emerald-500 rounded text-emerald-200 text-xs font-semibold flex items-center gap-2">' +
          '<span>✓</span><span>Optimal placement: Pod positioned on intact abdominal wall with direct acoustic coupling.</span></div>';
        podElem.querySelector("circle").setAttribute("stroke", "#10b981");
      } else {
        statusEl.innerHTML = '<div class="p-3 bg-amber-950/80 border border-amber-500 rounded text-amber-200 text-xs font-semibold flex items-center gap-2">' +
          '<span>ℹ️</span><span>Reposition pod: Seat pod in the Right Lower Quadrant (RLQ) on intact skin beside the dressing.</span></div>';
        podElem.querySelector("circle").setAttribute("stroke", "#f59e0b");
      }
      if (window.Peristal.Patient3D && window.Peristal.Patient3D.isInitialized()) {
        window.Peristal.Patient3D.setPodPlacement(inDressing ? "dressing" : "rlq");
      }
    }

    var podNode = svgContainerEl.querySelector("#placement-pod");
    if (!podNode) return;

    podNode.addEventListener("pointerdown", function(e) {
      podState.isDragging = true;
      podNode.setPointerCapture(e.pointerId);
      podState.startX = e.clientX; podState.startY = e.clientY;
      e.preventDefault();
    });
    podNode.addEventListener("pointermove", function(e) {
      if (!podState.isDragging) return;
      var rect = svgContainerEl.getBoundingClientRect();
      podState.x = Math.max(50, Math.min(430, podState.x + (e.clientX - podState.startX) * (480 / rect.width)));
      podState.y = Math.max(50, Math.min(360, podState.y + (e.clientY - podState.startY) * (400 / rect.height)));
      podState.startX = e.clientX; podState.startY = e.clientY;
      updatePlacementStatus();
    });
    function endDrag(e) {
      if (podState.isDragging) {
        podState.isDragging = false;
        try { podNode.releasePointerCapture(e.pointerId); } catch (err) {}
        updatePlacementStatus();
      }
    }
    podNode.addEventListener("pointerup", endDrag);
    podNode.addEventListener("pointercancel", endDrag);
    updatePlacementStatus();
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
  }

  window.Peristal.Pod3D = {
    LAYERS: LAYERS,
    init3DPod: init3DPod,
    resize: resize,
    setViewMode: setViewMode,
    highlightLayer: highlightLayer,
    selectLayerById: selectLayerById,
    initPlacementTool: initPlacementTool,
    dispose: dispose
  };
})();
