/* pt-syllables.js — the syllable counter of 112 Poetry Toolkit (E20, AI-159).
   Publishes window.PtSyllables.

   NOT EXACT, and the page never says it is. English spelling does not settle
   how many syllables a word has, and dictionaries disagree on a good number
   of everyday words (fire, hour, every, family, poem). So the counter is:

     1. EXCEPTIONS: words the rule gets wrong, with the count a dictionary
        gives. The reference is the CMU Pronouncing Dictionary (one syllable
        per stressed or unstressed vowel in its first pronunciation).
     2. AMBIGUOUS: words whose count really varies by speaker or dictionary
        (CMU lists pronunciations with different counts, or CMU and the usual
        print-dictionary division disagree). count() returns the more common
        count and `unsure: true`; the page shows "?" beside the word and
        "about" on the line, and a click lets the teacher set the count.
     3. The rule: vowel groups, with the usual corrections (a silent final e,
        "-le", a silent "-ed" and "-es", a y that is a consonant, and the
        vowel pairs that are two syllables, as in "po-em", "li-on", "cre-ate").

   count(word) -> { n, unsure }. A word with no letters is { n: 0, unsure:
   false }. Numbers written as digits are not words the counter can read:
   they come back unsure, counted as one, so the teacher sets them.
   countLine(text, overrides) -> { words: [{ text, key, n, unsure, set }], n,
   unsure } where `set` marks a word the teacher's override decided.

   How good it is, measured against CMU (HISTORY.md, AI-159): 312 of the 313
   words of test/syllable-fixture.json (the one miss, "fireplace", is marked
   unsure). The rule alone, without either table, agrees with CMU on 97.7% of
   the 7,563 distinct words in this repo's own text that CMU lists; those
   words were used to tune the rule, so a teacher's poem will do somewhat
   worse. That is why "?" and the teacher's override exist.

   Plain global script with no dependencies, so the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  /* Words the rule miscounts, with their dictionary count. Kept to words a
     middle-school poem is likely to use; a plural or "-ed" form that the
     rule handles from its stem is not repeated here. */
  var EXCEPTIONS = {
    // a final e that is sounded
    recipe: 3, apostrophe: 4, catastrophe: 4, karate: 3, adobe: 3, coyote: 3,
    acne: 2, simile: 3, sesame: 3, hyperbole: 4, epitome: 4, abalone: 4,
    maybe: 2, anemone: 4, cafe: 2, forte: 2, sometimes: 2,
    // "-ed" that is its own syllable after a consonant other than t or d
    hundred: 2, sacred: 2, naked: 2, wicked: 2, rugged: 2, ragged: 2, 
    crooked: 2, beloved: 3, learned: 1, aged: 1, blessed: 1, wretched: 2,
    kindred: 2, hatred: 2, legged: 1,
    // vowel pairs the rule reads the wrong way
    being: 2, seeing: 2, fleeing: 2, agreeing: 3, freeing: 2,
    create: 2, created: 3, creates: 2, creating: 3, creation: 3, creative: 3, creature: 2,
    creatures: 2, area: 3, idea: 3, ideas: 3, real: 1, really: 2,
    react: 2, reality: 4, theater: 3, theatre: 3, ocean: 2, oceans: 2,
    poem: 2, poems: 2, poet: 2, poets: 2, poetry: 3, poetic: 3, noel: 2, coexist: 3,
    lion: 2, lions: 2, violin: 3, violet: 3, violent: 3, violence: 3, quiet: 2, quietly: 3,
    diet: 2, client: 2, science: 2, scientist: 3, scientists: 3, giant: 2, giants: 2,
    diary: 3, dial: 2, trial: 2, triangle: 3, pioneer: 3, piano: 3, period: 3,
    radio: 3, video: 3, rodeo: 3, stereo: 3, patio: 3, ratio: 3, studio: 3, audio: 3,
    museum: 3, cereal: 3, material: 4, serial: 3, burial: 3, trivia: 3, media: 3,
    medium: 3, stadium: 3, aquarium: 4, premium: 3, podium: 3,
    usual: 3, usually: 4, actual: 3, actually: 4, gradual: 3, gradually: 4, visual: 3,
    annual: 3, manual: 3, casual: 3, ritual: 3, individual: 5, situation: 4, punctuation: 4,
    graduate: 3, evaluate: 4, continue: 3, continued: 3, value: 2, rescue: 2, statue: 2,
    issue: 2, tissue: 2, argue: 2, avenue: 3, venue: 2, residue: 3, virtue: 2, fuel: 2,
    cruel: 2, duel: 2, duet: 2, jewel: 2, jewels: 2, influence: 3, fluid: 2, ruin: 2,
    ruins: 2, genuine: 3, nuisance: 2, suicide: 3,
    neon: 2, peon: 2, eon: 2, geography: 4, geology: 4, geometry: 4, theory: 3,
    reason: 2, people: 2, leopard: 2, pigeon: 2, dungeon: 2, surgeon: 2,
    // "ia", "io", "ie" that are one syllable
    friend: 1, friends: 1, friendly: 2, friendship: 2, view: 1, viewed: 1, review: 2,
    special: 2, especially: 4, social: 2, official: 3, partial: 2, initial: 3,
    soldier: 2, soldiers: 2, nation: 2, region: 2, religion: 3, million: 2, onion: 2,
    opinion: 3, companion: 3, champion: 3, union: 2, fashion: 2, cushion: 2,
    // y used as a vowel inside a word, or not
    everyone: 3, anyone: 3, everybody: 4, anybody: 4,
    // silent and doubled spellings
    business: 2, wednesday: 2, colonel: 2, island: 2, islands: 2, chocolate: 2,
    comfortable: 4, temperature: 4, camera: 3,
    interest: 3, interesting: 4, interested: 4, separate: 3, favorite: 3, favourite: 3,
    evening: 2, different: 3, difference: 3, several: 3, general: 3, generally: 4,
    mineral: 3, natural: 3, naturally: 4, chimney: 2, honey: 2, money: 2, journey: 2,
    valley: 2, monkey: 2, turkey: 2, donkey: 2, hockey: 2, jockey: 2, alley: 2, kidney: 2,
    trolley: 2, volley: 2, galley: 2, abbey: 2, chutney: 2, attorney: 3,
    once: 1, minute: 2, minutes: 2, whose: 1, gone: 1, done: 1, none: 1, one: 1, two: 1,
    shoe: 1, shoes: 1, canoe: 2, canoes: 2, does: 1, goes: 1, toes: 1, foes: 1, heroes: 2,
    echoes: 2, potatoes: 3, tomatoes: 3, volcanoes: 3,
    dangerous: 3, every: 3, somewhere: 2, someone: 2, something: 2, somebody: 3,
    lovely: 2, lonely: 2, homeless: 2, careful: 2, useful: 2, hopeful: 2, peaceful: 2,
    statement: 2, movement: 2, excitement: 3, amazement: 3, basement: 2, achievement: 3,
    likely: 2, lately: 2, safety: 2, ninety: 2, nineteen: 2, wholesome: 2, lonesome: 2,
    awesome: 2, handsome: 2, threesome: 2, homework: 2, forever: 3,
    likewise: 2, sideways: 2, homeland: 2, someday: 2, anyway: 3, therefore: 2,
    furthermore: 3, whenever: 3, wherever: 3, however: 3, whatever: 3,
    married: 2, worried: 2, hurried: 2, carried: 2, buried: 2, studied: 2,
    queen: 1, quiz: 1, quite: 1, quilt: 1, liquid: 2, squirrel: 2, require: 3,
    orange: 2, oranges: 3, courage: 2, language: 2, languages: 3, guess: 1, guest: 1,
    guide: 1, guitar: 2, penguin: 2, distinguish: 3, extinguish: 3, anguish: 2,
    clothes: 1, through: 1, though: 1, thought: 1, enough: 2, rough: 1, tough: 1,
    cough: 1, dough: 1, bough: 1, plough: 1, borough: 2, thorough: 2,
    eye: 1, eyes: 1, bye: 1, dye: 1, rye: 1, lye: 1, aye: 1, goodbye: 2, eyebrow: 2,
    creator: 3, creators: 3, realistic: 4, realize: 3, theorem: 2,
    increment: 3, apostrophes: 4, experience: 4, genuinely: 4, 
    alias: 3, valuable: 3, carriage: 2, marriage: 2, parliament: 3, average: 2,
    averages: 3, uniquely: 3, naive: 2, cafeteria: 5, hyena: 3, oasis: 3, chaos: 2
  };

  /* Words whose count varies: [the count shown, the other count]. The page
     marks these "?" and lets the teacher choose. CMU lists both counts for
     most of these; the rest are words where CMU and the print dictionaries
     divide differently (fire: CMU 2, Merriam-Webster 1). */
  var AMBIGUOUS = {
    fire: [1, 2], fires: [1, 2], fired: [1, 2], fiery: [2, 3], tire: [1, 2], tired: [1, 2],
    wire: [1, 2], hire: [1, 2], desire: [2, 3], inspire: [2, 3], entire: [2, 3],
    empire: [2, 3], admire: [2, 3], choir: [1, 2], liar: [1, 2], higher: [1, 2],
    iron: [2, 1], prior: [1, 2], via: [2, 1],
    hour: [1, 2], hours: [1, 2], our: [1, 2], ours: [1, 2], sour: [1, 2], flour: [1, 2],
    power: [2, 1], powers: [2, 1], powerful: [3, 2], flower: [2, 1], flowers: [2, 1],
    tower: [2, 1], towers: [2, 1], shower: [2, 1], showers: [2, 1],
    every: [3, 2], everything: [3, 4], everywhere: [3, 2], several: [3, 2], family: [3, 2],
    families: [3, 2], camera: [3, 2], chocolate: [2, 3], favorite: [3, 2], different: [3, 2],
    difference: [3, 2], interest: [3, 2], interesting: [4, 3], general: [3, 2], natural: [3, 2],
    memory: [3, 2], memories: [3, 2], history: [3, 2], mystery: [3, 2], victory: [3, 2],
    library: [3, 2], factory: [3, 2], celery: [3, 2], bakery: [3, 2], restaurant: [3, 2],
    vegetable: [3, 4], vegetables: [3, 4], fireplace: [2, 3], firefly: [2, 3], campfire: [2, 3], wildfire: [2, 3],
    comfortable: [4, 3], temperature: [4, 3], separate: [3, 2],
    evening: [2, 3], heaven: [2, 1], heavens: [2, 1], seven: [2, 1], even: [2, 1],
    poem: [2, 1], poems: [2, 1], real: [1, 2], really: [2, 3], cruel: [2, 1], jewel: [2, 1],
    jewels: [2, 1], fuel: [2, 1], prayer: [1, 2], prayers: [1, 2], mayor: [2, 1],
    lyre: [1, 2], squirrel: [2, 1], squirrels: [2, 1], orange: [2, 1], caramel: [3, 2],
    being: [2, 1], ruin: [2, 1], diamond: [2, 3], diamonds: [2, 3], violet: [3, 2],
    violent: [3, 2], quiet: [2, 1], science: [2, 1], giant: [2, 1], lion: [2, 1],
    poetry: [3, 2], naturally: [4, 3], usually: [4, 3], actually: [4, 3], especially: [4, 3],
    business: [2, 3], wednesday: [2, 3], mirror: [2, 1], mirrors: [2, 1],
    everyday: [3, 4], everybody: [4, 3], drawer: [1, 2], drawers: [1, 2], jagged: [2, 1], dogged: [2, 1],
    ideal: [3, 2], tiresome: [2, 3], entirely: [3, 4]
  };

  function clean(word) {
    return String(word == null ? '' : word).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]/g, '');
  }

  /* The rule, for a word of lower-case letters. */
  var COMPOUND_TAIL = /[aeiouy]([^aeiouy]+)e(ment|ments|ly|ful|fully|less|ness|some|thing|things|where|body|one|ones|line|lines|time|times|work|works|way|ways|wise|ty|fore|board|boards|bar|bars|stone|stones|cycle|day|days|name|names|land|lands|ship|ships|teen|teenth|ball|balls|book|books|out|off|zone|zones|sale|ground|fight|fighter|fighters|set|how|table|piece|house|place|front|mark|marks)$/;

  function byRule(w) {
    if (!w) return 0;
    if (w.length <= 2) return 1;
    var s = w;
    var n = 0;

    // A silent "e" inside a compound or before a suffix: "something", "safety",
    // "movement", "lonely" (not "element", and not a sounded "-le": "gentleness").
    var ct = COMPOUND_TAIL.exec(w);
    if (ct && !(/^(l|pl)$/.test(ct[1]) && /^ments?$/.test(ct[2])) && !/[^aeiouy]l$/.test(ct[1])) n--;
    if (/ically$/.test(w)) n--;                       // basically: "-ic-ly"

    // Plural and third-person "-s" / "-es".
    if (/[^aeiouy][lr]es$/.test(s)) s = s.slice(0, -1);                 // tables, genres -> table, genre
    else if (/(s|x|z|ch|sh|c|g)es$/.test(s)) { /* boxes, races, wishes: "-es" is sounded */ }
    else if (/(que|[aeioun]gue)s$/.test(s)) s = s.slice(0, -1);         // critiques -> critique
    else if (/[^aeiouy]es$/.test(s)) s = s.slice(0, -2);                 // hopes -> hop
    else if (/[^s]s$/.test(s) && !/(us|is)$/.test(s)) s = s.slice(0, -1);

    // Past tense "-ed": sounded after t or d only. "-led" after a consonant
    // keeps its "-le" syllable: "settled", "doubled".
    if (/[^aeiouy]led$/.test(s)) s = s.slice(0, -1);
    else if (/[^aeiouy]ed$/.test(s) && s.length > 3) { if (!/[td]ed$/.test(s)) s = s.slice(0, -2); }
    else if (/[aeiou]yed$/.test(s)) s = s.slice(0, -2);

    // "-que" and "-gue" at the end are silent: unique, league, tongue.
    if ((/que$/.test(s) || /([aeiou]|n)gue$/.test(s)) && s.length > 4) s = s.slice(0, -2);

    // A silent final e, but not "-le" or "-re" after a consonant (table,
    // centre) and not the vowel pairs ee, ie, oe, ue, ye.
    if (/e$/.test(s) && s.length > 2 && !/(ee|ie|oe|ue|ye)$/.test(s) &&
        !(/[^aeiouy][lr]e$/.test(s) && !/lle$/.test(s))) {
      var stem = s.slice(0, -1);
      if (/[aeiouy]/.test(stem)) s = stem;
    }

    // y is a consonant at the start of a word and between two vowels.
    s = s.replace(/^y(?=[aeiou])/, 'Y').replace(/([aeiou])y(?=[aeiou])/g, '$1Y');

    n += (s.match(/[aeiouy]+/g) || []).length;

    // Vowel pairs that are two syllables.
    var m, re = /([^aeiouy]|^)i([ao])/g;
    while ((m = re.exec(s)) !== null) {
      var prev = m[1], rest = s.slice(m.index + m[1].length);
      if (/^iou/.test(rest)) continue;                                 // below
      if (/^iat/.test(rest)) { n++; continue; }                        // appreciate, aviation
      if (/^io$/.test(rest)) { n++; continue; }                        // radio, ratio
      if (/[ctsxg]/.test(prev) && /^i(on|an|al|a$|as$|a[^aeiou])/.test(rest)) continue;   // nation, musician, social
      if (/[ln]/.test(prev) && /^i(on|an|a$|as$|ar)/.test(rest)) continue;                // million, Italian, familiar
      if (/[vn]/.test(prev) && /^ior/.test(rest)) continue;            // behavior, senior
      n++;
    }
    if (/[^aeiouycstxg]iou/.test(s)) n++;                              // curious, glorious (not precious)
    if (/iu/.test(s)) n++;                                             // medium, stadium
    if (/[^q]uo/.test(s)) n++;                                         // duo, fluorescent
    if (/^geo[^r]/.test(s) || /[^aeiouyg]eo(?![np])/.test(s)) n++;     // geography, video, rodeo (not people, pigeon)
    if (/oe[^s]/.test(s) && !/oe$/.test(s)) n++;                       // poem, poet
    if (/^coo[rp]/.test(s)) n++;                                       // coordinate, cooperate
    if (/ii|ao/.test(s)) n++;                                          // skiing, chaos
    if (/[^aeiouyq]ue[ln]/.test(s) || /[^aeiouyqg]uet/.test(s)) n++;   // cruel, fuel, duet
    if (/[^aeiouyqg]ua/.test(s) && !/sua[sd]/.test(s)) n++;            // usual, actual (not persuade)
    if (/[^aeiouyct]ien(t|ce)/.test(s) || /iet(y|ies)?$/.test(s) || /[^aeiouyc]iet/.test(s)) n++;   // client, science, society, diet
    if (/[aeiouy]ing$/.test(s)) n++;                                   // going, being, carrying (not saying: y is a consonant there)
    if (/thm$/.test(s) || /[^aeiouy]ism$/.test(s)) n++;               // rhythm, prism, magnetism
    if (/[^aeiouyct]i(er|est)$/.test(s)) n++;                         // easier, heaviest, copier                                           // rhythm, algorithm
    if (/^(re|pre|de)(act|open|use|us|unite|order|organ|appear|enter|align|assign)/.test(s)) n++;   // react, reopen, reuse
    if (/^mc/.test(w)) n++;
    return Math.max(1, n);
  }

  function lookup(table, w) {
    if (Object.prototype.hasOwnProperty.call(table, w)) return table[w];
    return undefined;
  }

  /* A table entry for the word, or for the word without a plural "s". */
  function entry(table, w) {
    var v = lookup(table, w);
    if (v === undefined && /[^s]s$/.test(w)) v = lookup(table, w.slice(0, -1));
    return v;
  }

  function count(word) {
    var w = clean(word);
    if (!w) return { n: 0, unsure: false };
    if (/[0-9]/.test(w)) return { n: 1, unsure: true };
    var amb = entry(AMBIGUOUS, w);
    if (amb) return { n: amb[0], unsure: true };
    var ex = entry(EXCEPTIONS, w);
    if (ex !== undefined) return { n: ex, unsure: false };
    var n = byRule(w);
    // "-ire" after a consonant (fire, tired, entire, expires) is one syllable
    // to some speakers and dictionaries and two to others.
    if (/[^aeiou]ir(e|es|ed|ing)$/.test(w)) return { n: n, unsure: true };
    return { n: n, unsure: false };
  }

  function ambiguous(word) {
    var w = clean(word);
    if (!w) return null;
    var amb = entry(AMBIGUOUS, w);
    if (amb) return amb.slice();
    if (/[^aeiou]ir(e|es|ed|ing)$/.test(w) && !entry(EXCEPTIONS, w)) { var n = byRule(w); return [n, n + 1]; }
    return null;
  }

  /* The words of a line, as the page shows them: a run of letters, digits,
     apostrophes and inner hyphens. A hyphenated word is counted as its parts
     ("well-known" = 2) and shown as one word. */
  function splitWords(text) {
    var out = [];
    String(text == null ? '' : text).replace(/[A-Za-z0-9’']+(?:-[A-Za-z0-9’']+)*/g, function (m) { out.push(m); return m; });
    return out;
  }

  function keyOf(word) { return clean(word); }

  function countWord(word) {
    var parts = String(word).split('-').filter(function (p) { return clean(p); });
    if (parts.length <= 1) return count(word);
    var n = 0, unsure = false;
    parts.forEach(function (p) { var r = count(p); n += r.n; unsure = unsure || r.unsure; });
    return { n: n, unsure: unsure };
  }

  /* overrides: { key: n } set by the teacher for this poem. */
  function countLine(text, overrides) {
    var ov = overrides && typeof overrides === 'object' ? overrides : {};
    var words = splitWords(text).map(function (t) {
      var key = keyOf(t.replace(/-/g, ''));
      var r = countWord(t);
      var set = Object.prototype.hasOwnProperty.call(ov, key) && isFinite(ov[key]);
      return { text: t, key: key, n: set ? Number(ov[key]) : r.n, unsure: set ? false : r.unsure, set: set, guess: r.n };
    });
    var n = 0, unsure = false;
    words.forEach(function (x) { n += x.n; unsure = unsure || x.unsure; });
    return { words: words, n: n, unsure: unsure };
  }

  global.PtSyllables = {
    count: count,
    countLine: countLine,
    splitWords: splitWords,
    keyOf: keyOf,
    byRule: byRule,
    isAmbiguous: function (word) { return !!ambiguous(word); },
    alternatives: ambiguous,
    AMBIGUOUS: Object.keys(AMBIGUOUS),
    EXCEPTIONS: Object.keys(EXCEPTIONS)
  };
})(typeof window !== 'undefined' ? window : globalThis);
