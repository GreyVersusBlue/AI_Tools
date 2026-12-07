/* Timeline Builder — starter timelines (improvement list H05).

   Finished timelines a teacher can open from the "Starter" menu beside the
   built-in American Revolution example (tlb-example.js, which lists these
   through TimelineExample.list() and builds one with buildKey()). Each opens
   as its own saved timeline under 015's existing keys, so nothing here is
   stored until a teacher picks one.

   Content rules, since this is the part that has to be right:

   - Every event is a standard unit event at its conventional date. Where
     historians give a range or the date is only traditional, the year is the
     conventional one and `displayDate` says "about" or "traditional date"
     instead of claiming precision. Negative years are BCE.
   - Descriptions are one or two sentences for a 7th grader, at most 240
     characters, never graphic.
   - A place is set only where it helps the map. An event far from the rest
     (Babylon on the Greece timeline, Kadesh on the Egypt one) carries no
     place, because one distant pin stretches the auto-fitted map and squashes
     the others; the description names the place instead.
   - Every era sits inside the span of its timeline's events (within a
     century), so the shaded band never hangs off an empty end of the axis.
     That rule is why Greece has an eleventh event, Actium in 31 BCE: the
     Hellenistic era runs to 31 BCE and the spec's list stopped at 146 BCE.
   - Coordinates are to two decimals, checked against Wikipedia's coordinates
     for each place by a second model (HISTORY.md, AI-225).

   Part 1 (AI-225) is the five ancient and medieval timelines; the five modern
   ones (Age of Revolutions, US Civil War, Industrial Revolution, Civil Rights
   Movement, World Wars) are part 2.

   Plain global script (window.TimelineStarters), matching the other
   timeline-builder modules. Every build() returns a fresh object: the caller
   edits it at once, and a shared one would let one loaded starter change the
   next. */
