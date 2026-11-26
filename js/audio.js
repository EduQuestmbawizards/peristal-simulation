/**
 * Peristal Virtual Prototype - Web Audio Engine
 * Provides interactive playback of synthetic raw and filtered waveforms at 8000 Hz.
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

  // Listeners
  var onPlayStateChange = null;
  var onPlaybackProgress = null;

  /**
   * Ensure AudioContext is instantiated and resumed following a user gesture.
   */
  function initAudioContext() {
    if (!audioCtx) {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  /**
   * Stop current audio playback if running.
   */
  function stop() {
    if (currentSource) {
      try {
        currentSource.stop();
        currentSource.disconnect();
      } catch (e) {
        // already stopped
      }
      currentSource = null;
    }
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    isPlaying = false;
    currentAudioType = null;
    if (onPlayStateChange) onPlayStateChange(false, null);
    if (onPlaybackProgress) onPlaybackProgress(0);
  }

  /**
   * Play Float32Array samples at 8000 Hz.
   * @param {Float32Array} samples
   * @param {string} type - 'raw' or 'filtered'
   */
  function play(samples, type) {
    if (!samples || samples.length === 0) return;

    var ctx = initAudioContext();
    if (!ctx) return;

    stop();

    var buffer = ctx.createBuffer(1, samples.length, 8000);
    var channelData = buffer.getChannelData(0);

    // Apply gentle soft normalization to avoid ear fatigue
    var maxPeak = 0;
    for (var i = 0; i < samples.length; i++) {
      var absVal = Math.abs(samples[i]);
      if (absVal > maxPeak) maxPeak = absVal;
    }
    var gainFactor = maxPeak > 0 ? (0.6 / Math.max(0.6, maxPeak)) : 1.0;

    for (var j = 0; j < samples.length; j++) {
      channelData[j] = samples[j] * gainFactor;
    }

    var source = ctx.createBufferSource();
    source.buffer = buffer;

    // Connect through master gain
    var gainNode = ctx.createGain();
    gainNode.gain.value = 0.8;
    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    currentSource = source;
    isPlaying = true;
    currentAudioType = type || "raw";
    startTime = ctx.currentTime;
    bufferDuration = buffer.duration;

    source.onended = function() {
      if (currentSource === source) {
        stop();
      }
    };

    source.start(0);
    if (onPlayStateChange) onPlayStateChange(true, currentAudioType);

    // Playback progress ticker for waveform playhead sync
    function tick() {
      if (!isPlaying || !ctx) return;
      var elapsed = ctx.currentTime - startTime;
      var progress = Math.min(1.0, elapsed / bufferDuration);
      if (onPlaybackProgress) onPlaybackProgress(progress);
      if (progress < 1.0 && isPlaying) {
        animationFrameId = requestAnimationFrame(tick);
      }
    }
    animationFrameId = requestAnimationFrame(tick);
  }

  // Export to global namespace
  window.Peristal.Audio = {
    play: play,
    stop: stop,
    isPlaying: function() { return isPlaying; },
    getCurrentType: function() { return currentAudioType; },
    setOnPlayStateChange: function(fn) { onPlayStateChange = fn; },
    setOnPlaybackProgress: function(fn) { onPlaybackProgress = fn; }
  };
})();
