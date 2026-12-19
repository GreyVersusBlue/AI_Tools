/* Daily Editing / DOL Warm-Up Generator (055): the "Edit the paragraph" tab's paragraphs, as data
   (improvement list E02 part 2).

   Publishes DegParagraphs = { LIST, get, forGrade, typesOf, problems }. A plain script; it needs
   nothing, and a pure-Node test loads it in a vm (test/paragraphs-logic.test.mjs).

   A record is
     { id, grade, title, broken: [sentence...], fixed: [sentence...],
       errors: [{ sentence, type, why }...] }
   broken and fixed are the SAME LENGTH and aligned by sentence: broken[i] is fixed[i] with its planted
   errors put in, and a sentence with no error is identical in both. `sentence` in an error is that
   sentence's number, counted from 1. `type` is a key of DegBank.LABELS (deg-bank.js), the same keys
   the sentence bank uses. `why` is one sentence, at most 25 words, naming the rule.
   Every paragraph has 4 to 6 sentences and 4 to 7 planted errors, each fixable on its own, with one
   right fix; the fixed paragraph is correct all through. 24 paragraphs, 8 for each of grades 6, 7
   and 8, topics original and neutral, no real person or class.

   The ids are 'p0' to 'p23' in this order. APPEND ONLY: nothing stores a paragraph id today (the tab
   keeps its place in memory only), but a later feature that does must find p5 where it was.
   Real curly quotes and apostrophes, as characters, never an HTML entity: the page sets every
   sentence with textContent.

   Two kinds of fix are a choice among right answers, and the key shows one of them: a comma splice
   or a fused sentence ("run-ons") is repaired with a conjunction or a semicolon, and a missing
   colon or semicolon stands for the break the sentence needed. The why names the rule, never the
   only way to meet it. */
