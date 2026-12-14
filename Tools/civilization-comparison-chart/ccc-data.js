/* ccc-data.js — the content of 096 Civilization Comparison Chart (H21, AI-119, 2026-12-03).
 *
 * Six GRAPES categories across seven ancient civilizations: 42 cells, each one
 * sentence of 14 to 28 words written at grade 7 (ccc-model.test.mjs counts
 * them). The Egypt and Mesopotamia rows are the spec's own quality bar; the
 * other five were written to match and checked, every date, place and claim,
 * by a second model (HISTORY.md, AI-119).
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
    }
  ];

  root.CccData = { CATEGORIES: CATEGORIES, CIVILIZATIONS: CIVILIZATIONS };

  /* The question bank's read-only set "096" (WH02, 2026-12-14). A no-op on 096's
     own page, which does not load _shared/question-bank.js. One question per
     cell: "Which civilization?" with the cell as the clue. A cell that names its
     own civilization (its name or key word below) would give the answer away, so
     it is left out; bankLeftOut() lists those. Three society cells are also dropped
     (AI-350, from the AI-341 check): their generic kings, nobles, farmers and
     enslaved people fit several of the seven, so no one answer is right;
     bankDropped() lists them. */
  var AMBIGUOUS = ['sumer-society', 'china-society', 'maya-society'];
  var SELF = {
    sumer: /\b(mesopotamia\w*|sumer\w*)\b/i, egypt: /\begypt\w*/i, indus: /\bindus\b/i,
    china: /\b(china|chinese|shang|zhou)\b/i, greece: /\bgree(ce|k\w*)\b/i, rome: /\brom(e|an\w*)\b/i, maya: /\bmaya\w*/i
  };
  function bankCells() {
    var kept = [], left = [];
    CIVILIZATIONS.forEach(function (c) {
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
