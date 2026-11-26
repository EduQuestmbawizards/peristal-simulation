/**
 * Peristal Virtual Prototype - 3D Pod Visualizer & 2D Abdomen Placement
 * Renders 40mm x 9mm wearable abdominal acoustic pod using Three.js (or SVG fallback).
 * Provides interactive exploded view, layer inspection, and 2D touch-draggable placement.
 */

window.Peristal = window.Peristal || {};

(function() {
  var LAYERS = [
    {
      id: "top_shell",
      name: "Top Shell",
      desc: "Protective medical-grade polycarbonate housing sealing internal electronics against fluid ingress.",
      color: 0x1e293b,
      radius: 20,
      height: 2.5,
      yAssembled: 3.5,
      yExploded: 18,
      yPatient: 4.5
    },
    {
      id: "pcb",
      name: "Electronics Board (PCB)",
      desc: "Low-power microcontroller, 12-bit ADC, virtual BLE radio SoC, and 24h local flash memory buffer.",
      color: 0x0f766e,
      radius: 18,
      height: 1.0,
      yAssembled: 1.8,
      yExploded: 11,
      yPatient: 2.8
    },
    {
      id: "battery",
      name: "Coin Cell Battery",
      desc: "225 mAh CR2032-class reference cell delivering ~15 days of 20% duty-cycled acoustic monitoring.",
      color: 0x94a3b8,
      radius: 10,
      height: 2.8,
      yAssembled: -0.2,
      yExploded: 4.5,
      yPatient: 0.8
    },
    {
      id: "piezo",
      name: "Piezo Contact Acoustic Sensor",
      desc: "Converts simulated abdominal-wall vibration into an electrical-equivalent waveform (200-1000 Hz proposed band).",
      color: 0xd97706,
      radius: 14,
      height: 0.8,
      yAssembled: -2.0,
      yExploded: -2.0,
      yPatient: -1.0
    },
    {
      id: "adhesive",
      name: "Adhesive Hydrogel Ring",
      desc: "Biocompatible medical adhesive ring ensuring consistent acoustic contact and shear stability on skin.",
      color: 0x38bdf8,
      radius: 19,
      height: 1.2,
      yAssembled: -3.0,
      yExploded: -8.5,
      yPatient: -2.0
    },
    {
      id: "skirt",
      name: "Silicone Sealing Skirt",
      desc: "Flexible outer silicone perimeter protecting the acoustic coupling boundary from hospital wash and movement.",
      color: 0x334155,
      radius: 21,
      height: 1.5,
      yAssembled: -3.2,
      yExploded: -15,
      yPatient: -2.2
    }
  ];

  var scene, camera, renderer, controls;
  var meshMap = {};
  var currentMode = "device"; // 'device', 'exploded', 'patient'
  var patientMesh = null;
  var isThreeAvailable = false;
  var onLayerSelected = null;

  /**
   * Initialize 3D Pod scene or fall back to SVG diagram.
   */
  function init3DPod(containerEl, onSelectCallback) {
    onLayerSelected = onSelectCallback;
    if (!containerEl) return;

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

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(window.devicePixelRatio || 1);
      containerEl.innerHTML = "";
      containerEl.appendChild(renderer.domElement);

      if (window.THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.maxDistance = 120;
        controls.minDistance = 20;
      }

      // Lights
      var ambient = new THREE.AmbientLight(0xffffff, 0.7);
      scene.add(ambient);
      var dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
      dirLight.position.set(40, 60, 40);
      scene.add(dirLight);
      var pointLight = new THREE.PointLight(0x2dd4bf, 0.6, 100);
      pointLight.position.set(-30, 20, -30);
      scene.add(pointLight);

      // Create layers
      meshMap = {};
      for (var i = 0; i < LAYERS.length; i++) {
        var l = LAYERS[i];
        var geom = new THREE.CylinderGeometry(l.radius, l.radius, l.height, 48);
        var mat = new THREE.MeshStandardMaterial({
          color: l.color,
          roughness: 0.35,
          metalness: l.id === "battery" ? 0.8 : (l.id === "piezo" ? 0.6 : 0.2),
          transparent: l.id === "adhesive",
          opacity: l.id === "adhesive" ? 0.7 : 1.0
        });
        var mesh = new THREE.Mesh(geom, mat);
        mesh.userData = l;
        mesh.position.y = l.yAssembled;
        scene.add(mesh);
        meshMap[l.id] = mesh;
      }

      // Stylized abdomen surface mesh (hidden initially)
      var skinGeom = new THREE.PlaneGeometry(80, 80, 24, 24);
      var skinMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.8,
        wireframe: true
      });
      patientMesh = new THREE.Mesh(skinGeom, skinMat);
      patientMesh.rotation.x = -Math.PI / 2;
      patientMesh.position.y = -4.0;
      patientMesh.visible = false;
      scene.add(patientMesh);

      // Raycaster click handler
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

      // Animation loop
      function animate() {
        requestAnimationFrame(animate);
        if (controls) controls.update();
        renderer.render(scene, camera);
      }
      animate();

    } catch (e) {
      console.warn("Three.js init failed, falling back to SVG:", e);
      renderSvgFallback(containerEl);
    }
  }

  /**
   * Set 3D View mode: 'device', 'exploded', 'patient'.
   */
  function setViewMode(mode) {
    currentMode = mode;
    if (!isThreeAvailable) return;

    for (var i = 0; i < LAYERS.length; i++) {
      var l = LAYERS[i];
      var mesh = meshMap[l.id];
      if (!mesh) continue;

      var targetY = l.yAssembled;
      if (mode === "exploded") targetY = l.yExploded;
      if (mode === "patient") targetY = l.yPatient;

      mesh.position.y = targetY;
    }

    if (patientMesh) {
      patientMesh.visible = (mode === "patient");
    }

    if (camera) {
      if (mode === "exploded") {
        camera.position.set(45, 15, 60);
      } else if (mode === "patient") {
        camera.position.set(30, 35, 45);
      } else {
        camera.position.set(35, 25, 45);
      }
      camera.lookAt(0, 0, 0);
    }
  }

  /**
   * Highlight selected layer.
   */
  function highlightLayer(layerId) {
    if (!isThreeAvailable) return;
    for (var i = 0; i < LAYERS.length; i++) {
      var l = LAYERS[i];
      var mesh = meshMap[l.id];
      if (mesh) {
        mesh.material.emissive.setHex(l.id === layerId ? 0x14b8a6 : 0x000000);
      }
    }
  }

  /**
   * Static SVG exploded diagram fallback if WebGL/Three is unavailable.
   */
  function renderSvgFallback(containerEl) {
    var svg = '<div class="p-4 text-center">' +
      '<p class="text-xs text-amber-400 mb-2">3D WebGL fallback: Static Exploded Diagram</p>' +
      '<svg viewBox="0 0 400 320" class="w-full h-64 mx-auto">';

    var svgLayers = [
      { id: "top_shell", name: "Top Shell (Polycarbonate)", y: 30, color: "#334155" },
      { id: "pcb", name: "Electronics Board (Microcontroller + ADC + BLE)", y: 80, color: "#0f766e" },
      { id: "battery", name: "Coin Cell Battery (225 mAh)", y: 130, color: "#94a3b8" },
      { id: "piezo", name: "Piezo Acoustic Sensor (200-1000 Hz)", y: 180, color: "#d97706" },
      { id: "adhesive", name: "Medical Hydrogel Adhesive Ring", y: 230, color: "#0284c7" },
      { id: "skirt", name: "Silicone Sealing Skirt", y: 280, color: "#1e293b" }
    ];

    for (var s = 0; s < svgLayers.length; s++) {
      var sl = svgLayers[s];
      svg += '<g class="cursor-pointer layer-item" data-id="' + sl.id + '">' +
        '<ellipse cx="200" cy="' + sl.y + '" rx="140" ry="16" fill="' + sl.color + '" stroke="#38bdf8" stroke-width="1.5" />' +
        '<text x="200" y="' + (sl.y + 4) + '" fill="#ffffff" font-size="11" text-anchor="middle" font-family="sans-serif">' + sl.name + '</text>' +
        '</g>';
    }
    svg += '</svg></div>';
    containerEl.innerHTML = svg;

    var items = containerEl.querySelectorAll(".layer-item");
    for (var k = 0; k < items.length; k++) {
      items[k].addEventListener("click", function() {
        var lid = this.getAttribute("data-id");
        for (var f = 0; f < LAYERS.length; f++) {
          if (LAYERS[f].id === lid && onLayerSelected) {
            onLayerSelected(LAYERS[f]);
            break;
          }
        }
      });
    }
  }

  /**
   * Initialize 2D SVG Abdomen Placement Drag-and-Drop Tool.
   */
  function initPlacementTool(svgContainerEl, statusEl) {
    if (!svgContainerEl || !statusEl) return;

    var podState = {
      x: 290, // default good RLQ spot
      y: 260,
      isDragging: false,
      startX: 0,
      startY: 0
    };

    function updatePlacementStatus() {
      // Abdomen center is around (240, 240)
      // Dressing rectangle: x: 195 to 285, y: 140 to 220
      var inDressing = (podState.x >= 180 && podState.x <= 300 && podState.y >= 130 && podState.y <= 230);
      var inValidQuadrant = (
        (podState.x >= 110 && podState.x <= 200 && podState.y >= 230 && podState.y <= 330) || // LLQ
        (podState.x >= 270 && podState.x <= 360 && podState.y >= 230 && podState.y <= 330) || // RLQ
        (podState.x >= 120 && podState.x <= 180 && podState.y >= 120 && podState.y <= 220) || // LUQ
        (podState.x >= 290 && podState.x <= 350 && podState.y >= 120 && podState.y <= 220)    // RUQ
      );

      var podElem = svgContainerEl.querySelector("#placement-pod");
      if (!podElem) return;

      podElem.setAttribute("transform", "translate(" + podState.x + "," + podState.y + ")");

      if (inDressing) {
        statusEl.innerHTML = '<div class="p-3 bg-red-950/80 border border-red-500 rounded text-red-200 text-xs font-semibold flex items-center gap-2">' +
          '<span class="text-base">⚠️</span> <span>Suboptimal placement: Acoustic pod placed OVER surgical dressing! Acoustic coupling severely attenuated. Relocate to intact skin in right lower quadrant.</span>' +
          '</div>';
        podElem.querySelector("circle").setAttribute("stroke", "#ef4444");
      } else if (inValidQuadrant) {
        statusEl.innerHTML = '<div class="p-3 bg-emerald-950/80 border border-emerald-500 rounded text-emerald-200 text-xs font-semibold flex items-center gap-2">' +
          '<span class="text-base">✓</span> <span>Optimal placement: Pod positioned on intact abdominal wall with direct acoustic coupling to peritoneal sound field.</span>' +
          '</div>';
        podElem.querySelector("circle").setAttribute("stroke", "#10b981");
      } else {
        statusEl.innerHTML = '<div class="p-3 bg-amber-950/80 border border-amber-500 rounded text-amber-200 text-xs font-semibold flex items-center gap-2">' +
          '<span class="text-base">ℹ️</span> <span>Reposition pod: For best bowel sound transmission, seat pod in the Right Lower Quadrant (RLQ) on intact skin beside the dressing.</span>' +
          '</div>';
        podElem.querySelector("circle").setAttribute("stroke", "#f59e0b");
      }
    }

    // Drag handlers
    var podNode = svgContainerEl.querySelector("#placement-pod");
    if (!podNode) return;

    function onPointerDown(e) {
      podState.isDragging = true;
      podNode.setPointerCapture(e.pointerId);
      var rect = svgContainerEl.getBoundingClientRect();
      podState.startX = e.clientX;
      podState.startY = e.clientY;
      e.preventDefault();
    }

    function onPointerMove(e) {
      if (!podState.isDragging) return;
      var rect = svgContainerEl.getBoundingClientRect();
      var svgW = 480;
      var svgH = 400;
      var scaleX = svgW / rect.width;
      var scaleY = svgH / rect.height;

      var dx = (e.clientX - podState.startX) * scaleX;
      var dy = (e.clientY - podState.startY) * scaleY;

      podState.x = Math.max(50, Math.min(430, podState.x + dx));
      podState.y = Math.max(50, Math.min(360, podState.y + dy));

      podState.startX = e.clientX;
      podState.startY = e.clientY;
      updatePlacementStatus();
    }

    function onPointerUp(e) {
      if (podState.isDragging) {
        podState.isDragging = false;
        try { podNode.releasePointerCapture(e.pointerId); } catch (err) {}
        updatePlacementStatus();
      }
    }

    podNode.addEventListener("pointerdown", onPointerDown);
    podNode.addEventListener("pointermove", onPointerMove);
    podNode.addEventListener("pointerup", onPointerUp);
    podNode.addEventListener("pointercancel", onPointerUp);

    updatePlacementStatus();
  }

  // Export to global namespace
  window.Peristal.Pod3D = {
    LAYERS: LAYERS,
    init3DPod: init3DPod,
    setViewMode: setViewMode,
    highlightLayer: highlightLayer,
    initPlacementTool: initPlacementTool
  };
})();
