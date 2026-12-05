/* lsct-scene.js — 013's "Spot the hazard" picture. `window.LabScene`.

   Improvement list S26 (2026-12-05). An original flat drawing of a school
   lab, 900 x 600, with twelve planted problems for a class to find on the
   projector. Each hazard cites the rule it breaks by its number in
   lsct-rules.js (`LabRules.RULES`), so the scene and the rules sheet are
   one lesson.

   HAZARDS entries are { id, label, rule, x, y, r, hint, why }:
     id     stable name (never shown)
     label  what is wrong, in a few words, shown once it is found
     rule   the number (1-12) of the rule it breaks
     x, y, r  the circle a click must land in, in the picture's units;
            the ring drawn round a found hazard is this circle
     hint   a nudge toward it that does not give it away
     why    one sentence a teacher can read out once it is found

   API (pure, no DOM, no storage):
     LabScene.WIDTH, LabScene.HEIGHT   900, 600
     LabScene.HAZARDS                  the twelve, frozen
     LabScene.art()                    the drawing as SVG markup (no <svg>
                                       wrapper), constant: nothing a teacher
                                       typed is ever in it
     LabScene.hit(x, y)                the hazard whose circle holds the point,
                                       or null
   013 draws the rings and numbers itself and stores nothing: a reload
   starts the hunt again.

   Plain global script; also `module.exports` for the Node suite
   (`npm run test:lab-rules`). */
