// smoke-gc-keep.mjs — 005's boot clean-up never deletes a photo the stored
// chart still refers to (AI-464).
//
//   node Tools/seating-chart/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.
// 005 keeps every section in ONE chart under one key (seating-chart-v1), so
// there is no list to be missing from: the cases are a good chart, a chart cut
// off mid-text (which boot replaces with a fresh one and saves at once, so the
// text has to be read before that), and storage that throws.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const KEY = 'seating-chart-v1';
const chart = photo => ({
  __v: 1, active: 'p1', theme: 'light', zoom: 'fit', lastFirst: false, numbered: false, mirror: false,
  printNames: true, printPhotos: true, printViolations: true, currentQuarter: 'Q1',
  sections: [{
    id: 'p1', name: 'Period 3 World Cultures',
    students: [{ id: 's0', name: 'Ada Lovelace', note: '', flag: false, photo }],
    desks: [{ id: 'f0', x: 40, y: 110, rot: 0, locked: false }], assign: { f0: 's0' },
    apart: [], together: [], layouts: [], history: [],
  }],
});

await runGcKeep({
  code: '005', port: 10860, url: '/Tools/005-Seating%20Chart%20Generator.html', ns: 'seating',
  flag: '__seatingPhotosSettled', single: true,
  good: r => ({ [KEY]: chart(r) }),
  torn: r => ({ [KEY]: `{"__v":1,"sections":[{"id":"p1","students":[{"id":"s0","photo":"${r}","name":"cut o` }),
});
