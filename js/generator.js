/**
 * Peristal Virtual Prototype - Synthetic Signal Generator
 * Generates synthetic acoustic bowel sounds and environmental interference.
 * Everything produced here is 100% synthetic for prototype demonstration.
 */

window.Peristal = window.Peristal || {};

(function() {
  var SAMPLE_RATE = 8000; // 8 kHz simulated acoustic sampling rate

  /**
   * Generate synthetic bowel sound window.
   * @param {Object} options Configuration parameters:
   *   - windowSec: Window length in seconds (default 20)
   *   - burstRateBpm: Target burst rate in bursts per minute (default 6)
   *   - noiseLevel: Noise intensity slider 0 to 100 (default 10)
   *   - enableBodyVibration: boolean (heartbeat & breathing)
   *   - enableSpeech: boolean (ward speech-like interference)
   *   - enablePump: boolean (clinical pump/alarm hum)
   *   - enableMotion: boolean (patient movement artifacts)
   *   - seed: optional seed to reset PRNG before generation
   * @returns {Object} { samples: Float32Array, groundTruth: Array, meta: Object }
   */
  function generateWindow(options) {
    var rng = window.Peristal.RNG;
    options = options || {};

    if (options.seed !== undefined) {
      rng.setSeed(options.seed);
    }

    var windowSec = options.windowSec || 20;
    var burstRateBpm = options.burstRateBpm !== undefined ? options.burstRateBpm : 6;
    var noiseLevel = (options.noiseLevel !== undefined ? options.noiseLevel : 10) / 100.0;
    var enableBodyVib = options.enableBodyVibration !== false;
    var enableSpeech = !!options.enableSpeech;
    var enablePump = !!options.enablePump;
    var enableMotion = !!options.enableMotion;

    var numSamples = Math.floor(windowSec * SAMPLE_RATE);
    var samples = new Float32Array(numSamples);
    var groundTruth = [];

    // 1. Generate bowel sound bursts
    // Compute target burst count based on burst rate and window duration
    var expectedBursts = (burstRateBpm / 60.0) * windowSec;
    // Allow Poisson-like count variation (at least 0)
    var count = Math.max(0, Math.round(expectedBursts + (rng.random() - 0.5) * Math.sqrt(Math.max(1, expectedBursts))));
    if (burstRateBpm <= 0.5 && expectedBursts < 0.5) {
      // For low activity scenario (0.5 bpm), occasionally 0 or 1 burst per 20s
      count = rng.random() < (expectedBursts) ? 1 : 0;
    }

    // Schedule burst start times with at least 150 ms minimum gap
    var burstStartTimesMs = [];
    var minGapMs = 150;
    var attempts = 0;
    var maxAttempts = count * 50 + 100;

    while (burstStartTimesMs.length < count && attempts < maxAttempts) {
      attempts++;
      // Keep burst within the window margin (leave 350 ms at the end)
      var maxStartMs = Math.max(0, (windowSec * 1000) - 350);
      var candidateMs = rng.randomRange(50, maxStartMs);
      var collision = false;
      for (var b = 0; b < burstStartTimesMs.length; b++) {
        if (Math.abs(candidateMs - burstStartTimesMs[b]) < minGapMs + 300) {
          collision = true;
          break;
        }
      }
      if (!collision) {
        burstStartTimesMs.push(candidateMs);
      }
    }
    // Sort bursts chronologically
    burstStartTimesMs.sort(function(a, b) { return a - b; });

    // Synthesize each burst
    for (var i = 0; i < burstStartTimesMs.length; i++) {
      var startMs = burstStartTimesMs[i];
      var durationMs = rng.randomRange(40, 300);
      var amplitude = (burstRateBpm <= 0.6) ? rng.randomRange(0.06, 0.14) : rng.randomRange(0.20, 0.90);
      var durationSamples = Math.floor((durationMs / 1000.0) * SAMPLE_RATE);
      var startSample = Math.floor((startMs / 1000.0) * SAMPLE_RATE);

      // Pick 3 random sine frequencies in the 200-1000 Hz band
      var f1 = rng.randomRange(220, 400);
      var f2 = rng.randomRange(420, 700);
      var f3 = rng.randomRange(720, 950);
      var phase1 = rng.randomRange(0, Math.PI * 2);
      var phase2 = rng.randomRange(0, Math.PI * 2);
      var phase3 = rng.randomRange(0, Math.PI * 2);
      var centerFreqHz = Math.round((f1 + f2 + f3) / 3);

      var attackDurationMs = Math.min(15, durationMs * 0.15);
      var attackSamples = Math.max(2, Math.floor((attackDurationMs / 1000.0) * SAMPLE_RATE));

      // Synthesize burst samples
      for (var s = 0; s < durationSamples; s++) {
        var idx = startSample + s;
        if (idx >= numSamples) break;

        var tSec = s / SAMPLE_RATE;
        // Fast attack, exponential decay envelope
        var env = 0;
        if (s < attackSamples) {
          env = (s / attackSamples);
        } else {
          var decayT = (s - attackSamples) / Math.max(1, durationSamples - attackSamples);
          env = Math.exp(-3.5 * decayT);
        }

        // 3 sine components
        var sines = (0.45 * Math.sin(2 * Math.PI * f1 * tSec + phase1) +
                     0.35 * Math.sin(2 * Math.PI * f2 * tSec + phase2) +
                     0.20 * Math.sin(2 * Math.PI * f3 * tSec + phase3));

        // Short broadband transient at onset (first 10 ms)
        var transient = 0;
        if (s < Math.floor(0.010 * SAMPLE_RATE)) {
          transient = rng.randomGaussian(0, 0.3) * (1.0 - (s / (0.010 * SAMPLE_RATE)));
        }

        var sampleVal = amplitude * env * (sines + transient);
        samples[idx] += sampleVal;
      }

      // Record hidden ground truth
      groundTruth.push({
        eventId: "burst_" + (i + 1),
        startMs: Math.round(startMs),
        durationMs: Math.round(durationMs),
        centerFrequencyHz: centerFreqHz,
        amplitude: Number(amplitude.toFixed(3)),
        type: "synthetic_bowel_burst"
      });
    }

    // 2. Add Interference Sources (scaled by noiseLevel slider)
    // Baseline background thermal/acoustic sensor hiss
    var baseHiss = 0.01 + 0.05 * noiseLevel;
    for (var n = 0; n < numSamples; n++) {
      samples[n] += rng.randomGaussian(0, baseHiss);
    }

    // a) Body vibration: low frequency 20-180 Hz (heartbeat ~1.2 Hz + breathing ~0.25 Hz)
    if (enableBodyVib && noiseLevel > 0.01) {
      var hrFreq = 1.2; // 72 bpm
      var breathFreq = 0.25; // 15 breaths/min
      var bodyGain = (0.08 + 0.25 * noiseLevel);
      for (var iVib = 0; iVib < numSamples; iVib++) {
        var t = iVib / SAMPLE_RATE;
        // Breathing envelope modulation
        var breathMod = 0.6 + 0.4 * Math.sin(2 * Math.PI * breathFreq * t);
        // Heartbeat thumps: periodic pulsed low frequency thump (60 Hz & 90 Hz)
        var hrPhase = (t * hrFreq) % 1.0;
        var hrThump = 0;
        if (hrPhase < 0.12) {
          var thumpEnv = Math.sin((hrPhase / 0.12) * Math.PI);
          hrThump = thumpEnv * Math.sin(2 * Math.PI * 65 * t);
        }
        var chestRumble = 0.5 * Math.sin(2 * Math.PI * 35 * t) + 0.3 * Math.sin(2 * Math.PI * 85 * t);
        samples[iVib] += bodyGain * breathMod * (hrThump * 1.5 + chestRumble * 0.4);
      }
    }

    // b) Speech-like: band-limited 100-3000 Hz with 4 Hz syllable modulation in random bursts
    if (enableSpeech && noiseLevel > 0.01) {
      var speechGain = 0.15 * noiseLevel;
      // Trigger a couple of speech segments in the window
      var speechSegments = [
        { start: Math.floor(numSamples * 0.15), len: Math.floor(SAMPLE_RATE * 3.5) },
        { start: Math.floor(numSamples * 0.60), len: Math.floor(SAMPLE_RATE * 4.0) }
      ];
      for (var sIdx = 0; sIdx < speechSegments.length; sIdx++) {
        var seg = speechSegments[sIdx];
        for (var sp = 0; sp < seg.len; sp++) {
          var targetIdx = seg.start + sp;
          if (targetIdx >= numSamples) break;
          var tSp = sp / SAMPLE_RATE;
          // 4 Hz syllable modulation
          var syllable = 0.5 * (1 + Math.sin(2 * Math.PI * 4 * tSp));
          // Formant-like sine mix (300, 800, 2200 Hz) + modulated noise
          var speechTone = 0.4 * Math.sin(2 * Math.PI * 320 * tSp) +
                           0.3 * Math.sin(2 * Math.PI * 850 * tSp) +
                           0.3 * Math.sin(2 * Math.PI * 2100 * tSp);
          var speechNoise = rng.randomGaussian(0, 0.4);
          samples[targetIdx] += speechGain * syllable * (speechTone * 0.6 + speechNoise * 0.4);
        }
      }
    }

    // c) Pump / Ward Alarm: 120 Hz hum with harmonics up to 1.2 kHz, amplitude modulated
    if (enablePump && noiseLevel > 0.01) {
      var pumpGain = 0.18 * noiseLevel;
      for (var p = 0; p < numSamples; p++) {
        var tP = p / SAMPLE_RATE;
        // Slow cyclical pump motor stroke modulation (~0.8 Hz)
        var pumpCycle = 0.7 + 0.3 * Math.sin(2 * Math.PI * 0.8 * tP);
        // Harmonics of 120 Hz
        var hum = 0.5 * Math.sin(2 * Math.PI * 120 * tP) +
                  0.3 * Math.sin(2 * Math.PI * 240 * tP) +
                  0.25 * Math.sin(2 * Math.PI * 480 * tP) +
                  0.2 * Math.sin(2 * Math.PI * 960 * tP) +
                  0.15 * Math.sin(2 * Math.PI * 1200 * tP);
        samples[p] += pumpGain * pumpCycle * hum;
      }
    }

    // d) Motion artifact: occasional large low-frequency transients below ~250 Hz + broadband click
    if (enableMotion && noiseLevel > 0.01) {
      var motionEvents = Math.max(1, Math.round(windowSec / 8));
      for (var m = 0; m < motionEvents; m++) {
        var motionStartMs = rng.randomRange(1000, Math.max(1200, (windowSec * 1000) - 1000));
        var motionDurMs = rng.randomRange(200, 600);
        var motionStartSample = Math.floor((motionStartMs / 1000.0) * SAMPLE_RATE);
        var motionDurSamples = Math.floor((motionDurMs / 1000.0) * SAMPLE_RATE);
        var motionAmp = 0.5 * noiseLevel;

        for (var ms = 0; ms < motionDurSamples; ms++) {
          var mIdx = motionStartSample + ms;
          if (mIdx >= numSamples) break;
          var tM = ms / SAMPLE_RATE;
          var mEnv = Math.sin((ms / motionDurSamples) * Math.PI);
          // Large low freq swing (30 Hz) + sharp rub click
          var lowSwing = Math.sin(2 * Math.PI * 28 * tM);
          var rubClick = (ms < 120) ? rng.randomGaussian(0, 0.8) : 0;
          samples[mIdx] += motionAmp * mEnv * (lowSwing * 1.2 + rubClick * 0.5);
        }
      }
    }

    return {
      samples: samples,
      groundTruth: groundTruth,
      meta: {
        sampleRate: SAMPLE_RATE,
        windowSec: windowSec,
        burstCount: groundTruth.length,
        synthetic: true
      }
    };
  }

  // Export to global namespace
  window.Peristal.Generator = {
    SAMPLE_RATE: SAMPLE_RATE,
    generateWindow: generateWindow
  };
})();
