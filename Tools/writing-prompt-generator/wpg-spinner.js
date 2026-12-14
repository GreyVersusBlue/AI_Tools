/* Writing Prompt Generator — the story spinner (WE18). Four slots (a character,
   a setting, a problem and an object), forty phrases each, drawn together for a
   story starter that is not one of the generator's prompts.

   Each list is split three ways, the way the generator's own grade bands are:
   `both` for either band, `ms` for middle school only and `hs` for high school
   only. lists(bands) returns, per slot, the phrases a band choice allows: the
   `both` ones plus the band's own (every phrase when both bands are chosen).

   spin(lists, locks, rng, used) draws one phrase for every slot that is not
   locked. `locks` maps a slot key to the locked phrase; a locked slot keeps it
   and is not drawn. `used` is what each slot has shown since its list last ran
   out: a slot never repeats a phrase until its whole list has been shown, and
   when the list is exhausted it starts again without handing back the phrase it
   just showed. spin() returns { slots, used } and changes neither argument.

   The phrases are fictional and school-appropriate: no brands, no real people,
   nothing that needs a trigger note. They are not tagged by a teacher; the
   second-model check is recorded in HISTORY.md.

   Pure data and pure functions: no DOM, no storage, no Math.random (the caller
   passes `rng`, which the page takes from _shared/rng.js). */
