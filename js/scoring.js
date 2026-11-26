/**
 * Peristal Virtual Prototype - Activity Index & Clinical Scenarios
 * Computes Activity Index, burst rate, rhythm score, and signal quality.
 * Provides four distinct synthetic clinical scenarios for concept demonstration.
 */

window.Peristal = window.Peristal || {};

(function() {
  // Calibrated reference energy constant for synthetic burst RMS
  var REF_ENERGY = 0.28;

  /**
   * Helper to clamp number between min and max.
   */
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  /**
   * Compute coefficient of variation (CV = stdDev / mean) of inter-burst intervals.
   */
  function computeInterBurstCv(events) {
    if (!events || events.length < 3) {
      return 1.0; // Fewer than 3 bursts -> no reliable rhythm
    }

    var intervals = [];
    for (var i = 1; i < events.length; i++) {
      intervals.push(events[i].startMs - events[i - 1].startMs);
    }

    var sum = 0;
    for (var j = 0; j < intervals.length; j++) {
      sum += intervals[j];
    }
    var mean = sum / intervals.length;
    if (mean <= 0) return 1.0;

    var sumSqDiff = 0;
    for (var k = 0; k < intervals.length; k++) {
      var diff = intervals[k] - mean;
      sumSqDiff += diff * diff;
    }
    var stdDev = Math.sqrt(sumSqDiff / intervals.length);
    return stdDev / mean;
  }

  /**
   * Compute Activity Index and sub-scores for an acquisition window.
   * @param {Array} events - Detected acoustic burst events
   * @param {number} windowSec - Duration of acquisition window in seconds
   * @param {number} contactPct - Contact slider percentage (0-100)
   * @param {number} noisePct - Noise slider percentage (0-100)
   * @param {boolean} enableMotion - Motion artifact toggle
   * @returns {Object} Score details
   */
  function computeScores(events, windowSec, contactPct, noisePct, enableMotion) {
    events = events || [];
    windowSec = windowSec || 20;
    contactPct = contactPct !== undefined ? contactPct : 95;
    noisePct = noisePct !== undefined ? noisePct : 10;
    enableMotion = !!enableMotion;

    var eventCount = events.length;
    var burstsPerMin = (eventCount / (windowSec / 60.0));

    // 1. Burst rate component: clamp(burstsPerMin / 8, 0, 1)
    var burstComponent = clamp(burstsPerMin / 8.0, 0, 1.0);

    // 2. Mean burst energy component
    var meanBurstEnergy = 0;
    if (eventCount > 0) {
      var totalEnergy = 0;
      for (var e = 0; e < eventCount; e++) {
        totalEnergy += (events[e].energy || 0);
      }
      meanBurstEnergy = totalEnergy / eventCount;
    }
    var energyComponent = clamp(meanBurstEnergy / REF_ENERGY, 0, 1.0);

    // 3. Rhythm component: 1 - clamp(CV, 0, 1), 0 if fewer than 3 bursts
    var rhythmComponent = 0;
    if (eventCount >= 3) {
      var cv = computeInterBurstCv(events);
      rhythmComponent = 1.0 - clamp(cv, 0, 1.0);
    }
    var rhythmScore = Math.round(rhythmComponent * 100);

    // Activity Index = round(100 * (0.50*burst + 0.30*energy + 0.20*rhythm))
    var rawIndex = 100.0 * (0.50 * burstComponent + 0.30 * energyComponent + 0.20 * rhythmComponent);
    var activityIndex = Math.round(clamp(rawIndex, 0, 100));

    // If contact is lost (<40%), activity index reading is 0
    if (contactPct < 40) {
      activityIndex = 0;
    }

    // Contact quality (0-100)
    var contactQuality = Math.round(clamp(contactPct, 0, 100));

    // Signal quality (0-100, degraded by poor contact, noise, and motion)
    var sqBase = (contactQuality * 0.5) + 50.0;
    var sqDeduction = (noisePct * 0.55) + (enableMotion ? 18.0 : 0.0);
    var signalQuality = Math.round(clamp(sqBase - sqDeduction, 0, 100));

    return {
      activityIndex: activityIndex,
      burstRate: Number(burstsPerMin.toFixed(1)),
      eventCount: eventCount,
      meanBurstEnergy: Number(meanBurstEnergy.toFixed(4)),
      burstComponent: Number(burstComponent.toFixed(3)),
      energyComponent: Number(energyComponent.toFixed(3)),
      rhythmComponent: Number(rhythmComponent.toFixed(3)),
      rhythmScore: rhythmScore,
      signalQuality: signalQuality,
      contactQuality: contactQuality,
      disclaimer: "Synthetic demonstration score, not a clinical scale.",
      synthetic: true
    };
  }

  /**
   * Pre-configured scenarios definition.
   */
  var SCENARIOS = {
    NORMAL: {
      id: "normal",
      name: "Normal / Active",
      description: "Healthy post-recovery bowel sound pattern (~6 bursts/min, index 55-80).",
      burstRateBpm: 6.0,
      noiseLevel: 12,
      contactQuality: 96,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 48
    },
    POST_OP: {
      id: "post_op",
      name: "Post-op Recovery",
      description: "Progressive recovery from post-op hour 0 (1 burst/min) to hour 72 (7 bursts/min).",
      burstRateBpm: 4.0, // calculated dynamically from postOpHour
      noiseLevel: 15,
      contactQuality: 92,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 36
    },
    LOW_ACTIVITY: {
      id: "low_activity",
      name: "Low Activity",
      description: "Hypothetical sustained quiescent motility (<25 demo index, ~0.5 bursts/min).",
      burstRateBpm: 0.5,
      noiseLevel: 10,
      contactQuality: 95,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 18
    },
    NOISY_WARD: {
      id: "noisy_ward",
      name: "Noisy Ward",
      description: "Realistic hospital ambient noise (70% noise, speech, infusion pump hum & motion).",
      burstRateBpm: 5.0,
      noiseLevel: 70,
      contactQuality: 88,
      gainDb: 20,
      enableSpeech: true,
      enablePump: true,
      enableMotion: true,
      postOpHour: 30
    },
    PATIENT_MOVEMENT: {
      id: "patient_movement",
      name: "Patient Movement",
      description: "High motion artifacts (<250 Hz swings & friction clicks) testing signal quality rejection.",
      burstRateBpm: 5.5,
      noiseLevel: 65,
      contactQuality: 78,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: true,
      postOpHour: 36
    },
    POOR_CONTACT: {
      id: "poor_contact",
      name: "Poor Sensor Contact",
      description: "Contact quality <40% triggers CONTACT_LOSS and suspends low-activity alerts.",
      burstRateBpm: 5.0,
      noiseLevel: 15,
      contactQuality: 25,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 36
    },
    LOW_BATTERY: {
      id: "low_battery",
      name: "Low Battery",
      description: "Simulates 16% remaining cell capacity (LOW BATTERY amber notice + LED indicator).",
      burstRateBpm: 6.0,
      noiseLevel: 12,
      contactQuality: 95,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 36,
      batteryOverride: 16
    },
    BLE_DISCONNECT: {
      id: "ble_disconnect",
      name: "Bluetooth Disconnection",
      description: "Simulates BLE link drop; tablet marks last reading STALE while pod buffers.",
      burstRateBpm: 5.5,
      noiseLevel: 15,
      contactQuality: 94,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 36,
      bleAction: "disconnect"
    },
    OFFLINE_BUFFERING: {
      id: "offline_buffering",
      name: "Offline Data Buffering",
      description: "Pod disconnects and buffers 4 consecutive windows in local 24h flash memory.",
      burstRateBpm: 5.0,
      noiseLevel: 15,
      contactQuality: 94,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 36,
      bleAction: "buffer_4"
    },
    RECONNECT_SYNC: {
      id: "reconnect_sync",
      name: "Reconnect & Sync",
      description: "Re-establishes virtual BLE and syncs buffered windows in chronological order.",
      burstRateBpm: 6.0,
      noiseLevel: 12,
      contactQuality: 95,
      gainDb: 20,
      enableSpeech: false,
      enablePump: false,
      enableMotion: false,
      postOpHour: 36,
      bleAction: "reconnect"
    }
  };

  /**
   * Calculate burst rate for Post-op Recovery scenario at a given post-op hour.
   * Rising from ~1 to ~7 across post-op hours 0-72.
   */
  function getPostOpBurstRate(hour) {
    var h = clamp(hour, 0, 72);
    return 1.0 + (h / 72.0) * 6.0;
  }

  // Export to global namespace
  window.Peristal.Scoring = {
    REF_ENERGY: REF_ENERGY,
    clamp: clamp,
    computeScores: computeScores,
    SCENARIOS: SCENARIOS,
    getPostOpBurstRate: getPostOpBurstRate
  };
})();
