/* pt-contexts.js — the word-problem templates of 098 Pythagorean & Triangle Explorer (WM16, AI-468).
 *
 * Data, no DOM. Global `PythContexts.list`. Each template is one real right triangle a student can picture:
 *
 *   id        short name, never shown
 *   unit      the unit of every length in it (an abbreviation, so a number never needs a plural: "1 ft", "12 ft")
 *   setup     the opening sentence
 *   facts     one sentence for each side, with the number as {a}, {b} or {c}; a and b are the legs, c the hypotenuse
 *   ask       the question for each side when that side is the one to find
 *   names     what each side is called in the answer key
 *   range     the sizes a side may take: [low, high] in the unit. Every side, the one asked for too, stays inside
 *   ratio     [{ n, d, lo, hi }]: n ÷ d must lie in lo..hi (a ladder is leant at a safe slope, a ramp is gentle)
 *   unknowns  the sides a problem may ask for: which one varies from problem to problem
 *   equal     true when the two legs are the same (a square): only a and c are used
 *
 * On one sheet no template is used twice until every template has been used (makeSheet passes the ids already
 * used as `avoid`); which side is asked for is the seed's choice among `unknowns`.
 * Every text says what a student could not otherwise know: a straight line is called straight, level ground is
 * called level, and a corner-to-corner line is said to run between opposite corners.
 * No person's name and no brand appears in any text.
 */
