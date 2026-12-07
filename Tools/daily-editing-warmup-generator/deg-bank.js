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
      'A contraction needs an apostrophe where letters are left out, as in can’t and they’re; the pronoun I is always a capital.'],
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
      'Write it’s for it is, put a comma before so when it joins two sentences, and use an before a vowel sound.'],
    /* b11 */ ['can you pass me them books over their', 'Can you pass me those books over there?', 'homophones', 7,
      'Use there for a place and those, not them, before a noun such as books; end a question with a question mark.'],
    /* b12 */ ['my favorite subjects is math and science', 'My favorite subjects are math and science.', 'subject-verb', 7,
      'The verb agrees with the subject, subjects, not with the words after the verb, so the plural subject takes are.'],
    /* b13 */ ['he should of finished his homework last night', 'He should have finished his homework last night.', 'other', 7,
      'After should, could or would, write have; of only sounds like the short form should’ve.'],
    /* b14 */ ['the girls soccer team won they’re first game', 'The girls’ soccer team won their first game.', 'punctuation', 8,
      'A plural noun ending in s shows ownership with an apostrophe after the s, as in girls’; their, not they’re, shows ownership.'],
    /* b15 */ ['there is alot of homework this week', 'There is a lot of homework this week.', 'other', 6,
      'A lot is always written as two words.'],
    /* b16 */ ['who’s backpack is this laying on the floor', 'Whose backpack is this lying on the floor?', 'homophones', 8,
      'Use whose to ask who owns something, since who’s means who is; use lying, not laying, for something resting in place.'],
    /* b17 */ ['i walked to the store then i walked home', 'I walked to the store, and then I walked home.', 'run-ons', 7,
      'Two complete sentences cannot run together; join them with a comma and a conjunction such as and.'],
    /* b18 */ ['the weather were nice so we played outside', 'The weather was nice, so we played outside.', 'subject-verb', 7,
      'A singular subject such as weather takes a singular verb: was, not were.'],
    /* b19 */ ['neither of the boys have finished their test', 'Neither of the boys has finished his test.', 'subject-verb', 8,
      'Neither is singular, so it takes the singular verb has and the singular pronoun his, even when a plural noun follows of.'],
    /* b20 */ ['the game was close we won by one point', 'The game was close, and we won by one point.', 'run-ons', 7,
      'Join two complete sentences with a comma and a conjunction such as and, or split them with a period.'],
    /* b21 */ ['im going to bring my lunch box and my jacket', 'I’m going to bring my lunch box and my jacket.', 'punctuation', 6,
      'I’m is short for I am, so it needs an apostrophe where the a was left out, and a capital I.'],
    /* b22 */ ['the books on the top shelf is mine', 'The books on the top shelf are mine.', 'subject-verb', 7,
      'The verb agrees with the subject, books, not with shelf, the noun in the phrase between them.'],
    /* b23 */ ['every one of the students need a pencil', 'Every one of the students needs a pencil.', 'subject-verb', 8,
      'Every one is singular, so it takes a singular verb, needs, even though the plural students follows of.'],
    /* b24 */ ['My cousin Lena moved here in october.', 'My cousin Lena moved here in October.', 'capitalization', 6,
      'Capitalize the names of months, such as October.'],
    /* b25 */ ['Our science fair is on friday afternoon.', 'Our science fair is on Friday afternoon.', 'capitalization', 6,
      'Capitalize the days of the week, such as Friday.'],
    /* b26 */ ['Tomas speaks Spanish and english at home.', 'Tomas speaks Spanish and English at home.', 'capitalization', 6,
      'Capitalize the names of languages, such as English.'],
    /* b27 */ ['Jadens bike has a flat tire.', 'Jaden’s bike has a flat tire.', 'punctuation', 6,
      'Add an apostrophe and s to a singular noun to show ownership, as in Jaden’s bike.'],
    /* b28 */ ['Did you finish the science worksheet.', 'Did you finish the science worksheet?', 'punctuation', 6,
      'End a question with a question mark, not a period.'],
    /* b29 */ ['The puppy wagged it’s tail at the door.', 'The puppy wagged its tail at the door.', 'homophones', 6,
      'Use its, with no apostrophe, to show ownership; it’s means it is or it has.'],
    /* b30 */ ['The birds sings outside my window every morning.', 'The birds sing outside my window every morning.', 'subject-verb', 6,
      'A plural subject such as birds takes a plural verb, sing, without an s.'],
    /* b31 */ ['My little brother play soccer on Saturdays.', 'My little brother plays soccer on Saturdays.', 'subject-verb', 6,
      'A singular subject such as brother takes a verb that ends in s: plays.'],
    /* b32 */ ['It started to rain, we went inside.', 'It started to rain, so we went inside.', 'run-ons', 6,
      'A comma alone cannot join two complete sentences; add a conjunction such as so after the comma.'],
    /* b33 */ ['The bus was late I missed first period.', 'The bus was late, so I missed first period.', 'run-ons', 6,
      'Two complete sentences cannot run together; join them with a comma and a conjunction such as so.'],
    /* b34 */ ['Owen likes chess his sister likes checkers.', 'Owen likes chess, but his sister likes checkers.', 'run-ons', 6,
      'Join two complete sentences with a comma and a conjunction such as but, or make them two sentences.'],
    /* b35 */ ['The lake froze, we went skating.', 'The lake froze. We went skating.', 'run-ons', 6,
      'A comma cannot join two complete sentences; end the first with a period and start the second with a capital.'],
    /* b36 */ ['We packed apples grapes, and crackers.', 'We packed apples, grapes, and crackers.', 'commas', 6,
      'Use commas to separate three or more items in a list.'],
    /* b37 */ ['Maya please close the door.', 'Maya, please close the door.', 'commas', 6,
      'Use a comma after the name of a person you are speaking to directly.'],
    /* b38 */ ['The class trip is on April 12 2027.', 'The class trip is on April 12, 2027.', 'commas', 6,
      'Put a comma between the day and the year in a date.'],
    /* b39 */ ['Yes I finished my book report.', 'Yes, I finished my book report.', 'commas', 6,
      'Put a comma after an introductory word such as yes, no or well.'],
    /* b40 */ ['“Where is my pencil”? asked Leo.', '“Where is my pencil?” asked Leo.', 'dialogue', 6,
      'A question mark that belongs to the quoted question goes inside the closing quotation marks.'],
    /* b41 */ ['Ava said, “the bus is here.”', 'Ava said, “The bus is here.”', 'dialogue', 6,
      'A quotation that is a complete sentence begins with a capital letter, even in the middle of a sentence.'],
    /* b42 */ ['Coach Dunn said, Run two more laps.', 'Coach Dunn said, “Run two more laps.”', 'dialogue', 6,
      'Put quotation marks around a speaker’s exact words.'],
    /* b43 */ ['Mom asked “Did you feed the cat?”', 'Mom asked, “Did you feed the cat?”', 'dialogue', 6,
      'Put a comma after a speaker tag such as Mom asked when it comes before the quotation.'],
    /* b44 */ ['Jada and me painted the poster.', 'Jada and I painted the poster.', 'pronoun-case', 6,
      'Use the subject pronoun I when you are one of the people doing the action.'],
    /* b45 */ ['The coach picked Ben and I for the relay.', 'The coach picked Ben and me for the relay.', 'pronoun-case', 6,
      'Use the object pronoun me when you receive the action; try the sentence without Ben to check.'],
    /* b46 */ ['Us students planted a garden.', 'We students planted a garden.', 'pronoun-case', 6,
      'Use we, a subject pronoun, before a noun that is the subject: we students, not us students.'],
    /* b47 */ ['Him and his dad built a birdhouse.', 'He and his dad built a birdhouse.', 'pronoun-case', 6,
      'Use the subject pronoun he, not him, for a person doing the action.'],
    /* b48 */ ['Yesterday we swim in the lake.', 'Yesterday we swam in the lake.', 'verb-tense', 6,
      'Yesterday shows the action is past, so use the past tense, swam.'],
    /* b49 */ ['Kira has went to the library.', 'Kira has gone to the library.', 'verb-tense', 6,
      'After has or have, use the past participle gone, not went.'],
    /* b50 */ ['The pond freezed last night.', 'The pond froze last night.', 'verb-tense', 6,
      'Freeze is an irregular verb; its past tense is froze, not freezed.'],
    /* b51 */ ['Tomorrow we went to the science museum.', 'Tomorrow we will go to the science museum.', 'verb-tense', 6,
      'Tomorrow points to the future, so use a future verb such as will go.'],
    /* b52 */ ['We stayed inside. Because it was snowing.', 'We stayed inside because it was snowing.', 'fragments', 6,
      'A clause that begins with because cannot stand alone; join it to the sentence before it.'],
    /* b53 */ ['Lucas found a shell. On the sandy beach.', 'Lucas found a shell on the sandy beach.', 'fragments', 6,
      'A phrase such as on the sandy beach has no subject or verb, so join it to the sentence.'],
    /* b54 */ ['Running down the hall. Theo dropped his book.', 'Running down the hall, Theo dropped his book.', 'fragments', 6,
      'An -ing phrase is not a sentence; join it to the sentence that follows with a comma.'],
    /* b55 */ ['My aunt has two pets. A parrot and a turtle.', 'My aunt has two pets, a parrot and a turtle.', 'fragments', 6,
      'A list with no verb cannot stand alone; attach it to the sentence it explains.'],
    /* b56 */ ['My favorite colors are: blue and green.', 'My favorite colors are blue and green.', 'semicolons', 6,
      'Do not put a colon between a verb and the words that complete it.'],
    /* b57 */ ['You need three things a pen, paper, and tape.', 'You need three things: a pen, paper, and tape.', 'semicolons', 6,
      'Use a colon after a complete sentence to introduce a list.'],
    /* b58 */ ['We ate lunch; after the game ended.', 'We ate lunch after the game ended.', 'semicolons', 6,
      'A semicolon joins two complete sentences; after the game ended cannot stand alone, so drop the semicolon.'],
    /* b59 */ ['The sun set, the stars came out.', 'The sun set; the stars came out.', 'semicolons', 6,
      'Use a semicolon to join two closely related complete sentences without a conjunction.'],
    /* b60 */ ['my dog loves to chase it’s ball.', 'My dog loves to chase its ball.', 'mixed', 6,
      'Begin a sentence with a capital letter, and use its, without an apostrophe, to show ownership.'],
    /* b61 */ ['Her and Ava was late to class today.', 'She and Ava were late to class today.', 'mixed', 6,
      'Use the subject pronoun she, and a plural subject such as she and Ava takes were, not was.'],
    /* b62 */ ['We goed to the park on saturday.', 'We went to the park on Saturday.', 'mixed', 6,
      'The past tense of go is went, and the days of the week begin with capital letters.'],
    /* b63 */ ['“Is lunch ready” asked kofi.', '“Is lunch ready?” asked Kofi.', 'mixed', 6,
      'A quoted question ends with a question mark inside the quotation marks, and a person’s name begins with a capital.']
  ];

  global.DegBank = { LABELS: LABELS, ROWS: ROWS };
})(typeof window !== 'undefined' ? window : globalThis);
