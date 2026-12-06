/* Text Structure Toolkit (130): the five structures and the sample passages, as data.

   Publishes window.TstData = { STRUCTURES, PASSAGES, structure(key), signalRanges(text, signals),
   wordCount(text) }. A plain script that needs nothing; tst-data.test.mjs runs it in a vm.

   STRUCTURES, in teaching order: { key, name, question (what a reader asks of a text with this
   structure), definition, organizer (the name of its blank organizer), signals (the signal words
   on its poster, 8 to 12, from the E17 spec) }.

   PASSAGES: { id, structure, grade (6, 7 or 8), title, text, signals, why }. Every passage is
   original informational text written for this tool (no textbook or published anchor text),
   60 to 120 words, with one structure and no signal word of another structure's poster (the
   test checks both). `signals` are the words the reveal highlights: each is on its structure's
   poster and occurs in the text, whole words, any case. `why` is one sentence that names them
   and says what they signal. Ids are 'p' + a number and are never reused: append only.

   Part 1 of E17 (AI-202, v733) ships two passages per structure, one for grade 6 and one for
   grade 8, each checked by a second model for fact accuracy and single-structure clarity
   (HISTORY.md). Part 2 adds the rest of the thirty (two per structure per grade) and the
   passage worksheet with its key. No passage carries a reading-level label: the test prints a
   Flesch-Kincaid estimate for the record only. */
