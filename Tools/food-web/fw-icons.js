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
    ],
    /* the Pond and Forest webs (part 2, AI-263) */
    algae: [
      ['path', { d: 'M8 36 C4 26 14 22 10 12 C8 8 12 4 12 4', cls: L }], ['path', { d: 'M20 36 C16 26 26 20 20 8', cls: L }],
      ['path', { d: 'M31 36 C27 28 36 22 32 12', cls: L }],
      ['circle', { cx: 11, cy: 20, r: 3, cls: F }], ['circle', { cx: 22, cy: 18, r: 3, cls: F }], ['circle', { cx: 32, cy: 24, r: 3, cls: F }]
    ],
    kelp: [
      ['path', { d: 'M14 38 C10 28 18 22 14 12 C12 8 15 4 15 4 M24 38 C28 28 20 20 26 8', cls: L }],
      ['path', { d: 'M15 30 C22 28 23 22 18 20 C14 22 13 27 15 30 Z', cls: F }], ['path', { d: 'M25 22 C32 20 32 13 27 12 C23 14 23 19 25 22 Z', cls: F }],
      ['circle', { cx: 14, cy: 12, r: 2.5, cls: F }], ['circle', { cx: 26, cy: 8, r: 2.5, cls: F }]
    ],
    urchin: [
      ['circle', { cx: 20, cy: 22, r: 9, cls: F }],
      ['path', { d: 'M20 13 V4 M20 31 V39 M11 22 H2 M29 22 H38 M13.6 15.6 L7 9 M26.4 15.6 L33 9 M13.6 28.4 L7 35 M26.4 28.4 L33 35', cls: L }]
    ],
    pondweed: [
      ['path', { d: 'M20 38 V6', cls: L }],
      ['ellipse', { cx: 13, cy: 14, rx: 7, ry: 3, cls: F }], ['ellipse', { cx: 27, cy: 20, rx: 7, ry: 3, cls: F }],
      ['ellipse', { cx: 13, cy: 26, rx: 7, ry: 3, cls: F }], ['ellipse', { cx: 27, cy: 32, rx: 7, ry: 3, cls: F }]
    ],
    waterflea: [
      ['ellipse', { cx: 21, cy: 23, rx: 10, ry: 12, cls: F }], ['circle', { cx: 16, cy: 15, r: 2.2, cls: L }],
      ['path', { d: 'M13 13 C8 8 4 10 3 6 M13 13 C9 14 5 16 3 14 M28 33 L33 38', cls: L }]
    ],
    snail: [
      ['circle', { cx: 22, cy: 20, r: 10, cls: F }], ['path', { d: 'M22 20 m-5 0 a5 5 0 1 1 5 5', cls: L }],
      ['path', { d: 'M4 32 H34 C36 32 37 30 35 29 L30 29 M8 32 C6 28 6 24 9 22 M9 22 L7 15 M11 22 L12 15', cls: L }]
    ],
    tadpole: [
      ['circle', { cx: 14, cy: 20, r: 8, cls: F }],
      ['path', { d: 'M21 18 C28 14 30 24 38 18 M21 22 C28 26 31 18 38 24', cls: L }], ['circle', { cx: 11, cy: 18, r: 1.6, cls: L }]
    ],
    nymph: [
      ['ellipse', { cx: 20, cy: 12, rx: 7, ry: 5, cls: F }], ['path', { d: 'M15 16 L17 36 L20 39 L23 36 L25 16 Z', cls: F }],
      ['path', { d: 'M14 20 L5 16 M14 26 L5 30 M26 20 L35 16 M26 26 L35 30', cls: L }],
      ['circle', { cx: 16, cy: 10, r: 1.4, cls: L }], ['circle', { cx: 24, cy: 10, r: 1.4, cls: L }]
    ],
    frog: [
      ['ellipse', { cx: 20, cy: 25, rx: 14, ry: 9, cls: F }], ['circle', { cx: 12, cy: 15, r: 4.5, cls: F }], ['circle', { cx: 28, cy: 15, r: 4.5, cls: F }],
      ['circle', { cx: 12, cy: 15, r: 1.6, cls: L }], ['circle', { cx: 28, cy: 15, r: 1.6, cls: L }],
      ['path', { d: 'M13 27 C17 30 23 30 27 27 M6 32 L2 37 M34 32 L38 37', cls: L }]
    ],
    heron: [
      ['ellipse', { cx: 22, cy: 20, rx: 9, ry: 6, cls: F }], ['path', { d: 'M15 18 C10 14 10 8 13 5 L17 5', cls: L }],
      ['path', { d: 'M17 5 L27 7 L17 7', cls: F }], ['path', { d: 'M21 26 L20 39 M25 26 L26 39 M31 21 L37 25', cls: L }]
    ],
    oak: [
      ['circle', { cx: 13, cy: 15, r: 8, cls: F }], ['circle', { cx: 27, cy: 15, r: 8, cls: F }], ['circle', { cx: 20, cy: 9, r: 8, cls: F }],
      ['circle', { cx: 20, cy: 20, r: 8, cls: F }], ['rect', { x: 17, y: 25, width: 6, height: 13, cls: L }]
    ],
    grass: [
      ['path', { d: 'M4 38 C6 26 4 18 2 10 M4 38 C8 30 12 24 16 20 M14 38 C14 26 16 16 20 6 M22 38 C22 28 26 22 30 16 M30 38 C30 30 34 22 38 14 M10 38 C10 30 8 22 9 14', cls: L }]
    ],
    bush: [
      ['ellipse', { cx: 20, cy: 22, rx: 16, ry: 12, cls: F }], ['path', { d: 'M20 34 V39', cls: L }],
      ['circle', { cx: 12, cy: 20, r: 2.6, cls: L }], ['circle', { cx: 24, cy: 16, r: 2.6, cls: L }], ['circle', { cx: 27, cy: 26, r: 2.6, cls: L }],
      ['circle', { cx: 16, cy: 28, r: 2.6, cls: L }]
    ],
    caterpillar: [
      ['circle', { cx: 8, cy: 22, r: 5, cls: F }], ['circle', { cx: 16, cy: 24, r: 5, cls: F }], ['circle', { cx: 24, cy: 24, r: 5, cls: F }],
      ['circle', { cx: 32, cy: 20, r: 6, cls: F }], ['circle', { cx: 34, cy: 18, r: 1.4, cls: L }], ['path', { d: 'M31 14 L29 8 M35 14 L37 8', cls: L }]
    ],
    rabbit: [
      ['ellipse', { cx: 18, cy: 27, rx: 12, ry: 9, cls: F }], ['circle', { cx: 30, cy: 19, r: 6, cls: F }],
      ['ellipse', { cx: 28, cy: 8, rx: 2.5, ry: 7, cls: F }], ['ellipse', { cx: 33, cy: 8, rx: 2.5, ry: 7, cls: F }],
      ['circle', { cx: 32, cy: 18, r: 1.4, cls: L }], ['circle', { cx: 6, cy: 25, r: 3, cls: L }]
    ],
    deer: [
      ['rect', { x: 6, y: 18, width: 22, height: 10, rx: 5, cls: F }], ['path', { d: 'M26 19 L30 8 L35 10 L30 22 Z', cls: F }],
      ['path', { d: 'M30 8 L27 2 M30 8 L33 2 M10 28 V38 M24 28 V38 M6 20 L3 17', cls: L }], ['circle', { cx: 32, cy: 11, r: 1.2, cls: L }]
    ],
    mouse: [
      ['ellipse', { cx: 18, cy: 26, rx: 11, ry: 7, cls: F }], ['circle', { cx: 26, cy: 18, r: 4, cls: F }],
      ['path', { d: 'M29 24 L36 27 L29 30', cls: F }], ['circle', { cx: 32, cy: 25, r: 1.2, cls: L }],
      ['path', { d: 'M7 27 C2 27 2 34 8 35', cls: L }]
    ],
    bird: [
      ['ellipse', { cx: 18, cy: 22, rx: 11, ry: 8, cls: F }], ['circle', { cx: 28, cy: 15, r: 6, cls: F }],
      ['path', { d: 'M33 14 L39 16 L33 18', cls: F }], ['circle', { cx: 29, cy: 14, r: 1.4, cls: L }],
      ['path', { d: 'M8 20 L1 15 L4 24 M16 30 L15 37 M20 30 L21 37 M12 20 C16 24 21 24 24 20', cls: L }]
    ],
    snake: [
      ['path', { d: 'M4 32 C10 38 16 26 20 32 C24 38 30 26 33 18 C34 14 32 12 30 14', cls: L }],
      ['ellipse', { cx: 31, cy: 11, rx: 5, ry: 3.5, cls: F }], ['circle', { cx: 32, cy: 10, r: 1.2, cls: L }], ['path', { d: 'M36 11 L39 9 M36 11 L39 13', cls: L }]
    ],
    fox: [
      ['path', { d: 'M8 18 L24 18 L28 30 L8 30 Z', cls: F }], ['path', { d: 'M24 18 L30 10 L38 18 L30 22 Z', cls: F }],
      ['path', { d: 'M29 12 L30 5 L33 11', cls: F }], ['path', { d: 'M8 22 C2 22 0 30 6 32 L10 28', cls: F }],
      ['circle', { cx: 32, cy: 16, r: 1.2, cls: L }], ['path', { d: 'M12 30 V37 M24 30 V37', cls: L }]
    ],
    hawk: [
      ['path', { d: 'M2 18 L16 14 L20 20 L24 14 L38 18 L26 24 L22 30 L18 30 L14 24 Z', cls: F }],
      ['circle', { cx: 20, cy: 12, r: 4, cls: F }], ['path', { d: 'M20 15 L22 18', cls: L }], ['path', { d: 'M18 30 L20 37 L22 30', cls: F }]
    ]
  };

  function shapes(name) {
    var s = ICONS[name] || [['circle', { cx: 20, cy: 20, r: 12, cls: F }]];
    return s.map(function (p) { return [p[0], Object.assign({}, p[1])]; });
  }

  root.WebIcons = { shapes: shapes, names: function () { return Object.keys(ICONS); } };
})(typeof window !== 'undefined' ? window : globalThis);
