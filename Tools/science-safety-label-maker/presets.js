/* presets.js — 074's ready-made label sets (improvement list S25). `window.SslmPresets`.

   Three sheets a science teacher would otherwise type label by label. Each
   label is { symbol, text, qty }: `symbol` is a key of _shared/safety-symbols.js
   (`npm run test:safety-symbols` fails if one names a key that file does not
   have), and every label is one copy. Loading a set asks before it replaces
   a sheet that already has labels on it. Constant data: no storage, no DOM.

   The labels say what is stored or where; they make no claim to be
   regulatory labels (SafetySymbols.NOTE is shown beside the buttons). */
(function (root) {
  'use strict';

  function set(id, name, labels) {
    return {
      id: id,
      name: name,
      labels: labels.map(function (l) { return { symbol: l[0], text: l[1], qty: 1 }; })
    };
  }

  root.SslmPresets = [
    set('chemical', 'Chemical storage', [
      ['ghs02', 'Flammables cabinet'],
      ['ghs05', 'Acids'],
      ['ghs05', 'Bases'],
      ['ghs03', 'Oxidizers'],
      ['ghs06', 'Toxic, keep locked'],
      ['ghs07', 'Irritants'],
      ['ghs04', 'Compressed gas'],
      ['ghs09', 'Environmental hazard waste']
    ]),
    set('bio', 'Bio bench', [
      ['biohazard', 'Biohazard waste'],
      ['sharp', 'Sharps container'],
      ['eyeprotect', 'Eye protection required'],
      ['fragile', 'Microscope slides'],
      ['none', 'Wash hands before leaving'],
      ['eyewash', 'Eyewash station']
    ]),
    set('physics', 'Physics cart', [
      ['electrical', 'Batteries and wires: keep dry, do not short-circuit'],
      ['hot', 'Hot plate'],
      ['fragile', 'Fragile glassware'],
      ['sharp', 'Sharp tools'],
      ['eyeprotect', 'Eye protection'],
      ['firstaid', 'First aid']
    ])
  ];
})(typeof window !== 'undefined' ? window : globalThis);
