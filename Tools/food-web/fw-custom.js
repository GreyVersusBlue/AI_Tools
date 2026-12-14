/* fw-custom.js — the teacher's own web on 141 Food Web ("Build my own", improvement list S09 part 3, AI-286).
   `window.CustomWeb`.

   Pure: no DOM, no storage, no clock. The page reads and writes the key food-web:custom:v1 through
   _shared/store.js and hands this file what it read; Tools/food-web/test/fw-custom.test.mjs holds every rule.

   THE PALETTE. Build mode adds organisms from a fixed list of 24 (the spec's S09 item 5): seven producers and
   seventeen animals, every one an organism the preset webs already draw or a real one that fills a gap (kelp, and
   the sea urchin that grazes it). No person and no pet. A species added from the palette keeps the palette's id,
   name and drawing, so a web can hold each organism once and the limit of 24 species is the whole palette.

   THE EDITS. A tab never writes the web it holds in memory. Each edit is an operation, and the page applies it
   to the web as it is on disk at that moment (apply(disk, op)), then writes the result. So a second tab that is
   out of date cannot delete a species the first tab added, or undo food the first tab gave: an edit touches only
   the species it names (merging by species id, as AI-282 does for 057's keys by key id). Where the disk no longer
   allows the edit (the species was deleted in the other tab), apply() refuses with a sentence and changes nothing.

     CustomWeb.PALETTE             [{ id, name, kind, icon, group }] (24)
     CustomWeb.GROUPS              [{ id, label }] the palette's groups, in menu order
     CustomWeb.KEY                 'food-web:custom:v1'
     CustomWeb.MAX_LEVELS          5 (WebModel.LIMITS.levels)
     CustomWeb.empty()             { name: 'My web', species: [] }
     CustomWeb.fromStored(v)       a clean web from what was read (null, junk or an empty web give empty())
     CustomWeb.toStored(web)       what is written: { name, species: [{ id, name, kind, eats }] }; a web with no species
                                   keeps only a name the teacher typed, and with the default name it is null (the page
                                   then removes the key)
     CustomWeb.withIcons(web)      a copy with each species' drawing (the palette's, or none for an id it does not know)
     CustomWeb.DIETS               { id: [food ids] } what each organism of the palette plausibly eats (AI-326, below)
     CustomWeb.foodChoices(web, id, opts)
                                   the ids `id` may eat: the species in the web on its DIETS line, less itself and anything
                                   that eats it, directly or through others, so no choice can make a cycle, plus whatever it
                                   already eats (a food from before the diets, or ticked with "Allow any food", is kept and
                                   shown, never dropped). With opts.any (the teacher's "Allow any food" switch), every
                                   species but itself and what eats it, as before AI-326. For an organism not yet in the
                                   web, the same over every species in it. An id with no DIETS line (none on the palette)
                                   may eat anything.
     CustomWeb.apply(web, op)      { web } or { error }. `op` is one of
                                   An 'add' or 'eats' op carries any: true when the teacher's switch is on; without it a
                                   food off the organism's DIETS line is refused (one it already eats stays).
                                     { type: 'add', id, eats }       an organism from the palette, with its food
                                     { type: 'eats', id, eats }      what a consumer eats, replaced
                                     { type: 'eats', id, add, remove }  one food ticked or unticked, applied to the
                                                                    food on disk now (the page sends this, so a
                                                                    stale tab cannot undo the other tab's ticks)
                                     { type: 'delete', id }          take a species out of the web for good
                                     { type: 'name', name }          the web's name
                                     { type: 'replace', web }        the whole web (a shared link kept, Start over)
                                   The result always passes WebModel.validate(), or is the empty web. */
