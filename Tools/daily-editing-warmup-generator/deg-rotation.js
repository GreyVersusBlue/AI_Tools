/* Daily Editing / DOL Warm-Up Generator — the no-repeat rotation (E02, Path 12 part 1).

   Since WE12 (AI-483) this file is a thin wrapper: the rule itself lives in _shared/no-repeat.js (NoRepeat),
   which 055, 132, 133, 135 and 162 share, and DegRotation is NoRepeat.bind('deg') with nothing added or taken
   away. Load _shared/no-repeat.js first. The stored shape is unchanged:

     state = { ids: [sentence id, ...], cycles: n, by?: { list: n } }     stored as `deg_seen_v1`

   The API and its rules (clean, unseen, next, mark, restart, order, pick, progress, label) are written in the
   header of _shared/no-repeat.js. deg-rotation.test.mjs pins them; Tools/no-repeat/test/wrapper-compat.test.mjs
   holds this wrapper equal to the file it replaced. Nothing here knows what a sentence says. */
(function (global) {
  'use strict';
  var N = global.NoRepeat.bind('deg');
  global.DegRotation = {
    clean: N.clean, unseen: N.unseen, next: N.next, mark: N.mark, restart: N.restart,
    order: N.order, pick: N.pick, progress: N.progress, label: N.label, MAX_IDS: N.MAX_IDS
  };
})(typeof window !== 'undefined' ? window : globalThis);
