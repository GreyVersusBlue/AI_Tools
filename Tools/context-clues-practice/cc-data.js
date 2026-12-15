/* Context Clues & Word Parts Practice (135): the clue sentences, the word parts and the checked
   words, as data, with the pure helpers the page and the suites share (improvement list E19).

   Publishes window.CcData = { TYPES, CLUES, PARTS, COMBOS, RULES, type(), rows(), find(),
   targetRange(), clueRange(), join(), combo(), hubParts(), menu() }. A plain script that needs
   nothing and stores nothing; cc-data.test.mjs runs it in a vm.

   TYPES, in teaching order: { key, name, definition, spot }: definition, synonym, antonym,
   example, inference. `spot` is the "how to spot it" line the reveal shows.

   CLUES: { id, grade, sentence, target, meaning, clueType, clue, why }, as the E19 spec writes
   them. `clue` is an exact substring of `sentence` (the words the reveal marks); `target`
   occurs in it as a whole word (case aside: 'erosion' is found in "Erosion is"); the two never
   overlap. The ids are 'k' + index and the list is APPEND ONLY: never reorder, delete or
   insert a row (a teacher's hidden list in ccp_hidden_v1 names rows by id). Twelve rows per clue
   type: three for grade 6, three for grade 7 and two for grade 8, then two for each band of
   _shared/grade-bands.js, grade 9 (grades 9–10) and grade 11 (grades 11–12) (WE09, AI-382: k40-k59,
   appended, checked by a second model). k0, k1 and k2 are the spec's own three examples.

   PARTS: { kind: 'prefix' | 'root' | 'suffix', part, meaning }: the built-in menus, so the
   builder works with no word list at all. Every part a COMBOS row uses is here. A "root" is
   either a Greek or Latin root (port, dict) or a base word (happy, care), as the spec's own
   example (un + happy + ness) has it.

   COMBOS: { prefix, root, suffix, rule, word, meaning }, 60 real words; '' is "none". `word`
   is exactly join(prefix, root, suffix, rule) (cc-data.test.mjs holds all 60), and each was
   checked against a dictionary by a second model (HISTORY.md, AI-220). RULES:
     none    the parts join as they are (care + ful, move + ment)
     drop-e  the root's final e goes before a suffix that starts with a vowel (use + able)
     y-to-i  a consonant + y root changes y to i before the suffix (happy + ness)
     double  a short root ending consonant-vowel-consonant doubles its last letter before a
             suffix that starts with a vowel (run + er)
   The builder calls a word checked only when its three parts are a COMBOS row. Any other pick
   shows the parts' meanings and "Not checked against a dictionary", never a word.

   hubParts(lists) reads the teacher's 040 word lists ([{ name, words }], WordList's shape) and
   keeps every word whose partOfSpeech is prefix, suffix or root, as a part with its definition
   for a meaning; menu(kind, hub) is PARTS of that kind then the hub's parts that PARTS lacks.
   Both are pure: the page reads the lists through WordList and stores nothing of them.

   Every sentence and every word's meaning here was written for this tool (AI-220, 2026-12-06):
   nothing is quoted from a book or a published list. Topics are school, nature and sport, with
   no brands and no real people. */
