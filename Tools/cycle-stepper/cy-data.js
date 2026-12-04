/* cy-data.js — the three cycles 095 Cycle Stepper draws. `window.CycleData`.
   Improvement list S16 (AI-118, 2026-12-03). Pure: no DOM, no storage.

   A cycle is
     { id, title, standard, note, nodes: [...], edges: [...], order: [edge ids] }
   A node is { id, label, icon, x, y, w? } — its centre in the 900 by 600
   viewBox the page draws in, and an optional width (the page sizes a tag to
   its label otherwise).
   An edge is one process along one arrow:
     { id, from, to, also?, label, caption, driver, pace?, via?, alsoVia?, lx?, ly? }
   `from` and `to` are node ids. `also` lists more node ids the same process
   reaches at the same moment (precipitation falls on the land, the ocean and
   the mountains: one process, one step, three arrowheads). `driver` is the
   energy or force behind it, which the page shows as "Driven by". `pace`
   (carbon only) is 'fast' (days to years) or 'slow' (thousands to millions of
   years); the "Fast and slow carbon" view draws the two differently. `via`
   shapes the arrow: one [x, y] control point (a curve), two (an S or a detour
   round other tags), or none (a straight line); `alsoVia` does the same for
   each `also` arrow, in order. `lx`, `ly` place the process label.
   `order` is the order Next walks: every edge exactly once.

   A process that runs from several places is several edges (respiration in
   plants, in animals and in decomposers), because each is its own arrow and
   its own step, and because a check that the rock cycle is a web needs every
   arrow. The rock cycle is drawn as a web on purpose (spec: "Any rock can
   become any other").

   The words are for grades 6 to 8 (NGSS MS-ESS2-4, MS-ESS2-1, MS-LS2-3) and
   were read for correctness by a second model before shipping (HISTORY.md,
   AI-118). The pure suite is Tools/cycle-stepper/test/cy-data.test.mjs. */
