// bmg-starters.js — the Blank Map Generator's starter projects (P15; four historical ones since H03). Pure data.
//
// Each starter is built by the page driving its own controls (buildStarter() in 046): pick the base map, press the
// Base Map button's path, place a label set, then shade countries or states by name through the same function
// Click to Shade stores a click with, place labels through the label layer, and draw lines through the line layer.
// Nothing is fetched and **no map data is added**: every shaded name is a feature already in data/*.json, and
// `test:blank-map-starters` fails on one that is not. The historical starters shade TODAY'S countries and states
// and say so: the borders of 1803 or AD 117 are not in the data, and these never pretend to draw them.
//
// Fields:
//   name, preset, style, borders     the base map, as the Base Map card picks it
//   page                             optional: the Page shape it opens in (the four historical ones: 'widescreen')
//   labelSet                         optional: a built-in label set placed first
//   blurb                            the button's tooltip
//   note                             optional: said under the row once it opens (the caveats a teacher should read)
//   shade   [{ names, color, pattern, caption }]   regions shaded by name; `caption` is that key row's text, kept short
//                                                  enough for the printed key's fixed 176 px box (the note says the
//                                                  rest; test:blank-map-starters-layout measures each one)
//   labels  [[text, lat, lon], ...]                labels placed at a coordinate, dot on the place
//   numbered [[caption, lat, lon], ...]           numbered markers, each captioned in the key
//   lines   [{ type, color, style, arrow, caption, points: [[lat, lon], ...] }]
//   slices  [{ name, year, shade, labels, numbered, lines }] a project of dated maps; the first is the one it opens on
//   keyCorner 'top-right'                          optional: the corner of the map the key opens in (AI-318); without it
//                                                  the key opens at the top left, as a new project's does
//   tidy    true                                   optional: run the Label Sets panel's Tidy (tidyOverlaps) on its labels
// A starter with slices carries its shade/labels/lines inside them only.

// The thirteen original states, as today's states. Maine was part of Massachusetts until 1820 and West Virginia
// part of Virginia until 1863, so both are shaded with them.
const THIRTEEN = [
  'New Hampshire', 'Massachusetts', 'Maine', 'Rhode Island', 'Connecticut', 'New York', 'New Jersey',
  'Pennsylvania', 'Delaware', 'Maryland', 'Virginia', 'West Virginia', 'North Carolina', 'South Carolina', 'Georgia',
];
// Inside the 1783 border (west to the Mississippi), wholly or nearly, but not one of the thirteen.
const WEST_1783 = ['Vermont', 'Kentucky', 'Tennessee', 'Ohio', 'Indiana', 'Illinois', 'Michigan', 'Wisconsin'];
// Only partly inside it: the Gulf coast below 31° N was Spanish West Florida, and Minnesota west of the river was not.
const PART_1783 = ['Alabama', 'Mississippi', 'Minnesota'];
// The purchase, by today's states.
// Louisiana is solid: all of it west of the river, and New Orleans, were in the purchase; the Florida Parishes east of
// the river were claimed under it but held by Spain, as West Florida, until 1810.
const PURCHASE_WHOLE = ['Arkansas', 'Missouri', 'Iowa', 'Oklahoma', 'Kansas', 'Nebraska', 'South Dakota', 'Louisiana'];
const PURCHASE_PART = ['North Dakota', 'Minnesota', 'Montana', 'Wyoming', 'Colorado', 'New Mexico', 'Texas'];

const MISSISSIPPI_LABEL = ['Mississippi River', 33.0, -91.1];

