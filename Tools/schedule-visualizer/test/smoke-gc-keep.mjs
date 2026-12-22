// smoke-gc-keep.mjs — 035's boot clean-up never deletes a trace image a stored
// blueprint, snapshot or set-aside copy still refers to (AI-464).
//
//   node Tools/schedule-visualizer/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.
// 035 already reads every `stviz*` key as raw text (bootTraceImages in the
// page), so this suite is the proof rather than a fix: a good blueprint, a
// blueprint cut off mid-text, and storage that throws.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const KEY = 'stviz_blueprint';
const floor = (id, label, image) => ({
  id, label, gridCols: 20, gridRows: 12, cells: [], heatExcludeZones: [],
  traceImage: image ? { dataUrl: image, opacity: 0.5, scale: 1, offsetX: 0, offsetY: 0 } : null,
});
const blueprint = image => ({
  version: 5, savedAt: '2026-09-01T12:00:00.000Z', gridCols: 20, gridRows: 12, cells: [],
  staircasePairs: [], heatExcludeZones: [],
  floors: [floor('floor_0', 'Floor 1', image), floor('floor_1', 'Floor 2', null)],
  activeFloorIdx: 0, crossFloorPairs: [],
  settings: { schoolName: 'Larkspur Middle', gridSize: 24, gridCols: 20, gridRows: 12 },
});

await runGcKeep({
  code: '035', port: 10861, url: '/Tools/035-schedule-visualizer.html', ns: 'stviz-trace',
  flag: '__traceImagesSettled', single: true,
  good: r => ({ [KEY]: blueprint(r) }),
  torn: r => ({ [KEY]: `{"version":5,"floors":[{"id":"floor_0","traceImage":{"dataUrl":"${r}","opacity":0.5,"sc` }),
});
