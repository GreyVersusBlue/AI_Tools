/* dkb-starters.js — the "Start from a key" shelf of 057 Dichotomous Key Builder
 * (improvement list S21, part 1).
 *
 *   DkbStarters.list           five ready keys, text only (no photographs ship)
 *   DkbStarters.audit(steps)   the problems a key has, [] for a sound one
 *   DkbStarters.walk(steps, letters)   follow 'a'/'b' answers from step 1
 *   DkbStarters.instantiate(starter, uid)   a copy in 057's state shape with
 *                              fresh step ids, every leadsTo mapped through them
 *
 * Every step is in 057's exact shape: { id, a:{text,leadsTo,result,examples},
 * b:{...} }, with ids q1, q2 ... that a loaded key never keeps (057's uid()
 * replaces them, so two loads never share an id).
 *
 * The rules each starter is held to (npm run test:dichotomous-key-starters):
 * both choices of every couplet are written, every step is reached from exactly
 * one couplet, nothing loops, every final choice names a result and at least
 * one example specimen, and no result is reached twice, so every specimen has
 * exactly one path. These are short classroom keys, not complete floras or
 * field guides: the shelf says so, and says to check against local species.
 *
 * The examples name what to collect. A worksheet that lists "Red maple" makes
 * the answer easy to guess, so the shelf tells the teacher to rename them to
 * the labels on the trays (Sample 1, 2 ...) when that matters.
 *
 * Pure: no DOM, no storage. Loaded by the page with a classic <script> and by
 * the Node suite through vm, so it sets a global and exports nothing else. */