(function (global) {
  'use strict';

  var STRUCTURES = [
    {
      key: 'description', name: 'Description', question: 'What is it like?',
      definition: 'The author describes a topic by listing its features, characteristics and examples.',
      organizer: 'Description web',
      signals: ['for example', 'such as', 'for instance', 'characteristics', 'including', 'looks like', 'appears', 'is made of']
    },
    {
      key: 'sequence', name: 'Sequence', question: 'In what order does it happen?',
      definition: 'The author tells events or steps in the order they happen.',
      organizer: 'Sequence chain',
      signals: ['first', 'next', 'then', 'finally', 'before', 'after', 'meanwhile', 'at last']
    },
    {
      key: 'compare-contrast', name: 'Compare and contrast', question: 'How are they alike and different?',
      definition: 'The author explains how two or more things are alike and how they are different.',
      organizer: 'Compare chart',
      signals: ['similar', 'different', 'both', 'however', 'unlike', 'on the other hand', 'in contrast', 'while', 'whereas']
    },
    {
      key: 'cause-effect', name: 'Cause and effect', question: 'Why did it happen, and what happened as a result?',
      definition: 'The author explains why something happens (the cause) and what happens because of it (the effect).',
      organizer: 'Cause and effect arrows',
      signals: ['because', 'since', 'as a result', 'therefore', 'so', 'consequently', 'due to', 'leads to']
    },
    {
      key: 'problem-solution', name: 'Problem and solution', question: 'What is the problem, and how is it solved?',
      definition: 'The author describes a problem and one or more ways to solve it.',
      organizer: 'Problem and solution boxes',
      signals: ['problem', 'issue', 'solution', 'solve', 'so that', 'one answer', 'challenge', 'to fix']
    }
  ];

  var PASSAGES = [
    { id: 'p0', structure: 'description', grade: 6, title: 'The Barn Owl',
      text: 'The barn owl is a night hunter with many special features. Its pale, heart-shaped face looks like a shallow dish that gathers sound toward its ears. Its feathers have soft, fringed edges, and it flies almost silently. Other characteristics help it hunt in the dark, such as long legs and sharp, curved talons. Its back is usually golden brown and gray, its chest is white, and its dark eyes face forward. For example, a barn owl can find a mouse moving under grass or snow just by listening.',
      signals: ['looks like', 'characteristics', 'such as', 'For example'],
      why: 'Looks like, characteristics, such as and for example point to the owl’s features and examples of them.' },
    { id: 'p1', structure: 'description', grade: 8, title: 'Granite',
      text: 'Granite is a common rock that forms deep underground when melted rock cools slowly. It is made of several minerals, including quartz, feldspar and mica. Each mineral appears as a separate grain of color: quartz looks like cloudy gray glass, feldspar is often pink or white, and mica shows up as small, shiny flakes. Its characteristics also include great hardness; for instance, a steel knife usually cannot scratch it. Granite is often used for countertops, steps and monuments.',
      signals: ['is made of', 'including', 'appears', 'looks like', 'for instance', 'characteristics'],
      why: 'Is made of, including, appears, looks like, for instance and characteristics list what granite is made of and what it is like.' },
    { id: 'p2', structure: 'sequence', grade: 6, title: 'Washing Your Hands',
      text: 'Washing your hands well takes only a few steps. First, wet your hands with clean running water. Next, turn off the tap and put on soap. Then rub your hands together until the soap makes a lather, and scrub the backs of your hands, between your fingers and under your nails for at least twenty seconds. After scrubbing, rinse your hands well under clean running water. Finally, dry them with a clean towel or let them air-dry.',
      signals: ['First', 'Next', 'Then', 'After', 'Finally'],
      why: 'First, next, then, after and finally put the steps of hand washing in order.' },
    { id: 'p3', structure: 'sequence', grade: 8, title: 'How a Bill Becomes a Law',
      text: 'An idea must pass through several stages before it becomes a federal law. First, a member of Congress introduces it as a bill in the House of Representatives or the Senate. Next, a committee studies the bill, holds hearings and may change it. The bill then goes to the full chamber, where members debate it and vote. If a majority votes yes, the bill moves to the other chamber, which repeats the process. At last, once the two chambers have passed the same version, the bill reaches the president, who may sign it into law or veto it.',
      signals: ['before', 'First', 'Next', 'then', 'At last'],
      why: 'Before, first, next, then and at last show the order of the stages a bill passes through.' },
    { id: 'p4', structure: 'compare-contrast', grade: 6, title: 'Alligators and Crocodiles',
      text: 'Alligators and crocodiles are both large reptiles that hunt in and near water. Their bodies are similar, with thick, scaly skin, strong tails and powerful jaws. However, their snouts are different. An alligator has a wide, U-shaped snout, whereas a crocodile has a narrower, V-shaped snout. Unlike an alligator, a crocodile shows some of its lower teeth when its mouth is closed. Most alligators live in fresh water, while many crocodiles can live in salt water.',
      signals: ['both', 'similar', 'However', 'different', 'whereas', 'Unlike', 'while'],
      why: 'Both and similar show how the two reptiles are alike; however, different, whereas, unlike and while show how they differ.' },
    { id: 'p5', structure: 'compare-contrast', grade: 8, title: 'Weather and Climate',
      text: 'People often mix up weather and climate, yet the two ideas are different. Weather describes conditions in the air over hours or days, like a rainy afternoon or a windy morning. Climate, in contrast, is the usual pattern of weather in a place over many years. Both rely on the same measurements, like temperature and rainfall. One cold week tells us about the weather, whereas thirty years of records tell us about the climate. Weather can change in an hour; on the other hand, a region’s climate usually changes only over decades or longer.',
      signals: ['different', 'in contrast', 'Both', 'whereas', 'on the other hand'],
      why: 'Both shows how weather and climate are alike; different, in contrast, whereas and on the other hand show how they differ.' },
    { id: 'p6', structure: 'cause-effect', grade: 6, title: 'Why Bread Rises',
      text: 'Bread dough rises because of tiny living organisms called yeast. When yeast is mixed into dough, it feeds on sugars and gives off carbon dioxide gas. The gas forms bubbles, and stretchy gluten in the dough traps them. As a result, the dough puffs up. In the oven, heat makes the bubbles grow even more, so the loaf gets a little taller. The heat also kills the yeast and firms up the dough; therefore, the loaf keeps its shape as it cools.',
      signals: ['because', 'As a result', 'so', 'therefore'],
      why: 'Because, as a result, so and therefore show what makes the dough rise and what happens because of it.' },
    { id: 'p7', structure: 'cause-effect', grade: 8, title: 'Why Earth Has Seasons',
      text: 'Earth has seasons because its axis is tilted. As Earth travels around the Sun, the axis keeps pointing in the same direction in space. Consequently, for part of the year the Northern Hemisphere leans toward the Sun. Sunlight strikes it more directly and the days are longer; as a result, that half of Earth warms up and has summer. Six months later, the same hemisphere leans away from the Sun. Due to the lower angle of sunlight and the shorter days, it cools and has winter.',
      signals: ['because', 'Consequently', 'as a result', 'Due to'],
      why: 'Because, consequently, as a result and due to connect the tilt of Earth’s axis to the seasons it causes.' },
    { id: 'p8', structure: 'problem-solution', grade: 6, title: 'A Thirsty Garden',
      text: 'Our class garden had one big problem: every summer, many plants dried up with no one at school to water them. The class met to solve it. One answer was a drip hose hooked up to a timer. The timer turns on the water early each morning so that the roots get a slow, steady drink. To fix the issue of the soil drying out in the hot sun, the class also spread a layer of mulch over the beds. Now the garden stays green all summer long.',
      signals: ['problem', 'solve', 'One answer', 'so that', 'To fix', 'issue'],
      why: 'Problem and issue name what went wrong; solve, one answer, so that and to fix tell how the class dealt with it.' },
    { id: 'p9', structure: 'problem-solution', grade: 8, title: 'Turning Down the Lights',
      text: 'Light pollution is a challenge in many towns. Bright outdoor lights shine into the night sky and hide the stars. They can also confuse wildlife: newly hatched sea turtles may crawl toward a lit road instead of the ocean. One answer is a shield that aims a streetlight down at the ground, so that light falls only where people need it. Motion sensors offer another solution by switching lights on only when someone walks by. Some beach towns solve the problem for turtles by using dim amber lights during nesting season.',
      signals: ['challenge', 'One answer', 'so that', 'solution', 'solve', 'problem'],
      why: 'Challenge and problem name the trouble; one answer, so that, solution and solve tell how towns are dealing with it.' }
  ];

  function structure(key) {
    for (var i = 0; i < STRUCTURES.length; i++) if (STRUCTURES[i].key === key) return STRUCTURES[i];
    return null;
  }

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* Every whole-word, any-case occurrence of each phrase in `signals`, longest phrase first and
     never overlapping ("so that" is one signal, not "so" and then "that"). Returns
     [{ start, end, signal }] sorted by start; `signal` is the entry of `signals` it matched.
     The page highlights exactly these ranges, and the test uses the same function. */
  function signalRanges(text, signals) {
    var list = (signals || []).slice().sort(function (a, b) { return b.length - a.length; });
    var taken = [], out = [];
    list.forEach(function (sig) {
      var re = new RegExp('(^|[^A-Za-z’\'])(' + escapeRe(sig).replace(/ /g, '\\s+') + ')(?=$|[^A-Za-z’\'])', 'gi');
      var m;
      while ((m = re.exec(text))) {
        var start = m.index + m[1].length, end = start + m[2].length;
        var clash = taken.some(function (r) { return start < r[1] && end > r[0]; });
        if (!clash) { taken.push([start, end]); out.push({ start: start, end: end, signal: sig }); }
        re.lastIndex = end;
      }
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }

  function wordCount(text) { return (String(text).match(/[A-Za-z0-9’'-]+/g) || []).length; }

  global.TstData = { STRUCTURES: STRUCTURES, PASSAGES: PASSAGES, structure: structure, signalRanges: signalRanges, wordCount: wordCount };
})(typeof window !== 'undefined' ? window : globalThis);
