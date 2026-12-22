// smoke-gc-keep.mjs — 015's boot clean-up never deletes a photo a saved
// timeline still refers to (AI-464).
//
//   node Tools/timeline-builder/test/smoke-gc-keep.mjs
//
// Shared runner and the list of cases: Tools/media/test/_gc-keep-harness.mjs.

import { runGcKeep } from '../../media/test/_gc-keep-harness.mjs';

const DATA = 'gvb-timeline:data:';
const tl = (name, photo) => ({
  name, title: name, lineStyle: 'solid', compactLabels: false, scaleMode: 'linear',
  events: [{ id: 1, track: 0, title: 'An invented event', yearStart: 1800, yearEnd: null, category: null,
    place: null, displayDate: null, description: '', photo }],
  eras: [], tracks: [{ id: 0, name: 'Track A' }], compareWith: null,
});

await runGcKeep({
  code: '015', port: 10850, url: '/Tools/015-timeline-builder.html', ns: 'tlb',
  flag: '__timelinePhotosSettled', listKey: 'gvb-timeline:list',
  good: r => ({ 'gvb-timeline:list': ['Rivers'], 'gvb-timeline:current': 'Rivers', [DATA + 'Rivers']: tl('Rivers', r) }),
  unlisted: r => ({ [DATA + 'Canals']: tl('Canals', r) }),
  torn: r => ({ [DATA + 'Torn']: `{"name":"Torn","events":[{"photo":"${r}","title":"cut o` }),
});
