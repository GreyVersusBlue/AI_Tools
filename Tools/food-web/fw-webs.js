/* fw-webs.js — the preset webs for 141 Food Web (improvement list S09, AI-235). `window.FoodWebs`.

   Data only. Each web is the shape WebModel.validate() accepts ({ name, species: [{ id, name, kind,
   eats }] }) plus an `icon` name per species (Tools/food-web/fw-icons.js draws it). `eats` lists the
   FOODS: on the page each one is an arrow from the food to the eater, the way the energy moves.

   Every link is a real feeding relationship (the spec's rule, S09 item 7). The web is a teaching
   simplification: real animals eat more than this, and krill are themselves zooplankton; here
   "zooplankton" means the other small drifting animals, such as copepods, and the page says so.

   Part 1 (AI-235) ships the Ocean web. The Pond and Forest webs of the spec come in part 2.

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
    }
  };
  var ORDER = ['ocean'];

  function copy(w) { return JSON.parse(JSON.stringify(w)); }

  root.FoodWebs = {
    list: function () { return ORDER.map(function (id) { return { id: id, name: WEBS[id].name }; }); },
    get: function (id) { return Object.prototype.hasOwnProperty.call(WEBS, id) ? copy(WEBS[id]) : null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
