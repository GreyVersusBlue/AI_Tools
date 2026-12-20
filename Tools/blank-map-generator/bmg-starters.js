// bmg-starters.js — the Blank Map Generator's starter projects (P15; four historical ones since H03, four more time-slice ones since WH07). Pure data.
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

// WH07 (AI-442): four more dated starters. Each is a cumulative time line on TODAY'S borders: a slice shows what is
// already in one colour (blue) and what changed since the last slice in a second (gold), a pair that stays apart in
// greyscale, and neither colour means a verdict. The lists below are the only place a date is written.
const OLD = { color: 'blue', pattern: 'solid' };
const NEW = { color: 'gold', pattern: 'solid' };

// US statehood: states admitted in each stretch of years, by the end of the slice's year. Maine (1820) and West
// Virginia (1863) are in THIRTEEN already, so they are not listed again.
const US_ADMITTED = [
  [1800, 'Joined 1791–1800', ['Vermont', 'Kentucky', 'Tennessee']],
  [1820, 'Joined 1801–20', ['Ohio', 'Louisiana', 'Indiana', 'Mississippi', 'Illinois', 'Alabama']],
  [1840, 'Joined 1821–40', ['Missouri', 'Arkansas', 'Michigan']],
  [1850, 'Joined 1841–50', ['Florida', 'Texas', 'Iowa', 'Wisconsin', 'California']],
  [1860, 'Joined 1851–60', ['Minnesota', 'Oregon']],
  [1870, 'Joined 1861–70', ['Kansas', 'Nevada', 'Nebraska']],
  [1880, 'Joined 1871–80', ['Colorado']],
  [1890, 'Joined 1881–90', ['North Dakota', 'South Dakota', 'Montana', 'Washington', 'Idaho', 'Wyoming']],
  [1900, 'Joined 1891–1900', ['Utah']],
  [1912, 'Joined 1901–12', ['Oklahoma', 'New Mexico', 'Arizona']],
  [1959, 'Joined 1913–59', ['Alaska', 'Hawaii']],
];
// The count in each slice's name: states in the Union at the end of that year.
const US_COUNTS = { 1790: 13, 1800: 16, 1820: 23, 1840: 26, 1850: 31, 1860: 33, 1870: 37, 1880: 38, 1890: 44, 1900: 45, 1912: 48, 1959: 50 };
function usStatehoodSlices() {
  const slices = [{
    name: '1790: 13 states', year: 1790,
    shade: [{ names: THIRTEEN, ...OLD, caption: 'The 13 states' }],
  }];
  let have = [...THIRTEEN];
  for (const [year, caption, names] of US_ADMITTED) {
    slices.push({
      name: `${year}: ${US_COUNTS[year]} states`, year,
      shade: [{ names: have, ...OLD, caption: 'Earlier states' }, { names, ...NEW, caption }],
    });
    have = [...have, ...names];
  }
  return slices;
}

const CONFEDERACY_FEB = ['South Carolina', 'Mississippi', 'Florida', 'Alabama', 'Georgia', 'Louisiana', 'Texas'];
const CONFEDERACY_JUN = [...CONFEDERACY_FEB, 'Virginia', 'Arkansas', 'North Carolina', 'Tennessee'];
const BORDER_SLAVE = ['Delaware', 'Maryland', 'Kentucky', 'Missouri'];
// The 19 free states of 1861 (Kansas, January 1861, among them), and West Virginia (a slave-holding part of Virginia
// in 1861, shaded with the Union, see the note). Nevada, Nebraska, Colorado and the other territories are unshaded.
const UNION_NORTH = ['Maine', 'New Hampshire', 'Vermont', 'Massachusetts', 'Rhode Island', 'Connecticut', 'New York',
  'New Jersey', 'Pennsylvania', 'Ohio', 'Indiana', 'Illinois', 'Michigan', 'Wisconsin', 'Minnesota', 'Iowa', 'Kansas',
  'California', 'Oregon', 'West Virginia'];
const UPPER_SOUTH = ['Virginia', 'Arkansas', 'North Carolina', 'Tennessee'];