(function (root) {
  'use strict';

  var KEY = 'food-web:custom:v1';
  var GROUPS = [
    { id: 'producer', label: 'Producers' },
    { id: 'small', label: 'Small animals and insects' },
    { id: 'cold', label: 'Fish, amphibians and reptiles' },
    { id: 'bird', label: 'Birds' },
    { id: 'mammal', label: 'Mammals' }
  ];
  function P(id, name, icon) { return { id: id, name: name, kind: 'producer', icon: icon, group: 'producer' }; }
  function C(id, name, icon, group) { return { id: id, name: name, kind: 'consumer', icon: icon, group: group }; }
  var PALETTE = [
    P('grass', 'Grass', 'grass'),
    P('algae', 'Algae', 'algae'),
    P('phytoplankton', 'Phytoplankton', 'phytoplankton'),
    P('oak', 'Oak', 'oak'),
    P('berry-bush', 'Berry bush', 'bush'),
    P('pondweed', 'Pondweed', 'pondweed'),
    P('kelp', 'Kelp', 'kelp'),
    C('zooplankton', 'Zooplankton', 'zooplankton', 'small'),
    C('krill', 'Krill', 'krill', 'small'),
    C('water-flea', 'Water flea', 'waterflea', 'small'),
    C('snail', 'Snail', 'snail', 'small'),
    C('sea-urchin', 'Sea urchin', 'urchin', 'small'),
    C('caterpillar', 'Caterpillar', 'caterpillar', 'small'),
    C('dragonfly-nymph', 'Dragonfly nymph', 'nymph', 'small'),
    C('tadpole', 'Tadpole', 'tadpole', 'cold'),
    C('minnow', 'Minnow', 'fish', 'cold'),
    C('frog', 'Frog', 'frog', 'cold'),
    C('snake', 'Snake', 'snake', 'cold'),
    C('songbird', 'Songbird', 'bird', 'bird'),
    C('hawk', 'Hawk', 'hawk', 'bird'),
    C('rabbit', 'Rabbit', 'rabbit', 'mammal'),
    C('deer', 'Deer', 'deer', 'mammal'),
    C('mouse', 'Mouse', 'mouse', 'mammal'),
    C('fox', 'Fox', 'fox', 'mammal')
  ];
  var BY = {};
  PALETTE.forEach(function (p) { BY[p.id] = p; });

  /* THE DIETS (AI-326, MASTER-LIST ML-85): what each organism of the palette plausibly eats, among the palette, so
     "Build my own" offers a rabbit grass and not a hawk or kelp. Producers eat nothing; plant eaters eat plants or algae;
     meat eaters animals of a size they really take; omnivores both. Broad on purpose: a generic snail is a pond and a
     land snail (no kelp), a generic snake one that takes mice and frogs (not adult rabbits). A teacher who wants
     something else turns on "Allow any food". Decomposers are the bar under the web, not species, so they have no
     line. CONTENT: checked by a second model (AI-326; it took kelp off the snail and the rabbit off the snake). */
  var DIETS = {
    'grass': [], 'algae': [], 'phytoplankton': [], 'oak': [], 'berry-bush': [], 'pondweed': [], 'kelp': [],
    'zooplankton': ['phytoplankton', 'algae'],
    'krill': ['phytoplankton', 'algae', 'zooplankton'],
    'water-flea': ['algae', 'phytoplankton'],
    'snail': ['algae', 'pondweed', 'grass', 'berry-bush', 'oak'],
    'sea-urchin': ['kelp', 'algae'],
    'caterpillar': ['oak', 'berry-bush', 'grass'],
    'dragonfly-nymph': ['water-flea', 'zooplankton', 'tadpole', 'minnow'],
    'tadpole': ['algae', 'pondweed', 'phytoplankton'],
    'minnow': ['algae', 'zooplankton', 'water-flea', 'dragonfly-nymph'],
    'frog': ['caterpillar', 'snail', 'dragonfly-nymph'],
    'snake': ['frog', 'tadpole', 'minnow', 'mouse', 'songbird'],
    'songbird': ['caterpillar', 'snail', 'berry-bush', 'grass', 'oak'],
    'hawk': ['mouse', 'rabbit', 'snake', 'songbird', 'frog'],
    'rabbit': ['grass', 'berry-bush', 'oak'],
    'deer': ['grass', 'oak', 'berry-bush'],
    'mouse': ['grass', 'oak', 'berry-bush', 'caterpillar'],
    'fox': ['rabbit', 'mouse', 'songbird', 'frog', 'berry-bush']
  };
  function inDiet(id, food) { return !DIETS[id] || DIETS[id].indexOf(food) >= 0; }

  function M() {
    var m = root.WebModel;
    if (!m) throw new Error('fw-custom.js needs Tools/food-web/fw-model.js loaded first');
    return m;
  }
  function maxLevels() { return M().LIMITS.levels; }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function empty() { return { name: 'My web', species: [] }; }
  function find(web, id) {
    for (var i = 0; i < web.species.length; i++) if (web.species[i].id === id) return web.species[i];
    return null;
  }
  function nameOf(web, id) { var s = find(web, id); return s ? s.name : id; }
  function cleanName(n) { return typeof n === 'string' && n.trim() ? n.trim().slice(0, 60) : 'My web'; }

  function fromStored(v) {
    if (v && typeof v === 'object' && Array.isArray(v.species) && !v.species.length && typeof v.name === 'string') return { name: cleanName(v.name), species: [] };
    var clean = M().validate(v);
    return clean || empty();
  }
  function toStored(web) {
    if (!web || !Array.isArray(web.species)) return null;
    if (!web.species.length) return cleanName(web.name) === 'My web' ? null : { name: cleanName(web.name), species: [] };
    return M().validate(web);
  }
  function withIcons(web) {
    var out = copy(web);
    out.species.forEach(function (s) { s.icon = BY[s.id] ? BY[s.id].icon : null; });
    return out;
  }

  /* every species that eats `id`, directly or through others */
  function eatersAbove(web, id) {
    var seen = {}, todo = [id];
    while (todo.length) {
      var x = todo.pop();
      web.species.forEach(function (s) {
        if (s.eats.indexOf(x) >= 0 && !seen[s.id]) { seen[s.id] = true; todo.push(s.id); }
      });
    }
    return seen;
  }
  function foodChoices(web, id, opts) {
    var me = find(web, id), any = !!(opts && opts.any);
    var above = me ? eatersAbove(web, id) : {}, has = me ? me.eats : [];
    return web.species.filter(function (s) {
      return s.id !== id && !above[s.id] && (any || inDiet(id, s.id) || has.indexOf(s.id) >= 0);
    }).map(function (s) { return s.id; });
  }
  /* the sentence for a food off the diet */
  function offDiet(name, food) {
    return 'The ' + name.toLowerCase() + ' does not eat ' + food.toLowerCase() + '. To give it any food, turn on Allow any food.';
  }

  /* a web that passes WebModel, or the sentence that says why not */
  function check(web) {
    if (!web.species.length) return null;
    var why = M().problems(web);
    if (!why.length) return null;
    var tooTall = why.filter(function (w) { return /levels/.test(w); });
    return tooTall.length ? 'That would make the web more than ' + maxLevels() + ' levels tall; real food chains are rarely longer.' : why[0];
  }
  function done(web) {
    var bad = check(web);
    return bad ? { error: bad } : { web: web };
  }

  function apply(disk, op) {
    var web = copy(disk && Array.isArray(disk.species) ? disk : empty());
    if (!op || typeof op !== 'object') return { error: 'Nothing to change.' };
    var lim = M().LIMITS;
    if (op.type === 'name') {
      web.name = cleanName(op.name);
      return done(web);
    }
    if (op.type === 'replace') {
      if (!op.web || !op.web.species || !op.web.species.length) return { web: empty() };
      var clean = M().validate(op.web);
      return clean ? { web: clean } : { error: 'That web cannot be opened: ' + M().problems(op.web)[0] + '.' };
    }
    if (op.type === 'add') {
      var p = BY[op.id];
      if (!p) return { error: 'That organism is not on the list.' };
      if (find(web, op.id)) return { error: p.name + ' is already in the web.' };
      if (web.species.length >= lim.species) return { error: 'A web holds at most ' + lim.species + ' species.' };
      var eats = [];
      if (p.kind === 'consumer') {
        eats = (op.eats || []).filter(function (f, i, a) { return !!find(web, f) && a.indexOf(f) === i; });
        var odd = op.any ? [] : eats.filter(function (f) { return !inDiet(p.id, f); });
        if (odd.length) return { error: offDiet(p.name, nameOf(web, odd[0])) };
        if (!eats.length) return { error: 'Tick at least one food for the ' + p.name.toLowerCase() + ' first: an animal must eat something.' };
      }
      web.species.push({ id: p.id, name: p.name, kind: p.kind, eats: eats });
      return done(web);
    }
    if (op.type === 'eats') {
      var s = find(web, op.id);
      if (!s) return { error: 'That species is no longer in the web (it was changed in another tab).' };
      if (s.kind !== 'consumer') return { error: 'A producer makes its own food and eats nothing.' };
      var ok = foodChoices(web, op.id, { any: op.any }), asked = op.eats || [];
      if (Array.isArray(op.add) || Array.isArray(op.remove)) {
        /* a tick or an untick, applied to the food the disk holds now, so a tab that missed the other tab's ticks
           for this species keeps them (merged by food, as the species are merged by id: ML-85) */
        var add = Array.isArray(op.add) ? op.add : [], rem = Array.isArray(op.remove) ? op.remove : [];
        var lost = add.filter(function (f) { return ok.indexOf(f) < 0; });
        var odd2 = op.any ? [] : lost.filter(function (f) { return !!find(web, f) && !inDiet(s.id, f) && foodChoices(web, op.id, { any: true }).indexOf(f) >= 0; });
        if (odd2.length) return { error: offDiet(s.name, nameOf(web, odd2[0])) };
        if (lost.length) {
          var lostName = find(web, lost[0]) ? nameOf(web, lost[0]) : BY[lost[0]] ? BY[lost[0]].name : lost[0];
          return { error: s.name + ' cannot eat ' + lostName.toLowerCase() + ' now: the web was changed in another tab, and that food is gone or would make a loop.' };
        }
        var keep = s.eats.filter(function (f) { return rem.indexOf(f) < 0; }).concat(add);
        asked = ok.filter(function (f) { return keep.indexOf(f) >= 0; });   /* in the checklist's order, as the page wrote it */
      }
      var want = asked.filter(function (f, i, a) { return ok.indexOf(f) >= 0 && a.indexOf(f) === i; });
      if (!want.length) return { error: s.name + ' must eat something. Give it other food first, or take it out of the web.' };
      s.eats = want;
      return done(web);
    }
    if (op.type === 'delete') {
      if (!find(web, op.id)) return { web: web };   /* already gone (another tab): nothing to do */
      var left = web.species.filter(function (x) { return x.eats.length === 1 && x.eats[0] === op.id; }).map(function (x) { return x.name; });
      if (left.length) {
        return { error: nameOf(web, op.id) + ' is the only food of ' + root.ListSentence.join(left.map(function (n) { return n.toLowerCase(); })) +
          '. Give ' + (left.length > 1 ? 'them' : 'it') + ' other food first, or take ' + (left.length > 1 ? 'them' : 'it') + ' out first.' };
      }
      web.species = web.species.filter(function (x) { return x.id !== op.id; });
      web.species.forEach(function (x) { x.eats = x.eats.filter(function (f) { return f !== op.id; }); });
      return done(web);
    }
    return { error: 'Nothing to change.' };
  }

  root.CustomWeb = {
    KEY: KEY, DIETS: JSON.parse(JSON.stringify(DIETS)), PALETTE: PALETTE.map(function (p) { return Object.assign({}, p); }), GROUPS: GROUPS.map(function (g) { return Object.assign({}, g); }),
    get MAX_LEVELS() { return maxLevels(); },
    empty: empty, fromStored: fromStored, toStored: toStored, withIcons: withIcons, foodChoices: foodChoices, apply: apply
  };
})(typeof window !== 'undefined' ? window : globalThis);
