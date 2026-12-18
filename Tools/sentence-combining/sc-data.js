/* Sentence Combining & Types (131): the four sentence types and the two banks, as data.

   Publishes window.ScData = { TARGETS, PHRASE_TARGETS, COMBINE, TYPES, target(key), clauses(marked),
   plain(marked), checkMarked(sentence, type, marked), SHAPES, MARKERS, CONJUNCTIONS }. A plain script that needs nothing; sc-data.test.mjs
   runs it in a vm.

   TARGETS, in teaching order: { key, name, definition, rule }. The definitions are the E18
   spec's: simple, one independent clause (it may have a compound subject or predicate);
   compound, two or more independent clauses and no dependent clause; complex, one independent
   clause and one or more dependent clauses; compound-complex, two or more independent clauses
   and one or more dependent clauses. `rule` is the punctuation rule the reveal shows.

   COMBINE: { id, target, grade (6, 7 or 8), parts (2 or 3 short sentences on one topic),
   models (1 to 3 fully punctuated sentences of the target type, built from the parts), hint
   (the joining word or words), why (names the rule) }. Ten per target, grades 3/3/4.

   PHRASE_TARGETS (WE08, AI-434, high-school conventions): three more things to combine INTO, used by the
   Combine tab's target menu only: { key, name, definition, rule, task, write } like a TARGETS entry, plus the
   two lines the page says for it ('Combine these into ...', 'Write one sentence ...'). They are NOT sentence
   types: the Name the type tab, its four choices, SHAPES and checkMarked stay on the four above, and
   target(key) finds either kind. A phrase row's `hint` is a clue to the move, not a word of the model.
   COMBINE rows c40 to c69 are theirs: ten each (appositive c40 to c49, verbal c50 to c59, parallel c60 to c69),
   three at grade 8, four at grade 9 (grades 9–10) and three at grade 11 (grades 11–12) of
   _shared/grade-bands.js. The verbal rows all open with the phrase, so one comma rule covers them.

   TYPES: { id, sentence, type, grade, marked, why }. Twelve per type, four per grade. `marked`
   is the sentence with every clause in brackets, `[...]ind` for an independent clause and
   `[...]dep` for a dependent one; what lies outside the brackets is the joining words and the
   punctuation. Taking the brackets and labels out gives `sentence` back exactly (the test
   checks it). No clause sits inside another, so a dependent clause comes before or after the
   clause it belongs to, never in the middle of it, and no row uses a correlative pair or an
   elliptical clause. A simple or compound row has no word of MARKERS at all (so "after lunch"
   and "that day" are written round, not used), and every dependent clause starts with one.

   Every sentence was written for this tool. Ids are 'c' or 't' + a number and are never
   reused: append only. Part 1 of E18 (AI-203) ships both banks whole, checked by a second
   model (HISTORY.md). */