(function (global) {
  'use strict';

  var CYCLES = [
    {
      id: 'water',
      title: 'The water cycle',
      standard: 'MS-ESS2-4',
      note: 'Driven by the Sun’s energy and gravity.',
      nodes: [
        { id: 'atmosphere', label: 'Water vapor in the air', icon: 'vapor', x: 200, y: 80 },
        { id: 'cloud', label: 'Clouds', icon: 'cloud', x: 640, y: 80 },
        { id: 'snow', label: 'Mountain snow', icon: 'mountain', x: 790, y: 230 },
        { id: 'land', label: 'Land and plants', icon: 'plant', x: 560, y: 330 },
        { id: 'groundwater', label: 'Groundwater', icon: 'layers', x: 770, y: 530 },
        { id: 'ocean', label: 'Ocean', icon: 'wave', x: 330, y: 540, w: 480 }
      ],
      edges: [
        { id: 'evaporation', from: 'ocean', to: 'atmosphere', label: 'Evaporation', via: [170, 310], lx: 95, ly: 300,
          driver: 'The Sun’s energy',
          caption: 'Evaporation: the Sun’s energy turns liquid water at the ocean’s surface into water vapor, an invisible gas that rises into the air.' },
        { id: 'condensation', from: 'atmosphere', to: 'cloud', label: 'Condensation', lx: 420, ly: 52,
          driver: 'Cooling: the vapor loses heat energy as it rises',
          caption: 'Condensation: as water vapor rises, it cools and turns back into tiny liquid droplets or ice crystals that gather into clouds.' },
        { id: 'precipitation', from: 'cloud', to: 'land', also: ['snow', 'ocean'], label: 'Precipitation', via: [600, 210], alsoVia: [null, [400, 190]], lx: 680, ly: 190,
          driver: 'Gravity',
          caption: 'Precipitation: when the droplets or ice crystals in a cloud grow heavy enough, gravity pulls them down as rain, snow, sleet or hail onto the land, the mountains and the ocean.' },
        { id: 'snowmelt', from: 'snow', to: 'land', label: 'Snowmelt', lx: 738, ly: 300,
          driver: 'The Sun’s energy, warming the snow',
          caption: 'Snowmelt: in warmer weather, the Sun’s energy melts snow and ice on the mountains, and the water flows downhill onto the land.' },
        { id: 'transpiration', from: 'land', to: 'atmosphere', label: 'Transpiration', via: [330, 230], lx: 330, ly: 262,
          driver: 'The Sun’s energy',
          caption: 'Transpiration: plants take up water from the soil through their roots, and the Sun’s energy turns it into water vapor that escapes through tiny openings in their leaves.' },
        { id: 'runoff', from: 'land', to: 'ocean', label: 'Runoff', lx: 480, ly: 440,
          driver: 'Gravity',
          caption: 'Runoff: water that does not soak into the ground flows downhill over the land into streams and rivers, and gravity carries it to the ocean.' },
        { id: 'infiltration', from: 'land', to: 'groundwater', label: 'Infiltration', via: [720, 400], lx: 805, ly: 410,
          driver: 'Gravity',
          caption: 'Infiltration: some water soaks down through the soil and into cracks and spaces in rock, where it becomes groundwater.' },
        { id: 'groundwater-flow', from: 'groundwater', to: 'ocean', label: 'Groundwater flow', lx: 625, ly: 488,
          driver: 'Gravity',
          caption: 'Groundwater flow: water underground moves slowly downhill through soil and rock, and some of it reaches the ocean. This can take months to thousands of years.' }
      ],
      order: ['evaporation', 'condensation', 'precipitation', 'snowmelt', 'runoff', 'infiltration', 'groundwater-flow', 'transpiration']
    },
    {
      id: 'carbon',
      title: 'The carbon cycle',
      standard: 'MS-LS2-3',
      note: 'Fast steps take days to years; fossil fuels and rocks store carbon for millions of years.',
      nodes: [
        { id: 'atmosphere', label: 'Carbon dioxide in the air', icon: 'vapor', x: 450, y: 55, w: 820 },
        { id: 'plants', label: 'Plants', icon: 'plant', x: 140, y: 290 },
        { id: 'animals', label: 'Animals', icon: 'animal', x: 420, y: 290 },
        { id: 'decomposers', label: 'Decomposers and soil', icon: 'mushroom', x: 280, y: 455 },
        { id: 'fossil', label: 'Fossil fuels', icon: 'fuel', x: 280, y: 562 },
        { id: 'ocean', label: 'Ocean', icon: 'wave', x: 730, y: 290 },
        { id: 'rocks', label: 'Rocks (limestone)', icon: 'layers', x: 730, y: 500 }
      ],
      edges: [
        { id: 'photosynthesis', from: 'atmosphere', to: 'plants', label: 'Photosynthesis', pace: 'fast', via: [90, 170], lx: 80, ly: 150,
          driver: 'Energy from sunlight',
          caption: 'Photosynthesis: plants use the energy in sunlight to take carbon dioxide from the air and water from the soil and make sugar. The carbon is now part of the plant.' },
        { id: 'eating', from: 'plants', to: 'animals', label: 'Eating', pace: 'fast', lx: 280, ly: 268,
          driver: 'Animals need food for energy and to grow',
          caption: 'Eating: when an animal eats a plant (or eats another animal that ate plants), the carbon in that food becomes part of the animal’s body.' },
        { id: 'respiration-plants', from: 'plants', to: 'atmosphere', label: 'Respiration', pace: 'fast', via: [165, 175], lx: 170, ly: 228,
          driver: 'Cells releasing the energy stored in food',
          caption: 'Respiration in plants: plant cells break down some of the sugar they made to release its energy, and give off carbon dioxide into the air.' },
        { id: 'respiration-animals', from: 'animals', to: 'atmosphere', label: 'Respiration', pace: 'fast', via: [440, 175], lx: 500, ly: 180,
          driver: 'Cells releasing the energy stored in food',
          caption: 'Respiration in animals: animal cells break down food to release its energy, and the animal breathes out carbon dioxide.' },
        { id: 'decay-plants', from: 'plants', to: 'decomposers', label: 'Death and decay', pace: 'fast', via: [185, 400], lx: 110, ly: 395,
          driver: 'Decomposers feeding on dead matter',
          caption: 'Death and decay: when plants die, or drop leaves, the carbon in them goes into the soil, where decomposers such as fungi and bacteria feed on it.' },
        { id: 'decay-animals', from: 'animals', to: 'decomposers', label: 'Death and decay', pace: 'fast', via: [385, 390], lx: 450, ly: 392,
          driver: 'Decomposers feeding on dead matter',
          caption: 'Death and decay: when animals die, and in the wastes they leave, the carbon goes to decomposers, which break it down.' },
        { id: 'respiration-decomposers', from: 'decomposers', to: 'atmosphere', label: 'Respiration', pace: 'fast', via: [315, 240], lx: 335, ly: 228,
          driver: 'Cells releasing the energy stored in food',
          caption: 'Respiration in decomposers: fungi and bacteria use the dead matter as food, and as they release its energy they give off carbon dioxide into the air.' },
        { id: 'fossilization', from: 'decomposers', to: 'fossil', label: 'Fossil fuel formation', pace: 'slow', lx: 400, ly: 512,
          driver: 'Heat and pressure underground, over millions of years',
          caption: 'Fossil fuel formation: some dead plants and other living things are buried before they fully decay. Over millions of years, heat and pressure underground turn them into coal, oil and natural gas.' },
        { id: 'burning-fuels', from: 'fossil', to: 'atmosphere', label: 'Burning fossil fuels', pace: 'fast', via: [[575, 565], [575, 300]], lx: 560, ly: 505,
          driver: 'Burning: a fast reaction with oxygen that releases stored energy',
          caption: 'Burning fossil fuels: burning coal, oil and gas releases, in moments, carbon that was stored for millions of years. People now add it to the air much faster than plants, the ocean and the slow stores can take it back.' },
        { id: 'burning-wood', from: 'plants', to: 'atmosphere', label: 'Burning wood', pace: 'fast', via: [245, 185], lx: 255, ly: 150,
          driver: 'Burning: a fast reaction with oxygen that releases stored energy',
          caption: 'Burning wood: in a wildfire or a fireplace, the carbon stored in wood joins with oxygen and goes into the air as carbon dioxide.' },
        { id: 'dissolving', from: 'atmosphere', to: 'ocean', label: 'Dissolving', pace: 'fast', via: [690, 175], lx: 655, ly: 140,
          driver: 'Carbon dioxide mixing into seawater at the surface',
          caption: 'Dissolving: carbon dioxide from the air dissolves into the ocean at its surface. The ocean holds far more carbon than the air does.' },
        { id: 'releasing', from: 'ocean', to: 'atmosphere', label: 'Releasing', pace: 'fast', via: [785, 175], lx: 815, ly: 200,
          driver: 'Water warming at the surface (warmer water holds less gas)',
          caption: 'Releasing: the ocean also gives carbon dioxide back to the air. Every year about as much goes out as comes in, though today the ocean takes in a little more than it releases.' },
        { id: 'rock-formation', from: 'ocean', to: 'rocks', label: 'Shell and rock formation', pace: 'slow', lx: 655, ly: 395,
          driver: 'Sea life building shells; layers pressed into rock over very long times',
          caption: 'Shell and rock formation: sea creatures use carbon from the water to build shells. When they die, the shells pile up on the sea floor and, very slowly, become limestone.' },
        { id: 'volcanoes', from: 'rocks', to: 'atmosphere', label: 'Volcanoes', pace: 'slow', via: [[890, 500], [890, 140]], lx: 845, ly: 340,
          driver: 'Heat inside the Earth',
          caption: 'Volcanoes: deep underground, heat breaks down rock that holds carbon, and volcanoes slowly return some of that carbon to the air as carbon dioxide.' }
      ],
      order: ['photosynthesis', 'respiration-plants', 'eating', 'respiration-animals', 'decay-plants', 'decay-animals',
        'respiration-decomposers', 'burning-wood', 'fossilization', 'burning-fuels', 'dissolving', 'releasing',
        'rock-formation', 'volcanoes']
    },
    {
      id: 'rock',
      title: 'The rock cycle',
      standard: 'MS-ESS2-1',
      note: 'Any rock can become any other: this is a web, not a circle.',
      nodes: [
        { id: 'sediment', label: 'Sediment', icon: 'sediment', x: 450, y: 70 },
        { id: 'igneous', label: 'Igneous rock', icon: 'crystal', x: 140, y: 300 },
        { id: 'metamorphic', label: 'Metamorphic rock', icon: 'bands', x: 450, y: 300 },
        { id: 'sedimentary', label: 'Sedimentary rock', icon: 'layers', x: 760, y: 300 },
        { id: 'magma', label: 'Magma', icon: 'flame', x: 450, y: 545 }
      ],
      edges: [
        { id: 'cooling', from: 'magma', to: 'igneous', label: 'Cooling and crystallizing', via: [175, 505], lx: 150, ly: 470,
          driver: 'Heat leaving the magma',
          caption: 'Cooling and crystallizing: magma cools, underground or as lava on the surface, and its minerals form crystals. The result is igneous rock.' },
        { id: 'weathering-igneous', from: 'igneous', to: 'sediment', label: 'Weathering and erosion', via: [200, 115], lx: 170, ly: 150,
          driver: 'Water, ice, wind, gravity and living things',
          caption: 'Weathering and erosion: at the surface, water, ice, wind and living things break igneous rock into pieces, and gravity, water, wind and ice carry the pieces away as sediment.' },
        { id: 'compaction', from: 'sediment', to: 'sedimentary', label: 'Compaction and cementation', via: [720, 105], lx: 745, ly: 150,
          driver: 'The weight of layers above; minerals in water gluing grains',
          caption: 'Compaction and cementation: layers of sediment are buried and pressed together by the weight above them, and minerals in the water cement the grains into sedimentary rock.' },
        { id: 'weathering-sedimentary', from: 'sedimentary', to: 'sediment', label: 'Weathering and erosion', via: [595, 205], lx: 690, ly: 215,
          driver: 'Water, ice, wind, gravity and living things',
          caption: 'Weathering and erosion: sedimentary rock that reaches the surface is broken down again, and the pieces are carried away as new sediment.' },
        { id: 'pressure-sedimentary', from: 'sedimentary', to: 'metamorphic', label: 'Heat and pressure', lx: 600, ly: 262,
          driver: 'Heat and pressure deep underground, without melting',
          caption: 'Heat and pressure: sedimentary rock buried deep underground is squeezed and heated. Without melting, its minerals change and it becomes metamorphic rock.' },
        { id: 'pressure-igneous', from: 'igneous', to: 'metamorphic', label: 'Heat and pressure', lx: 292, ly: 262,
          driver: 'Heat and pressure deep underground, without melting',
          caption: 'Heat and pressure: igneous rock can also be buried, squeezed and heated until, without melting, it changes into metamorphic rock.' },
        { id: 'weathering-metamorphic', from: 'metamorphic', to: 'sediment', label: 'Weathering and erosion', lx: 390, ly: 185,
          driver: 'Water, ice, wind, gravity and living things',
          caption: 'Weathering and erosion: metamorphic rock that is pushed up to the surface is broken down too, and becomes sediment.' },
        { id: 'melting-metamorphic', from: 'metamorphic', to: 'magma', label: 'Melting', lx: 505, ly: 425,
          driver: 'Heat inside the Earth',
          caption: 'Melting: deep underground, where it is hot enough, metamorphic rock melts and becomes magma.' },
        { id: 'melting-sedimentary', from: 'sedimentary', to: 'magma', label: 'Melting', via: [655, 465], lx: 690, ly: 455,
          driver: 'Heat inside the Earth',
          caption: 'Melting: sedimentary rock that is carried deep enough, or that touches hot magma, can melt and become magma.' },
        { id: 'melting-igneous', from: 'igneous', to: 'magma', label: 'Melting', via: [300, 410], lx: 320, ly: 445,
          driver: 'Heat inside the Earth',
          caption: 'Melting: igneous rock can melt again into magma. The cycle has no single starting point.' }
      ],
      order: ['cooling', 'weathering-igneous', 'compaction', 'pressure-sedimentary', 'melting-metamorphic',
        'melting-igneous', 'pressure-igneous', 'weathering-metamorphic', 'weathering-sedimentary', 'melting-sedimentary']
    }
  ];

  /* The prediction for each cycle (spec 7). */
  var PROMPTS = {
    water: {
      id: 'water', question: 'Water vapor cools high in the air. What happens next?',
      choices: [{ id: 'evaporation', label: 'Evaporation' }, { id: 'condensation', label: 'Condensation into cloud droplets' },
        { id: 'infiltration', label: 'Infiltration' }],
      answer: 'condensation', step: 'condensation',
      explain: 'Cooling vapor condenses into tiny droplets or ice crystals, which gather into clouds.'
    },
    carbon: {
      id: 'carbon', question: 'Which process takes carbon out of the air into living things?',
      choices: [{ id: 'respiration', label: 'Respiration' }, { id: 'photosynthesis', label: 'Photosynthesis' },
        { id: 'burning', label: 'Burning' }],
      answer: 'photosynthesis', step: 'photosynthesis',
      explain: 'Photosynthesis: plants take carbon dioxide from the air and build it into sugar. Respiration and burning put carbon back into the air.'
    },
    rock: {
      id: 'rock', question: 'Can a metamorphic rock become a sedimentary rock?',
      choices: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }],
      answer: 'yes', step: 'weathering-metamorphic',
      explain: 'Yes. It is weathered and eroded into sediment, and the sediment is compacted and cemented into sedimentary rock.'
    }
  };

  /* Small original glyphs, drawn in a 24 by 24 box, stroked in the ink colour. */
  var ICONS = {
    vapor: 'M5 18c2-2 0-4 2-6s0-4 2-6M11 18c2-2 0-4 2-6s0-4 2-6M17 18c2-2 0-4 2-6s0-4 2-6',
    cloud: 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.5A3.3 3.3 0 0 0 7 18z',
    mountain: 'M2 20l7-12 4 6 3-4 6 10zM7 11.5l2-3.5 2 3',
    plant: 'M12 21v-9M12 12c0-4 3-7 7-7 0 4-3 7-7 7zM12 15c0-3-2-5-6-5 0 3 2 5 6 5zM7 21h10',
    layers: 'M3 7h18M3 12h18M3 17h18M7 7v5M15 12v5M10 17v4M3 21h18',
    wave: 'M2 10c2.5-2.5 5-2.5 7 0s5 2.5 7 0 4.5-2.5 6 0M2 16c2.5-2.5 5-2.5 7 0s5 2.5 7 0 4.5-2.5 6 0',
    animal: 'M4 15c0-3 3-5 7-5h4l3-3 1 3c2 1 2 3 1 4l-2 1v4M7 15v4M11 15v4M15 16v3',
    mushroom: 'M3 12a9 7 0 0 1 18 0zM10 12v7a2 2 0 0 0 4 0v-7M3 21h18',
    fuel: 'M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12zM10 16a2 2 0 0 0 2 2',
    sediment: 'M4 19h1M8 18h1M12 19h1M16 18h1M20 19h1M6 15h1M10 14h1M14 15h1M18 14h1M8 11h1M12 10h1M16 11h1',
    crystal: 'M12 3l6 5-2 11H8L6 8zM6 8h12M12 3l-2 5 2 11 2-11z',
    bands: 'M3 7c4-2 7 2 11 0s5-2 7 0M3 12c4-2 7 2 11 0s5-2 7 0M3 17c4-2 7 2 11 0s5-2 7 0',
    flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3 0-3-1-5 0-8z'
  };

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function get(id) { return byId(CYCLES, id); }
  function node(cycle, id) { return byId(cycle.nodes, id); }
  function edge(cycle, id) { return byId(cycle.edges, id); }
  /* The edges in the order Next walks them. */
  function steps(cycle) { return cycle.order.map(function (id) { return edge(cycle, id); }); }
  /* "Clouds to Land and plants, Mountain snow and Ocean" */
  function route(cycle, e) {
    var to = [e.to].concat(e.also || []).map(function (id) { return node(cycle, id).label; });
    var last = to.pop();
    return node(cycle, e.from).label + ' to ' + (to.length ? to.join(', ') + ' and ' + last : last);
  }
  /* The process names a word bank lists: each once, in the order they are first walked. */
  function processNames(cycle) {
    var seen = {};
    return steps(cycle).map(function (e) { return e.label; })
      .filter(function (l) { if (seen[l]) return false; seen[l] = true; return true; });
  }
  /* Every node reachable from `start` along the arrows (also-targets included). */
  function reachable(cycle, start) {
    var seen = {}; seen[start] = true;
    var todo = [start];
    while (todo.length) {
      var at = todo.pop();
      cycle.edges.forEach(function (e) {
        if (e.from !== at) return;
        [e.to].concat(e.also || []).forEach(function (t) { if (!seen[t]) { seen[t] = true; todo.push(t); } });
      });
    }
    return Object.keys(seen);
  }
  function stronglyConnected(cycle) {
    return cycle.nodes.every(function (n) { return reachable(cycle, n.id).length === cycle.nodes.length; });
  }

  global.CycleData = {
    CYCLES: CYCLES,
    PROMPTS: PROMPTS,
    ICONS: ICONS,
    ids: function () { return CYCLES.map(function (c) { return c.id; }); },
    get: get,
    node: node,
    edge: edge,
    steps: steps,
    route: route,
    processNames: processNames,
    reachable: reachable,
    stronglyConnected: stronglyConnected
  };
})(typeof window !== 'undefined' ? window : globalThis);