// African independence: the countries of the 110m data that were independent by the end of each slice's year, in
// today's borders. Somaliland is a feature of the data and is shaded with Somalia (it was independent for five days
// in June 1960, then joined it). W. Sahara is disputed and never shaded.
const AFRICA_BY_1950 = ['Egypt', 'Ethiopia', 'Liberia', 'South Africa'];
const AFRICA_NEW = [
  [1960, 'New, 1951–60', ['Libya', 'Sudan', 'Morocco', 'Tunisia', 'Ghana', 'Guinea', 'Cameroon', 'Togo', 'Madagascar',
    'Dem. Rep. Congo', 'Somalia', 'Somaliland', 'Benin', 'Niger', 'Burkina Faso', 'Côte d\'Ivoire', 'Chad', 'Central African Rep.',
    'Congo', 'Gabon', 'Senegal', 'Mali', 'Nigeria', 'Mauritania']],
  [1970, 'New, 1961–70', ['Sierra Leone', 'Tanzania', 'Algeria', 'Burundi', 'Rwanda', 'Uganda', 'Kenya', 'Malawi', 'Zambia',
    'Gambia', 'Botswana', 'Lesotho', 'Eq. Guinea', 'eSwatini']],
  [1980, 'New, 1971–80', ['Guinea-Bissau', 'Mozambique', 'Angola', 'Djibouti', 'Zimbabwe']],
  [1990, 'New, 1981–90', ['Namibia']],
  [2011, 'New, 1991–2011', ['Eritrea', 'S. Sudan']],
];
function africaSlices() {
  const slices = [{
    name: '1950: four independent countries', year: 1950,
    shade: [{ names: AFRICA_BY_1950, ...OLD, caption: 'Independent 1950' }],
  }];
  let have = [...AFRICA_BY_1950];
  for (const [year, caption, names] of AFRICA_NEW) {
    slices.push({
      name: `${year}: independent by year end`, year,
      shade: [{ names: have, ...OLD, caption: 'Earlier countries' }, { names, ...NEW, caption }],
    });
    have = [...have, ...names];
  }
  return slices;
}

// European Union: the members of each year in the 110m data. Malta (2004) is not in it; Cyprus is shaded, N. Cyprus is not.
const EU_SIX = ['Belgium', 'France', 'Germany', 'Italy', 'Luxembourg', 'Netherlands'];
const EU_JOINED = [
  [1973, 'Joined 1973', ['Denmark', 'Ireland', 'United Kingdom']],
  [1981, 'Joined 1981', ['Greece']],
  [1986, 'Joined 1986', ['Spain', 'Portugal']],
  [1995, 'Joined 1995', ['Austria', 'Finland', 'Sweden']],
  [2004, 'Joined 2004', ['Cyprus', 'Czechia', 'Estonia', 'Hungary', 'Latvia', 'Lithuania', 'Poland', 'Slovakia', 'Slovenia']],
  [2007, 'Joined 2007', ['Bulgaria', 'Romania']],
  [2013, 'Joined 2013', ['Croatia']],
];
const EU_NAMES = { 1973: 'nine members', 1981: 'ten members', 1986: 'twelve members', 1995: 'fifteen members',
  2004: 'twenty-five members', 2007: 'twenty-seven members', 2013: 'twenty-eight members' };
