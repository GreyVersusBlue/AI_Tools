/* fw-icons.js — the small organism drawings on 141 Food Web's tags (improvement list S09, AI-235).
   `window.WebIcons`. Original, drawn from simple shapes in a 40 by 40 box; no copied artwork.

     WebIcons.shapes(name)   [[tag, attrs], ...] for an <svg> group, or a plain circle for a name it
                             does not know. `cls` is 'fw-ic' (an outline in the ink colour) or
                             'fw-ic fw-ic-f' (filled with the tint the page gives a producer or an
                             animal). The page puts them in with createElementNS: no markup string. */
(function (root) {
  'use strict';

  var L = 'fw-ic', F = 'fw-ic fw-ic-f';
  var ICONS = {
    phytoplankton: [
      ['circle', { cx: 12, cy: 14, r: 6, cls: F }], ['circle', { cx: 27, cy: 12, r: 5, cls: F }],
      ['circle', { cx: 20, cy: 28, r: 7, cls: F }], ['path', { d: 'M17 28 h6 M20 25 v6', cls: L }]
    ],
    zooplankton: [
      ['ellipse', { cx: 20, cy: 23, rx: 6, ry: 9, cls: F }],
      ['path', { d: 'M17 15 L5 5 M23 15 L35 5 M20 32 L17 38 M20 32 L23 38', cls: L }],
      ['circle', { cx: 20, cy: 19, r: 1.6, cls: L }]
    ],
    krill: [
      ['path', { d: 'M6 26 C8 12 26 8 34 16 L30 20 C24 15 14 17 11 28 Z', cls: F }],
      ['path', { d: 'M14 24 l-2 8 M19 20 l-1 9 M24 18 l0 9 M34 16 l5 -6', cls: L }],
      ['circle', { cx: 31, cy: 15, r: 1.6, cls: L }]
    ],
    fish: [
      ['ellipse', { cx: 18, cy: 20, rx: 13, ry: 7, cls: F }],
      ['path', { d: 'M30 20 L38 13 L38 27 Z', cls: F }], ['circle', { cx: 10, cy: 18, r: 1.8, cls: L }]
    ],
    squid: [
      ['path', { d: 'M20 3 L28 20 L12 20 Z', cls: F }], ['rect', { x: 12, y: 19, width: 16, height: 7, rx: 3, cls: F }],
      ['path', { d: 'M14 26 L11 38 M18 26 L17 38 M22 26 L23 38 M26 26 L29 38', cls: L }]
    ],
    whale: [
      ['path', { d: 'M3 22 C3 14 22 12 31 19 L37 13 L36 22 L37 30 L31 24 C22 30 3 30 3 22 Z', cls: F }],
      ['circle', { cx: 9, cy: 21, r: 1.6, cls: L }], ['path', { d: 'M4 25 C12 27 20 27 27 25', cls: L }]
    ],
    tuna: [
      ['path', { d: 'M3 20 C8 12 24 11 31 20 C24 29 8 28 3 20 Z', cls: F }],
      ['path', { d: 'M30 20 L38 10 L35 20 L38 30 Z', cls: F }], ['path', { d: 'M15 13 L19 7 L21 13', cls: F }],
      ['circle', { cx: 8, cy: 19, r: 1.6, cls: L }]
    ],
    seal: [
      ['path', { d: 'M6 18 C6 12 14 11 17 16 C24 20 32 24 37 30 C28 31 14 29 9 24 C7 22 6 20 6 18 Z', cls: F }],
      ['path', { d: 'M18 25 L14 33 L22 29', cls: F }], ['circle', { cx: 9, cy: 16, r: 1.6, cls: L }]
    ],
    orca: [
      ['path', { d: 'M3 25 C5 17 20 16 30 22 L37 16 L36 25 L37 33 L30 27 C20 32 5 31 3 25 Z', cls: F }],
      ['path', { d: 'M15 18 L18 5 L22 18', cls: F }], ['ellipse', { cx: 10, cy: 22, rx: 3, ry: 1.6, cls: L }]
    ]
  };

  function shapes(name) {
    var s = ICONS[name] || [['circle', { cx: 20, cy: 20, r: 12, cls: F }]];
    return s.map(function (p) { return [p[0], Object.assign({}, p[1])]; });
  }

  root.WebIcons = { shapes: shapes, names: function () { return Object.keys(ICONS); } };
})(typeof window !== 'undefined' ? window : globalThis);
