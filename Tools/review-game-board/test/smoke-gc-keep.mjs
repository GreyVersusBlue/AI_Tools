// smoke-gc-keep.mjs — 030's boot clean-up never deletes a clue picture a saved
// record still refers to (AI-464).
//
//   node Tools/review-game-board/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const DATA = 'gvb-review-board:data:';
const board = (name, image) => ({
  name, categories: [{ name: 'Maps', clues: [{ points: 100, question: 'An invented question?', answer: 'An answer', used: false, dailyDouble: false, image }] }],
  teams: [{ name: 'Team 1', score: 0 }, { name: 'Team 2', score: 0 }],
  dailyDoubleEnabled: false, lightningRoundEnabled: false, lightningRoundSeconds: 15,
});

await runGcKeep({
  code: '030', port: 10853, url: '/Tools/030-review-game-board.html', ns: 'rgb',
  flag: '__clueImagesSettled', listKey: 'gvb-review-board:list',
  good: r => ({ 'gvb-review-board:list': ['Rivers'], 'gvb-review-board:current': 'Rivers', [DATA + 'Rivers']: board('Rivers', r) }),
  unlisted: r => ({ [DATA + 'Deltas']: board('Deltas', r) }),
  torn: r => ({ [DATA + 'Torn']: `{"name":"Torn","categories":[{"clues":[{"image":"${r}","question":"cut o` }),
});
