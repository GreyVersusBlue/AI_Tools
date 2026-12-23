// smoke-gc-keep.mjs — 057's boot clean-up never deletes a specimen picture a
// stored key still refers to (AI-464).
//
//   node Tools/dichotomous-key-builder/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.
// 057 keeps every key in ONE library under one key, so there is no list to be
// missing from: the cases are a good library, a library cut off mid-text, and
// storage that throws.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const KEY = 'dkb_key_v1';
const entry = image => ({ id: 'k1', name: 'Leaves', title: 'Leaves', steps: [], specimenImages: { oak: image } });

await runGcKeep({
  code: '057', port: 10858, url: '/Tools/057-dichotomous-key-builder.html', ns: 'dkb',
  flag: '__dkbPicturesSettled', single: true,
  good: r => ({ [KEY]: { v: 2, data: { current: 'k1', list: [entry(r)] } } }),
  torn: r => ({ [KEY]: `{"v":2,"data":{"current":"k1","list":[{"id":"k1","specimenImages":{"oak":"${r}"},"steps":[{"cut o` }),
});
