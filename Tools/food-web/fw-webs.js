/* fw-webs.js — the preset webs for 141 Food Web (improvement list S09, AI-235). `window.FoodWebs`.

   Data only. Each web is the shape WebModel.validate() accepts ({ name, species: [{ id, name, kind,
   eats }] }) plus an `icon` name per species (Tools/food-web/fw-icons.js draws it). `eats` lists the
   FOODS: on the page each one is an arrow from the food to the eater, the way the energy moves.

   Every link is a real feeding relationship (the spec's rule, S09 item 7). The web is a teaching
   simplification: real animals eat more than this, and krill are themselves zooplankton; here
   "zooplankton" means the other small drifting animals, such as copepods, and the page says so.

   Part 1 (AI-235) shipped the Ocean web; part 2 (AI-263) adds the Pond and Forest webs, exactly the
   links the spec lists. They are simplified the same way: a frog here eats only snails and dragonfly
   nymphs, a fox only mice, rabbits, songbirds and berries, and so on.

     FoodWebs.list()       [{ id, name }]
     FoodWebs.get(id)      a fresh copy of that web, or null */
(function (root) {
  'use strict';

  var WEBS = {
    ocean: {
      name: 'Ocean',
      note: 'Zooplankton here means the small drifting animals other than krill, such as copepods.',
      species: [
        { id: 'phytoplankton', name: 'Phytoplankton', kind: 'producer', eats: [], icon: 'phytoplankton' },
        { id: 'zooplankton', name: 'Zooplankton', kind: 'consumer', eats: ['phytoplankton'], icon: 'zooplankton' },
        { id: 'krill', name: 'Krill', kind: 'consumer', eats: ['phytoplankton'], icon: 'krill' },
        { id: 'herring', name: 'Herring', kind: 'consumer', eats: ['zooplankton', 'krill'], icon: 'fish' },
        { id: 'squid', name: 'Squid', kind: 'consumer', eats: ['krill', 'zooplankton'], icon: 'squid' },
        { id: 'blue-whale', name: 'Blue whale', kind: 'consumer', eats: ['krill'], icon: 'whale' },
        { id: 'tuna', name: 'Tuna', kind: 'consumer', eats: ['herring', 'squid'], icon: 'tuna' },
        { id: 'seal', name: 'Seal', kind: 'consumer', eats: ['herring', 'squid'], icon: 'seal' },
        { id: 'orca', name: 'Orca', kind: 'consumer', eats: ['seal', 'tuna'], icon: 'orca' }
      ]
    },
    pond: {
      name: 'Pond',
      note: 'A tadpole is a young frog; it grazes on algae and pondweed. A dragonfly nymph is a young dragonfly that hunts underwater.',
      species: [
        { id: 'algae', name: 'Algae', kind: 'producer', eats: [], icon: 'algae' },
        { id: 'pondweed', name: 'Pondweed', kind: 'producer', eats: [], icon: 'pondweed' },
        { id: 'water-flea', name: 'Water flea', kind: 'consumer', eats: ['algae'], icon: 'waterflea' },
        { id: 'snail', name: 'Snail', kind: 'consumer', eats: ['algae', 'pondweed'], icon: 'snail' },
        { id: 'tadpole', name: 'Tadpole', kind: 'consumer', eats: ['algae', 'pondweed'], icon: 'tadpole' },
        { id: 'minnow', name: 'Minnow', kind: 'consumer', eats: ['water-flea'], icon: 'fish' },
        { id: 'dragonfly-nymph', name: 'Dragonfly nymph', kind: 'consumer', eats: ['water-flea', 'tadpole'], icon: 'nymph' },
        { id: 'frog', name: 'Frog', kind: 'consumer', eats: ['snail', 'dragonfly-nymph'], icon: 'frog' },
        { id: 'bass', name: 'Bass', kind: 'consumer', eats: ['minnow', 'tadpole', 'dragonfly-nymph'], icon: 'tuna' },
        { id: 'heron', name: 'Heron', kind: 'consumer', eats: ['frog', 'minnow', 'bass'], icon: 'heron' }
      ]
    },
    forest: {
      name: 'Forest',
      note: 'The mouse eats acorns from the oak; the songbird eats berries and caterpillars.',
      species: [
        { id: 'oak', name: 'Oak', kind: 'producer', eats: [], icon: 'oak' },
        { id: 'grass', name: 'Grass', kind: 'producer', eats: [], icon: 'grass' },
        { id: 'berry-bush', name: 'Berry bush', kind: 'producer', eats: [], icon: 'bush' },
        { id: 'caterpillar', name: 'Caterpillar', kind: 'consumer', eats: ['oak'], icon: 'caterpillar' },
        { id: 'rabbit', name: 'Rabbit', kind: 'consumer', eats: ['grass', 'berry-bush'], icon: 'rabbit' },
        { id: 'deer', name: 'Deer', kind: 'consumer', eats: ['grass', 'oak', 'berry-bush'], icon: 'deer' },
        { id: 'mouse', name: 'Mouse', kind: 'consumer', eats: ['oak', 'berry-bush', 'caterpillar'], icon: 'mouse' },
        { id: 'songbird', name: 'Songbird', kind: 'consumer', eats: ['berry-bush', 'caterpillar'], icon: 'bird' },
        { id: 'snake', name: 'Snake', kind: 'consumer', eats: ['mouse'], icon: 'snake' },
        { id: 'fox', name: 'Fox', kind: 'consumer', eats: ['mouse', 'rabbit', 'songbird', 'berry-bush'], icon: 'fox' },
        { id: 'hawk', name: 'Hawk', kind: 'consumer', eats: ['mouse', 'rabbit', 'snake', 'songbird'], icon: 'hawk' }
      ]
    }
  };
  var ORDER = ['ocean', 'pond', 'forest'];

  function copy(w) { return JSON.parse(JSON.stringify(w)); }

  root.FoodWebs = {
    list: function () { return ORDER.map(function (id) { return { id: id, name: WEBS[id].name }; }); },
    get: function (id) { return Object.prototype.hasOwnProperty.call(WEBS, id) ? copy(WEBS[id]) : null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
