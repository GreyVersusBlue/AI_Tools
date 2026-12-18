/* cy-data.js — the cycles 095 Cycle Stepper draws. `window.CycleData`.
   Improvement list S16 (AI-118, 2026-12-03); four more cycles in WS03 (AI-344, 2026-12-14).
   Pure: no DOM, no storage.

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

   WS03 adds nitrogen, oxygen (photosynthesis and respiration), mitosis (the cell
   cycle) and life (life cycles). A cycle with `big: true` is drawn with 28 px
   text in the 900 by 600 viewBox, so that on a projector (fullscreen) it reads
   at 24 px or more; a node may then give its own `w` and `h`, and a label that
   would not fit on one line is split at a space. `life` has three rings, chosen
   by a second choice: `kinds` lists them ({ id, label }), `get('life', kind)`
   returns the ring (default: the first), and `all()` is every drawable cycle
   with each life ring on its own. `promptId(cycle, kind)` names the prediction
   for one of them. The cell cycle and the life rings go one way round and have
   no `pace`: they are not matter cycles.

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
      short: 'Water',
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
        { id: 'precipitation', from: 'cloud', to: 'land', also: ['snow', 'ocean'], label: 'Precipitation', via: [600, 210], alsoVia: [null, [400, 190]], lx: 528, ly: 200,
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
        { id: 'groundwater-flow', from: 'groundwater', to: 'ocean', label: 'Groundwater flow', lx: 650, ly: 582,
          driver: 'Gravity',
          caption: 'Groundwater flow: water underground moves slowly downhill through soil and rock, and some of it reaches the ocean. This can take months to thousands of years.' }
      ],
      order: ['evaporation', 'condensation', 'precipitation', 'snowmelt', 'runoff', 'infiltration', 'groundwater-flow', 'transpiration']
    },
    {
      id: 'carbon',
      short: 'Carbon',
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
      short: 'Rock',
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
    },
    {
      id: 'nitrogen',
      short: 'Nitrogen',
      title: 'The nitrogen cycle',
      standard: 'MS-LS2-3',
      note: 'Nitrogen gas is most of the air, but most living things cannot use it until bacteria change it.',
      big: true,
      nodes: [
        { id: 'air', label: 'Nitrogen gas in the air', icon: 'vapor', x: 450, y: 58, w: 580 },
        { id: 'ammonium', label: 'Ammonium in soil', icon: 'sediment', x: 125, y: 230, w: 250, h: 92 },
        { id: 'nitrates', label: 'Nitrates in soil', icon: 'layers', x: 470, y: 335, w: 280, h: 92 },
        { id: 'plants', label: 'Plants', icon: 'plant', x: 775, y: 195, w: 230 },
        { id: 'animals', label: 'Animals', icon: 'animal', x: 775, y: 430, w: 230 },
        { id: 'decomposers', label: 'Decomposers', icon: 'mushroom', x: 450, y: 545, w: 320 }
      ],
      edges: [
        { id: 'fixation', from: 'air', to: 'ammonium', also: ['nitrates'], label: 'Nitrogen fixation', alsoVia: [[330, 190]], lx: 105, ly: 130,
          driver: 'Soil bacteria, and the energy in lightning',
          caption: 'Nitrogen fixation: bacteria in the soil change nitrogen gas from the air into ammonium, and lightning changes some into nitrates.' },
        { id: 'nitrification', from: 'ammonium', to: 'nitrates', label: 'Nitrification', lx: 225, ly: 335,
          driver: 'Soil bacteria',
          caption: 'Nitrification: other soil bacteria change ammonium into nitrates, a form of nitrogen that plant roots take in easily.' },
        { id: 'uptake', from: 'nitrates', to: 'plants', label: 'Root uptake', lx: 560, ly: 252,
          driver: 'Plants taking in water and nutrients through their roots',
          caption: 'Root uptake: plants take in nitrates with water through their roots and use the nitrogen to build proteins.' },
        { id: 'eating', from: 'plants', to: 'animals', label: 'Eating', lx: 835, ly: 312,
          driver: 'Animals need food for energy and to grow',
          caption: 'Eating: animals get nitrogen by eating plants, or by eating other animals that ate plants.' },
        { id: 'death-animals', from: 'animals', to: 'decomposers', label: 'Death and waste', lx: 715, ly: 535,
          driver: 'Decomposers feeding on dead matter and waste',
          caption: 'Death and waste: when animals die, and through their wastes, the nitrogen in them goes to the decomposers in the soil.' },
        { id: 'death-plants', from: 'plants', to: 'decomposers', label: 'Death and waste', lx: 560, ly: 440,
          driver: 'Decomposers feeding on dead matter',
          caption: 'Death and waste: when plants die or drop leaves and other parts, the nitrogen in them goes to the decomposers in the soil.' },
        { id: 'ammonification', from: 'decomposers', to: 'ammonium', label: 'Ammonification', via: [110, 470], lx: 150, ly: 440,
          driver: 'Decomposers breaking down dead matter',
          caption: 'Ammonification: decomposers break down dead plants, dead animals and wastes, and release the nitrogen as ammonium into the soil.' },
        { id: 'denitrification', from: 'nitrates', to: 'air', label: 'Denitrification', lx: 590, ly: 140,
          driver: 'Bacteria in wet soil with little oxygen',
          caption: 'Denitrification: in wet soil with little oxygen, some bacteria change nitrates back into nitrogen gas, which goes up into the air.' }
      ],
      order: ['fixation', 'nitrification', 'uptake', 'eating', 'death-animals', 'death-plants', 'ammonification', 'denitrification']
    },
    {
      id: 'oxygen',
      short: 'Oxygen–carbon',
      title: 'Photosynthesis and respiration',
      standard: 'MS-LS1-6, MS-LS1-7',
      note: 'Photosynthesis stores light energy in glucose; respiration releases it. Each one makes what the other uses.',
      big: true,
      nodes: [
        { id: 'air', label: 'Air: oxygen and carbon dioxide', icon: 'vapor', x: 450, y: 70, w: 700, h: 70 },
        { id: 'plants', label: 'Plants', icon: 'plant', x: 160, y: 300, w: 230 },
        { id: 'glucose', label: 'Glucose (food)', icon: 'sugar', x: 450, y: 500, w: 330 },
        { id: 'animals', label: 'Animals', icon: 'animal', x: 750, y: 300, w: 240 }
      ],
      edges: [
        { id: 'taking-in', from: 'air', to: 'plants', label: 'Carbon dioxide in', via: [150, 160], lx: 170, ly: 150,
          driver: 'Gas moving into the leaf through tiny openings',
          caption: 'Carbon dioxide in: plants take carbon dioxide from the air into their leaves. It is one of the things photosynthesis needs.' },
        { id: 'photosynthesis', from: 'plants', to: 'glucose', also: ['air'], label: 'Photosynthesis', via: [220, 480], alsoVia: [[320, 180]], lx: 270, ly: 430,
          driver: 'Light energy',
          caption: 'Photosynthesis: using light energy, plants turn carbon dioxide and water into glucose, a sugar. They release oxygen into the air.' },
        { id: 'respiration-plants', from: 'glucose', to: 'air', label: 'Plant respiration', via: [[420, 380], [420, 250]], lx: 430, ly: 300,
          driver: 'Energy stored in food',
          caption: 'Plant respiration: plant cells use oxygen to release the energy stored in glucose, and give off carbon dioxide and water.' },
        { id: 'eating', from: 'glucose', to: 'animals', label: 'Eating', lx: 690, ly: 440,
          driver: 'Animals need food for energy and to grow',
          caption: 'Eating: animals get glucose and other food made by plants, by eating plants or by eating animals that ate plants.' },
        { id: 'respiration-animals', from: 'animals', to: 'air', label: 'Animal respiration', via: [760, 170], lx: 770, ly: 170,
          driver: 'Energy stored in food',
          caption: 'Animal respiration: animal cells use oxygen to release the energy stored in food, and the animal breathes out carbon dioxide.' }
      ],
      order: ['taking-in', 'photosynthesis', 'respiration-plants', 'eating', 'respiration-animals']
    },
    {
      id: 'mitosis',
      short: 'Cell cycle',
      title: 'The cell cycle',
      standard: 'MS-LS3-1 (background)',
      note: 'One cell becomes two cells with the same DNA. Each new cell can then go through the cycle again.',
      big: true,
      nodes: [
        { id: 'interphase', label: 'Interphase (G1, S, G2)', icon: 'cell', x: 450, y: 55, w: 340, h: 92 },
        { id: 'prophase', label: 'Prophase', icon: 'chromosomes', x: 735, y: 190, w: 260 },
        { id: 'metaphase', label: 'Metaphase', icon: 'plate', x: 735, y: 410, w: 280 },
        { id: 'anaphase', label: 'Anaphase', icon: 'apart', x: 450, y: 545, w: 260 },
        { id: 'telophase', label: 'Telophase', icon: 'split', x: 165, y: 410, w: 260 },
        { id: 'cytokinesis', label: 'Cytokinesis', icon: 'dividing', x: 165, y: 190, w: 300 }
      ],
      edges: [
        { id: 'condense', from: 'interphase', to: 'prophase', label: 'Chromosomes form', lx: 740, ly: 100,
          driver: 'Signals inside the cell',
          caption: 'Chromosomes form: interphase is over and the DNA has been copied. Each chromosome now coils up tight enough to see, as two identical copies joined together.' },
        { id: 'line-up', from: 'prophase', to: 'metaphase', label: 'Line up', lx: 813, ly: 300,
          driver: 'Signals inside the cell',
          caption: 'Line up: the nuclear envelope breaks down and the chromosomes line up across the middle of the cell.' },
        { id: 'pull-apart', from: 'metaphase', to: 'anaphase', label: 'Pull apart', lx: 680, ly: 490,
          driver: 'Signals inside the cell',
          caption: 'Pull apart: the two copies of each chromosome separate and are pulled to opposite ends of the cell.' },
        { id: 'new-nuclei', from: 'anaphase', to: 'telophase', label: 'New nuclei', lx: 205, ly: 485,
          driver: 'Signals inside the cell',
          caption: 'New nuclei: at each end of the cell, a new nuclear envelope forms around the chromosomes, which uncoil.' },
        { id: 'divide', from: 'telophase', to: 'cytokinesis', label: 'Divides', lx: 88, ly: 300,
          driver: 'Signals inside the cell',
          caption: 'Divides: the cell pinches in two (an animal cell) or builds a wall down the middle (a plant cell).' },
        { id: 'grow', from: 'cytokinesis', to: 'interphase', label: 'Grow and copy', lx: 150, ly: 118,
          driver: 'Signals inside the cell',
          caption: 'Grow and copy: each new cell has the same DNA as the first. In interphase it grows (G1), copies its DNA (S) and gets ready to divide (G2).' }
      ],
      order: ['condense', 'line-up', 'pull-apart', 'new-nuclei', 'divide', 'grow']
    },
    {
      id: 'life',
      short: 'Life cycles',
      title: 'Life cycles',
      standard: 'MS-LS1-4, MS-LS1-5',
      note: 'Every living thing goes through stages of growth, and each ring ends where it begins.',
      big: true,
      kinds: [
        { id: 'butterfly', label: 'Butterfly' },
        { id: 'grasshopper', label: 'Grasshopper' },
        { id: 'plant', label: 'Flowering plant' }
      ],
      nodes: [], edges: [], order: []
    },
    {
      id: 'circular-flow',
      short: 'Circular flow',
      group: 'social',
      title: 'The circular flow of the economy',
      standard: 'D2.Eco.3.6-8',
      note: 'A model: money flows one way round, and goods, services and resources flow the other.',
      big: true,
      nodes: [
        { id: 'households', label: 'Households', icon: 'house', x: 450, y: 55, w: 270 },
        { id: 'factor', label: 'Factor market', icon: 'layers', x: 125, y: 300, w: 230, h: 92 },
        { id: 'product', label: 'Product market', icon: 'coins', x: 775, y: 300, w: 230, h: 92 },
        { id: 'firms', label: 'Firms', icon: 'factory', x: 450, y: 545, w: 230 },
        { id: 'government', label: 'Government', icon: 'capitol', x: 450, y: 300, w: 290 }
      ],
      edges: [
        { id: 'labor', from: 'households', to: 'factor', label: 'Labor, land, capital', via: [130, 120], lx: 95, ly: 190,
          driver: 'Households’ need for income',
          caption: 'Labor, land, capital: households own the resources firms need. In the factor market they sell the use of their work, land, and money or equipment (capital). Owners also supply the risk-taking that earns profit.' },
        { id: 'resources', from: 'factor', to: 'firms', label: 'Resources', via: [130, 480], lx: 105, ly: 440,
          driver: 'Firms’ need for resources to make things',
          caption: 'Resources: firms hire workers and buy or rent land and capital in the factor market. They combine these resources to produce goods and services.' },
        { id: 'goods-sold', from: 'firms', to: 'product', label: 'Goods and services', via: [770, 480], lx: 790, ly: 440,
          driver: 'Firms’ search for profit',
          caption: 'Goods and services: firms offer what they have made for sale in the product market. Goods are things; services are work done for others.' },
        { id: 'goods-bought', from: 'product', to: 'households', label: 'Goods and services', via: [780, 110], lx: 805, ly: 70,
          driver: 'Households’ wants and needs',
          caption: 'Goods and services: households receive the goods and services they bought in the product market, such as food, clothing and haircuts.' },
        { id: 'spending', from: 'households', to: 'product', label: 'Consumer spending', via: [640, 175], lx: 665, ly: 140,
          driver: 'Households’ wants and needs',
          caption: 'Consumer spending: households pay money for the goods and services they buy in the product market. Households spend part of their income and may save the rest.' },
        { id: 'revenue', from: 'product', to: 'firms', label: 'Sales revenue', via: [610, 420], lx: 590, ly: 482,
          driver: 'Firms selling what they have made',
          caption: 'Sales revenue: the money that households spend becomes the firms’ sales revenue, the money firms receive from selling their goods and services.' },
        { id: 'payments', from: 'firms', to: 'factor', label: 'Wages, rent, interest, profit', via: [290, 420], lx: 290, ly: 475,
          driver: 'Firms paying for the resources they use',
          caption: 'Wages, rent, interest, profit: firms pay for resources: wages for labor, rent for land, interest for capital. What is left after all costs is profit, for the owners.' },
        { id: 'income', from: 'factor', to: 'households', label: 'Income', via: [225, 175], lx: 250, ly: 110,
          driver: 'Households selling the use of their resources',
          caption: 'Income: the payments pass through the factor market to households as wages, rent, interest and profit. Households then spend it, and the ring starts again.' },
        { id: 'taxes-households', from: 'households', to: 'government', label: 'Taxes', via: [385, 180], lx: 330, ly: 208,
          driver: 'Laws that set taxes',
          caption: 'Taxes: households pay taxes, such as income taxes and sales taxes, to the government.' },
        { id: 'taxes-firms', from: 'firms', to: 'government', label: 'Taxes', via: [385, 420], lx: 330, ly: 395,
          driver: 'Laws that set taxes',
          caption: 'Taxes: firms pay taxes, such as taxes on their profit and on their property, to the government.' },
        { id: 'gov-spending', from: 'government', to: 'product', also: ['households'], label: 'Purchases, transfers', alsoVia: [[565, 190]], lx: 495, ly: 212,
          driver: 'Decisions by elected officials on how to use tax money',
          caption: 'Purchases, transfers: the government uses tax money to buy goods and services, such as road repairs, and to pay transfers to households, such as unemployment benefits.' }
      ],
      order: ['labor', 'resources', 'goods-sold', 'goods-bought', 'spending', 'revenue', 'payments', 'income',
        'taxes-households', 'taxes-firms', 'gov-spending']
    },
    {
      id: 'business-cycle',
      short: 'Business cycle',
      group: 'social',
      title: 'The business cycle',
      standard: 'D2.Eco.11.6-8',
      note: 'The economy tends to grow over time, so peaks are often higher. Cycles vary in length and size.',
      big: true,
      nodes: [
        { id: 'expansion', label: 'Expansion', icon: 'plant', x: 140, y: 300, w: 270, h: 92 },
        { id: 'peak', label: 'Peak', icon: 'mountain', x: 450, y: 70, w: 250 },
        { id: 'contraction', label: 'Contraction', icon: 'sediment', x: 760, y: 300, w: 270 },
        { id: 'trough', label: 'Trough', icon: 'wave', x: 450, y: 530, w: 250 }
      ],
      edges: [
        { id: 'rising', from: 'expansion', to: 'peak', label: 'Growth tops out', via: [160, 110], lx: 215, ly: 150,
          driver: 'Rising spending and hiring',
          caption: 'Growth tops out: in an expansion, spending, output and hiring rise. The economy reaches a peak, its highest point before a downturn, when output stops rising.' },
        { id: 'turning-down', from: 'peak', to: 'contraction', label: 'Turning down', via: [740, 110], lx: 695, ly: 150,
          driver: 'Falling spending and confidence',
          caption: 'Turning down: spending falls, for reasons such as costly borrowing, lower confidence or a surprise like a disaster. Firms sell less, make less and hire fewer workers.' },
        { id: 'bottoming-out', from: 'contraction', to: 'trough', label: 'Bottoming out', via: [740, 490], lx: 690, ly: 450,
          driver: 'Less spending, less production, fewer jobs',
          caption: 'Bottoming out: in a contraction, output falls and unemployment rises. A big drop across the economy lasting more than a few months is a recession. The trough is the lowest point.' },
        { id: 'recovery', from: 'trough', to: 'expansion', label: 'Recovery', via: [160, 490], lx: 215, ly: 450,
          driver: 'Spending and hiring starting to rise again',
          caption: 'Recovery: after the trough, spending and hiring begin to rise again and output grows. A new expansion begins. Some recoveries take months and others take years.' }
      ],
      order: ['rising', 'turning-down', 'bottoming-out', 'recovery']
    },
    {
      id: 'dynastic-cycle',
      short: 'Dynastic cycle',
      group: 'social',
      title: 'The dynastic cycle',
      standard: 'D2.His.14.6-8',
      note: 'The traditional Chinese explanation for dynasties rising and falling, not a law of history.',
      big: true,
      nodes: [
        { id: 'claim', label: 'New dynasty claims the Mandate', icon: 'crown', x: 450, y: 62, w: 400, h: 92 },
        { id: 'peace', label: 'Peace and prosperity', icon: 'plant', x: 745, y: 225, w: 280, h: 92 },
        { id: 'decline', label: 'Decline and corruption', icon: 'coins', x: 745, y: 385, w: 280, h: 92 },
        { id: 'disasters', label: 'Disasters and revolts', icon: 'flame', x: 450, y: 540, w: 300, h: 92 },
        { id: 'lost', label: 'Mandate seen as lost', icon: 'cloud', x: 155, y: 385, w: 280, h: 92 },
        { id: 'overthrow', label: 'Overthrow', icon: 'apart', x: 155, y: 225, w: 250 }
      ],
      edges: [
        { id: 'strong-rule', from: 'claim', to: 'peace', label: 'Strong rule', via: [690, 105], lx: 790, ly: 118,
          driver: 'A ruler and officials who govern well',
          caption: 'Strong rule: in the traditional account, the new ruler governs well. Order returns, taxes are fair, farming and trade grow, and the government builds roads and canals.' },
        { id: 'weakening', from: 'peace', to: 'decline', label: 'Rulers weaken', lx: 615, ly: 305,
          driver: 'Weak rulers and officials who put themselves first',
          caption: 'Rulers weaken: in this account, later rulers care more about luxury than ruling. Officials take bribes, powerful families avoid taxes, and the government loses money.' },
        { id: 'hardship', from: 'decline', to: 'disasters', label: 'Hardship grows', via: [700, 505], lx: 770, ly: 520,
          driver: 'Natural disasters and the failure to respond',
          caption: 'Hardship grows: floods, droughts or famines hit farmers hard, and the weakened government fails to help. Heavy taxes and hunger push many people to join rebellions.' },
        { id: 'faith', from: 'disasters', to: 'lost', label: 'People lose faith', via: [200, 505], lx: 125, ly: 520,
          driver: 'The belief that Heaven judges rulers',
          caption: 'People lose faith: traditionally, disasters and revolts were taken as signs that Heaven was withdrawing its approval. People said the ruler had lost the Mandate of Heaven.' },
        { id: 'rebellion', from: 'lost', to: 'overthrow', label: 'Rebellion wins', lx: 240, ly: 303,
          driver: 'A strong rebel leader or army',
          caption: 'Rebellion wins: a rebel leader, a rival general or an invading people defeats the last ruler, and the dynasty ends.' },
        { id: 'new-claim', from: 'overthrow', to: 'claim', label: 'New ruler claims it', via: [115, 110], lx: 95, ly: 60,
          driver: 'The winner’s claim that Heaven approves',
          caption: 'New ruler claims it: the winner says Heaven has chosen him and starts a new dynasty. The Zhou first used this idea after overthrowing the Shang (about 1046 BCE).' }
      ],
      order: ['strong-rule', 'weakening', 'hardship', 'faith', 'rebellion', 'new-claim']
    }
  ];

  /* The three life rings. CYCLES.life takes the first until a kind is asked for. */
  var LIFE = {
    butterfly: {
      title: 'The life cycle of a butterfly',
      note: 'Complete metamorphosis: four stages, and the young look very different from the adult.',
      nodes: [
        { id: 'egg', label: 'Egg', icon: 'egg', x: 450, y: 70, w: 200 },
        { id: 'larva', label: 'Caterpillar (larva)', icon: 'larva', x: 735, y: 300, w: 290, h: 92 },
        { id: 'pupa', label: 'Pupa (chrysalis)', icon: 'pupa', x: 450, y: 530, w: 320, h: 92 },
        { id: 'adult', label: 'Adult butterfly', icon: 'butterfly', x: 140, y: 300, w: 270, h: 92 }
      ],
      edges: [
        { id: 'hatching', from: 'egg', to: 'larva', label: 'Hatching', via: [670, 120], lx: 680, ly: 130,
          driver: 'The young growing inside the egg',
          caption: 'Hatching: a caterpillar, the larva, hatches from the egg. It eats leaves almost all the time and grows fast, shedding its skin as it gets bigger.' },
        { id: 'pupating', from: 'larva', to: 'pupa', label: 'Forming a pupa', via: [740, 470], lx: 745, ly: 430,
          driver: 'Changes in the caterpillar’s body',
          caption: 'Forming a pupa: when it is full grown, the caterpillar stops eating, hangs up and sheds its skin one last time. Underneath is a hard case, the chrysalis. This stage is the pupa.' },
        { id: 'emerging', from: 'pupa', to: 'adult', label: 'Emerging', via: [160, 470], lx: 155, ly: 430,
          driver: 'Changes inside the chrysalis',
          caption: 'Emerging: inside the chrysalis the body is rebuilt. After a while, an adult butterfly with wings comes out.' },
        { id: 'laying', from: 'adult', to: 'egg', label: 'Laying eggs', via: [230, 120], lx: 220, ly: 130,
          driver: 'The adult reproducing',
          caption: 'Laying eggs: the adult butterfly mates and the female lays eggs, usually on the kind of plant the caterpillars eat. The cycle begins again.' }
      ],
      order: ['hatching', 'pupating', 'emerging', 'laying']
    },
    grasshopper: {
      title: 'The life cycle of a grasshopper',
      note: 'Incomplete metamorphosis: three stages, and the young already look like small adults.',
      nodes: [
        { id: 'egg', label: 'Egg', icon: 'egg', x: 450, y: 75, w: 200 },
        { id: 'nymph', label: 'Nymph', icon: 'hopper', x: 750, y: 440, w: 240 },
        { id: 'adult', label: 'Adult grasshopper', icon: 'hopper', x: 150, y: 440, w: 300, h: 92 }
      ],
      edges: [
        { id: 'hatching', from: 'egg', to: 'nymph', label: 'Hatching', via: [740, 150], lx: 720, ly: 220,
          driver: 'The young growing inside the egg',
          caption: 'Hatching: a nymph hatches from the egg. It looks like a tiny adult, but it has only small wing buds and cannot reproduce.' },
        { id: 'molting', from: 'nymph', to: 'adult', label: 'Molting', lx: 450, ly: 480,
          driver: 'The nymph outgrowing its hard skin',
          caption: 'Molting: the nymph eats and grows, and sheds its hard outer skin several times. Its wing buds grow with each molt, and after the last one it is an adult with full wings.' },
        { id: 'laying', from: 'adult', to: 'egg', label: 'Laying eggs', via: [160, 150], lx: 180, ly: 220,
          driver: 'The adult reproducing',
          caption: 'Laying eggs: the adult grasshoppers mate and the female lays eggs in the soil. The cycle begins again.' }
      ],
      order: ['hatching', 'molting', 'laying']
    },
    plant: {
      title: 'The life cycle of a flowering plant',
      note: 'The seeds a flowering plant makes can grow into new plants.',
      nodes: [
        { id: 'seed', label: 'Seed', icon: 'seed', x: 450, y: 55, w: 200 },
        { id: 'seedling', label: 'Seedling', icon: 'plant', x: 760, y: 195, w: 250 },
        { id: 'adultplant', label: 'Adult plant', icon: 'plant', x: 740, y: 420, w: 270 },
        { id: 'flower', label: 'Flower', icon: 'flower', x: 450, y: 545, w: 230 },
        { id: 'fruit', label: 'Fruit and seeds', icon: 'seed', x: 150, y: 330, w: 280, h: 92 }
      ],
      edges: [
        { id: 'germination', from: 'seed', to: 'seedling', label: 'Germination', lx: 700, ly: 85,
          driver: 'Water, warmth and the food stored in the seed',
          caption: 'Germination: when it has water and warmth, a seed sprouts. A root grows down and a shoot grows up, and the seed becomes a seedling.' },
        { id: 'growth', from: 'seedling', to: 'adultplant', label: 'Growth', lx: 840, ly: 310,
          driver: 'Light energy, water, carbon dioxide and nutrients',
          caption: 'Growth: the seedling makes its own food from light, water and carbon dioxide, and takes in nutrients from the soil, to grow roots, stems and leaves until it is an adult plant.' },
        { id: 'flowering', from: 'adultplant', to: 'flower', label: 'Flowering', lx: 705, ly: 490,
          driver: 'The adult plant reaching maturity',
          caption: 'Flowering: the adult plant makes flowers. The flower holds the parts that make seeds.' },
        { id: 'pollination', from: 'flower', to: 'fruit', label: 'Pollination', lx: 250, ly: 460,
          driver: 'Wind, insects and other animals carrying pollen',
          caption: 'Pollination: wind or animals such as bees carry pollen to a flower. Sperm cells from the pollen fertilize egg cells in the flower’s ovules, and the ovules grow into seeds inside a fruit.' },
        { id: 'dispersal', from: 'fruit', to: 'seed', label: 'Seed dispersal', lx: 225, ly: 190,
          driver: 'Wind, water and animals carrying seeds',
          caption: 'Seed dispersal: the fruit and its seeds are carried away by wind, water or animals. A seed that lands in a good place can start the cycle again.' }
      ],
      order: ['germination', 'growth', 'flowering', 'pollination', 'dispersal']
    }
  };
  /* CYCLES.life stands in for the first ring (the page's default); get('life', kind) gives the others. */
  Object.assign(byId(CYCLES, 'life'), {
    title: LIFE.butterfly.title, note: LIFE.butterfly.note, nodes: LIFE.butterfly.nodes,
    edges: LIFE.butterfly.edges, order: LIFE.butterfly.order, kind: 'butterfly'
  });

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
    },
    nitrogen: {
      id: 'nitrogen', cycle: 'nitrogen', question: 'Nitrogen gas is most of the air, but plants cannot use it. Which process changes it into a form plants can use?',
      choices: [{ id: 'denitrification', label: 'Denitrification' }, { id: 'fixation', label: 'Nitrogen fixation' },
        { id: 'uptake', label: 'Root uptake' }],
      answer: 'fixation', step: 'fixation',
      explain: 'Nitrogen fixation: bacteria, and lightning, change nitrogen gas into forms such as ammonium and nitrates. Denitrification does the opposite.'
    },
    oxygen: {
      id: 'oxygen', cycle: 'oxygen', question: 'Which process puts oxygen into the air?',
      choices: [{ id: 'respiration', label: 'Respiration' }, { id: 'photosynthesis', label: 'Photosynthesis' },
        { id: 'eating', label: 'Eating' }],
      answer: 'photosynthesis', step: 'photosynthesis',
      explain: 'Photosynthesis: plants make glucose and release oxygen. Respiration uses oxygen and gives off carbon dioxide.'
    },
    mitosis: {
      id: 'mitosis', cycle: 'mitosis', question: 'The chromosomes have lined up across the middle of the cell. What happens next?',
      choices: [{ id: 'copy', label: 'The DNA is copied again' }, { id: 'pull-apart', label: 'The two copies of each chromosome are pulled apart' },
        { id: 'divide', label: 'The cell splits in two' }],
      answer: 'pull-apart', step: 'pull-apart',
      explain: 'The two copies of each chromosome are pulled to opposite ends of the cell. Only after that does the cell split in two.'
    },
    'life-butterfly': {
      id: 'life-butterfly', cycle: 'life', kind: 'butterfly', question: 'A caterpillar is full grown. It stops eating, hangs up and sheds its skin, and a hard case forms. What is this stage called?',
      choices: [{ id: 'egg', label: 'Egg' }, { id: 'pupa', label: 'Pupa' }, { id: 'nymph', label: 'Nymph' }],
      answer: 'pupa', step: 'pupating',
      explain: 'The pupa (the chrysalis). Inside it the body is rebuilt into an adult butterfly.'
    },
    'life-grasshopper': {
      id: 'life-grasshopper', cycle: 'life', kind: 'grasshopper', question: 'A young grasshopper hatches. It looks like a small adult with only tiny wing buds. What is it called?',
      choices: [{ id: 'larva', label: 'A larva' }, { id: 'pupa', label: 'A pupa' }, { id: 'nymph', label: 'A nymph' }],
      answer: 'nymph', step: 'hatching',
      explain: 'A nymph. A grasshopper has no larva or pupa stage: the nymph grows and molts until it is an adult.'
    },
    'life-plant': {
      id: 'life-plant', cycle: 'life', kind: 'plant', question: 'Before a flower can make fruit with seeds inside, what has to happen?',
      choices: [{ id: 'germination', label: 'Germination' }, { id: 'pollination', label: 'Pollination' },
        { id: 'dispersal', label: 'Seed dispersal' }],
      answer: 'pollination', step: 'pollination',
      explain: 'Pollination: pollen is carried to the flower by wind or by animals. Once sperm cells from the pollen fertilize the egg cells in the ovules, the ovules can grow into seeds.'
    },
    'circular-flow': {
      id: 'circular-flow', cycle: 'circular-flow', question: 'Households spend money in the product market. What is that money to the firms that sell the goods?',
      choices: [{ id: 'revenue', label: 'Sales revenue' }, { id: 'income', label: 'Household income' }, { id: 'taxes', label: 'Taxes' }],
      answer: 'revenue', step: 'revenue',
      explain: 'Sales revenue: the money households spend is what firms receive from selling. Firms then use it to pay for resources.'
    },
    'business-cycle': {
      id: 'business-cycle', cycle: 'business-cycle', question: 'The economy has just reached a peak. What phase comes next?',
      choices: [{ id: 'expansion', label: 'Expansion' }, { id: 'contraction', label: 'Contraction' }, { id: 'trough', label: 'Trough' }],
      answer: 'contraction', step: 'turning-down',
      explain: 'A contraction. After a peak, spending, output and hiring fall. The trough, the lowest point, comes later.'
    },
    'dynastic-cycle': {
      id: 'dynastic-cycle', cycle: 'dynastic-cycle', question: 'Floods and famines strike and farmers rebel. In the traditional Chinese view, what did people take this to mean?',
      choices: [{ id: 'lost', label: 'The ruler had lost the Mandate of Heaven' }, { id: 'won', label: 'The ruler had just won the Mandate of Heaven' },
        { id: 'pleased', label: 'Heaven was pleased with the ruler' }],
      answer: 'lost', step: 'faith',
      explain: 'In the traditional view, disasters and revolts were signs that Heaven was withdrawing its approval, so people said the ruler had lost the Mandate of Heaven.'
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
    flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3 0-3-1-5 0-8z',
    sugar: 'M8 4h8l4 8-4 8H8l-4-8zM9 12h6',
    cell: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    chromosomes: 'M6 5l5 14M11 5L6 19M14 5l5 14M19 5l-5 14',
    plate: 'M3 12h18M7 7v10M12 7v10M17 7v10',
    apart: 'M10 12H3M6 9l-3 3 3 3M14 12h7M18 9l3 3-3 3',
    dividing: 'M12 7C9 4 3 6 3 12s6 8 9 5c3 3 9 1 9-5s-6-8-9-5zM7.5 12h.01M16.5 12h.01',
    split: 'M3 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M13 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
    egg: 'M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z',
    larva: 'M4 15a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M9 14a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M14 13a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M18 10l2-3M17 11l-1-4',
    pupa: 'M12 3c3 2 5 5 5 9s-2 7-5 9c-3-2-5-5-5-9s2-7 5-9zM8 9h8M8 13h8M9 17h6',
    flower: 'M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 10c-1-3-1-5 0-7 1 2 1 4 0 7M14 12c3-1 5-1 7 0-2 1-4 1-7 0M12 14c1 3 1 5 0 7-1-2-1-4 0-7M10 12c-3 1-5 1-7 0 2-1 4-1 7 0',
    seed: 'M12 4c4 2 6 7 4 12-1 3-3 4-4 4s-3-1-4-4c-2-5 0-10 4-12zM12 9v8',
    butterfly: 'M12 6v13M12 12C8 5 3 6 3 10s4 5 9 2M12 12c4-7 9-6 9-2s-4 5-9 2M12 12c-5 1-6 5-4 7s4-2 4-7M12 12c5 1 6 5 4 7s-4-2-4-7',
    hopper: 'M4 16h11l3-6 2 1M7 16l-3 4M11 16l1 4M15 16l3 4M18 10l-1-4',
    house: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
    factory: 'M3 20V10l6 4v-4l6 4V5h4v15zM8 17h1M13 17h1',
    coins: 'M5 6a7 3 0 1 0 14 0 7 3 0 1 0-14 0M5 6v6a7 3 0 0 0 14 0V6M5 12v6a7 3 0 0 0 14 0v-6',
    capitol: 'M3 9l9-6 9 6H3zM6 9v9M10 9v9M14 9v9M18 9v9M3 20h18',
    crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5zM5 19h14'
  };

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  /* get('life', 'grasshopper') is that ring, drawn as a cycle of its own; any other id ignores `kind`. */
  function get(id, kind) {
    var c = byId(CYCLES, id);
    if (!c || !c.kinds) return c;
    var k = LIFE[kind] ? kind : c.kinds[0].id;
    return Object.assign({}, c, LIFE[k], { kind: k });
  }
  /* Every cycle the page can draw: each life ring on its own, in the order of the choice. */
  function all() {
    var out = [];
    CYCLES.forEach(function (c) {
      if (c.kinds) c.kinds.forEach(function (k) { out.push(get(c.id, k.id)); });
      else out.push(c);
    });
    return out;
  }
  /* The id of the prediction for a cycle (a life ring has one of its own). */
  function promptId(id, kind) {
    var c = byId(CYCLES, id);
    return c && c.kinds ? id + '-' + (LIFE[kind] ? kind : c.kinds[0].id) : id;
  }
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
  /* The word bank as flashcards (WS22 part 2): every stop and every process name in the cycle, each with
     a definition made from the cycle's own words, so none is written twice. A process takes its arrow's
     caption without the "Name: " it starts with, capital first; a name used by several arrows (Respiration,
     Death and decay) takes the first arrow's caption and then lists the routes of the others, so the card is
     not about plants alone. A stop (a node) is described by the arrows into and out of it, named as the
     diagram names them. Same words and the same order as the page's word bank (alphabetical). */
  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  /* a list joined with semicolons, because names hold an "and" themselves (Death and decay, Heat and pressure) */
  function semiList(list) { return list.join('; '); }
  function wordEntries(cycle) {
    var inn = {}, out = {}, first = {}, others = {};
    function add(map, id, label) {
      map[id] = map[id] || [];
      if (map[id].indexOf(label) < 0) map[id].push(label);
    }
    steps(cycle).forEach(function (e) {
      add(out, e.from, e.label);
      [e.to].concat(e.also || []).forEach(function (t) { add(inn, t, e.label); });
      if (!first[e.label]) first[e.label] = e;
      else (others[e.label] = others[e.label] || []).push(route(cycle, e).replace(/(^| to |, | and )([A-Z])/g, function (m, a, b) { return a + b.toLowerCase(); }));
    });
    var where = lowerFirst(cycle.title);
    function arrows(list, dir) { return ' Arrow' + (list.length > 1 ? 's' : '') + ' ' + dir + ': ' + semiList(list) + '.'; }
    var list = cycle.nodes.map(function (n) {
      var d = 'One stop in ' + where + '.';
      if (inn[n.id]) d += arrows(inn[n.id], 'in');
      if (out[n.id]) d += arrows(out[n.id], 'out');
      return { term: n.label, definition: d };
    }).concat(processNames(cycle).map(function (l) {
      var cap = first[l].caption, pre = l + ': ';
      var body = cap.indexOf(pre) === 0 ? cap.slice(pre.length) : cap;
      var d = body.charAt(0).toUpperCase() + body.slice(1);
      if (others[l]) d += ' The same step also runs from ' + semiList(others[l]) + '.';
      return { term: l, definition: d };
    }));
    return list.sort(function (a, b) { return a.term.localeCompare(b.term); });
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
    promptIds: function () { return all().map(function (c) { return promptId(c.id, c.kind); }); },
    get: get,
    all: all,
    promptId: promptId,
    LIFE: LIFE,
    node: node,
    edge: edge,
    steps: steps,
    route: route,
    processNames: processNames,
    wordEntries: wordEntries,
    reachable: reachable,
    stronglyConnected: stronglyConnected
  };
})(typeof window !== 'undefined' ? window : globalThis);
