// ecm-data.js — the facts behind 115 Electoral College Map (improvement list H14, AI-171).
//
// Pure data, no DOM and no storage. Held by Tools/electoral-college-map/test/ecm-logic.test.mjs:
// both apportionments total 538, each past result's winners sum to the totals below, and Maine
// and Nebraska follow the two-statewide-plus-one-per-district rule.
//
// Everything here was checked by a second model against the spec (social-studies.md, H14) and
// its own knowledge before it shipped (HISTORY.md, AI-171). Nothing here names a party, and no
// popular-vote number is shipped (not verified, and not what the Electoral College counts).

/* The 50 states and DC. `name` is the `properties.name` in the vendored
   Tools/blank-map-generator/data/us-states-10m.json, exactly. */
export const STATES = Object.freeze([
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'],
  ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'],
  ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'],
  ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'],
  ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'],
  ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'],
  ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
  ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'],
  ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
].map(([abbr, name]) => Object.freeze({ abbr, name })));

/* Electoral votes per state (and DC), by the census that set them. Maine's and Nebraska's
   whole-state numbers are here; units() splits them. */
export const APPORTIONMENTS = Object.freeze({
  2020: Object.freeze({
    label: '2024 and 2028 elections (2020 census)',
    votes: Object.freeze({
      AL: 9, AK: 3, AZ: 11, AR: 6, CA: 54, CO: 10, CT: 7, DE: 3, DC: 3, FL: 30, GA: 16, HI: 4, ID: 4,
      IL: 19, IN: 11, IA: 6, KS: 6, KY: 8, LA: 8, ME: 4, MD: 10, MA: 11, MI: 15, MN: 10, MS: 6, MO: 10,
      MT: 4, NE: 5, NV: 6, NH: 4, NJ: 14, NM: 5, NY: 28, NC: 16, ND: 3, OH: 17, OK: 7, OR: 8, PA: 19,
      RI: 4, SC: 9, SD: 3, TN: 11, TX: 40, UT: 6, VT: 3, VA: 13, WA: 12, WV: 4, WI: 10, WY: 3,
    }),
  }),
  2010: Object.freeze({
    label: '2012, 2016 and 2020 elections (2010 census)',
    votes: Object.freeze({
      CA: 55, TX: 38, NY: 29, FL: 29, IL: 20, PA: 20, OH: 18, GA: 16, MI: 16, NC: 15, NJ: 14, VA: 13,
      WA: 12, AZ: 11, IN: 11, MA: 11, TN: 11, MD: 10, MN: 10, MO: 10, WI: 10, AL: 9, CO: 9, SC: 9,
      KY: 8, LA: 8, CT: 7, OK: 7, OR: 7, AR: 6, IA: 6, KS: 6, MS: 6, NV: 6, UT: 6, NE: 5, NM: 5,
      WV: 5, HI: 4, ID: 4, ME: 4, NH: 4, RI: 4, AK: 3, DC: 3, DE: 3, MT: 3, ND: 3, SD: 3, VT: 3, WY: 3,
    }),
  }),
});

/*
 * Apportionment populations (WH14, AI-487): the numbers the House seats are shared by. Each is the
 * Census Bureau's own APPORTIONMENT POPULATION for a state (the resident population plus the military
 * and federal civilian employees living overseas, and their dependents, counted to their home state),
 * and it leaves out the District of Columbia, which has no voting seat. These are not the resident
 * counts. Typed from the Bureau's tables, not from memory, and checked by the tests in two ways:
 * the total, and the 435 seats the method gives from them.
 *   2020: "Apportionment Results for the 2020 Census", Table 1, Apportionment Population and Number of
 *         Representatives by State: 2020 Census (apportionment-2020-table01.xlsx on www2.census.gov);
 *         total 331,108,434.
 *   2010: "Apportionment Data for the 2010 Census", Table 1, Apportionment Population and Number of
 *         Representatives, by State: 2010 Census (apport2010-table1.xls on www2.census.gov);
 *         total 309,183,463.
 * Both tables' footnotes say the method is Equal Proportions with 435 seats (Title 2, U.S. Code, sections
 * 2a and 2b). A second model checked the typed table against the sources (HISTORY.md, AI-487).
 */
