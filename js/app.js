/**
 * Peristal Virtual Prototype - Main Application Coordinator
 * Integrates RNG, Generator, DSP, Scoring, Device, Alerts, Audio, Charts, Pod3D & UI.
 * Coordinates clinical duty cycles, simulated BLE transmission, and event handling.
 */

window.Peristal = window.Peristal || {};

(function() {
  var device = null, alertEngine = null;
  var currentRawSamples = null, currentFilteredSamples = null;
  var currentGroundTruth = [], currentDetectedEvents = [];
  var currentScoreData = null, currentGroundTruthMetrics = null;
  var acquisitionHistory = [];

  var settings = {
    scenarioId: "normal",
    burstRateBpm: 6.0,
    noiseLevel: 12,
    contactQuality: 95,
    gainDb: 20,
    enableSpeech: false,
    enablePump: false,
    enableMotion: false,
    speedMode: "demo",
    windowSec: 20,
    packetLossPct: 0,
    postOpHour: 36,
    seed: 42
  };

  var waveformZoom = 1.0, waveformPan = 0.0, selectedTrendIndex = null;
  var dutyCycleSecondInterval = null, paused = false;

  function init() {
    window.Peristal.RNG.setSeed(settings.seed);
    device = window.Peristal.Device.createDevice();
    alertEngine = window.Peristal.Alerts.createAlertEngine();

    generateModelHistory();
    processSingleWindow(false);

    window.Peristal.Audio.setOnPlayStateChange(updateAudioButtons);
    window.Peristal.Audio.setOnPlaybackProgress(function(progress) { refreshWaveforms(progress); });

    startDutyCycleLoop();
    refreshWaveforms();
    refreshTrends();
    updateUIElements();
  }

  function generateModelHistory() {
    acquisitionHistory = [];
    var total = 144, baseH = settings.postOpHour - 24;
    for (var i = 0; i < total; i++) {
      var h = baseH + Math.floor(i / 6), m = (i % 6) * 10;
      var rate = 1.5 + (i / total) * 4.5;
      var energy = 0.18 + 0.05 * Math.sin(i * 0.1);
      var rhythm = 0.4 + 0.3 * Math.cos(i * 0.15);
      var idx = Math.round(100 * (0.50 * Math.min(1, rate / 8) + 0.30 * Math.min(1, energy / 0.28) + 0.20 * Math.max(0, rhythm)));
      acquisitionHistory.push({
        seq: 100 - (total - i),
        timestamp: "POH " + h + ":" + (m < 10 ? "0" + m : m),
        activityIndex: idx, burstRate: Number(rate.toFixed(1)),
        signalQuality: 92, contact: 95, batteryPct: Math.max(40, 98 - Math.floor(i * 0.05)),
        isModelGenerated: true, synthetic: true
      });
    }
  }

  function processSingleWindow(animate) {
    if (animate) window.Peristal.UI.highlightSignalStage("event");

    var gen = window.Peristal.Generator.generateWindow({
      windowSec: settings.windowSec, burstRateBpm: settings.burstRateBpm,
      noiseLevel: settings.noiseLevel, enableBodyVibration: true,
      enableSpeech: settings.enableSpeech, enablePump: settings.enablePump,
      enableMotion: settings.enableMotion
    });
    currentGroundTruth = gen.groundTruth;

    currentRawSamples = window.Peristal.DSP.processFrontEndAndAdc(gen.samples, settings.gainDb);
    var filter = window.Peristal.DSP.createBandpassFilter();
    currentFilteredSamples = filter.processArray(currentRawSamples);
    currentDetectedEvents = window.Peristal.DSP.detectBursts(currentFilteredSamples);
    currentGroundTruthMetrics = window.Peristal.DSP.matchGroundTruth(currentDetectedEvents, currentGroundTruth);

    currentScoreData = window.Peristal.Scoring.computeScores(
      currentDetectedEvents, settings.windowSec, settings.contactQuality, settings.noiseLevel, settings.enableMotion
    );

    var devRes = device.processWindowResult(currentScoreData, currentRawSamples);
    alertEngine.evaluateWindow({ timestamp: device.getPohString(), scoreData: currentScoreData, packet: devRes.packet });

    acquisitionHistory.push({
      seq: devRes.packet.seq, timestamp: devRes.packet.timestamp,
      activityIndex: currentScoreData.activityIndex, burstRate: currentScoreData.burstRate,
      signalQuality: currentScoreData.signalQuality, contact: currentScoreData.contactQuality,
      batteryPct: devRes.packet.batteryPct, lost: devRes.lost, buffered: devRes.buffered,
      synced: false, isModelGenerated: false, synthetic: true
    });

    if (animate) {
      setTimeout(function() { window.Peristal.UI.highlightSignalStage("adc"); }, 200);
      setTimeout(function() { window.Peristal.UI.highlightSignalStage("filter"); }, 400);
      setTimeout(function() { window.Peristal.UI.highlightSignalStage("detector"); }, 600);
      setTimeout(function() { window.Peristal.UI.highlightSignalStage("index"); }, 800);
      setTimeout(function() { window.Peristal.UI.highlightSignalStage("tablet"); refreshAllViews(); }, 1000);
    } else {
      refreshAllViews();
    }
  }

  function startDutyCycleLoop() {
    stopDutyCycleLoop();
    var listenWallSec = (settings.speedMode === "demo") ? 6 : 2;
    var sleepWallSec = (settings.speedMode === "demo") ? 24 : 8;
    device.state.currentState = window.Peristal.Device.STATES.LISTENING;
    device.state.remainingListenSec = listenWallSec;
    device.state.remainingSleepSec = sleepWallSec;

    dutyCycleSecondInterval = setInterval(function() {
      if (paused) return;
      if (device.state.currentState === window.Peristal.Device.STATES.LISTENING) {
        if (--device.state.remainingListenSec <= 0) {
          processSingleWindow(true);
          device.state.currentState = window.Peristal.Device.STATES.SLEEPING;
          device.state.remainingSleepSec = sleepWallSec;
        }
      } else if (device.state.currentState === window.Peristal.Device.STATES.SLEEPING) {
        if (--device.state.remainingSleepSec <= 0) {
          device.state.currentState = window.Peristal.Device.STATES.LISTENING;
          device.state.remainingListenSec = listenWallSec;
        }
      }
      window.Peristal.UI.updateStatusStrip(device, currentScoreData);
    }, 1000);
  }

  function stopDutyCycleLoop() {
    if (dutyCycleSecondInterval) { clearInterval(dutyCycleSecondInterval); dutyCycleSecondInterval = null; }
  }

  function refreshWaveforms(progress) {
    window.Peristal.Charts.renderWaveforms(
      document.getElementById("canvas-raw"), document.getElementById("canvas-filtered"),
      currentRawSamples, currentFilteredSamples, currentDetectedEvents,
      { windowSec: settings.windowSec, contactQuality: settings.contactQuality,
        playheadProgress: progress || 0, zoomLevel: waveformZoom, panOffset: waveformPan }
    );
  }

  function refreshTrends() {
    var c = document.getElementById("canvas-trend");
    var r = parseInt(document.getElementById("trend-range-select")?.value || "24", 10) || 24;
    var b = document.getElementById("trend-overlay-burst")?.checked !== false;
    var s = document.getElementById("trend-overlay-signal")?.checked === true;
    var targets = window.Peristal.Charts.renderTrends(c, acquisitionHistory, {
      rangeHours: r, showBurstOverlay: b, showSignalOverlay: s, selectedWindowIndex: selectedTrendIndex
    });

    if (c && !c.dataset.hasListener) {
      c.dataset.hasListener = "true";
      c.addEventListener("click", function(e) {
        var rect = c.getBoundingClientRect(), cx = e.clientX - rect.left, cy = e.clientY - rect.top;
        for (var i = 0; i < targets.length; i++) {
          var t = targets[i];
          if (Math.hypot(cx - t.x, cy - t.y) <= t.radius) {
            selectedTrendIndex = t.index; showTrendPopover(t.record, e.clientX, e.clientY);
            refreshTrends(); return;
          }
        }
        var p = document.getElementById("trend-popover"); if (p) p.classList.add("hidden");
      });
    }
  }

  function showTrendPopover(rec, cx, cy) {
    var p = document.getElementById("trend-popover");
    if (!p || !rec) return;
    p.innerHTML = '<div class="p-3 bg-slate-900 border border-teal-500 rounded-lg shadow-xl text-xs space-y-1">' +
      '<div class="font-bold text-teal-300">' + rec.timestamp + '</div>' +
      '<div>Activity Index: <span class="font-bold text-white">' + rec.activityIndex + '</span></div>' +
      '<div>Burst Rate: ' + (rec.burstRate || 0) + ' bpm | SQ: ' + (rec.signalQuality || 0) + '%</div>' +
      '</div>';
    p.style.left = Math.min(window.innerWidth - 220, cx + 10) + "px";
    p.style.top = Math.max(10, cy - 80) + "px";
    p.classList.remove("hidden");
  }

  function refreshAllViews() {
    refreshWaveforms(); refreshTrends(); updateUIElements();
  }

  function updateUIElements() {
    window.Peristal.UI.updateStatusStrip(device, currentScoreData);
    window.Peristal.UI.updateMetricCards(currentScoreData);

    var gt = document.getElementById("sim-gt-metrics");
    if (gt && currentGroundTruthMetrics) {
      gt.innerHTML = '<div class="grid grid-cols-4 gap-2 text-center text-xs font-mono">' +
        '<div class="bg-slate-900 p-2 rounded"><div class="text-slate-400">TP</div><div class="text-teal-400 font-bold">' + currentGroundTruthMetrics.tp + '</div></div>' +
        '<div class="bg-slate-900 p-2 rounded"><div class="text-slate-400">FN</div><div class="text-rose-400 font-bold">' + currentGroundTruthMetrics.fn + '</div></div>' +
        '<div class="bg-slate-900 p-2 rounded"><div class="text-slate-400">FP</div><div class="text-amber-400 font-bold">' + currentGroundTruthMetrics.fp + '</div></div>' +
        '<div class="bg-slate-900 p-2 rounded"><div class="text-slate-400">Recall</div><div class="text-teal-300 font-bold">' + currentGroundTruthMetrics.recall + '%</div></div>' +
        '</div>';
    }

    var pl = document.getElementById("sim-packet-log");
    if (pl) {
      var h = '<table class="w-full text-[11px] text-left text-slate-300 font-mono"><thead class="text-slate-500 border-b border-slate-800"><tr><th>Seq</th><th>Time</th><th>Idx</th><th>Status</th></tr></thead><tbody>';
      for (var p = 0; p < device.state.packetLog.length; p++) {
        var pkt = device.state.packetLog[p], lost = pkt.status === "LOST";
        h += '<tr class="border-b border-slate-800/50 ' + (lost ? 'text-rose-400' : '') + '">' +
          '<td>#' + pkt.seq + '</td><td>' + pkt.timestamp + '</td><td>' + (lost ? '--' : pkt.activityIndex) + '</td><td>' + (lost ? 'LOST' : 'OK') + '</td></tr>';
      }
      pl.innerHTML = h + '</tbody></table>';
    }

    updateAlertsTab();
  }

  function updateAlertsTab() {
    var actEl = document.getElementById("alerts-active-list"), histEl = document.getElementById("alerts-history-list");
    var active = alertEngine.state.activeAlerts;
    var badge = document.getElementById("nav-alerts-badge");
    if (badge) { badge.textContent = active.length; badge.classList.toggle("hidden", active.length === 0); }

    if (actEl) {
      if (active.length === 0) {
        actEl.innerHTML = '<div class="p-4 bg-slate-900/60 rounded border border-slate-800 text-slate-400 text-xs">No active alerts. Pattern demonstrated: normal acoustic activity.</div>';
      } else {
        var html = "";
        for (var i = 0; i < active.length; i++) {
          var a = active[i];
          html += '<div class="p-4 bg-amber-950/40 border border-amber-500 rounded-lg space-y-2">' +
            '<div class="flex justify-between font-bold text-amber-200 text-sm"><span>' + a.title + '</span><span class="font-mono text-xs text-slate-400">' + a.timestamp + '</span></div>' +
            '<p class="text-xs text-slate-300">' + a.reason + '</p>' +
            '<div class="text-[11px] text-slate-400 font-mono bg-slate-950/60 p-2 rounded">Triggered by: ' +
            a.triggerWindows.map(function(w) { return w.timestamp + ' (idx ' + w.activityIndex + ')'; }).join(" → ") + '</div>' +
            '<div class="flex justify-between items-center pt-1"><span class="text-[11px] text-amber-300/80 italic">' + a.disclaimer + '</span>' +
            '<button class="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded btn-ack" data-id="' + a.id + '">' +
            (a.acknowledged ? '✓ Acknowledged' : 'Acknowledge') + '</button></div></div>';
        }
        actEl.innerHTML = html;
        actEl.querySelectorAll(".btn-ack").forEach(function(btn) {
          btn.addEventListener("click", function() { alertEngine.acknowledgeAlert(this.dataset.id); updateAlertsTab(); });
        });
      }
    }

    if (histEl) {
      var hist = alertEngine.state.alertHistory;
      if (hist.length === 0) {
        histEl.innerHTML = '<div class="text-slate-500 text-xs italic">No prior alerts in log.</div>';
      } else {
        var t = '<table class="w-full text-xs text-left text-slate-300"><thead class="text-slate-500 border-b border-slate-800"><tr><th>ID</th><th>Timestamp</th><th>Description</th><th>Status</th></tr></thead><tbody>';
        for (var h = 0; h < hist.length; h++) {
          t += '<tr class="border-b border-slate-800/60"><td class="font-mono text-amber-400 py-1.5">' + hist[h].id + '</td><td class="font-mono">' + hist[h].timestamp + '</td><td>' + hist[h].title + '</td><td>' + (hist[h].cleared ? 'Cleared' : 'Active') + '</td></tr>';
        }
        histEl.innerHTML = t + '</tbody></table>';
      }
    }
  }

  function updateAudioButtons(isPlaying, type) {
    var rawBtn = document.getElementById("btn-play-raw"), filtBtn = document.getElementById("btn-play-filt");
    var pauseBtn = document.getElementById("btn-play-pause");
    if (rawBtn) rawBtn.classList.toggle("ring-2", isPlaying && type === "raw");
    if (filtBtn) filtBtn.classList.toggle("ring-2", isPlaying && type === "filtered");
    if (pauseBtn) { pauseBtn.disabled = !isPlaying; pauseBtn.classList.toggle("opacity-50", !isPlaying); }
  }

  function applyScenario(scenarioKey) {
    var s = window.Peristal.Scoring.SCENARIOS[scenarioKey.toUpperCase()];
    if (!s) return;
    settings.scenarioId = s.id;
    settings.burstRateBpm = (s.id === "post_op") ? window.Peristal.Scoring.getPostOpBurstRate(settings.postOpHour) : s.burstRateBpm;
    settings.noiseLevel = s.noiseLevel; settings.contactQuality = s.contactQuality; settings.gainDb = s.gainDb;
    settings.enableSpeech = s.enableSpeech; settings.enablePump = s.enablePump; settings.enableMotion = s.enableMotion;

    if (device) {
      device.state.batteryOverride = s.batteryOverride !== undefined ? s.batteryOverride : null;
      device.updateBatteryDrain();
      if (s.bleAction === "disconnect") device.disconnect();
      else if (s.bleAction === "buffer_4") {
        device.disconnect();
        for (var k = 0; k < 4; k++) processSingleWindow(false);
      } else if (s.bleAction === "reconnect") {
        if (device.state.isConnected) {
          device.disconnect();
          for (var m = 0; m < 3; m++) processSingleWindow(false);
        }
        device.reconnect(null, function() { refreshAllViews(); });
      } else if (!device.state.isConnected) {
        device.state.isConnected = true;
        device.state.currentState = window.Peristal.Device.STATES.LISTENING;
      }
    }

    var sB = document.getElementById("slider-burst-rate"), sN = document.getElementById("slider-noise");
    var sC = document.getElementById("slider-contact"), sG = document.getElementById("slider-gain");
    if (sB) sB.value = settings.burstRateBpm; if (sN) sN.value = settings.noiseLevel;
    if (sC) sC.value = settings.contactQuality; if (sG) sG.value = settings.gainDb;
    processSingleWindow(true);
  }

  function resetDemo() {
    paused = false;
    settings.seed = 42; window.Peristal.RNG.setSeed(42);
    device.reset(); alertEngine.reset();
    applyScenario("normal"); generateModelHistory();
    processSingleWindow(false); startDutyCycleLoop(); refreshAllViews();
  }

  window.Peristal.App = {
    init: init, getSettings: function() { return settings; },
    getDevice: function() { return device; }, getAlertEngine: function() { return alertEngine; },
    getAcquisitionHistory: function() { return acquisitionHistory; },
    getCurrentScoreData: function() { return currentScoreData; },
    getCurrentRawSamples: function() { return currentRawSamples; },
    getCurrentFilteredSamples: function() { return currentFilteredSamples; },
    getCurrentDetectedEvents: function() { return currentDetectedEvents; },
    getCurrentGroundTruth: function() { return currentGroundTruth; },
    getCurrentGroundTruthMetrics: function() { return currentGroundTruthMetrics; },
    processSingleWindow: processSingleWindow,
    stepOneWindow: function() { processSingleWindow(true); },
    stepThreeWindows: function() { for (var k = 0; k < 3; k++) processSingleWindow(false); refreshAllViews(); },
    applyScenario: applyScenario, resetDemo: resetDemo,
    togglePause: function() { paused = !paused; return paused; },
    isPaused: function() { return paused; },
    setSpeedMode: function(mode) { settings.speedMode = mode; startDutyCycleLoop(); },
    refreshWaveforms: refreshWaveforms, refreshTrends: refreshTrends,
    setWaveformZoom: function(z) { waveformZoom = z; refreshWaveforms(); }
  };
})();
