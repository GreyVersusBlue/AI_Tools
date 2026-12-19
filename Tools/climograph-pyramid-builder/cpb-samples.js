/* cpb-samples.js - the sample data on 129 Climograph & Population Pyramid Builder.
   A plain global script (CpbSamples), pure data and two text builders; no DOM, no storage.

   EVERY NUMBER HERE WAS COPIED FROM A PUBLISHED TABLE, never typed from memory (AI-200, 2026-12-06):
     NOAA NCEI 1991-2020 U.S. Climate Normals, monthly, read from the NCEI Access Data Service
       (dataset normals-monthly-1991-2020, MLY-TAVG-NORMAL in degrees F, MLY-PRCP-NORMAL in inches)
       for USW00023183 (Phoenix Sky Harbor Intl AP), USW00024233 (Seattle-Tacoma Intl AP) and
       USW00012839 (Miami Intl AP). Used as published, no rounding.
     Bureau of Meteorology, Sydney (Observatory Hill) 066062, 1991-2020 "Main statistics" table:
       mean maximum and mean minimum temperature and mean rainfall (mm). The BoM table has no
       mean-temperature row, so the temperature here is (mean maximum + mean minimum) / 2, rounded
       half up to 0.1 C. That is how NOAA's own daily mean is made too. Said on the chart.
     Mumbai (Santacruz) 1991-2020: rainfall (mm) is the India Meteorological Department's normals;
       mean temperature is the Tokyo Climate Center's 1991-2020 normals for WMO station 43003. Both
       were read from the table on the Wikipedia "Mumbai" climate box, which cites them; the IMD site
       itself timed out from the build machine. A second model later checked the mean temperatures against the Tokyo Climate Center page for station 43003 and the rainfall against an archived copy of the IMD page (June 2023).
     U.S. Census Bureau, 2020 Census DHC table P12 (sex by age), national, read from the data.census.gov
       API. P12's age bands are not all five years wide, so 15-17 + 18-19 make 15-19, 20 + 21 + 22-24
       make 20-24, 60-61 + 62-64 make 60-64, 65-66 + 67-69 make 65-69 and 80-84 + 85+ make 80+.
     United Nations World Population Prospects, the revision on the UN site on 2026-12-06 is 2024
       (the 2022 revision's file is no longer published there): PopulationByAge5GroupSex, medium variant,
       2020, in thousands, multiplied by 1,000 and rounded to whole people; 80+ adds 80-84 and older.
   The spec asked for the 2022 revision; this is the 2024 one and the chart says so.

   ADDED 2026-12-18 (WH20, AI-437), the same method as the first three NOAA stations: read from the NCEI Access Data
     Service (dataset normals-monthly-1991-2020, MLY-TAVG-NORMAL in degrees F, MLY-PRCP-NORMAL in inches, used as
     published, no rounding) for USW00021504 (Hilo Intl AP, Hawaii), USW00023232 (Sacramento Executive AP, California),
     USW00014922 (Minneapolis/St Paul Intl AP, Minnesota) and USW00027502 (NOAA lists it as Barrow Post Rogers AP,
     Alaska; the town has been called Utqiagvik since 2016). One sample for each main Koppen group the first five lack:
     tropical rainforest (Hilo), Mediterranean (Sacramento), continental (Minneapolis) and tundra (Utqiagvik).
     India 2020: United Nations, World Population Prospects 2024, PopulationByAge5GroupSex, medium variant, 2020,
       read from the UN's WPP2024_PopulationByAge5GroupSex_Medium.csv.gz on 2026-12-18, same method as Japan and
       Nigeria (thousands x 1,000 rounded to whole people; 80+ adds 80-84 and older).
     MODEL pyramid ("model-1"): not a country and not a table. Built from one stated rule: each five-year group is 80% as
       large as the group below it (100,000 people in 0-4 for each sex, then x 0.8 each step, rounded to whole people),
       and 80+ is drawn as the rule's 80-84 value alone (2,815), because in a stage-1 population almost no one lives
       past 85, same for both sexes. It is the textbook stage-1 shape (high births, high deaths), drawn from the rule, so it is
       labelled "model" on the chart. */