export const APPORTIONMENT_POPULATION = Object.freeze({
  2020: Object.freeze({
       AK: 736081, AL: 5030053, AR: 3013756, AZ: 7158923, CA: 39576757, CO: 5782171, CT: 3608298, DE: 990837,
       FL: 21570527, GA: 10725274, HI: 1460137, IA: 3192406, ID: 1841377, IL: 12822739, IN: 6790280,
       KS: 2940865, KY: 4509342, LA: 4661468, MA: 7033469, MD: 6185278, ME: 1363582, MI: 10084442, MN: 5709752,
       MO: 6160281, MS: 2963914, MT: 1085407, NC: 10453948, ND: 779702, NE: 1963333, NH: 1379089, NJ: 9294493,
       NM: 2120220, NV: 3108462, NY: 20215751, OH: 11808848, OK: 3963516, OR: 4241500, PA: 13011844,
       RI: 1098163, SC: 5124712, SD: 887770, TN: 6916897, TX: 29183290, UT: 3275252, VA: 8654542, VT: 643503,
       WA: 7715946, WI: 5897473, WV: 1795045, WY: 577719,
  }),
  2010: Object.freeze({
       AK: 721523, AL: 4802982, AR: 2926229, AZ: 6412700, CA: 37341989, CO: 5044930, CT: 3581628, DE: 900877,
       FL: 18900773, GA: 9727566, HI: 1366862, IA: 3053787, ID: 1573499, IL: 12864380, IN: 6501582, KS: 2863813,
       KY: 4350606, LA: 4553962, MA: 6559644, MD: 5789929, ME: 1333074, MI: 9911626, MN: 5314879, MO: 6011478,
       MS: 2978240, MT: 994416, NC: 9565781, ND: 675905, NE: 1831825, NH: 1321445, NJ: 8807501, NM: 2067273,
       NV: 2709432, NY: 19421055, OH: 11568495, OK: 3764882, OR: 3848606, PA: 12734905, RI: 1055247,
       SC: 4645975, SD: 819761, TN: 6375431, TX: 25268418, UT: 2770765, VA: 8037736, VT: 630337, WA: 6753369,
       WI: 5698230, WV: 1859815, WY: 568300,
  }),
});

/* The size of the House: 435 is set by a law of Congress (the Permanent Apportionment Act of 1929 kept it), not by the Constitution. */
export const HOUSE_SIZE = 435;
/* The sizes the lab allows. */
export const LAB_MIN = 385;
export const LAB_MAX = 700;

export const DEFAULT_APPORTIONMENT = '2020';
export const TOTAL = 538;
export const TO_WIN = 270;

/* Maine and Nebraska give two votes to the statewide winner and one to the winner of each
   congressional district. The statewide unit keeps the state's abbreviation. */
export const DISTRICTS = Object.freeze({ ME: 2, NE: 3 });
export const STATEWIDE_VOTES = 2;

/* The "small and split" strip: every unit a finger cannot reliably hit on the map. */
export const STRIP = Object.freeze(['DC', 'RI', 'DE', 'CT', 'NJ', 'MD', 'MA', 'VT', 'NH',
  'ME', 'ME-1', 'ME-2', 'NE', 'NE-1', 'NE-2', 'NE-3']);

/*
 * Tile-grid view (WH15, AI-438). LAYOUT, not geography: [abbr, column, row] on a 12 by 8 grid, a
 * standard tile cartogram (Maine top right, Alaska top left, Hawaii bottom left, neighbours roughly
 * next to each other). One equal tile per state and DC, listed row by row (that is the keyboard
 * order). The abbreviations are the same ones STATES holds; electoral votes are never typed here
 * (they come from APPORTIONMENTS through units()). A second model read the adjacency sense only.
 */
export const TILE_COLS = 12;
export const TILE_ROWS = 8;
export const TILES = Object.freeze([
  ['AK', 0, 0], ['ME', 11, 0],
  ['WI', 5, 1], ['MI', 6, 1], ['NY', 9, 1], ['VT', 10, 1], ['NH', 11, 1],
  ['WA', 0, 2], ['ID', 1, 2], ['MT', 2, 2], ['ND', 3, 2], ['MN', 4, 2], ['IL', 5, 2], ['IN', 6, 2], ['OH', 7, 2],
  ['PA', 8, 2], ['NJ', 9, 2], ['CT', 10, 2], ['MA', 11, 2],
  ['OR', 0, 3], ['NV', 1, 3], ['WY', 2, 3], ['SD', 3, 3], ['IA', 4, 3], ['MO', 5, 3], ['KY', 6, 3], ['WV', 7, 3],
  ['MD', 8, 3], ['DC', 9, 3], ['DE', 10, 3], ['RI', 11, 3],
  ['CA', 0, 4], ['UT', 1, 4], ['CO', 2, 4], ['NE', 3, 4], ['KS', 4, 4], ['AR', 5, 4], ['TN', 6, 4], ['VA', 7, 4],
  ['NC', 8, 4], ['SC', 9, 4],
  ['AZ', 1, 5], ['NM', 2, 5], ['OK', 4, 5], ['LA', 5, 5], ['MS', 6, 5], ['AL', 7, 5], ['GA', 8, 5],
  ['TX', 4, 6], ['FL', 8, 6],
  ['HI', 0, 7],
].map(([abbr, col, row]) => Object.freeze({ abbr, col, row })));

