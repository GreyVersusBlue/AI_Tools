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
   The spec asked for the 2022 revision; this is the 2024 one and the chart says so. */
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
  ];

  var PYRAMIDS = [
    { id: 'usa', name: 'United States, 2020 Census', place: 'United States', year: 2020,
      labels: ['Male', 'Female'],
      male: [9388285, 10288218, 11066169, 11241567, 11265350, 11229510, 11241831, 10857087, 10028183, 9920816, 10176612, 10759761, 10223302, 8634739, 6881732, 4475564, 5007085],
      female: [9011950, 9842205, 10561661, 10794509, 10900849, 11071744, 11291581, 11017857, 10281010, 10224478, 10546900, 11360728, 11064617, 9653988, 7941506, 5479758, 7718129],
      source: 'U.S. Census Bureau, 2020 Census, Demographic and Housing Characteristics, table P12 (sex by age), resident population; the 80 to 84 and 85+ groups added together.' },
    { id: 'japan', name: 'Japan, 2020 estimate', place: 'Japan', year: 2020,
      labels: ['Male', 'Female'],
      male: [2375245, 2696617, 2861008, 3028084, 3093326, 3088320, 3309985, 3696256, 4292400, 5053825, 4390752, 3993436, 3769027, 4076271, 4508752, 3197150, 4273753],
      female: [2254227, 2547921, 2700349, 2860948, 2962838, 2962719, 3187364, 3612251, 4214129, 4952794, 4250935, 3880771, 3744049, 4205305, 4994011, 3857374, 7412350],
      source: 'United Nations, World Population Prospects 2024, medium variant, 2020 estimate; 80+ adds the 80 to 84 group and all older ones.' },
    { id: 'nigeria', name: 'Nigeria, 2020 estimate', place: 'Nigeria', year: 2020,
      labels: ['Male', 'Female'],
      male: [16850028, 15741899, 13878828, 11785061, 9652459, 8058797, 6829644, 5996457, 5061984, 3944847, 3061715, 2387549, 1823445, 1308314, 875577, 525623, 316531],
      female: [16447206, 15328593, 13398886, 11357363, 9308392, 7807842, 6670350, 5865157, 4957561, 3904106, 3072883, 2476478, 1948759, 1439327, 964586, 576240, 373695],
      source: 'United Nations, World Population Prospects 2024, medium variant, 2020 estimate; 80+ adds the 80 to 84 group and all older ones.' }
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
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  root.CpbSamples = {
    AGES: AGES, MONTHS: MONTHS, CLIMOGRAPHS: CLIMOGRAPHS, PYRAMIDS: PYRAMIDS,
    climateText: climateText, pyramidText: pyramidText,
    climograph: function (id) { return find(CLIMOGRAPHS, id); },
    pyramid: function (id) { return find(PYRAMIDS, id); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