(function (root) {
  'use strict';

  var WIDTH = 900, HEIGHT = 600;

  var HAZARDS = [
    { id: 'goggles', label: 'No goggles while pouring', rule: 1, x: 180, y: 268, r: 40,
      hint: 'Look at the student pouring a liquid. What is missing from their face?',
      why: 'A splash can reach unprotected eyes in an instant, so goggles go on before any pouring starts.' },
    { id: 'hair', label: 'Loose long hair beside a flame', rule: 2, x: 318, y: 338, r: 44,
      hint: 'Someone is leaning close to the burner on the front bench. Look at their hair.',
      why: 'Loose hair can swing into a flame and catch fire, so long hair stays tied back during every lab.' },
    { id: 'food', label: 'Food on the lab bench', rule: 3, x: 445, y: 388, r: 36,
      hint: 'Look along the front bench for something that belongs in the cafeteria.',
      why: 'Food in the lab can pick up chemicals that you then swallow, so no food or drink in the lab.' },
    { id: 'bag', label: 'Backpack in the aisle', rule: 7, x: 705, y: 530, r: 42,
      hint: 'Look at the floor where people walk. Something could trip them.',
      why: 'A bag in a walkway can trip someone who is carrying glassware or chemicals.' },
    { id: 'spill', label: 'Spill on the floor, not reported', rule: 6, x: 312, y: 540, r: 52,
      hint: 'Look under the front bench. Something has leaked and nobody has said so.',
      why: 'An unreported spill can make someone slip or touch a chemical; tell the teacher right away.' },
    { id: 'burner', label: 'Burner left lit with nobody there', rule: 8, x: 742, y: 190, r: 38,
      hint: 'Look at the back counter. Is every flame being watched?',
      why: 'A flame left alone can light something nearby; turn it off or stay with it.' },
    { id: 'glass', label: 'Broken glass in the sink', rule: 10, x: 645, y: 212, r: 40,
      hint: 'Look in the sink on the back counter.',
      why: 'Broken glass in a sink can cut the next person who reaches in; tell your teacher so it can be cleaned up safely.' },
    { id: 'sniff', label: 'Smelling a beaker directly', rule: 9, x: 562, y: 345, r: 40,
      hint: 'Someone at the right end of the front bench has their nose very close to a beaker.',
      why: 'Breathing vapor straight from a container can burn the nose and lungs; waft it toward you instead.' },
    { id: 'cord', label: 'Extension cord beside spilled water', rule: 12, x: 88, y: 462, r: 46,
      hint: 'Follow the cord from the wall outlet to the floor.',
      why: 'Water and electricity together can give a shock; keep water away from cords and outlets.' },
    { id: 'eyewash', label: 'Boxes blocking the eyewash', rule: 5, x: 840, y: 262, r: 60,
      hint: 'Find the eyewash station. Could you reach it fast in an emergency?',
      why: 'In an emergency every second counts, so the eyewash must be clear and easy to reach.' },
    { id: 'sandals', label: 'Open sandals in the lab', rule: 2, x: 570, y: 494, r: 36,
      hint: 'Look at everyone’s feet.',
      why: 'Open shoes leave toes bare to spills and dropped glass; wear closed-toe shoes.' },
    { id: 'running', label: 'Two students running', rule: 7, x: 824, y: 448, r: 74,
      hint: 'Look at the right side of the room. Is everyone walking?',
      why: 'Running in a lab leads to collisions, spills and falls near glass and heat.' }
  ];
  HAZARDS.forEach(Object.freeze);
  Object.freeze(HAZARDS);

  function hit(x, y) {
    var best = null, bestD = Infinity;
    HAZARDS.forEach(function (h) {
      var d = Math.sqrt((x - h.x) * (x - h.x) + (y - h.y) * (y - h.y));
      if (d <= h.r && d < bestD) { best = h; bestD = d; }
    });
    return best;
  }

  /* ---- the drawing ------------------------------------------------------
     Flat shapes only. A person is a head, hair, a shirt, two arms, legs and
     shoes; `o` turns parts on and off for the planted problems. */
  var INK = '#2b2b2b';

  function person(cx, o) {
    o = o || {};
    var hy = o.headY || 270, hx = cx + (o.lean || 0);
    var s = '';
    // legs and shoes (below the bench top, seen through the open table)
    var legTop = o.legTop || 400, footY = o.footY || 490;
    s += '<rect x="' + (cx - 20) + '" y="' + legTop + '" width="16" height="' + (footY - legTop) + '" fill="' + (o.pants || '#3d4f6b') + '"/>';
    s += '<rect x="' + (cx + 4) + '" y="' + legTop + '" width="16" height="' + (footY - legTop) + '" fill="' + (o.pants || '#3d4f6b') + '"/>';
    if (o.sandals) {
      [cx - 12, cx + 12].forEach(function (fx) {
        s += '<ellipse cx="' + (fx + 3) + '" cy="' + (footY + 4) + '" rx="13" ry="6" fill="' + o.skin + '" stroke="' + INK + '" stroke-width="1"/>';
        s += '<rect x="' + (fx - 10) + '" y="' + (footY + 7) + '" width="26" height="3" fill="#8a5a2b"/>';
        s += '<path d="M' + (fx - 4) + ' ' + (footY + 1) + 'h12" stroke="#8a5a2b" stroke-width="3"/>';
        s += '<circle cx="' + (fx + 13) + '" cy="' + (footY + 3) + '" r="2" fill="' + o.skin + '" stroke="' + INK + '" stroke-width=".8"/>';
        s += '<circle cx="' + (fx + 14) + '" cy="' + (footY + 7) + '" r="1.8" fill="' + o.skin + '" stroke="' + INK + '" stroke-width=".8"/>';
      });
    } else {
      s += '<ellipse cx="' + (cx - 10) + '" cy="' + (footY + 4) + '" rx="14" ry="7" fill="' + INK + '"/>';
      s += '<ellipse cx="' + (cx + 14) + '" cy="' + (footY + 4) + '" rx="14" ry="7" fill="' + INK + '"/>';
    }
    // shirt
    s += '<rect x="' + (cx - 28) + '" y="' + (hy + 24) + '" width="56" height="' + (legTop - hy - 20) + '" rx="14" fill="' + o.shirt + '"/>';
    // arms
    (o.arms || []).forEach(function (a) {
      s += '<path d="' + a + '" stroke="' + o.shirt + '" stroke-width="13" stroke-linecap="round" fill="none"/>';
    });
    // long hair hangs behind and beside the head
    if (o.longHair) s += '<path d="' + o.longHair + '" fill="' + o.hair + '"/>';
    // head
    s += '<circle cx="' + hx + '" cy="' + hy + '" r="22" fill="' + o.skin + '"/>';
    if (!o.longHair) s += '<path d="M' + (hx - 22) + ' ' + (hy - 2) + 'a22 22 0 0 1 44 0c-8-9-30-9-44 0z" fill="' + o.hair + '"/>';
    else s += '<path d="M' + (hx - 23) + ' ' + (hy - 1) + 'a23 23 0 0 1 46 0c-10-11-34-11-46 0z" fill="' + o.hair + '"/>';
    // eyes, or goggles over them
    if (o.goggles) {
      s += '<rect x="' + (hx - 20) + '" y="' + (hy - 8) + '" width="40" height="14" rx="6" fill="#bfe3f2" stroke="' + INK + '" stroke-width="2"/>';
      s += '<path d="M' + (hx - 22) + ' ' + (hy - 2) + 'h-2M' + (hx + 22) + ' ' + (hy - 2) + 'h2" stroke="' + INK + '" stroke-width="3"/>';
      s += '<circle cx="' + (hx - 8) + '" cy="' + (hy - 1) + '" r="2.4" fill="' + INK + '"/><circle cx="' + (hx + 8) + '" cy="' + (hy - 1) + '" r="2.4" fill="' + INK + '"/>';
    } else {
      s += '<circle cx="' + (hx - 8) + '" cy="' + (hy - 1) + '" r="2.6" fill="' + INK + '"/><circle cx="' + (hx + 8) + '" cy="' + (hy - 1) + '" r="2.6" fill="' + INK + '"/>';
    }
    s += '<path d="M' + (hx - 6) + ' ' + (hy + 10) + 'q6 4 12 0" stroke="' + INK + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    return s;
  }

  function flame(x, y, h) {
    return '<path d="M' + x + ' ' + y + 'c-9-8-7-' + (h * 0.55) + ' 0-' + h + 'c7 ' + (h * 0.45) + ' 9 ' + (h * 0.6) + ' 0 ' + h + 'z" fill="#f29b2b"/>' +
      '<path d="M' + x + ' ' + y + 'c-4-4-3-' + (h * 0.35) + ' 0-' + (h * 0.6) + 'c3 ' + (h * 0.3) + ' 4 ' + (h * 0.4) + ' 0 ' + (h * 0.6) + 'z" fill="#3d7fd9"/>';
  }

  function burner(x, baseY, h) {
    return '<rect x="' + (x - 16) + '" y="' + (baseY - 8) + '" width="32" height="8" rx="2" fill="#5a5a5a"/>' +
      '<rect x="' + (x - 4) + '" y="' + (baseY - 34) + '" width="8" height="26" fill="#8c8c8c"/>' +
      '<path d="M' + (x + 16) + ' ' + (baseY - 4) + 'q14 0 20 8" stroke="#c96a2b" stroke-width="3" fill="none"/>' +
      flame(x, baseY - 34, h);
  }

  function beaker(x, y, w, h, liquid) {
    return '<path d="M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'z" fill="#eaf4f8" stroke="' + INK + '" stroke-width="2"/>' +
      '<rect x="' + (x + 2) + '" y="' + (y + h * 0.45) + '" width="' + (w - 4) + '" height="' + (h * 0.55 - 2) + '" fill="' + liquid + '"/>';
  }

  function runner(cx, top, shirt, skin, hair, flip) {
    var f = flip ? -1 : 1, s = '';
    s += '<path d="M' + (cx - 30 * f) + ' ' + (top + 30) + 'h-' + (22 * f) + 'M' + (cx - 32 * f) + ' ' + (top + 52) + 'h-' + (30 * f) + 'M' + (cx - 30 * f) + ' ' + (top + 74) + 'h-' + (20 * f) + '" stroke="#7a7a7a" stroke-width="3" stroke-linecap="round"/>';
    s += '<path d="M' + cx + ' ' + (top + 100) + 'l' + (-26 * f) + ' 58M' + cx + ' ' + (top + 100) + 'l' + (24 * f) + ' 50l' + (12 * f) + ' 10" stroke="#3d4f6b" stroke-width="14" stroke-linecap="round" fill="none"/>';
    s += '<path d="M' + (cx + 4 * f) + ' ' + (top + 42) + 'l' + (-30 * f) + ' 24M' + (cx + 4 * f) + ' ' + (top + 42) + 'l' + (28 * f) + ' -14" stroke="' + shirt + '" stroke-width="12" stroke-linecap="round" fill="none"/>';
    s += '<rect x="' + (cx - 20) + '" y="' + (top + 26) + '" width="40" height="80" rx="13" fill="' + shirt + '" transform="rotate(' + (10 * f) + ' ' + cx + ' ' + (top + 66) + ')"/>';
    s += '<circle cx="' + (cx + 6 * f) + '" cy="' + top + '" r="19" fill="' + skin + '"/>';
    s += '<path d="M' + (cx + 6 * f - 19) + ' ' + (top - 2) + 'a19 19 0 0 1 38 0c-8-8-26-8-38 0z" fill="' + hair + '"/>';
    s += '<circle cx="' + (cx + 13 * f) + '" cy="' + (top - 1) + '" r="2.4" fill="' + INK + '"/>';
    s += '<path d="M' + (cx + 4 * f) + ' ' + (top + 8) + 'q' + (6 * f) + ' 5 ' + (11 * f) + ' 0" stroke="' + INK + '" stroke-width="2" fill="none"/>';
    return s;
  }

  function art() {
    var s = '';
    // room
    s += '<rect width="900" height="600" fill="#f3efe6"/>';
    s += '<rect width="900" height="322" fill="#e4ecf1"/>';
    s += '<rect y="322" width="900" height="278" fill="#d8cdb6"/>';
    for (var gx = 0; gx <= 900; gx += 90) s += '<path d="M' + gx + ' 322L' + (gx * 1.3 - 135) + ' 600" stroke="#c7bb9f" stroke-width="1.5"/>';
    [380, 440, 520].forEach(function (gy) { s += '<path d="M0 ' + gy + 'H900" stroke="#c7bb9f" stroke-width="1.5"/>'; });
    s += '<rect y="314" width="900" height="8" fill="#b9c4cb"/>';
    // window, poster, clock
    s += '<rect x="360" y="36" width="160" height="112" fill="#cfe7f5" stroke="#8a9aa5" stroke-width="6"/><path d="M440 36v112M360 92h160" stroke="#8a9aa5" stroke-width="4"/>';
    s += '<rect x="190" y="54" width="110" height="86" fill="#fffdf6" stroke="#8a9aa5" stroke-width="3"/>';
    for (var r = 0; r < 4; r++) for (var c = 0; c < 6; c++) {
      if (r === 0 && c > 0 && c < 5) continue;
      s += '<rect x="' + (198 + c * 16) + '" y="' + (64 + r * 17) + '" width="13" height="13" fill="' + ['#f6c9a8', '#cfe3b4', '#bcd6ee', '#e8d1ee'][(r + c) % 4] + '"/>';
    }
    s += '<circle cx="620" cy="78" r="26" fill="#fffdf6" stroke="#8a9aa5" stroke-width="4"/><path d="M620 78V60M620 78l12 8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
    // wall outlet and the cord down to the floor
    s += '<rect x="48" y="236" width="24" height="34" rx="3" fill="#fbfbf8" stroke="#8a9aa5" stroke-width="2"/><path d="M56 247v6M64 247v6M56 259v6M64 259v6" stroke="' + INK + '" stroke-width="2"/>';
    s += '<path d="M60 262C52 300 40 380 60 452" stroke="' + INK + '" stroke-width="4" fill="none"/>';

    // back counter, sink with broken glass, unattended burner
    s += '<rect x="556" y="222" width="230" height="12" fill="#6f7d86"/><rect x="562" y="234" width="218" height="88" fill="#9aa8b0"/>';
    s += '<path d="M590 278h40M690 278h40" stroke="#6f7d86" stroke-width="3"/>';
    s += '<path d="M645 222v-34h16v8" stroke="#8c8c8c" stroke-width="6" fill="none"/>';
    s += '<rect x="606" y="222" width="80" height="8" fill="#4f5a61"/>';
    s += '<path d="M618 224l9-22 6 20zM636 224l6-28 9 26zM654 224l10-18 4 18z" fill="#dff3fb" stroke="' + INK + '" stroke-width="1.6"/>';
    s += '<path d="M626 214l-5 10M647 206l3 14" stroke="' + INK + '" stroke-width="1"/>';
    s += burner(742, 222, 30);

    // eyewash station, blocked by boxes
    s += '<rect x="804" y="70" width="72" height="22" rx="3" fill="#2f7d4f"/>';
    s += '<text x="840" y="86" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#ffffff">EYEWASH</text>';
    s += '<rect x="836" y="112" width="8" height="210" fill="#7a8a94"/>';
    s += '<ellipse cx="840" cy="114" rx="30" ry="9" fill="#2f7d4f"/><ellipse cx="826" cy="111" rx="5" ry="3" fill="#bfe3f2"/><ellipse cx="854" cy="111" rx="5" ry="3" fill="#bfe3f2"/>';
    s += '<rect x="794" y="252" width="56" height="70" fill="#c49a5e" stroke="#8a6a3a" stroke-width="2"/>';
    s += '<rect x="846" y="262" width="46" height="60" fill="#b68b50" stroke="#8a6a3a" stroke-width="2"/>';
    s += '<rect x="806" y="206" width="66" height="48" fill="#cfa86c" stroke="#8a6a3a" stroke-width="2"/>';
    s += '<path d="M806 230h66M822 252v70M868 262v60" stroke="#8a6a3a" stroke-width="1.5"/>';

    // power strip on the floor, a second cord up to the bench, a tipped water bottle
    s += '<rect x="34" y="452" width="78" height="20" rx="4" fill="#fbfbf8" stroke="' + INK + '" stroke-width="2"/>';
    for (var k = 0; k < 4; k++) s += '<rect x="' + (44 + k * 16) + '" y="458" width="8" height="8" rx="1" fill="' + INK + '"/>';
    s += '<path d="M112 462C134 456 130 430 128 414" stroke="' + INK + '" stroke-width="4" fill="none"/>';
    s += '<path d="M88 488c18-6 48-4 62 4c-10 8-46 10-66 4z" fill="#9fd0ee" opacity=".85"/>';
    s += '<g transform="rotate(-78 128 482)"><rect x="116" y="470" width="24" height="46" rx="8" fill="#7cc0e6" stroke="' + INK + '" stroke-width="2"/><rect x="122" y="464" width="12" height="8" fill="#3d7fd9"/></g>';

    // people behind the front bench
    var arms1 = ['M158 312L196 352L214 336', 'M202 312L232 340'];
    s += person(180, { skin: '#c98d5e', hair: '#2b1d14', shirt: '#d1495b', arms: arms1, goggles: false });
    s += person(334, {
      skin: '#f1c9a5', hair: '#8a4b1f', shirt: '#5a8f5a', goggles: true, lean: -10, headY: 282,
      arms: ['M310 330L300 372', 'M356 330L372 370'],
      longHair: 'M300 276c-10 22-12 60-6 92c6 4 12 2 16-2c-4-26-2-58 4-84z M346 276c8 24 8 56 2 80c6 2 10 0 12-4c2-28 0-52-6-76z'
    });
    s += person(452, { skin: '#8d5a3b', hair: '#1a1a1a', shirt: '#4f6fb3', goggles: true, arms: ['M428 330L420 376', 'M476 330L486 376'] });
    s += person(578, {
      skin: '#e8b88f', hair: '#3b2a1a', shirt: '#c9923a', goggles: true, lean: -18, headY: 334, sandals: true,
      arms: ['M556 372L548 392', 'M600 362L590 392']
    });

    // the front bench
    s += '<rect x="106" y="398" width="548" height="18" fill="#5b6b75"/><rect x="112" y="416" width="536" height="10" fill="#7d8c95"/>';
    s += '<rect x="122" y="426" width="14" height="80" fill="#5b6b75"/><rect x="376" y="426" width="14" height="80" fill="#5b6b75"/><rect x="624" y="426" width="14" height="80" fill="#5b6b75"/>';

    // on the bench: S1 pours from a flask into a beaker
    s += '<g transform="rotate(-55 222 340)"><path d="M214 316h16v14l12 24h-40l12-24z" fill="#eaf4f8" stroke="' + INK + '" stroke-width="2"/><path d="M206 346h32l4 8h-40z" fill="#b6e0a0"/></g>';
    s += '<path d="M236 344c2 10 2 22 0 30" stroke="#8fc97a" stroke-width="3" fill="none"/>';
    s += beaker(224, 368, 30, 30, '#b6e0a0');
    // the lit burner the long hair hangs beside
    s += burner(300, 398, 26);
    // food on the bench: a sandwich and a bag of chips
    s += '<path d="M424 396l20-18 20 18z" fill="#e9c27a" stroke="#a8803a" stroke-width="2"/><path d="M428 392h32" stroke="#6fae4a" stroke-width="3"/>';
    s += '<path d="M466 398l2-24h14l2 24z" fill="#e2564a" stroke="#9a2e24" stroke-width="1.5"/><path d="M469 382h12" stroke="#ffe08a" stroke-width="3"/>';
    // the beaker being sniffed
    s += beaker(546, 366, 26, 32, '#e3b0e6');
    s += '<path d="M552 362c-2-6 3-8 1-14M562 362c-2-6 3-8 1-14" stroke="#a88aab" stroke-width="1.6" fill="none"/>';
    // a drip from the bench edge to the spill on the floor
    s += '<path d="M318 426c0 30 4 60 2 92" stroke="#7fbce0" stroke-width="3" stroke-dasharray="6 9" fill="none"/>';
    s += '<path d="M258 536c10-14 60-18 92-10c26 6 30 22 6 28c-30 8-88 6-98-18z" fill="#9fd0ee" opacity=".9"/>';
    s += '<g transform="rotate(80 316 412)"><path d="M306 404h18v18h-18z" fill="#eaf4f8" stroke="' + INK + '" stroke-width="2"/></g>';

    // the backpack in the aisle
    s += '<rect x="682" y="504" width="48" height="56" rx="12" fill="#3d6fa8" stroke="#24476f" stroke-width="2"/><rect x="690" y="530" width="32" height="20" rx="4" fill="#5a8bc4"/><path d="M694 506c0-14 24-14 24 0" stroke="#24476f" stroke-width="4" fill="none"/>';

    // two students running
    s += runner(792, 372, '#7b4fa8', '#c98d5e', '#2b1d14', false);
    s += runner(862, 384, '#d1495b', '#f1c9a5', '#c58b3a', false);
    return s;
  }

  var api = { WIDTH: WIDTH, HEIGHT: HEIGHT, HAZARDS: HAZARDS, art: art, hit: hit };
  root.LabScene = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
