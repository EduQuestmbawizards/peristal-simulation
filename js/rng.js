/**
 * Peristal Virtual Prototype - Seeded Random Number Generator
 * Uses mulberry32 algorithm: deterministic 32-bit PRNG.
 * Same seed + same calls = exact identical pseudo-random sequence.
 */

window.Peristal = window.Peristal || {};

(function() {
  // Internal state of the PRNG
  var currentSeed = 42;
  var state = 42;

  /**
   * Set seed for the PRNG.
   * @param {number} seed - Integer seed value.
   */
  function setSeed(seed) {
    currentSeed = Math.floor(seed) || 1;
    state = currentSeed;
  }

  /**
   * Get current seed value.
   * @returns {number}
   */
  function getSeed() {
    return currentSeed;
  }

  /**
   * Mulberry32 core step: returns float in [0, 1).
   * @returns {number}
   */
  function random() {
    state |= 0;
    state = (state + 0x6D2B79F5) | 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns a random float between min and max.
   */
  function randomRange(min, max) {
    return min + (max - min) * random();
  }

  /**
   * Returns a random integer between min and max (inclusive).
   */
  function randomInt(min, max) {
    return Math.floor(randomRange(min, max + 1));
  }

  /**
   * Box-Muller transform for zero-mean unit-variance Gaussian noise.
   */
  function randomGaussian(mean, stdDev) {
    mean = mean || 0;
    stdDev = stdDev !== undefined ? stdDev : 1;
    var u1 = random();
    var u2 = random();
    while (u1 <= 1e-7) { // Avoid log(0)
      u1 = random();
    }
    var z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * stdDev;
  }

  // Export to global namespace
  window.Peristal.RNG = {
    setSeed: setSeed,
    getSeed: getSeed,
    random: random,
    randomRange: randomRange,
    randomInt: randomInt,
    randomGaussian: randomGaussian
  };
})();
