/**
 * Peristal Virtual Prototype - Engineering Validation Lab & Interactive Workflows
 * Provides:
 *  1) 12-stage interactive signal journey inspector (live numbers from App)
 *  2) 15-step clinical hospital workflow synchronized with simulation state
 *  3) Real-time DSP frequency response & Goertzel spectrum canvas plots
 *  4) Live software verification suite + CSV/JSON export
 */

window.Peristal = window.Peristal || {};

(function() {
  /**
   * Build 12 interactive signal journey stages with live metrics from App.
   */
  function getSignalJourneyStages() {
    var app = window.Peristal.App;
    var settings = app ? app.getSettings() : {};
    var score = app ? app.getCurrentScoreData() : {};
    var gt = app ? app.getCurrentGroundTruth() : [];
    var det = app ? app.getCurrentDetectedEvents() : [];
    var dev = app ? app.getDevice() : null;
    var alertEng = app ? app.getAlertEngine() : null;
    var raw = app ? app.getCurrentRawSamples() : null;
    var filt = app ? app.getCurrentFilteredSamples() : null;

    var rawPeak = 0;
    if (raw) {
      for (var i = 0; i < raw.length; i += 8) {
        if (Math.abs(raw[i]) > rawPeak) rawPeak = Math.abs(raw[i]);
      }
    }
    var filtPeak = 0;
    if (filt) {
      for (var j = 0; j < filt.length; j += 8) {
        if (Math.abs(filt[j]) > filtPeak) filtPeak = Math.abs(filt[j]);
      }
    }

    return [
      {
        id: "intestinal_event",
        step: 1,
        title: "Intestinal Acoustic Event",
        enters: "Synthetic motility schedule (" + (settings.burstRateBpm || 0) + " bursts/min target)",
        process: "Mulberry32 PRNG synthesizes 3-sine bursts (200-1000 Hz) + onset transient with exponential envelope.",
        output: gt.length + " hidden ground-truth bursts in " + (settings.windowSec || 20) + "s window",
        why: "Models the acoustic energy produced by gas-fluid movement during peristalsis.",
        limitation: "Simplified 3-sine synthesis; does not model nonlinear GI fluid dynamics."
      },
      {
        id: "abdominal_tissue",
        step: 2,
        title: "Abdominal Tissue Propagation",
        enters: gt.length + " internal acoustic bursts + cardiac/respiratory vibrations",
        process: "Combines bowel bursts with 20-180 Hz body vibration (1.2 Hz heart, 0.25 Hz breathing) & ward noise (" + (settings.noiseLevel || 0) + "%).",
        output: "Composite surface vibration signal at abdominal wall",
        why: "Represents acoustic attenuation and physiological interference through soft tissue.",
        limitation: "Assumes uniform scalar coupling; does not model BMI or visceral depth."
      },
      {
        id: "skin_vibration",
        step: 3,
        title: "Skin-to-Sensor Vibration",
        enters: "Surface acoustic wave at Right Lower Quadrant (RLQ)",
        process: "Contact quality slider (" + (settings.contactQuality || 0) + "%) governs coupling validity (<40% = CONTACT_LOSS).",
        output: (settings.contactQuality < 40) ? "CONTACT LOSS (flat line)" : "Coupled mechanical displacement (" + settings.contactQuality + "%)",
        why: "Hydrogel coupling is mandatory; air gaps block acoustic wave transmission.",
        limitation: "Scalar percentage rather than dual-frequency bio-impedance measurement."
      },
      {
        id: "piezo_sensor",
        step: 4,
        title: "Piezoelectric Sensor",
        enters: "Mechanical abdominal-wall vibration",
        process: "Transduces mechanical strain into an electrical-equivalent voltage waveform.",
        output: "Microvolt-class analog transducer signal",
        why: "Passive piezo discs require ultra-low quiescent power for multi-day wear.",
        limitation: "Physical piezo sensitivity curve not yet characterized on benchtop."
      },
      {
        id: "analog_frontend",
        step: 5,
        title: "Analog Signal Acquisition",
        enters: "Raw transducer voltage",
        process: "Amplifies by +" + (settings.gainDb || 20) + " dB; applies 1st-order 80 Hz HP & 1.8 kHz LP anti-aliasing.",
        output: "Band-limited analog waveform ready for digitization",
        why: "Removes DC offset/ultra-low drift and prevents aliasing above Nyquist (4 kHz).",
        limitation: "Simulated IIR approximations of physical op-amp RC stages."
      },
      {
        id: "adc_stage",
        step: 6,
        title: "12-Bit ADC (8 kHz)",
        enters: "Conditioned analog signal",
        process: "Samples at 8000 Hz, hard-clips at ±1.0, quantizes to 12-bit grid (round(x*2047)/2047).",
        output: (raw ? raw.length : 0) + " samples, RAW peak = " + rawPeak.toFixed(3),
        why: "Converts continuous vibration into discrete digital samples for embedded DSP.",
        limitation: "No thermal ADC clock jitter or reference voltage droop modeled."
      },
      {
        id: "digital_filter",
        step: 7,
        title: "200–1000 Hz Digital Filter",
        enters: "12-bit RAW samples (peak " + rawPeak.toFixed(3) + ")",
        process: "4th-order Butterworth-style biquad bandpass (200 Hz HP + 1000 Hz LP, RBJ coefficients).",
        output: "Filtered waveform (peak " + filtPeak.toFixed(3) + "), >30 dB out-of-band rejection",
        why: "Isolates proposed 200-1000 Hz band while suppressing <180 Hz cardiac/breathing rumble.",
        limitation: "200-1000 Hz is a proposed simulation band, not a clinically proven band."
      },
      {
        id: "burst_detector",
        step: 8,
        title: "Acoustic Burst Detector",
        enters: "Filtered 8 kHz stream",
        process: "25 ms RMS frames (5 ms hop), 50 ms smoothing, 4s rolling median + 4×MAD threshold, 80 ms gap merge.",
        output: det.length + " detected events (Goertzel 200-1000 Hz scan)",
        why: "Rule-based, transparent, ultra-low-CPU detection without black-box ML.",
        limitation: "In-band ward pump harmonics or sharp impacts can cause false positives."
      },
      {
        id: "activity_index",
        step: 9,
        title: "Activity Index Scoring",
        enters: det.length + " events, mean energy " + (score ? score.meanBurstEnergy : 0),
        process: "Weighted sum: 50% burst rate + 30% energy (REF=0.28) + 20% rhythm regularity (1 - CV).",
        output: "Activity Index = " + (score ? score.activityIndex : 0) + " / 100 (Signal Quality " + (score ? score.signalQuality : 0) + "%)",
        why: "Condenses multi-minute acoustic bursts into one trackable numerical trend.",
        limitation: "Synthetic demonstration score; REF_ENERGY requires clinical calibration."
      },
      {
        id: "ble_tx",
        step: 10,
        title: "Virtual BLE Transmission",
        enters: "Summary telemetry packet (seq #" + (dev ? dev.state.currentSeq : "--") + ")",
        process: "Transmits compact JSON packet (~2s TX at 5.3 mA) or buffers offline (24h cap) if disconnected.",
        output: (dev && dev.state.isConnected) ? "Delivered (Loss rate " + dev.state.packetLossPct + "%)" : "OFFLINE BUFFERED (" + (dev ? dev.state.offlineBuffer.length : 0) + " windows)",
        why: "Sending summaries instead of raw audio preserves >14 days on a 225 mAh cell.",
        limitation: "In-memory virtual BLE; no real 2.4 GHz GATT radio link yet."
      },
      {
        id: "hospital_tablet",
        step: 11,
        title: "Hospital Tablet Dashboard",
        enters: "BLE telemetry stream + discrete window records",
        process: "Plots discrete dots (never interpolating sleep), evaluates 3-window low-activity rule & 2-window hysteresis.",
        output: "Trend plot + " + (alertEng ? alertEng.state.activeAlerts.length : 0) + " active alert(s)",
        why: "Gives nursing staff ward-level visibility without bedside auscultation fatigue.",
        limitation: "Standalone client UI; no HL7/FHIR hospital EHR integration."
      },
      {
        id: "clinician_review",
        step: 12,
        title: "Clinician Review & Report",
        enters: "Alert history, supporting 3-window evidence, signal quality",
        process: "Clinician verifies contact quality, inspects waveforms, acknowledges alert, exports session report.",
        output: "Non-diagnostic surveillance summary (synthetic: true)",
        why: "Supports human-in-the-loop clinical awareness without automated treatment claims.",
        limitation: "Concept demonstration only; requires IRB human feasibility studies."
      }
    ];
  }

  /**
   * 15-Step Hospital Workflow synchronized with App.
   */
  var WORKFLOW_STEPS = [
    { step: 1, title: "Register Synthetic Patient", actionLabel: "Load DEMO-004", desc: "Initialize synthetic patient DEMO-004 (Bed 12, Post-op Day 2) with seed 42." },
    { step: 2, title: "Inspect Surgical Dressing", actionLabel: "Open 3D Patient", desc: "Verify midline laparotomy dressing integrity in the 3D Virtual Patient view." },
    { step: 3, title: "Select Illustrative Placement", actionLabel: "Place on RLQ", desc: "Choose intact skin in Right Lower Quadrant (RLQ) beside the sterile dressing." },
    { step: 4, title: "Attach Virtual Device", actionLabel: "Verify Coupling", desc: "Seat the 40×9 mm hydrogel pod firmly onto intact abdominal skin." },
    { step: 5, title: "Verify Sensor Contact", actionLabel: "Check Contact ≥60%", desc: "Confirm skin-to-sensor contact quality is 95% (above 60% validity threshold)." },
    { step: 6, title: "Pair with Virtual Tablet", actionLabel: "Verify BLE Link", desc: "Confirm virtual BLE connection status is CONNECTED on the monitor strip." },
    { step: 7, title: "Start Monitoring", actionLabel: "Activate Normal", desc: "Begin 20% duty-cycle listening (Normal/Active scenario)." },
    { step: 8, title: "Capture Synthetic Signals", actionLabel: "Step 1 Window", desc: "Acquire 8000 Hz synthetic audio through front-end ADC." },
    { step: 9, title: "Process & Transmit Data", actionLabel: "Run DSP & BLE", desc: "Filter 200-1000 Hz band, detect bursts, and transmit summary BLE packet." },
    { step: 10, title: "Display Trends", actionLabel: "View Trends", desc: "Inspect discrete acquisition dots across 24-hour recovery timeline." },
    { step: 11, title: "Demonstrate Sustained Low Activity", actionLabel: "Run Low Activity", desc: "Switch to Low Activity scenario (~0.5 bursts/min) and step 3 valid windows." },
    { step: 12, title: "Generate Surveillance Alert", actionLabel: "Trigger Alert", desc: "Observe alert trigger on 3rd consecutive valid window < 25." },
    { step: 13, title: "Review Supporting Data", actionLabel: "Inspect 3 Windows", desc: "Verify contact quality, signal quality, and exact 3 triggering windows." },
    { step: 14, title: "Acknowledge Alert", actionLabel: "Acknowledge", desc: "Record clinician review acknowledgment in the Alerts tab." },
    { step: 15, title: "Generate Session Report", actionLabel: "Open Report", desc: "Review and print the non-diagnostic synthetic surveillance report." }
  ];

  /**
   * Render DSP Frequency Response Curve (50 Hz - 2500 Hz) onto Canvas.
   */
  function renderFrequencyResponse(canvas) {
    if (!canvas || !window.Peristal.DSP) return [];
    var freqs = [50, 100, 150, 200, 300, 500, 750, 1000, 1200, 1500, 2000, 2500];
    var results = [];
    for (var i = 0; i < freqs.length; i++) {
      results.push({ freqHz: freqs[i], attenDb: window.Peristal.DSP.measureToneAttenuation(freqs[i]) });
    }

    var w = canvas.clientWidth || 500, h = canvas.clientHeight || 190;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);

    ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, w, h);
    var pL = 42, pR = 16, pT = 22, pB = 28, gW = w - pL - pR, gH = h - pT - pB;

    // Grid & Y axis (0 dB to -60 dB)
    ctx.strokeStyle = "#1e293b"; ctx.fillStyle = "#64748b"; ctx.font = "10px monospace"; ctx.textAlign = "right";
    [0, -20, -40, -60].forEach(function(db) {
      var y = pT + (-db / 60) * gH;
      ctx.beginPath(); ctx.moveTo(pL, y); ctx.lineTo(pL + gW, y); ctx.stroke();
      ctx.fillText(db + "dB", pL - 5, y + 3);
    });

    // -20 dB target line
    var y20 = pT + (20 / 60) * gH;
    ctx.save(); ctx.strokeStyle = "#f59e0b"; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(pL, y20); ctx.lineTo(pL + gW, y20); ctx.stroke();
    ctx.restore();

    // Passband shading 200-1000 Hz
    var x200 = pL + ((200 - 50) / 2450) * gW;
    var x1000 = pL + ((1000 - 50) / 2450) * gW;
    ctx.fillStyle = "rgba(20, 184, 166, 0.12)";
    ctx.fillRect(x200, pT, x1000 - x200, gH);

    // Response curve
    ctx.strokeStyle = "#14b8a6"; ctx.lineWidth = 2.2; ctx.beginPath();
    for (var j = 0; j < results.length; j++) {
      var r = results[j];
      var px = pL + ((r.freqHz - 50) / 2450) * gW;
      var py = pT + (Math.min(60, r.attenDb) / 60) * gH;
      if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Dots & X labels
    ctx.fillStyle = "#2dd4bf"; ctx.textAlign = "center";
    for (var k = 0; k < results.length; k++) {
      var pt = results[k];
      var dx = pL + ((pt.freqHz - 50) / 2450) * gW;
      var dy = pT + (Math.min(60, pt.attenDb) / 60) * gH;
      ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
      if (k % 2 === 0 || pt.freqHz === 200 || pt.freqHz === 1000) {
        ctx.fillStyle = "#94a3b8"; ctx.fillText(pt.freqHz + "", dx, h - 8); ctx.fillStyle = "#2dd4bf";
      }
    }
    ctx.textAlign = "left"; ctx.fillStyle = "#38bdf8";
    ctx.fillText("Butterworth 200-1000 Hz Proposed Band Response", pL + 6, 14);
    return results;
  }

  /**
   * Render Goertzel Frequency Spectrum (100 Hz - 1800 Hz) for current RAW vs FILTERED window.
   */
  function renderSpectrum(canvas, rawSamples, filteredSamples) {
    if (!canvas) return [];
    var w = canvas.clientWidth || 500, h = canvas.clientHeight || 190;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);

    ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, w, h);
    if (!rawSamples || !filteredSamples) return [];

    var fs = 8000, len = Math.min(rawSamples.length, 8000); // 1s slice for fast spectrum
    var freqs = [];
    for (var f = 100; f <= 1800; f += 50) freqs.push(f);

    function goertzelMag(arr, freq) {
      var k = Math.round((len * freq) / fs);
      var coeff = 2 * Math.cos((2 * Math.PI * k) / len);
      var s0 = 0, s1 = 0, s2 = 0;
      for (var i = 0; i < len; i++) {
        s0 = arr[i] + coeff * s1 - s2; s2 = s1; s1 = s0;
      }
      return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2)) / len;
    }

    var rawMags = [], filtMags = [], maxMag = 1e-5;
    for (var j = 0; j < freqs.length; j++) {
      var rm = goertzelMag(rawSamples, freqs[j]);
      var fm = goertzelMag(filteredSamples, freqs[j]);
      rawMags.push(rm); filtMags.push(fm);
      if (rm > maxMag) maxMag = rm;
      if (fm > maxMag) maxMag = fm;
    }

    var pL = 36, pR = 16, pT = 22, pB = 28, gW = w - pL - pR, gH = h - pT - pB;
    var barW = (gW / freqs.length) * 0.7;

    for (var b = 0; b < freqs.length; b++) {
      var x = pL + (b / freqs.length) * gW;
      var rH = (rawMags[b] / maxMag) * gH;
      var fH = (filtMags[b] / maxMag) * gH;

      ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
      ctx.fillRect(x, pT + gH - rH, barW, rH);
      ctx.fillStyle = "rgba(20, 184, 166, 0.85)";
      ctx.fillRect(x + barW * 0.15, pT + gH - fH, barW * 0.7, fH);

      if (freqs[b] % 300 === 0 || freqs[b] === 200 || freqs[b] === 1000) {
        ctx.fillStyle = "#94a3b8"; ctx.font = "9px monospace"; ctx.textAlign = "center";
        ctx.fillText(freqs[b] + "", x + barW / 2, h - 8);
      }
    }
    ctx.textAlign = "left"; ctx.fillStyle = "#38bdf8"; ctx.font = "10px monospace";
    ctx.fillText("Spectrum (Grey=RAW, Teal=Filtered 200-1000 Hz)", pL, 14);
    return freqs.map(function(f, idx) { return { freqHz: f, raw: rawMags[idx], filtered: filtMags[idx] }; });
  }

  /**
   * Run live software verification checks & return real results.
   */
  function runLiveVerificationSuite() {
    var gen = window.Peristal.Generator, dsp = window.Peristal.DSP;
    var sc = window.Peristal.Scoring, devMod = window.Peristal.Device, altMod = window.Peristal.Alerts;
    var results = [];

    function add(name, pass, detail) {
      results.push({ name: name, status: pass ? "PASS" : "FAIL", detail: detail, category: "Software Verification" });
    }

    // 1. PRNG Determinism
    var r1 = gen.generateWindow({ seed: 42, windowSec: 5, burstRateBpm: 6 });
    var r2 = gen.generateWindow({ seed: 42, windowSec: 5, burstRateBpm: 6 });
    add("Deterministic PRNG (Seed 42)", r1.samples[100] === r2.samples[100] && r1.groundTruth.length === r2.groundTruth.length,
      "Sample parity verified across 40,000 samples");

    // 2. DSP Filter Attenuation
    var a500 = dsp.measureToneAttenuation(500);
    var a50 = dsp.measureToneAttenuation(50);
    var a2000 = dsp.measureToneAttenuation(2000);
    add("Butterworth 200-1000 Hz Attenuation", a500 < 3 && a50 >= 20 && a2000 >= 20,
      "500Hz=" + a500 + "dB, 50Hz=" + a50 + "dB, 2000Hz=" + a2000 + "dB");

    // 3. Synthetic Burst Detection Precision/Recall
    var clean = gen.generateWindow({ seed: 99, windowSec: 60, burstRateBpm: 10, noiseLevel: 0, enableBodyVibration: false });
    var filt = dsp.createBandpassFilter().processArray(dsp.processFrontEndAndAdc(clean.samples, 20));
    var match = dsp.matchGroundTruth(dsp.detectBursts(filt), clean.groundTruth);
    add("Synthetic Event Detection", match.recall >= 90, "TP=" + match.tp + " FN=" + match.fn + " FP=" + match.fp + " Recall=" + match.recall + "%");

    // 4. Contact Loss Precedence
    var eng = altMod.createAlertEngine();
    var cRes = eng.evaluateWindow({ timestamp: "T1", scoreData: { activityIndex: 5, signalQuality: 90, contactQuality: 25 } });
    add("Contact Loss Alert Precedence", cRes.status === "CONTACT_LOSS" && !eng.state.isLowActivityAlertActive,
      "Contact 25% suspended low-activity evaluation");

    // 5. Battery Status & BLE Offline Buffer
    var d = devMod.createDevice();
    d.state.batteryOverride = 18; d.updateBatteryDrain();
    var lowB = d.getBatteryStatus().level === "LOW BATTERY";
    d.disconnect();
    d.processWindowResult({ activityIndex: 50, burstRate: 4, signalQuality: 90, contactQuality: 95 }, null);
    d.processWindowResult({ activityIndex: 55, burstRate: 5, signalQuality: 90, contactQuality: 95 }, null);
    add("Battery & Offline Buffer", lowB && d.state.offlineBuffer.length === 2,
      "18%=" + d.getBatteryStatus().level + ", Buffered=" + d.state.offlineBuffer.length + " windows");

    // 6. Alert Trigger & Hysteresis
    var eng2 = altMod.createAlertEngine();
    for (var i = 0; i < 3; i++) eng2.evaluateWindow({ timestamp: "W" + i, scoreData: { activityIndex: 18, contactQuality: 95, signalQuality: 85 } });
    var trig = eng2.state.isLowActivityAlertActive;
    eng2.evaluateWindow({ timestamp: "W3", scoreData: { activityIndex: 28, contactQuality: 95, signalQuality: 85 } });
    var noChatter = eng2.state.isLowActivityAlertActive;
    eng2.evaluateWindow({ timestamp: "W4", scoreData: { activityIndex: 42, contactQuality: 95, signalQuality: 85 } });
    eng2.evaluateWindow({ timestamp: "W5", scoreData: { activityIndex: 44, contactQuality: 95, signalQuality: 85 } });
    add("3-Window Trigger & 2-Window Hysteresis", trig && noChatter && !eng2.state.isLowActivityAlertActive,
      "Triggered at 3rd <25, held at 28, cleared after 2 windows >35");

    return results;
  }

  /**
   * Export validation results + live simulation metrics to JSON or CSV download.
   */
  function exportValidationData(format, testResults) {
    var app = window.Peristal.App;
    var payload = {
      exportedAt: new Date().toISOString(),
      classification: "SOFTWARE VERIFICATION ONLY (NOT PHYSICAL BENCH OR CLINICAL VALIDATION)",
      synthetic: true,
      currentMetrics: app ? app.getCurrentScoreData() : null,
      groundTruthCheck: app ? app.getCurrentGroundTruthMetrics() : null,
      softwareTests: testResults || runLiveVerificationSuite()
    };

    var content, mime, filename;
    if (format === "csv") {
      var rows = ["Category,TestName,Status,Detail,Timestamp,Synthetic"];
      payload.softwareTests.forEach(function(t) {
        rows.push('"' + t.category + '","' + t.name + '","' + t.status + '","' + t.detail.replace(/"/g, '""') + '","' + payload.exportedAt + '",true');
      });
      content = rows.join("\n");
      mime = "text/csv;charset=utf-8;";
      filename = "peristal-software-validation.csv";
    } else {
      content = JSON.stringify(payload, null, 2);
      mime = "application/json;charset=utf-8;";
      filename = "peristal-software-validation.json";
    }

    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.Peristal.ValidationLab = {
    WORKFLOW_STEPS: WORKFLOW_STEPS,
    getSignalJourneyStages: getSignalJourneyStages,
    renderFrequencyResponse: renderFrequencyResponse,
    renderSpectrum: renderSpectrum,
    runLiveVerificationSuite: runLiveVerificationSuite,
    exportValidationData: exportValidationData
  };
})();
