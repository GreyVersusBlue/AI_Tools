/* qb-ss-world-history.js — the question bank's read-only seed set "ss-world":
   60 world history questions for the social studies classroom (wishlist
   2026-12-13 WH01, set 4 of 4, AI-406). `window.SsBankWorldHistory`. Pure
   data; nothing here touches storage or the page.

   No tool owns these questions: they exist only as a seed set. 030 Review Game
   Board, 018 QR Scavenger Hunt, 019 Escape Room, 020 Bracket Tournament and 040
   Vocabulary Flashcards load this file after qb-ss-us-history.js, and on those
   pages a teacher plays from the set or copies single questions into their own
   bank (QuestionBank.registerSet; nothing is stored). On a page without
   _shared/question-bank.js it only publishes SsBankWorldHistory.

     SsBankWorldHistory.SET_ID      'ss-world'  (ids become 'seed:ss-world:wh01' ...)
     SsBankWorldHistory.UNITS       the eight units, in order, with their sizes
     SsBankWorldHistory.BANDS       ['Grades 6-8', 'Grades 9-12'] (decision A1)
     SsBankWorldHistory.rows()      copies of the rows [id, unit, band, prompt, answer]
     SsBankWorldHistory.questions() the rows as bank questions
                                    { id, prompt, answer, unit, tags: [band] }
     SsBankWorldHistory.registered  what registerSet returned, or null

   THE RULES THE ROWS KEEP (Tools/question-bank/test/ss-sets.test.mjs holds
   the ones a script can see): an answer is a word or a short phrase and is
   right for its own prompt only, so the boards can draw the other answers as
   wrong choices; no prompt names another row's answer, in this set or in the
   Civics, Economics and US History sets, and none of theirs names one of
   these; no row repeats one of 062 Geography Bee's civics and economics
   questions (bi200-bi259) or a Civics, Economics or US History row in
   substance: Magna Carta and John Locke belong to Civics, and the world wars
   and the Cold War are asked here only from outside the United States (the
   start of World War I, the Holocaust, the United Nations); religions are
   described as their followers hold them ("Muslims believe"), and conquest,
   colonial rule, slavery and genocide are stated plainly and accurately,
   without graphic detail and without judgment words; dates are exact where
   the record is, and given as "about" where scholars give a range; no living
   officeholder is named. About 80% of the rows are tagged "Grades 6-8", the
   rest "Grades 9-12".

   Sources: the standard content of middle and high school world history (the
   C3 Framework's history strand, state 6th, 7th and 10th grade world history
   standards and the AP World History course outline), the British Museum,
   the Metropolitan Museum of Art's Heilbrunn Timeline of Art History, UNESCO
   World Heritage descriptions of the sites named, the United States Holocaust
   Memorial Museum and the United Nations. Every prompt and answer was read
   against those by a second model before this shipped (HISTORY.md, AI-406).

   Plain global script; the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var SET_ID = 'ss-world';
  var G68 = 'Grades 6-8', G912 = 'Grades 9-12';
  var BANDS = [G68, G912];

  var UNITS = [
    { name: 'Ancient river valleys', count: 8 },
    { name: 'Greece and Rome', count: 8 },
    { name: 'Classical Asia (China, India)', count: 8 },
    { name: 'Islamic world and Africa (Mali, Ghana, Songhai)', count: 8 },
    { name: 'Medieval Europe and Byzantium', count: 6 },
    { name: 'Americas (Maya, Aztec, Inca)', count: 6 },
    { name: 'Renaissance, Reformation, Exploration', count: 8 },
    { name: 'Revolutions to today', count: 8 }
  ];
  var U1 = 'Ancient river valleys', U2 = 'Greece and Rome', U3 = 'Classical Asia (China, India)',
    U4 = 'Islamic world and Africa (Mali, Ghana, Songhai)', U5 = 'Medieval Europe and Byzantium',
    U6 = 'Americas (Maya, Aztec, Inca)', U7 = 'Renaissance, Reformation, Exploration',
    U8 = 'Revolutions to today';

  /* [id, unit, band, prompt, answer]. Ids are never reused or renumbered. */
  var ROWS = [
    // ---- Ancient river valleys (8) ----
    ['wh01', U1, G68, 'Which river’s yearly floods left rich black soil along its banks, making farming possible in ancient Egypt?', 'The Nile River'],
    ['wh02', U1, G68, 'Mesopotamia, whose name means “land between the rivers,” lay between which two rivers?', 'The Tigris and Euphrates'],
    ['wh03', U1, G68, 'What writing system of wedge-shaped marks, pressed into wet clay with a cut reed, did the Sumerians develop?', 'Cuneiform'],
    ['wh04', U1, G68, 'Which king of Babylon, who ruled in the 1700s BCE, had a code of about 282 laws carved on a stone pillar?', 'Hammurabi'],
    ['wh05', U1, G68, 'What writing system of picture signs did the ancient Egyptians carve on temples and tombs?', 'Hieroglyphs (hieroglyphics)'],
    ['wh06', U1, G68, 'What were the huge stepped temple towers at the center of Sumerian cities called?', 'Ziggurats'],
    ['wh07', U1, G68, 'Which ancient civilization built planned cities such as Mohenjo-daro and Harappa, with brick houses and covered drains, in what is now Pakistan and northwest India?', 'The Indus Valley civilization'],
    ['wh08', U1, G912, 'Which early Chinese dynasty, in the Yellow River valley, left the earliest known large body of Chinese writing, carved on oracle bones?', 'The Shang dynasty'],

    // ---- Greece and Rome (8) ----
    ['wh09', U2, G68, 'Which Greek city-state, where adult male citizens voted on laws in an assembly, is often called the birthplace of democracy?', 'Athens'],
    ['wh10', U2, G68, 'Which Greek city-state was organized for war, taking boys from their families at about age seven to train as soldiers?', 'Sparta'],
    ['wh11', U2, G68, 'Which Greek philosopher taught by questioning his students, and was sentenced to death in 399 BCE?', 'Socrates'],
    ['wh12', U2, G68, 'Which king of Macedonia built an empire from Greece to Egypt and into northwest India before he died in 323 BCE?', 'Alexander the Great'],
    ['wh13', U2, G912, 'In ancient Rome, before the emperors, what were the two officials elected each year to lead the government and the army called?', 'Consuls'],
    ['wh14', U2, G68, 'Which Roman general was named dictator for life and then assassinated on the Ides of March, 44 BCE?', 'Julius Caesar'],
    ['wh15', U2, G68, 'Who became the first Roman emperor in 27 BCE, beginning about 200 years of the Pax Romana?', 'Augustus (Octavian)'],
    ['wh16', U2, G912, 'Which emperor, traditionally called the first Christian Roman emperor, agreed in 313 CE to the Edict of Milan, which granted Christians freedom of worship across the empire?', 'Constantine the Great'],

    // ---- Classical Asia (China, India) (8) ----
    ['wh17', U3, G68, 'Which Chinese teacher, who lived about 551-479 BCE, taught that society is orderly when people respect their elders and rulers set a good example?', 'Confucius'],
    ['wh18', U3, G68, 'Who unified China in 221 BCE as its first emperor and whose tomb is guarded by an army of life-size terracotta soldiers?', 'Qin Shi Huang (Shi Huangdi)'],
    ['wh19', U3, G68, 'What long line of walls along the northern border of the Chinese empire was first joined together in the late 200s BCE and largely rebuilt in stone and brick under the Ming?', 'The Great Wall of China'],
    ['wh20', U3, G68, 'What network of trade routes carried silk, spices and ideas between China and the Mediterranean world?', 'The Silk Road'],
    ['wh21', U3, G912, 'During which Chinese dynasty, which ruled from 206 BCE to 220 CE, did the court official Cai Lun improve the making of paper?', 'The Han dynasty'],
    ['wh22', U3, G68, 'According to Buddhist tradition, which prince, born in what is now Nepal, gave up his riches to seek wisdom and became known as the Buddha, “the awakened one”?', 'Siddhartha Gautama'],
    ['wh23', U3, G68, 'Which emperor of India’s Maurya dynasty turned to Buddhism after a costly war in Kalinga and had his edicts carved on rocks and pillars?', 'Ashoka'],
    ['wh24', U3, G912, 'Which Indian empire, from about 320 to 550 CE, is remembered for a golden age of art, literature, science and mathematics?', 'The Gupta Empire'],

    // ---- Islamic world and Africa (Mali, Ghana, Songhai) (8) ----
    ['wh25', U4, G68, 'In which city on the Arabian Peninsula was Muhammad, whom Muslims regard as the prophet of Islam, born about 570 CE?', 'Mecca'],
    ['wh26', U4, G68, 'What is the name of Muhammad’s move with his followers to Medina in 622 CE, the year from which the Islamic calendar counts?', 'The Hijra (Hegira)'],
    ['wh27', U4, G68, 'What is the holy book of Islam, which Muslims believe was revealed to Muhammad, called?', 'The Quran (Koran)'],
    ['wh28', U4, G912, 'Which city, founded in 762 CE as the capital of the Abbasid caliphs, was home to the House of Wisdom, a center of learning and translation?', 'Baghdad'],
    ['wh29', U4, G68, 'Which West African empire, the earliest of the three great trading empires, grew rich by taxing the gold and salt trade and was called “the land of gold” by Arab writers?', 'The Ghana Empire'],
    ['wh30', U4, G68, 'Which ruler of the Mali Empire made the hajj in 1324, giving away so much gold in Cairo that its value there fell?', 'Mansa Musa'],
    ['wh31', U4, G68, 'Which trading city near the Niger River in West Africa became famous in the 1300s to 1500s for its mosques, scholars and manuscripts?', 'Timbuktu'],
    ['wh32', U4, G912, 'Which West African empire, built up by Sunni Ali and Askia Muhammad, was the largest of the three trading empires and fell to a Moroccan army in 1591?', 'The Songhai Empire'],

    // ---- Medieval Europe and Byzantium (6) ----
    ['wh33', U5, G68, 'What was the system in medieval Europe in which lords granted land to vassals in return for loyalty and military duty?', 'Feudalism'],
    ['wh34', U5, G68, 'Which king of the Franks was crowned emperor of the Romans by Pope Leo III on Christmas Day in the year 800?', 'Charlemagne'],
    ['wh35', U5, G68, 'What were the wars, from 1096 to 1291, in which European Christian armies fought Muslim states for control of Jerusalem and the Holy Land called?', 'The Crusades'],
    ['wh36', U5, G68, 'What was the plague that swept across Europe from 1347 to 1351, killing perhaps a third or more of its people, called?', 'The Black Death'],
    ['wh37', U5, G912, 'Which Byzantine emperor of the 500s had the Roman laws gathered into one code and built the great church of Hagia Sophia?', 'Justinian'],
    ['wh38', U5, G68, 'Which city, the capital of the Roman and then Byzantine emperors from 330 CE, fell to the Ottoman Turks in 1453?', 'Constantinople'],

    // ---- Americas (Maya, Aztec, Inca) (6) ----
    ['wh39', U6, G68, 'Which civilization of southern Mexico and Central America built cities such as Tikal and Chichén Itzá and developed a full writing system and a detailed calendar?', 'The Maya civilization'],
    ['wh40', U6, G68, 'What was the capital of the Aztec Empire, built on an island in Lake Texcoco where Mexico City stands today?', 'Tenochtitlan'],
    ['wh41', U6, G912, 'What were the raised farm plots, built up from mud in shallow lake water, on which the Aztecs grew crops?', 'Chinampas'],
    ['wh42', U6, G68, 'Which Spanish conquistador led the forces that, with many Native allies, conquered the Aztec Empire by 1521?', 'Hernán Cortés'],
    ['wh43', U6, G68, 'What were the knotted strings that Inca officials used to keep records of numbers?', 'Quipu (khipu)'],
    ['wh44', U6, G68, 'Which Inca estate, built in the 1400s on a mountain ridge high in the Andes of Peru, became widely known to the outside world after 1911?', 'Machu Picchu'],

    // ---- Renaissance, Reformation, Exploration (8) ----
    ['wh45', U7, G68, 'Which Italian city-state, where the Medici family were bankers and patrons of art, is often called the birthplace of the Renaissance?', 'Florence'],
    ['wh46', U7, G68, 'Which Italian artist, inventor and scientist painted the Mona Lisa and The Last Supper?', 'Leonardo da Vinci'],
    ['wh47', U7, G68, 'Who built a printing press with movable metal type in Mainz, Germany, around 1450?', 'Johannes Gutenberg'],
    ['wh48', U7, G68, 'Which movement is usually dated from 1517, when the German monk Martin Luther’s Ninety-five Theses challenged the sale of indulgences?', 'The Protestant Reformation'],
    ['wh49', U7, G68, 'Which Portuguese explorer was the first European to reach India by sea, sailing around Africa in 1497-1498?', 'Vasco da Gama'],
    ['wh50', U7, G68, 'Which explorer, sailing for Spain from 1519, led the first voyage around the world, though he was killed in the Philippines and his crew finished it?', 'Ferdinand Magellan'],
    ['wh51', U7, G912, 'What is the name for the movement of plants, animals, people and diseases between the Americas and the rest of the world that began with Columbus’s voyages in 1492?', 'The Columbian Exchange'],
    ['wh52', U7, G912, 'Which meeting of Catholic Church leaders, held in what is now northern Italy from 1545 to 1563, restated Catholic teachings and set out reforms within the Church?', 'The Council of Trent'],

    // ---- Revolutions to today (8) ----
    ['wh53', U8, G68, 'What event in Paris on July 14, 1789, early in the French Revolution, is remembered each year on France’s national holiday?', 'The storming of the Bastille'],
    ['wh54', U8, G68, 'Which change, beginning in Britain in the mid-to-late 1700s, moved the making of cloth and other products from hand work at home to machines in factories?', 'The Industrial Revolution'],
    ['wh55', U8, G912, 'Which leader, born into slavery in Saint-Domingue, became the chief leader of the Haitian Revolution until French forces seized him in 1802?', 'Toussaint Louverture'],
    ['wh56', U8, G68, 'Whose assassination in Sarajevo in June 1914, as heir to the throne of Austria-Hungary, set off the crisis that led to World War I?', 'Archduke Franz Ferdinand'],
    ['wh57', U8, G68, 'What is the name for the systematic murder of about six million European Jews by Nazi Germany and its allies and collaborators during World War II?', 'The Holocaust'],
    ['wh58', U8, G68, 'Which organization of nations was founded in 1945, after World War II, to keep international peace and security?', 'The United Nations'],
    ['wh59', U8, G68, 'Which leader of India’s movement for independence from Britain led nonviolent protests such as the 1930 Salt March?', 'Mohandas (Mahatma) Gandhi'],
    ['wh60', U8, G68, 'Who spent 27 years in prison for opposing apartheid and in 1994, after South Africa’s first election open to all races, became the country’s leader?', 'Nelson Mandela']
  ];

  function rows() {
    return ROWS.map(function (r) { return r.slice(); });
  }

  function questions() {
    return ROWS.map(function (r) {
      return { id: r[0], prompt: r[3], answer: r[4], unit: r[1], tags: [r[2]] };
    });
  }

  var api = {
    SET_ID: SET_ID,
    TITLE: 'World History',
    UNITS: UNITS.map(function (u) { return { name: u.name, count: u.count }; }),
    BANDS: BANDS.slice(),
    rows: rows,
    questions: questions,
    registered: null
  };
  global.SsBankWorldHistory = api;

  if (global.QuestionBank && global.QuestionBank.registerSet) {
    api.registered = global.QuestionBank.registerSet({
      id: SET_ID, title: 'World History', source: 'the social studies question pack (AI_Tools)',
      note: 'Ancient river valleys, Greece and Rome, classical China and India, the Islamic world and the West African empires, medieval Europe and Byzantium, the Maya, Aztec and Inca, the Renaissance, Reformation and exploration, and revolutions to today. Tagged by grade band.',
      questions: questions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