export const STARTER_PROJECTS = [
  {
    name: 'Europe — countries',
    preset: 'europe', style: 'land', borders: true, labelSet: 'europe-countries',
    blurb: 'Country outlines with every country labelled — hide the labels for a quiz version.',
  },
  {
    name: 'United States — states',
    preset: 'usa-48', style: 'land', borders: true, labelSet: 'us-states',
    blurb: 'The lower 48 with state outlines and all 50 state labels placed.',
  },
  {
    name: 'World — physical features',
    preset: 'world', style: 'land', borders: false, labelSet: 'world-physical',
    blurb: 'Coastlines only, with the major mountain ranges, deserts, rivers and seas marked.',
  },
  {
    name: 'Louisiana Purchase',
    page: 'widescreen',
    preset: 'usa-48', style: 'land', borders: true,
    blurb: 'Two time slices, 1783 and 1803, shaded on today’s state borders: the United States bought Louisiana from France in 1803.',
    note: 'Today’s state borders, not the borders of the time. The United States bought Louisiana from France in 1803 for $15 million, about 828,000 square miles. The purchase’s western edge was never clearly drawn; hatched states are only partly inside it. Maine was part of Massachusetts until 1820, and West Virginia part of Virginia until 1863. In 1783 Kentucky was part of Virginia and Tennessee part of North Carolina, and Vermont was disputed, until the early 1790s. Alabama and Mississippi are hatched because their Gulf coast was Spanish West Florida. Louisiana is shaded whole, but its Florida Parishes, east of the Mississippi and north of Lakes Maurepas and Pontchartrain, were Spanish West Florida too: the United States claimed them as part of the purchase, but Spain held them until 1810, when American settlers there rebelled and the United States took possession. Only small parts of Texas and New Mexico, at the purchase’s disputed southwestern edge, were in it, though both are hatched whole.',
    slices: [
      {
        name: '1783: the 13 states and the western border', year: 1783,
        shade: [
          { names: THIRTEEN, color: 'red', pattern: 'solid', caption: 'The 13 states' },
          { names: WEST_1783, color: 'blue', pattern: 'solid', caption: 'Other U.S. land' },
          { names: PART_1783, color: 'blue', pattern: 'hatch', caption: 'Partly U.S. land' },
        ],
        labels: [MISSISSIPPI_LABEL, ['Spanish Louisiana', 41.0, -101.0]],
      },
      {
        name: '1803: after the purchase', year: 1803,
        shade: [
          { names: [...THIRTEEN, ...WEST_1783], color: 'red', pattern: 'solid', caption: 'U.S. before 1803' },
          { names: ['Alabama', 'Mississippi'], color: 'red', pattern: 'hatch', caption: 'Partly U.S. land' },
          { names: PURCHASE_WHOLE, color: 'gold', pattern: 'solid', caption: 'Louisiana Purchase' },
          { names: PURCHASE_PART, color: 'gold', pattern: 'hatch', caption: 'Partly in purchase' },
        ],
        labels: [
          MISSISSIPPI_LABEL,
          ['Louisiana Purchase, 1803', 43.0, -106.5],
          ['New Orleans', 29.95, -90.07],
          ['St. Louis', 38.63, -90.2],
          ['Washington, D.C.', 38.91, -77.04],
        ],
      },
    ],
  },
  {
    name: 'Roman Empire',
    page: 'widescreen',
    preset: 'mediterranean', style: 'land', borders: true,
    blurb: 'The Roman Empire near its greatest extent, about AD 117 under Trajan (not counting his short-lived eastern conquests), shaded on today’s countries, with five of its cities.',
    note: 'Today’s countries, not the borders of the time, so the shading is approximate: solid countries lay mostly inside the empire about AD 117, under Trajan; hatched ones only in part. Trajan’s short-lived eastern provinces (Armenia and Mesopotamia), given up in 117–118, are not shaded. Saudi Arabia is hatched for the province of Arabia Petraea, which reached into its northwest corner. Byzantium was renamed Constantinople in AD 330.',
    shade: [
      {
        names: ['Italy', 'France', 'Spain', 'Portugal', 'Greece', 'Turkey', 'Switzerland', 'Austria', 'Belgium', 'Luxembourg',
          'Slovenia', 'Croatia', 'Bosnia and Herz.', 'Serbia', 'Montenegro', 'Albania', 'Macedonia', 'Kosovo', 'Bulgaria',
          'Cyprus', 'N. Cyprus', 'Lebanon', 'Israel', 'Palestine', 'Jordan', 'Syria', 'Tunisia', 'Egypt'],
        color: 'red', pattern: 'solid', caption: 'Roman, AD 117',
      },
      {
        names: ['United Kingdom', 'Germany', 'Netherlands', 'Hungary', 'Romania', 'Morocco', 'Algeria', 'Libya', 'Saudi Arabia'],
        color: 'red', pattern: 'hatch', caption: 'Partly Roman',
      },
    ],
    labels: [
      ['Rome', 41.9, 12.5],
      ['Byzantium (Istanbul)', 41.01, 28.98],
      ['Alexandria', 31.2, 29.92],
      ['Carthage', 36.85, 10.32],
      ['Londinium (London)', 51.51, -0.13],
    ],
  },
  {
    name: 'Silk Road',
    page: 'widescreen',
    preset: 'silk-road', style: 'land', borders: true,
    blurb: 'The main overland Silk Road from Chang’an (today’s Xi’an) to Antioch, with seven of the cities along it, on today’s countries.',
    note: 'Today’s countries; Chang’an is today’s Xi’an. The line is simplified: caravans went round the Taklamakan Desert by the oasis towns to its north or south, and many routes branched off it. The cities were on the route at different times; Baghdad was founded in AD 762, long after the trade began in the 100s BCE.',
    lines: [
      {
        type: 'route', color: 'gold', style: 'dashed', arrow: false, caption: 'Silk Road route',
        points: [[34.27, 108.95], [40.14, 94.66], [39.47, 75.99], [39.65, 66.96], [37.66, 62.19], [33.31, 44.37], [36.2, 36.16]],
      },
    ],
    // Numbered markers, each with its own key row, not labels: Merv, Samarkand and Kashgar sit too close for three
    // names to fit side by side on a projected map.
    numbered: [
      ['Chang’an', 34.27, 108.95],
      ['Dunhuang', 40.14, 94.66],
      ['Kashgar', 39.47, 75.99],
      ['Samarkand', 39.65, 66.96],
      ['Merv', 37.66, 62.19],
      ['Baghdad', 33.31, 44.37],
      ['Antioch', 36.2, 36.16],
    ],
  },
  {
    // AI-318 (Devon, 2026-12-12): the same route and cities as 'Silk Road' on a tighter crop. That starter is kept as it
    // was (its preset's bounds place saved labels); this one opens on silk-road-route and puts the key where it covers
    // nothing of the route.
    name: 'Silk Road (route close-up)',
    page: 'widescreen',
    preset: 'silk-road-route', style: 'land', borders: true,
    keyCorner: 'top-right', tidy: true,
    blurb: 'The same Silk Road route and seven cities on a closer map: the route runs across the middle and each city is named on the map.',
    note: 'The same route, cities and caveats as the Silk Road starter, on a closer map: from 63° N down to 10° N instead of 76° N to 24° N, so the route runs across the middle of the page, not along its bottom third. The cities are named on the map instead of numbered in the key (hide the labels for a quiz), and the key, now just the route, sits top right, over Siberia, away from the route. Today’s countries; Chang’an is today’s Xi’an. The line is simplified: caravans went round the Taklamakan Desert by the oasis towns to its north or south, and many routes branched off it. The cities were on the route at different times; Baghdad was founded in AD 762, long after the trade began in the 100s BCE.',
    lines: [
      {
        type: 'route', color: 'gold', style: 'dashed', arrow: false, caption: 'Silk Road route',
        points: [[34.27, 108.95], [40.14, 94.66], [39.47, 75.99], [39.65, 66.96], [37.66, 62.19], [33.31, 44.37], [36.2, 36.16]],
      },
    ],
    // Labels, not numbered markers: on this crop the cities are far enough apart to name on the map (Merv and Samarkand
    // too), so the key is one row and fits clear of the route. A numbered key of eight rows is taller than the room above
    // or below a centred route on a 1280x720 screen.
    labels: [
      ['Chang’an', 34.27, 108.95],
      ['Dunhuang', 40.14, 94.66],
      ['Kashgar', 39.47, 75.99],
      ['Samarkand', 39.65, 66.96],
      ['Merv', 37.66, 62.19],
      ['Baghdad', 33.31, 44.37],
      ['Antioch', 36.2, 36.16],
    ],
  },
  {
    name: 'River Valley Civilizations',
    page: 'widescreen',
    preset: 'asia', style: 'land', borders: false,
    blurb: 'Mesopotamia, Egypt, the Indus Valley and Shang China, each labelled on its river with an approximate start date.',
    note: 'Today’s countries are shaded, hatched, to show where each civilization grew up: Iraq, Egypt, Pakistan and China. Each civilization covered only the land along its river, not the whole country, and two reached past today’s borders: Mesopotamia into Syria, Turkey and Iran, and the Indus Valley civilization into northwest India and Afghanistan. The key names the rivers; the Huang He is the Yellow River. The rivers themselves are not drawn: this map’s data has coastlines and borders but no rivers. The dates are approximate, and historians give different ones.',
    shade: [
      { names: ['Iraq'], color: 'red', pattern: 'hatch', caption: 'Tigris, Euphrates' },
      { names: ['Egypt'], color: 'gold', pattern: 'hatch', caption: 'Nile' },
      { names: ['Pakistan'], color: 'green', pattern: 'hatch', caption: 'Indus' },
      { names: ['China'], color: 'blue', pattern: 'hatch', caption: 'Huang He' },
    ],
    labels: [
      ['Mesopotamia, about 3500 BCE', 33.3, 44.4],
      ['Egypt, about 3100 BCE', 25.7, 32.65],
      ['Indus Valley, about 2600 BCE', 27.33, 68.14],
      ['Shang China, about 1600 BCE', 34.9, 113.65],
    ],
  },
];
