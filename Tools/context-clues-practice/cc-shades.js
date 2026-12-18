/* Shades of meaning (135, wishlist WE17, AI-431): word ladders and connotation rows, as data, with the
   pure helpers the page and the suites share. A plain script that needs nothing and stores nothing;
   cc-shades.test.mjs runs it in a vm. Publishes window.CcShades = { TONES, LADDERS, CONNOTATION,
   ladders(), connotation(), ranks(), inPlace(), isSolved(), scramble(), rounds(), checkLadder() }.

   LADDERS: { id, grade, words, ties?, note }. `words` are 4 to 6 words that name one idea at
   different strengths, MILD to STRONG, in the order the answer shows. `ties` lists pairs of
   neighbouring words whose order is not graded: either order counts as right (a teacher can argue
   either way and the page never marks a student down for it). `note` is one sentence for the teacher
   about what the ladder measures. Grades: 6, 7 and 8 take ten each, then five each for the grades
   9-10 band (grade 9) and the grades 11-12 band (grade 11) of _shared/grade-bands.js.

   CONNOTATION: { id, grade, word, tone, why }. tone is 'positive', 'negative' or 'neutral', the
   feeling the word carries beyond what it names; `why` says what the word suggests. The rows come in
   threes (positive, negative, neutral) that name nearly the same thing, so a round of six holds two
   such groups. 17 rows of each tone for grades 6-8 (the second-model check dropped the arguable trios and the replacements it also dropped were not replaced again), then 3 of each tone for grades 9-10 and 2 for grades 11-12.

   Both lists are APPEND ONLY: never reorder, delete or insert a row. Every row was checked by a
   second model for correctness, and the order of every ladder was read blind (AI-431). */
