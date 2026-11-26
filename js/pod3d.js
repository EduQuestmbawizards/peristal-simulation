/**
 * Peristal Virtual Prototype - 3D Pod Visualizer & 2D Abdomen Placement
 * Renders 40mm x 9mm wearable abdominal acoustic pod using Three.js (or SVG fallback).
 * Supports Assembled, Exploded, Transparent Shell, Cross-Section, and On-Patient views.
 */

window.Peristal = window.Peristal || {};

(function() {
  var LAYERS = [
    {
      id: "top_shell",
      name: "Top Shell (40 mm × 9 mm Envelope)",
      desc: "Proposed medical-grade polycarbonate housing sealing internal electronics. Unconfirmed architecture: sealed disposable vs. rechargeable enclosure.",
      color: 0x1e293b,
      radius: 20,
      height: 2.2,
      yAssembled: 3.4,
      yExploded: 21,
      yPatient: 4.4
    },
    {
      id: "led",
      name: "Status LED Indicator",
      desc: "Low-power optical indicator: green during active 2-min listening window, amber on low battery, dark during sleep.",
      color: 0x10b981,
      radius: 1.8,
      height: 0.7,
      yAssembled: 4.4,
      yExploded: 25,
      yPatient: 5.4
    },
    {
      id: "pcb",
      name: "Electronics Board & Wireless BLE SoC",
      desc: "Low-power MCU, analog front-end, 12-bit ADC (8 kHz), 24h flash buffer, and 2.4 GHz Bluetooth Low Energy radio + PCB antenna.",
      color: 0x0f766e,
      radius: 17.5,
      height: 1.0,
      yAssembled: 1.8,
      yExploded: 14,
      yPatient: 2.8
    },
    {
      id: "battery",
      name: "Power Cell (Architecture Unconfirmed)",
      desc: "225 mAh reference cell. Option A: Disposable CR2032-class coin cell (~15d). Option B: Rechargeable LiPo with charging tray.",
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
      desc: "Converts simulated abdominal-wall vibration into an electrical-equivalent waveform (200-1000 Hz proposed simulation band).",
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
      desc: "Thin impedance-matching elastomer membrane protecting the piezo disc while transmitting abdominal vibrations.",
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
      desc: "Biocompatible skin-contact hydrogel ring maintaining acoustic coupling beside the surgical dressing.",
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
      desc: "Flexible outer silicone perimeter protecting the acoustic coupling boundary from hospital wash and movement.",
      color: 0x334155,
      radius: 21,
      height: 1.4,
      yAssembled: -3.1,
      yExploded: -16.5,
      yPatient: -2.1
    }
  ];

  var scene, camera, renderer, controls, animId;
  var meshMap = {};
  var targetYMap = {};
  var targetCamPos = { x: 38, y: 28, z: 48 };
  var currentMode = "device"; // 'device', 'exploded', 'transparent', 'cross_section', 'patient'
  var patientMesh = null;
  var isThreeAvailable = false;
  var onLayerSelected = null;

  function init3DPod(containerEl, onSelectCallback) {
    onLayerSelected = onSelectCallback;
    if (!containerEl) return;
    dispose();

    if (!window.THREE || !window.THREE.WebGLRenderer) {
      renderSvgFallback(containerEl);
      return;
    }

    try {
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
        var intersects = raycaster.intersectObjects(scene.children);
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
      var geom = new THREE.CylinderGeometry(l.radius, l.radius, l.height, 48, 1, false, 0, thetaLen);
      var mat = new THREE.MeshStandardMaterial({
        color: l.color,
        roughness: 0.35,
        metalness: l.id === "battery" ? 0.8 : (l.id === "piezo" ? 0.6 : 0.2),
        transparent: l.id === "adhesive" || currentMode === "transparent",
        opacity: l.id === "adhesive" ? 0.72 : 1.0,
        side: cutaway ? THREE.DoubleSide : THREE.FrontSide
      });
      var mesh = new THREE.Mesh(geom, mat);
      mesh.userData = l;
      mesh.position.y = l.yAssembled;
      targetYMap[l.id] = l.yAssembled;
      scene.add(mesh);
      meshMap[l.id] = mesh;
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
      var mesh = meshMap[l.id];
      if (!mesh) continue;

      var tY = l.yAssembled;
      if (mode === "exploded") tY = l.yExploded;
      if (mode === "patient") tY = l.yPatient;
      targetYMap[l.id] = tY;

      if (l.id === "top_shell" || l.id === "skirt") {
        mesh.material.transparent = (mode === "transparent");
        mesh.material.opacity = (mode === "transparent") ? 0.26 : 1.0;
        mesh.material.depthWrite = (mode !== "transparent");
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
      var l = LAYERS[i], mesh = meshMap[l.id];
      if (mesh) mesh.material.emissive.setHex(l.id === layerId ? 0x14b8a6 : 0x000000);
    }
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
      item.addEventListener("click", function() {
        var lid = this.getAttribute("data-id");
        for (var f = 0; f < LAYERS.length; f++) {
          if (LAYERS[f].id === lid && onLayerSelected) { onLayerSelected(LAYERS[f]); break; }
        }
      });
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

  function dispose() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    if (renderer) { try { renderer.dispose(); } catch (e) {} renderer = null; }
    if (controls) { try { controls.dispose(); } catch (e) {} controls = null; }
  }

  window.Peristal.Pod3D = {
    LAYERS: LAYERS,
    init3DPod: init3DPod,
    setViewMode: setViewMode,
    highlightLayer: highlightLayer,
    initPlacementTool: initPlacementTool,
    dispose: dispose
  };
})();
