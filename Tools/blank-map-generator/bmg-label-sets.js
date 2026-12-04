// bmg-label-sets.js — reusable place lists ("the 13 colonies", "the 50
// states", "the countries of Europe") that can be dropped onto any
// *calibrated* map in one click, instead of retyping the same labels for
// every new map of the same region.
//
// A set is just a name plus a list of [place name, latitude, longitude]
// triples, which is exactly the shape the existing batch-place-from-
// coordinates flow already consumes (see parseCoordLine() in
// 046-blank-map-generator.html) — so placing a set reuses fromLatLon() and the
// same calibration math the lat/long readout, grid, and measuring tool all
// share. Nothing here knows about any particular map image.
//
// The coordinates below are deliberately *approximate label anchors*, not
// survey points: for an area (a state, a country, an ocean) they aim at a
// spot inside it where a label reads well, roughly the visual centroid.
// They are meant to land a label in the right place on a classroom wall
// map, not to locate a point feature. Anything that lands badly on a
// particular map's projection is a normal drag away from where it should
// be, and a teacher can save their corrected version back as a custom set
// (see the workspace's own saved sets in bmg-store.js).

/** Compact [name, lat, lon] triples -> {name, lat, lon} objects, so the data below stays readable at a glance. */
function places(rows) {
  return rows.map(([name, lat, lon]) => ({ name, lat, lon }));
}