(function (global) {
  'use strict';

  var SLOTS = [
    { key: 'character', label: 'Character' },
    { key: 'setting', label: 'Setting' },
    { key: 'problem', label: 'Problem' },
    { key: 'object', label: 'Object' }
  ];

  var DATA = {
    character: {
      both: [
        'a nervous substitute teacher', 'a retired astronaut', 'a twelve-year-old inventor',
        'a lighthouse keeper', 'a food-truck owner', 'a clumsy magician', 'the new kid in town',
        'a night-shift baker', 'a stubborn grandmother', 'a talking parrot', 'a school bus driver',
        'a lost explorer', 'a shy trumpet player', 'a young beekeeper', 'a track star with a secret',
        'a museum guard', 'a retired detective', 'a farmer with a strange map',
        'a twin who is always late', 'a deep-sea diver', 'a toy-store clerk', 'a village storyteller',
        'a rookie park ranger', 'a cheerful robot', 'a goalkeeper who never gives up',
        'a runaway circus pony'
      ],
      ms: [
        'a dragon who is afraid of fire', 'two best friends on a class trip',
        'a kid who can shrink to the size of a pencil', 'a talking backpack',
        'a wizard’s clumsy apprentice', 'a snow-day hero', 'a goldfish with big plans'
      ],
      hs: [
        'a first-year teacher on the last day of school', 'a scholarship student far from home',
        'a reporter for the school paper', 'an exhausted emergency-room nurse',
        'a translator who speaks four languages', 'a night-class student', 'a rookie wildfire firefighter'
      ]
    },
    setting: {
      both: [
        'a lighthouse in a storm', 'a bus stop in a snowstorm', 'the school courtyard at midnight',
        'a crowded train station', 'a desert gas station', 'an abandoned amusement park',
        'a library after closing time', 'a rowboat in thick fog', 'a mountain cabin with no signal',
        'the last row of a movie theater', 'a farmers’ market at sunrise', 'a floating island',
        'a quiet campsite', 'the back of a moving truck', 'a flooded basement',
        'a space station orbiting Mars', 'a school cafeteria during a blackout',
        'a treehouse at dusk', 'a ferry crossing a wide river', 'an attic full of old trunks',
        'a small-town parade', 'a locked science lab', 'a cave behind a waterfall',
        'an airport during a long delay', 'a rooftop garden in the city',
        'a gym the night before the big game'
      ],
      ms: [
        'a classroom where every clock has stopped', 'a school hallway full of fog',
        'a candy factory that runs backward', 'a pirate ship in the parking lot',
        'a village inside a giant tree', 'a playground at the bottom of the sea',
        'a hot-air balloon above the clouds'
      ],
      hs: [
        'a city bus at five in the morning', 'a hospital waiting room', 'an auditorium during graduation rehearsal',
        'a crowded apartment kitchen', 'a small-town newspaper office',
        'a laundromat at closing time', 'an empty stadium after a season-ending loss'
      ]
    },
    problem: {
      both: [
        'a promise that is hard to keep', 'a map with one piece missing',
        'a secret that is about to slip out', 'a race against the clock',
        'a message delivered to the wrong person', 'a rule that makes no sense',
        'a storm that will not stop', 'a lost key that opens something important',
        'two friends who want the same thing', 'a mistake that must be fixed before morning',
        'a sound no one else can hear', 'a bridge that is about to close',
        'a warning no one will take seriously', 'a plan that goes wrong in the first minute',
        'a stranger who knows too much', 'a door that was open yesterday and is locked today',
        'a contest that seems unfair', 'a pet that has gone missing',
        'a power outage at the worst moment', 'a challenge no one has ever won',
        'an invitation no one can explain', 'a lie that keeps growing',
        'a shortcut that leads somewhere unexpected', 'a borrowed item that gets broken',
        'an apology that is long overdue', 'a clue hidden in plain sight'
      ],
      ms: [
        'a wish that works too well', 'a machine that will not turn off',
        'a class pet that escapes on field-trip day', 'a spell that shrinks everything it touches',
        'a board game that comes to life', 'a sandwich that makes you invisible for ten minutes',
        'a pet that learns to talk and will not stop'
      ],
      hs: [
        'a choice between loyalty and honesty', 'an opportunity that comes with a cost',
        'a second chance that arrives too late', 'a team that has to choose between two captains',
        'a job offer that means moving away', 'a decision that cannot be undone',
        'a friendship slowly drifting apart'
      ]
    },
    object: {
      both: [
        'a cracked pocket watch', 'a key with no lock', 'a faded photograph',
        'a flashlight with a dying battery', 'a hand-drawn map', 'a jar of buttons',
        'a locked wooden box', 'a pair of muddy boots', 'a compass that points the wrong way',
        'a bicycle bell', 'an old radio', 'a folded paper crane', 'a heavy brass telescope',
        'a lunchbox with a note inside', 'a glass marble', 'a torn ticket stub',
        'a notebook with missing pages', 'a snow globe with a tiny house inside',
        'a postcard with no return address', 'a seashell that hums', 'a pair of old roller skates',
        'a rusty harmonica', 'a mysterious seed', 'a coin from another country',
        'a recipe card in careful handwriting', 'a pair of mismatched mittens'
      ],
      ms: [
        'a backpack that is bigger on the inside', 'a pencil whose drawings come alive',
        'a shoebox full of tiny stars', 'sneakers that never get tired',
        'a very small dragon egg', 'an eraser that rubs out more than pencil', 'a spoon that sings'
      ],
      hs: [
        'a letter that was never mailed', 'an unfinished college application',
        'a cassette tape with a faded label', 'a borrowed jacket', 'a grandfather’s toolbox',
        'a phone with one unread message', 'a key to an apartment that no longer exists'
      ]
    }
  };

  function slotKeys() {
    return SLOTS.map(function (s) { return s.key; });
  }

  /** The phrases a choice of grade bands allows, per slot, in a stable order.
      bands is an array of 'ms' and/or 'hs'; empty or both means every phrase. */
  function lists(bands) {
    var ms = Array.isArray(bands) && bands.indexOf('ms') !== -1;
    var hs = Array.isArray(bands) && bands.indexOf('hs') !== -1;
    var out = {};
    SLOTS.forEach(function (s) {
      var d = DATA[s.key];
      var l = d.both.slice();
      if (ms === hs) l = l.concat(d.ms, d.hs);
      else if (ms) l = l.concat(d.ms);
      else l = l.concat(d.hs);
      out[s.key] = l;
    });
    return out;
  }

  function pickFrom(pool, rng) {
    var i = Math.floor(rng() * pool.length);
    return pool[i >= pool.length ? pool.length - 1 : i];
  }

  /** Draw every unlocked slot. See the header for the rules. */
  function spin(listsByKey, locks, rng, used) {
    var slots = {};
    var nextUsed = {};
    locks = locks || {};
    used = used || {};
    SLOTS.forEach(function (s) {
      var key = s.key;
      var list = (listsByKey && listsByKey[key]) || [];
      var seen = Array.isArray(used[key]) ? used[key].slice() : [];
      if (typeof locks[key] === 'string' && locks[key]) {
        slots[key] = locks[key];
        nextUsed[key] = seen;
        return;
      }
      if (!list.length) {
        slots[key] = '';
        nextUsed[key] = seen;
        return;
      }
      var pool = list.filter(function (t) { return seen.indexOf(t) === -1; });
      if (!pool.length) {
        var last = seen.length ? seen[seen.length - 1] : null;
        seen = [];
        pool = list.filter(function (t) { return t !== last; });
        if (!pool.length) pool = list.slice();
      }
      var pick = pickFrom(pool, rng);
      seen.push(pick);
      slots[key] = pick;
      nextUsed[key] = seen;
    });
    return { slots: slots, used: nextUsed };
  }

  var api = { SLOTS: SLOTS, DATA: DATA, slotKeys: slotKeys, lists: lists, spin: spin };
  global.WpgSpinner = api;
})(typeof window !== 'undefined' ? window : globalThis);
