// smoke-gc-keep.mjs — 071's boot clean-up never deletes a picture a stored
// picture set still refers to (AI-464).
//
//   node Tools/picture-prompt-generator/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.
// 071 keeps every picture set under ONE key, so there is no list to be missing
// from: the cases are a good store, a store cut off mid-text, and storage that
// throws.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const KEY = 'ppg_images_v1';

await runGcKeep({
  code: '071', port: 10859, url: '/Tools/071-picture-prompt-generator.html', ns: 'ppg',
  flag: '__pictureImagesSettled', single: true,
  good: r => ({ [KEY]: { v: 2, activeId: 's1', sets: [{ id: 's1', name: 'Pictures', images: [{ id: 'i1', src: r, name: 'Mill' }] }] } }),
  torn: r => ({ [KEY]: `{"v":2,"activeId":"s1","sets":[{"id":"s1","images":[{"id":"i1","src":"${r}","name":"cut o` }),
});