export const BUILT_IN_LABEL_SETS = [
  {
    key: "continents-oceans",
    name: "Continents & oceans",
    hint: "The seven continents plus the five oceans — the first world-map labeling activity of most years.",
    places: places([
      ["North America", 45, -100], ["South America", -15, -60], ["Europe", 50, 15],
      ["Africa", 2, 20], ["Asia", 45, 90], ["Australia", -25, 134], ["Antarctica", -78, 20],
      ["Pacific Ocean", 0, -150], ["Atlantic Ocean", 10, -30], ["Indian Ocean", -20, 75],
      ["Arctic Ocean", 80, 0], ["Southern Ocean", -60, 90],
    ]),
  },
  {
    key: "thirteen-colonies",
    name: "The Thirteen Colonies",
    hint: "The original thirteen British colonies, north to south.",
    places: places([
      ["New Hampshire", 43.6, -71.6], ["Massachusetts", 42.3, -71.8], ["Rhode Island", 41.7, -71.5],
      ["Connecticut", 41.6, -72.7], ["New York", 42.9, -75.5], ["New Jersey", 40.2, -74.7],
      ["Pennsylvania", 40.9, -77.6], ["Delaware", 39.0, -75.5], ["Maryland", 39.0, -76.8],
      ["Virginia", 37.5, -78.6], ["North Carolina", 35.6, -79.4], ["South Carolina", 33.9, -80.9],
      ["Georgia", 32.7, -83.4],
    ]),
  },
  {
    key: "us-states",
    name: "The 50 United States",
    hint: "All fifty states. Alaska and Hawaii sit at their true coordinates, so on a map that shows them in inset boxes they will need dragging.",
    places: places([
      ["Alabama", 32.8, -86.8], ["Alaska", 64.0, -152.0], ["Arizona", 34.3, -111.7], ["Arkansas", 34.9, -92.4],
      ["California", 37.2, -119.5], ["Colorado", 39.0, -105.5], ["Connecticut", 41.6, -72.7], ["Delaware", 39.0, -75.5],
      ["Florida", 28.6, -82.4], ["Georgia", 32.7, -83.4], ["Hawaii", 20.3, -156.4], ["Idaho", 44.4, -114.6],
      ["Illinois", 40.0, -89.2], ["Indiana", 39.9, -86.3], ["Iowa", 42.0, -93.5], ["Kansas", 38.5, -98.4],
      ["Kentucky", 37.5, -85.3], ["Louisiana", 31.0, -92.0], ["Maine", 45.4, -69.2], ["Maryland", 39.0, -76.8],
      ["Massachusetts", 42.3, -71.8], ["Michigan", 44.3, -85.4], ["Minnesota", 46.3, -94.3], ["Mississippi", 32.7, -89.7],
      ["Missouri", 38.4, -92.5], ["Montana", 47.0, -109.6], ["Nebraska", 41.5, -99.8], ["Nevada", 39.3, -116.6],
      ["New Hampshire", 43.6, -71.6], ["New Jersey", 40.2, -74.7], ["New Mexico", 34.4, -106.1], ["New York", 42.9, -75.5],
      ["North Carolina", 35.6, -79.4], ["North Dakota", 47.4, -100.5], ["Ohio", 40.3, -82.8], ["Oklahoma", 35.6, -97.5],
      ["Oregon", 43.9, -120.6], ["Pennsylvania", 40.9, -77.6], ["Rhode Island", 41.7, -71.5], ["South Carolina", 33.9, -80.9],
      ["South Dakota", 44.4, -100.2], ["Tennessee", 35.8, -86.4], ["Texas", 31.5, -99.3], ["Utah", 39.3, -111.7],
      ["Vermont", 44.1, -72.7], ["Virginia", 37.5, -78.6], ["Washington", 47.4, -120.5], ["West Virginia", 38.6, -80.6],
      ["Wisconsin", 44.6, -89.7], ["Wyoming", 43.0, -107.5],
    ]),
  },
  {
    key: "europe-countries",
    name: "Countries of Europe",
    hint: "Present-day European countries. Several of the microstates sit almost on top of their neighbours at continent scale.",
    places: places([
      ["Albania", 41.0, 20.0], ["Andorra", 42.5, 1.5], ["Austria", 47.6, 14.1], ["Belarus", 53.7, 28.0],
      ["Belgium", 50.6, 4.6], ["Bosnia and Herzegovina", 44.0, 17.8], ["Bulgaria", 42.7, 25.3], ["Croatia", 45.3, 16.4],
      ["Czech Republic", 49.8, 15.4], ["Denmark", 56.1, 9.5], ["Estonia", 58.7, 25.5], ["Finland", 64.5, 26.5],
      ["France", 46.5, 2.4], ["Germany", 51.1, 10.4], ["Greece", 39.0, 22.5], ["Hungary", 47.1, 19.4],
      ["Iceland", 64.9, -18.6], ["Ireland", 53.2, -8.0], ["Italy", 42.8, 12.6], ["Kosovo", 42.6, 20.9],
      ["Latvia", 56.9, 24.9], ["Lithuania", 55.3, 23.9], ["Luxembourg", 49.8, 6.1], ["Malta", 35.9, 14.4],
      ["Moldova", 47.2, 28.5], ["Montenegro", 42.8, 19.3], ["Netherlands", 52.2, 5.5], ["North Macedonia", 41.6, 21.7],
      ["Norway", 61.0, 9.0], ["Poland", 52.1, 19.4], ["Portugal", 39.6, -8.0], ["Romania", 45.9, 25.0],
      ["Russia", 56.0, 38.0], ["Serbia", 44.2, 20.8], ["Slovakia", 48.7, 19.5], ["Slovenia", 46.1, 14.8],
      ["Spain", 40.2, -3.6], ["Sweden", 62.2, 15.3], ["Switzerland", 46.8, 8.2], ["Ukraine", 48.8, 31.2],
      ["United Kingdom", 54.2, -3.0],
    ]),
  },
  {
    key: "africa-countries",
    name: "Countries of Africa",
    hint: "All present-day African countries, including the island nations.",
    places: places([
      ["Algeria", 28.0, 2.6], ["Angola", -12.3, 17.5], ["Benin", 9.6, 2.3], ["Botswana", -22.2, 23.8],
      ["Burkina Faso", 12.3, -1.6], ["Burundi", -3.4, 29.9], ["Cabo Verde", 16.0, -24.0], ["Cameroon", 5.7, 12.7],
      ["Central African Republic", 6.6, 20.9], ["Chad", 15.4, 18.7], ["Comoros", -11.7, 43.4],
      ["Democratic Republic of the Congo", -2.9, 23.6], ["Republic of the Congo", -0.7, 15.8], ["Djibouti", 11.8, 42.6],
      ["Egypt", 26.8, 30.0], ["Equatorial Guinea", 1.6, 10.5], ["Eritrea", 15.3, 38.9], ["Eswatini", -26.5, 31.5],
      ["Ethiopia", 9.1, 40.0], ["Gabon", -0.6, 11.8], ["Gambia", 13.4, -15.4], ["Ghana", 7.9, -1.0],
      ["Guinea", 10.4, -11.0], ["Guinea-Bissau", 12.0, -15.0], ["Ivory Coast", 7.6, -5.5], ["Kenya", 0.2, 37.9],
      ["Lesotho", -29.6, 28.2], ["Liberia", 6.4, -9.4], ["Libya", 26.3, 17.2], ["Madagascar", -19.4, 46.7],
      ["Malawi", -13.2, 34.3], ["Mali", 17.6, -4.0], ["Mauritania", 20.3, -10.4], ["Mauritius", -20.3, 57.6],
      ["Morocco", 31.8, -6.5], ["Mozambique", -18.2, 35.5], ["Namibia", -22.1, 17.2], ["Niger", 17.6, 8.1],
      ["Nigeria", 9.1, 8.7], ["Rwanda", -1.9, 29.9], ["Sao Tome and Principe", 0.3, 6.6], ["Senegal", 14.5, -14.5],
      ["Seychelles", -4.6, 55.5], ["Sierra Leone", 8.5, -11.8], ["Somalia", 5.2, 46.2], ["South Africa", -29.0, 25.1],
      ["South Sudan", 7.3, 30.3], ["Sudan", 15.6, 30.2], ["Tanzania", -6.4, 34.9], ["Togo", 8.6, 0.8],
      ["Tunisia", 34.1, 9.6], ["Uganda", 1.4, 32.3], ["Zambia", -13.5, 27.9], ["Zimbabwe", -19.0, 29.8],
    ]),
  },
  {
    key: "south-america-countries",
    name: "Countries of South America",
    hint: "The twelve South American countries, plus French Guiana.",
    places: places([
      ["Argentina", -35.5, -65.0], ["Bolivia", -16.7, -64.7], ["Brazil", -10.3, -52.0], ["Chile", -35.0, -71.0],
      ["Colombia", 4.0, -73.0], ["Ecuador", -1.4, -78.5], ["French Guiana", 4.0, -53.0], ["Guyana", 5.0, -58.9],
      ["Paraguay", -23.3, -58.0], ["Peru", -9.5, -75.0], ["Suriname", 4.1, -55.9], ["Uruguay", -32.8, -56.0],
      ["Venezuela", 7.1, -66.0],
    ]),
  },
  {
    key: "world-physical",
    name: "World physical features",
    hint: "Mountain ranges, deserts, rivers and seas that show up on most physical-geography units.",
    places: places([
      ["Rocky Mountains", 44.0, -110.0], ["Appalachian Mountains", 37.5, -81.5], ["Andes Mountains", -20.0, -68.0],
      ["Amazon River", -3.0, -60.0], ["Mississippi River", 35.0, -90.5], ["Nile River", 24.0, 32.9],
      ["Congo River", -1.5, 18.0], ["Sahara Desert", 23.0, 12.0], ["Kalahari Desert", -23.5, 21.5],
      ["Gobi Desert", 43.0, 105.0], ["Himalayas", 29.0, 84.0], ["Ural Mountains", 60.0, 59.0],
      ["Alps", 46.5, 10.0], ["Great Lakes", 45.5, -84.5], ["Mediterranean Sea", 35.5, 18.0],
      ["Caribbean Sea", 15.0, -75.0], ["Red Sea", 20.0, 38.5], ["Persian Gulf", 27.0, 51.0],
      ["Bay of Bengal", 15.0, 88.0], ["Yangtze River", 30.5, 112.0],
    ]),
  },
  // H01 (AI-135): ten more sets, appended. Never reorder or rename a key above or
  // below: a saved project may name one. Each hint names the base map to choose,
  // and a place the 1:110m world data cannot draw (a small island country) is kept
  // anyway: its label still lands at its coordinates, over the sea.
  {
    key: "asia-countries",
    name: "Countries of Asia",
    hint: "Asian countries, for the Asia base map. Bahrain, the Maldives and Singapore are too small for the built-in map data to draw; their labels still go to their coordinates, over the sea (Singapore's on the tip of Malaysia). Borders and names follow the Natural Earth data the base maps are drawn from; some, such as Palestine and Taiwan, are disputed. Turkey's government uses the name Türkiye.",
    places: places([
      ["Afghanistan", 33.9, 67.7], ["Armenia", 40.2, 45.0], ["Azerbaijan", 40.3, 47.7], ["Bahrain", 26.0, 50.55],
      ["Bangladesh", 23.7, 90.3], ["Bhutan", 27.4, 90.4], ["Brunei", 4.5, 114.7], ["Cambodia", 12.6, 104.9],
      ["China", 35.0, 103.0], ["Georgia", 42.2, 43.5], ["India", 22.0, 79.0], ["Indonesia", -1.0, 114.0],
      ["Iran", 32.4, 53.7], ["Iraq", 33.2, 43.7], ["Israel", 31.0, 34.85], ["Japan", 36.2, 138.3],
      ["Jordan", 31.0, 36.6], ["Kazakhstan", 48.0, 67.0], ["Kuwait", 29.3, 47.6], ["Kyrgyzstan", 41.4, 74.8],
      ["Laos", 19.5, 102.5], ["Lebanon", 33.9, 35.9], ["Malaysia", 4.0, 102.0], ["Maldives", 3.2, 73.2],
      ["Mongolia", 46.9, 103.8], ["Myanmar", 21.0, 96.0], ["Nepal", 28.4, 84.1], ["North Korea", 40.3, 127.4],
      ["Oman", 21.0, 57.0], ["Pakistan", 30.0, 69.5], ["Palestine", 31.9, 35.25], ["Philippines", 16.0, 121.0],
      ["Qatar", 25.3, 51.2], ["Saudi Arabia", 24.0, 45.0], ["Singapore", 1.35, 103.82], ["South Korea", 36.4, 127.9],
      ["Sri Lanka", 7.9, 80.7], ["Syria", 35.0, 38.5], ["Taiwan", 23.7, 121.0], ["Tajikistan", 38.9, 71.0],
      ["Thailand", 15.8, 101.0], ["Timor-Leste", -8.8, 125.7], ["Turkey", 39.0, 35.2], ["Turkmenistan", 39.0, 59.5],
      ["United Arab Emirates", 23.4, 54.0], ["Uzbekistan", 41.4, 64.6], ["Vietnam", 21.0, 105.5], ["Yemen", 15.6, 47.5],
    ]),
  },
  {
    key: "north-america-countries",
    name: "Countries of North America",
    hint: "The countries of North America, Central America and the Caribbean, for the North America base map. Antigua and Barbuda, Barbados, Dominica, Grenada, Saint Kitts and Nevis, Saint Lucia, and Saint Vincent and the Grenadines are too small for the built-in map data to draw, so their labels sit over the sea, close together.",
    places: places([
      ["Antigua and Barbuda", 17.08, -61.8], ["Bahamas", 24.5, -78.0], ["Barbados", 13.19, -59.54], ["Belize", 17.2, -88.7],
      ["Canada", 58.0, -100.0], ["Costa Rica", 9.9, -84.1], ["Cuba", 22.0, -79.5], ["Dominica", 15.42, -61.35],
      ["Dominican Republic", 18.8, -70.5], ["El Salvador", 13.75, -88.9], ["Grenada", 12.12, -61.68], ["Guatemala", 15.6, -90.3],
      ["Haiti", 19.0, -72.3], ["Honduras", 14.8, -86.6], ["Jamaica", 18.1, -77.3], ["Mexico", 23.6, -102.5],
      ["Nicaragua", 12.9, -85.0], ["Panama", 8.5, -80.4], ["Saint Kitts and Nevis", 17.3, -62.72], ["Saint Lucia", 13.9, -60.97],
      ["Saint Vincent and the Grenadines", 13.25, -61.2], ["Trinidad and Tobago", 10.45, -61.3], ["United States", 39.5, -98.0],
    ]),
  },
  {
    key: "middle-east-countries",
    name: "Countries of the Middle East",
    hint: "Sixteen countries and six seas and gulfs, for the Middle East base map. Borders and names follow the Natural Earth data the base maps are drawn from; some, such as Palestine's, are disputed. Bahrain is too small for the built-in map data to draw, so its label sits over the Persian Gulf. Turkey's government uses the name Türkiye.",
    places: places([
      ["Bahrain", 26.0, 50.55], ["Egypt", 26.8, 30.0], ["Iran", 32.4, 53.7], ["Iraq", 33.2, 43.7],
      ["Israel", 31.0, 34.85], ["Jordan", 31.0, 36.6], ["Kuwait", 29.3, 47.6], ["Lebanon", 33.9, 35.9],
      ["Oman", 21.0, 57.0], ["Palestine", 31.9, 35.25], ["Qatar", 25.3, 51.2], ["Saudi Arabia", 24.0, 45.0],
      ["Syria", 35.0, 38.5], ["Turkey", 39.0, 35.2], ["United Arab Emirates", 23.4, 54.0], ["Yemen", 15.6, 47.5],
      ["Red Sea", 20.0, 38.5], ["Persian Gulf", 27.0, 51.0], ["Mediterranean Sea", 34.0, 28.5],
      ["Arabian Sea", 16.0, 61.0], ["Gulf of Aden", 12.5, 48.0], ["Black Sea", 43.0, 34.0],
    ]),
  },
  {
    key: "latin-america-caribbean",
    name: "Latin America & the Caribbean",
    hint: "The thirty-three countries of Latin America and the Caribbean, for the Latin America & the Caribbean base map. Antigua and Barbuda, Barbados, Dominica, Grenada, Saint Kitts and Nevis, Saint Lucia, and Saint Vincent and the Grenadines are too small for the built-in map data to draw, so their labels sit over the sea, close together.",
    places: places([
      ["Antigua and Barbuda", 17.08, -61.8], ["Argentina", -35.5, -65.0], ["Bahamas", 24.5, -78.0], ["Barbados", 13.19, -59.54],
      ["Belize", 17.2, -88.7], ["Bolivia", -16.7, -64.7], ["Brazil", -10.3, -52.0], ["Chile", -35.0, -71.0],
      ["Colombia", 4.0, -73.0], ["Costa Rica", 9.9, -84.1], ["Cuba", 22.0, -79.5], ["Dominica", 15.42, -61.35],
      ["Dominican Republic", 18.8, -70.5], ["Ecuador", -1.4, -78.5], ["El Salvador", 13.75, -88.9], ["Grenada", 12.12, -61.68],
      ["Guatemala", 15.6, -90.3], ["Guyana", 5.0, -58.9], ["Haiti", 19.0, -72.3], ["Honduras", 14.8, -86.6],
      ["Jamaica", 18.1, -77.3], ["Mexico", 23.6, -102.5], ["Nicaragua", 12.9, -85.0], ["Panama", 8.5, -80.4],
      ["Paraguay", -23.3, -58.0], ["Peru", -9.5, -75.0], ["Saint Kitts and Nevis", 17.3, -62.72], ["Saint Lucia", 13.9, -60.97],
      ["Saint Vincent and the Grenadines", 13.25, -61.2], ["Suriname", 4.1, -55.9], ["Trinidad and Tobago", 10.45, -61.3], ["Uruguay", -32.8, -56.0],
      ["Venezuela", 7.1, -66.0],
    ]),
  },
  {
    key: "oceania-countries",
    name: "Countries of Oceania",
    hint: "The fourteen countries of Oceania, for the Australia & Oceania base map. That map stops at the equator and at the 180° line, so with \u201cSkip places outside this map\u201d on, six are left off: Kiribati, the Marshall Islands, Micronesia and Palau lie north of it, and Samoa and Tonga east of it (the World map shows all fourteen). Nauru and Tuvalu are too small for the built-in map data to draw, so their labels sit over the sea.",
    places: places([
      ["Australia", -25.0, 134.0], ["Fiji", -17.8, 178.0], ["Kiribati", 1.42, 173.0], ["Marshall Islands", 7.1, 171.2],
      ["Micronesia", 6.9, 158.2], ["Nauru", -0.53, 166.93], ["New Zealand", -42.5, 172.0], ["Palau", 7.5, 134.6],
      ["Papua New Guinea", -6.0, 144.5], ["Samoa", -13.76, -172.1], ["Solomon Islands", -9.6, 160.2], ["Tonga", -21.18, -175.2],
      ["Tuvalu", -8.52, 179.2], ["Vanuatu", -15.4, 166.9],
    ]),
  },
  {
    key: "us-state-capitals",
    name: "US state capitals",
    hint: "The fifty state capitals, one label each at the city, for the United States (all 50 states) base map. Labels give the city only: Springfield is Illinois's, Columbia South Carolina's, Charleston West Virginia's, Jackson Mississippi's and Columbus Ohio's. Juneau and Honolulu sit at their true coordinates.",
    places: places([
      ["Montgomery", 32.38, -86.30], ["Juneau", 58.30, -134.42], ["Phoenix", 33.45, -112.07], ["Little Rock", 34.75, -92.29],
      ["Sacramento", 38.58, -121.49], ["Denver", 39.74, -104.99], ["Hartford", 41.76, -72.69], ["Dover", 39.16, -75.52],
      ["Tallahassee", 30.44, -84.28], ["Atlanta", 33.75, -84.39], ["Honolulu", 21.31, -157.86], ["Boise", 43.62, -116.20],
      ["Springfield", 39.80, -89.65], ["Indianapolis", 39.77, -86.16], ["Des Moines", 41.59, -93.62], ["Topeka", 39.05, -95.68],
      ["Frankfort", 38.20, -84.87], ["Baton Rouge", 30.45, -91.19], ["Augusta", 44.31, -69.78], ["Annapolis", 38.98, -76.49],
      ["Boston", 42.36, -71.06], ["Lansing", 42.73, -84.56], ["Saint Paul", 44.95, -93.09], ["Jackson", 32.30, -90.18],
      ["Jefferson City", 38.58, -92.17], ["Helena", 46.59, -112.04], ["Lincoln", 40.81, -96.70], ["Carson City", 39.16, -119.77],
      ["Concord", 43.21, -71.54], ["Trenton", 40.22, -74.76], ["Santa Fe", 35.69, -105.94], ["Albany", 42.65, -73.76],
      ["Raleigh", 35.78, -78.64], ["Bismarck", 46.81, -100.78], ["Columbus", 39.96, -83.00], ["Oklahoma City", 35.47, -97.52],
      ["Salem", 44.94, -123.04], ["Harrisburg", 40.27, -76.88], ["Providence", 41.82, -71.41], ["Columbia", 34.00, -81.03],
      ["Pierre", 44.37, -100.35], ["Nashville", 36.16, -86.78], ["Austin", 30.27, -97.74], ["Salt Lake City", 40.76, -111.89],
      ["Montpelier", 44.26, -72.58], ["Richmond", 37.54, -77.44], ["Olympia", 47.04, -122.90], ["Charleston", 38.35, -81.63],
      ["Madison", 43.07, -89.40], ["Cheyenne", 41.14, -104.82],
    ]),
  },
  {
    key: "us-census-regions",
    name: "US Census regions",
    hint: "The Census Bureau's four regions, one label inside each, for the United States (lower 48) base map. Delaware, Maryland and Washington, D.C. count as the South; Alaska and Hawaii are in the West, off this map.",
    places: places([
      ["Northeast", 43.0, -74.5], ["Midwest", 42.0, -93.0], ["South", 32.5, -87.0], ["West", 40.0, -112.0],
    ]),
  },
  {
    key: "us-census-divisions",
    name: "US Census divisions",
    hint: "The Census Bureau's nine divisions, one label inside each, for the United States (lower 48) base map. Alaska and Hawaii are in the Pacific division, off this map.",
    places: places([
      ["New England", 44.0, -71.5], ["Middle Atlantic", 41.0, -77.5], ["East North Central", 40.5, -86.5],
      ["West North Central", 42.5, -97.5], ["South Atlantic", 34.0, -81.5], ["East South Central", 34.0, -87.5],
      ["West South Central", 33.0, -96.0], ["Mountain", 42.0, -108.0], ["Pacific", 40.5, -121.0],
    ]),
  },
  {
    key: "us-rivers-lakes",
    name: "US rivers & lakes",
    hint: "Twelve major rivers and ten lakes, for the United States (lower 48) base map. The base map draws no rivers, so each river label sits on a point of its course (nine of them where the river is a state line or the border with Mexico). The five Great Lakes show as open water; the smaller lakes are not cut out of the land, so their labels sit on the lake's spot.",
    places: places([
      ["Mississippi River", 34.0, -91.0], ["Missouri River", 41.5, -96.0], ["Ohio River", 38.05, -86.5], ["Colorado River", 34.0, -114.45],
      ["Columbia River", 45.66, -121.0], ["Rio Grande", 29.5, -101.17], ["Arkansas River", 34.75, -92.27], ["Snake River", 45.0, -116.85],
      ["Hudson River", 41.7, -73.95], ["Potomac River", 39.0, -77.25], ["Tennessee River", 34.6, -87.0], ["Red River", 33.88, -97.0],
      ["Lake Superior", 47.7, -87.5], ["Lake Michigan", 43.5, -87.0], ["Lake Huron", 44.8, -82.4], ["Lake Erie", 42.2, -81.2],
      ["Lake Ontario", 43.7, -77.9], ["Great Salt Lake", 41.1, -112.5], ["Lake Okeechobee", 26.95, -80.83], ["Lake Tahoe", 39.09, -120.03],
      ["Lake Champlain", 44.53, -73.33], ["Lake of the Woods", 49.2, -94.8],
    ]),
  },
  {
    key: "world-rivers-lakes",
    name: "World rivers & lakes",
    hint: "Fifteen great rivers and nine lakes and inland seas, for the World base map. The base map draws no rivers, so each river label sits on a point of its course, often at a city on its banks.",
    places: places([
      ["Nile River", 26.2, 32.7], ["Amazon River", -3.1, -60.0], ["Yangtze River", 30.6, 114.3], ["Ganges River", 25.6, 85.2],
      ["Indus River", 27.7, 68.9], ["Mekong River", 15.1, 105.8], ["Danube River", 47.5, 19.05], ["Rhine River", 50.36, 7.6],
      ["Volga River", 48.7, 44.55], ["Tigris River", 33.3, 44.4], ["Euphrates River", 35.3, 40.15], ["Congo River", 0.5, 25.2],
      ["Niger River", 13.5, 2.1], ["Zambezi River", -17.9, 25.85], ["Murray River", -34.2, 140.7],
      ["Lake Victoria", -1.0, 33.0], ["Lake Baikal", 53.5, 108.0], ["Lake Tanganyika", -6.0, 29.5], ["Lake Titicaca", -15.8, -69.4],
      ["Caspian Sea", 42.0, 50.5], ["Aral Sea", 45.5, 59.5], ["Great Bear Lake", 66.0, -121.0], ["Lake Chad", 13.3, 14.1],
      ["Dead Sea", 31.5, 35.5],
    ]),
  },
];

/** Looks up a built-in set by key. */
export function findBuiltInSet(key) {
  return BUILT_IN_LABEL_SETS.find(s => s.key === key) || null;
}

/** True if `places` is a usable list of {name, lat, lon} — used to validate a custom set before saving or applying it. */
export function isValidPlaceList(list) {
  return Array.isArray(list) && list.length > 0 && list.every(p =>
    p && typeof p.name === "string" && p.name.trim() && Number.isFinite(p.lat) && Number.isFinite(p.lon));
}
