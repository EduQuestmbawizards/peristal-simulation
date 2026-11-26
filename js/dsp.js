/**
 * Peristal Virtual Prototype - Virtual Sensor, ADC & Digital Signal Processing (DSP)
 * Simulates analog front end, 12-bit ADC, Butterworth bandpass filter,
 * Goertzel spectral estimation, and rule-based acoustic burst detector.
 */

window.Peristal = window.Peristal || {};

(function() {
  var SAMPLE_RATE = 8000;

  // Biquad filter direct form II implementation
  function createBiquad(b0, b1, b2, a0, a1, a2) {
    var invA0 = 1.0 / a0, z1 = 0, z2 = 0;
    var nB0 = b0 * invA0, nB1 = b1 * invA0, nB2 = b2 * invA0;
    var nA1 = a1 * invA0, nA2 = a2 * invA0;
    return {
      process: function(x) {
        var y = nB0 * x + z1;
        z1 = nB1 * x - nA1 * y + z2;
        z2 = nB2 * x - nA2 * y;
        return y;
      },
      reset: function() { z1 = 0; z2 = 0; }
    };
  }

  // RBJ Audio EQ Cookbook Biquad generators
  function makeHP(f0, Q, fs) {
    var w0 = 2.0 * Math.PI * f0 / fs, a = Math.sin(w0) / (2.0 * Q), c = Math.cos(w0);
    return createBiquad((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a);
  }
  function makeLP(f0, Q, fs) {
    var w0 = 2.0 * Math.PI * f0 / fs, a = Math.sin(w0) / (2.0 * Q), c = Math.cos(w0);
    return createBiquad((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a);
  }

  // 4th-order Butterworth 200-1000 Hz bandpass cascade (Q1=0.5412, Q2=1.3066)
  function createBandpassFilter(fs) {
    fs = fs || SAMPLE_RATE;
    var q1 = 0.541196, q2 = 1.306563;
    var hp1 = makeHP(200, q1, fs), hp2 = makeHP(200, q2, fs);
    var lp1 = makeLP(1000, q1, fs), lp2 = makeLP(1000, q2, fs);
    return {
      processSample: function(x) {
        return lp2.process(lp1.process(hp2.process(hp1.process(x))));
      },
      processArray: function(samples) {
        hp1.reset(); hp2.reset(); lp1.reset(); lp2.reset();
        var out = new Float32Array(samples.length);
        for (var i = 0; i < samples.length; i++) out[i] = this.processSample(samples[i]);
        return out;
      }
    };
  }

  // Measure filter attenuation for a sine tone (in dB)
  function measureToneAttenuation(freqHz, fs) {
    fs = fs || SAMPLE_RATE;
    var filter = createBandpassFilter(fs);
    var numSamples = Math.max(1000, Math.floor(80 * (fs / freqHz)));
    var steadyStart = Math.floor(numSamples * 0.5), maxOut = 0;
    for (var i = 0; i < numSamples; i++) {
      var y = filter.processSample(Math.sin(2.0 * Math.PI * freqHz * (i / fs)));
      if (i >= steadyStart && Math.abs(y) > maxOut) maxOut = Math.abs(y);
    }
    if (maxOut < 1e-6) return 80.0;
    return Number((-20.0 * Math.log10(maxOut)).toFixed(2));
  }

  // Front end gain (+20 dB), 1st-order HP 80Hz, 1st-order LP 1.8kHz, 12-bit quantization
  function processFrontEndAndAdc(rawSignal, gainDb) {
    gainDb = gainDb !== undefined ? gainDb : 20.0;
    var linearGain = Math.pow(10.0, gainDb / 20.0);
    var n = rawSignal.length, out = new Float32Array(n);
    var dt = 1.0 / SAMPLE_RATE;
    var alphaHp = (1.0 / (2.0 * Math.PI * 80.0)) / ((1.0 / (2.0 * Math.PI * 80.0)) + dt);
    var alphaLp = dt / ((1.0 / (2.0 * Math.PI * 1800.0)) + dt);
    var prevHpX = 0, prevHpY = 0, prevLpY = 0;

    for (var i = 0; i < n; i++) {
      var s = rawSignal[i] * linearGain;
      var hpY = alphaHp * (prevHpY + s - prevHpX);
      prevHpX = s; prevHpY = hpY;
      var lpY = prevLpY + alphaLp * (hpY - prevLpY);
      prevLpY = lpY;
      var clipped = Math.max(-1.0, Math.min(1.0, lpY));
      out[i] = Math.round(clipped * 2047.0) / 2047.0; // 12-bit quantization
    }
    return out;
  }

  // Goertzel scan across 200-1000 Hz in 50 Hz steps
  function findDominantFrequency(samples, startIdx, endIdx) {
    var bestFreq = 400, maxPower = -1, len = endIdx - startIdx;
    if (len <= 4) return 400;
    for (var f = 200; f <= 1000; f += 50) {
      var k = Math.round((len * f) / SAMPLE_RATE);
      var coeff = 2.0 * Math.cos((2.0 * Math.PI * k) / len);
      var s0 = 0, s1 = 0, s2 = 0;
      for (var i = startIdx; i < endIdx; i++) {
        s0 = samples[i] + coeff * s1 - s2;
        s2 = s1; s1 = s0;
      }
      var power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
      if (power > maxPower) { maxPower = power; bestFreq = f; }
    }
    return bestFreq;
  }

  function computeMedian(arr) {
    if (!arr || arr.length === 0) return 0;
    var copy = arr.slice().sort(function(a, b) { return a - b; });
    var mid = Math.floor(copy.length / 2);
    return copy.length % 2 === 0 ? (copy[mid - 1] + copy[mid]) / 2 : copy[mid];
  }

  // Acoustic burst detector (RMS frames 25ms/5ms hop, ~50ms smooth, ~4s rolling noise floor)
  function detectBursts(filteredSamples) {
    var frameLen = 200, hopLen = 40, total = filteredSamples.length;
    if (total < frameLen) return [];
    var numFrames = Math.floor((total - frameLen) / hopLen) + 1;
    var rms = new Float32Array(numFrames);

    // 1. RMS per frame
    for (var f = 0; f < numFrames; f++) {
      var off = f * hopLen, sumSq = 0;
      for (var s = 0; s < frameLen; s++) { var v = filteredSamples[off + s]; sumSq += v * v; }
      rms[f] = Math.sqrt(sumSq / frameLen);
    }

    // 2. Smooth over ~50 ms (10 frames)
    var smoothed = new Float32Array(numFrames);
    for (var i = 0; i < numFrames; i++) {
      var wS = Math.max(0, i - 5), wE = Math.min(numFrames - 1, i + 5), sum = 0;
      for (var j = wS; j <= wE; j++) sum += rms[j];
      smoothed[i] = sum / (wE - wS + 1);
    }

    // 3. Noise floor from rolling median over ~4 s (800 frames)
    var medianWin = Math.min(800, numFrames);
    var isAbove = false, runStart = 0, candidates = [];
    var gMed = computeMedian(smoothed);
    var devs = [];
    for (var d = 0; d < smoothed.length; d++) devs.push(Math.abs(smoothed[d] - gMed));
    var threshold = gMed + 4.0 * Math.max(0.003, computeMedian(devs));

    for (var fi = 0; fi < numFrames; fi++) {
      if (fi % 10 === 0 || fi === 0) {
        var lS = Math.max(0, fi - Math.floor(medianWin / 2));
        var lE = Math.min(numFrames, lS + medianWin);
        var slice = smoothed.slice(lS, lE);
        var lMed = computeMedian(slice);
        var lDevs = [];
        for (var ld = 0; ld < slice.length; ld++) lDevs.push(Math.abs(slice[ld] - lMed));
        threshold = lMed + 4.0 * Math.max(0.003, computeMedian(lDevs));
      }
      if (smoothed[fi] >= threshold) {
        if (!isAbove) { isAbove = true; runStart = fi; }
      } else if (isAbove) {
        isAbove = false;
        var dur = (fi - runStart) * 5;
        if (dur >= 20) candidates.push({ startFrame: runStart, endFrame: fi, startMs: runStart * 5, durationMs: dur });
      }
    }
    if (isAbove && (numFrames - runStart) * 5 >= 20) {
      candidates.push({ startFrame: runStart, endFrame: numFrames, startMs: runStart * 5, durationMs: (numFrames - runStart) * 5 });
    }

    // 4. Merge gaps < 80 ms
    var merged = [];
    for (var m = 0; m < candidates.length; m++) {
      var c = candidates[m];
      if (merged.length > 0 && (c.startMs - (merged[merged.length - 1].startMs + merged[merged.length - 1].durationMs)) < 80) {
        merged[merged.length - 1].endFrame = c.endFrame;
        merged[merged.length - 1].durationMs = (c.endFrame - merged[merged.length - 1].startFrame) * 5;
      } else {
        merged.push(c);
      }
    }

    // 5. Filter duration [20ms, 2000ms] & extract features
    var events = [];
    for (var e = 0; e < merged.length; e++) {
      var evt = merged[e];
      if (evt.durationMs < 20 || evt.durationMs > 2000) continue;
      var sIdx = evt.startFrame * hopLen, eIdx = Math.min(total, evt.endFrame * hopLen + frameLen);
      var pk = 0, sumSqE = 0, count = eIdx - sIdx;
      for (var si = sIdx; si < eIdx; si++) {
        var val = filteredSamples[si], absV = Math.abs(val);
        if (absV > pk) pk = absV;
        sumSqE += val * val;
      }
      events.push({
        id: "det_" + (e + 1),
        startMs: Math.round(evt.startMs),
        durationMs: Math.round(evt.durationMs),
        peak: Number(pk.toFixed(3)),
        energy: Number((count > 0 ? Math.sqrt(sumSqE / count) : 0).toFixed(4)),
        dominantFrequencyHz: findDominantFrequency(filteredSamples, sIdx, eIdx)
      });
    }
    return events;
  }

  // Ground truth matcher with 50 ms tolerance window
  function matchGroundTruth(detected, groundTruth) {
    detected = detected || []; groundTruth = groundTruth || [];
    var tp = 0, matchedGt = new Set();
    for (var d = 0; d < detected.length; d++) {
      var det = detected[d], dS = det.startMs, dE = det.startMs + det.durationMs;
      var bestIdx = -1, bestOv = 0;
      for (var g = 0; g < groundTruth.length; g++) {
        var gt = groundTruth[g];
        var ov = Math.min(dE + 50, gt.startMs + gt.durationMs) - Math.max(dS - 50, gt.startMs);
        if (ov > 0 && ov > bestOv) { bestOv = ov; bestIdx = g; }
      }
      if (bestIdx !== -1 && !matchedGt.has(bestIdx)) { matchedGt.add(bestIdx); tp++; }
    }
    var prec = detected.length > 0 ? (tp / detected.length) : 1.0;
    var rec = groundTruth.length > 0 ? (tp / groundTruth.length) : 1.0;
    return {
      tp: tp, fn: groundTruth.length - tp, fp: detected.length - tp,
      precision: Number((prec * 100).toFixed(1)), recall: Number((rec * 100).toFixed(1)),
      totalGroundTruth: groundTruth.length, totalDetected: detected.length
    };
  }

  window.Peristal.DSP = {
    SAMPLE_RATE: SAMPLE_RATE,
    createBandpassFilter: createBandpassFilter,
    measureToneAttenuation: measureToneAttenuation,
    processFrontEndAndAdc: processFrontEndAndAdc,
    detectBursts: detectBursts,
    matchGroundTruth: matchGroundTruth,
    findDominantFrequency: findDominantFrequency
  };
})();