(function (global) {
  'use strict';

  var SAND = '#c8b48a';
  var SAGE = '#9cb8a4';
  var LILAC = '#b4a6cc';

  function at(name, lat, lon) { return { name: name, lat: lat, lon: lon }; }

  /** One event in the tool's own format. `yearEnd` is null for a single
   *  moment and a year for a range. */
  function ev(id, yearStart, yearEnd, title, category, displayDate, description, place) {
    return {
      id: id, track: 0, yearStart: yearStart, yearEnd: yearEnd,
      title: title, category: category, displayDate: displayDate,
      description: description, photo: null, place: place || null
    };
  }

  function timeline(name, title, eras, events) {
    return {
      name: name,
      title: title,
      lineStyle: 'solid',
      compactLabels: true,
      scaleMode: 'linear',
      compareWith: null,
      tracks: [{ id: 0, name: 'Track A' }],
      eras: eras.map(function (e, i) {
        return { id: i + 1, label: e[0], yearStart: e[1], yearEnd: e[2], color: e[3] };
      }),
      events: events
    };
  }

  function ancientEgypt() {
    return timeline('Ancient Egypt', 'Ancient Egypt: When and Where', [
      ['Old Kingdom', -2686, -2181, SAND],
      ['Middle Kingdom', -2055, -1650, SAGE],
      ['New Kingdom', -1550, -1069, LILAC]
    ], [
      ev(1, -3100, null, 'Upper and Lower Egypt united', 'Rulers', 'about 3100 BCE',
        'Tradition says a king named Narmer joined Upper and Lower Egypt into one kingdom, with its capital at Memphis.',
        at('Memphis, Egypt', 29.85, 31.25)),
      ev(2, -2560, null, 'Great Pyramid built', 'Monuments', 'about 2560 BCE',
        'Workers built the biggest pyramid for the pharaoh Khufu, a tomb that stayed the tallest human-made structure on Earth for nearly 4,000 years.',
        at('Giza, Egypt', 29.98, 31.13)),
      ev(3, -2055, null, 'Middle Kingdom begins', 'Rulers', 'about 2055 BCE',
        'Mentuhotep II, a ruler from Thebes, reunited Egypt after years of division.',
        at('Thebes (Luxor), Egypt', 25.70, 32.64)),
      ev(4, -1650, null, 'Hyksos rule the north', 'Outside rule', 'about 1650 BCE',
        'The Hyksos, rulers who came from western Asia, took control of northern Egypt and ruled from their capital at Avaris.',
        at('Avaris, Egypt', 30.79, 31.82)),
      ev(5, -1550, null, 'New Kingdom begins', 'War and peace', 'about 1550 BCE',
        'Ahmose I drove the Hyksos out of Egypt and reunited the country under one pharaoh again.',
        null),
      ev(6, -1479, null, 'Hatshepsut begins to rule', 'Rulers', 'about 1479 BCE',
        'Hatshepsut first ruled for her young stepson, Thutmose III, then was crowned pharaoh herself. Her temple at Deir el-Bahri still stands.',
        at('Deir el-Bahri, Egypt', 25.74, 32.61)),
      ev(7, -1353, null, 'Akhenaten and the Aten', 'Religion', 'about 1353 BCE',
        'Pharaoh Akhenaten put the worship of the sun disk, the Aten, above all other gods and built a new capital city at Amarna.',
        at('Amarna, Egypt', 27.65, 30.90)),
      ev(8, -1274, null, 'Battle of Kadesh', 'War and peace', 'about 1274 BCE',
        'Ramses II fought the Hittite army at Kadesh, in what is now Syria. Neither side won clearly, and both claimed victory.',
        null),
      ev(9, -1259, null, 'Peace treaty with the Hittites', 'War and peace', 'about 1259 BCE',
        'Egypt and the Hittites signed a peace treaty. It is one of the oldest peace treaties whose words survive today.',
        null),
      ev(10, -332, null, 'Alexander the Great takes Egypt', 'Outside rule', null,
        'Alexander the Great of Macedonia took Egypt from the Persian Empire. Soon after, he founded the city of Alexandria on the coast.',
        null),
      ev(11, -30, null, 'Egypt becomes a Roman province', 'Outside rule', null,
        'Cleopatra VII, the last ruler of the Ptolemy dynasty, died, and Rome made Egypt one of its provinces.',
        at('Alexandria, Egypt', 31.20, 29.92))
    ]);
  }

  function ancientGreece() {
    return timeline('Ancient Greece', 'Ancient Greece: When and Where', [
      ['Archaic', -800, -480, SAND],
      ['Classical', -480, -323, SAGE],
      ['Hellenistic', -323, -31, LILAC]
    ], [
      ev(1, -776, null, 'First Olympic Games', 'Culture', '776 BCE (traditional date)',
        'By tradition, the first Olympic Games were held at Olympia to honor the god Zeus. The only contest was a short footrace.',
        at('Olympia, Greece', 37.64, 21.63)),
      ev(2, -508, null, 'Democracy begins in Athens', 'Government', 'about 508 BCE',
        'Cleisthenes reorganized Athens so that all male citizens could vote in the assembly. It was the start of Athenian democracy.',
        at('Athens, Greece', 37.98, 23.73)),
      ev(3, -490, null, 'Battle of Marathon', 'War', null,
        'Athenian soldiers beat a much larger Persian army on the plain of Marathon.',
        at('Marathon, Greece', 38.15, 23.96)),
      ev(4, -480, null, 'Thermopylae and Salamis', 'War', null,
        'Spartans and their allies held the pass at Thermopylae for three days before they were surrounded. Weeks later the Greek fleet beat the Persian navy at Salamis.',
        at('Thermopylae, Greece', 38.80, 22.56)),
      ev(5, -447, null, 'Parthenon begun', 'Culture', null,
        'Athens began building the Parthenon, a marble temple to the goddess Athena, on the Acropolis.',
        at('Acropolis, Athens, Greece', 37.97, 23.73)),
      ev(6, -431, -404, 'Peloponnesian War', 'War', '431–404 BCE',
        'Athens and Sparta, each with its allies, fought a long war that ended with Sparta defeating Athens.',
        at('Sparta, Greece', 37.07, 22.43)),
      ev(7, -399, null, 'Trial of Socrates', 'Culture', null,
        'An Athenian jury found the philosopher Socrates guilty of disrespecting the gods and misleading the young, and sentenced him to death.',
        null),
      ev(8, -338, null, 'Battle of Chaeronea', 'War', null,
        'Philip II of Macedonia defeated Athens and Thebes at Chaeronea and took control of most of the Greek city-states.',
        at('Chaeronea, Greece', 38.49, 22.85)),
      ev(9, -323, null, 'Alexander the Great dies', 'Government', null,
        'Alexander, who had conquered an empire from Greece to India, died in Babylon at age 32. His generals split the empire into kingdoms.',
        null),
      ev(10, -146, null, 'Rome takes Greece', 'War', null,
        'Roman armies destroyed the city of Corinth, and Greece came under Roman rule.',
        at('Corinth, Greece', 37.91, 22.88)),
      ev(11, -31, null, 'Battle of Actium', 'War', null,
        'Off the west coast of Greece, Octavian’s fleet defeated Antony and Cleopatra. Rome soon ruled Egypt, the last major kingdom left from Alexander’s empire.',
        at('Actium, Greece', 38.94, 20.76))
    ]);
  }

  function ancientRome() {
    return timeline('Ancient Rome', 'Ancient Rome: When and Where', [
      ['Republic', -509, -27, SAND],
      ['Empire', -27, 476, SAGE]
    ], [
      ev(1, -753, null, 'Founding of Rome', 'Government', '753 BCE (traditional date)',
        'Roman legend says Romulus founded the city of Rome on the Palatine Hill. Archaeologists have found villages there from even earlier.',
        at('Rome, Italy', 41.89, 12.48)),
      ev(2, -509, null, 'The Republic begins', 'Government', '509 BCE (traditional date)',
        'Romans drove out their last king and set up a republic, led by two consuls elected each year and advised by the Senate.',
        null),
      ev(3, -218, null, 'Hannibal crosses the Alps', 'War', null,
        'The Carthaginian general Hannibal led an army, with war elephants, over the Alps to invade Italy.',
        null),
      ev(4, -146, null, 'Carthage destroyed', 'War', null,
        'At the end of the third war between them, Rome destroyed the city of Carthage in North Africa.',
        at('Carthage, Tunisia', 36.85, 10.32)),
      ev(5, -49, null, 'Caesar crosses the Rubicon', 'War', null,
        'Julius Caesar led his army across the Rubicon River into Italy, breaking Roman law and starting a civil war.',
        at('Rubicon River, Italy', 44.10, 12.40)),
      ev(6, -44, null, 'Julius Caesar killed', 'Government', 'March 15, 44 BCE',
        'A group of senators killed Julius Caesar in Rome on the Ides of March, weeks after he was named dictator for life.',
        null),
      ev(7, -27, null, 'Augustus becomes emperor', 'Government', null,
        'The Senate gave Octavian the name Augustus. As Rome’s first emperor, he kept the Republic’s offices but held the real power.',
        null),
      ev(8, 79, null, 'Vesuvius buries Pompeii', 'Disaster', '79 CE',
        'Mount Vesuvius erupted and buried the town of Pompeii in ash. Its ruins show how ordinary Romans lived.',
        at('Pompeii, Italy', 40.75, 14.49)),
      ev(9, 117, null, 'Empire at its largest', 'War', '117 CE',
        'When Emperor Trajan died, the empire was at its largest, stretching from Britain to Mesopotamia.',
        null),
      ev(10, 313, null, 'Edict of Milan', 'Religion', '313 CE',
        'Emperors Constantine and Licinius agreed to let Christians worship openly anywhere in the empire.',
        at('Milan, Italy', 45.46, 9.19)),
      ev(11, 330, null, 'Constantinople dedicated', 'Government', '330 CE',
        'Constantine made the old Greek city of Byzantium a new capital in the east and named it Constantinople.',
        at('Constantinople (Istanbul), Turkey', 41.01, 28.98)),
      ev(12, 476, null, 'Last western emperor removed', 'Government', '476 CE',
        'A Germanic general, Odoacer, removed the young emperor Romulus Augustulus. Historians often date the end of the Western Roman Empire to this year.',
        at('Ravenna, Italy', 44.42, 12.20))
    ]);
  }

  function middleAges() {
    return timeline('Middle Ages in Europe', 'The Middle Ages in Europe: When and Where', [
      ['Early Middle Ages', 476, 1000, SAND],
      ['High Middle Ages', 1000, 1300, SAGE],
      ['Late Middle Ages', 1300, 1500, LILAC]
    ], [
      ev(1, 476, null, 'End of the Western Roman Empire', 'Government', null,
        'Odoacer removed the last emperor in the west, the date historians often use for the end of the Western Roman Empire. Germanic kingdoms took over its lands.',
        at('Ravenna, Italy', 44.42, 12.20)),
      ev(2, 800, null, 'Charlemagne crowned emperor', 'Government', 'December 25, 800',
        'Pope Leo III crowned Charlemagne, king of the Franks, emperor in Rome. His empire covered much of western Europe.',
        at('Rome, Italy', 41.90, 12.45)),
      ev(3, 1066, null, 'Battle of Hastings', 'War', 'October 14, 1066',
        'William, Duke of Normandy, defeated the English king Harold near Hastings and became king of England.',
        at('Battle, England', 50.91, 0.49)),
      ev(4, 1095, null, 'First Crusade called', 'Religion', null,
        'At Clermont in France, Pope Urban II called on Christians to fight to take Jerusalem, starting the First Crusade.',
        at('Clermont, France', 45.78, 3.08)),
      ev(5, 1215, null, 'Magna Carta', 'Government', 'June 1215',
        'English barons forced King John to agree to Magna Carta, a charter saying that even the king had to follow the law.',
        at('Runnymede, England', 51.44, -0.56)),
      ev(6, 1271, null, 'Marco Polo sets out', 'Trade and ideas', null,
        'Marco Polo left Venice with his father and uncle. He spent years in China at the court of Kublai Khan.',
        at('Venice, Italy', 45.44, 12.32)),
      ev(7, 1337, 1453, 'Hundred Years’ War', 'War', '1337–1453',
        'England and France fought, on and off, for more than a century over who should rule France. France won in the end.',
        null),
      ev(8, 1347, null, 'Black Death reaches Europe', 'Disease', null,
        'Ships from the Black Sea brought the plague to Messina in Sicily. Within a few years it had killed an estimated one third to one half of Europe’s people.',
        at('Messina, Italy', 38.19, 15.55)),
      ev(9, 1431, null, 'Joan of Arc executed', 'War', 'May 30, 1431',
        'Joan of Arc, who had led French armies against the English, was executed in Rouen after a church court found her guilty.',
        at('Rouen, France', 49.44, 1.10)),
      ev(10, 1453, null, 'Fall of Constantinople', 'War', 'May 29, 1453',
        'The Ottoman sultan Mehmed II captured Constantinople, ending the Byzantine Empire, the last part of the Roman Empire.',
        at('Constantinople (Istanbul), Turkey', 41.01, 28.98)),
      ev(11, 1455, null, 'Gutenberg Bible printed', 'Trade and ideas', 'about 1455',
        'Johannes Gutenberg printed the Bible with movable metal type in Mainz. Printing let books and ideas spread faster than ever before.',
        at('Mainz, Germany', 50.00, 8.27))
    ]);
  }

  function ageOfExploration() {
    return timeline('Age of Exploration', 'The Age of Exploration: When and Where', [
      ['Age of Exploration', 1415, 1620, SAND]
    ], [
      ev(1, 1415, null, 'Portugal takes Ceuta', 'Conquest', null,
        'Portugal captured Ceuta, a Muslim trading city in North Africa. It began Portugal’s push down the coast of Africa.',
        at('Ceuta, North Africa', 35.89, -5.32)),
      ev(2, 1488, null, 'Dias rounds the Cape', 'Voyages', null,
        'Bartolomeu Dias sailed around the southern tip of Africa, where Khoikhoi herders lived, and showed ships could reach the Indian Ocean.',
        at('Cape of Good Hope, South Africa', -34.36, 18.47)),
      ev(3, 1492, null, 'Columbus reaches the Bahamas', 'Voyages', 'October 12, 1492',
        'Columbus, sailing for Spain, landed in the Bahamas, home of the Lucayan (Taíno) people. He believed he had reached Asia.',
        at('San Salvador Island (probably), Bahamas', 24.05, -74.50)),
      ev(4, 1498, null, 'Da Gama reaches India', 'Voyages', 'May 1498',
        'Vasco da Gama reached Calicut in India, a port where Indian and Arab merchants had traded for centuries, opening a sea route from Europe.',
        at('Calicut (Kozhikode), India', 11.25, 75.78)),
      ev(5, 1513, null, 'Balboa sees the Pacific', 'Voyages', null,
        'Guided by Indigenous people, Vasco Núñez de Balboa crossed Panama and led the first Europeans to see the Pacific Ocean from the Americas.',
        null),
      ev(6, 1519, 1522, 'Magellan’s voyage around the world', 'Voyages', '1519–1522',
        'Magellan’s five ships left Spain to find a western sea route to the Spice Islands. Magellan was killed in the Philippines, but one ship and 18 men made it back in 1522.',
        at('Seville, Spain (the fleet’s home port)', 37.39, -5.99)),
      ev(7, 1521, null, 'Fall of Tenochtitlan', 'Conquest', 'August 13, 1521',
        'Spanish soldiers under Hernán Cortés and thousands of Indigenous allies captured Tenochtitlan, the Aztec capital. Smallpox had already killed many of its people.',
        at('Tenochtitlan (Mexico City), Mexico', 19.43, -99.13)),
      ev(8, 1533, null, 'Spain takes the Inca capital', 'Conquest', null,
        'Francisco Pizarro had the Inca ruler Atahualpa put to death and took Cusco, the Inca capital. War and disease killed many people of the Andes.',
        at('Cusco, Peru', -13.52, -71.97)),
      ev(9, 1607, null, 'Jamestown founded', 'Settlement', null,
        'English colonists built Jamestown in the lands of the Powhatan people. It became the first lasting English colony in North America.',
        at('Jamestown, Virginia', 37.21, -76.78)),
      ev(10, 1608, null, 'Quebec founded', 'Settlement', null,
        'Samuel de Champlain founded Quebec on the St. Lawrence River, where First Nations peoples had long lived and traded.',
        at('Quebec City, Canada', 46.81, -71.21)),
      ev(11, 1620, null, 'Pilgrims land at Plymouth', 'Settlement', null,
        'The Pilgrims settled at Plymouth, in the homeland of the Wampanoag people, many of whom had died in an epidemic a few years before.',
        at('Plymouth, Massachusetts', 41.96, -70.67))
    ]);
  }

  var STARTERS = [
    { key: 'ancientEgypt', title: 'Ancient Egypt', blurb: 'From one kingdom under Narmer to a Roman province, about 3100 to 30 BCE.', build: ancientEgypt },
    { key: 'ancientGreece', title: 'Ancient Greece', blurb: 'The first Olympics to Actium, 776 to 31 BCE.', build: ancientGreece },
    { key: 'ancientRome', title: 'Ancient Rome', blurb: 'The founding legend to the last western emperor, 753 BCE to 476 CE.', build: ancientRome },
    { key: 'middleAges', title: 'Middle Ages in Europe', blurb: 'The fall of Rome in the west to Gutenberg’s Bible, 476 to about 1455.', build: middleAges },
    { key: 'ageOfExploration', title: 'Age of Exploration', blurb: 'Ceuta to Plymouth, 1415 to 1620.', build: ageOfExploration }
  ];

  function list() {
    return STARTERS.map(function (s) { return { key: s.key, title: s.title, blurb: s.blurb }; });
  }

  function build(key) {
    for (var i = 0; i < STARTERS.length; i++) {
      if (STARTERS[i].key === key) return STARTERS[i].build();
    }
    return null;
  }

  global.TimelineStarters = { list: list, build: build };
})(window);