(function (global) {
  'use strict';

  var TONES = [
    { key: 'positive', name: 'Positive', sign: '+' },
    { key: 'negative', name: 'Negative', sign: '−' },
    { key: 'neutral', name: 'Neutral', sign: '0' }
  ];

  var LADDERS = [
    // ---- grade 6 ----
    { id: 's0', grade: 6, words: ['cool', 'chilly', 'cold', 'freezing'], note: 'Four words for low temperature, from a little cold to very cold.' },
    { id: 's1', grade: 6, words: ['pleased', 'happy', 'delighted', 'ecstatic'], ties: [['pleased', 'happy']], note: 'Four words for gladness, from mild to overflowing.' },
    { id: 's2', grade: 6, words: ['stroll', 'walk', 'jog', 'run', 'sprint'], note: 'Five ways of moving on foot, from slowest to fastest.' },
    { id: 's3', grade: 6, words: ['big', 'large', 'huge', 'enormous', 'gigantic'], ties: [['big', 'large'], ['enormous', 'gigantic']], note: 'Words for size: big and large are about equal, and so are enormous and gigantic.' },
    { id: 's4', grade: 6, words: ['whisper', 'speak', 'shout', 'yell', 'scream'], ties: [['shout', 'yell'], ['yell', 'scream']], note: 'Words for how loudly someone uses their voice. Shout, yell and scream are close.' },
    { id: 's5', grade: 6, words: ['sleepy', 'tired', 'weary', 'exhausted'], ties: [['tired', 'weary']], note: 'Words for how little energy someone has left. Tired and weary are about equal.' },
    { id: 's6', grade: 6, words: ['annoyed', 'irritated', 'angry', 'furious', 'enraged'], ties: [['annoyed', 'irritated'], ['furious', 'enraged']], note: 'Five words for anger, from a small bother to a blaze.' },
    { id: 's7', grade: 6, words: ['nervous', 'scared', 'frightened', 'terrified'], ties: [['scared', 'frightened']], note: 'Words for fear, from a little worry to being overwhelmed.' },
    { id: 's8', grade: 6, words: ['damp', 'wet', 'soaked', 'drenched'], ties: [['soaked', 'drenched']], note: 'How much water is on something. Soaked and drenched are about equal.' },
    { id: 's9', grade: 6, words: ['okay', 'good', 'great', 'fantastic'], note: 'Four words for how well something went.' },
    // ---- grade 7 ----
    { id: 's10', grade: 7, words: ['warm', 'hot', 'sweltering', 'scorching'], ties: [['sweltering', 'scorching']], note: 'Words for heat in the weather. Sweltering and scorching are about equal.' },
    { id: 's11', grade: 7, words: ['small', 'tiny', 'minuscule', 'microscopic'], note: 'Words for smallness, ending with a thing too small to see.' },
    { id: 's12', grade: 7, words: ['minor', 'important', 'crucial', 'vital'], ties: [['crucial', 'vital']], note: 'How much something matters. Crucial and vital are about equal.' },
    { id: 's13', grade: 7, words: ['drizzle', 'shower', 'downpour', 'deluge'], note: 'Words for rain, from a few light drops to a flood.' },
    { id: 's14', grade: 7, words: ['breeze', 'gale', 'storm', 'hurricane'], ties: [['gale', 'storm']], note: 'Words for wind, from gentle to violent. Gale and storm are close.' },
    { id: 's15', grade: 7, words: ['tidy', 'clean', 'spotless', 'immaculate'], ties: [['tidy', 'clean'], ['spotless', 'immaculate']], note: 'How neat and clean a place is. Tidy and clean are close, and so are spotless and immaculate.' },
    { id: 's16', grade: 7, words: ['nibble', 'eat', 'gobble', 'devour'], ties: [['gobble', 'devour']], note: 'Ways of eating, from tiny bites to eating hungrily and fast.' },
    { id: 's17', grade: 7, words: ['like', 'love', 'adore', 'idolize'], ties: [['adore', 'idolize']], note: 'How strongly someone feels about a person or a thing. Adore and idolize are about equal.' },
    { id: 's18', grade: 7, words: ['dim', 'bright', 'brilliant', 'blinding'], note: 'Words for light, from weak to too strong to look at.' },
    { id: 's19', grade: 7, words: ['quiet', 'loud', 'thunderous', 'deafening'], ties: [['thunderous', 'deafening']], note: 'Words for sound, from soft to painfully loud.' },
    // ---- grade 8 ----
    { id: 's20', grade: 8, words: ['glance', 'look', 'examine', 'scrutinize'], note: 'Words for how carefully someone looks, from a quick peek to a close check.' },
    { id: 's21', grade: 8, words: ['say', 'state', 'declare', 'proclaim'], ties: [['declare', 'proclaim']], note: 'Words for speaking, from plain to formal and public.' },
    { id: 's22', grade: 8, words: ['willing', 'eager', 'enthusiastic', 'zealous'], ties: [['eager', 'enthusiastic']], note: 'How much someone wants to do something.' },
    { id: 's23', grade: 8, words: ['concerned', 'worried', 'alarmed', 'panicked'], note: 'Words for unease, from a small frown to losing control.' },
    { id: 's24', grade: 8, words: ['damage', 'ruin', 'destroy', 'annihilate'], ties: [['ruin', 'destroy']], note: 'How much harm is done, from a repairable harm to total loss.' },
    { id: 's25', grade: 8, words: ['pretty', 'beautiful', 'gorgeous', 'breathtaking'], note: 'Words of praise for how something looks.' },
    { id: 's26', grade: 8, words: ['surprised', 'amazed', 'astonished', 'flabbergasted'], ties: [['amazed', 'astonished']], note: 'Words for surprise, from a start to being struck speechless.' },
    { id: 's27', grade: 8, words: ['criticize', 'condemn', 'denounce', 'vilify'], ties: [['condemn', 'denounce']], note: 'Ways of speaking against someone, from fault-finding to attack.' },
    { id: 's28', grade: 8, words: ['cautious', 'wary', 'suspicious', 'paranoid'], note: 'How little someone trusts, from careful to sure everyone is against them.' },
    { id: 's29', grade: 8, words: ['sip', 'drink', 'gulp', 'guzzle'], ties: [['gulp', 'guzzle']], note: 'Ways of drinking, from a tiny taste to a large amount fast.' },
    // ---- grades 9-10 (grade 9 band) ----
    { id: 's30', grade: 9, words: ['scold', 'reprimand', 'berate', 'castigate'], ties: [['scold', 'reprimand'], ['berate', 'castigate']], note: 'Ways of telling someone off, from a small scolding to a harsh attack.' },
    { id: 's31', grade: 9, words: ['content', 'pleased', 'elated', 'euphoric'], ties: [['content', 'pleased']], note: 'Words for happiness, from quiet to overwhelming joy.' },
    { id: 's32', grade: 9, words: ['dip', 'decline', 'plunge', 'plummet'], ties: [['plunge', 'plummet']], note: 'Words for a fall in a number or a price. Plunge and plummet are about equal.' },
    { id: 's33', grade: 9, words: ['suggest', 'urge', 'implore', 'beg'], ties: [['implore', 'beg']], note: 'Ways of asking someone to act, from offering an idea to pleading.' },
    { id: 's34', grade: 9, words: ['unusual', 'strange', 'bizarre', 'outlandish'], ties: [['bizarre', 'outlandish']], note: 'How far from normal something is.' },
    // ---- grades 11-12 (grade 11 band) ----
    { id: 's35', grade: 11, words: ['unhappy', 'sorrowful', 'despondent', 'anguished'], ties: [['despondent', 'anguished']], note: 'Words for sadness, from low spirits to deep pain.' },
    { id: 's36', grade: 11, words: ['reduce', 'diminish', 'eliminate', 'eradicate'], ties: [['reduce', 'diminish'], ['eliminate', 'eradicate']], note: 'Words for making less of something, ending with removing it all.' },
    { id: 's37', grade: 11, words: ['determined', 'persistent', 'tenacious', 'relentless'], ties: [['determined', 'persistent']], note: 'Words for not giving up, from firm purpose to never easing.' },
    { id: 's38', grade: 11, words: ['disagree', 'object', 'protest', 'revolt'], note: 'Ways of opposing something, from speaking up to rising against it.' },
    { id: 's39', grade: 11, words: ['tease', 'mock', 'ridicule', 'humiliate'], ties: [['mock', 'ridicule']], note: 'Ways of making fun of someone, from playful to cruel.' }
  ];

  // Threes: positive, negative, neutral, each naming nearly the same thing.
  var T = [
    // grade 6
    [6, 'slender', 'Suggests a graceful, pleasing thinness.', 'scrawny', 'Suggests thin and weak, not healthy.', 'thin', 'Just says there is little body weight.'],
    [6, 'curious', 'Suggests a healthy wish to learn.', 'nosy', 'Suggests poking into what is not your business.', 'interested', 'Says attention, with no praise or blame.'],
    [6, 'confident', 'Suggests a calm belief in yourself.', 'arrogant', 'Suggests thinking you are better than others.', 'sure', 'Says only that the person has no doubt.'],
    [6, 'youthful', 'Suggests energy and freshness.', 'childish', 'Suggests acting younger than your age in a silly way.', 'young', 'Only says how many years old.'],
    [6, 'fragrance', 'Suggests a pleasant smell.', 'stench', 'Suggests a smell that is hard to stand.', 'smell', 'Names a scent without saying if it is good.'],
    [6, 'cozy', 'Suggests small in a warm, comfortable way.', 'cramped', 'Suggests too small for comfort.', 'small', 'Says only that the space is not big.'],
    [6, 'vintage', 'Suggests old and valued.', 'outdated', 'Suggests old and no longer useful.', 'old', 'Says only that it has been around a while.'],
    // grade 7
    [7, 'celebrated', 'Suggests famous and admired for something good.', 'notorious', 'Suggests famous for something bad.', 'famous', 'Says only that many people know the name.'],
    [7, 'lively', 'Suggests fun and full of energy.', 'rowdy', 'Suggests loud and out of control.', 'busy', 'Says only that many things are happening.'],
    [7, 'home', 'Suggests a place of warmth and belonging.', 'shack', 'Suggests a small, run-down building.', 'house', 'Names a building where people live.'],
    [7, 'music', 'Suggests sound that is pleasant to hear.', 'racket', 'Suggests loud sound that is unpleasant.', 'sound', 'Names what the ear picks up.'],
    [7, 'chuckle', 'Suggests a warm, gentle laugh.', 'cackle', 'Suggests a harsh, unpleasant laugh.', 'laugh', 'Names the sound of amusement.'],
    // grade 8
    [8, 'grin', 'Suggests a wide, happy smile.', 'smirk', 'Suggests a smile that is smug or mocking.', 'smile', 'Names the expression with no attitude.'],
    [8, 'gaze', 'Suggests looking long and with feeling.', 'glare', 'Suggests looking with anger.', 'look', 'Names the act with no feeling.'],
    [8, 'inspire', 'Suggests lifting others up to act.', 'manipulate', 'Suggests steering people by tricks.', 'influence', 'Says only that one person changes what another does.'],
    [8, 'unique', 'Suggests one of a kind and special.', 'weird', 'Suggests odd in an unpleasant way.', 'unusual', 'Says only that it is not common.'],
    [8, 'leisurely', 'Suggests relaxed and pleasantly unrushed.', 'sluggish', 'Suggests slow from a lack of energy.', 'slow', 'Says only that it is not fast.'],
    // grades 9-10
    [9, 'discreet', 'Suggests careful not to reveal what should stay private.', 'secretive', 'Suggests hiding things for no good reason.', 'private', 'Says only that it is not shared with others.'],
    [9, 'venerable', 'Suggests old and worthy of respect.', 'decrepit', 'Suggests old and falling apart.', 'elderly', 'Says only that the person is old.'],
    [9, 'leader', 'Suggests someone people follow willingly.', 'dictator', 'Suggests someone who rules by force.', 'ruler', 'Names a person who holds power.'],
    // grades 11-12
    [11, 'reformer', 'Suggests someone who makes things better.', 'agitator', 'Suggests someone who stirs up trouble.', 'activist', 'Names someone who works for a cause.'],
    [11, 'reform', 'Suggests changing something to improve it.', 'tamper', 'Suggests changing something where one has no right.', 'alter', 'Says only that something is made different.']
  ];
  var CONNOTATION = [];
  T.forEach(function (t) {
    for (var k = 0; k < 3; k++) {
      CONNOTATION.push({ id: 'n' + CONNOTATION.length, grade: t[0], word: t[1 + 2 * k], tone: TONES[k].key, why: t[2 + 2 * k] });
    }
  });

  var has = Object.prototype.hasOwnProperty;
  function ladders() { return LADDERS.slice(); }
  function connotation() { return CONNOTATION.slice(); }

  /* word -> rank (0 for the mildest). A tied pair shares the lower rank, so a tied pair may sit in
     either order. */
  function ranks(l) {
    var r = {}, i;
    for (i = 0; i < l.words.length; i++) r[l.words[i]] = i;
    (l.ties || []).forEach(function (p) { r[p[1]] = Math.min(r[p[0]], r[p[1]]); r[p[0]] = r[p[1]]; });
    return r;
  }
  /* For a student order (an array of the ladder's words), one boolean per place: is the word there
     of the rank that place should hold? */
  function inPlace(l, order) {
    var r = ranks(l);
    return order.map(function (w, i) { return has.call(r, w) && r[w] === r[l.words[i]]; });
  }
  function isSolved(l, order) {
    return order.length === l.words.length && inPlace(l, order).every(Boolean);
  }

  /* Deterministic scramble from a number (used for the worksheet, so it prints the same twice); the
     result is never an accepted order. */
  function scramble(l, seed) {
    var n = l.words.length, a = l.words.slice(), s = (seed >>> 0) || 1, i, j, t;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (i = n - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    var tries = 0;
    while (isSolved(l, a) && tries++ < n) a.push(a.shift());
    if (isSolved(l, a)) a.reverse();
    return a;
  }

  /* Connotation rows in rounds of six: the rows keep their order (threes together), so a round is
     two threes. Returns an array of arrays. */
  function rounds(list, size) {
    var out = [], n = size || 6;
    for (var i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
    return out;
  }

  /* Why a ladder cannot be used, in words, or ''. */
  function checkLadder(l) {
    if (!l || !Array.isArray(l.words)) return 'no words';
    var n = l.words.length;
    if (n < 4 || n > 6) return 'a ladder has 4 to 6 words';
    var seen = {};
    for (var i = 0; i < n; i++) {
      if (typeof l.words[i] !== 'string' || !l.words[i].trim()) return 'an empty word';
      if (has.call(seen, l.words[i])) return 'a word repeats: ' + l.words[i];
      seen[l.words[i]] = i;
    }
    var ties = l.ties || [];
    for (var k = 0; k < ties.length; k++) {
      var p = ties[k];
      if (!Array.isArray(p) || p.length !== 2 || !has.call(seen, p[0]) || !has.call(seen, p[1])) return 'a tie names a word that is not on the ladder';
      if (Math.abs(seen[p[0]] - seen[p[1]]) !== 1) return 'a tie must be two neighbours: ' + p.join(', ');
    }
    return '';
  }

  global.CcShades = {
    TONES: TONES, LADDERS: LADDERS, CONNOTATION: CONNOTATION,
    ladders: ladders, connotation: connotation, ranks: ranks, inPlace: inPlace, isSolved: isSolved,
    scramble: scramble, rounds: rounds, checkLadder: checkLadder
  };
})(typeof window !== 'undefined' ? window : globalThis);
