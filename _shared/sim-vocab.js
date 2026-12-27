/* sim-vocab.js — the words each simulation's word box shows, with a short
   definition of each (WS22, 2026-12-15). Pure data and three lookups; no
   storage, no DOM, nothing sent anywhere. A sim's "Make flashcards" button
   (SimKit.mountWords) reads it to turn the page's current word box into the
   "term: definition" lines Vocabulary Flashcards (040) takes.

     SimVocab.slugs()                 sims that have a list here
     SimVocab.list(slug)              [{ term, definition }] — a copy, in word-box order
     SimVocab.define(slug, term)      the definition, '' when there is none (case does not matter)
     SimVocab.entries(slug, terms)    [{ term, definition }] for the terms given, in that order;
                                      a term with no definition comes back with '' (040 shows it blank)

   Rules for a definition: at most 120 characters, words a grade 6-8 student
   knows, correct, and never the term itself used to explain the term. The
   page's own word box is the authority on which words appear; the test
   (Tools/sim-vocab/test/sim-vocab.test.mjs) reads every literal vocab list in
   the pages and fails on a word with no definition here.

   095 Cycle Stepper and 104 Cell Explorer build their word boxes from their
   own data files (cy-data.js captions, ce-data.js jobs) and pass those
   definitions to SimKit.mountWords themselves; they have no list here.

   Plain global script (window.SimVocab); a classic file so a page and a node
   `vm` suite load it the same way. */
