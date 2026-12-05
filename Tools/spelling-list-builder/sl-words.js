/* sl-words.js — the word pack of 113 Spelling List Builder (E24, AI-160). Publishes SlWords.

     SlWords.PATTERNS   [{ key, name, rule }]: twelve spelling patterns, in menu order
     SlWords.ROWS[key]  [[word, grade, focus], ...]: twenty words a pattern, grades 6, 7 and 8
                        (seven, seven and six); `focus` is the letters the fill-in sheet blanks,
                        always a substring of the word (the first place it occurs is the one blanked)

   Written for this page, not copied from a published list. US spelling, no proper nouns, no word
   twice across the 240; every word checked by a second model against Merriam-Webster (see
   HISTORY.md, AI-160). `test:spelling-words` holds the counts, the grades, the substrings and the
   duplicates. Pure data: no DOM, no storage. */
(function (root) {
  'use strict';

  var PATTERNS = [
    { key: 'tion', name: '-tion, -sion and -cian', rule: 'The "shun" sound at the end of a word is usually spelled -tion. A "zhun" sound is almost always -sion (decision), and after l, n, r or ss it is often -sion too (permission). A word for a person who works with something ending in -ic takes -cian (music, musician).' },
    { key: 'able-ible', name: '-able and -ible', rule: 'Use -able when a whole word comes before it (break, breakable). Use -ible more often when what is left is not a word on its own (vis-, visible). There are exceptions to learn.' },
    { key: 'ant-ent', name: '-ant and -ent', rule: 'The two endings sound alike. A word that has a partner ending in -ance or -ation usually takes -ant (tolerant, toleration); after a soft c or g it is often -ent.' },
    { key: 'ance-ence', name: '-ance and -ence', rule: 'If the word has a partner ending in -ant or -ent, keep that vowel: distant, distance; different, difference; confident, confidence. A partner ending in -ation usually points to -ance (tolerate, toleration, tolerance). After a soft c or g the ending is usually -ence.' },
    { key: 'ie-ei', name: 'ie and ei', rule: 'I before e except after c, or when it sounds like "ay" as in neighbor and weigh. Some common words break the rule (foreign, height, leisure, seize) and have to be learned.' },
    { key: 'double', name: 'Doubling the final consonant', rule: 'When a word ends in one vowel and one consonant and the last syllable is stressed, double the consonant before an ending that starts with a vowel (stop, stopping; begin, beginning).' },
    { key: 'drop-e', name: 'Dropping the silent e', rule: 'Drop a final silent e before an ending that starts with a vowel (make, making; fame, famous). Keep it before most endings that start with a consonant, except a few such as argument and truly.' },
    { key: 'y-to-i', name: 'Changing y to i', rule: 'When a word ends in a consonant and y, change the y to i before an ending (happy, happiness; carry, carried), unless the ending starts with i (carrying).' },
    { key: 'greek', name: 'Greek roots (ph, ch, ps)', rule: 'Words from Greek often spell the f sound ph, the k sound ch, and begin with a silent p before s (psychology).' },
    { key: 'latin', name: 'Latin roots (ject, struct, port)', rule: 'ject means throw, struct means build and port means carry. The root keeps its spelling whatever is added before or after it.' },
    { key: 'silent', name: 'Silent letters (kn, wr, mb)', rule: 'The k in kn and the w in wr at the start of a word are silent, and so is the b after m at the end of a word (climb, thumb).' },
    { key: 'misspelled', name: 'Words often misspelled', rule: 'These words do not follow one rule. The letters blanked on the fill-in sheet are the ones most often written wrong.' },
  ];

  var ROWS = {
    'tion': [
      ['action', 6, 'tion'], ['education', 6, 'tion'], ['vacation', 6, 'tion'], ['decision', 6, 'sion'],
      ['television', 6, 'sion'], ['musician', 6, 'cian'], ['invention', 6, 'tion'],
      ['information', 7, 'tion'], ['explosion', 7, 'sion'], ['permission', 7, 'sion'], ['magician', 7, 'cian'],
      ['collision', 7, 'sion'], ['competition', 7, 'tion'], ['electrician', 7, 'cian'],
      ['comprehension', 8, 'sion'], ['politician', 8, 'cian'], ['pronunciation', 8, 'tion'], ['conclusion', 8, 'sion'],
      ['mathematician', 8, 'cian'], ['transportation', 8, 'tion'],
    ],
    'able-ible': [
      ['possible', 6, 'ible'], ['comfortable', 6, 'able'], ['visible', 6, 'ible'], ['breakable', 6, 'able'],
      ['terrible', 6, 'ible'], ['washable', 6, 'able'], ['horrible', 6, 'ible'],
      ['responsible', 7, 'ible'], ['reasonable', 7, 'able'], ['flexible', 7, 'ible'], ['available', 7, 'able'],
      ['incredible', 7, 'ible'], ['valuable', 7, 'able'], ['sensible', 7, 'ible'],
      ['irresistible', 8, 'ible'], ['inevitable', 8, 'able'], ['eligible', 8, 'ible'], ['indispensable', 8, 'able'],
      ['permissible', 8, 'ible'], ['reliable', 8, 'able'],
    ],
    'ant-ent': [
      ['important', 6, 'ant'], ['pleasant', 6, 'ant'], ['assistant', 6, 'ant'], ['accident', 6, 'ent'],
      ['recent', 6, 'ent'], ['servant', 6, 'ant'], ['student', 6, 'ent'],
      ['efficient', 7, 'ent'], ['significant', 7, 'ant'], ['independent', 7, 'ent'], ['ignorant', 7, 'ant'],
      ['permanent', 7, 'ent'], ['relevant', 7, 'ant'], ['excellent', 7, 'ent'],
      ['consistent', 8, 'ent'], ['tolerant', 8, 'ant'], ['prominent', 8, 'ent'], ['observant', 8, 'ant'],
      ['abundant', 8, 'ant'], ['convenient', 8, 'ent'],
    ],
    'ance-ence': [
      ['distance', 6, 'ance'], ['difference', 6, 'ence'], ['balance', 6, 'ance'], ['silence', 6, 'ence'],
      ['entrance', 6, 'ance'], ['science', 6, 'ence'], ['absence', 6, 'ence'],
      ['appearance', 7, 'ance'], ['patience', 7, 'ence'], ['performance', 7, 'ance'], ['confidence', 7, 'ence'],
      ['attendance', 7, 'ance'], ['evidence', 7, 'ence'], ['allowance', 7, 'ance'],
      ['resemblance', 8, 'ance'], ['persistence', 8, 'ence'], ['maintenance', 8, 'ance'], ['existence', 8, 'ence'],
      ['inheritance', 8, 'ance'], ['occurrence', 8, 'ence'],
    ],
    'ie-ei': [
      ['believe', 6, 'ie'], ['piece', 6, 'ie'], ['field', 6, 'ie'], ['receive', 6, 'ei'],
      ['ceiling', 6, 'ei'], ['friend', 6, 'ie'], ['chief', 6, 'ie'],
      ['neighbor', 7, 'ei'], ['freight', 7, 'ei'], ['achieve', 7, 'ie'], ['deceive', 7, 'ei'],
      ['niece', 7, 'ie'], ['receipt', 7, 'ei'], ['relieve', 7, 'ie'],
      ['conceive', 8, 'ei'], ['perceive', 8, 'ei'], ['foreign', 8, 'ei'], ['height', 8, 'ei'],
      ['leisure', 8, 'ei'], ['seize', 8, 'ei'],
    ],
    'double': [
      ['stopping', 6, 'pping'], ['planned', 6, 'nned'], ['running', 6, 'nning'], ['swimming', 6, 'mming'],
      ['shopping', 6, 'pping'], ['dropped', 6, 'pped'], ['wrapped', 6, 'pped'],
      ['beginning', 7, 'nning'], ['forgetting', 7, 'tting'], ['committed', 7, 'tted'], ['admitted', 7, 'tted'],
      ['controlled', 7, 'lled'], ['occurred', 7, 'rred'], ['permitted', 7, 'tted'],
      ['preferred', 8, 'rred'], ['regrettable', 8, 'ttable'], ['compelling', 8, 'lling'], ['referred', 8, 'rred'],
      ['omitted', 8, 'tted'], ['transmitted', 8, 'tted'],
    ],
    'drop-e': [
      ['making', 6, 'king'], ['hoping', 6, 'ping'], ['writing', 6, 'ting'], ['smiling', 6, 'ling'],
      ['dancing', 6, 'cing'], ['shining', 6, 'ning'], ['skating', 6, 'ting'],
      ['arrival', 7, 'val'], ['approval', 7, 'val'], ['creative', 7, 'tive'], ['famous', 7, 'mous'],
      ['adorable', 7, 'rable'], ['continuous', 7, 'uous'], ['guidance', 7, 'dance'],
      ['desirable', 8, 'rable'], ['advisable', 8, 'sable'], ['forgivable', 8, 'vable'], ['debatable', 8, 'table'],
      ['argument', 8, 'ument'], ['truly', 8, 'uly'],
    ],
    'y-to-i': [
      ['happiness', 6, 'iness'], ['cities', 6, 'ies'], ['babies', 6, 'ies'], ['cried', 6, 'ied'],
      ['easily', 6, 'ily'], ['families', 6, 'ies'], ['studied', 6, 'ied'],
      ['beautiful', 7, 'iful'], ['carried', 7, 'ied'], ['loneliness', 7, 'iness'], ['busiest', 7, 'iest'],
      ['replied', 7, 'ied'], ['angrily', 7, 'ily'], ['emptiness', 7, 'iness'],
      ['necessarily', 8, 'ily'], ['merciless', 8, 'iless'], ['plentiful', 8, 'iful'], ['satisfied', 8, 'ied'],
      ['ordinarily', 8, 'ily'], ['defiance', 8, 'iance'],
    ],
    'greek': [
      ['photograph', 6, 'ph'], ['alphabet', 6, 'ph'], ['telephone', 6, 'ph'], ['character', 6, 'ch'],
      ['chorus', 6, 'ch'], ['echo', 6, 'ch'], ['phrase', 6, 'ph'],
      ['psychology', 7, 'ps'], ['physical', 7, 'ph'], ['orchestra', 7, 'ch'], ['sphere', 7, 'ph'],
      ['chlorophyll', 7, 'ch'], ['paragraph', 7, 'ph'], ['technology', 7, 'ch'],
      ['pseudonym', 8, 'ps'], ['philosophy', 8, 'ph'], ['chronological', 8, 'ch'], ['symphony', 8, 'ph'],
      ['mechanism', 8, 'ch'], ['synchronize', 8, 'ch'],
    ],
    'latin': [
      ['project', 6, 'ject'], ['reject', 6, 'ject'], ['transport', 6, 'port'], ['report', 6, 'port'],
      ['export', 6, 'port'], ['construct', 6, 'struct'], ['import', 6, 'port'],
      ['objection', 7, 'ject'], ['instruction', 7, 'struct'], ['structure', 7, 'struct'], ['portable', 7, 'port'],
      ['inject', 7, 'ject'], ['destruction', 7, 'struct'], ['support', 7, 'port'],
      ['obstruction', 8, 'struct'], ['infrastructure', 8, 'struct'], ['trajectory', 8, 'ject'], ['dejected', 8, 'ject'],
      ['deportation', 8, 'port'], ['portfolio', 8, 'port'],
    ],
    'silent': [
      ['knife', 6, 'kn'], ['knock', 6, 'kn'], ['knowledge', 6, 'kn'], ['write', 6, 'wr'],
      ['wrong', 6, 'wr'], ['thumb', 6, 'mb'], ['climb', 6, 'mb'],
      ['knuckle', 7, 'kn'], ['wrinkle', 7, 'wr'], ['wrestle', 7, 'wr'], ['crumb', 7, 'mb'],
      ['numb', 7, 'mb'], ['kneel', 7, 'kn'], ['wreckage', 7, 'wr'],
      ['succumb', 8, 'mb'], ['knapsack', 8, 'kn'], ['wreath', 8, 'wr'], ['writhe', 8, 'wr'],
      ['honeycomb', 8, 'mb'], ['wrangle', 8, 'wr'],
    ],
    'misspelled': [
      ['because', 6, 'cau'], ['separate', 6, 'par'], ['tomorrow', 6, 'rr'], ['until', 6, 'til'],
      ['library', 6, 'rar'], ['probably', 6, 'bab'], ['calendar', 6, 'dar'],
      ['necessary', 7, 'cess'], ['definitely', 7, 'nite'], ['embarrass', 7, 'rr'], ['government', 7, 'rnm'],
      ['environment', 7, 'onm'], ['restaurant', 7, 'aur'], ['weird', 7, 'ei'],
      ['accommodate', 8, 'ccomm'], ['conscientious', 8, 'sci'], ['rhythm', 8, 'hyth'], ['millennium', 8, 'llenn'],
      ['privilege', 8, 'lege'], ['occasionally', 8, 'ccas'],
    ],
  };

  root.SlWords = { PATTERNS: PATTERNS, ROWS: ROWS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SlWords;
})(typeof window !== 'undefined' ? window : globalThis);
