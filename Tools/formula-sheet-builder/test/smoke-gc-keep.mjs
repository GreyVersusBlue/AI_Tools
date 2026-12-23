// smoke-gc-keep.mjs — 041's boot clean-up never deletes a diagram a saved
// record still refers to (AI-464).
//
//   node Tools/formula-sheet-builder/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const DATA = 'gvb-formula-sheet:data:';
const sheet = (name, image) => ({
  name, title: name + ' reference', columns: 2, pageSize: 'full', allowedOnly: false, assessment: '',
  items: [{ name: 'An invented formula', expression: 'a = b', note: '', image, workedExample: '', allowed: true, variables: [] }],
});

await runGcKeep({
  code: '041', port: 10851, url: '/Tools/041-formula-sheet-builder.html', ns: 'fsb',
  flag: '__formulaImagesSettled', listKey: 'gvb-formula-sheet:list',
  good: r => ({ 'gvb-formula-sheet:list': ['Circles'], 'gvb-formula-sheet:current': 'Circles', [DATA + 'Circles']: sheet('Circles', r) }),
  unlisted: r => ({ [DATA + 'Prisms']: sheet('Prisms', r) }),
  torn: r => ({ [DATA + 'Torn']: `{"name":"Torn","items":[{"image":"${r}","name":"cut o` }),
});