function euSlices() {
  const slices = [{
    name: '1957: Treaty of Rome, six members', year: 1957,
    shade: [{ names: EU_SIX, ...OLD, caption: 'The six founders' }],
  }];
  let have = [...EU_SIX];
  for (const [year, caption, names] of EU_JOINED) {
    slices.push({
      name: `${year}: ${EU_NAMES[year]}`, year,
      shade: [{ names: have, ...OLD, caption: 'Already members' }, { names, ...NEW, caption }],
    });
    have = [...have, ...names];
  }
  // 2020: the United Kingdom left on 31 January; it stays unshaded and a label says why.
  slices.push({
    name: '2020: the United Kingdom leaves, twenty-seven members', year: 2020,
    shade: [{ names: have.filter(n => n !== 'United Kingdom'), ...OLD, caption: 'Members' }],
    labels: [['UK left in 2020', 54.0, -2.5]],
  });
  return slices;
}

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
  {
    name: 'US statehood, 1787 to 1959',
    page: 'widescreen',
    preset: 'usa-50', style: 'land', borders: true, keyCorner: 'top-right',
    blurb: 'Twelve time slices from 1790 to 1959 on today’s state borders: the states already in the Union in blue, the states admitted since the last slice in gold.',
    note: 'Today’s state borders, not the borders of the time, and each slice shows the states in the Union at the end of its year. Blue is every state already admitted at the previous slice; gold is the states that joined since, with the years in the key. The 1790 slice is the 13 original states, which ratified the Constitution between December 1787 and May 1790, and Vermont followed in 1791. Kentucky (part of Virginia until 1792) and Tennessee are shown when they were admitted, not when settlers arrived. Maine and West Virginia are blue from the start: Maine was part of Massachusetts until it became a state in 1820, and West Virginia part of Virginia until 1863, so they are shaded with the states they came from and never appear in gold. The District of Columbia and the territories are unshaded. Alaska and Hawaii are shown at their true places.',
    slices: usStatehoodSlices(),
  },
  {
    name: 'The Union and the Confederacy, 1861',
    page: 'widescreen',
    preset: 'usa-48', style: 'land', borders: true,
    blurb: 'Two time slices, February and June 1861, on today’s state borders: the Union, the seceded Confederacy, and the four border slave states that stayed in the Union.',
    note: 'Today’s state borders, not the borders of the time. February 1861: seven states had left the Union, South Carolina first, on 20 December 1860, and Texas on 1 February, and they formed the Confederate States. Virginia, Arkansas, North Carolina and Tennessee had not left yet, so they are still blue; they left between April and June, which makes eleven by the June slice. Delaware, Maryland, Kentucky and Missouri were slave states that stayed in the Union and are hatched. Kansas became a state in January 1861 and is with the Union. West Virginia’s counties broke from Virginia and it became a state in 1863; it is shaded with the Union here. The territories, and the District of Columbia, are unshaded.',
    slices: [
      {
        name: 'February 1861: seven states have left', year: 1861,
        shade: [
          { names: [...UNION_NORTH, ...UPPER_SOUTH], ...OLD, caption: 'Union' },
          { names: CONFEDERACY_FEB, ...NEW, caption: 'Confederacy (7)' },
          { names: BORDER_SLAVE, color: 'blue', pattern: 'hatch', caption: 'Border slave states' },
        ],
      },
      {
        name: 'June 1861: eleven states have left', year: 1861,
        shade: [
          { names: UNION_NORTH, ...OLD, caption: 'Union' },
          { names: CONFEDERACY_JUN, ...NEW, caption: 'Confederacy (11)' },
          { names: BORDER_SLAVE, color: 'blue', pattern: 'hatch', caption: 'Border slave states' },
        ],
      },
    ],
  },
  {
    name: 'African independence, 1950 to 2011',
    page: 'widescreen',
    preset: 'africa', style: 'land', borders: true, keyCorner: 'top-right',
    blurb: 'Six time slices from 1950 to 2011 on today’s borders: the countries already independent in blue, the ones that became independent since the last slice in gold.',
    note: 'Today’s borders, not the borders of the time, and each slice shows the countries independent by the end of its year: blue for those already independent at the slice before, gold (“New”, with the years) for those that became independent since. The 1950 slice has the four that were: Egypt (independent from 1922, though British troops stayed until 1956), Ethiopia, Liberia and South Africa (a self-governing Union from 1910). Libya became independent on 24 December 1951, so it is in the 1960 slice; in 1960 alone, 17 countries became independent. Somaliland is a feature of this map’s data and is shaded with Somalia, which it joined in 1960. Sudan is shaded from 1956 without South Sudan, which was part of it until 2011. Western Sahara is disputed and its status is undecided, so it is never shaded. Five countries are too small for this map’s data and are not shown: Cabo Verde, Comoros, Mauritius, São Tomé and Príncipe, and Seychelles. Dates are those of independence, or of recognition where they differ; Guinea-Bissau declared its independence in 1973 and Portugal recognised it in 1974. Zimbabwe is shown in 1980, when it was recognised; Rhodesia’s white-minority government had declared independence in 1965, and no country recognised it.',
    slices: africaSlices(),
  },
  {
    name: 'Growth of the European Union, 1957 to 2020',
    page: 'widescreen',
    preset: 'europe', style: 'land', borders: true,
    blurb: 'Nine time slices from 1957 to 2020 on today’s borders: the members already in blue, the countries that joined since the last slice in gold, and the United Kingdom leaving in 2020.',
    note: 'Today’s borders, not the borders of the time. The Treaty of Rome of 1957 started the European Economic Community, which began work in 1958; the Maastricht Treaty built the European Union on it in 1993. Germany is shaded from 1957, though only West Germany was a member until the two Germanys united in 1990. Cyprus is shaded; the northern part of the island, N. Cyprus on this map, is not (EU law is suspended there). Malta, which joined in 2004, is too small for this map’s data and is not shown. Greenland, part of Denmark, was in the Community from 1973 until it left in 1985; it is left unshaded. The United Kingdom joined in 1973 and left on 31 January 2020; in the 2020 slice it is unshaded and labelled.',
    slices: euSlices(),
  },
];
