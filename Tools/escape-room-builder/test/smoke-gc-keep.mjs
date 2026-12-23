// smoke-gc-keep.mjs — 019's boot clean-up never deletes a clue image a stored
// room still refers to (AI-464).
//
//   node Tools/escape-room-builder/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.
// 019 keeps every room under ONE key, so there is no list to be missing from:
// the cases are a good store, a store cut off mid-text, and storage that throws.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const KEY = 'escape-room-builder:rooms';
const station = image => ({
  clue: 'What river runs past the ziggurat?', answers: 'euphrates', hint: '', next: null, image, type: 'text', hintCost: 0, awardLetter: '',
  cipherPlain: '', cipherShift: 0, maxAttempts: 0, numericTolerance: null,
});
const room = image => ({
  name: 'Vault of Ur', roomId: 'vaultur001', stations: [station(image)], cardsPerPage: '4', ecLevel: 'Q', showNumber: true, randomizeStart: false,
  countdownEnabled: false, countdownMinutes: 20, storyIntro: '', packetCardsPerPage: '2',
});

await runGcKeep({
  code: '019', port: 10857, url: '/Tools/019-escape-room-builder.html', ns: 'escape-room',
  flag: '__escapeImagesSettled', single: true,
  good: r => ({ [KEY]: { current: 'Vault of Ur', sets: { 'Vault of Ur': room(r) } } }),
  torn: r => ({ [KEY]: `{"v":1,"data":{"current":"Vault of Ur","sets":{"Vault of Ur":{"stations":[{"image":"${r}","clue":"cut o` }),
});