(function (global) {
  'use strict';

  function row(term, definition) { return { term: term, definition: definition }; }

  var LISTS = {
    'moon-phases': [
      row('new moon', 'The phase when the Moon is on the Sun\u2019s side of Earth, so the half facing us is in shadow and dark.'),
      row('waxing', 'Getting bigger: the lit part of the Moon we see grows from night to night.'),
      row('crescent', 'A thin, curved sliver of the Moon that is lit, less than half the disk.'),
      row('first quarter', 'Half of the Moon\u2019s face we see is lit, one fourth of the way around its orbit after new moon.'),
      row('gibbous', 'More than half the Moon’s face is lit, but not all of it.'),
      row('full moon', 'The phase when the Moon is on the far side of Earth from the Sun, so the whole face we see is lit.'),
      row('waning', 'Getting smaller: the lit part of the Moon we see shrinks from night to night.'),
      row('third quarter', 'Half of the Moon\u2019s face we see is lit, three fourths of the way around its orbit after new moon.'),
      row('orbit', 'The curved path one object takes around another, such as the Moon around Earth.'),
      row('node', 'A point where the Moon’s tilted orbit crosses the flat plane of Earth’s path around the Sun.'),
      row('eclipse', 'When one space object moves into the shadow of another, or blocks the light from it.'),
      row('tide', 'The daily rise and fall of the ocean, caused mostly by the pull of the Moon.'),
      row('high tide', 'When the water at a shore reaches its greatest height, before it starts to fall.'),
      row('low tide', 'When the water at a shore reaches its smallest height, before it starts to rise.'),
      row('range', 'The difference in height between the highest water and the lowest water in a day.'),
      row('bulge', 'Where the ocean is stretched outward: one on the side facing the Moon, one on the far side of Earth.'),
      row('spring tide', 'Near new moon and full moon: the Sun and Moon stretch the ocean along one line, so the range is big.'),
      row('neap tide', 'Near the quarter moons: the Sun and Moon stretch the ocean at right angles, so the range is small.')
    ],
    'punnett-square': [
      row('genotype', 'The pair of gene versions an organism has for a trait, such as Bb.'),
      row('phenotype', 'The trait you can see or measure, such as brown eyes or tall height.'),
      row('allele', 'One version of a gene. You get one from each parent.'),
      row('dominant', 'An allele whose trait shows even when the organism has only one copy of it.'),
      row('recessive', 'An allele whose trait shows only when the organism has two copies of it.'),
      row('gamete', 'A sex cell, an egg or a sperm, that carries one allele of each gene.'),
      row('incomplete dominance', 'When neither allele wins, so a hybrid looks like a blend, such as pink from red and white.')
    ],
    'wave-explorer': [
      row('medium', 'The material a wave travels through, such as air, water or a rope.'),
      row('amplitude', 'The farthest the particles of the medium move from their rest spot as a wave passes. Bigger means more energy.'),
      row('wavelength', 'The distance from one crest to the next crest (or from one compression to the next).'),
      row('frequency', 'How many waves pass one spot each second, measured in hertz (Hz).'),
      row('compression', 'A part of a longitudinal wave, such as sound, where the particles are squeezed close together.'),
      row('rarefaction', 'A part of a longitudinal wave, such as sound, where the particles are spread farther apart.'),
      row('pulse', 'A single bump or dip that travels along a rope or string, instead of a steady train of waves.'),
      row('crest', 'The highest point of a wave, where the medium is farthest above its rest spot.'),
      row('trough', 'The lowest point of a wave, where the medium is farthest below its rest spot.'),
      row('node', 'A point on a standing wave that stays still all the time.'),
      row('antinode', 'A point on a standing wave where the medium moves the most.'),
      row('harmonic', 'One of the steady standing-wave patterns a string can make; the second pattern has twice the frequency of the first.'),
      row('fixed end', 'An end of a rope or string that is held still, so a pulse that reaches it comes back upside down.'),
      row('source', 'A place that makes waves, such as a spot where something taps the water to make ripples.'),
      row('in step', 'Making a crest at the same moment, so both waves rise and fall together.'),
      row('interference', 'What happens when waves meet: where they add the water moves more, and where they cancel it stays still.'),
      row('path difference', 'How much farther a spot is from one source than from the other. A whole number of wavelengths: the waves add.'),
      row('spectrum', 'All the kinds of light and its relatives in order, from long radio waves to short gamma rays.'),
      row('radio wave', 'The longest kind on the strip: one meter or more from crest to crest. TV and AM or FM stations send programs with it.'),
      row('microwave', 'A short kind on the strip, about 1 millimeter to 1 meter long. Ovens and Wi-Fi use it.'),
      row('infrared', 'A kind just longer than red light. Warm things give it off, and some cameras see it.'),
      row('visible light', 'The only kind our eyes can see, about 400 to 700 nanometers long. It runs from violet to red.'),
      row('ultraviolet', 'A kind just shorter than violet. It causes sunburn and can damage living cells.'),
      row('X-ray', 'A very short kind that goes through skin more easily than bone, so it can make pictures of bones.'),
      row('gamma ray', 'The shortest kind on the strip. It comes from the center of an atom and can damage living cells.')
    ],
    'density-buoyancy': [
      row('density', 'How much mass is packed into each unit of volume, such as grams per cubic centimeter.'),
      row('mass', 'The amount of matter in an object, measured in grams or kilograms.'),
      row('volume', 'The amount of space an object takes up, measured in cubic centimeters or liters.'),
      row('displace', 'To push aside. A sinking object pushes aside its own volume of water.'),
      row('buoyant force', 'The upward push a fluid puts on an object in it, equal to the weight of the fluid displaced.'),
      row('average density', 'An object’s total mass divided by its total volume, counting any air or empty space inside.')
    ],
    'plate-boundaries': [
      row('trench', 'A very deep, narrow valley in the ocean floor where one plate sinks under another.'),
      row('volcanic arc', 'A curved line of volcanoes that forms above the slab of crust that is diving into the mantle.'),
      row('island arc', 'A curved chain of volcanoes rising from the sea where one ocean plate sinks under another.'),
      row('mountains', 'High land pushed up where plates press together or where volcanoes build up.'),
      row('mid-ocean ridge', 'An underwater mountain chain where two plates pull apart and new sea floor forms.'),
      row('rift valley', 'A long, low strip of land that drops down where the crust is stretching and pulling apart.'),
      row('sinking plate', 'The slab of crust that bends down into the hot mantle where it meets another slab at a trench.'),
      row('new crust', 'Fresh rock that forms when melted rock rises and hardens where plates move apart.'),
      row('earthquakes', 'Shaking of the ground when rock suddenly slips along a break in Earth’s crust.'),
      row('offset', 'The sideways shift of something, such as a road or a stream, cut by a fault.')
    ],
    'forces-and-motion': [
      row('force', 'A push or a pull on an object, measured in newtons (N).'),
      row('net force', 'The total of all the pushes and pulls on an object, counting direction. It decides how its motion changes.'),
      row('friction', 'A force between touching surfaces that works against sliding, or against starting to slide.'),
      row('mass', 'The amount of matter in an object. The more it has, the harder it is to speed up or slow down.'),
      row('acceleration', 'How fast an object’s velocity changes, in meters per second each second (m/s²).'),
      row('velocity', 'How fast an object moves and in which direction, such as 5 m/s to the right.')
    ],
    'seasons-and-tilt': [
      row('tilt', 'Earth\u2019s axis leans about 23.5 degrees from straight up-and-down to its orbit, and always points the same way in space.'),
      row('axis', 'The imaginary line through Earth from pole to pole that it spins around.'),
      row('solstice', 'Either of two days, in June and December, when the noon Sun is farthest north or south: the longest or shortest day.'),
      row('equinox', 'A day in spring and in fall when day and night are nearly the same length.'),
      row('latitude', 'How far a place is north or south of the equator, measured in degrees.'),
      row('daylight', 'The hours between sunrise and sunset, when the Sun is above the horizon.'),
      row('noon Sun height', 'How high the Sun is above the horizon at midday, measured in degrees.')
    ]
  };

  function slugs() { return Object.keys(LISTS); }

  function list(slug) {
    return (LISTS[slug] || []).map(function (r) { return { term: r.term, definition: r.definition }; });
  }

  function define(slug, term) {
    var key = String(term == null ? '' : term).trim().toLowerCase();
    var rows = LISTS[slug] || [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].term.toLowerCase() === key) return rows[i].definition;
    }
    return '';
  }

  /** A term may be a string, or { term, definition } (a page that builds its own word box passes its
      own definition, which wins over this file's). Blank terms are dropped and a repeat is kept once. */
  function entries(slug, terms) {
    var seen = {};
    var out = [];
    (Array.isArray(terms) ? terms : []).forEach(function (t) {
      var term = String(t && typeof t === 'object' ? t.term : t == null ? '' : t).trim();
      if (!term) return;
      var key = term.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      var own = t && typeof t === 'object' && t.definition ? String(t.definition).trim() : '';
      out.push({ term: term, definition: own || define(slug, term) });
    });
    return out;
  }

  global.SimVocab = { slugs: slugs, list: list, define: define, entries: entries };
})(typeof window !== 'undefined' ? window : globalThis);