(function (root) {
  'use strict';

  var AGES = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49',
    '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80+'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var CLIMOGRAPHS = [
    { id: 'phoenix', name: 'Phoenix, Arizona', place: 'Phoenix, Arizona', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [56.8, 59.9, 66.3, 73.2, 82.0, 91.4, 95.5, 94.4, 89.2, 77.4, 65.1, 55.8],
      precip: [0.87, 0.87, 0.83, 0.22, 0.13, 0.02, 0.91, 0.93, 0.57, 0.56, 0.57, 0.74],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Phoenix Sky Harbor Intl Airport, station USW00023183.' },
    { id: 'seattle', name: 'Seattle, Washington', place: 'Seattle, Washington', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [42.8, 44.0, 47.1, 51.3, 57.5, 62.0, 67.1, 67.4, 62.6, 53.8, 46.5, 42.0],
      precip: [5.78, 3.76, 4.17, 3.18, 1.88, 1.45, 0.6, 0.97, 1.61, 3.91, 6.31, 5.72],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Seattle-Tacoma Intl Airport, station USW00024233.' },
    { id: 'miami', name: 'Miami, Florida', place: 'Miami, Florida', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [68.6, 70.7, 73.1, 76.7, 80.1, 82.8, 84.1, 84.2, 83.0, 80.1, 74.8, 71.2],
      precip: [1.83, 2.15, 2.46, 3.36, 6.32, 10.51, 7.36, 9.58, 10.22, 7.65, 3.53, 2.44],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Miami Intl Airport, station USW00012839.' },
    { id: 'mumbai', name: 'Mumbai, India', place: 'Mumbai, India', tempUnit: 'C', precipUnit: 'mm', hemisphere: 'north',
      temp: [24.6, 25.3, 27.6, 28.8, 30.2, 29.3, 27.9, 27.8, 27.9, 29.0, 28.0, 25.8],
      precip: [0.2, 0.2, 0.1, 0.1, 7.3, 526.3, 919.9, 560.8, 383.5, 91.3, 11.0, 1.6],
      source: 'Mumbai (Santacruz), 1991–2020 normals: rainfall from the India Meteorological Department; mean temperature from the Tokyo Climate Center (WMO station 43003).' },
    { id: 'sydney', name: 'Sydney, Australia', place: 'Sydney, Australia', tempUnit: 'C', precipUnit: 'mm', hemisphere: 'south',
      temp: [23.5, 23.4, 22.1, 19.5, 16.6, 14.2, 13.4, 14.5, 17.0, 18.9, 20.4, 22.1],
      precip: [91.1, 131.5, 117.5, 114.1, 100.8, 142.0, 80.3, 75.1, 63.4, 67.7, 90.6, 73.0],
      source: 'Bureau of Meteorology, Sydney (Observatory Hill), 1991–2020: rainfall as published; temperature is the mean of the published mean maximum and mean minimum.' }
,
    { id: 'hilo', name: 'Hilo, Hawaii', place: 'Hilo, Hawaii', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [71.4, 71.2, 71.9, 72.5, 74.0, 75.2, 76.3, 76.6, 76.5, 75.7, 74.0, 72.2],
      precip: [7.86, 10.22, 12.68, 9.4, 6.99, 7.3, 9.24, 11.3, 8.7, 10.24, 14.39, 12.07],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Hilo Intl Airport, station USW00021504.' },
    { id: 'sacramento', name: 'Sacramento, California', place: 'Sacramento, California', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [47.6, 51.4, 55.4, 59.5, 66.1, 72.2, 75.9, 75.3, 72.5, 64.5, 53.9, 47.3],
      precip: [3.66, 3.49, 2.68, 1.26, 0.75, 0.23, 0.0, 0.04, 0.09, 0.85, 1.66, 3.43],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Sacramento Executive Airport, station USW00023232.' },
    { id: 'minneapolis', name: 'Minneapolis, Minnesota', place: 'Minneapolis, Minnesota', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [16.2, 20.6, 33.3, 47.1, 59.5, 69.7, 74.3, 71.8, 63.5, 49.5, 34.8, 22.0],
      precip: [0.89, 0.87, 1.68, 2.91, 3.91, 4.58, 4.06, 4.34, 3.02, 2.58, 1.61, 1.17],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Minneapolis/St Paul Intl Airport, station USW00014922.' },
    { id: 'utqiagvik', name: 'Utqiaġvik, Alaska', place: 'Utqiaġvik, Alaska', tempUnit: 'F', precipUnit: 'in', hemisphere: 'north',
      temp: [-11.5, -11.9, -10.5, 4.0, 22.7, 36.0, 41.7, 39.8, 33.7, 21.2, 5.7, -6.3],
      precip: [0.14, 0.21, 0.18, 0.18, 0.28, 0.43, 0.98, 1.09, 0.77, 0.54, 0.37, 0.22],
      source: 'NOAA NCEI, 1991–2020 U.S. Climate Normals (monthly mean temperature and precipitation), Utqiaġvik (NOAA name: Barrow Post Rogers Airport), station USW00027502.' }
  ];

  var PYRAMIDS = [
    { id: 'usa', name: 'United States, 2020 Census', place: 'United States', year: 2020, stage: 4,
      labels: ['Male', 'Female'],
      male: [9388285, 10288218, 11066169, 11241567, 11265350, 11229510, 11241831, 10857087, 10028183, 9920816, 10176612, 10759761, 10223302, 8634739, 6881732, 4475564, 5007085],
      female: [9011950, 9842205, 10561661, 10794509, 10900849, 11071744, 11291581, 11017857, 10281010, 10224478, 10546900, 11360728, 11064617, 9653988, 7941506, 5479758, 7718129],
      source: 'U.S. Census Bureau, 2020 Census, Demographic and Housing Characteristics, table P12 (sex by age), resident population; the 80 to 84 and 85+ groups added together.' },
    { id: 'japan', name: 'Japan, 2020 estimate', place: 'Japan', year: 2020, stage: 5,
      labels: ['Male', 'Female'],
      male: [2375245, 2696617, 2861008, 3028084, 3093326, 3088320, 3309985, 3696256, 4292400, 5053825, 4390752, 3993436, 3769027, 4076271, 4508752, 3197150, 4273753],
      female: [2254227, 2547921, 2700349, 2860948, 2962838, 2962719, 3187364, 3612251, 4214129, 4952794, 4250935, 3880771, 3744049, 4205305, 4994011, 3857374, 7412350],
      source: 'United Nations, World Population Prospects 2024, medium variant, 2020 estimate; 80+ adds the 80 to 84 group and all older ones.' },
    { id: 'nigeria', name: 'Nigeria, 2020 estimate', place: 'Nigeria', year: 2020, stage: 2,
      labels: ['Male', 'Female'],
      male: [16850028, 15741899, 13878828, 11785061, 9652459, 8058797, 6829644, 5996457, 5061984, 3944847, 3061715, 2387549, 1823445, 1308314, 875577, 525623, 316531],
      female: [16447206, 15328593, 13398886, 11357363, 9308392, 7807842, 6670350, 5865157, 4957561, 3904106, 3072883, 2476478, 1948759, 1439327, 964586, 576240, 373695],
      source: 'United Nations, World Population Prospects 2024, medium variant, 2020 estimate; 80+ adds the 80 to 84 group and all older ones.' },
    { id: 'india', name: 'India, 2020 estimate', place: 'India', year: 2020, stage: 3,
      labels: ['Male', 'Female'],
      male: [61733760, 64602110, 66713773, 68749855, 66502014, 63185626, 59595633, 53887018, 46734880, 40676622, 34948448, 29842077, 24391303, 18414252, 11412174, 6763527, 6022397],
      female: [56846872, 58963120, 60665244, 62395896, 60243688, 57840211, 54935787, 49741493, 43638105, 38698224, 33728260, 29100528, 24253235, 18896130, 12455934, 8005257, 8034245],
      source: 'United Nations, World Population Prospects 2024, medium variant, 2020 estimate; 80+ adds the 80 to 84 group and all older ones.' },
    { id: 'model-1', name: 'Stage 1 model (not a country)', place: 'Model, not a country', year: 0, stage: 1, model: true,
      labels: ['Male', 'Female'],
      male: [100000, 80000, 64000, 51200, 40960, 32768, 26214, 20972, 16777, 13422, 10737, 8590, 6872, 5498, 4398, 3518, 2815],
      female: [100000, 80000, 64000, 51200, 40960, 32768, 26214, 20972, 16777, 13422, 10737, 8590, 6872, 5498, 4398, 3518, 2815],
      source: 'A model, not a country and not a table: each five-year group is 80% as large as the group below it, starting from 100,000 in 0-4 for each sex; 80+ is the 80-84 value of the rule (almost no one lives past 85 in stage 1).' }
  ];

  /* the text the paste box holds for a sample (tab separated, as a spreadsheet copies) */
  function climateText(s) {
    var lines = ['Month\tTemperature\tPrecipitation'];
    for (var i = 0; i < 12; i++) lines.push(MONTHS[i] + '\t' + s.temp[i] + '\t' + s.precip[i]);
    return lines.join('\n');
  }
  function pyramidText(s) {
    var lines = ['Age group\t' + s.labels[0] + '\t' + s.labels[1]];
    for (var i = 0; i < AGES.length; i++) lines.push(AGES[i] + '\t' + s.male[i] + '\t' + s.female[i]);
    return lines.join('\n');
  }
  /* the demographic-transition stages, said with "about": countries move between stages and no country is exactly one */
  var STAGES = [
    { n: 1, label: 'Stage 1: high birth rate, high death rate' },
    { n: 2, label: 'Stage 2: death rate falling, birth rate still high' },
    { n: 3, label: 'Stage 3: birth rate falling' },
    { n: 4, label: 'Stage 4: low birth rate, low death rate' },
    { n: 5, label: 'Stage 5: very low birth rate, older population' }
  ];
  function stageNote(p) {
    if (!p || !p.stage) return '';
    var st = STAGES[p.stage - 1];
    return p.model ? 'Stage 1 (a model, not a country): ' + st.label.replace(/^Stage 1: /, '') + '.'
      : 'About stage ' + p.stage + ' of the demographic transition (' + st.label.replace(/^Stage \d: /, '') + '). Countries move between stages, and no country fits one exactly.';
  }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  root.CpbSamples = {
    AGES: AGES, MONTHS: MONTHS, CLIMOGRAPHS: CLIMOGRAPHS, PYRAMIDS: PYRAMIDS,
    STAGES: STAGES, stageNote: stageNote,
    climateText: climateText, pyramidText: pyramidText,
    climograph: function (id) { return find(CLIMOGRAPHS, id); },
    pyramid: function (id) { return find(PYRAMIDS, id); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
