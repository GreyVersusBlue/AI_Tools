/* Daily Editing / DOL Warm-Up Generator (055): the built-in sentences, as data.
   Until v763 these rows sat in the page's inline script as BUILTIN. They are
   here, word for word, so the bank can grow (improvement list E01) without the
   page growing with it, and so a pure-Node test can read every row
   (test/bank-logic.test.mjs, which loads this file in a vm).
   Publishes DegBank = { LABELS, ROWS }. A plain script; it needs nothing.

   LABELS maps an error-type key to the name a teacher sees. Every category
   menu on the page (Error type, Add a sentence, the bulk import's default,
   the week's two foci, a custom sentence's own menu) is built from it, so the
   lists cannot drift. A key is stored on a teacher's own sentences
   (deg_custom_v1) and travels in a share link, so a key is never renamed or
   taken out; a label may be reworded. 'pronouns' and 'other' are the old
   types: the built-in rows filed under them keep them, and so do a teacher's.

   A row is [broken, fixed, category, grade, why]:
     broken    the sentence as projected, with the error in it
     fixed     the corrected sentence, which is the answer key
     category  a key of LABELS
     grade     6, 7 or 8: the grade the sentence is pitched at (the Grade menu)
     why       one sentence, at most 25 words, naming the rule (shown on Reveal
               and, unless the teacher turns it off, in the printed key)
   The page's id for a row is 'b' + its place in ROWS, and a teacher's hidden
   list ('deg_hidden_v1') and the no-repeat rotation ('deg_seen_v1') hold
   those ids. So APPEND ONLY: a row put in above another, or taken out, would
   hide the wrong sentence for everyone who has hidden one. b0 to b23 are the
   original twenty-four (their wording is improvement F1's, AI-94); their grade
   and why came with E01 part A (v763). Real curly quotes and apostrophes, as
   characters, never an HTML entity: the page sets every sentence with
   textContent or escapes it. */
(function (global) {
  'use strict';

  var LABELS = {
    capitalization: 'Capitalization',
    punctuation: 'Punctuation & Apostrophes',
    homophones: 'Homophones',
    'subject-verb': 'Subject-Verb Agreement',
    'run-ons': 'Run-ons & Comma Splices',
    pronouns: 'Pronouns',
    commas: 'Comma Rules',
    dialogue: 'Dialogue & Quotations',
    'pronoun-case': 'Pronoun Case & Agreement',
    'verb-tense': 'Verb Tense & Form',
    fragments: 'Sentence Fragments',
    semicolons: 'Semicolons & Colons',
    mixed: 'Mixed (two types)',
    other: 'Other'
  };

  var ROWS = [
    /* b0 */ ['their going to the movies tonight', 'They’re going to the movies tonight.', 'homophones', 6,
      'Use they’re, short for they are, before a verb such as going; their shows that something belongs to them.'],
    /* b1 */ ['the dog chased its tail for an hour', 'The dog chased its tail for an hour.', 'capitalization', 6,
      'Every sentence begins with a capital letter, and a statement ends with a period.'],
    /* b2 */ ['your the best friend ive ever had', 'You’re the best friend I’ve ever had.', 'homophones', 6,
      'Use you’re, short for you are, where the sentence needs a verb; your shows that something belongs to you.'],
    /* b3 */ ['i cant believe theyre already here', 'I can’t believe they’re already here.', 'punctuation', 6,
      'A contraction needs an apostrophe where letters are left out: can’t for cannot, they’re for they are.'],
    /* b4 */ ['me and him went to the game yesterday', 'He and I went to the game yesterday.', 'pronouns', 6,
      'Use subject pronouns such as he and I for the people doing the action, and name yourself last.'],
    /* b5 */ ['the students was working quietly on there project', 'The students were working quietly on their project.', 'subject-verb', 6,
      'A plural subject such as students takes a plural verb: were, not was.'],
    /* b6 */ ['she dont know where the book is', 'She doesn’t know where the book is.', 'subject-verb', 6,
      'A singular subject such as she takes doesn’t (does not); don’t goes with I, you, we and they.'],
    /* b7 */ ['we seen that movie last weekend', 'We saw that movie last weekend.', 'other', 6,
      'Seen needs a helping verb such as have or had; for a simple past action, use saw.'],
    /* b8 */ ['the teacher gave us are homework early', 'The teacher gave us our homework early.', 'homophones', 6,
      'Use our to show that something belongs to us; are is a verb.'],
    /* b9 */ ['everyone brought there own lunch today', 'Everyone brought their own lunch today.', 'homophones', 7,
      'Use their to show that something belongs to people; there names a place.'],
    /* b10 */ ['its going to rain later so bring a umbrella', 'It’s going to rain later, so bring an umbrella.', 'punctuation', 7,
      'Write it’s, with an apostrophe, for it is, and put a comma before so when it joins two complete sentences.'],
    /* b11 */ ['can you pass me them books over their', 'Can you pass me those books over there?', 'homophones', 7,
      'Use there for a place and their for ownership, and end a question with a question mark.'],
    /* b12 */ ['my favorite subjects is math and science', 'My favorite subjects are math and science.', 'subject-verb', 7,
      'The verb agrees with the subject, subjects, not with the words after the verb, so the plural subject takes are.'],
    /* b13 */ ['he should of finished his homework last night', 'He should have finished his homework last night.', 'other', 7,
      'After should, could or would, write have; of only sounds like the short form should’ve.'],
    /* b14 */ ['the girls soccer team won they’re first game', 'The girls’ soccer team won their first game.', 'punctuation', 8,
      'A plural noun that ends in s shows ownership with an apostrophe after the s, as in girls’ team.'],
    /* b15 */ ['there is alot of homework this week', 'There is a lot of homework this week.', 'other', 6,
      'A lot is always written as two words.'],
    /* b16 */ ['who’s backpack is this laying on the floor', 'Whose backpack is this lying on the floor?', 'homophones', 8,
      'Use whose to ask who owns something; who’s is short for who is.'],
    /* b17 */ ['i walked to the store then i walked home', 'I walked to the store, and then I walked home.', 'run-ons', 7,
      'Two complete sentences cannot run together; join them with a comma and a conjunction such as and.'],
    /* b18 */ ['the weather were nice so we played outside', 'The weather was nice, so we played outside.', 'subject-verb', 7,
      'A singular subject such as weather takes a singular verb: was, not were.'],
    /* b19 */ ['neither of the boys have finished their test', 'Neither of the boys has finished his test.', 'subject-verb', 8,
      'Neither is singular, so it takes a singular verb, has, even when a plural noun follows of.'],
    /* b20 */ ['the game was close we won by one point', 'The game was close, and we won by one point.', 'run-ons', 7,
      'Join two complete sentences with a comma and a conjunction such as and, or split them with a period.'],
    /* b21 */ ['im going to bring my lunch box and my jacket', 'I’m going to bring my lunch box and my jacket.', 'punctuation', 6,
      'I’m is short for I am, so it needs an apostrophe where the a was left out, and a capital I.'],
    /* b22 */ ['the books on the top shelf is mine', 'The books on the top shelf are mine.', 'subject-verb', 7,
      'The verb agrees with the subject, books, not with shelf, the noun in the phrase between them.'],
    /* b23 */ ['every one of the students need a pencil', 'Every one of the students needs a pencil.', 'subject-verb', 8,
      'Every one is singular, so it takes a singular verb, needs, even though the plural students follows of.']
  ];

  global.DegBank = { LABELS: LABELS, ROWS: ROWS };
})(typeof window !== 'undefined' ? window : globalThis);