/* The Maine and Nebraska districts: smaller tiles (full width, DISTRICT_TILE_H of a cell tall (0.68: 46 map units at a 70 cell); the row
   can be fractional) beside their state's tile: Maine's two to its left, Nebraska's three stacked below it. */
export const DISTRICT_TILE_H = 0.68;
export const DISTRICT_TILES = Object.freeze([
  ['ME-1', 9, 0.16], ['ME-2', 10, 0.16],
  ['NE-1', 3, 5], ['NE-2', 3, 5.7], ['NE-3', 3, 6.4],
].map(([abbr, col, row]) => Object.freeze({ abbr, col, row })));

/*
 * Past results as won on election night: `a` is the winner, `b` the runner-up, `aWins` the
 * units the winner carried (every other unit went to the runner-up). The winner is listed first
 * every year, whoever it was; the page says so. "ME" is Maine's statewide unit only; a district
 * is named when it went to the winner.
 */
export const RESULTS = Object.freeze([
  Object.freeze({
    year: 2024, apportionment: '2020',
    a: 'Donald Trump', b: 'Kamala Harris', aTotal: 312, bTotal: 226,
    bWins: Object.freeze(['CA', 'CO', 'CT', 'DE', 'DC', 'HI', 'IL', 'ME', 'ME-1', 'MD', 'MA', 'MN', 'NE-2',
      'NH', 'NJ', 'NM', 'NY', 'OR', 'RI', 'VT', 'VA', 'WA']),
    note: '',
  }),
  Object.freeze({
    year: 2020, apportionment: '2010',
    a: 'Joe Biden', b: 'Donald Trump', aTotal: 306, bTotal: 232,
    aWins: Object.freeze(['AZ', 'CA', 'CO', 'CT', 'DE', 'DC', 'GA', 'HI', 'IL', 'ME', 'ME-1', 'MD', 'MA', 'MI',
      'MN', 'NE-2', 'NV', 'NH', 'NJ', 'NM', 'NY', 'OR', 'PA', 'RI', 'VT', 'VA', 'WA', 'WI']),
    note: '',
  }),
  Object.freeze({
    year: 2016, apportionment: '2010',
    a: 'Donald Trump', b: 'Hillary Clinton', aTotal: 306, bTotal: 232,
    bWins: Object.freeze(['CA', 'CO', 'CT', 'DE', 'DC', 'HI', 'IL', 'ME', 'ME-1', 'MD', 'MA', 'MN', 'NV', 'NH',
      'NJ', 'NM', 'NY', 'OR', 'RI', 'VT', 'VA', 'WA']),
    note: 'This is the map as won on election night. When the electors voted, seven of them voted for someone else, so the official count was 304 to 227.',
  }),
  Object.freeze({
    year: 2012, apportionment: '2010',
    a: 'Barack Obama', b: 'Mitt Romney', aTotal: 332, bTotal: 206,
    aWins: Object.freeze(['CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'HI', 'IL', 'IA', 'ME', 'ME-1', 'ME-2', 'MD', 'MA',
      'MI', 'MN', 'NV', 'NH', 'NJ', 'NM', 'NY', 'OH', 'OR', 'PA', 'RI', 'VT', 'VA', 'WA', 'WI']),
    note: '',
  }),
]);

/* What the tally says at the line. */
export const MESSAGES = Object.freeze({
  win: '{name} has {n} electoral votes: 270 or more wins.',
  tie: '269 to 269: a tie goes to the House of Representatives, where each state delegation casts one vote.',
  noMajority: 'Every vote is given out and no one has 270: the House of Representatives chooses from the top three, one vote per state delegation.',
});
