// smoke-gc-keep.mjs — 064's boot clean-up never deletes a photo a saved
// record still refers to (AI-464).
//
//   node Tools/historical-trading-card-maker/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const DATA = 'htcm:data:';
const deck = photo => ({
  v: 2, settings: { size: 'standard', theme: 'classic' },
  cards: [{ id: 'a', name: 'Augustus', image: { src: photo, w: 1, h: 1, crop: { x: 0.25, y: 0.75, scale: 2 }, shape: 'shield', filter: 'sepia' },
    stats: [{ label: 'Born', value: '1800' }], facts: ['A fact.'],
    meta: { rarity: 'common', setName: '', cardNo: 0, setSize: 0, stars: 0 }, theme: null }],
});

await runGcKeep({
  code: '064', port: 10852, url: '/Tools/064-historical-trading-card-maker.html', ns: 'htcm',
  flag: '__photosSettled', listKey: 'htcm:list',
  good: r => ({ 'htcm:list': ['Rome'], 'htcm:current': 'Rome', [DATA + 'Rome']: deck(r) }),
  unlisted: r => ({ [DATA + 'Greece']: deck(r) }),
  torn: r => ({ [DATA + 'Torn']: `{"v":2,"cards":[{"image":{"src":"${r}","w":1},"name":"cut o` }),
});