(function (root) {
  'use strict';

  /* One couplet: go(text, 'q4') or end(text, result, examples). */
  function go(text, to) { return { text: text, leadsTo: to, result: '', examples: '' }; }
  function end(text, result, examples) { return { text: text, leadsTo: '', result: result, examples: examples }; }
  function step(id, a, b) { return { id: id, a: a, b: b }; }

  var list = [
    {
      id: 'leaves',
      title: 'Tree leaves (eastern United States)',
      about: 'Seven couplets on leaf shape, edge and arrangement. Bring a twig with the leaves still on it, so students can see whether they grow opposite or alternate. Not every tree is here: unlobed oaks such as willow oak, tulip tree, sassafras and mulberry can go astray, and box elder, black locust and sumac also have leaflets in pairs and land with ash, hickory and walnut.',
      steps: [
        step('q1',
          end('Leaves are needles or tiny scales', 'Conifer: pine, spruce, fir or cedar', 'White pine, Norway spruce, Balsam fir, Eastern red cedar'),
          go('Leaves are flat and broad', 'q2')),
        step('q2',
          go('Each leaf is divided into several leaflets on one stalk', 'q3'),
          go('Each leaf is one piece', 'q4')),
        step('q3',
          end('Leaflets in pairs along the stalk, like a feather', 'Ash, hickory or walnut', 'White ash, Shagbark hickory, Black walnut'),
          end('Leaflets spread from one point, like fingers', 'Buckeye or horse chestnut', 'Ohio buckeye, Horse chestnut')),
        step('q4',
          go('Edge has lobes, or big pointed teeth cut deep into the leaf', 'q5'),
          go('Edge has no lobes: smooth or with only small saw-like teeth', 'q6')),
        step('q5',
          end('Leaves grow in pairs, straight across the twig from each other (opposite)', 'Maple', 'Red maple, Sugar maple'),
          end('Leaves grow one at a time, staggered along the twig (alternate)', 'Oak, sweetgum or sycamore', 'White oak, Northern red oak, Sweetgum, American sycamore')),
        step('q6',
          go('Edge has small saw-like teeth', 'q7'),
          end('Edge is completely smooth', 'Magnolia, dogwood or redbud', 'Southern magnolia, Flowering dogwood, Eastern redbud')),
        step('q7',
          end('Base of the leaf is lopsided: one side starts lower on the stalk', 'Elm, hackberry or basswood', 'American elm, Common hackberry, American basswood'),
          end('Base of the leaf is even on both sides', 'Birch, cherry, aspen or beech', 'Paper birch, Black cherry, Quaking aspen, American beech'))
      ]
    },
    {
      id: 'stream',
      title: 'Stream macroinvertebrates',
      about: 'Fifteen couplets for a stream sample, with the pollution tolerance used by stream-monitoring programs in each result: sensitive animals need clean water; tolerant ones survive in poor water too. A flatworm (planarian) has no suckers and lands with the worms; freshwater mussels land with the clams, though many programs count them as sensitive. Mystery and faucet snails have a lid but are not sensitive, and net-spinning caddisfly larvae (no case) count as more tolerant in many state programs.',
      steps: [
        step('q1',
          go('Long, soft, worm-like body with no jointed legs and no shell', 'q2'),
          go('Has jointed legs, a shell, or a flat round body', 'q3')),
        step('q2',
          end('Body flattened, with a sucker at each end', 'Leech (tolerant)', 'Freshwater leech'),
          end('No sucker at either end', 'Aquatic worm or midge larva (tolerant)', 'Tubifex worm, Bloodworm (midge larva)')),
        step('q3',
          go('Lives inside a hard shell that is part of its body: one coil, or two halves', 'q4'),
          go('No shell (a case built of sand, sticks or leaves is not a shell)', 'q6')),
        step('q4',
          go('One coiled shell (a snail)', 'q5'),
          end('Two shells hinged together', 'Clam (somewhat tolerant)', 'Fingernail clam, Pea clam')),
        step('q5',
          end('A hard lid (operculum) closes the shell opening', 'Gilled snail (sensitive)', 'Hornsnail'),
          end('No lid over the shell opening', 'Lunged snail, such as a pouch or ramshorn snail (tolerant)', 'Pouch snail, Ramshorn snail')),
        step('q6',
          end('Flat, round body like a small coin, legs hidden underneath', 'Water penny (sensitive)', 'Water penny larva'),
          go('Body not shaped like a coin', 'q7')),
        step('q7',
          go('Two or three long tails at the end of the body', 'q8'),
          go('No long tails', 'q10')),
        step('q8',
          end('No gills along the abdomen; exactly two tails', 'Stonefly nymph (sensitive)', 'Golden stonefly nymph'),
          go('Gills along the sides of the abdomen, or three flat leaf-like tails', 'q9')),
        step('q9',
          end('Three flat, leaf-like tails (they are its gills); slender body with nothing along the sides', 'Damselfly nymph (somewhat tolerant)', 'Narrow-winged damselfly nymph (bluet or forktail)'),
          end('Gills along the sides of the abdomen; two or three thin tails', 'Mayfly nymph (sensitive)', 'Flat-headed mayfly nymph')),
        step('q10',
          go('Six legs', 'q11'),
          go('More than six legs', 'q13')),
        step('q11',
          end('Large eyes and a wide, hinged lower jaw folded under the head', 'Dragonfly nymph (somewhat tolerant)', 'Darner nymph, Clubtail nymph'),
          go('No hinged jaw folded under the head', 'q12')),
        step('q12',
          end('Small, hard, shell-like body', 'Riffle beetle (sensitive)', 'Riffle beetle adult'),
          go('Soft body with a hard head', 'q15')),
        step('q13',
          end('Ten legs, the front pair with large claws', 'Crayfish (somewhat tolerant)', 'Crayfish'),
          go('More than ten legs and no large claws', 'q14')),
        step('q14',
          end('Body flattened from side to side, like a shrimp; swims on its side', 'Scud (somewhat tolerant)', 'Scud (amphipod)'),
          end('Body flattened from top to bottom, like a pill bug', 'Aquatic sowbug (somewhat tolerant)', 'Aquatic sowbug (isopod)')),
        step('q15',
          end('Soft, caterpillar-like body with small jaws, usually under an inch long; most live in a case of sand, pebbles or bits of plant', 'Caddisfly larva (sensitive)', 'Case-building caddisfly larva'),
          end('Large (often 1 to 3 inches), with big pincer jaws and a row of thick, stubby filaments along each side; no case', 'Hellgrammite, the larva of a dobsonfly (sensitive)', 'Hellgrammite'))
      ]
    },
    {
      id: 'rocks',
      title: 'Common rocks',
      about: 'Twelve couplets for thirteen classroom rock specimens. Tests: look, a hand lens, a drop of weak acid, and a cup of water. Vinegar fizzes only weakly on solid rock: scratch a little powder off and test that, or use the dilute acid your school allows. Sandstone or conglomerate held together by a calcite cement fizzes too and can key out as limestone or marble: look for sand grains or pebbles before you test. Coarse dark gabbro and fine pale rhyolite are not in this key.',
      steps: [
        step('q1',
          go('Looks like glass, or is full of gas holes like a sponge', 'q2'),
          go('Not glassy and not full of holes', 'q3')),
        step('q2',
          end('Shiny, like dark glass, with no holes; breaks with smooth curved edges', 'Obsidian', 'Obsidian'),
          go('Full of holes', 'q11')),
        step('q3',
          go('Fizzes (bubbles) under a drop of weak acid on scratched-off powder', 'q4'),
          go('Does not fizz', 'q5')),
        step('q4',
          end('Made of sparkly crystals that lock together; no fossils', 'Marble', 'White marble'),
          end('Not sparkly: earthy or dull, or shows fossils or pieces of shell', 'Limestone', 'Fossil limestone, Chalk')),
        step('q5',
          go('Made of sand grains or rounded pebbles you can see, cemented together', 'q6'),
          go('Crystals that lock together, or grains too fine to see', 'q7')),
        step('q6',
          end('Grains are the size of sand and feel like sandpaper', 'Sandstone', 'Red sandstone'),
          end('Rounded pebbles are stuck in finer sand', 'Conglomerate', 'Conglomerate')),
        step('q7',
          go('Has thin layers or bands', 'q8'),
          go('No layers or bands', 'q10')),
        step('q8',
          go('Splits into thin flat pieces', 'q9'),
          end('Breaks into chunks, not thin sheets; light and dark minerals in wavy bands', 'Gneiss', 'Banded gneiss')),
        step('q9',
          end('Sparkles with flat flakes of mica you can see', 'Schist', 'Mica schist'),
          go('No flakes you can see', 'q12')),
        step('q10',
          end('Crystals large enough to see; mostly light-colored with dark specks', 'Granite', 'Pink granite, Gray granite'),
          end('Crystals too small to see; dark gray to black', 'Basalt', 'Basalt')),
        step('q11',
          end('Pale and light enough to float on water', 'Pumice', 'Pumice'),
          end('Dark red or black, and sinks in water', 'Scoria', 'Red scoria')),
        step('q12',
          end('Soft and dull; crumbles into thin layers; smells like clay when wet', 'Shale', 'Gray shale'),
          end('Hard and smooth; splits into stiff flat sheets that ring when tapped', 'Slate', 'Roofing slate'))
      ]
    },
    {
      id: 'minerals',
      title: 'Common minerals',
      about: 'Eleven couplets for twelve classroom minerals. Tests: luster, streak on an unglazed tile, a fingernail, a magnet, a drop of weak acid on scratched-off powder, and a cup of water. Never taste a sample. Dark, shiny biotite mica can look metallic: try peeling it first. Earthy red hematite is dull, not metallic, and fluorite, garnet and other glassy minerals are not in this key.',
      steps: [
        step('q1',
          go('Metallic luster: shines like metal', 'q2'),
          go('Nonmetallic luster: glassy, pearly, waxy or dull', 'q5')),
        step('q2',
          end('Pulled toward a magnet', 'Magnetite', 'Magnetite, Lodestone'),
          go('Not pulled toward a magnet', 'q3')),
        step('q3',
          end('Brassy gold color; greenish-black streak', 'Pyrite', 'Pyrite (fool’s gold)'),
          go('Silver-gray to black', 'q4')),
        step('q4',
          end('Red-brown streak', 'Hematite', 'Specular hematite'),
          go('Gray or black streak', 'q11')),
        step('q5',
          end('Peels apart into thin sheets that spring back when bent', 'Mica', 'Muscovite, Biotite'),
          go('Does not peel, or peels into sheets that stay bent', 'q6')),
        step('q6',
          end('A small chip or crystal dissolves when stirred in a cup of water (do not taste)', 'Halite', 'Rock salt'),
          go('Does not dissolve in water', 'q7')),
        step('q7',
          go('A fingernail scratches it', 'q8'),
          go('A fingernail does not scratch it', 'q9')),
        step('q8',
          end('Feels soapy or greasy on a fresh surface', 'Talc', 'Talc'),
          end('Does not feel soapy', 'Gypsum', 'Selenite, Satin spar')),
        step('q9',
          end('Fizzes (bubbles) under a drop of weak acid on scratched-off powder', 'Calcite', 'Calcite, Iceland spar'),
          go('Does not fizz', 'q10')),
        step('q10',
          end('Breaks with curved, shell-like surfaces; often clear or milky', 'Quartz', 'Clear quartz, Milky quartz, Rose quartz'),
          end('Breaks along flat, shiny faces that meet almost square; often pink, white or gray', 'Feldspar', 'Orthoclase, Plagioclase')),
        step('q11',
          end('Heavy for its size; often breaks into cubes', 'Galena', 'Galena'),
          end('Light for its size; feels greasy and leaves marks on paper', 'Graphite', 'Graphite'))
      ]
    },
    {
      id: 'glassware',
      title: 'Lab glassware',
      about: 'Eight couplets for nine pieces of lab equipment. Good for the first week: students name each piece by its shape. The evaporating dish is porcelain, not glass. Round-bottom and volumetric flasks are not in this key.',
      steps: [
        step('q1',
          go('Liquid flows out through an open tip or stem at the bottom', 'q2'),
          go('Closed at the bottom: holds liquid, open at the top only', 'q3')),
        step('q2',
          end('Wide cone at the top narrowing to a thin stem', 'Funnel', 'Glass funnel'),
          end('Thin glass tube with a rubber bulb on one end', 'Dropper pipette', 'Glass dropper')),
        step('q3',
          go('Shallow: much wider than it is tall', 'q4'),
          go('Taller than it is wide', 'q6')),
        step('q4',
          end('Thin and clear, with straight low sides; comes with a lid', 'Petri dish', 'Petri dish with lid'),
          go('Curved, bowl-shaped bottom', 'q5')),
        step('q5',
          end('Thin curved glass disk, like the glass of a watch', 'Watch glass', 'Watch glass'),
          end('Thick white porcelain bowl with a pouring lip', 'Evaporating dish', 'Porcelain evaporating dish')),
        step('q6',
          end('Narrow tube with a rounded bottom: cannot stand up by itself', 'Test tube', 'Test tube'),
          go('Flat base: stands up by itself', 'q7')),
        step('q7',
          end('Cone-shaped, with a narrow neck', 'Erlenmeyer flask', '250 mL Erlenmeyer flask'),
          go('Straight sides, no narrow neck', 'q8')),
        step('q8',
          end('Wider and shorter; its markings are only rough', 'Beaker', '400 mL beaker'),
          end('Tall and narrow, with fine markings for measuring volume', 'Graduated cylinder', '100 mL graduated cylinder'))
      ]
    }
  ];

  /* The problems a key has, as short sentences naming the couplet. A sound
   * starter returns []. Checks: both choices written; every leadsTo names a
   * step; every step but the first reached from exactly one couplet (a tree,
   * so one path per result); no loop; every final choice has a result and an
   * example; no result text reached twice. */
  function audit(steps) {
    var out = [];
    if (!Array.isArray(steps) || !steps.length) return ['The key has no steps.'];
    var index = {}, into = {};
    steps.forEach(function (s, i) { index[s.id] = i; into[s.id] = 0; });
    var results = {};
    steps.forEach(function (s, i) {
      ['a', 'b'].forEach(function (L) {
        var c = s[L], label = (i + 1) + L;
        if (!c || !String(c.text || '').trim()) out.push('Couplet ' + label + ' has no description.');
        if (!c) return;
        if (c.leadsTo) {
          if (!(c.leadsTo in index)) out.push('Couplet ' + label + ' leads to a step that does not exist.');
          else into[c.leadsTo]++;
          if (String(c.result || '').trim()) out.push('Couplet ' + label + ' both leads on and names a result.');
        } else {
          var r = String(c.result || '').trim();
          if (!r) out.push('Couplet ' + label + ' is a dead end.');
          else {
            var k = r.toLowerCase();
            if (results[k]) out.push('Result "' + r + '" is reached at both ' + results[k] + ' and ' + label + '.');
            else results[k] = label;
          }
          if (r && !String(c.examples || '').trim()) out.push('Couplet ' + label + ' has no example specimens.');
        }
      });
    });
    steps.forEach(function (s, i) {
      if (i === 0 && into[s.id]) out.push('Step 1 is led back to from another couplet.');
      if (i > 0 && into[s.id] === 0) out.push('Step ' + (i + 1) + ' is unreachable.');
      if (i > 0 && into[s.id] > 1) out.push('Step ' + (i + 1) + ' is reached from ' + into[s.id] + ' couplets.');
    });
    // loop: depth-first from step 1 along leadsTo
    var seen = {};
    (function visit(id, stack) {
      if (!(id in index)) return;
      if (stack.indexOf(id) !== -1) { out.push('Step ' + (index[id] + 1) + ' is part of a loop.'); return; }
      if (seen[id]) return;
      seen[id] = true;
      var s = steps[index[id]];
      ['a', 'b'].forEach(function (L) { if (s[L] && s[L].leadsTo) visit(s[L].leadsTo, stack.concat(id)); });
    })(steps[0].id, []);
    return out;
  }

  /* Follow answers ('a'/'b', or the words of a choice) from step 1. Returns
   * { result, route } once a result is reached, { stuck, route } otherwise. */
  function walk(steps, answers) {
    var byId = {};
    steps.forEach(function (s) { byId[s.id] = s; });
    var s = steps[0], route = [];
    for (var i = 0; i < answers.length && s; i++) {
      var L = answers[i];
      var label = (steps.indexOf(s) + 1) + L;
      route.push(label);
      var c = s[L];
      if (!c) return { stuck: 'no choice ' + L, route: route };
      if (!c.leadsTo) return i === answers.length - 1 ? { result: c.result, route: route } : { stuck: 'ended early at ' + label, route: route };
      s = byId[c.leadsTo];
    }
    return { stuck: 'no result after ' + answers.length + ' answers', route: route };
  }

  function byId(id) { return list.filter(function (k) { return k.id === id; })[0] || null; }

  /* A deep copy in 057's state shape, ids replaced by uid() and every leadsTo
   * mapped through the same table so no branch is cut. */
  function instantiate(starter, uid) {
    var map = {};
    starter.steps.forEach(function (s) { map[s.id] = uid(); });
    function choice(c) {
      return { text: c.text, leadsTo: c.leadsTo ? map[c.leadsTo] : '', result: c.result, examples: c.examples };
    }
    return {
      title: starter.title,
      steps: starter.steps.map(function (s) { return { id: map[s.id], a: choice(s.a), b: choice(s.b) }; })
    };
  }

  function counts(starter) {
    var results = 0;
    starter.steps.forEach(function (s) { if (!s.a.leadsTo) results++; if (!s.b.leadsTo) results++; });
    return { couplets: starter.steps.length, results: results };
  }

  root.DkbStarters = { list: list, byId: byId, audit: audit, walk: walk, instantiate: instantiate, counts: counts };
})(typeof window !== 'undefined' ? window : globalThis);
