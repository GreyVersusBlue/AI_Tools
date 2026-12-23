// smoke-gc-keep.mjs — 042's boot clean-up never deletes a logo or signature a saved
// record still refers to (AI-464).
//
//   node Tools/certificate-award-maker/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const DATA = 'gvb-certificate-maker:data:';
const preset = (name, extra = {}) => ({
  name, theme: 'elegant', border: 'double-line', logo: '', mode: 'single', studentName: 'Avery Quill',
  batchNames: '', awardTitle: 'Certificate of Achievement', awardTitleCustom: '', reason: '', certDate: '2026-09-28',
  signature: 'Ms. Invented', signatureImage: '', qrUrl: '', orientation: 'landscape', perPage: 1,
  showGuides: false, stockInset: 0, ...extra,
});

await runGcKeep({
  code: '042', port: 10855, url: '/Tools/042-certificate-award-maker.html', ns: 'cam',
  flag: '__camImagesSettled', listKey: 'gvb-certificate-maker:list',
  good: r => ({ 'gvb-certificate-maker:list': ['Honor Roll'], 'gvb-certificate-maker:current': 'Honor Roll', [DATA + 'Honor Roll']: preset('Honor Roll', { logo: r }) }),
  unlisted: r => ({ [DATA + 'Science Fair']: preset('Science Fair', { signatureImage: r }) }),
  torn: r => ({ [DATA + 'Torn']: `{"name":"Torn","logo":"${r}","title":"cut o` }),
});
