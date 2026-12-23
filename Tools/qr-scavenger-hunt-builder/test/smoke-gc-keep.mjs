// smoke-gc-keep.mjs — 018's boot clean-up never deletes a station picture a
// stored hunt still refers to (AI-464).
//
//   node Tools/qr-scavenger-hunt-builder/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.
// 018 keeps every hunt under ONE key, so there is no list to be missing from:
// the cases are a good store, a store cut off mid-text, and storage that throws.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';
import * as F from '../../stations/test/_fixtures.mjs';

const KEY = 'qr-scavenger-hunt-sets';
const hunt = image => { const h = F.H2(); h.name = 'Pictures'; h.stations[0].image = image; return h; };

await runGcKeep({
  code: '018', port: 10856, url: '/Tools/018-qr-scavenger-hunt-builder.html', ns: 'scavenger-hunt',
  flag: '__huntImagesSettled', single: true,
  good: r => ({ [KEY]: { current: 'Pictures', sets: { Pictures: hunt(r) } } }),
  torn: r => ({ [KEY]: `{"current":"Pictures","sets":{"Pictures":{"name":"Pictures","stations":[{"label":"x","image":"${r}","content":"cut o` }),
});