(function (global) {
  'use strict';

  var TARGETS = [
    {
      key: 'simple', name: 'Simple',
      definition: 'One independent clause. It may have a compound subject or a compound predicate.',
      rule: 'Join two subjects or two verbs with and and no comma. With three or more, put a comma after each item in the series.'
    },
    {
      key: 'compound', name: 'Compound',
      definition: 'Two or more independent clauses and no dependent clause.',
      rule: 'Put a comma before the coordinating conjunction (for, and, nor, but, or, yet, so) that joins two independent clauses, or join them with a semicolon.'
    },
    {
      key: 'complex', name: 'Complex',
      definition: 'One independent clause and one or more dependent clauses.',
      rule: 'Put a comma after a dependent clause that comes first. Use no comma before a dependent clause that follows the independent clause.'
    },
    {
      key: 'compound-complex', name: 'Compound-complex',
      definition: 'Two or more independent clauses and one or more dependent clauses.',
      rule: 'Use both rules: a comma before the coordinating conjunction between the independent clauses, and a comma after a dependent clause that comes first.'
    }
  ];

  var PHRASE_TARGETS = [
    {
      key: 'appositive', name: 'Appositive',
      definition: 'A noun or noun phrase placed beside another noun to rename or explain it.',
      rule: 'Set off a nonessential appositive with commas: one before it, and one after it unless it ends the sentence.',
      task: 'Combine these into one sentence with an appositive.',
      write: 'Write one sentence with an appositive'
    },
    {
      key: 'verbal', name: 'Participial / verbal phrase',
      definition: 'A phrase built on a verb form, a participle such as an -ing or -ed form, or an infinitive with to, that has no subject of its own.',
      rule: 'Put a comma after an introductory verbal phrase, and make the word right after the comma the one the phrase describes.',
      task: 'Combine these into one sentence that opens with a participial or verbal phrase.',
      write: 'Write one sentence that opens with a participial or verbal phrase'
    },
    {
      key: 'parallel', name: 'Parallel structure',
      definition: 'Matching words, phrases or clauses joined by and, or, or but, or by a pair such as not only and but also, each in the same grammatical form.',
      rule: 'Give every item in a pair or a series the same form, and put commas between three or more items.',
      task: 'Combine these into one sentence with parallel structure.',
      write: 'Write one sentence with parallel structure'
    }
  ];

  /* Words that begin a dependent clause in these banks. None appears anywhere in a simple or
     compound row of TYPES. */
  var MARKERS = ['after', 'although', 'as', 'because', 'before', 'even though', 'if', 'since', 'that',
    'though', 'unless', 'until', 'when', 'whenever', 'where', 'whereas', 'which', 'while', 'who', 'whom', 'whose'];
  var CONJUNCTIONS = ['for', 'and', 'nor', 'but', 'or', 'yet', 'so'];

  var COMBINE = [
    /* ---- simple: a compound subject or predicate ---- */
    { id: 'c0', target: 'simple', grade: 6, parts: ['Maya brought snacks.', 'Leo brought snacks too.'],
      models: ['Maya and Leo brought snacks.'], hint: 'and',
      why: 'Both sentences have the same predicate, so join the two subjects with and to make one compound subject. No comma is needed.' },
    { id: 'c1', target: 'simple', grade: 6, parts: ['The dog ran across the yard.', 'The dog jumped over the fence.'],
      models: ['The dog ran across the yard and jumped over the fence.'], hint: 'and',
      why: 'Both sentences have the same subject, so keep it once and join the two verbs with and. There is still one clause, so no comma goes before and.' },
    { id: 'c2', target: 'simple', grade: 6, parts: ['Our class planted tomatoes.', 'Our class watered them every morning.'],
      models: ['Our class planted tomatoes and watered them every morning.'], hint: 'and',
      why: 'One subject with two verbs makes a compound predicate. Two verbs joined by and take no comma.' },
    { id: 'c3', target: 'simple', grade: 7, parts: ['Apples grow in the orchard.', 'Pears grow in the orchard.', 'Plums grow in the orchard.'],
      models: ['Apples, pears, and plums grow in the orchard.'], hint: 'commas and and',
      why: 'Three subjects share one predicate. Items in a series of three are separated by commas, with and before the last.' },
    { id: 'c4', target: 'simple', grade: 7, parts: ['The goalie dove to her left.', 'She blocked the shot.'],
      models: ['The goalie dove to her left and blocked the shot.'], hint: 'and',
      why: 'She means the goalie, so the sentence needs one subject with two verbs. Two verbs joined by and take no comma.' },
    { id: 'c5', target: 'simple', grade: 7, parts: ['My brother can play the drums.', 'My sister can play the drums.'],
      models: ['My brother and my sister can play the drums.', 'My brother and sister can play the drums.'], hint: 'and',
      why: 'The predicate is the same, so join the subjects with and. A compound subject joined by and takes no comma.' },
    { id: 'c6', target: 'simple', grade: 8, parts: ['The scientists collected water samples.', 'They tested the samples for bacteria.', 'They recorded the results.'],
      models: ['The scientists collected water samples, tested them for bacteria, and recorded the results.'], hint: 'commas and and',
      why: 'One subject does three things, so the verbs form a series. Separate the three items with commas and put and before the last.' },
    { id: 'c7', target: 'simple', grade: 8, parts: ['The library offers free tutoring.', 'The community center offers free tutoring.'],
      models: ['The library and the community center offer free tutoring.'], hint: 'and',
      why: 'Join the two subjects with and. A compound subject joined by and is plural, so offers becomes offer.' },
    { id: 'c8', target: 'simple', grade: 8, parts: ['The volunteers swept the park paths.', 'They picked up litter near the pond.'],
      models: ['The volunteers swept the park paths and picked up litter near the pond.'], hint: 'and',
      why: 'They means the volunteers, so keep one subject and join the two verbs with and. One clause, so no comma.' },
    { id: 'c9', target: 'simple', grade: 8, parts: ['The band students practiced in the gym.', 'The choir students practiced in the gym.'],
      models: ['The band students and the choir students practiced in the gym.', 'The band and choir students practiced in the gym.'], hint: 'and',
      why: 'The predicate is the same, so join the subjects with and to make a compound subject. No comma is needed.' },

    /* ---- compound ---- */
    { id: 'c10', target: 'compound', grade: 6, parts: ['The bus was late.', 'We still made it to school on time.'],
      models: ['The bus was late, but we still made it to school on time.'], hint: 'but',
      why: 'Join two complete sentences with a comma and a coordinating conjunction such as but.' },
    { id: 'c11', target: 'compound', grade: 6, parts: ['It started to rain.', 'We moved the picnic inside.'],
      models: ['It started to rain, so we moved the picnic inside.', 'It started to rain; we moved the picnic inside.'], hint: 'so',
      why: 'Both parts are complete sentences. Join them with a comma before so, or with a semicolon.' },
    { id: 'c12', target: 'compound', grade: 6, parts: ['You can write your report by hand.', 'You can type it on a computer.'],
      models: ['You can write your report by hand, or you can type it on a computer.'], hint: 'or',
      why: 'Two complete sentences joined by or need a comma before or.' },
    { id: 'c13', target: 'compound', grade: 7, parts: ['Jamal studied for the test all week.', 'He felt ready on Friday.'],
      models: ['Jamal studied for the test all week, so he felt ready on Friday.', 'Jamal studied for the test all week, and he felt ready on Friday.'], hint: 'so',
      why: 'Each part has its own subject and verb, so put a comma before the coordinating conjunction that joins them.' },
    { id: 'c14', target: 'compound', grade: 7, parts: ['The trail was steep.', 'The view from the top was worth the climb.'],
      models: ['The trail was steep, but the view from the top was worth the climb.'], hint: 'but',
      why: 'Two independent clauses joined by but need a comma before but.' },
    { id: 'c15', target: 'compound', grade: 7, parts: ['Our team lost the first game.', 'We won the next three.'],
      models: ['Our team lost the first game, but we won the next three.', 'Our team lost the first game; we won the next three.'], hint: 'but',
      why: 'Join two independent clauses with a comma and but, or with a semicolon and no conjunction.' },
    { id: 'c16', target: 'compound', grade: 8, parts: ['The power went out during the storm.', 'The school kept the students in the gym.'],
      models: ['The power went out during the storm, so the school kept the students in the gym.'], hint: 'so',
      why: 'So joins two independent clauses here, so a comma goes before it.' },
    { id: 'c17', target: 'compound', grade: 8, parts: ['The experiment did not work the first time.', 'The class tried again with new batteries.'],
      models: ['The experiment did not work the first time, so the class tried again with new batteries.'], hint: 'so',
      why: 'Each part can stand alone, so join them with a comma before the coordinating conjunction so.' },
    { id: 'c18', target: 'compound', grade: 8, parts: ['Some birds fly south for the winter.', 'Others stay and survive the cold.'],
      models: ['Some birds fly south for the winter, but others stay and survive the cold.', 'Some birds fly south for the winter; others stay and survive the cold.'], hint: 'but',
      why: 'Join the two independent clauses with a comma and but, or with a semicolon. The and inside the second clause joins two verbs, so it takes no comma.' },
    { id: 'c19', target: 'compound', grade: 8, parts: ['The author wrote three drafts of the story.', 'Her editor still asked for changes.'],
      models: ['The author wrote three drafts of the story, yet her editor still asked for changes.'], hint: 'yet',
      why: 'Yet is a coordinating conjunction. When it joins two independent clauses, a comma goes before it.' },

    /* ---- complex ---- */
    { id: 'c20', target: 'complex', grade: 6, parts: ['The bell rang.', 'Everyone rushed to the door.'],
      models: ['When the bell rang, everyone rushed to the door.', 'Everyone rushed to the door when the bell rang.'], hint: 'when',
      why: 'When makes the bell rang a dependent clause. Put a comma after it when it comes first, and no comma when it comes last.' },
    { id: 'c21', target: 'complex', grade: 6, parts: ['We stayed inside.', 'It was very cold.'],
      models: ['We stayed inside because it was very cold.', 'Because it was very cold, we stayed inside.'], hint: 'because',
      why: 'Because it was very cold cannot stand alone. It takes a comma after it when it comes first, and none when it follows.' },
    { id: 'c22', target: 'complex', grade: 6, parts: ['Lena finished her homework.', 'Then she went outside to play.'],
      models: ['After Lena finished her homework, she went outside to play.', 'Lena went outside to play after she finished her homework.'], hint: 'after',
      why: 'After turns one sentence into a dependent clause. A comma follows it when it comes first, and no comma comes before it when it follows.' },
    { id: 'c23', target: 'complex', grade: 7, parts: ['The roads were icy.', 'The buses still ran on time.'],
      models: ['Although the roads were icy, the buses still ran on time.', 'The buses still ran on time although the roads were icy.'], hint: 'although',
      why: 'Although makes a dependent clause. Put a comma after it when it comes first, and none when it comes last.' },
    { id: 'c24', target: 'complex', grade: 7, parts: ['You water the plant every day.', 'It will grow tall.'],
      models: ['If you water the plant every day, it will grow tall.', 'The plant will grow tall if you water it every day.'], hint: 'if',
      why: 'If makes a dependent clause. A comma follows an if clause that comes first, and no comma comes before one that follows.' },
    { id: 'c25', target: 'complex', grade: 7, parts: ['We visited a museum.', 'The museum opened last spring.'],
      models: ['We visited a museum that opened last spring.'], hint: 'that',
      why: 'That replaces the second the museum and turns that sentence into a dependent clause describing museum. It follows the noun it describes with no comma.' },
    { id: 'c26', target: 'complex', grade: 8, parts: ['The coach gave a speech.', 'The players listened closely.'],
      models: ['While the coach gave a speech, the players listened closely.', 'The players listened closely while the coach gave a speech.'], hint: 'while',
      why: 'While makes a dependent clause. Put a comma after it when it comes first, and no comma when it follows the independent clause.' },
    { id: 'c27', target: 'complex', grade: 8, parts: ['We thanked the volunteer.', 'She organized the food drive.'],
      models: ['We thanked the volunteer who organized the food drive.'], hint: 'who',
      why: 'Who replaces she and turns that sentence into a dependent clause telling which volunteer. It needs no comma because it identifies the volunteer.' },
    { id: 'c28', target: 'complex', grade: 8, parts: ['The game will not start.', 'The field has to dry first.'],
      models: ['The game will not start until the field dries.', 'Until the field dries, the game will not start.'], hint: 'until',
      why: 'Until makes a dependent clause. A comma follows it when it comes first, and none comes before it when it follows.' },
    { id: 'c29', target: 'complex', grade: 8, parts: ['Mr. Lee explained the problem a second time.', 'Several students still looked confused.'],
      models: ['Even though Mr. Lee explained the problem a second time, several students still looked confused.', 'Several students still looked confused even though Mr. Lee explained the problem a second time.'], hint: 'even though',
      why: 'Even though makes a dependent clause. Put a comma after it when it comes first, and no comma before it when it follows.' },

    /* ---- compound-complex ---- */
    { id: 'c30', target: 'compound-complex', grade: 6, parts: ['The movie ended.', 'We cleaned up the popcorn.', 'Dad drove everyone home.'],
      models: ['When the movie ended, we cleaned up the popcorn, and Dad drove everyone home.'], hint: 'when, and',
      why: 'When the movie ended is a dependent clause, so a comma follows it. The two independent clauses are joined by a comma and and.' },
    { id: 'c31', target: 'compound-complex', grade: 6, parts: ['It was raining.', 'We wore our boots.', 'Our socks still got wet.'],
      models: ['We wore our boots because it was raining, but our socks still got wet.', 'Because it was raining, we wore our boots, but our socks still got wet.'], hint: 'because, but',
      why: 'Because makes one dependent clause, and but joins the two independent clauses with a comma before it.' },
    { id: 'c32', target: 'compound-complex', grade: 6, parts: ['The puppy is small.', 'It eats a lot.', 'It sleeps most of the day.'],
      models: ['Although the puppy is small, it eats a lot, and it sleeps most of the day.'], hint: 'although, and',
      why: 'The although clause comes first, so a comma follows it. A comma also goes before and, which joins the two independent clauses.' },
    { id: 'c33', target: 'compound-complex', grade: 7, parts: ['The doors opened.', 'Shoppers rushed inside.', 'The new game sold out in an hour.'],
      models: ['When the doors opened, shoppers rushed inside, and the new game sold out in an hour.'], hint: 'when, and',
      why: 'Put a comma after the introductory when clause, and a comma before and, which joins the two independent clauses.' },
    { id: 'c34', target: 'compound-complex', grade: 7, parts: ['We left early.', 'We wanted good seats.', 'The theater was already full.'],
      models: ['We left early because we wanted good seats, but the theater was already full.'], hint: 'because, but',
      why: 'The because clause follows the clause it belongs to, so no comma comes before it. A comma comes before but, which joins the two independent clauses.' },
    { id: 'c35', target: 'compound-complex', grade: 7, parts: ['You finish your chores.', 'You can go to the game.', 'You can invite a friend.'],
      models: ['If you finish your chores, you can go to the game, and you can invite a friend.'], hint: 'if, and',
      why: 'A comma follows the introductory if clause, and a comma goes before and, which joins the two independent clauses.' },
    { id: 'c36', target: 'compound-complex', grade: 8, parts: ['The scientist studied the data carefully.', 'She noticed a strange pattern.', 'She repeated the test.'],
      models: ['After the scientist studied the data carefully, she noticed a strange pattern, so she repeated the test.'], hint: 'after, so',
      why: 'The after clause comes first and takes a comma. So joins the two independent clauses, with a comma before it.' },
    { id: 'c37', target: 'compound-complex', grade: 8, parts: ['The river rose quickly.', 'The town built a wall of sandbags.', 'The water stayed out of the houses.'],
      models: ['When the river rose quickly, the town built a wall of sandbags, and the water stayed out of the houses.'], hint: 'when, and',
      why: 'The introductory when clause takes a comma after it. And joins the two independent clauses, so a comma goes before it.' },
    { id: 'c38', target: 'compound-complex', grade: 8, parts: ['Some students prefer to work alone.', 'Others learn best in groups.', 'Groups let them share ideas.'],
      models: ['Some students prefer to work alone, but others learn best in groups because they can share ideas.'], hint: 'but, because',
      why: 'A comma goes before but, which joins two independent clauses. The because clause follows its clause, so no comma comes before it.' },
    { id: 'c39', target: 'compound-complex', grade: 8, parts: ['The volcano had not erupted in years.', 'Scientists kept watching it.', 'Small earthquakes continued under it.'],
      models: ['The volcano had not erupted in years, but scientists kept watching it because small earthquakes continued under it.'], hint: 'but, because',
      why: 'But joins the two independent clauses, so it takes a comma before it. The because clause comes last and takes no comma.' },
    /* ---- WE08 (AI-434): phrase targets. Ten each: three at grade 8, four at 9 (grades 9–10), three at 11 (grades 11–12) ---- */
    /* appositive */
    { id: 'c40', target: 'appositive', grade: 8, parts: ['Ms. Rivera coaches our debate team.', 'Ms. Rivera is a retired lawyer.'],
      models: ['Ms. Rivera, a retired lawyer, coaches our debate team.'], hint: 'make the second sentence a renaming phrase',
      why: 'A retired lawyer renames Ms. Rivera, so it is an appositive, set off by a pair of commas.' },
    { id: 'c41', target: 'appositive', grade: 8, parts: ['We hiked Mount Whitney last summer.', 'Mount Whitney is the tallest peak in California.'],
      models: ['Last summer we hiked Mount Whitney, the tallest peak in California.'], hint: 'put the second sentence after the mountain’s name',
      why: 'The tallest peak in California renames Mount Whitney. It ends the sentence, so one comma comes before it.' },
    { id: 'c42', target: 'appositive', grade: 8, parts: ['The Nile flows through Egypt.', 'The Nile is the longest river in Africa.'],
      models: ['The Nile, the longest river in Africa, flows through Egypt.'], hint: 'make the second sentence a renaming phrase',
      why: 'The longest river in Africa renames the Nile in the middle of the sentence, so it takes a comma before and after.' },
    { id: 'c43', target: 'appositive', grade: 9, parts: ['Dr. Okafor will speak at our assembly.', 'Dr. Okafor is a marine biologist from the state university.'],
      models: ['Dr. Okafor, a marine biologist from the state university, will speak at our assembly.'], hint: 'rename Dr. Okafor with the second sentence',
      why: 'A marine biologist from the state university renames Dr. Okafor, so a pair of commas sets it off.' },
    { id: 'c44', target: 'appositive', grade: 9, parts: ['The Great Depression devastated millions of families.', 'The Great Depression was a severe economic downturn of the 1930s.'],
      models: ['The Great Depression, a severe economic downturn of the 1930s, devastated millions of families.'], hint: 'rename the subject, then give its verb',
      why: 'The appositive comes between the subject and its verb, so commas go on both sides of it.' },
    { id: 'c45', target: 'appositive', grade: 9, parts: ['The committee praised Elena’s essay.', 'Elena’s essay was a thoughtful analysis of immigration.'],
      models: ['The committee praised Elena’s essay, a thoughtful analysis of immigration.'], hint: 'put the second sentence after the noun it renames',
      why: 'A thoughtful analysis of immigration renames the essay and ends the sentence, so one comma comes before it.' },
    { id: 'c46', target: 'appositive', grade: 9, parts: ['Photosynthesis allows plants to store energy.', 'Photosynthesis is the process that uses sunlight to make sugar.'],
      models: ['Photosynthesis, the process that uses sunlight to make sugar, allows plants to store energy.'], hint: 'explain the subject with the second sentence',
      why: 'The process that uses sunlight to make sugar explains photosynthesis, so it is set off by a pair of commas.' },
    { id: 'c47', target: 'appositive', grade: 11, parts: ['Virginia Woolf wrote A Room of One’s Own.', 'Virginia Woolf was a leading modernist novelist.'],
      models: ['Virginia Woolf, a leading modernist novelist, wrote A Room of One’s Own.'], hint: 'rename the subject, then give its verb',
      why: 'A leading modernist novelist renames Virginia Woolf and is nonessential, so a pair of commas sets it off.' },
    { id: 'c48', target: 'appositive', grade: 11, parts: ['The Treaty of Versailles formally ended the First World War with Germany.', 'The Treaty of Versailles was a settlement that many historians blame for later unrest.'],
      models: ['The Treaty of Versailles, a settlement that many historians blame for later unrest, formally ended the First World War with Germany.'], hint: 'explain the subject with the second sentence',
      why: 'The settlement phrase renames the treaty. It sits between the subject and the verb, so it takes a pair of commas.' },
    { id: 'c49', target: 'appositive', grade: 11, parts: ['The city council approved the plan.', 'The plan was a compromise between developers and residents.'],
      models: ['The city council approved the plan, a compromise between developers and residents.'], hint: 'put the second sentence after the noun it renames',
      why: 'A compromise between developers and residents renames the plan and ends the sentence, so one comma comes before it.' },
    /* verbal */
    { id: 'c50', target: 'verbal', grade: 8, parts: ['Maya opened the door slowly.', 'Maya peeked inside the dark room.'],
      models: ['Opening the door slowly, Maya peeked inside the dark room.'], hint: 'turn the first verb into an -ing word',
      why: 'Opening the door slowly is a participial phrase that describes Maya, so a comma follows it and Maya comes right after.' },
    { id: 'c51', target: 'verbal', grade: 8, parts: ['The team hoped to win the title.', 'The team practiced every morning before school.'],
      models: ['Hoping to win the title, the team practiced every morning before school.'], hint: 'turn hoped into hoping',
      why: 'Hoping to win the title describes the team, so the team must come right after the comma that ends the phrase.' },
    { id: 'c52', target: 'verbal', grade: 8, parts: ['The dog heard thunder.', 'The dog hid under the bed.'],
      models: ['Hearing thunder, the dog hid under the bed.'], hint: 'turn the first verb into an -ing word',
      why: 'Hearing thunder is a participial phrase that describes the dog. A comma follows it, and the dog comes next.' },
    { id: 'c53', target: 'verbal', grade: 9, parts: ['The chef tasted the sauce.', 'The chef added a pinch of salt.'],
      models: ['Having tasted the sauce, the chef added a pinch of salt.'], hint: 'start with having and the first verb',
      why: 'Having tasted the sauce shows the action came first. It describes the chef, so a comma follows it and the chef comes next.' },
    { id: 'c54', target: 'verbal', grade: 9, parts: ['The old bridge was weakened by decades of floods.', 'The old bridge finally collapsed last spring.'],
      models: ['Weakened by decades of floods, the old bridge finally collapsed last spring.'], hint: 'start with the past participle',
      why: 'Weakened by decades of floods is a participial phrase that describes the bridge, so a comma follows it and the bridge comes next.' },
    { id: 'c55', target: 'verbal', grade: 9, parts: ['The class raised money for the animal shelter.', 'The class held a car wash.'],
      models: ['To raise money for the animal shelter, the class held a car wash.'], hint: 'start with to and the first verb',
      why: 'To raise money for the animal shelter is an infinitive phrase that gives the purpose. A comma follows it, and the class comes next.' },
    { id: 'c56', target: 'verbal', grade: 9, parts: ['Elena wanted to improve her essay.', 'Elena asked her teacher for feedback.'],
      models: ['Wanting to improve her essay, Elena asked her teacher for feedback.'], hint: 'turn wanted into wanting',
      why: 'Wanting to improve her essay describes Elena, so a comma follows the phrase and Elena comes right after it.' },
    { id: 'c57', target: 'verbal', grade: 11, parts: ['The senator reviewed the budget carefully.', 'The senator found three errors in the first section.'],
      models: ['Reviewing the budget carefully, the senator found three errors in the first section.'], hint: 'turn the first verb into an -ing word',
      why: 'Reviewing the budget carefully describes the senator, so a comma follows the phrase and the senator comes next.' },
    { id: 'c58', target: 'verbal', grade: 11, parts: ['The explorers confronted a harsh winter.', 'The explorers built a shelter of stone and driftwood.'],
      models: ['Confronting a harsh winter, the explorers built a shelter of stone and driftwood.'], hint: 'turn the first verb into an -ing word',
      why: 'Confronting a harsh winter describes the explorers, so a comma follows it and the explorers come next.' },
    { id: 'c59', target: 'verbal', grade: 11, parts: ['The author revised the ending twice.', 'The author submitted the manuscript to her editor.'],
      models: ['Having revised the ending twice, the author submitted the manuscript to her editor.'], hint: 'start with having and the first verb',
      why: 'Having revised the ending twice describes the author, so a comma follows the phrase and the author comes next.' },
    /* parallel */
    { id: 'c60', target: 'parallel', grade: 8, parts: ['Maria likes hiking.', 'Maria likes swimming.', 'Maria likes biking.'],
      models: ['Maria likes hiking, swimming, and biking.'], hint: 'keep likes once, then list three -ing words',
      why: 'Hiking, swimming, and biking are all -ing words, so the series is parallel. Commas separate three items.' },
    { id: 'c61', target: 'parallel', grade: 8, parts: ['The new gym is large.', 'The new gym is bright.', 'The new gym is clean.'],
      models: ['The new gym is large, bright, and clean.'], hint: 'keep is once, then list three describing words',
      why: 'Large, bright, and clean are all adjectives, so the series is parallel. Commas separate three items.' },
    { id: 'c62', target: 'parallel', grade: 8, parts: ['Our coach wants us to stretch before practice.', 'Our coach wants us to drink water.', 'Our coach wants us to sleep eight hours.'],
      models: ['Our coach wants us to stretch before practice, drink water, and sleep eight hours.'], hint: 'say wants us to once, then list three verbs',
      why: 'Stretch, drink, and sleep are all verbs that follow to, so the series is parallel. Commas separate three items.' },
    { id: 'c63', target: 'parallel', grade: 9, parts: ['Leo is a talented writer.', 'Leo is a gifted musician.'],
      models: ['Leo is both a talented writer and a gifted musician.'], hint: 'use both and and',
      why: 'Both and and join two matching noun phrases, a talented writer and a gifted musician. A pair needs no comma.' },
    { id: 'c64', target: 'parallel', grade: 9, parts: ['The mayor promised to lower taxes.', 'The mayor promised to repair roads.', 'The mayor promised to hire more teachers.'],
      models: ['The mayor promised to lower taxes, repair roads, and hire more teachers.'], hint: 'say promised to once, then list three verbs',
      why: 'Lower, repair, and hire are all verbs that follow to, so the series is parallel. Commas separate three items.' },
    { id: 'c65', target: 'parallel', grade: 9, parts: ['The experiment was fast.', 'The experiment was inexpensive.'],
      models: ['The experiment was not only fast but also inexpensive.'], hint: 'use not only and but also',
      why: 'Not only and but also join two matching adjectives, fast and inexpensive. A pair needs no comma.' },
    { id: 'c66', target: 'parallel', grade: 9, parts: ['Winning a debate requires research.', 'Winning a debate requires practice.', 'Winning a debate requires confidence.'],
      models: ['Winning a debate requires research, practice, and confidence.'], hint: 'say requires once, then list three nouns',
      why: 'Research, practice, and confidence are all nouns, so the series is parallel. Commas separate three items.' },
    { id: 'c67', target: 'parallel', grade: 11, parts: ['The report explained why the bridge failed.', 'The report explained how engineers missed the warning signs.', 'The report explained what the city should do next.'],
      models: ['The report explained why the bridge failed, how engineers missed the warning signs, and what the city should do next.'], hint: 'say explained once, then list three clauses',
      why: 'Why, how, and what each begin a clause that answers explained, so the series is parallel. Commas separate three items.' },
    { id: 'c68', target: 'parallel', grade: 11, parts: ['The author researched the era thoroughly.', 'The author interviewed survivors.'],
      models: ['The author not only researched the era thoroughly but also interviewed survivors.'], hint: 'use not only and but also before the verbs',
      why: 'Not only and but also join two matching verb phrases, so the pair is parallel. Put the correlative words right before the verbs.' },
    { id: 'c69', target: 'parallel', grade: 11, parts: ['A good leader listens carefully.', 'A good leader decides quickly.', 'A good leader accepts responsibility.'],
      models: ['A good leader listens carefully, decides quickly, and accepts responsibility.'], hint: 'say a good leader once, then list three verbs',
      why: 'Listens, decides, and accepts are all verbs with the same subject, so the series is parallel. Commas separate three items.' }
  ];

  var TYPES = [
    /* ---- simple ---- */
    { id: 't0', sentence: 'My cousin and I built a sandcastle on the beach.', type: 'simple', grade: 6,
      marked: '[My cousin and I built a sandcastle on the beach]ind.',
      why: 'One clause with a compound subject, my cousin and I, and one verb, built.' },
    { id: 't1', sentence: 'The cat stretched in the warm sun.', type: 'simple', grade: 6,
      marked: '[The cat stretched in the warm sun]ind.',
      why: 'One subject, the cat, and one verb, stretched: one independent clause.' },
    { id: 't2', sentence: 'Our class read a funny story about a lost dog.', type: 'simple', grade: 6,
      marked: '[Our class read a funny story about a lost dog]ind.',
      why: 'One subject and one verb. About a lost dog is a phrase, not a clause, because it has no subject or verb.' },
    { id: 't3', sentence: 'Ella wrapped the gift and wrote a card.', type: 'simple', grade: 6,
      marked: '[Ella wrapped the gift and wrote a card]ind.',
      why: 'One subject, Ella, with two verbs, wrapped and wrote: a compound predicate in one clause.' },
    { id: 't4', sentence: 'The hikers crossed the stream and climbed the rocky hill.', type: 'simple', grade: 7,
      marked: '[The hikers crossed the stream and climbed the rocky hill]ind.',
      why: 'One subject, the hikers, with a compound predicate, crossed and climbed. There is no second subject, so there is one clause.' },
    { id: 't5', sentence: 'Tall pine trees lined both sides of the road.', type: 'simple', grade: 7,
      marked: '[Tall pine trees lined both sides of the road]ind.',
      why: 'One subject, trees, and one verb, lined: one independent clause.' },
    { id: 't6', sentence: 'Basketball, soccer, and volleyball are popular at our school.', type: 'simple', grade: 7,
      marked: '[Basketball, soccer, and volleyball are popular at our school]ind.',
      why: 'The commas separate three subjects in a series. They share one verb, are, so there is one clause.' },
    { id: 't7', sentence: 'During the fire drill, everyone walked quietly to the field.', type: 'simple', grade: 7,
      marked: '[During the fire drill, everyone walked quietly to the field]ind.',
      why: 'During the fire drill is a prepositional phrase with no subject or verb. The one clause is everyone walked.' },
    { id: 't8', sentence: 'Carrying a heavy box of books, Mr. Patel climbed the stairs slowly.', type: 'simple', grade: 8,
      marked: '[Carrying a heavy box of books, Mr. Patel climbed the stairs slowly]ind.',
      why: 'Carrying a heavy box of books is a phrase with no subject of its own. The one clause is Mr. Patel climbed.' },
    { id: 't9', sentence: 'The students in the front row and their teacher laughed at the joke.', type: 'simple', grade: 8,
      marked: '[The students in the front row and their teacher laughed at the joke]ind.',
      why: 'A compound subject, the students and their teacher, shares one verb, laughed: one clause.' },
    { id: 't10', sentence: 'Without a map, the travelers followed the river south and reached the village by noon.', type: 'simple', grade: 8,
      marked: '[Without a map, the travelers followed the river south and reached the village by noon]ind.',
      why: 'One subject, the travelers, with two verbs, followed and reached. Without a map is a phrase, so there is one clause.' },
    { id: 't11', sentence: 'Our neighbor repaired the fence, painted the shed, and planted roses.', type: 'simple', grade: 8,
      marked: '[Our neighbor repaired the fence, painted the shed, and planted roses]ind.',
      why: 'The commas separate three verbs in a series, all done by one subject, our neighbor: one clause.' },

    /* ---- compound ---- */
    { id: 't12', sentence: 'I wanted pizza, but my sister wanted tacos.', type: 'compound', grade: 6,
      marked: '[I wanted pizza]ind, but [my sister wanted tacos]ind.',
      why: 'Two independent clauses joined by a comma and but, and no dependent clause.' },
    { id: 't13', sentence: 'The sun came out, and the snow began to melt.', type: 'compound', grade: 6,
      marked: '[The sun came out]ind, and [the snow began to melt]ind.',
      why: 'Each side of and has its own subject and verb and could stand alone: two independent clauses.' },
    { id: 't14', sentence: 'We can walk to the park, or we can ride our bikes.', type: 'compound', grade: 6,
      marked: '[We can walk to the park]ind, or [we can ride our bikes]ind.',
      why: 'Two independent clauses joined by a comma and or.' },
    { id: 't15', sentence: 'The puppy barked loudly, so I took it outside.', type: 'compound', grade: 6,
      marked: '[The puppy barked loudly]ind, so [I took it outside]ind.',
      why: 'So joins two clauses that could each stand alone, and there is no dependent clause.' },
    { id: 't16', sentence: 'The test was long, yet most students finished early.', type: 'compound', grade: 7,
      marked: '[The test was long]ind, yet [most students finished early]ind.',
      why: 'Yet is a coordinating conjunction joining two independent clauses.' },
    { id: 't17', sentence: 'Marcus forgot his lunch; his friend shared a sandwich with him.', type: 'compound', grade: 7,
      marked: '[Marcus forgot his lunch]ind; [his friend shared a sandwich with him]ind.',
      why: 'A semicolon joins two independent clauses with no conjunction.' },
    { id: 't18', sentence: 'The lights flickered, and then the whole house went dark.', type: 'compound', grade: 7,
      marked: '[The lights flickered]ind, and then [the whole house went dark]ind.',
      why: 'Two independent clauses joined by a comma and and. Then is an adverb and does not make a clause dependent.' },
    { id: 't19', sentence: 'Our garden produced many tomatoes, but the peppers never grew.', type: 'compound', grade: 7,
      marked: '[Our garden produced many tomatoes]ind, but [the peppers never grew]ind.',
      why: 'Two independent clauses joined by a comma and but.' },
    { id: 't20', sentence: 'The museum was crowded; however, we still saw every exhibit.', type: 'compound', grade: 8,
      marked: '[The museum was crowded]ind; however, [we still saw every exhibit]ind.',
      why: 'However is a transition, not a subordinating word, so both clauses are independent. The semicolon joins them.' },
    { id: 't21', sentence: 'The team practiced every day, and their hard work paid off in the final game.', type: 'compound', grade: 8,
      marked: '[The team practiced every day]ind, and [their hard work paid off in the final game]ind.',
      why: 'Two independent clauses, each with its own subject and verb, joined by a comma and and.' },
    { id: 't22', sentence: 'Some plants need full sun, but others grow better in the shade.', type: 'compound', grade: 8,
      marked: '[Some plants need full sun]ind, but [others grow better in the shade]ind.',
      why: 'Two independent clauses joined by a comma and but, with no dependent clause.' },
    { id: 't23', sentence: 'The speaker paused for a moment, and the audience waited in silence.', type: 'compound', grade: 8,
      marked: '[The speaker paused for a moment]ind, and [the audience waited in silence]ind.',
      why: 'Two independent clauses joined by a comma and and.' },

    /* ---- complex ---- */
    { id: 't24', sentence: 'When the bell rang, the students lined up at the door.', type: 'complex', grade: 6,
      marked: '[When the bell rang]dep, [the students lined up at the door]ind.',
      why: 'When the bell rang cannot stand alone, so it is dependent. The rest is the one independent clause.' },
    { id: 't25', sentence: 'We stayed inside because it was raining.', type: 'complex', grade: 6,
      marked: '[We stayed inside]ind [because it was raining]dep.',
      why: 'Because it was raining cannot stand alone. We stayed inside is the one independent clause.' },
    { id: 't26', sentence: 'If you finish early, you may read a book.', type: 'complex', grade: 6,
      marked: '[If you finish early]dep, [you may read a book]ind.',
      why: 'If makes the first clause dependent. You may read a book is the one independent clause.' },
    { id: 't27', sentence: 'The dog wagged its tail after I came home.', type: 'complex', grade: 6,
      marked: '[The dog wagged its tail]ind [after I came home]dep.',
      why: 'After I came home has a subject and a verb but cannot stand alone, so it is dependent.' },
    { id: 't28', sentence: 'Although the game started late, the crowd stayed until the final whistle.', type: 'complex', grade: 7,
      marked: '[Although the game started late]dep, [the crowd stayed until the final whistle]ind.',
      why: 'Although the game started late cannot stand alone, so it is dependent; the rest is the one independent clause. Until the final whistle has no verb, so it is a phrase.' },
    { id: 't29', sentence: 'I returned the book that I borrowed from the library.', type: 'complex', grade: 7,
      marked: '[I returned the book]ind [that I borrowed from the library]dep.',
      why: 'That I borrowed from the library describes the book and cannot stand alone, so it is a dependent clause.' },
    { id: 't30', sentence: 'Before the concert began, the band tuned their instruments.', type: 'complex', grade: 7,
      marked: '[Before the concert began]dep, [the band tuned their instruments]ind.',
      why: 'Before the concert began has a subject and a verb but cannot stand alone. The band tuned their instruments is the independent clause.' },
    { id: 't31', sentence: 'Our coach smiled when she saw the final score.', type: 'complex', grade: 7,
      marked: '[Our coach smiled]ind [when she saw the final score]dep.',
      why: 'When she saw the final score is a dependent clause that follows the one independent clause.' },
    { id: 't32', sentence: 'Unless the weather improves, the field trip will be postponed.', type: 'complex', grade: 8,
      marked: '[Unless the weather improves]dep, [the field trip will be postponed]ind.',
      why: 'Unless makes the first clause dependent. One independent clause follows it.' },
    { id: 't33', sentence: 'Our class met the scientist who discovered the fossil.', type: 'complex', grade: 8,
      marked: '[Our class met the scientist]ind [who discovered the fossil]dep.',
      why: 'Who discovered the fossil describes the scientist and cannot stand alone, so it is a dependent clause.' },
    { id: 't34', sentence: 'Since the bridge was closed, drivers took the long way around the lake.', type: 'complex', grade: 8,
      marked: '[Since the bridge was closed]dep, [drivers took the long way around the lake]ind.',
      why: 'Since means because here and makes the first clause dependent. Drivers took the long way is the one independent clause.' },
    { id: 't35', sentence: 'Although the hike was difficult, we kept going because the view was amazing.', type: 'complex', grade: 8,
      marked: '[Although the hike was difficult]dep, [we kept going]ind [because the view was amazing]dep.',
      why: 'Two dependent clauses, one with although and one with because, and only one independent clause, we kept going.' },

    /* ---- compound-complex ---- */
    { id: 't36', sentence: 'When the storm passed, we walked outside, and the street looked clean.', type: 'compound-complex', grade: 6,
      marked: '[When the storm passed]dep, [we walked outside]ind, and [the street looked clean]ind.',
      why: 'Two independent clauses joined by and, plus the dependent clause that begins with when.' },
    { id: 't37', sentence: 'I wanted to play, but I stayed home because I was sick.', type: 'compound-complex', grade: 6,
      marked: '[I wanted to play]ind, but [I stayed home]ind [because I was sick]dep.',
      why: 'But joins two independent clauses, and because I was sick is a dependent clause.' },
    { id: 't38', sentence: 'After we ate dinner, my brother washed the dishes, and I dried them.', type: 'compound-complex', grade: 6,
      marked: '[After we ate dinner]dep, [my brother washed the dishes]ind, and [I dried them]ind.',
      why: 'After we ate dinner is dependent, and and joins the two independent clauses that follow it.' },
    { id: 't39', sentence: 'The baby cried until his mom picked him up, and then he fell asleep.', type: 'compound-complex', grade: 6,
      marked: '[The baby cried]ind [until his mom picked him up]dep, and then [he fell asleep]ind.',
      why: 'Until his mom picked him up is a dependent clause, and and joins the two independent clauses.' },
    { id: 't40', sentence: 'If it snows tomorrow, school will close, and we will build a snowman.', type: 'compound-complex', grade: 7,
      marked: '[If it snows tomorrow]dep, [school will close]ind, and [we will build a snowman]ind.',
      why: 'The if clause is dependent, and and joins two independent clauses.' },
    { id: 't41', sentence: 'Our team scored first, but the other team won because their goalie made ten saves.', type: 'compound-complex', grade: 7,
      marked: '[Our team scored first]ind, but [the other team won]ind [because their goalie made ten saves]dep.',
      why: 'But joins two independent clauses, and the because clause is dependent.' },
    { id: 't42', sentence: 'Before the guests arrived, Dad cooked the rice, and Mom set the table.', type: 'compound-complex', grade: 7,
      marked: '[Before the guests arrived]dep, [Dad cooked the rice]ind, and [Mom set the table]ind.',
      why: 'Before the guests arrived is dependent, and two independent clauses are joined by and.' },
    { id: 't43', sentence: 'The library was quiet, so I finished the chapter that our teacher assigned.', type: 'compound-complex', grade: 7,
      marked: '[The library was quiet]ind, so [I finished the chapter]ind [that our teacher assigned]dep.',
      why: 'So joins two independent clauses, and that our teacher assigned is a dependent clause describing the chapter.' },
    { id: 't44', sentence: 'Although the experiment failed, the students learned a lot, and they planned a new test.', type: 'compound-complex', grade: 8,
      marked: '[Although the experiment failed]dep, [the students learned a lot]ind, and [they planned a new test]ind.',
      why: 'The although clause is dependent, and and joins two independent clauses.' },
    { id: 't45', sentence: 'The crowd cheered when the runner crossed the line; she had broken the school record.', type: 'compound-complex', grade: 8,
      marked: '[The crowd cheered]ind [when the runner crossed the line]dep; [she had broken the school record]ind.',
      why: 'The semicolon joins two independent clauses, and when the runner crossed the line is a dependent clause.' },
    { id: 't46', sentence: 'Because the river flooded, the farmers lost their crops, but the town helped them replant.', type: 'compound-complex', grade: 8,
      marked: '[Because the river flooded]dep, [the farmers lost their crops]ind, but [the town helped them replant]ind.',
      why: 'The because clause is dependent, and but joins two independent clauses.' },
    { id: 't47', sentence: 'The author signed books while fans waited in line, and she thanked every reader.', type: 'compound-complex', grade: 8,
      marked: '[The author signed books]ind [while fans waited in line]dep, and [she thanked every reader]ind.',
      why: 'While fans waited in line is a dependent clause, and and joins the two independent clauses.' }
  ];

  function target(key) {
    for (var i = 0; i < TARGETS.length; i++) if (TARGETS[i].key === key) return TARGETS[i];
    for (var j = 0; j < PHRASE_TARGETS.length; j++) if (PHRASE_TARGETS[j].key === key) return PHRASE_TARGETS[j];
    return null;
  }

  /* `marked` cut into pieces: [{ text, kind }] where kind is 'ind', 'dep' or '' (the joining
     words and punctuation between clauses). Returns null if the string is not well formed: an
     unclosed or nested bracket, a label other than ind or dep, or a stray bracket. */
  function clauses(marked) {
    if (typeof marked !== 'string') return null;
    var out = [], i = 0, s = marked;
    while (i < s.length) {
      var open = s.indexOf('[', i);
      var stray = s.indexOf(']', i);
      if (stray !== -1 && (open === -1 || stray < open)) return null;
      if (open === -1) { out.push({ text: s.slice(i), kind: '' }); break; }
      if (open > i) out.push({ text: s.slice(i, open), kind: '' });
      var close = s.indexOf(']', open + 1);
      if (close === -1) return null;
      var inner = s.slice(open + 1, close);
      if (inner.indexOf('[') !== -1 || !inner.trim()) return null;
      var label = s.slice(close + 1, close + 4);
      if (label !== 'ind' && label !== 'dep') return null;
      out.push({ text: inner, kind: label });
      i = close + 4;
    }
    return out;
  }

  /* The sentence a marked string spells, brackets and labels taken out ('' if malformed). */
  function plain(marked) {
    var c = clauses(marked);
    return c ? c.map(function (p) { return p.text; }).join('') : '';
  }

  /* How many independent and dependent clauses each type allows: [min ind, max ind, min dep, max dep].
     The definitions in TARGETS, as numbers. */
  var SHAPES = { simple: [1, 1, 0, 0], compound: [2, Infinity, 0, 0], complex: [1, 1, 1, Infinity],
    'compound-complex': [2, Infinity, 1, Infinity] };

  /* A teacher's own `marked` string, checked against the sentence and the type chosen for it (E18
     part 2, the add form). '' when it is good; otherwise the reason, in words a teacher can act on.
     It must be well formed (clauses()), spell the sentence exactly once the brackets and labels are
     taken out (plain()), and have the clauses the type's definition asks for. */
  function checkMarked(sentence, type, marked) {
    var c = clauses(marked);
    if (!c) return 'Put each clause in square brackets with ind or dep straight after the closing bracket, for example [we stayed inside]ind.';
    if (plain(marked) !== String(sentence == null ? '' : sentence).trim())
      return 'With the brackets and labels taken out, the marked version must be the sentence exactly, punctuation and capitals included.';
    var shape = SHAPES[type];
    if (!shape) return 'Choose one of the four types.';
    var ind = 0, dep = 0;
    c.forEach(function (p) { if (p.kind === 'ind') ind++; else if (p.kind === 'dep') dep++; });
    if (ind < shape[0] || ind > shape[1] || dep < shape[2] || dep > shape[3])
      return 'That marks ' + ind + ' independent and ' + dep + ' dependent clause' + (dep === 1 ? '' : 's') +
        ', which does not fit ' + target(type).name.toLowerCase() + ': ' + target(type).definition.charAt(0).toLowerCase() + target(type).definition.slice(1);
    return '';
  }

  global.ScData = { TARGETS: TARGETS, PHRASE_TARGETS: PHRASE_TARGETS, COMBINE: COMBINE, TYPES: TYPES, MARKERS: MARKERS, CONJUNCTIONS: CONJUNCTIONS,
    SHAPES: SHAPES, target: target, clauses: clauses, plain: plain, checkMarked: checkMarked };
})(typeof window !== 'undefined' ? window : globalThis);