(function (global) {
  'use strict';

  var TYPES = [
    {
      key: 'definition', name: 'Definition',
      definition: 'The sentence tells you what the word means.',
      spot: 'Look for “is”, “means”, “which means”, “that is” or “or”, or a meaning set off by commas or dashes right after the word.'
    },
    {
      key: 'synonym', name: 'Synonym',
      definition: 'Another word or phrase nearby means about the same thing.',
      spot: 'Look for an easier word that describes the same person or thing, often after and, also or just as.'
    },
    {
      key: 'antonym', name: 'Antonym',
      definition: 'A word or phrase nearby means the opposite.',
      spot: 'Look for a contrast signal such as unlike, but, instead of, while or although.'
    },
    {
      key: 'example', name: 'Example',
      definition: 'The sentence gives examples of what the word names.',
      spot: 'Look for such as, like, including, for example or for instance, then ask what the examples have in common.'
    },
    {
      key: 'inference', name: 'Inference',
      definition: 'Details in the sentence let you figure out the meaning.',
      spot: 'No signal word: put the details together with what you already know.'
    }
  ];

  function c(id, grade, clueType, target, sentence, clue, meaning, why) {
    return { id: id, grade: grade, sentence: sentence, target: target, meaning: meaning, clueType: clueType, clue: clue, why: why };
  }

  var CLUES = [
    c('k0', 6, 'inference', 'famished',
      'The hikers were famished after the long climb, so they ate every sandwich in the bag.',
      'ate every sandwich', 'very hungry',
      'Eating every sandwich after a long climb suggests the hikers were extremely hungry.'),
    c('k1', 7, 'definition', 'meticulous',
      'The scientist was meticulous, or very careful, about recording every measurement.',
      'or very careful', 'very careful about details',
      'The word or introduces a definition right after the target word.'),
    c('k2', 8, 'antonym', 'reserved',
      'Unlike her talkative brother, Mina was reserved and rarely spoke in class.',
      'Unlike her talkative brother', 'quiet and not quick to share thoughts',
      'Unlike signals a contrast, so reserved means the opposite of talkative.'),

    /* definition */
    c('k3', 6, 'definition', 'terrarium',
      'Our class built a terrarium, a closed glass container where small plants and animals can live.',
      'a closed glass container where small plants and animals can live', 'a closed glass container for small plants or animals',
      'The words after the comma tell exactly what a terrarium is.'),
    c('k4', 6, 'definition', 'sterile',
      'The nurse said the bandage must stay sterile, which means completely free of germs.',
      'which means completely free of germs', 'completely free of germs',
      'The words which means introduce the meaning of sterile.'),
    c('k5', 6, 'definition', 'nocturnal',
      'A nocturnal animal, one that is active at night, sleeps through most of the school day.',
      'one that is active at night', 'active at night',
      'The words between the commas explain what a nocturnal animal is: one that is active at night.'),
    c('k6', 7, 'definition', 'petition',
      'The class wrote a petition—a formal request signed by many people—asking for a longer lunch.',
      'a formal request signed by many people', 'a formal written request signed by many people',
      'The dashes set off the meaning of petition: a formal request signed by many people.'),
    c('k7', 7, 'definition', 'erosion',
      'Erosion is the slow wearing away of rock and soil by wind and water.',
      'the slow wearing away of rock and soil by wind and water', 'the slow wearing away of rock and soil',
      'The word is links erosion to its definition: the slow wearing away of rock and soil.'),
    c('k8', 8, 'definition', 'platform',
      'The candidate’s platform, that is, the list of goals she promised to work for, was printed on every flyer.',
      'that is, the list of goals she promised to work for', 'the goals a candidate promises to work for',
      'The words that is introduce the meaning of platform here: the list of goals the candidate promised.'),
    c('k9', 8, 'definition', 'symbiotic',
      'The clownfish and the sea anemone are symbiotic, meaning they have a close relationship with each other.',
      'meaning they have a close relationship with each other', 'describing a close, long-term relationship between two different kinds of living things',
      'The word meaning introduces the definition: symbiotic describes a close, long-term relationship between two different kinds of living things.'),

    /* synonym */
    c('k10', 6, 'synonym', 'timid',
      'The puppy was timid at first; it was so shy that it hid under the couch for an hour.',
      'so shy', 'shy and easily frightened',
      'Shy describes the same puppy later in the sentence, so timid means about the same as shy.'),
    c('k11', 6, 'synonym', 'flimsy',
      'The old bridge looked flimsy, and its weak boards creaked under every step.',
      'its weak boards', 'weak and easily broken',
      'Weak describes the old bridge’s boards, so flimsy means weak and likely to break.'),
    c('k12', 6, 'synonym', 'elated',
      'Maya was elated when she won the race, and her teammates were just as thrilled for her.',
      'just as thrilled', 'very happy and excited',
      'Just as thrilled says the teammates felt the same way Maya did, so elated means thrilled.'),
    c('k13', 7, 'synonym', 'tenacity',
      'The coach praised the team’s tenacity, saying their determination kept them playing hard until the final second.',
      'their determination', 'the quality of not giving up',
      'The coach calls the same quality determination, so tenacity means refusing to give up.'),
    c('k14', 7, 'synonym', 'ambiguous',
      'The directions on the quiz were ambiguous, and the unclear wording left half the class confused.',
      'the unclear wording', 'unclear or confusing',
      'Unclear wording describes the same directions, so ambiguous means unclear.'),
    c('k15', 7, 'synonym', 'apprehensive',
      'The hikers felt apprehensive about the dark clouds, and their worried faces showed it.',
      'their worried faces', 'worried that something bad will happen',
      'Their worried faces show the same feeling, so apprehensive means worried.'),
    c('k16', 8, 'synonym', 'concise',
      'The principal’s announcement was concise; her brief message took less than a minute.',
      'her brief message', 'short and clear',
      'Brief describes the same announcement, so concise means short and to the point.'),
    c('k17', 8, 'synonym', 'bolster',
      'The mayor promised to bolster the small library and strengthen its budget each year.',
      'strengthen its budget', 'to support or make stronger',
      'Strengthen repeats the same promise in an easier word, so bolster means to make stronger.'),

    /* antonym */
    c('k18', 6, 'antonym', 'tranquil',
      'Unlike the noisy cafeteria, the library was tranquil during lunch.',
      'Unlike the noisy cafeteria', 'calm and quiet',
      'Unlike signals a contrast, so tranquil means the opposite of noisy: calm and quiet.'),
    c('k19', 6, 'antonym', 'arduous',
      'Last year’s spelling test was easy, but this year’s test was arduous for almost everyone.',
      'was easy, but', 'very difficult and demanding',
      'But signals a contrast with easy, so arduous means very hard.'),
    c('k20', 6, 'antonym', 'bashful',
      'Jada is usually outgoing, but at her new school she felt bashful during the first week.',
      'usually outgoing, but', 'shy',
      'But signals a contrast with outgoing, so bashful means the opposite: shy.'),
    c('k21', 7, 'antonym', 'frugal',
      'Instead of buying new brushes every month, the frugal art teacher cleaned and reused the old ones.',
      'Instead of buying new brushes every month', 'careful not to waste money or supplies',
      'Instead of signals the opposite of buying new things all the time, so a frugal person is careful not to waste money.'),
    c('k22', 7, 'antonym', 'obsolete',
      'The old phone was obsolete, while the new model had all the latest features.',
      'while the new model had all the latest features', 'out of date and no longer used',
      'While contrasts the old phone with the newest model, so obsolete means out of date.'),
    c('k23', 7, 'antonym', 'reluctant',
      'Some students were reluctant to join the debate, but others were eager to speak first.',
      'but others were eager', 'unwilling or hesitant',
      'But contrasts reluctant with eager, so reluctant means not eager to do something.'),
    c('k24', 8, 'antonym', 'verbose',
      'The first draft was verbose, but the final version was short and to the point.',
      'but the final version was short and to the point', 'using more words than needed',
      'But signals a contrast with short and to the point, so verbose means using too many words.'),

    /* example */
    c('k25', 6, 'example', 'amphibians',
      'The pond was full of amphibians, such as frogs, toads and salamanders.',
      'such as frogs, toads and salamanders', 'animals that live both in water and on land',
      'Such as introduces examples; frogs, toads and salamanders all live in water and on land.'),
    c('k26', 6, 'example', 'nutritious',
      'Pack nutritious snacks for the field trip, like apples, carrots and whole-grain crackers.',
      'like apples, carrots and whole-grain crackers', 'full of what the body needs to be healthy',
      'Like introduces examples, and apples, carrots and whole-grain crackers are all healthy foods.'),
    c('k27', 6, 'example', 'precipitation',
      'Precipitation, including rain, snow, sleet and hail, fell on the town all week.',
      'including rain, snow, sleet and hail', 'water that falls from clouds to the ground',
      'Including introduces examples, and rain, snow, sleet and hail all fall from clouds.'),
    c('k28', 7, 'example', 'artifacts',
      'The museum displays artifacts, for example, clay pots, arrowheads and old coins found nearby.',
      'for example, clay pots, arrowheads and old coins', 'objects made and used by people long ago',
      'For example introduces things people made and used long ago, so artifacts are old human-made objects.'),
    c('k29', 7, 'example', 'renewable',
      'Our town now uses more renewable energy, such as wind, sunlight and moving water.',
      'such as wind, sunlight and moving water', 'coming from a source that nature keeps replacing',
      'Such as introduces examples, and wind, sunlight and moving water never run out, so renewable energy is replaced by nature.'),
    c('k30', 7, 'example', 'ailments',
      'The school nurse treats many ailments, including colds, sore throats and stomachaches.',
      'including colds, sore throats and stomachaches', 'illnesses or health problems',
      'Including introduces examples, and colds, sore throats and stomachaches are all illnesses.'),
    c('k31', 8, 'example', 'civic',
      'The class talked about civic duties, such as voting, serving on a jury and paying taxes.',
      'such as voting, serving on a jury and paying taxes', 'relating to citizens and their community',
      'Such as introduces examples of what citizens do for their community, so civic means relating to citizens.'),
    c('k32', 8, 'example', 'perishable',
      'Some foods are perishable, for instance milk, fresh fish and berries, so keep them cold.',
      'for instance milk, fresh fish and berries', 'likely to spoil quickly',
      'For instance introduces foods that go bad fast, so perishable means likely to spoil.'),

    /* inference */
    c('k33', 6, 'inference', 'dim',
      'When the power went out, the hallway was so dim that we had to hold the railing to find the stairs.',
      'had to hold the railing to find the stairs', 'not bright enough to see well',
      'Needing the railing to find the stairs after the power went out suggests the hallway was too dark to see well.'),
    c('k34', 6, 'inference', 'weary',
      'After running the mile twice, the weary players sat on the bench and could barely lift their water bottles.',
      'could barely lift their water bottles', 'very tired',
      'Players who could barely lift a water bottle after running two miles must be very tired.'),
    c('k35', 7, 'inference', 'ovation',
      'When the song ended, the audience cheered and clapped until their hands hurt, and the singer bowed to a long ovation.',
      'cheered and clapped until their hands hurt', 'a long, loud burst of applause',
      'An audience that cheered and clapped until their hands hurt gave a long, loud burst of applause, so that is what an ovation is.'),
    c('k36', 7, 'inference', 'wary',
      'The stray cat was wary of us; it watched from under a car and ran off whenever we stepped closer.',
      'ran off whenever we stepped closer', 'careful because of possible danger',
      'A cat that watches from under a car and runs off whenever people come closer is careful and does not trust them.'),
    c('k37', 7, 'inference', 'conceal',
      'Rina tried to conceal the gift by stuffing it under her coat when her friend walked in.',
      'stuffing it under her coat', 'to hide',
      'Stuffing a gift under a coat when a friend walks in is a way of hiding it.'),
    c('k38', 8, 'inference', 'candid',
      'When the teacher asked about the homework, Theo gave a candid answer and admitted he had not opened the book.',
      'admitted he had not opened the book', 'honest and direct',
      'Admitting something that could get him in trouble shows that Theo’s answer was honest.'),
    c('k39', 8, 'inference', 'precarious',
      'The old ladder looked precarious as it wobbled on the uneven ground, and one rung was cracked.',
      'it wobbled on the uneven ground', 'unsteady and likely to fall',
      'A ladder that wobbles on uneven ground and has a cracked rung is unsteady and could fall.'),

    /* grades 9–10 (band 9) and 11–12 (band 11), WE09 (AI-382): two per clue type per band */
    c('k40', 9, 'definition', 'catalyst',
      'In the experiment, the enzyme acted as a catalyst, a substance that speeds up a reaction without being used up.',
      'a substance that speeds up a reaction without being used up', 'a substance that speeds up a chemical reaction without being used up',
      'The words after the comma tell exactly what a catalyst is.'),
    c('k41', 9, 'definition', 'ambivalent',
      'Kira felt ambivalent about moving, that is, she had mixed feelings, both excited and sad at once.',
      'that is, she had mixed feelings', 'having mixed or opposite feelings about something',
      'The words that is introduce the meaning: ambivalent means having mixed feelings.'),
    c('k42', 9, 'synonym', 'adamant',
      'Coach Reyes was adamant about the curfew, and she stayed just as firm when the players begged for an extra hour.',
      'just as firm', 'firm and refusing to change your mind',
      'Just as firm describes the coach’s same attitude, so adamant means firm and unwilling to change.'),
    c('k43', 9, 'synonym', 'novice',
      'The novice debaters were nervous, so the coach reminded the beginners that every expert once started out the same way.',
      'the beginners', 'new to an activity and without experience',
      'The coach calls the same debaters beginners, so novice means new and without experience.'),
    c('k44', 9, 'antonym', 'lethargic',
      'After a week of the flu Dana felt lethargic, but by Monday she was energetic enough to swim two miles.',
      'but by Monday she was energetic', 'sluggish and lacking energy',
      'But signals a contrast with energetic, so lethargic means sluggish and without energy.'),
    c('k45', 9, 'antonym', 'transparent',
      'Unlike the old council, which met behind closed doors, the new council promised to be transparent about every decision.',
      'Unlike the old council, which met behind closed doors', 'open and honest, with nothing hidden',
      'Unlike signals a contrast with meeting behind closed doors, so transparent means open, with nothing hidden.'),
    c('k46', 9, 'example', 'precautions',
      'Before the storm, the family took precautions, such as boarding the windows, filling jugs of water and charging every phone.',
      'such as boarding the windows, filling jugs of water and charging every phone', 'actions taken ahead of time to prevent harm',
      'Such as introduces examples, and each one is done ahead of time to stay safe, so precautions are steps taken to prevent harm.'),
    c('k47', 9, 'example', 'propaganda',
      'During the war, each side spread propaganda, such as posters showing the enemy as monsters and false radio reports.',
      'such as posters showing the enemy as monsters and false radio reports', 'one-sided information spread to win support',
      'Such as introduces slanted messages, so propaganda is one-sided information spread to win support.'),
    c('k48', 9, 'inference', 'jubilant',
      'When the final buzzer sounded, the jubilant fans poured onto the court, hugging strangers and chanting the players’ names.',
      'hugging strangers and chanting the players’ names', 'filled with joy and celebrating',
      'Fans who pour onto the court hugging strangers and chanting names are celebrating, so jubilant means full of joy.'),
    c('k49', 9, 'inference', 'scrutinized',
      'The jeweler scrutinized the ring under a bright lamp, turning it slowly and peering at every scratch through a magnifying glass.',
      'peering at every scratch through a magnifying glass', 'examined very closely and carefully',
      'Turning the ring slowly and peering at every scratch through a magnifying glass is a very close look, so scrutinized means examined carefully.'),
    c('k50', 11, 'definition', 'euphemism',
      'Calling layoffs “rightsizing” is a euphemism—a mild or vague word used in place of one that sounds harsh.',
      'a mild or vague word used in place of one that sounds harsh', 'a mild or vague word used in place of a harsh one',
      'The dash introduces the definition of euphemism: a gentle word used in place of a harsh one.'),
    c('k51', 11, 'definition', 'hegemony',
      'Historians often link Britain’s nineteenth-century hegemony, or dominance over other nations, to its navy and its trade.',
      'or dominance over other nations', 'dominance of one nation or group over others',
      'The word or introduces a definition right after hegemony: dominance over other nations.'),
    c('k52', 11, 'synonym', 'pragmatic',
      'The mayor took a pragmatic approach to the budget, and her practical plan fixed the roads before funding any new statues.',
      'her practical plan', 'focused on what works in practice rather than on ideals',
      'Practical plan describes the same approach, so pragmatic means practical and focused on what works.'),
    c('k53', 11, 'synonym', 'ephemeral',
      'The artist’s chalk drawings were ephemeral, and their fleeting beauty vanished with the first heavy rain.',
      'their fleeting beauty', 'lasting only a short time',
      'Fleeting describes the same drawings, so ephemeral means lasting only a short time.'),
    c('k54', 11, 'antonym', 'magnanimous',
      'Rather than gloating over his rival’s defeat, the winner was magnanimous and praised her campaign in his speech.',
      'Rather than gloating over his rival’s defeat', 'generous and forgiving, especially toward a rival',
      'Rather than signals the opposite of gloating, so magnanimous means generous toward a defeated rival.'),
    c('k55', 11, 'antonym', 'cursory',
      'The first inspector gave the bridge only a cursory glance, while the second spent three days examining every bolt and weld.',
      'while the second spent three days examining every bolt and weld', 'quick and not thorough',
      'While contrasts the quick glance with three days of careful checking, so cursory means hasty and not thorough.'),
    c('k56', 11, 'example', 'fallacies',
      'The debate judge marked several fallacies, for example attacking the speaker, not the argument.',
      'for example attacking the speaker, not the argument', 'errors in reasoning that make an argument unsound',
      'For example introduces a kind of faulty reasoning, so fallacies are errors in an argument’s logic.'),
    c('k57', 11, 'example', 'infrastructure',
      'The new law pays for infrastructure, including bridges, water pipes, power lines and highways.',
      'including bridges, water pipes, power lines and highways', 'the basic systems and structures a community needs to run',
      'Including introduces examples, and bridges, pipes, power lines and highways are basic systems a community depends on.'),
    c('k58', 11, 'inference', 'clandestine',
      'The resistance held clandestine meetings in a cellar, arriving one at a time after dark and speaking only in whispers.',
      'arriving one at a time after dark and speaking only in whispers', 'kept secret and hidden',
      'Meeting in a cellar, arriving one by one after dark and whispering are ways of staying hidden, so clandestine means secret.'),
    c('k59', 11, 'inference', 'complacent',
      'After three easy wins the team grew complacent, skipping film sessions and joking through warm-ups, and then lost by twenty points.',
      'skipping film sessions and joking through warm-ups', 'too satisfied with yourself to keep working hard',
      'A team that skips film sessions and jokes through warm-ups after easy wins has stopped trying, so complacent means too pleased with itself to work hard.')
  ];

  function p(kind, part, meaning) { return { kind: kind, part: part, meaning: meaning }; }
  var PARTS = [
    p('prefix', 'un', 'not'),
    p('prefix', 're', 'again or back'),
    p('prefix', 'dis', 'not, the opposite of, or apart'),
    p('prefix', 'pre', 'before'),
    p('prefix', 'mis', 'wrongly'),
    p('prefix', 'in', 'not, or into'),
    p('prefix', 'im', 'not, or into'),
    p('prefix', 'sub', 'under, or away'),
    p('prefix', 'inter', 'between'),
    p('prefix', 'trans', 'across'),
    p('prefix', 'de', 'down, or the reverse of'),
    p('prefix', 'ex', 'out'),
    p('prefix', 'e', 'out'),
    p('prefix', 'con', 'with or together'),
    p('prefix', 'pro', 'forward'),

    p('root', 'happy', 'glad'),
    p('root', 'kind', 'gentle and caring'),
    p('root', 'care', 'close attention'),
    p('root', 'hope', 'a wish for something good'),
    p('root', 'help', 'aid'),
    p('root', 'fear', 'the feeling of being afraid'),
    p('root', 'use', 'to put to work'),
    p('root', 'agree', 'to have the same opinion'),
    p('root', 'comfort', 'ease'),
    p('root', 'view', 'to look at'),
    p('root', 'read', 'to take meaning from writing'),
    p('root', 'spell', 'to write the letters of a word'),
    p('root', 'run', 'to move fast on foot'),
    p('root', 'begin', 'to start'),
    p('root', 'stop', 'to halt'),
    p('root', 'beauty', 'loveliness'),
    p('root', 'easy', 'not hard'),
    p('root', 'write', 'to put words on paper'),
    p('root', 'create', 'to make'),
    p('root', 'nature', 'the world that people did not make'),
    p('root', 'value', 'worth'),
    p('root', 'believe', 'to accept as true'),
    p('root', 'move', 'to change place'),
    p('root', 'honest', 'truthful'),
    p('root', 'port', 'to carry'),
    p('root', 'dict', 'to say'),
    p('root', 'spect', 'to look'),
    p('root', 'struct', 'to build'),
    p('root', 'rupt', 'to break'),
    p('root', 'ject', 'to throw'),
    p('root', 'tract', 'to pull'),
    p('root', 'form', 'shape'),
    p('root', 'vis', 'to see'),
    p('root', 'aud', 'to hear'),
    p('root', 'cred', 'to believe'),

    p('suffix', 'ness', 'the state of being'),
    p('suffix', 'ful', 'full of'),
    p('suffix', 'less', 'without'),
    p('suffix', 'able', 'can be, or worth being'),
    p('suffix', 'ible', 'can be'),
    p('suffix', 'er', 'a person or thing that does'),
    p('suffix', 'or', 'a person or thing that does'),
    p('suffix', 'ment', 'the act or result of'),
    p('suffix', 'ly', 'in a certain way'),
    p('suffix', 'ion', 'the act or result of'),
    p('suffix', 'ation', 'the act or result of'),
    p('suffix', 'ive', 'tending to'),
    p('suffix', 'al', 'relating to')
  ];

  function w(prefix, root, suffix, rule, word, meaning) {
    return { prefix: prefix, root: root, suffix: suffix, rule: rule, word: word, meaning: meaning };
  }
  var COMBOS = [
    w('un', 'happy', 'ness', 'y-to-i', 'unhappiness', 'the state of not being happy'),
    w('un', 'kind', 'ness', 'none', 'unkindness', 'the state of not being kind'),
    w('', 'care', 'ful', 'none', 'careful', 'paying close attention to avoid mistakes'),
    w('', 'care', 'less', 'none', 'careless', 'not paying enough attention'),
    w('', 'hope', 'ful', 'none', 'hopeful', 'full of hope'),
    w('', 'hope', 'less', 'none', 'hopeless', 'without hope'),
    w('un', 'help', 'ful', 'none', 'unhelpful', 'not giving help'),
    w('', 'fear', 'less', 'none', 'fearless', 'without fear'),
    w('', 'use', 'ful', 'none', 'useful', 'helpful and worth using'),
    w('', 'use', 'able', 'drop-e', 'usable', 'able to be used'),
    w('re', 'use', 'able', 'drop-e', 'reusable', 'able to be used again'),
    w('dis', 'agree', 'ment', 'none', 'disagreement', 'a difference of opinion'),
    w('un', 'comfort', 'able', 'none', 'uncomfortable', 'not comfortable'),
    w('pre', 'view', '', 'none', 'preview', 'a look at something before it is shown'),
    w('re', 'view', 'er', 'none', 'reviewer', 'a person who looks over something and judges it'),
    w('re', 'read', '', 'none', 'reread', 'to read again'),
    w('', 'read', 'able', 'none', 'readable', 'easy to read'),
    w('mis', 'spell', '', 'none', 'misspell', 'to spell wrongly'),
    w('', 'run', 'er', 'double', 'runner', 'a person who runs'),
    w('', 'begin', 'er', 'double', 'beginner', 'a person who is just starting to learn something'),
    w('un', 'stop', 'able', 'double', 'unstoppable', 'not able to be stopped'),
    w('', 'beauty', 'ful', 'y-to-i', 'beautiful', 'full of beauty'),
    w('', 'easy', 'ly', 'y-to-i', 'easily', 'without difficulty'),
    w('', 'write', 'er', 'drop-e', 'writer', 'a person who writes'),
    w('', 'create', 'ive', 'drop-e', 'creative', 'good at making new things'),
    w('', 'nature', 'al', 'drop-e', 'natural', 'made by nature, not by people'),
    w('', 'value', 'able', 'drop-e', 'valuable', 'worth a lot'),
    w('un', 'believe', 'able', 'drop-e', 'unbelievable', 'not able to be believed'),
    w('', 'move', 'ment', 'none', 'movement', 'the act of moving'),
    w('dis', 'honest', '', 'none', 'dishonest', 'not honest'),
    w('', 'port', 'able', 'none', 'portable', 'easy to carry'),
    w('trans', 'port', '', 'none', 'transport', 'to carry from one place to another'),
    w('trans', 'port', 'ation', 'none', 'transportation', 'a way of carrying people or goods from place to place'),
    w('im', 'port', '', 'none', 'import', 'to bring in goods from another country'),
    w('re', 'port', 'er', 'none', 'reporter', 'a person who gathers and tells the news'),
    w('pre', 'dict', '', 'none', 'predict', 'to say what will happen before it happens'),
    w('pre', 'dict', 'able', 'none', 'predictable', 'easy to tell ahead of time'),
    w('pre', 'dict', 'ion', 'none', 'prediction', 'a statement about what will happen'),
    w('in', 'spect', 'or', 'none', 'inspector', 'a person who looks closely at things to check them'),
    w('in', 'spect', 'ion', 'none', 'inspection', 'a careful look to check something'),
    w('re', 'spect', 'ful', 'none', 'respectful', 'showing respect for others'),
    w('con', 'struct', 'ion', 'none', 'construction', 'the act of building'),
    w('de', 'struct', 'ion', 'none', 'destruction', 'the act of destroying something'),
    w('in', 'struct', 'or', 'none', 'instructor', 'a person who teaches'),
    w('inter', 'rupt', 'ion', 'none', 'interruption', 'a break in the middle of something'),
    w('e', 'rupt', 'ion', 'none', 'eruption', 'a sudden bursting out'),
    w('dis', 'rupt', 'ive', 'none', 'disruptive', 'causing trouble that breaks up order'),
    w('pro', 'ject', 'or', 'none', 'projector', 'a machine that throws a picture onto a screen'),
    w('re', 'ject', 'ion', 'none', 'rejection', 'the act of turning something down'),
    w('', 'tract', 'or', 'none', 'tractor', 'a vehicle that pulls farm machines'),
    w('sub', 'tract', 'ion', 'none', 'subtraction', 'taking one number away from another'),
    w('dis', 'tract', 'ion', 'none', 'distraction', 'something that pulls attention away'),
    w('trans', 'form', 'ation', 'none', 'transformation', 'a big change in form or appearance'),
    w('', 'vis', 'ible', 'none', 'visible', 'able to be seen'),
    w('in', 'vis', 'ible', 'none', 'invisible', 'not able to be seen'),
    w('', 'vis', 'ion', 'none', 'vision', 'the ability to see'),
    w('', 'aud', 'ible', 'none', 'audible', 'loud enough to be heard'),
    w('in', 'aud', 'ible', 'none', 'inaudible', 'too quiet to be heard'),
    w('', 'cred', 'ible', 'none', 'credible', 'believable and worth trusting'),
    w('in', 'cred', 'ible', 'none', 'incredible', 'hard to believe')
  ];

  var RULES = {
    'none': 'The parts join with no spelling change.',
    'drop-e': 'Drop the final e before a suffix that starts with a vowel.',
    'y-to-i': 'Change y to i before the suffix.',
    'double': 'Double the last consonant before a suffix that starts with a vowel.'
  };

  var has = Object.prototype.hasOwnProperty;
  function type(key) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].key === key) return TYPES[i];
    return null;
  }
  function rows() { return CLUES.map(function (r) { return Object.assign({}, r); }); }

  /* The first whole-word match of `word` in `text`, case aside: [start, end] or null. */
  function isLetter(ch) { return !!ch && /[A-Za-z]/.test(ch); }
  function find(text, word) {
    text = String(text || ''); word = String(word || '');
    if (!word) return null;
    var lt = text.toLowerCase(), lw = word.toLowerCase(), from = 0, i;
    while ((i = lt.indexOf(lw, from)) !== -1) {
      if (!isLetter(text.charAt(i - 1)) && !isLetter(text.charAt(i + word.length))) return [i, i + word.length];
      from = i + 1;
    }
    return null;
  }
  function targetRange(r) { return find(r.sentence, r.target); }
  /* The clue is an exact substring; the first copy that does not overlap the target. */
  function clueRange(r) {
    var s = String(r.sentence || ''), cl = String(r.clue || ''), t = targetRange(r), from = 0, i;
    if (!cl) return null;
    while ((i = s.indexOf(cl, from)) !== -1) {
      if (!t || i + cl.length <= t[0] || i >= t[1]) return [i, i + cl.length];
      from = i + 1;
    }
    return null;
  }

  var VOWEL = /^[aeiou]/;
  function join(prefix, root, suffix, rule) {
    prefix = prefix || ''; root = root || ''; suffix = suffix || '';
    var r = root;
    if (suffix) {
      if (rule === 'drop-e' && /e$/.test(r) && VOWEL.test(suffix)) r = r.slice(0, -1);
      else if (rule === 'y-to-i' && /[^aeiou]y$/.test(r) && suffix.charAt(0) !== 'i') r = r.slice(0, -1) + 'i';
      else if (rule === 'double' && /[^aeiou][aeiou][^aeiouwxy]$/.test(r) && VOWEL.test(suffix)) r = r + r.charAt(r.length - 1);
    }
    return prefix + r + suffix;
  }
  function combo(prefix, root, suffix) {
    for (var i = 0; i < COMBOS.length; i++) {
      var x = COMBOS[i];
      if (x.prefix === (prefix || '') && x.root === (root || '') && x.suffix === (suffix || '')) return Object.assign({}, x);
    }
    return null;
  }

  /* A word list term as a part: lower case, the affix hyphen off ('un-' is 'un', '-ful' is 'ful'). */
  function partName(term) { return String(term == null ? '' : term).trim().toLowerCase().replace(/^[-‐-—\s]+|[-‐-—\s]+$/g, ''); }
  var KINDS = ['prefix', 'root', 'suffix'];
  function hubParts(lists) {
    var out = [], seen = {};
    (Array.isArray(lists) ? lists : []).forEach(function (l) {
      if (!l || !Array.isArray(l.words)) return;
      l.words.forEach(function (wd) {
        if (!wd || typeof wd !== 'object') return;
        var kind = String(wd.partOfSpeech || '').trim().toLowerCase();
        if (KINDS.indexOf(kind) === -1) return;
        var part = partName(wd.term).slice(0, 40);
        if (!part) return;
        var k = kind + '\u0000' + part;
        if (has.call(seen, k)) return;
        seen[k] = true;
        out.push({ kind: kind, part: part, meaning: String(wd.definition == null ? '' : wd.definition).trim().slice(0, 120), from: String(l.name == null ? '' : l.name) });
      });
    });
    return out;
  }
  function menu(kind, hub) {
    var built = PARTS.filter(function (x) { return x.kind === kind; }).map(function (x) { return Object.assign({}, x); });
    var names = {};
    built.forEach(function (x) { names[x.part] = true; });
    var extra = (hub || []).filter(function (x) { return x.kind === kind && !has.call(names, x.part); })
      .map(function (x) { return Object.assign({}, x, { hub: true }); });
    return built.concat(extra);
  }

  /* Round-robin by clue type in teaching order (one of each type in turn), keeping each type's
     own order, so a list with no type chosen does not open on eight definitions. */
  function mix(list) {
    var by = {}, out = [], more = true, i = 0;
    TYPES.forEach(function (t) { by[t.key] = []; });
    (list || []).forEach(function (r) { if (has.call(by, r.clueType)) by[r.clueType].push(r); });
    while (more) {
      more = false;
      TYPES.forEach(function (t) { if (i < by[t.key].length) { out.push(by[t.key][i]); more = true; } });
      i++;
    }
    return out;
  }

  /* Why a row cannot be used, in words, or '' when it can: what the Bank's Add form checks. */
  function checkRow(r) {
    if (!r || typeof r !== 'object') return 'That is not a sentence row.';
    var s = String(r.sentence || '').trim(), t = String(r.target || '').trim(), cl = String(r.clue || '').trim();
    if (!s) return 'Write the sentence first.';
    if (!t) return 'Write the target word.';
    if (!String(r.meaning || '').trim()) return 'Write what the target word means.';
    if (!type(r.clueType)) return 'Choose a clue type.';
    if (!cl) return 'Copy the clue words from the sentence.';
    var row = { sentence: s, target: t, clue: cl };
    if (!targetRange(row)) return 'The target word is not in the sentence as a whole word.';
    if (s.indexOf(cl) === -1) return 'The clue words must be copied exactly from the sentence.';
    if (!clueRange(row)) return 'The clue words must not include the target word.';
    return '';
  }

  global.CcData = {
    TYPES: TYPES, CLUES: CLUES, PARTS: PARTS, COMBOS: COMBOS, RULES: RULES,
    type: type, rows: rows, find: find, targetRange: targetRange, clueRange: clueRange,
    join: join, combo: combo, partName: partName, hubParts: hubParts, menu: menu,
    mix: mix, checkRow: checkRow
  };
})(typeof window !== 'undefined' ? window : globalThis);
