/* ccc-data.js — the content of 096 Civilization Comparison Chart (H21, AI-119, 2026-12-03).
 *
 * Six GRAPES categories across fifteen civilizations in two eras: the seven
 * ancient ones the tool shipped with (AI-119, era 'ancient', still the default
 * pick) and pack 2's eight classical and medieval ones (WH22, AI-392, era
 * 'classical-medieval'): 90 cells, each one sentence of 14 to 28 words written
 * at grade 7 (ccc-model.test.mjs counts them). The Egypt and Mesopotamia rows
 * are the spec's own quality bar; every other row was written to match and
 * checked, every date, place and claim, by a second model (HISTORY.md, AI-119
 * and AI-392). The page groups its picker by `era`, in ERAS order.
 *
 * Rules the cells keep: no ranking of one civilization over another, never
 * "primitive" or "advanced", "about" on any date that is disputed or
 * traditional, nothing copied from a textbook. Plain text only: the page puts
 * every cell into the page through textContent.
 *
 * Read in a browser as window.CccData, in Node through vm.
 */
(function (root) {
  'use strict';

  var CATEGORIES = [
    { key: 'geography', label: 'Geography', prompt: 'Where was it? Rivers, land and climate' },
    { key: 'religion', label: 'Religion', prompt: 'What did people believe?' },
    { key: 'achievements', label: 'Achievements', prompt: 'What did they build, make or invent?' },
    { key: 'politics', label: 'Politics', prompt: 'Who ruled, and how?' },
    { key: 'economics', label: 'Economics', prompt: 'How did people make a living and trade?' },
    { key: 'society', label: 'Social structure', prompt: 'How was society organized?' }
  ];

  var CIVILIZATIONS = [
    {
      key: 'sumer',
      era: 'ancient',
      name: 'Mesopotamia (Sumer)',
      dates: 'about 3500 BCE to 539 BCE',
      cells: {
        geography: 'Between the Tigris and Euphrates rivers in what is now Iraq; flat land with unpredictable floods and few natural barriers.',
        religion: 'Many gods; each city-state honored a patron god in a temple tower called a ziggurat.',
        achievements: 'Cuneiform writing, the wheel, the plow, a base-60 number system we still use for time, and, in Babylon, the Code of Hammurabi (about 1754 BCE).',
        politics: 'Independent city-states ruled by kings, later joined into empires such as Akkad and Babylon.',
        economics: 'Irrigated farming of barley and wheat; traders brought in stone, wood and metal the land lacked.',
        society: 'Kings and priests, then merchants and scribes, farmers and enslaved people, many of them war captives or people in debt.'
      }
    },
    {
      key: 'egypt',
      era: 'ancient',
      name: 'Ancient Egypt',
      dates: 'about 3100 BCE to 30 BCE',
      cells: {
        geography: 'Along the Nile in northeast Africa; yearly floods left rich soil, and deserts on both sides protected the kingdom.',
        religion: 'Many gods such as Ra and Osiris; the pharaoh was seen as a god on earth, and belief in an afterlife led to mummies and tombs.',
        achievements: 'The pyramids, hieroglyphic writing, papyrus, a 365-day calendar and skilled medicine for its time.',
        politics: 'A pharaoh ruled as both king and priest, helped by viziers, officials and scribes.',
        economics: 'Farming along the Nile fed the kingdom; Egypt traded grain, gold, papyrus and linen with Nubia and the Mediterranean.',
        society: 'Pharaoh and nobles at the top, then priests and scribes, artisans and merchants, and most people as farmers and laborers.'
      }
    },
    {
      key: 'indus',
      era: 'ancient',
      name: 'Indus Valley',
      dates: 'about 2600 BCE to 1900 BCE',
      cells: {
        geography: 'Along the Indus River and its branches in what is now Pakistan and northwest India; floods left rich soil, and mountains lay to the north and west.',
        religion: 'Little is known for certain because the script cannot be read; the Great Bath at Mohenjo-daro may have been used for ritual washing.',
        achievements: 'Planned cities such as Mohenjo-daro and Harappa had grid streets, brick houses and covered drains; people also used standard weights and a script not yet deciphered.',
        politics: 'No clear palaces or royal tombs have been found, so historians are unsure who ruled; matching city plans and weights may point to shared rules or customs.',
        economics: 'Farmers grew wheat, barley and cotton; traders probably used stone seals to mark goods and traded by sea with Mesopotamia, where Indus seals and beads have been found.',
        society: 'Craftworkers, traders and farmers lived in cities and villages; houses varied in size, but with no readable writing, historians still debate how society was organized.'
      }
    },
    {
      key: 'china',
      era: 'ancient',
      name: 'Shang and Zhou China',
      dates: 'about 1600 BCE to 256 BCE',
      cells: {
        geography: 'Along the Yellow River (Huang He) in northern China; its yellow silt made rich farmland, but its floods could be deadly.',
        religion: 'People honored their ancestors and a high god, later called Heaven; Shang kings asked the ancestors questions by reading cracks in heated oracle bones.',
        achievements: 'Bronze casting for vessels and weapons, the earliest known Chinese writing on oracle bones, silk weaving, and later iron tools under the Zhou.',
        politics: 'Kings ruled through family members and nobles; the Zhou claimed the Mandate of Heaven, the idea that Heaven gives a just ruler the right to rule.',
        economics: 'Most people farmed, mainly millet in the north; artisans made bronze, jade and silk goods, and cowrie shells were valued in trade.',
        society: 'The king and noble families at the top, then officials and warriors, artisans and merchants, with most people as peasant farmers and some enslaved people.'
      }
    },
    {
      key: 'greece',
      era: 'ancient',
      name: 'Ancient Greece',
      dates: 'about 800 BCE to 146 BCE',
      cells: {
        geography: 'Mountains, islands and rocky coasts around the Aegean Sea; mountains kept city-states apart, and little flat farmland pushed Greeks to sail, trade and found colonies.',
        religion: 'Many gods such as Zeus and Athena, who in myths lived on Mount Olympus; cities built temples and held festivals to honor them.',
        achievements: 'Philosophy from thinkers like Socrates and Aristotle, geometry, drama, columned temples such as the Parthenon, and the Olympic Games, traditionally first held in 776 BCE.',
        politics: 'Independent city-states such as Athens and Sparta; Athens began a democracy about 508 BCE in which male citizens voted, while Sparta had two kings.',
        economics: 'Farmers grew olives, grapes and some grain; Greeks traded olive oil, wine and pottery across the Mediterranean and used coins from about 600 BCE.',
        society: 'In Athens only free men with citizen parents could vote; women, foreign residents and enslaved people could not, and in Sparta helots were forced to farm.'
      }
    },
    {
      key: 'rome',
      era: 'ancient',
      name: 'Rome',
      dates: 'about 509 BCE to 476 CE',
      cells: {
        geography: 'On the Italian peninsula, starting from seven hills beside the Tiber River; at its height the empire circled the Mediterranean Sea.',
        religion: 'Many gods such as Jupiter, Juno and Mars, often matched with Greek gods; Christianity spread later and became the official religion in 380 CE.',
        achievements: 'Roads, aqueducts, concrete, arches and domes, a written body of law, and Latin, which grew into Spanish, French, Italian and other languages.',
        politics: 'A republic from about 509 BCE with elected consuls and a Senate, then an empire ruled by emperors after Augustus took power in 27 BCE.',
        economics: 'Farming of grain, olives and grapes on small farms and large estates; roads, sea trade and shared coins linked markets across the empire.',
        society: 'Patricians, the old noble families, and plebeians, the common citizens; many enslaved people worked in homes, mines and fields, and some were later freed.'
      }
    },
    {
      key: 'maya',
      era: 'ancient',
      name: 'Maya',
      dates: 'Classic period, about 250 CE to 900 CE',
      cells: {
        geography: 'Rainforests and highlands of southern Mexico and Central America, including the Yucatán Peninsula; with few rivers in the north, people relied on cenotes (natural wells) and reservoirs.',
        religion: 'Many gods of nature such as the rain god Chaak; priests and kings held ceremonies, offered their own blood and kept the calendar to time rituals.',
        achievements: 'A written script of glyphs, a detailed calendar, mathematics that used a symbol for zero, and stone pyramids and ball courts in cities like Tikal.',
        politics: 'Independent city-states such as Tikal and Calakmul, each ruled by a holy lord, or king, who often fought rival cities for power and captives.',
        economics: 'Farmers grew maize, beans and squash using raised fields and terraces; traders exchanged cacao, jade, salt and obsidian, and cacao beans were sometimes used as money.',
        society: 'Kings and noble families at the top, including priests and scribes, then merchants and artisans, with most people as farmers; war captives were often enslaved or sacrificed.'
      }
    },
    {
      key: 'han',
      era: 'classical-medieval',
      name: 'Han China',
      dates: 'about 206 BCE to 220 CE',
      cells: {
        geography: 'Centered on the Yellow and Yangtze river valleys of China, with deserts, mountains and grassland steppe to the north and west.',
        religion: 'Confucian ideas about family duty and good government guided officials; people honored their ancestors, many followed Daoist ideas, and Buddhism reached China under the later Han.',
        achievements: 'Papermaking, the wheelbarrow, a device that detected distant earthquakes, better iron plows, and the Records of the Grand Historian by Sima Qian.',
        politics: 'An emperor ruled through a large bureaucracy of officials, some chosen by recommendation and tests on Confucian learning rather than by noble birth alone.',
        economics: 'Most people farmed millet, wheat and rice; the government controlled the salt and iron industries, and silk traveled west along the Silk Road trade routes.',
        society: 'The emperor and his family at the top, then scholar-officials and landowners, farmers, artisans, and merchants, whom Confucian thinking ranked low despite their wealth.'
      }
    },
    {
      key: 'gupta',
      era: 'classical-medieval',
      name: 'Maurya and Gupta India',
      dates: 'Maurya about 321 to 185 BCE; Gupta about 320 to 550 CE',
      cells: {
        geography: 'Based on the Ganges River plain of northern India, below the Himalayas; seasonal monsoon rains watered crops, and the Maurya ruled most of the subcontinent.',
        religion: 'Hinduism, Buddhism and Jainism were all practiced; the Maurya emperor Ashoka spread Buddhist teachings, and Gupta kings supported Hindu temples while allowing other faiths.',
        achievements: 'Ashoka’s carved stone pillars; later, under the Gupta, the place-value numerals behind today’s digits, Aryabhata’s astronomy, and the poems and plays traditionally credited to Kalidasa.',
        politics: 'The Maurya built a strong central government with officials, spies and a large army; the Gupta ruled more loosely, letting local kings keep power.',
        economics: 'Farmers grew rice, wheat and cotton; traders sold cotton cloth, spices and gems by land and sea, and roads and coins helped trade grow.',
        society: 'Society was divided into varnas, broad groups of priests, warriors, merchants and laborers, and many smaller birth-based groups called jatis that shaped work and marriage.'
      }
    },
    {
      key: 'byzantium',
      era: 'classical-medieval',
      name: 'Byzantine Empire',
      dates: 'about 330 CE to 1453 CE',
      cells: {
        geography: 'Centered on Constantinople, on the strait between Europe and Asia; at times it held Greece, the Balkans, Anatolia (now Turkey) and lands around the eastern Mediterranean.',
        religion: 'Orthodox Christianity, led by the patriarch of Constantinople; churches were filled with icons, and in 1054 the eastern and western churches split.',
        achievements: 'The Hagia Sophia church with its huge dome, glittering mosaics, and the Code of Justinian, which collected Roman law and shaped later European legal systems.',
        politics: 'An emperor ruled with great power and played a strong role in church affairs, helped by a large bureaucracy, a paid army and skilled diplomats.',
        economics: 'Constantinople sat on trade routes between Europe and Asia; merchants traded silk, spices and grain, and the gold coin called the solidus was trusted widely.',
        society: 'The emperor and court at the top, then nobles, church leaders and officials, merchants and artisans in the cities, and most people as farmers.'
      }
    },
    {
      key: 'abbasid',
      era: 'classical-medieval',
      name: 'Abbasid Caliphate',
      dates: 'about 750 CE to 1258 CE',
      cells: {
        geography: 'Southwest Asia, Persia and parts of North Africa, ruled from Baghdad on the Tigris River; much land was dry, so farming depended on rivers and oases.',
        religion: 'Islam; the caliph was seen as the leader of the Muslim community, and Christians and Jews could keep their faith by paying a special tax.',
        achievements: 'Scholars at Baghdad’s House of Wisdom translated Greek and Persian works, al-Khwarizmi wrote on algebra, and doctors and astronomers made new discoveries.',
        politics: 'A caliph ruled as both political and religious leader from Baghdad; over time, governors and local rulers grew powerful and the caliph’s real control shrank.',
        economics: 'Merchants traded across a huge area by caravan and ship, carrying spices, textiles and paper; farmers used irrigation, and letters of credit, like early checks, moved money.',
        society: 'The caliph and court at the top, then officials, scholars and merchants, artisans and farmers; non-Muslims paid a tax, and enslaved people served in homes and armies.'
      }
    },
    {
      key: 'mali',
      era: 'classical-medieval',
      name: 'Mali Empire',
      dates: 'about 1235 CE to 1600 CE',
      cells: {
        geography: 'On the savanna grasslands of West Africa along the upper Niger River, with the Sahara Desert to the north and forests to the south.',
        religion: 'Rulers and many traders practiced Islam, and Mansa Musa built mosques, while many farmers kept local beliefs that honored spirits and ancestors.',
        achievements: 'Timbuktu became a center of Islamic learning, the Djinguereber Mosque was built of mud brick, and griots kept history alive in spoken epics.',
        politics: 'A king called the mansa ruled through governors and local chiefs; Sundiata founded the empire, and Mansa Musa expanded it in the 1300s.',
        economics: 'Mali grew rich by controlling the trade of gold from the south and salt from the Sahara; camel caravans carried goods across the desert.',
        society: 'The mansa and nobles at the top, then Muslim scholars, traders and soldiers, farmers and herders, skilled hereditary groups such as blacksmiths and griots, and enslaved people.'
      }
    },
    {
      key: 'aztec',
      era: 'classical-medieval',
      name: 'Aztec Empire',
      dates: 'about 1428 CE to 1521 CE',
      cells: {
        geography: 'In the Valley of Mexico, a high basin in central Mexico; the capital, Tenochtitlan, stood on an island in Lake Texcoco, linked to shore by causeways.',
        religion: 'Many gods, such as the sun and war god Huitzilopochtli; priests held ceremonies at the Great Temple and offered human sacrifices they believed kept the sun moving.',
        achievements: 'Chinampas, raised garden plots built in the shallow lake, a planned capital with temples and aqueducts, a detailed calendar, and picture-writing in folded books called codices.',
        politics: 'An emperor, the huey tlatoani, ruled from Tenochtitlan; conquered city-states kept their own rulers but had to send tribute such as food, cloth and feathers.',
        economics: 'Farmers grew maize, beans and squash on chinampas and terraces; huge markets like Tlatelolco traded goods, and cacao beans and cotton cloth served as money.',
        society: 'The emperor and nobles at the top, then priests and warriors, merchants called pochteca, artisans, commoner farmers, and enslaved people at the bottom.'
      }
    },
    {
      key: 'inca',
      era: 'classical-medieval',
      name: 'Inca Empire',
      dates: 'about 1438 CE to 1533 CE',
      cells: {
        geography: 'Along the Andes Mountains of western South America, from what is now Ecuador to Chile, across high peaks, dry coastal desert and the edges of rainforest.',
        religion: 'Many gods, especially the sun god Inti; the emperor was believed to descend from the sun, and people honored mountains, ancestors and mummies of past rulers.',
        achievements: 'Tens of thousands of kilometers of roads with rope bridges, stone buildings fitted without mortar such as Machu Picchu, mountain terraces, and quipu, knotted cords for keeping records.',
        politics: 'The Sapa Inca ruled as a god-king from Cusco; the empire was divided into four regions, with officials who counted people and organized labor.',
        economics: 'Farmers grew potatoes, maize and quinoa and herded llamas; with little use of money, people paid taxes in labor, called mita, and state storehouses kept food.',
        society: 'The Sapa Inca and his family at the top, then nobles and officials, local leaders called curacas, and most people as farmers organized into family groups called ayllus.'
      }
    },
    {
      key: 'japan',
      era: 'classical-medieval',
      name: 'Feudal Japan',
      dates: 'about 1185 CE to 1603 CE',
      cells: {
        geography: 'A chain of mountainous islands off East Asia; most people lived on small coastal plains and in river valleys, and the sea gave fish and protection.',
        religion: 'Shinto honored kami, spirits found in nature, places and ancestors, while Buddhism, including Zen, spread widely; many people followed both, alongside Confucian ideas about loyalty.',
        achievements: 'Finely made steel swords, Zen rock gardens, Noh theater, ink painting and the tea ceremony, and large castles with stone walls built in the late 1500s.',
        politics: 'The emperor reigned but had little power; a military leader called the shogun ruled, and daimyo, regional lords, controlled lands defended by samurai warriors.',
        economics: 'Most people farmed rice, often paying part of the harvest to their lord; artisans made swords and pottery, and trade and town markets grew over time.',
        society: 'The emperor and shogun at the top, then daimyo and samurai bound by loyalty to their lords, and below them peasant farmers, artisans and merchants.'
      }
    }
  ];

  /* The picker's groups, in order. Every record's `era` is one of these keys. */
  var ERAS = [
    { key: 'ancient', label: 'Ancient' },
    { key: 'classical-medieval', label: 'Classical and medieval' }
  ];

  root.CccData = { CATEGORIES: CATEGORIES, CIVILIZATIONS: CIVILIZATIONS, ERAS: ERAS };

  /* The question bank's read-only set "096" (WH02, 2026-12-14). A no-op on 096's
     own page, which does not load _shared/question-bank.js. One question per
     cell: "Which civilization?" with the cell as the clue. A cell that names its
     own civilization (its name or key word below) would give the answer away, so
     it is left out; bankLeftOut() lists those. Three society cells are also dropped
     (AI-350, from the AI-341 check): their generic kings, nobles, farmers and
     enslaved people fit several of the seven, so no one answer is right;
     bankDropped() lists them. The set is the seven ancient civilizations only:
     pack 2 (WH22) did not grow it, so 018, 019, 020, 030 and 040, which load
     this file for the set, and any question id a page stored, are unchanged. */
  var AMBIGUOUS = ['sumer-society', 'china-society', 'maya-society'];
  var SELF = {
    sumer: /\b(mesopotamia\w*|sumer\w*)\b/i, egypt: /\begypt\w*/i, indus: /\bindus\b/i,
    china: /\b(china|chinese|shang|zhou)\b/i, greece: /\bgree(ce|k\w*)\b/i, rome: /\brom(e|an\w*)\b/i, maya: /\bmaya\w*/i
  };
  function bankCells() {
    var kept = [], left = [];
    CIVILIZATIONS.forEach(function (c) {
      if (c.era !== 'ancient') return;
      CATEGORIES.forEach(function (cat) {
        if (AMBIGUOUS.indexOf(c.key + '-' + cat.key) >= 0) return;
        var cell = { id: c.key + '-' + cat.key, civ: c.key, cat: cat.key, text: c.cells[cat.key] };
        (SELF[c.key] && SELF[c.key].test(cell.text) ? left : kept).push(cell);
      });
    });
    return { kept: kept, left: left };
  }
  function bankQuestions() {
    var label = {}, name = {};
    CATEGORIES.forEach(function (k) { label[k.key] = k.label; });
    CIVILIZATIONS.forEach(function (c) { name[c.key] = c.name; });
    return bankCells().kept.map(function (c) {
      return { id: c.id, prompt: 'Which civilization? (' + label[c.cat] + ') ' + c.text, answer: name[c.civ], unit: label[c.cat] };
    });
  }
  root.CccData.bankQuestions = bankQuestions;
  root.CccData.bankDropped = function () { return AMBIGUOUS.slice(); };
  root.CccData.bankLeftOut = function () { return bankCells().left.map(function (c) { return c.id; }); };

  if (root.QuestionBank && root.QuestionBank.registerSet) {
    root.QuestionBank.registerSet({
      id: '096', title: 'Civilizations (096)', source: '096 Civilization Comparison Chart',
      note: 'Which of seven ancient civilizations a GRAPES clue describes. Clues that name the civilization, or that fit several of them, are left out.',
      questions: bankQuestions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