(function (global) {
  'use strict';

  function P(id, grade, title, pairs, errs) {
    return {
      id: id,
      grade: grade,
      title: title,
      broken: pairs.map(function (p) { return p[0]; }),
      fixed: pairs.map(function (p) { return p[1]; }),
      errors: errs.map(function (e) { return { sentence: e[0], type: e[1], why: e[2] }; })
    };
  }

  var LIST = [
    /* ---------- grade 6 ---------- */
    P('p0', 6, 'The class garden', [
      ['last spring our class planted a garden behind the school.',
       'Last spring our class planted a garden behind the school.'],
      ['Every morning two students waters the plants before the bell rings.',
       'Every morning two students water the plants before the bell rings.'],
      ['By may the beans had climbed all the way up there poles.',
       'By May the beans had climbed all the way up their poles.'],
      ['Mrs. Patel said the garden was a success, she wanted to plant it again.',
       'Mrs. Patel said the garden was a success, and she wanted to plant it again.'],
      ['Next year we will plant pumpkins and invite our parents too see them grow',
       'Next year we will plant pumpkins and invite our parents to see them grow.']
    ], [
      [1, 'capitalization', 'Every sentence begins with a capital letter.'],
      [2, 'subject-verb', 'The plural subject students takes the plural verb water, not waters.'],
      [3, 'capitalization', 'Months are proper nouns, so they begin with a capital letter.'],
      [3, 'homophones', 'Use their, which shows that the poles belong to the beans; there names a place.'],
      [4, 'run-ons', 'Two complete sentences joined by only a comma make a comma splice; add a conjunction such as and.'],
      [5, 'homophones', 'Use to before a verb such as see; too means also or more than enough.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p1', 6, 'A trip to the library', [
      ['On saturday my brother and i walked to the library.',
       'On Saturday my brother and I walked to the library.'],
      ['The librarian showed us a shelf of books about space.',
       'The librarian showed us a shelf of books about space.'],
      ['Their was a long line at the desk, so we waited.',
       'There was a long line at the desk, so we waited.'],
      ['My brother checked out three books and I borrowed two',
       'My brother checked out three books, and I borrowed two.'],
      ['At closing time, Mom whispered, “it is time to go.”',
       'At closing time, Mom whispered, “It is time to go.”']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [1, 'capitalization', 'The word I is always a capital letter.'],
      [3, 'homophones', 'Use there to say that something exists; their shows that something belongs to them.'],
      [4, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [4, 'punctuation', 'A statement ends with a period.'],
      [5, 'dialogue', 'The first word inside a speaker’s quotation marks begins with a capital letter.']
    ]),

    P('p2', 6, 'Soccer practice', [
      ['Our soccer team practices on tuesday and thursday afternoons.',
       'Our soccer team practices on Tuesday and Thursday afternoons.'],
      ['Coach Rivera always starts with a warm-up lap around the field.',
       'Coach Rivera always starts with a warm-up lap around the field.'],
      ['Maya and Jonah is the fastest runners on the team.',
       'Maya and Jonah are the fastest runners on the team.'],
      ['Yesterday we stretched and then practice passing for twenty minutes.',
       'Yesterday we stretched and then practiced passing for twenty minutes.'],
      ['Its hard to stop smiling after a good game',
       'It’s hard to stop smiling after a good game.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so each begins with a capital letter.'],
      [1, 'capitalization', 'Days of the week are proper nouns, so each begins with a capital letter.'],
      [3, 'subject-verb', 'A subject joined by and is plural, so it takes the plural verb are.'],
      [4, 'verb-tense', 'Yesterday tells us the action is over, so the verb must be past tense: practiced.'],
      [5, 'homophones', 'Its shows ownership; it’s is short for it is, and the apostrophe stands for the missing letter.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p3', 6, 'A new hamster', [
      ['my sister got a hamster named Biscuit for her birthday.',
       'My sister got a hamster named Biscuit for her birthday.'],
      ['She keeps it’s cage next to her bed.',
       'She keeps its cage next to her bed.'],
      ['The hamster runs on its wheel all night, and she cant sleep.',
       'The hamster runs on its wheel all night, and she can’t sleep.'],
      ['Last night she move the cage into the hallway.',
       'Last night she moved the cage into the hallway.'],
      ['Now the hamster is quiet but my sister misses the squeaky wheel',
       'Now the hamster is quiet, but my sister misses the squeaky wheel.']
    ], [
      [1, 'capitalization', 'Every sentence begins with a capital letter.'],
      [2, 'homophones', 'Its with no apostrophe shows that the cage belongs to the hamster; it’s means it is.'],
      [3, 'punctuation', 'A contraction needs an apostrophe where letters are left out: can’t for cannot.'],
      [4, 'verb-tense', 'Last night tells us the action is over, so the verb must be past tense: moved.'],
      [5, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p4', 6, 'The bake sale', [
      ['The student council held a bake sale on friday morning.',
       'The student council held a bake sale on Friday morning.'],
      ['Everyone brought something sweet to sell.',
       'Everyone brought something sweet to sell.'],
      ['Ben shouted to the people walking by “Get your cookies here!”',
       'Ben shouted to the people walking by, “Get your cookies here!”'],
      ['By noon we had sold every cookie, we had to close early.',
       'By noon we had sold every cookie, so we had to close early.'],
      ['The council earned sixty dollars to by new playground balls',
       'The council earned sixty dollars to buy new playground balls.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [3, 'dialogue', 'Put a comma before a quotation that follows a speaking phrase such as shouted to the people walking by.'],
      [4, 'run-ons', 'A comma alone cannot join two complete sentences; add a conjunction such as so.'],
      [5, 'homophones', 'Use buy, meaning to purchase; by means near or through.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p5', 6, 'A rainy day', [
      ['it rained all morning, so our class stayed inside for recess.',
       'It rained all morning, so our class stayed inside for recess.'],
      ['We played board games and Ms. Kim read us a chapter of her favorite book.',
       'We played board games, and Ms. Kim read us a chapter of her favorite book.'],
      ['The book is about a girl who builds a boat out of cardboard.',
       'The book is about a girl who builds a boat out of cardboard.'],
      ['Nobody wanted Ms. Kim to stop reading when the bell rung.',
       'Nobody wanted Ms. Kim to stop reading when the bell rang.'],
      ['Zoe and me asked if we could borrow it',
       'Zoe and I asked if we could borrow it.']
    ], [
      [1, 'capitalization', 'Every sentence begins with a capital letter.'],
      [2, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [4, 'verb-tense', 'The past tense of ring is rang; rung is used with a helper such as had.'],
      [5, 'pronoun-case', 'Zoe and I is the subject of asked, so use the subject form I, not me.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p6', 6, 'Lunch in the cafeteria', [
      ['On wednesdays the cafeteria serves tacos for lunch.',
       'On Wednesdays the cafeteria serves tacos for lunch.'],
      ['Each of the tables have a number on it.',
       'Each of the tables has a number on it.'],
      ['Mateo and Lila carried there trays to table four.',
       'Mateo and Lila carried their trays to table four.'],
      ['Lila asked, “can I sit next to you?”',
       'Lila asked, “Can I sit next to you?”'],
      ['Mateo moved over and she sat down next to him',
       'Mateo moved over, and she sat down next to him.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [2, 'subject-verb', 'The subject each is singular, so it takes the singular verb has.'],
      [3, 'homophones', 'Use their, which shows that the trays belong to them; there names a place.'],
      [4, 'dialogue', 'The first word inside a speaker’s quotation marks begins with a capital letter.'],
      [5, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p7', 6, 'The school play', [
      ['our school play is about a dragon and a lost kite.',
       'Our school play is about a dragon and a lost kite.'],
      ['Rehearsals begin next monday after school.',
       'Rehearsals begin next Monday after school.'],
      ['I am playing a gentle dragon who is afraid of fire.',
       'I am playing a gentle dragon who is afraid of fire.'],
      ['Last week the director choose me for the part.',
       'Last week the director chose me for the part.'],
      ['My grandparents is coming to see the show on opening night',
       'My grandparents are coming to see the show on opening night.']
    ], [
      [1, 'capitalization', 'Every sentence begins with a capital letter.'],
      [2, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [4, 'verb-tense', 'Last week tells us the action is over, so the verb must be past tense: chose.'],
      [5, 'subject-verb', 'The plural subject grandparents takes the plural verb are, not is.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    /* ---------- grade 7 ---------- */
    P('p8', 7, 'A museum trip', [
      ['Our class visited the science museum on friday.',
       'Our class visited the science museum on Friday.'],
      ['We saw a model of the solar system and it was bigger than I expected.',
       'We saw a model of the solar system, and it was bigger than I expected.'],
      ['Mr. Alvarez our guide explained how the planets stay in orbit.',
       'Mr. Alvarez, our guide, explained how the planets stay in orbit.'],
      ['Dana and me bought postcards in the museums gift shop.',
       'Dana and I bought postcards in the museum’s gift shop.'],
      ['Everyone agreed that the trip were the best of the year.',
       'Everyone agreed that the trip was the best of the year.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [2, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [3, 'commas', 'Set off a describing phrase (an appositive) with a comma on each side.'],
      [4, 'pronoun-case', 'Dana and I is the subject, so use the subject form I, not me.'],
      [4, 'punctuation', 'A possessive noun needs an apostrophe: museum’s gift shop.'],
      [5, 'subject-verb', 'The singular subject trip takes the singular verb was.']
    ]),

    P('p9', 7, 'A winter storm', [
      ['When the snow started falling on monday morning we hoped for a snow day.',
       'When the snow started falling on Monday morning, we hoped for a snow day.'],
      ['At noon the principal announced that school would close early.',
       'At noon the principal announced that school would close early.'],
      ['However the buses could not leave until the roads were plowed.',
       'However, the buses could not leave until the roads were plowed.'],
      ['By afternoon everyones boots were soaked through.',
       'By afternoon everyone’s boots were soaked through.'],
      ['The storm had a big affect on our plans for the weekend.',
       'The storm had a big effect on our plans for the weekend.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [1, 'commas', 'Put a comma after an introductory clause that begins with a word such as when.'],
      [3, 'commas', 'Put a comma after an introductory word such as however.'],
      [4, 'punctuation', 'A possessive needs an apostrophe: everyone’s boots belong to everyone.'],
      [5, 'homophones', 'Effect is the noun for a result; affect is the verb meaning to change something.']
    ]),

    P('p10', 7, 'A recess basketball game', [
      ['The eighth graders and us played a friendly game at recess.',
       'The eighth graders and we played a friendly game at recess.'],
      ['Dev, our tallest player, blocked three shots in the first half.',
       'Dev, our tallest player, blocked three shots in the first half.'],
      ['Neither of the teams were ready to quit.',
       'Neither of the teams was ready to quit.'],
      ['At halftime the score was tied, nobody wanted to leave.',
       'At halftime the score was tied, and nobody wanted to leave.'],
      ['When the bell rang we all hurried back to class',
       'When the bell rang, we all hurried back to class.']
    ], [
      [1, 'pronoun-case', 'The eighth graders and we are the subject of played, so use the subject form we, not us.'],
      [3, 'subject-verb', 'Neither is singular, so it takes the singular verb was, even with teams after it.'],
      [4, 'run-ons', 'A comma alone cannot join two complete sentences; add a conjunction such as and.'],
      [5, 'commas', 'Put a comma after an introductory clause that begins with a word such as when.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p11', 7, 'Volunteering at the shelter', [
      ['Every saturday my cousin and I volunteer at the animal shelter.',
       'Every Saturday my cousin and I volunteer at the animal shelter.'],
      ['We walk the dogs, clean the cages, and feed the cats.',
       'We walk the dogs, clean the cages, and feed the cats.'],
      ['Their are always more dogs than there are volunteers.',
       'There are always more dogs than there are volunteers.'],
      ['One of the dogs, a shy terrier named Pip, were my favorite.',
       'One of the dogs, a shy terrier named Pip, was my favorite.'],
      ['Last week a family adopts Pip, and I felt both happy and sad',
       'Last week a family adopted Pip, and I felt both happy and sad.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [3, 'homophones', 'Use there to say that something exists; their shows that something belongs to them.'],
      [4, 'subject-verb', 'The subject is one, not dogs, so the verb must be singular: was.'],
      [5, 'verb-tense', 'Last week tells us the action is over, so adopts must be past tense: adopted.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p12', 7, 'A paper towel experiment', [
      ['In science class we tested which paper towel absorbs the most water.',
       'In science class we tested which paper towel absorbs the most water.'],
      ['My lab partner and me measured one cup of water for each towel.',
       'My lab partner and I measured one cup of water for each towel.'],
      ['First we weighed each towel then we soaked it for ten seconds.',
       'First we weighed each towel, and then we soaked it for ten seconds.'],
      ['The brand that absorbed the most water, was Brand C.',
       'The brand that absorbed the most water was Brand C.'],
      ['We was surprised because the cheapest towel did not win',
       'We were surprised because the cheapest towel did not win.']
    ], [
      [2, 'pronoun-case', 'My lab partner and I is the subject of measured, so use the subject form I, not me.'],
      [3, 'run-ons', 'Two complete sentences cannot run together with no punctuation; add a comma and a conjunction, or use a semicolon.'],
      [4, 'commas', 'Do not put a comma between a subject and its verb.'],
      [5, 'subject-verb', 'The plural subject we takes the plural verb were, not was.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p13', 7, 'Walking to school', [
      ['Every morning I walk to school with Chloe, who lives on my street.',
       'Every morning I walk to school with Chloe, who lives on my street.'],
      ['Yesterday we took the shortcut, that goes through the park.',
       'Yesterday we took the shortcut that goes through the park.'],
      ['The path was muddy and Chloe slipped near the creek.',
       'The path was muddy, and Chloe slipped near the creek.'],
      ['She laughed, I helped her up.',
       'She laughed, and I helped her up.'],
      ['mr. Dube noticed the mud when we leave footprints down the hall.',
       'Mr. Dube noticed the mud when we left footprints down the hall.']
    ], [
      [2, 'commas', 'A that clause tells which one you mean, so never put a comma before that.'],
      [3, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [4, 'run-ons', 'A comma alone cannot join two complete sentences; add a conjunction such as and.'],
      [5, 'capitalization', 'A title before a name, such as Mr., is part of the name, and every sentence begins with a capital letter.'],
      [5, 'verb-tense', 'Yesterday’s walk is over, so leave must be past tense: left.']
    ]),

    P('p14', 7, 'A surprise party', [
      ['My brother and I are planning a surprise party for Dads birthday.',
       'My brother and I are planning a surprise party for Dad’s birthday.'],
      ['We invited ten guests and asked each one to arrive by six o’clock.',
       'We invited ten guests and asked each one to arrive by six o’clock.'],
      ['Everyone have to park down the street so Dad won’t see the cars.',
       'Everyone has to park down the street so Dad won’t see the cars.'],
      ['“Please remember to whisper”, Mom told us.',
       '“Please remember to whisper,” Mom told us.'],
      ['When he walks in we will all yell, “surprise!”',
       'When he walks in, we will all yell, “Surprise!”']
    ], [
      [1, 'punctuation', 'A possessive noun needs an apostrophe: Dad’s birthday.'],
      [3, 'subject-verb', 'The subject everyone is singular, so it takes the singular verb has.'],
      [4, 'dialogue', 'A comma that ends a quotation goes inside the closing quotation marks.'],
      [5, 'commas', 'Put a comma after an introductory clause that begins with a word such as when.'],
      [5, 'dialogue', 'The first word inside a speaker’s quotation marks begins with a capital letter.']
    ]),

    P('p15', 7, 'The spring concert', [
      ['last thursday our school band performed at the spring concert.',
       'Last Thursday our school band performed at the spring concert.'],
      ['The trumpets played the opening, and then the drums join in.',
       'The trumpets played the opening, and then the drums joined in.'],
      ['I was nervous, however I played every note correctly.',
       'I was nervous; however, I played every note correctly.'],
      ['After the show my parents hugged me and told me that i was great',
       'After the show my parents hugged me and told me that I was great.'],
      ['Whose going to join the band next year?',
       'Who’s going to join the band next year?']
    ], [
      [1, 'capitalization', 'Every sentence begins with a capital letter.'],
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [2, 'verb-tense', 'The sentence tells what happened, so join must be past tense like played: joined.'],
      [3, 'semicolons', 'Use a semicolon before however when it joins two complete sentences, and a comma after it.'],
      [4, 'capitalization', 'The word I is always a capital letter.'],
      [4, 'punctuation', 'A statement ends with a period.'],
      [5, 'homophones', 'Use who’s, short for who is; whose shows ownership.']
    ]),

    /* ---------- grade 8 ---------- */
    P('p16', 8, 'A lighthouse tour', [
      ['Last summer my family toured a lighthouse on the coast of maine.',
       'Last summer my family toured a lighthouse on the coast of Maine.'],
      ['The keeper, a retired sailor named Mr. Okafor guided us up 112 steps.',
       'The keeper, a retired sailor named Mr. Okafor, guided us up 112 steps.'],
      ['At the top we could see for miles the water looked like hammered silver.',
       'At the top we could see for miles; the water looked like hammered silver.'],
      ['Mr. Okafor gave us one warning watch your heads on the way down.',
       'Mr. Okafor gave us one warning: watch your heads on the way down.'],
      ['Everybody laughed when my dad bump his head on the last beam, and he laughed loudest of all',
       'Everybody laughed when my dad bumped his head on the last beam, and he laughed loudest of all.']
    ], [
      [1, 'capitalization', 'The names of states are proper nouns, so they begin with a capital letter.'],
      [2, 'commas', 'A describing phrase (an appositive) needs a comma on each side; the closing comma is missing.'],
      [3, 'run-ons', 'Two complete sentences cannot run together; separate them with a semicolon or a period.'],
      [4, 'semicolons', 'Use a colon to introduce what a complete sentence announces, such as the warning.'],
      [5, 'verb-tense', 'Laughed tells us the story is in the past, so bump must be past tense: bumped.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p17', 8, 'Debate club', [
      ['Our debate club meets in room 12 every wednesday.',
       'Our debate club meets in room 12 every Wednesday.'],
      ['This weeks topic was whether students should wear uniforms.',
       'This week’s topic was whether students should wear uniforms.'],
      ['Priya argued that uniforms save money, Marcus argued that they limit self-expression.',
       'Priya argued that uniforms save money; Marcus argued that they limit self-expression.'],
      ['“I believe that choice builds responsibility,” said Marcus “and uniforms take that choice away.”',
       '“I believe that choice builds responsibility,” said Marcus, “and uniforms take that choice away.”'],
      ['The judges scored the round and Priya’s team won by two points.',
       'The judges scored the round, and Priya’s team won by two points.'],
      ['Afterward both teams shaked hands.',
       'Afterward both teams shook hands.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [2, 'punctuation', 'A possessive needs an apostrophe: the topic belongs to this week.'],
      [3, 'run-ons', 'A comma alone cannot join two complete sentences; use a semicolon or add a conjunction.'],
      [4, 'dialogue', 'When a quotation continues after the speaker tag, put a comma after the tag.'],
      [5, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [6, 'verb-tense', 'The past tense of shake is shook; shaked is not a word.']
    ]),

    P('p18', 8, 'A rainforest report', [
      ['The Amazon rainforest, which covers much of northern South America is home to a huge variety of plants and animals.',
       'The Amazon rainforest, which covers much of northern South America, is home to a huge variety of plants and animals.'],
      ['A single tree can shelter hundreds of insects, and each one have its own role in the forest.',
       'A single tree can shelter hundreds of insects, and each one has its own role in the forest.'],
      ['Its also home to jaguars, macaws, and river dolphins.',
       'It’s also home to jaguars, macaws, and river dolphins.'],
      ['Clearing land for cattle is a major threat, it destroys habitat quickly.',
       'Clearing land for cattle is a major threat; it destroys habitat quickly.'],
      ['Because the forest absorbs so much carbon dioxide protecting it matters for the whole planet.',
       'Because the forest absorbs so much carbon dioxide, protecting it matters for the whole planet.']
    ], [
      [1, 'commas', 'A clause that adds extra information needs a comma on each side; the closing comma is missing.'],
      [2, 'subject-verb', 'The subject each one is singular, so it takes the singular verb has.'],
      [3, 'homophones', 'It’s is short for it is; the apostrophe stands for the missing letter.'],
      [4, 'run-ons', 'A comma alone cannot join two complete sentences; use a semicolon or add a conjunction.'],
      [5, 'commas', 'Put a comma after an introductory clause that begins with a word such as because.']
    ]),

    P('p19', 8, 'A new school', [
      ['On my first day at Harbor Middle School I felt like everyone else already knew where to go.',
       'On my first day at Harbor Middle School, I felt like everyone else already knew where to go.'],
      ['The hallways were crowded, and I couldnt find room 214.',
       'The hallways were crowded, and I couldn’t find room 214.'],
      ['A girl named Imani noticed my schedule and says, “You’re in my math class.”',
       'A girl named Imani noticed my schedule and said, “You’re in my math class.”'],
      ['I followed her down the hall and we arrived just before the bell.',
       'I followed her down the hall, and we arrived just before the bell.'],
      ['Imani and me still eat lunch together every day.',
       'Imani and I still eat lunch together every day.']
    ], [
      [1, 'commas', 'Put a comma after a long introductory phrase.'],
      [2, 'punctuation', 'A contraction needs an apostrophe where letters are left out: couldn’t for could not.'],
      [3, 'verb-tense', 'The rest of the story is in the past, so says must be past tense: said.'],
      [4, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [5, 'pronoun-case', 'Imani and I is the subject of eat, so use the subject form I, not me.']
    ]),

    P('p20', 8, 'A river cleanup', [
      ['Last month, our neighborhood organized a cleanup of the river trail.',
       'Last month, our neighborhood organized a cleanup of the river trail.'],
      ['More than forty volunteers showed up and each of them brought gloves and bags',
       'More than forty volunteers showed up, and each of them brought gloves and bags.'],
      ['We filled twelve bags with trash, found an old bicycle tire, and pulled a shopping cart out of the water.',
       'We filled twelve bags with trash, found an old bicycle tire, and pulled a shopping cart out of the water.'],
      ['mayor Chen spoke briefly: she thanked the volunteers for there hard work.',
       'Mayor Chen spoke briefly: she thanked the volunteers for their hard work.'],
      ['By noon the trail look better than it had in years',
       'By noon the trail looked better than it had in years.']
    ], [
      [2, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [2, 'punctuation', 'A statement ends with a period.'],
      [4, 'capitalization', 'A title before a name, such as Mayor, is part of the name, and every sentence begins with a capital letter.'],
      [4, 'homophones', 'Use their, which shows that the work belongs to the volunteers; there names a place.'],
      [5, 'verb-tense', 'The cleanup is over, so look must be past tense: looked.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ]),

    P('p21', 8, 'The chess tournament', [
      ['The chess tournament began at nine o’clock and it lasted all day.',
       'The chess tournament began at nine o’clock, and it lasted all day.'],
      ['Neither Jorge nor his sisters was nervous about the first round.',
       'Neither Jorge nor his sisters were nervous about the first round.'],
      ['Jorge opened with a bold move, his opponent responded quickly.',
       'Jorge opened with a bold move, and his opponent responded quickly.'],
      ['After two hours of careful play Jorge realized he had made a mistake.',
       'After two hours of careful play, Jorge realized he had made a mistake.'],
      ['He tipped his king over and said, “good game.”',
       'He tipped his king over and said, “Good game.”']
    ], [
      [1, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [2, 'subject-verb', 'With neither and nor, the verb agrees with the nearer subject; sisters is plural, so use were.'],
      [3, 'run-ons', 'A comma alone cannot join two complete sentences; add a conjunction such as and.'],
      [4, 'commas', 'Put a comma after a long introductory phrase.'],
      [5, 'dialogue', 'The first word inside a speaker’s quotation marks begins with a capital letter.']
    ]),

    P('p22', 8, 'Sourdough on Sundays', [
      ['My grandmother bakes bread every sunday morning.',
       'My grandmother bakes bread every Sunday morning.'],
      ['She mixes the dough by hand and lets it rise for six hours',
       'She mixes the dough by hand and lets it rise for six hours.'],
      ['The kitchen smell wonderful by the time the loaf is ready.',
       'The kitchen smells wonderful by the time the loaf is ready.'],
      ['My brother and me always stand by the oven and wait.',
       'My brother and I always stand by the oven and wait.'],
      ['I never complain, after all, the crust is the best part.',
       'I never complain; after all, the crust is the best part.']
    ], [
      [1, 'capitalization', 'Days of the week are proper nouns, so they begin with a capital letter.'],
      [2, 'punctuation', 'A statement ends with a period.'],
      [3, 'subject-verb', 'The singular subject kitchen takes the singular verb smells.'],
      [4, 'pronoun-case', 'My brother and I is the subject of stand, so use the subject form I, not me.'],
      [5, 'semicolons', 'A comma alone cannot join two complete sentences; use a semicolon or a period before after all.']
    ]),

    P('p23', 8, 'A meteor shower', [
      ['Last august our family drove to a dark field outside town to watch a meteor shower.',
       'Last August our family drove to a dark field outside town to watch a meteor shower.'],
      ['A meteor shower happens when Earth passes threw the dust left behind by a comet.',
       'A meteor shower happens when Earth passes through the dust left behind by a comet.'],
      ['At first nothing seemed to be happening, then a bright streak crossed the sky.',
       'At first nothing seemed to be happening; then a bright streak crossed the sky.'],
      ['We stay until midnight and fell asleep in the car on the way home.',
       'We stayed until midnight and fell asleep in the car on the way home.'],
      ['It was the best night of the summer and I will never forget it',
       'It was the best night of the summer, and I will never forget it.']
    ], [
      [1, 'capitalization', 'Months are proper nouns, so they begin with a capital letter.'],
      [2, 'homophones', 'Use through, meaning from one side to the other; threw is the past tense of throw.'],
      [3, 'run-ons', 'A comma alone cannot join two complete sentences; use a semicolon or add a conjunction.'],
      [4, 'verb-tense', 'The sentence tells what happened, so stay must be past tense like fell: stayed.'],
      [5, 'commas', 'Put a comma before the conjunction that joins two complete sentences.'],
      [5, 'punctuation', 'A statement ends with a period.']
    ])
  ];

  function get(id) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return null;
  }

  /** The paragraphs for a grade; grade '', 'all' or null is all of them (the paragraphs are all grades 6 to 8, so
      the 9–10 and 11–12 bands of the Grade menu match none). */
  function forGrade(grade) {
    if (grade === '' || grade === 'all' || grade == null) return LIST.slice();
    return LIST.filter(function (p) { return p.grade === Number(grade); });
  }

  /** The distinct error types a paragraph plants, in the order they first appear. */
  function typesOf(p) {
    var seen = {}, out = [];
    p.errors.forEach(function (e) { if (!seen[e.type]) { seen[e.type] = true; out.push(e.type); } });
    return out;
  }

  /** Everything wrong with a record's shape, as sentences; [] when it is sound. `labels` is DegBank.LABELS. */
  function problems(p, labels) {
    var bad = [];
    if (!/^p\d+$/.test(p.id)) bad.push('id ' + p.id);
    if (p.grade !== 6 && p.grade !== 7 && p.grade !== 8) bad.push('grade ' + p.grade);
    if (p.broken.length !== p.fixed.length) bad.push('broken and fixed differ in length');
    if (p.broken.length < 4 || p.broken.length > 6) bad.push(p.broken.length + ' sentences');
    if (p.errors.length < 4 || p.errors.length > 7) bad.push(p.errors.length + ' errors');
    var per = {};
    p.errors.forEach(function (e) {
      if (e.sentence < 1 || e.sentence > p.broken.length || e.sentence !== Math.floor(e.sentence)) bad.push('error names sentence ' + e.sentence);
      if (!labels || !Object.prototype.hasOwnProperty.call(labels, e.type)) bad.push('unknown type ' + e.type);
      if (!e.why || e.why.split(/\s+/).length > 25) bad.push('why of sentence ' + e.sentence + ' is empty or over 25 words');
      per[e.sentence] = (per[e.sentence] || 0) + 1;
    });
    p.broken.forEach(function (b, i) {
      var n = per[i + 1] || 0;
      if (n && b === p.fixed[i]) bad.push('sentence ' + (i + 1) + ' has errors but is unchanged');
      if (!n && b !== p.fixed[i]) bad.push('sentence ' + (i + 1) + ' differs but names no error');
    });
    return bad;
  }

  global.DegParagraphs = { LIST: LIST, get: get, forGrade: forGrade, typesOf: typesOf, problems: problems };
})(typeof window !== 'undefined' ? window : globalThis);
