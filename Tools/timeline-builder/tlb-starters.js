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
   - No map badge stands for two different places. Places so close that the
     map print would put them under one badge share one place instead (Thebes
     for Hatshepsut's temple across the river, Athens for the Parthenon, Paris
     twice) or the less useful one carries none (Seville beside Ceuta,
     Menlo Park beside New York, Cap-Haïtien beside Gonaïves, Versailles
     beside Compiègne). The World Wars map is Europe only: a pin in the
     Pacific would stretch it to the whole globe, so Pearl Harbor, Midway,
     Hiroshima and Tokyo Bay are named in their descriptions instead.
     smoke-starters.mjs fails a badge that joins two places.
   - Coordinates are to two decimals, checked against Wikipedia's coordinates
     for each place by a second model (HISTORY.md, AI-225 and AI-255).

   Part 1 (AI-225) is the five ancient and medieval timelines; part 2 (AI-255)
   the five modern ones: Age of Revolutions, US Civil War, Industrial
   Revolution, Civil Rights Movement, World Wars.

   Part 3 (AI-450) is tlb-starters-2.js: starter pack 2 adds timelines
   through register(), loaded right after this file. Keys are never reused and
   the ten above never move.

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
        'Hatshepsut first ruled for her young stepson, Thutmose III, then was crowned pharaoh herself. Her temple at Deir el-Bahri, across the Nile from Thebes, still stands.',
        at('Thebes (Luxor), Egypt', 25.70, 32.64)),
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
        at('Athens, Greece', 37.98, 23.73)),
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
        null),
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

  function ageOfRevolutions() {
    return timeline('Age of Revolutions', 'The Age of Revolutions: When and Where', [
      ['Age of Revolutions', 1775, 1824, SAND]
    ], [
      ev(1, 1775, null, 'Lexington and Concord', 'War', 'April 19, 1775',
        'British soldiers and colonial militia fought at Lexington and Concord in Massachusetts. These first shots began the American Revolution.',
        at('Lexington, Massachusetts', 42.45, -71.23)),
      ev(2, 1776, null, 'Declaration of Independence', 'Independence', 'July 4, 1776',
        'The Continental Congress in Philadelphia adopted the Declaration of Independence. It said people have rights that no government may take away.',
        at('Philadelphia, Pennsylvania', 39.95, -75.17)),
      ev(3, 1783, null, 'Treaty of Paris', 'Independence', 'September 3, 1783',
        'Britain signed a treaty in Paris that recognized the United States as an independent country.',
        null),
      ev(4, 1789, null, 'Storming of the Bastille', 'Rights and government', 'July 14, 1789',
        'Crowds in Paris captured the Bastille, a royal fortress and prison. The French Revolution had begun.',
        at('Paris, France', 48.86, 2.35)),
      ev(5, 1791, null, 'Revolt in Saint-Domingue', 'Uprising', 'August 1791',
        'Enslaved people in the French colony of Saint-Domingue rose up against slavery. It was the start of the Haitian Revolution.',
        null),
      ev(6, 1793, null, 'Louis XVI executed', 'Rights and government', 'January 21, 1793',
        'The French revolutionary government put King Louis XVI on trial and executed him in Paris. France had been a republic since 1792.',
        at('Paris, France', 48.86, 2.35)),
      ev(7, 1799, null, 'Napoleon takes power', 'Rights and government', 'November 1799',
        'The general Napoleon Bonaparte took control of the French government. In 1804 he crowned himself emperor.',
        null),
      ev(8, 1804, null, 'Haiti declares independence', 'Independence', 'January 1, 1804',
        'Jean-Jacques Dessalines declared Haiti independent at Gonaïves. Haiti became the first nation founded after a successful revolt of enslaved people.',
        at('Gonaïves, Haiti', 19.45, -72.69)),
      ev(9, 1810, null, 'Hidalgo’s call for independence', 'Uprising', 'September 16, 1810',
        'Father Miguel Hidalgo called on the people of Dolores to rise against Spanish rule. Mexico celebrates this day as its independence day.',
        at('Dolores Hidalgo, Mexico', 21.16, -100.93)),
      ev(10, 1811, null, 'Venezuela declares independence', 'Independence', 'July 5, 1811',
        'Leaders in Caracas declared Venezuela independent from Spain. Years of war followed before independence was won.',
        at('Caracas, Venezuela', 10.49, -66.88)),
      ev(11, 1824, null, 'Battle of Ayacucho', 'War', 'December 9, 1824',
        'Independence armies defeated Spain’s army at Ayacucho in Peru. The battle effectively ended Spanish rule in South America.',
        at('Ayacucho, Peru', -13.16, -74.22))
    ]);
  }

  function usCivilWar() {
    return timeline('US Civil War', 'The US Civil War and Reconstruction: When and Where', [
      ['Civil War', 1861, 1865, SAND],
      ['Reconstruction', 1865, 1877, SAGE]
    ], [
      ev(1, 1857, null, 'Dred Scott decision', 'Government', 'March 6, 1857',
        'The Supreme Court ruled that Black Americans could not be citizens and that Congress could not ban slavery in the territories.',
        null),
      ev(2, 1860, null, 'Lincoln elected', 'Government', 'November 6, 1860',
        'Abraham Lincoln of Springfield, Illinois, was elected president. He opposed letting slavery spread into the western territories.',
        at('Springfield, Illinois', 39.80, -89.64)),
      ev(3, 1860, null, 'South Carolina secedes', 'Government', 'December 20, 1860',
        'A convention in Charleston voted that South Carolina would leave the United States. Ten more Southern states followed.',
        at('Charleston, South Carolina', 32.78, -79.93)),
      ev(4, 1861, null, 'Fort Sumter fired on', 'Battles', 'April 12, 1861',
        'Confederate cannons fired on Fort Sumter, a U.S. fort in Charleston Harbor. The Civil War had begun.',
        at('Charleston, South Carolina', 32.78, -79.93)),
      ev(5, 1862, null, 'Battle of Antietam', 'Battles', 'September 17, 1862',
        'About 23,000 soldiers were killed, wounded or missing in one day near Sharpsburg, Maryland. Lee’s army had to turn back south.',
        at('Sharpsburg (Antietam), Maryland', 39.47, -77.74)),
      ev(6, 1863, null, 'Emancipation Proclamation', 'Freedom', 'January 1, 1863',
        'Lincoln declared enslaved people in the states fighting the Union to be free. Freedom now became a goal of the war.',
        null),
      ev(7, 1863, null, 'Battle of Gettysburg', 'Battles', 'July 1–3, 1863',
        'The Union army stopped Lee’s invasion of the North at Gettysburg, Pennsylvania. Months later Lincoln gave his Gettysburg Address there.',
        at('Gettysburg, Pennsylvania', 39.83, -77.23)),
      ev(8, 1863, null, 'Vicksburg surrenders', 'Battles', 'July 4, 1863',
        'After a long siege, the Confederate city of Vicksburg surrendered to General Ulysses S. Grant. The Union now controlled the Mississippi River.',
        at('Vicksburg, Mississippi', 32.35, -90.88)),
      ev(9, 1865, null, 'Lee surrenders at Appomattox', 'Battles', 'April 9, 1865',
        'General Robert E. Lee surrendered his army to Grant at Appomattox Court House, Virginia. The war was nearly over.',
        at('Appomattox Court House, Virginia', 37.38, -78.80)),
      ev(10, 1865, null, '13th Amendment ratified', 'Freedom', 'December 6, 1865',
        'The 13th Amendment to the Constitution ended slavery everywhere in the United States.',
        null),
      ev(11, 1868, null, '14th Amendment ratified', 'Freedom', 'July 9, 1868',
        'The 14th Amendment made people born in the United States citizens, including those who had been enslaved, and promised every person the equal protection of the laws.',
        null),
      ev(12, 1877, null, 'Reconstruction ends', 'Government', 'April 1877',
        'After the disputed election of 1876, President Rutherford B. Hayes withdrew the last federal troops from Southern state capitals. Over the next decades, Southern states took away many rights Black citizens had gained.',
        null)
    ]);
  }

  function industrialRevolution() {
    return timeline('Industrial Revolution', 'The Industrial Revolution: When and Where', [
      ['First Industrial Revolution', 1760, 1840, SAND],
      ['Second Industrial Revolution', 1870, 1914, SAGE]
    ], [
      ev(1, 1769, null, 'Watt’s steam engine', 'Machines', null,
        'James Watt patented a steam engine that used far less fuel. Built with Matthew Boulton in Birmingham, his engines powered mines and mills.',
        at('Birmingham, England', 52.48, -1.89)),
      ev(2, 1793, null, 'Whitney’s cotton gin', 'Machines', null,
        'Eli Whitney’s cotton gin cleaned seeds from cotton quickly. Cotton farming spread, and so did the demand for enslaved labor.',
        at('near Savannah, Georgia', 32.10, -81.20)),
      ev(3, 1807, null, 'Fulton’s steamboat', 'Transportation', 'August 1807',
        'Robert Fulton’s steamboat, the Clermont, carried passengers up the Hudson River from New York City to Albany in about 32 hours.',
        at('New York City', 40.71, -74.01)),
      ev(4, 1825, null, 'Erie Canal opens', 'Transportation', 'October 26, 1825',
        'The Erie Canal linked the Hudson River at Albany to Lake Erie at Buffalo, making it far cheaper to ship goods between the East and the West.',
        at('Albany, New York', 42.65, -73.75)),
      ev(5, 1830, null, 'Liverpool and Manchester Railway', 'Transportation', 'September 15, 1830',
        'The first railway between two cities built for steam locomotives alone opened in England, carrying both passengers and goods.',
        null),
      ev(6, 1844, null, 'Morse’s telegraph message', 'Communication', 'May 24, 1844',
        'Samuel Morse sent the message “What hath God wrought” by telegraph from Washington to Baltimore. News could now travel by wire in moments.',
        at('Washington, D.C.', 38.90, -77.04)),
      ev(7, 1856, null, 'Bessemer’s steel process', 'Machines', null,
        'Henry Bessemer found a cheap way to make steel from iron. Steel mills in Sheffield, England, were soon using his method.',
        at('Sheffield, England', 53.38, -1.47)),
      ev(8, 1869, null, 'Transcontinental railroad', 'Transportation', 'May 10, 1869',
        'Railroads from the east and west met at Promontory Summit, Utah. Thousands of Chinese and Irish immigrant workers had built them.',
        at('Promontory Summit, Utah', 41.62, -112.55)),
      ev(9, 1876, null, 'Bell’s telephone patent', 'Communication', 'March 7, 1876',
        'Alexander Graham Bell, working in Boston, received a patent for the telephone. Days later he spoke the first words over it.',
        at('Boston, Massachusetts', 42.36, -71.06)),
      ev(10, 1879, null, 'Edison’s light bulb', 'Machines', null,
        'Thomas Edison’s lab at Menlo Park, New Jersey, made a light bulb that glowed for many hours. Electric light spread to cities.',
        null),
      ev(11, 1908, null, 'Model T', 'Transportation', null,
        'Henry Ford’s company in Detroit began making the Model T. Built on an assembly line from 1913, it was cheap enough for many families.',
        at('Detroit, Michigan', 42.33, -83.05)),
      ev(12, 1911, null, 'Triangle Shirtwaist fire', 'Workers', 'March 25, 1911',
        'A fire at a clothing factory in New York City killed 146 workers, most of them young immigrant women. New safety laws followed.',
        at('New York City', 40.73, -73.99))
    ]);
  }

  function civilRights() {
    return timeline('Civil Rights Movement', 'The Civil Rights Movement: When and Where', [
      ['Civil Rights Movement', 1954, 1968, SAND]
    ], [
      ev(1, 1954, null, 'Brown v. Board of Education', 'Courts and laws', 'May 17, 1954',
        'The Supreme Court ruled that separate public schools for Black and white children were unconstitutional. The case began in Topeka, Kansas.',
        at('Topeka, Kansas', 39.05, -95.68)),
      ev(2, 1955, 1956, 'Montgomery bus boycott', 'Protest', '1955–1956',
        'After Rosa Parks was arrested for not giving up her bus seat, Black residents of Montgomery refused to ride the buses for 381 days.',
        at('Montgomery, Alabama', 32.38, -86.30)),
      ev(3, 1957, null, 'Little Rock Nine', 'Schools', 'September 1957',
        'Nine Black students entered Central High School in Little Rock, Arkansas. Federal soldiers had to protect them from angry crowds.',
        at('Little Rock, Arkansas', 34.75, -92.29)),
      ev(4, 1960, null, 'Greensboro sit-ins', 'Protest', 'February 1, 1960',
        'Four Black college students sat at a whites-only lunch counter in Greensboro, North Carolina, and refused to leave. Sit-ins spread across the South.',
        at('Greensboro, North Carolina', 36.07, -79.79)),
      ev(5, 1961, null, 'Freedom Rides', 'Protest', 'May 1961',
        'Black and white riders traveled together on buses through the South to test laws against segregated bus stations. Mobs attacked them.',
        null),
      ev(6, 1963, null, 'Birmingham campaign', 'Protest', 'April–May 1963',
        'Marches against segregation in Birmingham, Alabama, were met with police dogs and fire hoses. Pictures of the attacks shocked the nation.',
        at('Birmingham, Alabama', 33.52, -86.80)),
      ev(7, 1963, null, 'March on Washington', 'Protest', 'August 28, 1963',
        'More than 200,000 people marched to the Lincoln Memorial for jobs and freedom, where Dr. King gave his “I Have a Dream” speech.',
        at('Washington, D.C.', 38.89, -77.04)),
      ev(8, 1964, null, 'Civil Rights Act', 'Courts and laws', 'July 2, 1964',
        'President Lyndon Johnson signed the Civil Rights Act. It banned segregation in public places and discrimination in hiring.',
        null),
      ev(9, 1965, null, 'Selma to Montgomery marches', 'Voting', 'March 1965',
        'Marchers demanding the right to vote were beaten on the Edmund Pettus Bridge in Selma. Two weeks later thousands marched to Montgomery.',
        at('Selma, Alabama', 32.41, -87.02)),
      ev(10, 1965, null, 'Voting Rights Act', 'Voting', 'August 6, 1965',
        'The Voting Rights Act suspended literacy tests where they had been used to keep Black citizens from voting, and sent federal examiners to sign up voters. A 1970 law suspended them nationwide, and a 1975 law made the ban permanent.',
        null),
      ev(11, 1968, null, 'Dr. King killed', 'Leaders', 'April 4, 1968',
        'Dr. Martin Luther King Jr. was shot and killed in Memphis, Tennessee, where he had come to support striking sanitation workers.',
        at('Memphis, Tennessee', 35.15, -90.05)),
      ev(12, 1968, null, 'Fair Housing Act', 'Courts and laws', 'April 11, 1968',
        'One week after Dr. King’s death, President Johnson signed a law banning discrimination in the sale and rental of housing.',
        null)
    ]);
  }

  function worldWars() {
    return timeline('World Wars', 'The World Wars: When and Where', [
      ['World War I', 1914, 1918, SAND],
      ['World War II', 1939, 1945, SAGE]
    ], [
      ev(1, 1914, null, 'Archduke Franz Ferdinand killed', 'Outbreak', 'June 28, 1914',
        'A Bosnian Serb student shot the heir to Austria-Hungary’s throne in Sarajevo. Within weeks the great powers of Europe were at war.',
        at('Sarajevo, Bosnia', 43.86, 18.42)),
      ev(2, 1915, null, 'Lusitania sunk', 'Civilians', 'May 7, 1915',
        'A German submarine sank the British passenger ship Lusitania off the coast of Ireland. Almost 1,200 people died, 128 of them Americans.',
        at('off the coast of Ireland', 51.41, -8.55)),
      ev(3, 1917, null, 'United States enters the war', 'United States', 'April 6, 1917',
        'After German submarines sank American ships, Congress declared war on Germany. American troops reached France that summer.',
        null),
      ev(4, 1918, null, 'Armistice', 'Peace and surrender', 'November 11, 1918',
        'Germany signed an armistice in a railway car near Compiègne, France, and the fighting stopped at 11 a.m.',
        at('Compiègne, France', 49.42, 2.83)),
      ev(5, 1919, null, 'Treaty of Versailles', 'Peace and surrender', 'June 28, 1919',
        'The peace treaty signed at Versailles blamed Germany for the war, took away land and made it pay for the damage.',
        null),
      ev(6, 1939, null, 'Germany invades Poland', 'Outbreak', 'September 1, 1939',
        'Nazi Germany invaded Poland, firing some of the first shots at Westerplatte near Danzig (Gdańsk). Two days later Britain and France declared war on Germany.',
        at('Westerplatte, Gdańsk, Poland', 54.41, 18.67)),
      ev(7, 1941, null, 'Pearl Harbor', 'United States', 'December 7, 1941',
        'Japan made a surprise attack on the U.S. Navy base at Pearl Harbor, Hawaii. The next day the United States declared war on Japan.',
        null),
      ev(8, 1942, null, 'Battle of Midway', 'Battles', 'June 4–7, 1942',
        'U.S. Navy planes sank four Japanese aircraft carriers near Midway Island in the Pacific. It was a turning point of the war against Japan.',
        null),
      ev(9, 1944, null, 'D-Day', 'Battles', 'June 6, 1944',
        'American, British, Canadian and other Allied troops landed on the beaches of Normandy, France, and began to free Western Europe.',
        at('Normandy, France', 49.37, -0.87)),
      ev(10, 1945, null, 'Auschwitz liberated', 'Civilians', 'January 27, 1945',
        'Millions of Jews and others had been murdered by the Nazi government. Soviet soldiers freed the survivors at Auschwitz, and American and British troops reached other camps that spring.',
        at('Auschwitz (Oświęcim), Poland', 50.04, 19.18)),
      ev(11, 1945, null, 'Hiroshima and Nagasaki', 'Civilians', 'August 6 and 9, 1945',
        'The United States dropped atomic bombs on the Japanese cities of Hiroshima and Nagasaki. More than 100,000 people were killed.',
        null),
      ev(12, 1945, null, 'Japan surrenders', 'Peace and surrender', 'September 2, 1945',
        'Japan signed its surrender on the battleship USS Missouri in Tokyo Bay. World War II was over.',
        null)
    ]);
  }

  var STARTERS = [
    { key: 'ancientEgypt', title: 'Ancient Egypt', blurb: 'From one kingdom under Narmer to a Roman province, about 3100 to 30 BCE.', build: ancientEgypt },
    { key: 'ancientGreece', title: 'Ancient Greece', blurb: 'The first Olympics to Actium, 776 to 31 BCE.', build: ancientGreece },
    { key: 'ancientRome', title: 'Ancient Rome', blurb: 'The founding legend to the last western emperor, 753 BCE to 476 CE.', build: ancientRome },
    { key: 'middleAges', title: 'Middle Ages in Europe', blurb: 'The fall of Rome in the west to Gutenberg’s Bible, 476 to about 1455.', build: middleAges },
    { key: 'ageOfExploration', title: 'Age of Exploration', blurb: 'Ceuta to Plymouth, 1415 to 1620.', build: ageOfExploration },
    { key: 'ageOfRevolutions', title: 'Age of Revolutions', blurb: 'Lexington to Ayacucho: revolutions in America, France, Haiti and Latin America, 1775 to 1824.', build: ageOfRevolutions },
    { key: 'usCivilWar', title: 'US Civil War', blurb: 'Dred Scott to the end of Reconstruction, 1857 to 1877, with the 13th and 14th Amendments.', build: usCivilWar },
    { key: 'industrialRevolution', title: 'Industrial Revolution', blurb: 'Watt’s steam engine to the Triangle Shirtwaist fire, 1769 to 1911.', build: industrialRevolution },
    { key: 'civilRights', title: 'Civil Rights Movement', blurb: 'Brown v. Board to the Fair Housing Act, 1954 to 1968.', build: civilRights },
    { key: 'worldWars', title: 'World Wars', blurb: 'Sarajevo to Tokyo Bay, 1914 to 1945.', build: worldWars }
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

  /** Adds starters from a later file (tlb-starters-2.js). `items` is a list of
   *  { key, title, blurb, build }, appended after the ten above so the menu
   *  order and every existing key stay as they were. A key already in the
   *  list is skipped, never replaced. Returns how many were added. */
  function register(items) {
    var added = 0;
    (items || []).forEach(function (item) {
      for (var i = 0; i < STARTERS.length; i++) {
        if (STARTERS[i].key === item.key) return;
      }
      STARTERS.push({ key: item.key, title: item.title, blurb: item.blurb, build: item.build });
      added++;
    });
    return added;
  }

  /** The helpers and era colours a second file builds with, so it follows the
   *  same rules and the same shapes. */
  var kit = { ev: ev, at: at, timeline: timeline, SAND: SAND, SAGE: SAGE, LILAC: LILAC };

  global.TimelineStarters = { list: list, build: build, register: register, kit: kit };
})(window);
