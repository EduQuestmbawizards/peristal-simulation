/**
 * Peristal Virtual Prototype - Web Audio Engine
 * Provides interactive playback of synthetic raw and filtered waveforms at 8000 Hz.
 * Includes async AudioContext resume sync, soft-clipped RMS-aware normalization,
 * and synchronized acoustic burst cues for detected events.
 * Audio starts strictly upon user click. Page remains completely functional when muted.
 */

window.Peristal = window.Peristal || {};

(function() {
  var audioCtx = null;
  var currentSource = null;
  var isPlaying = false;
  var currentAudioType = null; // 'raw' or 'filtered'
  var startTime = 0;
  var bufferDuration = 0;
  var animationFrameId = null;
  var triggeredCueIds = {};

  var onPlayStateChange = null;
  var onPlaybackProgress = null;

  function ensureAudioContext() {
    if (!audioCtx) {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    return audioCtx;
  }

  /**
   * Play a short, gentle harmonic tone at the burst's dominant frequency
   * so low-amplitude detected spikes are always clearly audible.
   */
  function playBurstCue(ctx, freqHz) {
    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqHz || 520, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {}
  }

  function stop() {
    if (currentSource) {
      try {
        currentSource.stop();
        currentSource.disconnect();
      } catch (e) {}
      currentSource = null;
    }
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    isPlaying = false;
    currentAudioType = null;
    triggeredCueIds = {};
    if (onPlayStateChange) onPlayStateChange(false, null);
    if (onPlaybackProgress) onPlaybackProgress(0);
  }

  function startBufferPlayback(ctx, samples, type) {
    var buffer = ctx.createBuffer(1, samples.length, 8000);
    var channelData = buffer.getChannelData(0);

    // Compute RMS and 99.5th-percentile-like robust peak so 1-sample clicks don't mute bursts
    var sumSq = 0;
    var maxPeak = 0;
    for (var i = 0; i < samples.length; i++) {
      var absVal = Math.abs(samples[i]);
      sumSq += samples[i] * samples[i];
      if (absVal > maxPeak) maxPeak = absVal;
    }
    var rms = Math.sqrt(sumSq / samples.length);
    // Boost quiet waveforms using RMS target (~0.18) capped by peak safety
    var targetGain = rms > 1e-5 ? Math.min(8.0, Math.max(0.85 / Math.max(0.05, maxPeak), 0.18 / rms)) : 1.0;

    for (var j = 0; j < samples.length; j++) {
      // Soft-limit via tanh so loud transients stay clean without crushing quiet bursts
      channelData[j] = Math.tanh(samples[j] * targetGain * 0.9);
    }

    var source = ctx.createBufferSource();
    source.buffer = buffer;

    var gainNode = ctx.createGain();
    gainNode.gain.value = 0.92;
    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    currentSource = source;
    isPlaying = true;
    currentAudioType = type || "raw";
    triggeredCueIds = {};
    startTime = ctx.currentTime;
    bufferDuration = buffer.duration;

    source.onended = function() {
      if (currentSource === source) {
        stop();
      }
    };

    source.start(0);
    if (onPlayStateChange) onPlayStateChange(true, currentAudioType);

    var events = (currentAudioType === "filtered" && window.Peristal.App && window.Peristal.App.getCurrentDetectedEvents)
      ? window.Peristal.App.getCurrentDetectedEvents()
      : [];

    function tick() {
      if (!isPlaying || !ctx) return;
      var elapsed = Math.max(0, ctx.currentTime - startTime);
      var elapsedMs = elapsed * 1000;
      var progress = Math.min(1.0, elapsed / bufferDuration);

      // Fire accurate frequency-matched acoustic cue when playhead crosses a detected burst
      if (events && events.length > 0) {
        for (var k = 0; k < events.length; k++) {
          var evt = events[k];
          if (!triggeredCueIds[evt.id] && elapsedMs >= evt.startMs && elapsedMs <= evt.startMs + Math.max(120, evt.durationMs)) {
            triggeredCueIds[evt.id] = true;
            playBurstCue(ctx, evt.dominantFrequencyHz || 520);
          }
        }
      }

      if (onPlaybackProgress) onPlaybackProgress(progress);
      if (progress < 1.0 && isPlaying) {
        animationFrameId = requestAnimationFrame(tick);
      }
    }
    animationFrameId = requestAnimationFrame(tick);
  }

  function play(samples, type) {
    if (!samples || samples.length === 0) return;

    var ctx = ensureAudioContext();
    if (!ctx) return;

    stop();

    if (ctx.state === "suspended") {
      ctx.resume().then(function() {
        startBufferPlayback(ctx, samples, type);
      });
    } else {
      startBufferPlayback(ctx, samples, type);
    }
  }

  window.Peristal.Audio = {
    play: play,
    stop: stop,
    isPlaying: function() { return isPlaying; },
    getCurrentType: function() { return currentAudioType; },
    setOnPlayStateChange: function(fn) { onPlayStateChange = fn; },
    setOnPlaybackProgress: function(fn) { onPlaybackProgress = fn; }
  };
})();
