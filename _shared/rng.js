/* rng.js — one seeded random-number generator for the whole site (G04 step 1, AI-154).
   Publishes window.Rng (globalThis in Node, so an ES module reaches it with
   `import '../../_shared/rng.js'` and reads globalThis.Rng, as list-sentence.js does).

     Rng.make(seed)          seed == null (null or undefined) -> Math.random itself, unseeded;
                             any other seed -> Rng.mulberry32(seed). The `makeRng(seed)` that
                             026 (mdg-generate.js, mdg-selfcheck.js), 061 and 081 each kept.
     Rng.mulberry32(seed)    always seeded: a function returning floats in [0, 1). The seed is
                             taken as `seed >>> 0`, so a negative or fractional seed is folded
                             to a 32-bit unsigned integer the way every old copy did.
     Rng.int(rng, min, max)  a whole number from min to max inclusive (the old randInt).
     Rng.pick(rng, arr)      one element of arr (the old pick; arr must not be empty).

   The generator is mulberry32. The site had two spellings of it: the `makeRng` one
   (`state |= 0; state = (state + 0x6D2B79F5) | 0`) and the `mulberry32` one
   (`a = (a + 0x6D2B79F5) >>> 0`). They differ only in whether the state is held as a signed
   or an unsigned 32-bit number; Math.imul and the bitwise operators read both as the same
   bits, so the draws are identical. Tools/rng/test/rng.test.mjs proves it over 2,000 seeds
   x 1,000 draws against both old bodies, frozen in the test.

   Still on a local copy, for a later row: the `mulberry32` copies in 046, 062, 086,
   timeline-builder/tlb-worksheet.js, behavior-points-tracker/teams.js,
   cognates-false-friends-builder/cffb-worksheets.js and vocab-flashcard-generator/vfg-printables.js.
   Pure: no DOM, no storage. Never use it for anything secret. */
(function (root) {
  'use strict';

  function mulberry32(seed) {
    var state = seed >>> 0;
    return function () {
      state |= 0; state = (state + 0x6D2B79F5) | 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function make(seed) {
    if (seed == null) return Math.random;
    return mulberry32(seed);
  }

  function int(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function pick(rng, arr) {
    return arr[int(rng, 0, arr.length - 1)];
  }

  root.Rng = { make: make, mulberry32: mulberry32, int: int, pick: pick };
})(typeof window !== 'undefined' ? window : globalThis);
