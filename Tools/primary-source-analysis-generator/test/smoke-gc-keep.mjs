// smoke-gc-keep.mjs — 028's boot clean-up never deletes a uploaded image a saved
// record still refers to (AI-464).
//
//   node Tools/primary-source-analysis-generator/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const DATA = 'gvb-primary-source:data:';
const LIBRARY = 'gvb-primary-source:library';
const sheet = (name, image) => ({ name, imageDataUrl: image, imageCrop: { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, imageDetail: true });

await runGcKeep({
  code: '028', port: 10854, url: '/Tools/028-primary-source-analysis-generator.html', ns: 'psa',
  flag: '__psaImagesSettled', listKey: 'gvb-primary-source:list',
  good: r => ({ 'gvb-primary-source:list': ['Mill Strike'], 'gvb-primary-source:current': 'Mill Strike', [DATA + 'Mill Strike']: sheet('Mill Strike', r) }),
  /* a worksheet under its own key, and a source library, neither named in the list */
  unlisted: r => ({ [DATA + 'River Ferry']: sheet('River Ferry', r) }),
  torn: r => ({ [LIBRARY]: `[{"id":"src-seed","imageDataUrl":"${r}","title":"cut o` }),
});