(function (root) {
  'use strict';

  root.PythContexts = {
    list: [
      {
        id: 'ladder', unit: 'ft',
        setup: 'A ladder leans against a vertical wall on level ground.',
        facts: { a: 'The top of the ladder is {a} ft above the ground.', b: 'The foot of the ladder is {b} ft from the wall.', c: 'The ladder is {c} ft long.' },
        ask: { a: 'How high up the wall does the ladder reach?', b: 'How far is the foot of the ladder from the wall?', c: 'How long is the ladder?' },
        names: { a: 'Height on the wall', b: 'Distance from the wall', c: 'Ladder length' },
        range: { a: [8, 38], b: [3, 10], c: [10, 40] },
        ratio: [{ n: 'b', d: 'c', lo: 0.16, hi: 0.3 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'wheelchair-ramp', unit: 'ft',
        setup: 'A straight wheelchair ramp leads up from level ground to a door.',
        facts: { a: 'The door is {a} ft above the ground.', b: 'The ramp reaches {b} ft out along the ground.', c: 'The sloping surface of the ramp is {c} ft long.' },
        ask: { a: 'How high above the ground is the door?', b: 'How far does the ramp reach along the ground?', c: 'How long is the sloping surface of the ramp?' },
        names: { a: 'Height of the door', b: 'Reach along the ground', c: 'Ramp surface' },
        range: { a: [1, 3], b: [12, 40], c: [12, 41] },
        ratio: [{ n: 'a', d: 'b', lo: 0.066, hi: 0.09 }],
        unknowns: ['b', 'c']
      },
      {
        id: 'truck-ramp', unit: 'ft',
        setup: 'A ramp slopes from the ground up to the back of a truck.',
        facts: { a: 'The back of the truck is {a} ft above the ground.', b: 'The bottom of the ramp is {b} ft from the truck, measured along the ground.', c: 'The ramp is {c} ft long.' },
        ask: { a: 'How high above the ground is the back of the truck?', b: 'How far from the truck is the bottom of the ramp, measured along the ground?', c: 'How long is the ramp?' },
        names: { a: 'Height of the truck bed', b: 'Distance along the ground', c: 'Ramp length' },
        range: { a: [2, 4], b: [4, 10], c: [5, 11] },
        ratio: [{ n: 'a', d: 'b', lo: 0.3, hi: 0.7 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'tv', unit: 'in',
        setup: 'A flat-screen TV has a rectangular screen.',
        facts: { a: 'The screen is {a} in tall.', b: 'The screen is {b} in wide.', c: 'The diagonal of the screen, from one corner to the opposite corner, is {c} in.' },
        ask: { a: 'How tall is the screen?', b: 'How wide is the screen?', c: 'How long is the diagonal of the screen, from one corner to the opposite corner?' },
        names: { a: 'Screen height', b: 'Screen width', c: 'Screen diagonal' },
        range: { a: [14, 42], b: [24, 70], c: [28, 80] },
        ratio: [{ n: 'a', d: 'b', lo: 0.54, hi: 0.58 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'park-path', unit: 'yd',
        setup: 'A rectangular park has a straight path from one corner to the opposite corner.',
        facts: { a: 'The park is {a} yd wide.', b: 'The park is {b} yd long.', c: 'The path is {c} yd long.' },
        ask: { a: 'How wide is the park?', b: 'How long is the park?', c: 'How long is the path?' },
        names: { a: 'Width of the park', b: 'Length of the park', c: 'Path length' },
        range: { a: [40, 120], b: [60, 200], c: [70, 230] },
        ratio: [{ n: 'a', d: 'b', lo: 0.4, hi: 1 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'kite', unit: 'm',
        setup: 'A kite flies at the end of a straight, tight string held near the ground. The ground is level.',
        facts: { a: 'The kite is {a} m above the ground.', b: 'The kite is directly above a point on the ground that is {b} m from the person holding the string.', c: 'The string is {c} m long.' },
        ask: { a: 'How high above the ground is the kite?', b: 'How far is the person from the point on the ground directly below the kite?', c: 'How long is the string?' },
        names: { a: 'Height of the kite', b: 'Distance on the ground', c: 'String length' },
        range: { a: [20, 60], b: [10, 50], c: [25, 80] },
        ratio: [{ n: 'b', d: 'a', lo: 0.3, hi: 1.2 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'infield', unit: 'ft', equal: true,
        setup: 'A baseball infield is a square with a base at each corner. Home plate and second base are at opposite corners.',
        facts: { a: 'Bases next to each other are {a} ft apart.', c: 'The straight throw from home plate to second base is {c} ft.' },
        ask: { a: 'How far apart are bases that are next to each other?', c: 'How long is the straight throw from home plate to second base?' },
        names: { a: 'Distance between bases', c: 'Throw to second base' },
        range: { a: [60, 90], c: [85, 128] },
        ratio: [],
        unknowns: ['a', 'c']
      },
      {
        id: 'guy-wire', unit: 'ft',
        setup: 'A pole stands straight up on level ground. A straight wire runs from the top of the pole to a stake in the ground.',
        facts: { a: 'The pole is {a} ft tall.', b: 'The stake is {b} ft from the base of the pole.', c: 'The wire is {c} ft long.' },
        ask: { a: 'How tall is the pole?', b: 'How far is the stake from the base of the pole?', c: 'How long is the wire?' },
        names: { a: 'Height of the pole', b: 'Distance to the stake', c: 'Wire length' },
        range: { a: [10, 40], b: [5, 25], c: [12, 45] },
        ratio: [{ n: 'b', d: 'a', lo: 0.3, hi: 1 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'hiker', unit: 'mi',
        setup: 'A hiker leaves camp, walks due east for a while, then turns and walks due north. East and north are at a right angle to each other.',
        facts: { a: 'The hiker walks {a} mi east.', b: 'The hiker walks {b} mi north.', c: 'At the end the hiker is {c} mi from camp in a straight line.' },
        ask: { a: 'How far did the hiker walk east?', b: 'How far did the hiker walk north?', c: 'How far is the hiker from camp in a straight line?' },
        names: { a: 'Eastward walk', b: 'Northward walk', c: 'Straight-line distance' },
        range: { a: [2, 12], b: [2, 12], c: [3, 16] },
        ratio: [],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'doorway', unit: 'in',
        setup: 'A doorway is a rectangle.',
        facts: { a: 'The doorway is {a} in tall.', b: 'The doorway is {b} in wide.', c: 'The diagonal of the doorway, from one corner to the opposite corner, is {c} in.' },
        ask: { a: 'How tall is the doorway?', b: 'How wide is the doorway?', c: 'How long is the diagonal of the doorway, from one corner to the opposite corner?' },
        names: { a: 'Height of the doorway', b: 'Width of the doorway', c: 'Diagonal of the doorway' },
        range: { a: [72, 96], b: [28, 42], c: [77, 105] },
        ratio: [],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'roof', unit: 'ft',
        setup: 'A roof slopes up in a straight line from its lower edge to the peak.',
        facts: { a: 'The peak is {a} ft higher than the lower edge, measured straight up.', b: 'Measured straight across on level ground, the lower edge is {b} ft from the spot directly under the peak.', c: 'The sloping rafter from the lower edge to the peak is {c} ft long.' },
        ask: { a: 'How much higher is the peak than the lower edge?', b: 'Measured straight across on level ground, how far is the lower edge from the spot directly under the peak?', c: 'How long is the sloping rafter from the lower edge to the peak?' },
        names: { a: 'Height of the peak above the edge', b: 'Distance straight across', c: 'Rafter length' },
        range: { a: [4, 12], b: [8, 20], c: [9, 24] },
        ratio: [{ n: 'a', d: 'b', lo: 0.25, hi: 0.75 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'flagpole', unit: 'm',
        setup: 'A flagpole stands straight up on level ground and casts a shadow on the ground.',
        facts: { a: 'The pole is {a} m tall.', b: 'The shadow is {b} m long.', c: 'The top of the pole is {c} m from the tip of the shadow.' },
        ask: { a: 'How tall is the pole?', b: 'How long is the shadow?', c: 'How far is the top of the pole from the tip of the shadow?' },
        names: { a: 'Height of the pole', b: 'Length of the shadow', c: 'Top of pole to tip of shadow' },
        range: { a: [6, 20], b: [3, 18], c: [7, 26] },
        ratio: [],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'boat', unit: 'm',
        setup: 'A river has straight, parallel banks. A boat is aimed straight across, at a right angle to the banks, and the current carries it downstream as it crosses.',
        facts: { a: 'The river is {a} m wide.', b: 'The current carries the boat {b} m downstream.', c: 'The boat travels {c} m from where it started to where it lands.' },
        ask: { a: 'How wide is the river?', b: 'How far downstream does the current carry the boat?', c: 'How far does the boat travel from where it started to where it lands?' },
        names: { a: 'Width of the river', b: 'Distance downstream', c: 'Distance traveled' },
        range: { a: [30, 120], b: [10, 60], c: [35, 135] },
        ratio: [],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'zip-line', unit: 'm',
        setup: 'A straight zip line cable runs from a platform in a tree down to a post on level ground.',
        facts: { a: 'The platform is {a} m above the ground.', b: 'The post is {b} m from the base of the tree, measured along the ground.', c: 'The cable is {c} m long.' },
        ask: { a: 'How high above the ground is the platform?', b: 'How far is the post from the base of the tree, measured along the ground?', c: 'How long is the cable?' },
        names: { a: 'Height of the platform', b: 'Distance along the ground', c: 'Cable length' },
        range: { a: [6, 20], b: [20, 80], c: [21, 82] },
        ratio: [{ n: 'a', d: 'b', lo: 0.1, hi: 0.5 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'slide', unit: 'ft',
        setup: 'A straight playground slide runs from the top of a platform down to level ground.',
        facts: { a: 'The platform is {a} ft high.', b: 'The end of the slide is {b} ft from the platform, measured along the ground.', c: 'The slide is {c} ft long.' },
        ask: { a: 'How high is the platform?', b: 'How far is the end of the slide from the platform, measured along the ground?', c: 'How long is the slide?' },
        names: { a: 'Height of the platform', b: 'Distance along the ground', c: 'Slide length' },
        range: { a: [4, 8], b: [8, 16], c: [9, 18] },
        ratio: [{ n: 'a', d: 'b', lo: 0.3, hi: 0.6 }],
        unknowns: ['a', 'b', 'c']
      },
      {
        id: 'ski-lift', unit: 'm',
        setup: 'A ski lift cable runs in a straight line up a hillside from a bottom station to a top station.',
        facts: { a: 'The top station is {a} m higher than the bottom station.', b: 'Measured straight across on flat ground, the two stations are {b} m apart.', c: 'The cable between the stations is {c} m long.' },
        ask: { a: 'How many meters higher is the top station than the bottom station?', b: 'Measured straight across on flat ground, how far apart are the two stations?', c: 'How long is the cable between the stations?' },
        names: { a: 'Height gained', b: 'Distance across', c: 'Cable length' },
        range: { a: [100, 400], b: [300, 1200], c: [320, 1300] },
        ratio: [{ n: 'a', d: 'b', lo: 0.2, hi: 0.5 }],
        unknowns: ['a', 'b', 'c']
      }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
