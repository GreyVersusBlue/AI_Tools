/* Vocabulary Flashcard Generator (040): the starter word lists, as data
   (improvement list E03). Publishes window.VfgStarters. A plain script; it
   needs nothing and stores nothing.

   A teacher picks a pack on 040's "Starter word lists" card and presses
   "Preview this pack"; the page hands [{ name, words }] to the Word Lists
   card's own review (hubShowPlan, WordList.importPlan), and nothing is stored
   until that review's Add button. Added, a pack is an ordinary list in
   'gvb-word-lists' under the pack's name, with no tie back to this file: a
   later edit to a pack here changes nothing a teacher already added, and a
   second Add of the same pack joins the list by term, so nothing duplicates.

   A PACK  { id, name, description, grade, lang?, note?, words: [word] }
     id     stable and never reused: E19 (Context Clues & Word Parts) is to read
            040's lists, and part 2 of E03 adds packs beside these. The ids in
            use: 'argument', 'informational', 'affixes' (part 1, AI-204) and
            'roots-6', 'roots-7', 'roots-8', 'tier2-6', 'tier2-7', 'tier2-8'
            (part 2, AI-214), 'literary-terms', 'confusables' (part 3, AI-383),
            'tier2-9-10', 'tier2-11-12', 'roots-hs' (part 4, AI-385), and the seven Spanish decks
            'es-classroom', 'es-greetings', 'es-numbers', 'es-calendar-weather', 'es-family', 'es-food',
            'es-school-subjects' (WG15 parts a and b, AI-440), and the seven French and seven German decks
            'fr-' and 'de-' plus the same seven topics (classroom, greetings, numbers, calendar-weather, family,
            food, school-subjects; WG15 part c, AI-441).
     lang   optional: 'es', 'fr' or 'de' on a world-language deck. asList() hands it to the Word Lists review, which gives it
            to the list it makes (WordList.applyImport keeps it); an English pack has none. A word of such a
            pack also has `gender` ('m' | 'f' | 'n' | '' for a phrase), the one place a word has a key beyond the
            five below; the tags are 'spanish', 'french' or 'german' and the deck's topic, and the part of speech may also be
            'interjection', 'phrase' or 'number'. A number (partOfSpeech 'number') and a month name have no
            gender here (''), so Article mode never prints "el uno" or "el mil", and months take no article.
     name   the list's name once added (the Word Lists card shows it).
     grade  '6–8' or '6–12', or one grade ('6') for a pack banded by grade,
            or a high-school band ('9–10', '11–12', '9–12').
     note   optional: one line shown in the review before Add.
   A WORD is exactly _shared/word-list.js's shape less the id (ids are given
   on import): { term, definition, example, partOfSpeech, tags }.
     term          as it goes on the card; an affix keeps its hyphen ('un-').
     definition    at most 15 words, plain language, never uses the term;
                   a verb's starts "to ...".
     example       an original sentence holding the term exactly as spelled,
                   so Fill in the blank can use it. An affix card cannot (its
                   example holds a whole word built on it), and Fill in the
                   blank lists it as left out; that is expected. A root card
                   is the same unless the root is a whole word in its
                   sentence (of the 85 here, only 'graph' is).
     partOfSpeech  one of noun, verb, adjective, adverb, prefix, suffix, root;
                   '' on a confusable card ('affect / effect'), whose halves
                   differ. Its example uses one half, so Fill in the blank
                   leaves it out, as it does an affix.
     tags          from a fixed set: greek, latin, prefix, suffix, tier2,
                   argument, informational, literary, confusable, grade:6,
                   grade:7, grade:8, grade:9-10, grade:11-12, grade:9-12. Never a
                   'unit:' tag (that is the teacher's word wall's).
   Everything here is original wording and an original selection: no published
   list's definitions or order. Every sentence is invented; no brand and no
   real person. Each word was checked by a second model (HISTORY.md, AI-204
   for part 1, AI-214 for part 2, AI-383 for part 3, AI-385 for part 4).
   The rules are held by test/starters-logic.test.mjs. */
(function (root) {
  'use strict';

  function w(term, partOfSpeech, definition, example, tags) {
    return { term: term, definition: definition, example: example, partOfSpeech: partOfSpeech, tags: tags };
  }

  var ARG = ['argument'];
  var argument = [
    w('claim', 'noun', 'the main point a writer argues is true', 'Her claim is that the school day should start later.', ARG),
    w('counterclaim', 'noun', 'a point made for the opposite side of an argument', 'A strong essay answers one counterclaim before the conclusion.', ARG),
    w('evidence', 'noun', 'facts, numbers, or quotations that show a point is true', 'The survey results were his best evidence that students wanted more recess.', ARG),
    w('reasoning', 'noun', 'the explanation of how the facts support the main point', 'Your reasoning should explain why the data matters, not just repeat it.', ARG),
    w('rebuttal', 'noun', 'a response that shows why the other side\'s point is wrong or weak', 'In her rebuttal, the speaker pointed out that the study was ten years old.', ARG),
    w('bias', 'noun', 'a leaning toward one side that can make a view unfair', 'An ad paid for by the company selling the product may show bias.', ARG),
    w('credible', 'adjective', 'believable and worth trusting', 'A doctor is a credible source on sleep and health.', ARG),
    w('reliable', 'adjective', 'able to be trusted to be accurate again and again', 'A reliable website names its authors and shows where its facts came from.', ARG),
    w('source', 'noun', 'a person, book, or website that information comes from', 'Check each source to see who wrote it and when.', ARG),
    w('thesis', 'noun', 'one sentence that states the main point an essay will support', 'Put your thesis at the end of the first paragraph.', ARG),
    w('persuade', 'verb', 'to get someone to believe or do something by giving reasons', 'The letter tries to persuade the city to build a new skate park.', ARG),
    w('convince', 'verb', 'to make someone feel sure that something is true', 'The graph helped convince the class that recycling had increased.', ARG),
    w('refute', 'verb', 'to show that a statement or idea is wrong', 'Use the newer study to refute the claim that the bridge is unsafe.', ARG),
    w('concede', 'verb', 'to admit that the other side has a fair point', 'Good writers concede a small point before explaining why their side is still stronger.', ARG),
    w('acknowledge', 'verb', 'to say that you see or accept that something is true', 'It is fair to acknowledge that uniforms cost families money.', ARG),
    w('valid', 'adjective', 'based on sound reasons and facts', 'That is a valid point, but it does not answer the main question.', ARG),
    w('logical', 'adjective', 'making sense because each step follows from the one before', 'Put your reasons in a logical order, from weakest to strongest.', ARG),
    w('fallacy', 'noun', 'a mistake in reasoning that makes an argument weak', 'Saying an idea is wrong just because a teenager said it is a fallacy.', ARG),
    w('opinion', 'noun', 'what a person thinks or feels, which cannot be proven true', 'Saying pizza is the best lunch is an opinion, not a fact.', ARG),
    w('fact', 'noun', 'a statement that can be checked and shown to be true', 'It is a fact that water freezes at 32 degrees Fahrenheit.', ARG),
    w('perspective', 'noun', 'the way a person sees a topic, shaped by their experiences', 'A farmer and a city driver may have a different perspective on the new highway.', ARG),
    w('stance', 'noun', 'the side a writer takes on an issue', 'State your stance clearly so readers know which side you are on.', ARG),
    w('relevant', 'adjective', 'closely connected to the topic being discussed', 'Only include details that are relevant to your claim.', ARG),
    w('sufficient', 'adjective', 'enough for what is needed', 'One quotation is not sufficient evidence for such a big claim.', ARG),
    w('justify', 'verb', 'to give good reasons for a choice or belief', 'Be ready to justify your answer with a detail from the text.', ARG),
    w('appeal', 'noun', 'a way of trying to persuade, such as using feelings or facts', 'The photo of the lonely puppy is an appeal to the reader\'s emotions.', ARG),
    w('audience', 'noun', 'the people a piece of writing or a speech is meant for', 'Think about your audience before you choose your words.', ARG),
    w('conclusion', 'noun', 'the ending that sums up the main point and leaves a final thought', 'Restate your claim in new words in the conclusion.', ARG),
    w('cite', 'verb', 'to name where a quotation or fact came from', 'Always cite the article when you use its numbers.', ARG),
    w('assumption', 'noun', 'an idea taken as true without proof', 'The writer makes the assumption that every student has a computer at home.', ARG)
  ];

  var INF = ['informational'];
  var informational = [
    w('heading', 'noun', 'a title at the top of a section that tells what it is about', 'The heading on page four tells you this part is about volcanoes.', INF),
    w('subheading', 'noun', 'a smaller title that splits a section into shorter parts', 'Skim each subheading to find the part about how bees make honey.', INF),
    w('caption', 'noun', 'words beside a picture that explain what it shows', 'The caption under the photo names the river and the year.', INF),
    w('glossary', 'noun', 'a list of hard words and their meanings at the back of a book', 'If you forget what erosion means, check the glossary.', INF),
    w('index', 'noun', 'an alphabetical list of topics at the back of a book, with page numbers', 'Use the index to find every page that mentions sharks.', INF),
    w('table of contents', 'noun', 'a list at the front of a book showing its chapters and page numbers', 'The table of contents shows that chapter three begins on page 41.', INF),
    w('sidebar', 'noun', 'a box beside the main text with extra facts on the topic', 'The sidebar tells how far monarch butterflies travel each fall.', INF),
    w('diagram', 'noun', 'a drawing with labels that shows the parts of something or how it works', 'The diagram of the heart shows where blood enters and leaves.', INF),
    w('timeline', 'noun', 'a line that shows events in the order they happened, with dates', 'The timeline begins with the first airplane flight in 1903.', INF),
    w('bold print', 'noun', 'dark, thick letters that mark an important word', 'Words in bold print are often defined in the glossary.', INF),
    w('label', 'noun', 'a word or short phrase that names a part of a picture', 'Add a label to each part of the plant cell.', INF),
    w('chart', 'noun', 'information set out in rows, columns, or shapes so it is easy to compare', 'The chart compares the rainfall in four cities.', INF),
    w('graph', 'noun', 'a drawing that shows how numbers compare or change, using bars, lines, or dots', 'The line graph shows that the town grew every year.', INF),
    w('legend', 'noun', 'a box on a map or graph that explains what its symbols and colors mean', 'The legend shows that a star marks the state capital.', INF),
    w('bulleted list', 'noun', 'short items set apart on separate lines, each starting with a dot', 'The article gives safety tips in a bulleted list.', INF),
    w('text feature', 'noun', 'a part like a heading or photo that helps readers find information', 'A map is a text feature that shows where events took place.', INF),
    w('text structure', 'noun', 'the way an author organizes the information in a piece of writing', 'The text structure of this article is problem and solution.', INF),
    w('sequence', 'noun', 'the order in which events or steps happen', 'Words like first, next, and finally show the sequence of steps.', INF),
    w('chronological order', 'noun', 'arranged by when things happened, from first to last', 'The biography tells her life story in chronological order.', INF),
    w('cause and effect', 'noun', 'a structure that explains why something happened and what happened as a result', 'The article uses cause and effect to show how a dam changed the river.', INF),
    w('compare and contrast', 'noun', 'a structure that shows how two or more things are alike and different', 'The passage uses compare and contrast to describe frogs and toads.', INF),
    w('problem and solution', 'noun', 'a structure that names something wrong and explains ways to fix it', 'The article about litter in the park is written as problem and solution.', INF),
    w('description', 'noun', 'a structure that gives many details about the features of one topic', 'The article about the coral reef uses description to show its color, shape, and size.', INF),
    w('central idea', 'noun', 'the most important point the author makes about the topic', 'The central idea of the article is that sleep helps the brain learn.', INF),
    w('supporting detail', 'noun', 'a fact or example that backs up the main idea', 'Each supporting detail in the paragraph gives a reason owls hunt at night.', INF),
    w('summary', 'noun', 'a short retelling of the most important ideas, in your own words', 'Write a summary of the article in three sentences.', INF),
    w('topic sentence', 'noun', 'the line, often first, that tells what a paragraph is mostly about', 'The topic sentence says that deserts can be cold at night.', INF),
    w('transition', 'noun', 'a word or phrase that connects one idea to the next', 'Use a transition such as however to show a change in direction.', INF),
    w('signal word', 'noun', 'a clue like because or first that hints at how a text is organized', 'The signal word therefore tells you a result is coming.', INF),
    w('author\'s purpose', 'noun', 'the reason a writer creates a text: to inform, persuade, or entertain', 'The author\'s purpose in this article is to inform readers about safe biking.', INF)
  ];

  var affixes = [
    w('un-', 'prefix', 'not; also the opposite of an action', 'The unhappy puppy whined until someone came to unlock the door.', ['prefix']),
    w('re-', 'prefix', 'again or back', 'Please reread the directions before you begin.', ['prefix', 'latin']),
    w('dis-', 'prefix', 'not, the opposite of, or apart', 'The two friends disagree about which movie to see.', ['prefix', 'latin']),
    w('in-', 'prefix', 'not; also into or within', 'Her answer was incorrect, so she tried the problem again.', ['prefix', 'latin']),
    w('im-', 'prefix', 'not; also into (used before b, m, or p)', 'It is impossible to finish the puzzle with a piece missing.', ['prefix', 'latin']),
    w('non-', 'prefix', 'not or without', 'The library keeps nonfiction books on the second floor.', ['prefix', 'latin']),
    w('mis-', 'prefix', 'wrongly or badly', 'I misspelled the word because I was rushing.', ['prefix']),
    w('pre-', 'prefix', 'before', 'Preview the chapter by reading the headings first.', ['prefix', 'latin']),
    w('post-', 'prefix', 'after or later', 'The game was postponed until after the storm.', ['prefix', 'latin']),
    w('sub-', 'prefix', 'under or below', 'The submarine dove deep below the waves.', ['prefix', 'latin']),
    w('super-', 'prefix', 'above, beyond, or more than usual', 'The comic book hero had superhuman strength.', ['prefix', 'latin']),
    w('inter-', 'prefix', 'between or among', 'An international team of scientists studied the glacier.', ['prefix', 'latin']),
    w('trans-', 'prefix', 'across or through', 'Trucks transport fresh fruit across the country.', ['prefix', 'latin']),
    w('anti-', 'prefix', 'against', 'The nurse put antibacterial cream on the scrape.', ['prefix', 'greek']),
    w('de-', 'prefix', 'down, away, or the reverse of', 'Let the frozen bread defrost on the counter.', ['prefix', 'latin']),
    w('ex-', 'prefix', 'out of; also former', 'Breathe in through your nose, then exhale slowly.', ['prefix', 'latin']),
    w('co-', 'prefix', 'together or with', 'The two students were coauthors of the report.', ['prefix', 'latin']),
    w('semi-', 'prefix', 'half or partly', 'We sat in a semicircle around the storyteller.', ['prefix', 'latin']),
    w('tri-', 'prefix', 'three', 'A tricycle is easy for a small child to balance.', ['prefix']),
    w('bi-', 'prefix', 'two', 'She rode her bicycle to the library.', ['prefix', 'latin']),
    w('multi-', 'prefix', 'many', 'The parrot had multicolored feathers of red, blue, and yellow.', ['prefix', 'latin']),
    w('auto-', 'prefix', 'self, or by itself', 'The author signed an autograph for each reader.', ['prefix', 'greek']),
    w('over-', 'prefix', 'too much; also above', 'The pasta was mushy because it was overcooked.', ['prefix']),
    w('under-', 'prefix', 'too little; also below', 'Never underestimate how long a big project will take.', ['prefix']),
    w('mid-', 'prefix', 'middle', 'The owl began hunting around midnight.', ['prefix']),
    w('-ful', 'suffix', 'full of', 'Be careful when you carry the hot soup.', ['suffix']),
    w('-less', 'suffix', 'without', 'The fearless climber reached the top of the cliff.', ['suffix']),
    w('-ness', 'suffix', 'the state or quality of being', 'Her kindness made the new student feel welcome.', ['suffix']),
    w('-ment', 'suffix', 'the act, result, or state of', 'The puppy\'s excitement grew when it saw the leash.', ['suffix', 'latin']),
    w('-tion', 'suffix', 'the act or result of', 'The celebration lasted late into the night.', ['suffix', 'latin']),
    w('-able', 'suffix', 'that can be, or is worth being', 'These muddy pants are washable, so do not worry.', ['suffix', 'latin']),
    w('-er', 'suffix', 'a person or thing that does something; also more', 'The baker says bread is fresher in the morning.', ['suffix']),
    w('-est', 'suffix', 'the most', 'The giraffe is the tallest animal at the zoo.', ['suffix']),
    w('-ly', 'suffix', 'in a certain way', 'The cat moved quietly across the room.', ['suffix']),
    w('-y', 'suffix', 'full of or having', 'It was a rainy day, so recess was inside.', ['suffix']),
    w('-ous', 'suffix', 'full of or having', 'Crossing a busy highway on foot is dangerous.', ['suffix', 'latin']),
    w('-ist', 'suffix', 'a person who does, makes, or studies something', 'The artist painted a mural on the school wall.', ['suffix', 'greek']),
    w('-ize', 'suffix', 'to make or become', 'The team will finalize the plan on Friday.', ['suffix', 'greek']),
    w('-ology', 'suffix', 'the study of', 'Students who love animals might study zoology someday.', ['suffix', 'greek']),
    w('-al', 'suffix', 'relating to', 'Each student read a personal story aloud.', ['suffix', 'latin'])
  ];

  /* ---- part 2 (AI-214): Greek and Latin roots, three packs of 20 by grade ----
     A root's term is the root as it is usually taught (one spelling; 'spect', not 'spec/spect'). Its
     definition is its meaning, then which language it comes from; its example holds an English word
     built on it, so most root cards are left out of Fill in the blank (a root that is a whole word in
     its sentence, such as 'graph', is not). A second model checked every meaning and language
     against Merriam-Webster and the Online Etymology Dictionary, from memory; eight were also read
     on Wiktionary's pages (HISTORY.md, AI-214). Grade bands follow how common the derived words are
     in that grade's reading. */
  function r(term, lang, grade, definition, example) {
    return w(term, 'root', definition + ' (from ' + (lang === 'greek' ? 'Greek' : 'Latin') + ')', example, [lang, 'grade:' + grade]);
  }
  var roots6 = [
    r('graph', 'greek', 6, 'to write or draw', 'A bar graph shows how many students chose each lunch.'),
    r('port', 'latin', 6, 'to carry', 'The movers will transport the piano to the new house.'),
    r('tele', 'greek', 6, 'far off', 'We used a telescope to see the craters on the moon.'),
    r('bio', 'greek', 6, 'life', 'In biology class we watched a seed sprout roots.'),
    r('photo', 'greek', 6, 'light', 'Green plants use photosynthesis to make food from sunlight.'),
    r('phon', 'greek', 6, 'sound or voice', 'She put on her headphones to listen to the song.'),
    r('scrib', 'latin', 6, 'to write', 'The scribe copied the whole book by hand.'),
    r('dict', 'latin', 6, 'to say or tell', 'Look up the word in a dictionary to check its meaning.'),
    r('rupt', 'latin', 6, 'to break or burst', 'Please do not interrupt the speaker while she is talking.'),
    r('struct', 'latin', 6, 'to build', 'Workers will construct a new library downtown.'),
    r('spect', 'latin', 6, 'to look at or watch', 'The spectators cheered when the runner crossed the line.'),
    r('vis', 'latin', 6, 'to see', 'The fog was so thick that the lighthouse was barely visible.'),
    r('aud', 'latin', 6, 'to hear', 'Her whisper was barely audible from the back row.'),
    r('geo', 'greek', 6, 'earth', 'In geography we drew a map of the rivers in our state.'),
    r('meter', 'greek', 6, 'measure', 'The speedometer showed that the bus was going too fast.'),
    r('micro', 'greek', 6, 'small', 'We looked at a drop of pond water under a microscope.'),
    r('therm', 'greek', 6, 'heat', 'The thermometer on the porch read ninety degrees.'),
    r('cycl', 'greek', 6, 'circle or wheel', 'Our class will recycle the paper we used this week.'),
    r('aqua', 'latin', 6, 'water', 'The new aquarium has a tunnel where sharks swim overhead.'),
    r('mot', 'latin', 6, 'to move', 'A small motor makes the fan blades spin.')
  ];
  var roots7 = [
    r('chron', 'greek', 7, 'time', 'The class kept a chronicle of every day of the trip.'),
    r('log', 'greek', 7, 'word, speech, or reason', 'The dialogue between the two friends shows how they feel.'),
    r('path', 'greek', 7, 'feeling or suffering', 'She felt deep sympathy for the lost, shivering puppy.'),
    r('psych', 'greek', 7, 'mind or spirit', 'A psychologist studies how people think and why they act as they do.'),
    r('hydr', 'greek', 7, 'water', 'Drink plenty of water to stay hydrated during the game.'),
    r('cred', 'latin', 7, 'to believe', 'The ending was so surprising that it seemed incredible.'),
    r('ject', 'latin', 7, 'to throw', 'The projector throws the picture onto the white wall.'),
    r('duct', 'latin', 7, 'to lead', 'A guide will conduct our group through the museum.'),
    r('mit', 'latin', 7, 'to send', 'Submit your essay online by Friday afternoon.'),
    r('ven', 'latin', 7, 'to come', 'Young inventors shared their ideas at the science convention.'),
    r('tract', 'latin', 7, 'to pull or drag', 'The farmer used a tractor to pull the heavy wagon.'),
    r('flect', 'latin', 7, 'to bend', 'A calm lake can reflect the trees along its shore.'),
    r('pend', 'latin', 7, 'to hang', 'The pendulum in the old clock swings back and forth.'),
    r('voc', 'latin', 7, 'voice, or to call', 'Learning new vocabulary helps you read harder books.'),
    r('manu', 'latin', 7, 'hand', 'The factory will manufacture five hundred bikes this year.'),
    r('ped', 'latin', 7, 'foot', 'Pedestrians waited at the corner for the light to change.'),
    r('terr', 'latin', 7, 'earth or land', 'The explorers mapped the territory between the two rivers.'),
    r('sol', 'latin', 7, 'sun', 'Solar panels on the roof turn sunlight into electricity.'),
    r('loc', 'latin', 7, 'place', 'The local library stays open late on Thursdays.'),
    r('capt', 'latin', 7, 'to take or seize', 'The team tried to capture the other side\'s flag.')
  ];
  var roots8 = [
    r('phil', 'greek', 8, 'love, or loving', 'A generous philanthropist paid for the new park.'),
    r('anthrop', 'greek', 8, 'human being', 'In anthropology, scientists study how people lived long ago.'),
    r('dem', 'greek', 8, 'the people', 'In a democracy, citizens vote to choose their leaders.'),
    r('crat', 'greek', 8, 'power or rule', 'An autocrat rules alone, and no one can check that power.'),
    r('morph', 'greek', 8, 'form or shape', 'A caterpillar goes through metamorphosis to become a butterfly.'),
    r('pseud', 'greek', 8, 'false', 'The author published her first novel under a pseudonym.'),
    r('onym', 'greek', 8, 'name or word', 'Happy and glad are synonyms because they mean nearly the same.'),
    r('chrom', 'greek', 8, 'color', 'The artist made a monochrome painting in shades of blue.'),
    r('scope', 'greek', 8, 'to look at or examine', 'The nurse listened to my heart with a stethoscope.'),
    r('bene', 'latin', 8, 'well or good', 'The school thanked the benefactor who gave money for the new gym.'),
    r('mal', 'latin', 8, 'bad or badly', 'The printer had a malfunction and jammed every page.'),
    r('greg', 'latin', 8, 'flock or group', 'Fans began to congregate near the stage before the show.'),
    r('fid', 'latin', 8, 'trust or faith', 'After practicing all week, she felt confident about the test.'),
    r('vor', 'latin', 8, 'to eat greedily or swallow', 'A lion is a carnivore that hunts other animals for food.'),
    r('ambul', 'latin', 8, 'to walk', 'The ambulance raced through traffic to the hospital.'),
    r('spir', 'latin', 8, 'to breathe', 'Running makes your respiration speed up.'),
    r('vert', 'latin', 8, 'to turn', 'Convert the fraction to a decimal before you add.'),
    r('cogn', 'latin', 8, 'to know or learn', 'I did not recognize my cousin after his haircut.'),
    r('omni', 'latin', 8, 'all', 'A bear is an omnivore, eating both berries and fish.'),
    r('sequ', 'latin', 8, 'to follow', 'The sequel picks up the story one year later.')
  ];

  /* ---- part 2 (AI-214): Tier-2 academic words, three packs of 40 by grade ----
     Cross-subject words a student meets in every class, not one subject's terms; an original
     selection and original wording, no published list's definitions or order. The example holds the
     word as it is on the card (never first in the sentence, so its case matches). */
  var T6 = ['tier2', 'grade:6'], T7 = ['tier2', 'grade:7'], T8 = ['tier2', 'grade:8'];
  var tier26 = [
    w('identify', 'verb', 'to find something and say what it is', 'Can you identify the main character in the first chapter?', T6),
    w('predict', 'verb', 'to say what you think will happen next', 'Look at the cover and predict what the story will be about.', T6),
    w('observe', 'verb', 'to watch something carefully to learn about it', 'We will observe the plant each morning and record its height.', T6),
    w('organize', 'verb', 'to put things in an order that makes sense', 'Use a chart to organize your notes before you write.', T6),
    w('estimate', 'verb', 'to make a careful guess about an amount', 'First estimate the answer, then solve the problem exactly.', T6),
    w('examine', 'verb', 'to look at something closely and carefully', 'The detective will examine the muddy footprints by the door.', T6),
    w('classify', 'verb', 'to sort things into groups by what they share', 'We will classify the rocks by color and texture.', T6),
    w('select', 'verb', 'to pick from a group', 'Please select one book from the shelf to read this week.', T6),
    w('explain', 'verb', 'to make something clear by telling how or why', 'Be ready to explain how you got your answer.', T6),
    w('describe', 'verb', 'to tell what something is like', 'Use your five senses to describe the busy market.', T6),
    w('respond', 'verb', 'to answer or react', 'Take a minute to respond to the question in your journal.', T6),
    w('achieve', 'verb', 'to reach a goal through effort', 'With steady practice, you can achieve your reading goal.', T6),
    w('require', 'verb', 'to need, or to make necessary', 'Some recipes require eggs, but this one does not.', T6),
    w('increase', 'verb', 'to grow, or make larger, in number or amount', 'Adding more water will increase the size of the puddle.', T6),
    w('decrease', 'verb', 'to shrink, or make smaller, in number or amount', 'Turning off the lights will decrease how much power we use.', T6),
    w('include', 'verb', 'to have or take in as one part of a whole', 'Be sure to include a title on your poster.', T6),
    w('focus', 'verb', 'to give all your attention to one thing', 'Put away the cards so you can focus on the reading.', T6),
    w('rely', 'verb', 'to trust or depend on someone or something', 'The team can rely on its goalie to stay calm.', T6),
    w('assist', 'verb', 'to help someone do something', 'Two students will assist the librarian after lunch.', T6),
    w('detect', 'verb', 'to notice or discover something that is hard to find', 'The alarm can detect smoke before you smell it.', T6),
    w('occur', 'verb', 'to happen', 'Earthquakes occur most often near the edges of large plates of rock.', T6),
    w('method', 'noun', 'a planned way of doing something', 'My method for spelling tests is to write each word three times.', T6),
    w('purpose', 'noun', 'the reason something is done or made', 'The purpose of the fence is to keep the goats in the field.', T6),
    w('effect', 'noun', 'a change that happens because of something else', 'One effect of the storm was a power outage on our street.', T6),
    w('approach', 'noun', 'a way of dealing with a task or problem', 'Try a new approach if your first plan does not work.', T6),
    w('benefit', 'noun', 'something good or helpful that comes from an action', 'One benefit of walking to school is the fresh air.', T6),
    w('region', 'noun', 'a large area that shares certain features', 'This region gets more snow than any other part of the state.', T6),
    w('process', 'noun', 'a set of steps that leads to a result', 'Making paper by hand is a slow process.', T6),
    w('alternative', 'noun', 'another choice that could be used instead', 'If it rains, the alternative is to hold the picnic in the gym.', T6),
    w('option', 'noun', 'one of the things you can choose', 'Soup is the warmest option on the lunch menu.', T6),
    w('similar', 'adjective', 'almost alike, but not exactly the same', 'The two puppies look similar, but one has a white paw.', T6),
    w('accurate', 'adjective', 'correct and free of mistakes', 'Check your measurements so your map is accurate.', T6),
    w('complete', 'adjective', 'having every part; finished', 'Turn in your packet when it is complete.', T6),
    w('major', 'adjective', 'large or important', 'The bridge closing caused a major traffic jam.', T6),
    w('minor', 'adjective', 'small or less important', 'There is a minor mistake in the second line, just a missing comma.', T6),
    w('typical', 'adjective', 'usual for a certain kind of thing', 'On a typical school day, I wake up at six thirty.', T6),
    w('obvious', 'adjective', 'easy to see or understand', 'From the muddy paws, it was obvious the dog had been outside.', T6),
    w('frequent', 'adjective', 'happening often', 'There were frequent fire drills during the first month of school.', T6),
    w('recent', 'adjective', 'happening a short time ago', 'Our most recent field trip was to the science center.', T6),
    w('essential', 'adjective', 'needed; very important', 'Water is essential for every living thing.', T6)
  ];
  var tier27 = [
    w('analyze', 'verb', 'to study something closely by breaking it into its parts', 'We will analyze the poem to find how the poet builds a feeling of loneliness.', T7),
    w('interpret', 'verb', 'to explain or decide what something means', 'Each reader may interpret the ending a little differently.', T7),
    w('infer', 'verb', 'to figure out something from clues that are not stated', 'From her shaking hands, we can infer that the girl is nervous.', T7),
    w('evaluate', 'verb', 'to judge how good, useful, or important something is', 'Use the checklist to evaluate your partner\'s lab report.', T7),
    w('illustrate', 'verb', 'to make an idea clear with examples or pictures', 'Draw a diagram to illustrate how the water moves.', T7),
    w('demonstrate', 'verb', 'to show clearly how something works or is true', 'The coach will demonstrate the correct way to shoot a free throw.', T7),
    w('emphasize', 'verb', 'to give special attention to something to show it matters', 'Speak louder to emphasize the most important word.', T7),
    w('establish', 'verb', 'to start or set up something meant to last', 'The town wants to establish a new community garden.', T7),
    w('indicate', 'verb', 'to point out or show', 'Dark clouds often indicate that rain is coming.', T7),
    w('determine', 'verb', 'to find out or decide after thinking', 'Test the soil to determine which plants will grow best.', T7),
    w('contribute', 'verb', 'to give or add something to help a group or a result', 'Everyone should contribute one idea to the discussion.', T7),
    w('convey', 'verb', 'to get an idea or feeling across to others', 'The dark colors in the painting convey a sad mood.', T7),
    w('maintain', 'verb', 'to keep something in good condition or the same', 'Volunteers maintain the trail by clearing fallen branches.', T7),
    w('modify', 'verb', 'to change something a little', 'You may modify the recipe by using less sugar.', T7),
    w('obtain', 'verb', 'to get something, often with effort', 'You must obtain a permission slip before the trip.', T7),
    w('participate', 'verb', 'to take part in an activity', 'All students may participate in the spelling bee.', T7),
    w('perceive', 'verb', 'to notice or understand through the senses or the mind', 'Some animals perceive sounds that people cannot hear.', T7),
    w('reveal', 'verb', 'to show something that was hidden', 'The last chapter will reveal who took the missing key.', T7),
    w('vary', 'verb', 'to be different from one to another', 'Prices vary from store to store, so compare before you buy.', T7),
    w('assess', 'verb', 'to judge the amount, value, or quality of something', 'The nurse will assess how badly the ankle is hurt.', T7),
    w('interact', 'verb', 'to act on, talk with, or work with each other', 'In this game, players interact by trading cards.', T7),
    w('consequence', 'noun', 'something that happens as a result of an action', 'Missing the bus had one consequence: he was late for the test.', T7),
    w('factor', 'noun', 'one of the things that causes or shapes a result', 'Weather was a big factor in the team\'s loss.', T7),
    w('function', 'noun', 'the job or purpose something has', 'The function of the roots is to take in water.', T7),
    w('impact', 'noun', 'a strong effect on someone or something', 'The new park had a big impact on the neighborhood.', T7),
    w('strategy', 'noun', 'a plan for reaching a goal', 'Her strategy was to answer the easy questions first.', T7),
    w('trait', 'noun', 'a quality that makes a person or thing what it is', 'Honesty is the trait I value most in a friend.', T7),
    w('aspect', 'noun', 'one part or side of a situation or idea', 'The best aspect of the trip was the boat ride.', T7),
    w('concept', 'noun', 'a general idea', 'The concept of fairness comes up in many of our stories.', T7),
    w('context', 'noun', 'the words, events, or setting around something that help explain it', 'Use the context of the sentence to guess the new word.', T7),
    w('outcome', 'noun', 'the final result', 'No one could guess the outcome of the close race.', T7),
    w('significant', 'adjective', 'important enough to notice or to matter', 'There was a significant drop in temperature overnight.', T7),
    w('distinct', 'adjective', 'clearly different or separate', 'Each bird has a distinct song.', T7),
    w('adequate', 'adjective', 'good enough, or enough for a need', 'Make sure the plant gets adequate sunlight.', T7),
    w('apparent', 'adjective', 'easy to see; clear', 'It was apparent from his smile that he had won.', T7),
    w('consistent', 'adjective', 'staying the same over time', 'A consistent bedtime helps you feel rested.', T7),
    w('precise', 'adjective', 'exact and careful', 'The recipe gives a precise amount of salt.', T7),
    w('previous', 'adjective', 'coming before', 'Review your notes from the previous lesson.', T7),
    w('primary', 'adjective', 'first or most important', 'Our primary goal is to finish the model by Friday.', T7),
    w('complex', 'adjective', 'having many connected parts; not simple', 'A city\'s subway map can look complex at first.', T7)
  ];
  var tier28 = [
    w('synthesize', 'verb', 'to combine ideas from different places into one new whole', 'Your report should synthesize what you learned from all three articles.', T8),
    w('articulate', 'verb', 'to say something clearly and well', 'Practice your speech so you can articulate each point.', T8),
    w('advocate', 'verb', 'to speak up in support of an idea or cause', 'The students advocate for more bike racks at school.', T8),
    w('allocate', 'verb', 'to set aside or hand out for a purpose', 'The club will allocate half its money to the food drive.', T8),
    w('anticipate', 'verb', 'to expect something and get ready for it', 'Good drivers anticipate what other cars might do.', T8),
    w('deduce', 'verb', 'to reach an answer by careful thinking from facts', 'From the wet coat, we could deduce that it was raining.', T8),
    w('derive', 'verb', 'to come from a starting point or origin', 'Many English words derive from older languages.', T8),
    w('diminish', 'verb', 'to become or make smaller or weaker', 'The sound began to diminish as the train moved away.', T8),
    w('elaborate', 'verb', 'to add more detail to an idea', 'Please elaborate on your answer with an example.', T8),
    w('enhance', 'verb', 'to make something better or stronger', 'Fresh herbs enhance the flavor of the soup.', T8),
    w('integrate', 'verb', 'to bring parts together into one whole', 'The new plan will integrate art into every science unit.', T8),
    w('reinforce', 'verb', 'to make something stronger', 'Steel bars reinforce the concrete in the bridge.', T8),
    w('sustain', 'verb', 'to keep something going over time', 'A healthy breakfast can sustain your energy until lunch.', T8),
    w('transform', 'verb', 'to change completely in form or nature', 'Volunteers will transform the empty lot into a garden.', T8),
    w('undermine', 'verb', 'to weaken something slowly or secretly', 'Constant teasing can undermine a person\'s confidence.', T8),
    w('contradict', 'verb', 'to say or show the opposite of something', 'The new results contradict what the scientists first thought.', T8),
    w('constrain', 'verb', 'to hold back or limit', 'A small budget can constrain what the club is able to do.', T8),
    w('coherent', 'adjective', 'clear, with parts that fit together sensibly', 'Transitions help make your paragraph coherent.', T8),
    w('comprehensive', 'adjective', 'including everything or nearly everything', 'The guide gives a comprehensive list of the park\'s trails.', T8),
    w('explicit', 'adjective', 'stated clearly and directly', 'The directions were explicit: no phones during the test.', T8),
    w('implicit', 'adjective', 'suggested but not stated directly', 'Her silence held an implicit message that she was upset.', T8),
    w('objective', 'adjective', 'based on facts, not on feelings', 'A news report should be objective and fair.', T8),
    w('subjective', 'adjective', 'based on personal feelings or tastes', 'Picking the best song is subjective, because everyone has different tastes.', T8),
    w('plausible', 'adjective', 'seeming reasonable or likely to be true', 'His excuse sounded plausible, so the teacher believed him.', T8),
    w('prevalent', 'adjective', 'common or widespread', 'Colds are prevalent during the winter months.', T8),
    w('profound', 'adjective', 'very deep or strong in meaning or feeling', 'The trip had a profound effect on how she saw the world.', T8),
    w('subsequent', 'adjective', 'coming after something else', 'The first test was hard, but subsequent tests were easier.', T8),
    w('substantial', 'adjective', 'large in amount or importance', 'The storm caused substantial damage to the barn.', T8),
    w('underlying', 'adjective', 'lying beneath; basic but not easily seen', 'The underlying cause of the fight was jealousy.', T8),
    w('ambiguous', 'adjective', 'able to be understood in more than one way', 'The ending is ambiguous, so readers argue about what happened.', T8),
    w('arbitrary', 'adjective', 'chosen without a reason or rule', 'The order of the names on the list was arbitrary.', T8),
    w('inevitable', 'adjective', 'certain to happen; unable to be avoided', 'With dark clouds overhead, rain seemed inevitable.', T8),
    w('hypothetical', 'adjective', 'imagined in order to explore an idea; not real', 'Consider a hypothetical town with no cars at all.', T8),
    w('preliminary', 'adjective', 'coming before the main part', 'The preliminary round decides who goes to the finals.', T8),
    w('criteria', 'noun', 'the standards used to judge or decide something (singular: criterion)', 'The judges listed the criteria for the art contest.', T8),
    w('discrepancy', 'noun', 'a difference between things that should match', 'There was a discrepancy between the receipt and the money in the drawer.', T8),
    w('implication', 'noun', 'a meaning or result that is suggested but not stated', 'The implication of the dark sky was that the game might be canceled.', T8),
    w('notion', 'noun', 'an idea or belief', 'He had a notion that the old house was haunted.', T8),
    w('nuance', 'noun', 'a small, subtle difference in meaning or feeling', 'Listen for the nuance in her voice when she says she is fine.', T8),
    w('rationale', 'noun', 'the reasons behind a choice or action', 'The principal explained the rationale for the new schedule.', T8)
  ];

  /* E03 part 3 (AI-383, wishlist WE10 part 1): literary terms, grades 6 to 12, and the commonly
     confused words. A confusable card's term is the pair or trio as it is taught ('affect / effect'),
     its definition takes each in turn ('first: ...; second: ...') without using any of them, its
     partOfSpeech is '' (the halves differ; the definition says which is which where it matters), and
     its example uses one of them. */
  var LIT = ['literary'];
  var literary = [
    w('plot', 'noun', 'the series of events that make up a story', 'The plot moves quickly once the twins find the map.', LIT),
    w('exposition', 'noun', 'the opening part of a story that introduces the characters, setting, and situation', 'In the exposition, we meet Rosa and learn that her family runs a bakery.', LIT),
    w('inciting incident', 'noun', 'the event that sets the main problem of a story in motion', 'The inciting incident is the strange letter that arrives in chapter two.', LIT),
    w('rising action', 'noun', 'the events that build tension as the main problem grows', 'During the rising action, the storm gets worse and the hikers lose the trail.', LIT),
    w('climax', 'noun', 'the turning point of a story, where tension is highest', 'The climax comes when Mara finally faces the wolf at the gate.', LIT),
    w('falling action', 'noun', 'the events after the turning point that lead toward the ending', 'In the falling action, the friends walk home and talk about what happened.', LIT),
    w('resolution', 'noun', 'the end of a story, where the main problem is settled', 'The resolution shows the two brothers fixing the fence together.', LIT),
    w('conflict', 'noun', 'the struggle between opposing forces that drives a story', 'The main conflict is between Leo and his own fear of deep water.', LIT),
    w('protagonist', 'noun', 'the main character, whose struggle the story follows', 'The protagonist of the novel is a girl who trains carrier pigeons.', LIT),
    w('antagonist', 'noun', 'the character or force working against the main character', 'In this story, the antagonist is not a person but a long, cold winter.', LIT),
    w('setting', 'noun', 'the time and place in which a story happens', 'The setting is a small fishing town during a summer drought.', LIT),
    w('theme', 'noun', 'a message or big idea about life that a story explores', 'One theme of the story is that courage can be quiet.', LIT),
    w('point of view', 'noun', 'the position from which a story is told, such as first or third person', 'The point of view shifts when the second narrator takes over.', LIT),
    w('narrator', 'noun', 'the voice that tells the story', 'The narrator admits that she was not there when the fire started.', LIT),
    w('unreliable narrator', 'noun', 'a storyteller whose account the reader cannot fully trust', 'By the last chapter, readers see that Jonah is an unreliable narrator.', LIT),
    w('characterization', 'noun', 'the ways a writer shows what a character is like', 'The author\'s characterization of Gus relies on what other people say about him.', LIT),
    w('dynamic character', 'noun', 'a character who changes in an important way during the story', 'Nina is a dynamic character who learns to trust her new stepfather.', LIT),
    w('static character', 'noun', 'a character who stays the same from beginning to end', 'The grumpy neighbor is a static character who is still grumpy at the end.', LIT),
    w('foil', 'noun', 'a character whose contrasting traits highlight the traits of another', 'Calm, careful Ben is a foil to his reckless cousin.', LIT),
    w('flashback', 'noun', 'a scene that interrupts the story to show an earlier event', 'A flashback shows the day the old man first came to the island.', LIT),
    w('foreshadowing', 'noun', 'hints or clues about what will happen later in a story', 'The cracked bridge on the first page is foreshadowing of the accident.', LIT),
    w('suspense', 'noun', 'a feeling of tense uncertainty about what will happen next', 'The ticking clock adds suspense to the final chapter.', LIT),
    w('symbolism', 'noun', 'the use of an object, person, or image to stand for an idea', 'The writer uses symbolism when the caged bird stands for the girl\'s lost freedom.', LIT),
    w('motif', 'noun', 'an image or idea that repeats through a work and adds meaning', 'Broken mirrors are a motif that appears in every part of the book.', LIT),
    w('allusion', 'noun', 'a brief reference to a well-known story, event, or person', 'Calling the long trip an odyssey is an allusion to an ancient poem.', LIT),
    w('imagery', 'noun', 'descriptive language that appeals to the five senses', 'The poem\'s imagery lets us smell the smoke and hear the crackling logs.', LIT),
    w('metaphor', 'noun', 'a comparison saying one thing is another, without using like or as', 'In the metaphor "the classroom was a zoo," the noise becomes animal chaos.', LIT),
    w('simile', 'noun', 'a comparison of two unlike things using like or as', 'The simile "her voice was as soft as rain" helps us hear the singer.', LIT),
    w('personification', 'noun', 'giving human qualities or actions to an object, animal, or idea', 'The line "the wind whispered secrets" uses personification.', LIT),
    w('hyperbole', 'noun', 'deliberate exaggeration used for emphasis or humor', 'Saying that you have a million chores to do is hyperbole.', LIT),
    w('alliteration', 'noun', 'the repetition of the same first sound in nearby words', 'The phrase "silly snakes slide slowly" uses alliteration.', LIT),
    w('onomatopoeia', 'noun', 'a word that imitates the sound it names, like buzz or sizzle', 'The comic uses onomatopoeia such as crash and thump to fill the scene with noise.', LIT),
    w('tone', 'noun', 'the writer\'s attitude toward the subject, shown through word choice', 'The tone of the review is playful, full of jokes and exclamation points.', LIT),
    w('mood', 'noun', 'the feeling a piece of writing creates in the reader', 'The dark forest and the howling wind create an eerie mood.', LIT),
    w('diction', 'noun', 'a writer\'s or speaker\'s choice of words', 'The narrator\'s formal diction makes him sound older than he is.', LIT),
    w('dramatic irony', 'noun', 'when the audience knows something that a character does not', 'There is dramatic irony because we know the cake is ruined and she does not.', LIT),
    w('situational irony', 'noun', 'when what happens is the opposite of what is expected', 'In a moment of situational irony, the fire station burns down.', LIT),
    w('verbal irony', 'noun', 'saying the opposite of what is really meant', 'Saying "lovely day for a picnic" in a downpour is verbal irony.', LIT),
    w('satire', 'noun', 'writing that uses humor to mock and criticize people or society', 'The story is a satire of a town that holds meetings about having too many meetings.', LIT),
    w('allegory', 'noun', 'a story whose characters and events stand for deeper moral or political ideas', 'The tale of the greedy crows is an allegory about unfair rulers.', LIT),
    w('archetype', 'noun', 'a character, plot, or symbol found in stories across many cultures and times', 'The wise old mentor is an archetype found in stories all over the world.', LIT),
    w('stanza', 'noun', 'a group of lines that forms a unit in a poem', 'Each stanza of the poem describes a different season.', LIT),
    w('meter', 'noun', 'the regular pattern of stressed and unstressed syllables in a line of poetry', 'The steady meter of the poem sounds like a horse trotting.', LIT),
    w('rhyme scheme', 'noun', 'the pattern of end sounds in a poem, marked with letters like ABAB', 'The rhyme scheme of each stanza is ABAB.', LIT),
    w('free verse', 'noun', 'poetry with no regular pattern of beat or rhyme', 'She wrote her poem in free verse so that it would sound like speech.', LIT),
    w('iambic pentameter', 'noun', 'ten syllables per line: five pairs, each unstressed then stressed', 'A line like "the morning light came softly through the glass" is iambic pentameter.', LIT),
    w('sonnet', 'noun', 'a fourteen-line poem with a set rhyme pattern', 'For the contest, Ana wrote a sonnet about her grandmother\'s garden.', LIT),
    w('soliloquy', 'noun', 'a speech in which a character alone on stage speaks private thoughts aloud', 'In her soliloquy, the queen admits that she is afraid.', LIT),
    w('aside', 'noun', 'a short remark to the audience that the other characters cannot hear', 'In a quick aside, the servant tells us the plan will fail.', LIT),
    w('dialogue', 'noun', 'the words that characters speak to each other', 'The dialogue between the sisters shows how much they care for each other.', LIT),
    w('genre', 'noun', 'a category of writing, such as mystery, fantasy, or poetry', 'Science fiction is my favorite genre because it imagines the future.', LIT),
    w('tragedy', 'noun', 'a serious story in which the main character comes to ruin', 'The play is a tragedy, so the hero\'s pride leads to his fall.', LIT),
    w('tragic flaw', 'noun', 'a weakness in a hero that leads to the hero\'s downfall', 'The king\'s tragic flaw is that he trusts no one.', LIT),
    w('oxymoron', 'noun', 'two words with opposite meanings placed side by side, like "deafening silence"', 'The phrase "jumbo shrimp" is a common oxymoron.', LIT),
    w('paradox', 'noun', 'a statement that seems to contradict itself but holds a truth', 'The paradox "the more you share, the more you have" puzzled the class.', LIT),
    w('juxtaposition', 'noun', 'placing two different things side by side to show a contrast', 'The juxtaposition of the mansion and the tent makes the gap between rich and poor clear.', LIT),
    w('understatement', 'noun', 'describing something as smaller or less serious than it really is', 'Calling the hurricane "a bit of rain" was an understatement.', LIT),
    w('connotation', 'noun', 'the feelings or ideas a word suggests beyond its dictionary meaning', 'The word "home" has a warmer connotation than the word "house" does.', LIT),
    w('denotation', 'noun', 'the exact dictionary meaning of a word', 'The denotation of "snake" is simply a legless reptile.', LIT),
    w('epiphany', 'noun', 'a sudden moment of deep understanding or realization', 'Kai has an epiphany when he realizes his father\'s strictness is really worry.', LIT)
  ];

  var CONF = ['confusable'];
  var confusables = [
    w('affect / effect', '', 'first: usually a verb, to influence; second: usually a noun, a result', 'Lack of sleep can affect how well you do on a test.', CONF),
    w('accept / except', '', 'first: to take or agree to; second: leaving out, apart from', 'Everyone came to the picnic except my cousin.', CONF),
    w('their / there / they\'re', '', 'first: belonging to them; second: in that place; third: they are', 'The twins left their jackets on the bus.', CONF),
    w('your / you\'re', '', 'first: belonging to you; second: you are', 'Tell me when you\'re ready to leave.', CONF),
    w('its / it\'s', '', 'first: belonging to it; second: it is, or it has', 'The dog wagged its tail at the mail carrier.', CONF),
    w('to / too / two', '', 'first: toward, or before a verb; second: also, or very; third: the number 2', 'We ate too much popcorn at the movie.', CONF),
    w('then / than', '', 'first: at that time, or next; second: used when comparing', 'My backpack is heavier than yours.', CONF),
    w('lose / loose', '', 'first: to misplace, or to fail to win; second: not tight', 'The loose board on the porch creaks when you step on it.', CONF),
    w('whose / who\'s', '', 'first: belonging to which person; second: who is, or who has', 'Do you know whose umbrella this is?', CONF),
    w('principal / principle', '', 'first: the head of a school, or main; second: a basic rule or belief', 'The principal read the morning announcements.', CONF),
    w('complement / compliment', '', 'first: something that completes or goes well with another; second: praise', 'Mia gave her friend a compliment on her drawing.', CONF),
    w('stationary / stationery', '', 'first: not moving; second: writing paper and envelopes', 'The bus stayed stationary while the train passed.', CONF),
    w('desert / dessert', '', 'first: a dry land, or to abandon; second: a sweet food after a meal', 'We had apple pie for dessert.', CONF),
    w('weather / whether', '', 'first: conditions outside, like rain or wind; second: if, when naming choices', 'I cannot decide whether to join the band or the choir.', CONF),
    w('allusion / illusion', '', 'first: an indirect reference; second: a false appearance or idea', 'The magician\'s floating coin was only an illusion.', CONF),
    w('advice / advise', '', 'first: a noun, a suggestion; second: a verb, to suggest or recommend', 'My aunt gave me good advice about saving money.', CONF),
    w('breath / breathe', '', 'first: a noun, air taken in; second: a verb, to take in air', 'Take a deep breath before you start your speech.', CONF),
    w('capital / capitol', '', 'first: a government\'s city, an uppercase letter, or money; second: a lawmakers\' building', 'Begin every sentence with a capital letter.', CONF),
    w('conscience / conscious', '', 'first: an inner sense of right and wrong; second: awake and aware', 'After the fall, the skater was conscious and talking.', CONF),
    w('elicit / illicit', '', 'first: to draw out a response; second: against the law or rules', 'The teacher\'s joke was meant to elicit a laugh.', CONF),
    w('emigrate / immigrate', '', 'first: to leave a country to live elsewhere; second: to move into a new country', 'Her grandparents chose to emigrate when her mother was a baby.', CONF),
    w('farther / further', '', 'first: at a greater distance; second: to a greater degree, or additional', 'The lake was farther away than the map made it look.', CONF),
    w('fewer / less', '', 'first: a smaller number of things you can count; second: a smaller amount', 'This line has fewer people, so let\'s wait here.', CONF),
    w('lay / lie', '', 'first: to put or place something down; second: to rest or recline', 'Please lay the papers on my desk.', CONF),
    w('passed / past', '', 'first: went by, or succeeded on a test; second: a time before now, or beyond', 'We drove past the old mill on the way home.', CONF),
    w('personal / personnel', '', 'first: private, belonging to one person; second: the people working for an organization', 'Keep your personal belongings in your locker.', CONF),
    w('precede / proceed', '', 'first: to come before; second: to go forward or continue', 'A short speech will precede the awards.', CONF),
    w('quiet / quite', '', 'first: making little noise; second: very, or to a large degree', 'The test was quite a bit easier than I expected.', CONF),
    w('sight / site / cite', '', 'first: the ability to see; second: a place; third: to name a source', 'The building site was fenced off for safety.', CONF),
    w('who / whom', '', 'first: the one doing the action; second: the one receiving the action', 'To whom should I give this note?', CONF),
    w('among / between', '', 'first: within a group of three or more; second: usually joining just two', 'The cat hid between the sofa and the wall.', CONF),
    w('lead / led', '', 'first: to guide, or a soft gray metal; second: guided, in the past', 'The ranger led us to the waterfall.', CONF),
    w('choose / chose', '', 'first: to pick, now or later; second: picked, in the past', 'Yesterday I chose the blue notebook.', CONF),
    w('bare / bear', '', 'first: uncovered or empty; second: a large furry animal, or to carry', 'He walked across the beach in bare feet.', CONF),
    w('brake / break', '', 'first: a part that slows or stops a vehicle; second: to split, or a pause', 'Squeeze the brake as you ride down the hill.', CONF),
    w('aloud / allowed', '', 'first: out loud, so others hear; second: permitted', 'Read the first paragraph aloud to your partner.', CONF),
    w('council / counsel', '', 'first: a group that makes decisions; second: advice, or to give advice', 'The student council voted on the theme for the dance.', CONF),
    w('ensure / insure', '', 'first: to make certain; second: to buy financial protection against loss or damage', 'Check your answers to ensure you did not skip any.', CONF),
    w('imply / infer', '', 'first: to suggest without saying directly; second: to conclude from clues', 'From the empty bowl, I infer that the dog ate the cookies.', CONF),
    w('everyday / every day', '', 'first: ordinary or common; second: each day', 'I walk the dog every day after school.', CONF)
  ];

  /* ---- part 4 (AI-385, wishlist WE10 part 2): high school, two Tier-2 packs of 40 and 25 roots ----
     The same rules as part 2's: cross-subject words, none already in a 6-8 pack or in the other
     band, the 11-12 words harder than the 9-10; roots none of part 2's 60, none a whole word in its
     sentence, so every one is left out of Fill in the blank (ROOT_NOTE). Tags name the band
     ('grade:9-10', 'grade:11-12', 'grade:9-12'). Checked by a second model (HISTORY.md, AI-385). */
  var T910 = ['tier2', 'grade:9-10'], T1112 = ['tier2', 'grade:11-12'];
  var tier2910 = [
    w('assert', 'verb', 'to state something firmly as true', 'The lawyer will assert that her client was home all night.', T910),
    w('attribute', 'verb', 'to say that something was caused by or comes from a certain source', 'Historians attribute the town\'s rapid growth to the new railroad.', T910),
    w('compile', 'verb', 'to gather information from many places into one collection', 'We will compile our survey results into one chart.', T910),
    w('differentiate', 'verb', 'to tell things apart, or to show how they are not alike', 'Can you differentiate between a fact and an opinion?', T910),
    w('distort', 'verb', 'to twist something so it no longer shows the truth', 'A misleading graph can distort what the numbers really show.', T910),
    w('generate', 'verb', 'to make or produce something', 'Wind turbines generate electricity for the whole town.', T910),
    w('incorporate', 'verb', 'to include something as part of a larger whole', 'Try to incorporate two quotations into your paragraph.', T910),
    w('presume', 'verb', 'to suppose something is true without proof', 'Do not presume that the shortest answer is the right one.', T910),
    w('refine', 'verb', 'to improve something by making small changes', 'Use your partner\'s comments to refine your thesis.', T910),
    w('speculate', 'verb', 'to guess about something without enough facts to be sure', 'Readers can only speculate about what happens after the final chapter.', T910),
    w('verify', 'verb', 'to check that something is true or correct', 'Always verify a surprising statistic with a second source.', T910),
    w('depict', 'verb', 'to show or represent something in a picture or in words', 'The mural on the library wall will depict the history of our town.', T910),
    w('hinder', 'verb', 'to make it harder for something to happen or move forward', 'Heavy rain may hinder the search for the missing hikers.', T910),
    w('initiate', 'verb', 'to start or begin something', 'The club plans to initiate a recycling program this spring.', T910),
    w('formulate', 'verb', 'to plan or develop an idea carefully', 'Each lab group must formulate a question it can test.', T910),
    w('critique', 'verb', 'to judge the strengths and weaknesses of a work', 'Today we will critique each other\'s drafts in pairs.', T910),
    w('hypothesis', 'noun', 'a possible explanation that can be tested', 'Her hypothesis was that plants grow faster under blue light.', T910),
    w('premise', 'noun', 'an idea an argument starts from and assumes is true', 'The whole debate rests on the premise that people act in their own interest.', T910),
    w('framework', 'noun', 'a basic structure that supports or organizes ideas or parts', 'The rubric gives us a framework for grading our own essays.', T910),
    w('phenomenon', 'noun', 'an event or fact that can be observed, often an unusual one', 'The northern lights are a phenomenon caused by particles from the sun.', T910),
    w('correlation', 'noun', 'a connection in which two things tend to change together', 'The study found a correlation between sleep and test scores.', T910),
    w('dimension', 'noun', 'a measurement such as length or width, or one side of something', 'Friendship adds a new dimension to the story\'s conflict.', T910),
    w('consensus', 'noun', 'general agreement among most members of a group', 'After an hour of debate, the class reached a consensus on the field trip.', T910),
    w('dilemma', 'noun', 'a hard choice between two options, often both unpleasant', 'The main character faces a dilemma: tell the truth or protect her friend.', T910),
    w('proportion', 'noun', 'a part compared with the whole, or the balance between parts', 'A large proportion of the students walk to school.', T910),
    w('component', 'noun', 'one part of a larger system or whole', 'Each component of the engine must fit perfectly.', T910),
    w('mechanism', 'noun', 'the parts or process that make something work', 'The lock\'s mechanism jammed, so the door would not open.', T910),
    w('feasible', 'adjective', 'possible to do with the time and resources available', 'Building a garden by Friday is not feasible with only three volunteers.', T910),
    w('comparable', 'adjective', 'alike enough to be fairly measured against each other', 'The two tablets have comparable batteries, so the price decided it.', T910),
    w('extensive', 'adjective', 'covering a large area or including a great deal', 'The museum has an extensive collection of ancient coins.', T910),
    w('compatible', 'adjective', 'able to exist or work together without trouble', 'This charger is not compatible with my older tablet.', T910),
    w('controversial', 'adjective', 'causing strong disagreement among people', 'The new dress code was a controversial topic at the meeting.', T910),
    w('conventional', 'adjective', 'following the usual or accepted way of doing things', 'Instead of a conventional report, she made a short podcast.', T910),
    w('crucial', 'adjective', 'extremely important; needed for success', 'Getting enough sleep is crucial before a big exam.', T910),
    w('fundamental', 'adjective', 'basic and necessary, forming the base for everything else', 'Reading carefully is a fundamental skill in every subject.', T910),
    w('evident', 'adjective', 'easy to see or understand; clear', 'It was evident from his smile that he had passed.', T910),
    w('diverse', 'adjective', 'made up of many different kinds', 'Our school has a diverse set of clubs, from chess to robotics.', T910),
    w('consequently', 'adverb', 'as a result of what came before', 'The bridge was closed and, consequently, the bus took a longer route.', T910),
    w('nevertheless', 'adverb', 'even so; in spite of that', 'The hike was long and steep; nevertheless, everyone reached the top.', T910),
    w('simultaneously', 'adverb', 'at the same time', 'The drummer can play two rhythms simultaneously.', T910)
  ];
  var tier21112 = [
    w('corroborate', 'verb', 'to support a statement or idea with more evidence', 'Two witnesses were able to corroborate the driver\'s account.', T1112),
    w('substantiate', 'verb', 'to prove a claim is true by giving evidence', 'The author never tries to substantiate her boldest claim.', T1112),
    w('scrutinize', 'verb', 'to examine something very closely, looking for errors or details', 'Editors scrutinize every quotation before the article runs.', T1112),
    w('facilitate', 'verb', 'to make a process easier or help it happen', 'A student volunteer will facilitate each small-group discussion.', T1112),
    w('mitigate', 'verb', 'to make something less harsh, serious, or painful', 'Planting trees can mitigate the heat in city neighborhoods.', T1112),
    w('exacerbate', 'verb', 'to make a problem or bad situation worse', 'Skipping meals can exacerbate stress during exam week.', T1112),
    w('delineate', 'verb', 'to describe or mark out something precisely', 'The first paragraph should delineate the limits of your research.', T1112),
    w('extrapolate', 'verb', 'to predict beyond the known facts by extending a trend', 'From five years of data, we can extrapolate how large the town might grow.', T1112),
    w('reconcile', 'verb', 'to bring two opposing ideas or people into agreement', 'The essay tries to reconcile personal freedom with the need for rules.', T1112),
    w('postulate', 'verb', 'to suggest something as true, as a base for reasoning', 'Early astronomers did postulate that the planets moved in perfect circles.', T1112),
    w('circumvent', 'verb', 'to find a way around a rule or obstacle', 'The hikers had to circumvent the flooded trail by climbing the ridge.', T1112),
    w('perpetuate', 'verb', 'to cause something, often harmful, to continue', 'Stereotypes in films can perpetuate unfair ideas about whole groups.', T1112),
    w('elucidate', 'verb', 'to make something clear by explaining it', 'The diagram helps elucidate how a bill becomes a law.', T1112),
    w('discern', 'verb', 'to notice or recognize something that is not obvious', 'In the dim light, it was hard to discern the path.', T1112),
    w('preclude', 'verb', 'to prevent something from happening, or make it impossible', 'A sprained ankle may preclude her from running in Saturday\'s race.', T1112),
    w('supplant', 'verb', 'to take the place of something, often by force or by being better', 'Electric buses may soon supplant the old diesel fleet.', T1112),
    w('paradigm', 'noun', 'a model or accepted pattern of thinking about something', 'The discovery caused a paradigm shift in how doctors treated the disease.', T1112),
    w('ideology', 'noun', 'a set of beliefs that guides a group or a political system', 'Each party\'s ideology shapes the laws it supports.', T1112),
    w('dichotomy', 'noun', 'a sharp division between two opposite things', 'The novel questions the simple dichotomy between heroes and villains.', T1112),
    w('precedent', 'noun', 'an earlier event or decision used as an example for later ones', 'The court\'s ruling set a precedent for future cases.', T1112),
    w('caveat', 'noun', 'a warning or limit attached to a statement', 'The study\'s one caveat was its small number of volunteers.', T1112),
    w('catalyst', 'noun', 'something that causes or speeds up a change', 'The flood became a catalyst for new building rules.', T1112),
    w('corollary', 'noun', 'a result that follows naturally from something already shown', 'A corollary of the new schedule is a shorter lunch period.', T1112),
    w('proponent', 'noun', 'a person who argues in favor of an idea', 'As a proponent of later start times, Dana cited research on teen sleep.', T1112),
    w('impetus', 'noun', 'a force or reason that drives something to happen', 'The broken heater was the impetus for the school\'s energy audit.', T1112),
    w('anomaly', 'noun', 'something that differs from what is normal or expected', 'One test score was an anomaly, far higher than all the others.', T1112),
    w('conjecture', 'noun', 'an opinion or guess formed without complete evidence', 'Without the missing letters, the historian\'s theory is only conjecture.', T1112),
    w('inherent', 'adjective', 'existing as a natural, permanent part of something', 'Every experiment carries some inherent risk of error.', T1112),
    w('intrinsic', 'adjective', 'belonging to the basic nature of something, not coming from outside', 'She valued the intrinsic reward of solving the puzzle, not the prize.', T1112),
    w('empirical', 'adjective', 'based on observation or experiment rather than theory alone', 'The claim needs empirical evidence, not just opinion.', T1112),
    w('pragmatic', 'adjective', 'dealing with problems in a practical, realistic way', 'The mayor took a pragmatic approach and fixed the worst roads first.', T1112),
    w('salient', 'adjective', 'most noticeable or important', 'Underline the most salient details in the passage.', T1112),
    w('tenuous', 'adjective', 'very weak or thin, easily broken or doubted', 'The link between the two events is tenuous at best.', T1112),
    w('ubiquitous', 'adjective', 'found everywhere', 'Phones have become ubiquitous in high school hallways.', T1112),
    w('cogent', 'adjective', 'clear, logical, and convincing', 'Her cogent argument changed several minds in the debate.', T1112),
    w('contingent', 'adjective', 'depending on something else happening', 'The picnic is contingent on good weather.', T1112),
    w('pervasive', 'adjective', 'spreading widely through every part of something', 'A pervasive smell of smoke filled the whole building.', T1112),
    w('conversely', 'adverb', 'in an opposite way; from the reverse side', 'Some plants need full sun; conversely, ferns grow best in shade.', T1112),
    w('ostensibly', 'adverb', 'appearing to be true, though perhaps not really so', 'The meeting was ostensibly about the budget, but it turned into a debate about parking.', T1112),
    w('tacitly', 'adverb', 'in a way that is understood without being said', 'By staying silent, the committee tacitly approved the plan.', T1112)
  ];
  function rh(term, lang, definition, example) {
    return w(term, 'root', definition + ' (from ' + (lang === 'greek' ? 'Greek' : 'Latin') + ')', example, [lang, 'grade:9-12']);
  }
  var rootsHs = [
    rh('arch', 'greek', 'chief, or to rule', 'The monarchy ended when the last king gave up his throne.'),
    rh('poly', 'greek', 'many', 'A hexagon is a polygon with six sides.'),
    rh('pan', 'greek', 'all or every', 'From the summit we had a panorama of the whole valley.'),
    rh('mono', 'greek', 'one or single', 'In her monologue, the actor spoke alone on the stage for three minutes.'),
    rh('dox', 'greek', 'opinion or belief', 'The young scientist challenged the orthodox view of how the illness spread.'),
    rh('gnos', 'greek', 'to know', 'The doctor made a diagnosis after reading the X-ray.'),
    rh('soph', 'greek', 'wisdom', 'In philosophy class we debated whether people are born good.'),
    rh('theo', 'greek', 'god', 'A scholar of theology wrote a history of ancient temples.'),
    rh('astr', 'greek', 'star', 'An astronaut floated outside the space station to fix a panel.'),
    rh('derm', 'greek', 'skin', 'A dermatologist checked the rash on his arm.'),
    rh('cardi', 'greek', 'heart', 'A cardiologist treats problems of the heart and blood vessels.'),
    rh('kine', 'greek', 'to move', 'A rolling bowling ball has kinetic energy.'),
    rh('bell', 'latin', 'war', 'The colonists\' rebellion began with a protest over taxes.'),
    rh('ced', 'latin', 'to go, or to yield', 'After the votes were counted, the candidate chose to concede the race.'),
    rh('jur', 'latin', 'law, or to swear', 'The jury listened to both lawyers before reaching a decision.'),
    rh('mort', 'latin', 'death', 'In the myth, the hero was mortal, so even he could not escape death.'),
    rh('luc', 'latin', 'light', 'The translucent curtain let soft light into the room.'),
    rh('cur', 'latin', 'to run', 'A strong current pulled the raft downstream.'),
    rh('fract', 'latin', 'to break', 'The X-ray showed a small fracture in her wrist.'),
    rh('grat', 'latin', 'pleasing or thankful', 'He wrote a note to show his gratitude for the ride.'),
    rh('magn', 'latin', 'great or large', 'A hand lens can magnify an ant until you can see its legs.'),
    rh('nov', 'latin', 'new', 'The novice skater held the wall on her first lap.'),
    rh('pac', 'latin', 'peace', 'The pacifist refused to fight in any war.'),
    rh('temp', 'latin', 'time', 'The contemporary art museum shows work by living artists.'),
    rh('viv', 'latin', 'to live', 'Rain helped revive the wilted garden.')
  ];

  /* WG15 parts (a) and (b) (AI-440, wishlist 2026-12-13): the seven Spanish starter decks, 175 words, grades
     6 to 8, novice. A pack here carries `lang: 'es'` (the Word Lists review gives it to the list it makes, and
     WordList.applyImport keeps it), and each word also has a `gender` ('m' or 'f' for a noun, '' for a phrase),
     which the "Gender on cards" setting shows. A card is a bare singular noun with no article (the article is
     what Gender on cards adds), the English meaning is the `definition`, and the `example` is a short original
     sentence holding the term. Spanish only here; the French and German decks follow below (part c), the label maker's packs are a later row.
     A noun that does not take its article by the ending alone is handled by genderArticle() below
     (el agua, el aula, las matemáticas). Latin-American-acceptable classroom Spanish where the two differ
     (computadora, jugo, papa, borrador). Model-drafted, second-model checked; no native speaker has read it. */
  function ws(topic, term, partOfSpeech, gender, definition, example) {
    return { term: term, definition: definition, example: example, partOfSpeech: partOfSpeech, gender: gender, tags: ['spanish', topic] };
  }
  var esClassroom = [
    ws('classroom', 'libro', 'noun', 'm', 'book', 'Abre tu libro en la página diez.'),
    ws('classroom', 'cuaderno', 'noun', 'm', 'notebook', 'Escribo la tarea en mi cuaderno.'),
    ws('classroom', 'lápiz', 'noun', 'm', 'pencil', 'Necesito un lápiz para el examen.'),
    ws('classroom', 'bolígrafo', 'noun', 'm', 'pen', 'Firma la hoja con un bolígrafo azul.'),
    ws('classroom', 'borrador', 'noun', 'm', 'eraser', 'Usa el borrador para corregir el error.'),
    ws('classroom', 'regla', 'noun', 'f', 'ruler', 'Mide la línea con una regla.'),
    ws('classroom', 'mochila', 'noun', 'f', 'backpack', 'Mi mochila está debajo de la silla.'),
    ws('classroom', 'escritorio', 'noun', 'm', 'desk', 'La profesora tiene muchos libros en el escritorio.'),
    ws('classroom', 'silla', 'noun', 'f', 'chair', 'Siéntate en la silla, por favor.'),
    ws('classroom', 'mesa', 'noun', 'f', 'table', 'Ponemos los libros sobre la mesa.'),
    ws('classroom', 'pizarra', 'noun', 'f', 'board (for writing on in class)', 'La profesora escribe la fecha en la pizarra.'),
    ws('classroom', 'pared', 'noun', 'f', 'wall', 'Hay un mapa en la pared.'),
    ws('classroom', 'puerta', 'noun', 'f', 'door', 'Cierra la puerta, por favor.'),
    ws('classroom', 'ventana', 'noun', 'f', 'window', 'La ventana está abierta porque hace calor.'),
    ws('classroom', 'reloj', 'noun', 'm', 'clock or watch', 'El reloj marca las ocho de la mañana.'),
    ws('classroom', 'computadora', 'noun', 'f', 'computer', 'Uso la computadora para escribir mi ensayo.'),
    ws('classroom', 'papel', 'noun', 'm', 'paper', 'Dibujo con lápiz en el papel.'),
    ws('classroom', 'hoja', 'noun', 'f', 'sheet of paper', 'Escribe tu nombre en la hoja.'),
    ws('classroom', 'carpeta', 'noun', 'f', 'folder', 'Guardo mis tareas en una carpeta azul.'),
    ws('classroom', 'marcador', 'noun', 'm', 'marker', 'Dibujo el mapa con un marcador rojo.'),
    ws('classroom', 'tiza', 'noun', 'f', 'chalk', 'La profesora escribe con tiza blanca.'),
    ws('classroom', 'pegamento', 'noun', 'm', 'glue', 'Uso pegamento para pegar la foto.'),
    ws('classroom', 'calculadora', 'noun', 'f', 'calculator', 'No puedo usar la calculadora en el examen.'),
    ws('classroom', 'mapa', 'noun', 'm', 'map', 'El mapa muestra todos los países de América del Sur.'),
    ws('classroom', 'bandera', 'noun', 'f', 'flag', 'La bandera está al lado de la puerta.'),
    ws('classroom', 'diccionario', 'noun', 'm', 'dictionary', 'Busco la palabra en el diccionario.'),
    ws('classroom', 'estante', 'noun', 'm', 'shelf', 'Los libros están en el estante.'),
    ws('classroom', 'sacapuntas', 'noun', 'm', 'pencil sharpener', 'Mi lápiz no tiene punta; necesito el sacapuntas.'),
    ws('classroom', 'aula', 'noun', 'f', 'classroom', 'El aula está limpia y ordenada.'),
    ws('classroom', 'pupitre', 'noun', 'm', 'student desk', 'Cada estudiante tiene su propio pupitre.')
  ];
  var esGreetings = [
    ws('greetings', 'hola', 'interjection', '', 'hello', 'Hola, ¿cómo te llamas?'),
    ws('greetings', 'adiós', 'interjection', '', 'goodbye', 'Adiós, nos vemos mañana.'),
    ws('greetings', 'buenos días', 'phrase', '', 'good morning', 'Buenos días, profesora.'),
    ws('greetings', 'buenas tardes', 'phrase', '', 'good afternoon', 'Buenas tardes, ¿cómo están todos?'),
    ws('greetings', 'buenas noches', 'phrase', '', 'good evening; good night', 'Buenas noches, que descanses.'),
    ws('greetings', 'hasta luego', 'phrase', '', 'see you later', 'Hasta luego, nos vemos después del almuerzo.'),
    ws('greetings', 'hasta mañana', 'phrase', '', 'see you tomorrow', 'Hasta mañana, clase.'),
    ws('greetings', 'nos vemos', 'phrase', '', 'see you around', 'Nos vemos el lunes en la escuela.'),
    ws('greetings', 'por favor', 'phrase', '', 'please', 'Pásame el libro, por favor.'),
    ws('greetings', 'gracias', 'interjection', '', 'thank you', 'Gracias por ayudarme con la tarea.'),
    ws('greetings', 'muchas gracias', 'phrase', '', 'thank you very much', 'Muchas gracias por el regalo.'),
    ws('greetings', 'de nada', 'phrase', '', 'you are welcome', 'De nada, fue un placer.'),
    ws('greetings', 'perdón', 'interjection', '', 'excuse me; sorry', 'Perdón, no escuché la pregunta.'),
    ws('greetings', 'con permiso', 'phrase', '', 'excuse me (to get past someone)', 'Con permiso, necesito pasar.'),
    ws('greetings', 'lo siento', 'phrase', '', 'I am sorry', 'Lo siento, llegué tarde a clase.'),
    ws('greetings', 'mucho gusto', 'phrase', '', 'nice to meet you', 'Mucho gusto, me llamo Ana.'),
    ws('greetings', '¿cómo estás?', 'phrase', '', 'how are you?', '¿Cómo estás? Yo estoy muy bien.'),
    ws('greetings', 'bien', 'adverb', '', 'well; fine', 'Estoy bien, gracias.'),
    ws('greetings', 'mal', 'adverb', '', 'badly; not well', 'Hoy me siento mal porque tengo dolor de cabeza.'),
    ws('greetings', 'así así', 'phrase', '', 'so-so', 'Hoy estoy así así, un poco cansado.')
  ];
  var esNumbers = [
    ws('numbers', 'cero', 'number', '', 'zero', 'La temperatura de hoy es de cero grados.'),
    ws('numbers', 'uno', 'number', '', 'one', 'Uno más uno son dos.'),
    ws('numbers', 'dos', 'number', '', 'two', 'Hay dos ventanas en el aula.'),
    ws('numbers', 'tres', 'number', '', 'three', 'Mi clase de arte empieza a las tres.'),
    ws('numbers', 'cuatro', 'number', '', 'four', 'Cuatro estudiantes llegaron temprano.'),
    ws('numbers', 'cinco', 'number', '', 'five', 'Compré cinco lápices nuevos.'),
    ws('numbers', 'seis', 'number', '', 'six', 'Mi hermano tiene seis años.'),
    ws('numbers', 'siete', 'number', '', 'seven', 'La semana tiene siete días.'),
    ws('numbers', 'ocho', 'number', '', 'eight', 'Dormimos ocho horas por la noche.'),
    ws('numbers', 'nueve', 'number', '', 'nine', 'Son las nueve de la mañana.'),
    ws('numbers', 'diez', 'number', '', 'ten', 'Cuento hasta diez muy rápido.'),
    ws('numbers', 'once', 'number', '', 'eleven', 'Hay once jugadores en un equipo de fútbol.'),
    ws('numbers', 'doce', 'number', '', 'twelve', 'Un año tiene doce meses.'),
    ws('numbers', 'trece', 'number', '', 'thirteen', 'Mi primo cumple trece años mañana.'),
    ws('numbers', 'catorce', 'number', '', 'fourteen', 'Hay catorce niños en el club de lectura.'),
    ws('numbers', 'quince', 'number', '', 'fifteen', 'Tengo quince minutos para terminar el examen.'),
    ws('numbers', 'dieciséis', 'number', '', 'sixteen', 'Hay dieciséis sillas en el aula.'),
    ws('numbers', 'diecisiete', 'number', '', 'seventeen', 'Mi hermana mayor cumple diecisiete años en mayo.'),
    ws('numbers', 'dieciocho', 'number', '', 'eighteen', 'Hay dieciocho libros en el estante.'),
    ws('numbers', 'diecinueve', 'number', '', 'nineteen', 'Hay diecinueve estudiantes en el club de ajedrez.'),
    ws('numbers', 'veinte', 'number', '', 'twenty', 'Mi clase tiene veinte estudiantes.'),
    ws('numbers', 'veintiuno', 'number', '', 'twenty-one', 'Diez más once son veintiuno.'),
    ws('numbers', 'treinta', 'number', '', 'thirty', 'Abril tiene treinta días.'),
    ws('numbers', 'cuarenta', 'number', '', 'forty', 'La clase dura cuarenta minutos.'),
    ws('numbers', 'cincuenta', 'number', '', 'fifty', 'El libro tiene cincuenta páginas.'),
    ws('numbers', 'sesenta', 'number', '', 'sixty', 'Una hora tiene sesenta minutos.'),
    ws('numbers', 'setenta', 'number', '', 'seventy', 'Mi abuela tiene setenta años.'),
    ws('numbers', 'ochenta', 'number', '', 'eighty', 'Mi abuelo tiene ochenta años.'),
    ws('numbers', 'noventa', 'number', '', 'ninety', 'Saqué noventa puntos en el examen.'),
    ws('numbers', 'cien', 'number', '', 'one hundred', 'Un siglo tiene cien años.'),
    ws('numbers', 'mil', 'number', '', 'one thousand', 'Hay mil libros en la biblioteca de la escuela.')
  ];
  var esCalendar = [
    ws('calendar-weather', 'lunes', 'noun', 'm', 'Monday', 'Los lunes tenemos clase de música.'),
    ws('calendar-weather', 'martes', 'noun', 'm', 'Tuesday', 'Mi equipo juega el martes por la tarde.'),
    ws('calendar-weather', 'miércoles', 'noun', 'm', 'Wednesday', 'El miércoles voy a la biblioteca.'),
    ws('calendar-weather', 'jueves', 'noun', 'm', 'Thursday', 'Los jueves hay club de ajedrez.'),
    ws('calendar-weather', 'viernes', 'noun', 'm', 'Friday', 'El viernes no hay tarea.'),
    ws('calendar-weather', 'sábado', 'noun', 'm', 'Saturday', 'El sábado visito a mis abuelos.'),
    ws('calendar-weather', 'domingo', 'noun', 'm', 'Sunday', 'El domingo descanso con mi familia.'),
    ws('calendar-weather', 'enero', 'noun', '', 'January', 'Mi cumpleaños es en enero.'),
    ws('calendar-weather', 'febrero', 'noun', '', 'February', 'Febrero es el mes más corto del año.'),
    ws('calendar-weather', 'marzo', 'noun', '', 'March', 'Mi examen de ciencias es en marzo.'),
    ws('calendar-weather', 'abril', 'noun', '', 'April', 'Mi hermano nació en abril.'),
    ws('calendar-weather', 'mayo', 'noun', '', 'May', 'Mi prima nació en mayo.'),
    ws('calendar-weather', 'junio', 'noun', '', 'June', 'En mi escuela, el año escolar termina en junio.'),
    ws('calendar-weather', 'julio', 'noun', '', 'July', 'En julio visitamos a mis tíos.'),
    ws('calendar-weather', 'agosto', 'noun', '', 'August', 'En mi escuela, el año escolar empieza en agosto.'),
    ws('calendar-weather', 'septiembre', 'noun', '', 'September', 'Septiembre es el noveno mes del año.'),
    ws('calendar-weather', 'octubre', 'noun', '', 'October', 'Octubre es el décimo mes del año.'),
    ws('calendar-weather', 'noviembre', 'noun', '', 'November', 'Mi examen de historia es en noviembre.'),
    ws('calendar-weather', 'diciembre', 'noun', '', 'December', 'Diciembre es el último mes del año.'),
    ws('calendar-weather', 'sol', 'noun', 'm', 'sun', 'Hoy hay sol y el cielo está azul.'),
    ws('calendar-weather', 'lluvia', 'noun', 'f', 'rain', 'La lluvia cae sobre el patio de la escuela.'),
    ws('calendar-weather', 'viento', 'noun', 'm', 'wind', 'El viento mueve las hojas de los árboles.'),
    ws('calendar-weather', 'nube', 'noun', 'f', 'cloud', 'Hay una nube grande en el cielo.'),
    ws('calendar-weather', 'nieve', 'noun', 'f', 'snow', 'Los niños juegan en la nieve.'),
    ws('calendar-weather', 'tormenta', 'noun', 'f', 'storm', 'Hay una tormenta con truenos esta noche.'),
    ws('calendar-weather', 'calor', 'noun', 'm', 'heat; hot weather', 'Hace mucho calor en verano.'),
    ws('calendar-weather', 'frío', 'noun', 'm', 'cold', 'Hace frío, así que llevo un abrigo.'),
    ws('calendar-weather', 'niebla', 'noun', 'f', 'fog', 'Hay niebla y no veo el edificio.'),
    ws('calendar-weather', 'tiempo', 'noun', 'm', 'weather (also: time)', '¿Qué tiempo hace hoy?')
  ];
  var esFamily = [
    ws('family', 'familia', 'noun', 'f', 'family', 'Mi familia es grande y muy divertida.'),
    ws('family', 'madre', 'noun', 'f', 'mother', 'Mi madre trabaja en un hospital.'),
    ws('family', 'padre', 'noun', 'm', 'father', 'Mi padre cocina los domingos.'),
    ws('family', 'mamá', 'noun', 'f', 'mom', 'Mi mamá me ayuda con la tarea.'),
    ws('family', 'papá', 'noun', 'm', 'dad', 'Mi papá lee el periódico por la mañana.'),
    ws('family', 'hermano', 'noun', 'm', 'brother', 'Mi hermano juega al fútbol.'),
    ws('family', 'hermana', 'noun', 'f', 'sister', 'Mi hermana mayor estudia música.'),
    ws('family', 'abuelo', 'noun', 'm', 'grandfather', 'Mi abuelo cuenta historias muy graciosas.'),
    ws('family', 'abuela', 'noun', 'f', 'grandmother', 'Mi abuela prepara una sopa deliciosa.'),
    ws('family', 'tío', 'noun', 'm', 'uncle', 'Mi tío vive en otra ciudad.'),
    ws('family', 'tía', 'noun', 'f', 'aunt', 'Mi tía es maestra de ciencias.'),
    ws('family', 'primo', 'noun', 'm', 'cousin (male)', 'Mi primo es muy alto.'),
    ws('family', 'prima', 'noun', 'f', 'cousin (female)', 'Mi prima tiene un perro pequeño.'),
    ws('family', 'hijo', 'noun', 'm', 'son', 'El hijo de mi vecina va a mi escuela.'),
    ws('family', 'hija', 'noun', 'f', 'daughter', 'La hija de mi tía es mi prima.'),
    ws('family', 'sobrino', 'noun', 'm', 'nephew', 'Mi sobrino tiene cinco años y le gustan los dinosaurios.'),
    ws('family', 'sobrina', 'noun', 'f', 'niece', 'Mi sobrina tiene siete años y va a la escuela primaria.'),
    ws('family', 'nieto', 'noun', 'm', 'grandson', 'Mi abuela quiere mucho a su nieto.'),
    ws('family', 'nieta', 'noun', 'f', 'granddaughter', 'La nieta de mi vecina es mi amiga.'),
    ws('family', 'bebé', 'noun', 'm', 'baby', 'El bebé duerme en su cuna.')
  ];
  var esFood = [
    ws('food', 'agua', 'noun', 'f', 'water', 'Bebo un vaso de agua después de correr.'),
    ws('food', 'leche', 'noun', 'f', 'milk', 'Tomo leche con el cereal.'),
    ws('food', 'jugo', 'noun', 'm', 'juice', 'Mi jugo favorito es el de naranja.'),
    ws('food', 'pan', 'noun', 'm', 'bread', 'Compramos pan fresco en la panadería.'),
    ws('food', 'queso', 'noun', 'm', 'cheese', 'Me gusta el sándwich de queso.'),
    ws('food', 'huevo', 'noun', 'm', 'egg', 'Mi papá fríe un huevo para el desayuno.'),
    ws('food', 'carne', 'noun', 'f', 'meat', 'La carne está en el refrigerador.'),
    ws('food', 'pollo', 'noun', 'm', 'chicken (as food)', 'Hoy almorzamos pollo con arroz.'),
    ws('food', 'pescado', 'noun', 'm', 'fish (as food)', 'El pescado se cocina en el horno.'),
    ws('food', 'arroz', 'noun', 'm', 'rice', 'El arroz es parte de muchas comidas.'),
    ws('food', 'sopa', 'noun', 'f', 'soup', 'La sopa de verduras está caliente.'),
    ws('food', 'ensalada', 'noun', 'f', 'salad', 'Preparo una ensalada con tomate y lechuga.'),
    ws('food', 'fruta', 'noun', 'f', 'fruit', 'Como fruta todos los días.'),
    ws('food', 'manzana', 'noun', 'f', 'apple', 'Una manzana roja está sobre la mesa.'),
    ws('food', 'naranja', 'noun', 'f', 'orange (the fruit)', 'Exprimo una naranja para el jugo.'),
    ws('food', 'uva', 'noun', 'f', 'grape', 'Esta uva verde es muy dulce.'),
    ws('food', 'fresa', 'noun', 'f', 'strawberry', 'La fresa es roja y dulce.'),
    ws('food', 'sandía', 'noun', 'f', 'watermelon', 'La sandía es perfecta en verano.'),
    ws('food', 'verdura', 'noun', 'f', 'vegetable', 'Debemos comer verduras todos los días.'),
    ws('food', 'zanahoria', 'noun', 'f', 'carrot', 'El conejo come una zanahoria.'),
    ws('food', 'tomate', 'noun', 'm', 'tomato', 'Corto un tomate para la ensalada.'),
    ws('food', 'papa', 'noun', 'f', 'potato', 'La papa se cultiva en los Andes.'),
    ws('food', 'galleta', 'noun', 'f', 'cookie', 'Quiero una galleta con leche.'),
    ws('food', 'helado', 'noun', 'm', 'ice cream', 'Mi helado favorito es el de chocolate.'),
    ws('food', 'desayuno', 'noun', 'm', 'breakfast', 'El desayuno es la primera comida del día.'),
    ws('food', 'almuerzo', 'noun', 'm', 'lunch', 'Comemos el almuerzo en la cafetería.'),
    ws('food', 'cena', 'noun', 'f', 'dinner', 'La cena está lista a las siete.'),
    ws('food', 'mantequilla', 'noun', 'f', 'butter', 'Pongo mantequilla en el pan.'),
    ws('food', 'sal', 'noun', 'f', 'salt', 'La sopa necesita un poco de sal.'),
    ws('food', 'hamburguesa', 'noun', 'f', 'hamburger', 'Pido una hamburguesa sin cebolla.')
  ];
  var esSubjects = [
    ws('school-subjects', 'matemáticas', 'noun', 'f', 'math', 'Mi clase de matemáticas es a las nueve.'),
    ws('school-subjects', 'ciencias', 'noun', 'f', 'science', 'En ciencias estudiamos las plantas.'),
    ws('school-subjects', 'historia', 'noun', 'f', 'history', 'En historia leemos sobre las civilizaciones antiguas.'),
    ws('school-subjects', 'geografía', 'noun', 'f', 'geography', 'En geografía aprendemos los nombres de los países.'),
    ws('school-subjects', 'inglés', 'noun', 'm', 'English (the language or the class)', 'Mi clase de inglés es muy divertida.'),
    ws('school-subjects', 'español', 'noun', 'm', 'Spanish (the language or the class)', 'Hablo español con mi abuela.'),
    ws('school-subjects', 'arte', 'noun', 'm', 'art', 'En arte pintamos un paisaje.'),
    ws('school-subjects', 'música', 'noun', 'f', 'music', 'En música aprendemos a tocar la flauta.'),
    ws('school-subjects', 'tecnología', 'noun', 'f', 'technology', 'En tecnología aprendemos a programar.'),
    ws('school-subjects', 'lectura', 'noun', 'f', 'reading', 'En lectura comentamos un cuento corto.'),
    ws('school-subjects', 'escritura', 'noun', 'f', 'writing', 'En escritura practicamos cómo escribir un ensayo.'),
    ws('school-subjects', 'educación física', 'noun', 'f', 'physical education', 'En educación física corremos en el patio.'),
    ws('school-subjects', 'geometría', 'noun', 'f', 'geometry', 'En geometría medimos los ángulos.'),
    ws('school-subjects', 'biología', 'noun', 'f', 'biology', 'En biología estudiamos las células.'),
    ws('school-subjects', 'química', 'noun', 'f', 'chemistry', 'En química hacemos experimentos con colores.')
  ];

  /* WG15 part (c) (AI-441, wishlist 2026-12-13): the seven French and the seven German starter decks, 175 words
     each (350), the same seven topics and counts as the Spanish ones, grades 6 to 8, novice. The shape is the
     Spanish decks' exactly: `lang` 'fr' or 'de' on the pack, a `gender` on every word ('m' or 'f' for a French
     noun; 'm', 'f' or 'n' for a German one; '' for a phrase, an interjection, an adjective, an adverb, a number
     and a month name), the tags 'french' or 'german' and the topic, the English meaning as the `definition`, a
     short original `example` holding the term. Standard French (France) and standard German (Germany), classroom
     neutral. A German noun is written with its capital letter; a French noun is a bare singular with no article.
     Where genderArticle() cannot tell the article from the ending alone it knows the word: French l' before a
     vowel or a mute h (l'école (f)), le/la before an aspirated h (le hamburger), and the plural-only school
     subjects (les mathématiques, les sciences). A few terms are spelled the same in English (table, orange, fruit,
     art, cousin, hamburger, six; Wind, Butter, Baby, Computer, Orange, Cousin, Hamburger), so their English
     meaning is the same spelling; the test lists them. Model-drafted, second-model checked; no native speaker
     has read it. */
  function wk(tag) {
    return function (topic, term, partOfSpeech, gender, definition, example) {
      return { term: term, definition: definition, example: example, partOfSpeech: partOfSpeech, gender: gender, tags: [tag, topic] };
    };
  }
  var wf = wk('french'), wd = wk('german');
  var frClassroom = [
    wf('classroom', 'livre', 'noun', 'm', 'book', 'Ouvre ton livre à la page dix.'),
    wf('classroom', 'cahier', 'noun', 'm', 'notebook', "J'écris mes devoirs dans mon cahier."),
    wf('classroom', 'crayon', 'noun', 'm', 'pencil', "J'ai besoin d'un crayon pour l'examen."),
    wf('classroom', 'stylo', 'noun', 'm', 'pen', 'Écris ton nom avec un stylo bleu.'),
    wf('classroom', 'gomme', 'noun', 'f', 'eraser', "Utilise la gomme pour corriger l'erreur."),
    wf('classroom', 'règle', 'noun', 'f', 'ruler', 'Mesure la ligne avec une règle.'),
    wf('classroom', 'sac à dos', 'noun', 'm', 'backpack', 'Mon sac à dos est sous la chaise.'),
    wf('classroom', 'bureau', 'noun', 'm', 'desk', 'Le professeur a beaucoup de livres sur son bureau.'),
    wf('classroom', 'chaise', 'noun', 'f', 'chair', "Assieds-toi sur la chaise, s'il te plaît."),
    wf('classroom', 'table', 'noun', 'f', 'table', 'Nous posons les livres sur la table.'),
    wf('classroom', 'tableau', 'noun', 'm', 'board (for writing on in class)', 'Le professeur écrit la date au tableau.'),
    wf('classroom', 'mur', 'noun', 'm', 'wall', 'Il y a une carte sur le mur.'),
    wf('classroom', 'porte', 'noun', 'f', 'door', "Ferme la porte, s'il te plaît."),
    wf('classroom', 'fenêtre', 'noun', 'f', 'window', "La fenêtre est ouverte parce qu'il fait chaud."),
    wf('classroom', 'horloge', 'noun', 'f', 'clock', "L'horloge indique huit heures."),
    wf('classroom', 'ordinateur', 'noun', 'm', 'computer', "J'utilise l'ordinateur pour écrire ma rédaction."),
    wf('classroom', 'papier', 'noun', 'm', 'paper', 'Je dessine au crayon sur le papier.'),
    wf('classroom', 'feuille', 'noun', 'f', 'sheet of paper', 'Écris ton nom sur la feuille.'),
    wf('classroom', 'classeur', 'noun', 'm', 'binder', 'Je range mes devoirs dans un classeur bleu.'),
    wf('classroom', 'feutre', 'noun', 'm', 'marker (felt-tip pen)', 'Je dessine la carte avec un feutre rouge.'),
    wf('classroom', 'craie', 'noun', 'f', 'chalk', 'Le professeur écrit avec de la craie blanche.'),
    wf('classroom', 'colle', 'noun', 'f', 'glue', "J'utilise de la colle pour fixer la photo."),
    wf('classroom', 'calculatrice', 'noun', 'f', 'calculator', "Je ne peux pas utiliser la calculatrice à l'examen."),
    wf('classroom', 'carte', 'noun', 'f', 'map', "La carte montre tous les pays d'Europe."),
    wf('classroom', 'drapeau', 'noun', 'm', 'flag', 'Le drapeau est à côté de la porte.'),
    wf('classroom', 'dictionnaire', 'noun', 'm', 'dictionary', 'Je cherche le mot dans le dictionnaire.'),
    wf('classroom', 'étagère', 'noun', 'f', 'shelf', "Les livres sont sur l'étagère."),
    wf('classroom', 'taille-crayon', 'noun', 'm', 'pencil sharpener', 'Mon crayon est cassé, je prends le taille-crayon.'),
    wf('classroom', 'salle de classe', 'noun', 'f', 'classroom', 'La salle de classe est propre et bien rangée.'),
    wf('classroom', 'trousse', 'noun', 'f', 'pencil case', 'Mon stylo est dans ma trousse.')
  ];
  var frGreetings = [
    wf('greetings', 'bonjour', 'interjection', '', 'hello; good morning', 'Bonjour, comment tu t\'appelles ?'),
    wf('greetings', 'bonsoir', 'interjection', '', 'good evening', 'Bonsoir, la classe, bienvenue au club.'),
    wf('greetings', 'salut', 'interjection', '', 'hi; bye (informal)', 'Salut, Léa, tu vas bien ?'),
    wf('greetings', 'au revoir', 'phrase', '', 'goodbye', 'Au revoir, à demain.'),
    wf('greetings', 'bonne nuit', 'phrase', '', 'good night', 'Bonne nuit, fais de beaux rêves.'),
    wf('greetings', 'à bientôt', 'phrase', '', 'see you soon', 'À bientôt, mes amis.'),
    wf('greetings', 'à demain', 'phrase', '', 'see you tomorrow', 'À demain, la classe.'),
    wf('greetings', 'à plus tard', 'phrase', '', 'see you later', 'À plus tard, on se retrouve après le déjeuner.'),
    wf('greetings', "s'il te plaît", 'phrase', '', 'please (to a friend or a child)', "Passe-moi le livre, s'il te plaît."),
    wf('greetings', 'merci', 'interjection', '', 'thank you', "Merci de m'aider pour les devoirs."),
    wf('greetings', 'merci beaucoup', 'phrase', '', 'thank you very much', 'Merci beaucoup pour le cadeau.'),
    wf('greetings', 'de rien', 'phrase', '', 'you are welcome', "De rien, c'était un plaisir."),
    wf('greetings', 'pardon', 'interjection', '', 'excuse me; sorry', "Pardon, je n'ai pas entendu la question."),
    wf('greetings', 'excusez-moi', 'phrase', '', 'excuse me (polite)', 'Excusez-moi, madame, je peux passer ?'),
    wf('greetings', 'désolé', 'adjective', '', 'sorry (said by a boy or man)', 'Je suis désolé, je suis arrivé en retard.'),
    wf('greetings', 'enchanté', 'adjective', '', 'nice to meet you (said by a boy or man)', 'Enchanté, je m\'appelle Paul.'),
    wf('greetings', 'comment ça va', 'phrase', '', 'how are you? (informal)', 'Salut Marc, comment ça va ?'),
    wf('greetings', 'bien', 'adverb', '', 'well; fine', 'Je vais bien, merci.'),
    wf('greetings', 'mal', 'adverb', '', 'badly; not well', 'Je dors mal quand il y a du bruit.'),
    wf('greetings', 'pas mal', 'phrase', '', 'not bad', "Mon exposé n'est pas mal, mais je peux faire mieux.")
  ];
  var frNumbers = [
    wf('numbers', 'zéro', 'number', '', 'zero', "Aujourd'hui, il fait zéro degré."),
    wf('numbers', 'un', 'number', '', 'one', 'Un plus un font deux.'),
    wf('numbers', 'deux', 'number', '', 'two', 'Il y a deux fenêtres dans la salle.'),
    wf('numbers', 'trois', 'number', '', 'three', "Mon cours d'art commence à trois heures."),
    wf('numbers', 'quatre', 'number', '', 'four', 'Quatre élèves sont arrivés tôt.'),
    wf('numbers', 'cinq', 'number', '', 'five', "J'ai acheté cinq crayons neufs."),
    wf('numbers', 'six', 'number', '', 'six', 'Mon frère a six ans.'),
    wf('numbers', 'sept', 'number', '', 'seven', 'Une semaine a sept jours.'),
    wf('numbers', 'huit', 'number', '', 'eight', 'Nous dormons huit heures par nuit.'),
    wf('numbers', 'neuf', 'number', '', 'nine', 'Il est neuf heures du matin.'),
    wf('numbers', 'dix', 'number', '', 'ten', "Je compte jusqu'à dix très vite."),
    wf('numbers', 'onze', 'number', '', 'eleven', 'Il y a onze joueurs dans une équipe de football.'),
    wf('numbers', 'douze', 'number', '', 'twelve', 'Une année a douze mois.'),
    wf('numbers', 'treize', 'number', '', 'thirteen', 'Mon cousin a treize ans.'),
    wf('numbers', 'quatorze', 'number', '', 'fourteen', 'Il y a quatorze enfants dans le club de lecture.'),
    wf('numbers', 'quinze', 'number', '', 'fifteen', "J'ai quinze minutes pour finir l'examen."),
    wf('numbers', 'seize', 'number', '', 'sixteen', 'Il y a seize chaises dans la salle de classe.'),
    wf('numbers', 'dix-sept', 'number', '', 'seventeen', 'Ma grande sœur a dix-sept ans.'),
    wf('numbers', 'dix-huit', 'number', '', 'eighteen', "Il y a dix-huit livres sur l'étagère."),
    wf('numbers', 'dix-neuf', 'number', '', 'nineteen', "Il y a dix-neuf élèves dans le club d'échecs."),
    wf('numbers', 'vingt', 'number', '', 'twenty', 'Ma classe a vingt élèves.'),
    wf('numbers', 'vingt et un', 'number', '', 'twenty-one', 'Dix plus onze font vingt et un.'),
    wf('numbers', 'trente', 'number', '', 'thirty', 'Avril a trente jours.'),
    wf('numbers', 'quarante', 'number', '', 'forty', 'Le cours dure quarante minutes.'),
    wf('numbers', 'cinquante', 'number', '', 'fifty', 'Le livre a cinquante pages.'),
    wf('numbers', 'soixante', 'number', '', 'sixty', 'Une heure a soixante minutes.'),
    wf('numbers', 'soixante-dix', 'number', '', 'seventy', 'Ma grand-mère a soixante-dix ans.'),
    wf('numbers', 'quatre-vingts', 'number', '', 'eighty', 'Mon grand-père a quatre-vingts ans.'),
    wf('numbers', 'quatre-vingt-dix', 'number', '', 'ninety', "J'ai eu quatre-vingt-dix points à l'examen."),
    wf('numbers', 'cent', 'number', '', 'one hundred', 'Un siècle dure cent ans.'),
    wf('numbers', 'mille', 'number', '', 'one thousand', "Il y a mille livres à la bibliothèque de l'école.")
  ];
  var frCalendar = [
    wf('calendar-weather', 'lundi', 'noun', 'm', 'Monday', 'Le lundi, nous avons cours de musique.'),
    wf('calendar-weather', 'mardi', 'noun', 'm', 'Tuesday', 'Mon équipe joue mardi après-midi.'),
    wf('calendar-weather', 'mercredi', 'noun', 'm', 'Wednesday', 'Mercredi, je vais à la bibliothèque.'),
    wf('calendar-weather', 'jeudi', 'noun', 'm', 'Thursday', "Le jeudi, il y a le club d'échecs."),
    wf('calendar-weather', 'vendredi', 'noun', 'm', 'Friday', "Il n'y a pas de devoirs vendredi."),
    wf('calendar-weather', 'samedi', 'noun', 'm', 'Saturday', 'Samedi, je rends visite à mes grands-parents.'),
    wf('calendar-weather', 'dimanche', 'noun', 'm', 'Sunday', 'Le dimanche, je me repose avec ma famille.'),
    wf('calendar-weather', 'janvier', 'noun', '', 'January', 'Mon anniversaire est en janvier.'),
    wf('calendar-weather', 'février', 'noun', '', 'February', "Février est le mois le plus court de l'année."),
    wf('calendar-weather', 'mars', 'noun', '', 'March', 'Mon examen de sciences est en mars.'),
    wf('calendar-weather', 'avril', 'noun', '', 'April', 'Mon frère est né en avril.'),
    wf('calendar-weather', 'mai', 'noun', '', 'May', 'Ma cousine est née en mai.'),
    wf('calendar-weather', 'juin', 'noun', '', 'June', 'En juin, les jours sont très longs.'),
    wf('calendar-weather', 'juillet', 'noun', '', 'July', 'En juillet, nous rendons visite à mes oncles.'),
    wf('calendar-weather', 'août', 'noun', '', 'August', 'En août, les vacances sont presque finies.'),
    wf('calendar-weather', 'septembre', 'noun', '', 'September', "Septembre est le neuvième mois de l'année."),
    wf('calendar-weather', 'octobre', 'noun', '', 'October', "Octobre est le dixième mois de l'année."),
    wf('calendar-weather', 'novembre', 'noun', '', 'November', "Mon examen d'histoire est en novembre."),
    wf('calendar-weather', 'décembre', 'noun', '', 'December', "Décembre est le dernier mois de l'année."),
    wf('calendar-weather', 'soleil', 'noun', 'm', 'sun', "Aujourd'hui, il y a du soleil et le ciel est bleu."),
    wf('calendar-weather', 'pluie', 'noun', 'f', 'rain', "La pluie tombe sur la cour de l'école."),
    wf('calendar-weather', 'vent', 'noun', 'm', 'wind', 'Le vent fait bouger les feuilles des arbres.'),
    wf('calendar-weather', 'nuage', 'noun', 'm', 'cloud', 'Il y a un gros nuage dans le ciel.'),
    wf('calendar-weather', 'neige', 'noun', 'f', 'snow', 'Les enfants jouent dans la neige.'),
    wf('calendar-weather', 'orage', 'noun', 'm', 'thunderstorm', 'Il y a un orage avec du tonnerre ce soir.'),
    wf('calendar-weather', 'chaleur', 'noun', 'f', 'heat; hot weather', 'En été, la chaleur est parfois très forte.'),
    wf('calendar-weather', 'froid', 'noun', 'm', 'cold', 'Il fait froid, alors je porte un manteau.'),
    wf('calendar-weather', 'brouillard', 'noun', 'm', 'fog', "Il y a du brouillard et je ne vois pas le bâtiment."),
    wf('calendar-weather', 'temps', 'noun', 'm', 'weather (also: time)', "Quel temps fait-il aujourd'hui ?")
  ];
  var frFamily = [
    wf('family', 'famille', 'noun', 'f', 'family', 'Ma famille est grande et très drôle.'),
    wf('family', 'mère', 'noun', 'f', 'mother', 'Ma mère travaille dans un hôpital.'),
    wf('family', 'père', 'noun', 'm', 'father', 'Mon père cuisine le dimanche.'),
    wf('family', 'maman', 'noun', 'f', 'mom', "Ma maman m'aide à faire mes devoirs."),
    wf('family', 'papa', 'noun', 'm', 'dad', 'Mon papa lit le journal le matin.'),
    wf('family', 'frère', 'noun', 'm', 'brother', 'Mon frère joue au football.'),
    wf('family', 'sœur', 'noun', 'f', 'sister', 'Ma grande sœur apprend le violon.'),
    wf('family', 'grand-père', 'noun', 'm', 'grandfather', 'Mon grand-père raconte des histoires très drôles.'),
    wf('family', 'grand-mère', 'noun', 'f', 'grandmother', 'Ma grand-mère prépare une soupe délicieuse.'),
    wf('family', 'oncle', 'noun', 'm', 'uncle', 'Mon oncle habite dans une autre ville.'),
    wf('family', 'tante', 'noun', 'f', 'aunt', 'Ma tante est professeure de sciences.'),
    wf('family', 'cousin', 'noun', 'm', 'cousin (male)', 'Mon cousin est très grand.'),
    wf('family', 'cousine', 'noun', 'f', 'cousin (female)', 'Ma cousine a un petit chien.'),
    wf('family', 'fils', 'noun', 'm', 'son', 'Le fils de ma voisine va à mon école.'),
    wf('family', 'fille', 'noun', 'f', 'daughter (also: girl)', 'La fille de ma tante est ma cousine.'),
    wf('family', 'neveu', 'noun', 'm', 'nephew', "Mon neveu a cinq ans et aime les dinosaures."),
    wf('family', 'nièce', 'noun', 'f', 'niece', "Ma nièce a sept ans et va à l'école primaire."),
    wf('family', 'petit-fils', 'noun', 'm', 'grandson', 'Ma grand-mère aime beaucoup son petit-fils.'),
    wf('family', 'petite-fille', 'noun', 'f', 'granddaughter', 'La petite-fille de ma voisine est mon amie.'),
    wf('family', 'bébé', 'noun', 'm', 'baby', 'Le bébé dort dans son lit.')
  ];
  var frFood = [
    wf('food', 'eau', 'noun', 'f', 'water', "Je bois un verre d'eau après la course."),
    wf('food', 'lait', 'noun', 'm', 'milk', 'Je bois du lait avec les céréales.'),
    wf('food', 'jus', 'noun', 'm', 'juice', "Mon jus préféré est celui à l'orange."),
    wf('food', 'pain', 'noun', 'm', 'bread', 'Nous achetons du pain frais à la boulangerie.'),
    wf('food', 'fromage', 'noun', 'm', 'cheese', "J'aime le sandwich au fromage."),
    wf('food', 'œuf', 'noun', 'm', 'egg', 'Mon père fait cuire un œuf pour le petit déjeuner.'),
    wf('food', 'viande', 'noun', 'f', 'meat', 'La viande est dans le réfrigérateur.'),
    wf('food', 'poulet', 'noun', 'm', 'chicken (as food)', "Aujourd'hui, nous mangeons du poulet avec du riz."),
    wf('food', 'poisson', 'noun', 'm', 'fish (as food)', 'Le poisson cuit au four.'),
    wf('food', 'riz', 'noun', 'm', 'rice', 'Le riz fait partie de beaucoup de repas.'),
    wf('food', 'soupe', 'noun', 'f', 'soup', 'La soupe de légumes est chaude.'),
    wf('food', 'salade', 'noun', 'f', 'salad', 'Je prépare une salade avec des tomates et de la laitue.'),
    wf('food', 'fruit', 'noun', 'm', 'fruit', 'Je mange un fruit tous les jours.'),
    wf('food', 'pomme', 'noun', 'f', 'apple', 'Une pomme rouge est sur la table.'),
    wf('food', 'orange', 'noun', 'f', 'orange (the fruit)', 'Je presse une orange pour le jus.'),
    wf('food', 'raisin', 'noun', 'm', 'grape (the fruit; also: grapes)', 'Ce raisin vert est très sucré.'),
    wf('food', 'fraise', 'noun', 'f', 'strawberry', 'La fraise est rouge et sucrée.'),
    wf('food', 'pastèque', 'noun', 'f', 'watermelon', "La pastèque est parfaite en été."),
    wf('food', 'légume', 'noun', 'm', 'vegetable', 'Je mange un légume à chaque repas.'),
    wf('food', 'carotte', 'noun', 'f', 'carrot', 'Le lapin mange une carotte.'),
    wf('food', 'tomate', 'noun', 'f', 'tomato', 'Je coupe une tomate pour la salade.'),
    wf('food', 'pomme de terre', 'noun', 'f', 'potato', 'Je mange une pomme de terre au four.'),
    wf('food', 'biscuit', 'noun', 'm', 'cookie', 'Je veux un biscuit avec du lait.'),
    wf('food', 'glace', 'noun', 'f', 'ice cream', 'Ma glace préférée est celle au chocolat.'),
    wf('food', 'petit déjeuner', 'noun', 'm', 'breakfast', 'Le petit déjeuner est le premier repas de la journée.'),
    wf('food', 'déjeuner', 'noun', 'm', 'lunch', 'Nous prenons le déjeuner à la cantine.'),
    wf('food', 'dîner', 'noun', 'm', 'dinner', 'Le dîner est prêt à sept heures.'),
    wf('food', 'beurre', 'noun', 'm', 'butter', 'Je mets du beurre sur le pain.'),
    wf('food', 'sel', 'noun', 'm', 'salt', "La soupe a besoin d'un peu de sel."),
    wf('food', 'hamburger', 'noun', 'm', 'hamburger', "Je prends un hamburger sans oignon.")
  ];
  var frSubjects = [
    wf('school-subjects', 'mathématiques', 'noun', 'f', 'math', 'Mon cours de mathématiques est à neuf heures.'),
    wf('school-subjects', 'sciences', 'noun', 'f', 'science', 'En sciences, nous étudions les plantes.'),
    wf('school-subjects', 'histoire', 'noun', 'f', 'history', 'En histoire, nous lisons des textes sur les civilisations anciennes.'),
    wf('school-subjects', 'géographie', 'noun', 'f', 'geography', 'En géographie, nous apprenons les noms des pays.'),
    wf('school-subjects', 'anglais', 'noun', 'm', 'English (the language or the class)', "Mon cours d'anglais est très amusant."),
    wf('school-subjects', 'français', 'noun', 'm', 'French (the language or the class)', 'Je parle français avec ma grand-mère.'),
    wf('school-subjects', 'art', 'noun', 'm', 'art', 'En art, nous peignons un paysage.'),
    wf('school-subjects', 'musique', 'noun', 'f', 'music', 'En musique, nous apprenons à jouer de la flûte.'),
    wf('school-subjects', 'technologie', 'noun', 'f', 'technology', 'En technologie, nous apprenons à programmer.'),
    wf('school-subjects', 'lecture', 'noun', 'f', 'reading', "En lecture, nous parlons d'une histoire courte."),
    wf('school-subjects', 'écriture', 'noun', 'f', 'writing', "En écriture, nous nous entraînons à écrire une rédaction."),
    wf('school-subjects', 'éducation physique', 'noun', 'f', 'physical education', 'En éducation physique, nous courons dans la cour.'),
    wf('school-subjects', 'géométrie', 'noun', 'f', 'geometry', 'En géométrie, nous mesurons les angles.'),
    wf('school-subjects', 'biologie', 'noun', 'f', 'biology', 'En biologie, nous étudions les cellules.'),
    wf('school-subjects', 'chimie', 'noun', 'f', 'chemistry', 'En chimie, nous faisons des expériences avec des couleurs.')
  ];

  var deClassroom = [
    wd('classroom', 'Buch', 'noun', 'n', 'book', 'Schlag dein Buch auf Seite zehn auf.'),
    wd('classroom', 'Heft', 'noun', 'n', 'notebook', 'Ich schreibe die Hausaufgaben in mein Heft.'),
    wd('classroom', 'Bleistift', 'noun', 'm', 'pencil', 'Ich brauche einen Bleistift für die Klassenarbeit.'),
    wd('classroom', 'Kugelschreiber', 'noun', 'm', 'pen', 'Schreib deinen Namen mit einem blauen Kugelschreiber.'),
    wd('classroom', 'Radiergummi', 'noun', 'm', 'eraser', 'Benutze den Radiergummi, um den Fehler zu korrigieren.'),
    wd('classroom', 'Lineal', 'noun', 'n', 'ruler', 'Miss die Linie mit einem Lineal.'),
    wd('classroom', 'Rucksack', 'noun', 'm', 'backpack', 'Mein Rucksack steht unter dem Stuhl.'),
    wd('classroom', 'Schreibtisch', 'noun', 'm', 'desk', 'Die Lehrerin hat viele Bücher auf dem Schreibtisch.'),
    wd('classroom', 'Stuhl', 'noun', 'm', 'chair', 'Setz dich bitte auf den Stuhl.'),
    wd('classroom', 'Tisch', 'noun', 'm', 'table', 'Wir legen die Bücher auf den Tisch.'),
    wd('classroom', 'Tafel', 'noun', 'f', 'board (for writing on in class)', 'Die Lehrerin schreibt das Datum an die Tafel.'),
    wd('classroom', 'Wand', 'noun', 'f', 'wall', 'An der Wand hängt eine Landkarte.'),
    wd('classroom', 'Tür', 'noun', 'f', 'door', 'Mach bitte die Tür zu.'),
    wd('classroom', 'Fenster', 'noun', 'n', 'window', 'Das Fenster ist offen, weil es warm ist.'),
    wd('classroom', 'Uhr', 'noun', 'f', 'clock or watch', 'Die Uhr an der Wand zeigt acht.'),
    wd('classroom', 'Computer', 'noun', 'm', 'computer', 'Ich schreibe meinen Aufsatz am Computer.'),
    wd('classroom', 'Papier', 'noun', 'n', 'paper', 'Ich zeichne mit Bleistift auf das Papier.'),
    wd('classroom', 'Blatt', 'noun', 'n', 'sheet of paper', 'Schreib deinen Namen auf das Blatt.'),
    wd('classroom', 'Ordner', 'noun', 'm', 'binder', 'Ich hefte meine Hausaufgaben in einen blauen Ordner.'),
    wd('classroom', 'Filzstift', 'noun', 'm', 'marker (felt-tip pen)', 'Ich male die Karte mit einem roten Filzstift.'),
    wd('classroom', 'Kreide', 'noun', 'f', 'chalk', 'Die Lehrerin schreibt mit weißer Kreide.'),
    wd('classroom', 'Kleber', 'noun', 'm', 'glue', 'Ich klebe das Foto mit Kleber fest.'),
    wd('classroom', 'Taschenrechner', 'noun', 'm', 'calculator', 'In der Klassenarbeit darf ich keinen Taschenrechner benutzen.'),
    wd('classroom', 'Landkarte', 'noun', 'f', 'map', 'Die Landkarte zeigt alle Länder Europas.'),
    wd('classroom', 'Flagge', 'noun', 'f', 'flag', 'Die Flagge hängt neben der Tür.'),
    wd('classroom', 'Wörterbuch', 'noun', 'n', 'dictionary', 'Ich suche das Wort im Wörterbuch.'),
    wd('classroom', 'Regal', 'noun', 'n', 'shelf', 'Die Bücher stehen im Regal.'),
    wd('classroom', 'Bleistiftspitzer', 'noun', 'm', 'pencil sharpener', 'Mein Bleistift ist stumpf, ich brauche den Bleistiftspitzer.'),
    wd('classroom', 'Klassenzimmer', 'noun', 'n', 'classroom', 'Das Klassenzimmer ist sauber und aufgeräumt.'),
    wd('classroom', 'Federmäppchen', 'noun', 'n', 'pencil case', 'Mein Kugelschreiber ist in meinem Federmäppchen.')
  ];
  var deGreetings = [
    wd('greetings', 'Hallo', 'interjection', '', 'hello', 'Hallo, wie heißt du?'),
    wd('greetings', 'Tschüss', 'interjection', '', 'bye (informal)', 'Tschüss, bis morgen!'),
    wd('greetings', 'Guten Morgen', 'phrase', '', 'good morning', 'Guten Morgen, Frau Weber.'),
    wd('greetings', 'Guten Tag', 'phrase', '', 'hello; good day', 'Guten Tag, wie geht es euch?'),
    wd('greetings', 'Guten Abend', 'phrase', '', 'good evening', 'Guten Abend, schön, dass ihr da seid.'),
    wd('greetings', 'Gute Nacht', 'phrase', '', 'good night', 'Gute Nacht, schlaf gut.'),
    wd('greetings', 'Auf Wiedersehen', 'phrase', '', 'goodbye', 'Auf Wiedersehen, bis nächste Woche.'),
    wd('greetings', 'Bis später', 'phrase', '', 'see you later', 'Bis später, wir treffen uns nach dem Mittagessen.'),
    wd('greetings', 'Bis morgen', 'phrase', '', 'see you tomorrow', 'Bis morgen, liebe Klasse.'),
    wd('greetings', 'bitte', 'interjection', '', 'please', 'Gib mir bitte das Buch.'),
    wd('greetings', 'Danke', 'interjection', '', 'thank you', 'Danke für deine Hilfe bei den Hausaufgaben.'),
    wd('greetings', 'Vielen Dank', 'phrase', '', 'thank you very much', 'Vielen Dank für das Geschenk.'),
    wd('greetings', 'Gern geschehen', 'phrase', '', 'you are welcome', 'Gern geschehen, das habe ich gern gemacht.'),
    wd('greetings', 'Entschuldigung', 'interjection', '', 'excuse me; sorry', 'Entschuldigung, ich habe die Frage nicht gehört.'),
    wd('greetings', 'Es tut mir leid', 'phrase', '', 'I am sorry', 'Es tut mir leid, ich bin zu spät gekommen.'),
    wd('greetings', 'Freut mich', 'phrase', '', 'nice to meet you', 'Freut mich, ich heiße Anna.'),
    wd('greetings', "Wie geht's", 'phrase', '', 'how are you? (informal)', "Wie geht's, Max?"),
    wd('greetings', 'gut', 'adverb', '', 'well; fine', 'Mir geht es gut, danke.'),
    wd('greetings', 'schlecht', 'adverb', '', 'badly; not well', 'Heute geht es mir schlecht, weil ich Kopfschmerzen habe.'),
    wd('greetings', 'Es geht so', 'phrase', '', 'so-so', 'Wie geht es dir heute? Es geht so.')
  ];
  var deNumbers = [
    wd('numbers', 'null', 'number', '', 'zero', 'Heute sind es null Grad.'),
    wd('numbers', 'eins', 'number', '', 'one', 'Eins plus eins ist zwei.'),
    wd('numbers', 'zwei', 'number', '', 'two', 'Im Klassenzimmer gibt es zwei Fenster.'),
    wd('numbers', 'drei', 'number', '', 'three', 'Mein Kunstunterricht beginnt um drei Uhr.'),
    wd('numbers', 'vier', 'number', '', 'four', 'Vier Schüler sind früh gekommen.'),
    wd('numbers', 'fünf', 'number', '', 'five', 'Ich habe fünf neue Bleistifte gekauft.'),
    wd('numbers', 'sechs', 'number', '', 'six', 'Mein Bruder ist sechs Jahre alt.'),
    wd('numbers', 'sieben', 'number', '', 'seven', 'Eine Woche hat sieben Tage.'),
    wd('numbers', 'acht', 'number', '', 'eight', 'Wir schlafen acht Stunden pro Nacht.'),
    wd('numbers', 'neun', 'number', '', 'nine', 'Es ist neun Uhr morgens.'),
    wd('numbers', 'zehn', 'number', '', 'ten', 'Ich zähle ganz schnell bis zehn.'),
    wd('numbers', 'elf', 'number', '', 'eleven', 'Eine Fußballmannschaft hat elf Spieler.'),
    wd('numbers', 'zwölf', 'number', '', 'twelve', 'Ein Jahr hat zwölf Monate.'),
    wd('numbers', 'dreizehn', 'number', '', 'thirteen', 'Mein Cousin ist dreizehn Jahre alt.'),
    wd('numbers', 'vierzehn', 'number', '', 'fourteen', 'Im Leseclub sind vierzehn Kinder.'),
    wd('numbers', 'fünfzehn', 'number', '', 'fifteen', 'Ich habe noch fünfzehn Minuten, um fertig zu werden.'),
    wd('numbers', 'sechzehn', 'number', '', 'sixteen', 'Im Klassenzimmer stehen sechzehn Stühle.'),
    wd('numbers', 'siebzehn', 'number', '', 'seventeen', 'Meine große Schwester wird im Mai siebzehn.'),
    wd('numbers', 'achtzehn', 'number', '', 'eighteen', 'Im Regal stehen achtzehn Bücher.'),
    wd('numbers', 'neunzehn', 'number', '', 'nineteen', 'Im Schachklub sind neunzehn Schüler.'),
    wd('numbers', 'zwanzig', 'number', '', 'twenty', 'Meine Klasse hat zwanzig Schüler.'),
    wd('numbers', 'einundzwanzig', 'number', '', 'twenty-one', 'Zehn plus elf ist einundzwanzig.'),
    wd('numbers', 'dreißig', 'number', '', 'thirty', 'Der April hat dreißig Tage.'),
    wd('numbers', 'vierzig', 'number', '', 'forty', 'Der Unterricht dauert vierzig Minuten.'),
    wd('numbers', 'fünfzig', 'number', '', 'fifty', 'Das Buch hat fünfzig Seiten.'),
    wd('numbers', 'sechzig', 'number', '', 'sixty', 'Eine Stunde hat sechzig Minuten.'),
    wd('numbers', 'siebzig', 'number', '', 'seventy', 'Meine Oma ist siebzig Jahre alt.'),
    wd('numbers', 'achtzig', 'number', '', 'eighty', 'Mein Opa ist achtzig Jahre alt.'),
    wd('numbers', 'neunzig', 'number', '', 'ninety', 'Ich habe neunzig Punkte in der Klassenarbeit bekommen.'),
    wd('numbers', 'hundert', 'number', '', 'one hundred', 'Ein Jahrhundert hat hundert Jahre.'),
    wd('numbers', 'tausend', 'number', '', 'one thousand', 'In der Schulbibliothek gibt es tausend Bücher.')
  ];
  var deCalendar = [
    wd('calendar-weather', 'Montag', 'noun', 'm', 'Monday', 'Am Montag haben wir Musik.'),
    wd('calendar-weather', 'Dienstag', 'noun', 'm', 'Tuesday', 'Am Dienstag spielt mein Team nach der Schule.'),
    wd('calendar-weather', 'Mittwoch', 'noun', 'm', 'Wednesday', 'Am Mittwoch gehe ich in die Bibliothek.'),
    wd('calendar-weather', 'Donnerstag', 'noun', 'm', 'Thursday', 'Am Donnerstag ist Schachklub.'),
    wd('calendar-weather', 'Freitag', 'noun', 'm', 'Friday', 'Am Freitag gibt es keine Hausaufgaben.'),
    wd('calendar-weather', 'Samstag', 'noun', 'm', 'Saturday', 'Am Samstag besuche ich meine Großeltern.'),
    wd('calendar-weather', 'Sonntag', 'noun', 'm', 'Sunday', 'Am Sonntag ruhe ich mich mit meiner Familie aus.'),
    wd('calendar-weather', 'Januar', 'noun', '', 'January', 'Mein Geburtstag ist im Januar.'),
    wd('calendar-weather', 'Februar', 'noun', '', 'February', 'Der Februar ist der kürzeste Monat im Jahr.'),
    wd('calendar-weather', 'März', 'noun', '', 'March', 'Meine Klassenarbeit in Biologie ist im März.'),
    wd('calendar-weather', 'April', 'noun', '', 'April', 'Mein Bruder ist im April geboren.'),
    wd('calendar-weather', 'Mai', 'noun', '', 'May', 'Meine Cousine ist im Mai geboren.'),
    wd('calendar-weather', 'Juni', 'noun', '', 'June', 'Im Juni sind die Tage sehr lang.'),
    wd('calendar-weather', 'Juli', 'noun', '', 'July', 'Im Juli besuchen wir meine Tante und meinen Onkel.'),
    wd('calendar-weather', 'August', 'noun', '', 'August', 'Im August sind die Sommerferien fast vorbei.'),
    wd('calendar-weather', 'September', 'noun', '', 'September', 'Der September ist der neunte Monat im Jahr.'),
    wd('calendar-weather', 'Oktober', 'noun', '', 'October', 'Der Oktober ist der zehnte Monat im Jahr.'),
    wd('calendar-weather', 'November', 'noun', '', 'November', 'Meine Klassenarbeit in Geschichte ist im November.'),
    wd('calendar-weather', 'Dezember', 'noun', '', 'December', 'Der Dezember ist der letzte Monat im Jahr.'),
    wd('calendar-weather', 'Sonne', 'noun', 'f', 'sun', 'Heute scheint die Sonne und der Himmel ist blau.'),
    wd('calendar-weather', 'Regen', 'noun', 'm', 'rain', 'Der Regen fällt auf den Schulhof.'),
    wd('calendar-weather', 'Wind', 'noun', 'm', 'wind', 'Der Wind bewegt die Blätter an den Bäumen.'),
    wd('calendar-weather', 'Wolke', 'noun', 'f', 'cloud', 'Am Himmel ist eine große Wolke.'),
    wd('calendar-weather', 'Schnee', 'noun', 'm', 'snow', 'Die Kinder spielen im Schnee.'),
    wd('calendar-weather', 'Gewitter', 'noun', 'n', 'thunderstorm', 'Heute Abend gibt es ein Gewitter mit Donner.'),
    wd('calendar-weather', 'Hitze', 'noun', 'f', 'heat; hot weather', 'Im Sommer gibt es oft große Hitze.'),
    wd('calendar-weather', 'Kälte', 'noun', 'f', 'cold', 'Bei dieser Kälte trage ich einen Mantel.'),
    wd('calendar-weather', 'Nebel', 'noun', 'm', 'fog', 'Der Nebel ist so dicht, dass ich das Gebäude nicht sehe.'),
    wd('calendar-weather', 'Wetter', 'noun', 'n', 'weather', 'Wie ist das Wetter heute?')
  ];
  var deFamily = [
    wd('family', 'Familie', 'noun', 'f', 'family', 'Meine Familie ist groß und sehr lustig.'),
    wd('family', 'Mutter', 'noun', 'f', 'mother', 'Meine Mutter arbeitet in einem Krankenhaus.'),
    wd('family', 'Vater', 'noun', 'm', 'father', 'Mein Vater kocht am Sonntag.'),
    wd('family', 'Mama', 'noun', 'f', 'mom', 'Meine Mama hilft mir bei den Hausaufgaben.'),
    wd('family', 'Papa', 'noun', 'm', 'dad', 'Mein Papa liest morgens die Zeitung.'),
    wd('family', 'Bruder', 'noun', 'm', 'brother', 'Mein Bruder spielt Fußball.'),
    wd('family', 'Schwester', 'noun', 'f', 'sister', 'Meine große Schwester lernt Geige.'),
    wd('family', 'Großvater', 'noun', 'm', 'grandfather', 'Mein Großvater erzählt sehr lustige Geschichten.'),
    wd('family', 'Großmutter', 'noun', 'f', 'grandmother', 'Meine Großmutter kocht eine leckere Suppe.'),
    wd('family', 'Onkel', 'noun', 'm', 'uncle', 'Mein Onkel wohnt in einer anderen Stadt.'),
    wd('family', 'Tante', 'noun', 'f', 'aunt', 'Meine Tante ist Lehrerin.'),
    wd('family', 'Cousin', 'noun', 'm', 'cousin (male)', 'Mein Cousin ist sehr groß.'),
    wd('family', 'Cousine', 'noun', 'f', 'cousin (female)', 'Meine Cousine hat einen kleinen Hund.'),
    wd('family', 'Sohn', 'noun', 'm', 'son', 'Der Sohn meiner Nachbarin geht in meine Schule.'),
    wd('family', 'Tochter', 'noun', 'f', 'daughter', 'Die Tochter meiner Tante ist meine Cousine.'),
    wd('family', 'Neffe', 'noun', 'm', 'nephew', 'Mein Neffe ist fünf Jahre alt und mag Dinosaurier.'),
    wd('family', 'Nichte', 'noun', 'f', 'niece', 'Meine Nichte ist sieben und geht in die Grundschule.'),
    wd('family', 'Enkel', 'noun', 'm', 'grandson', 'Meine Oma hat ihren Enkel sehr lieb.'),
    wd('family', 'Enkelin', 'noun', 'f', 'granddaughter', 'Die Enkelin meiner Nachbarin ist meine Freundin.'),
    wd('family', 'Baby', 'noun', 'n', 'baby', 'Das Baby schläft in seinem Bett.')
  ];
  var deFood = [
    wd('food', 'Wasser', 'noun', 'n', 'water', 'Nach dem Laufen trinke ich ein Glas Wasser.'),
    wd('food', 'Milch', 'noun', 'f', 'milk', 'Ich trinke Milch zum Müsli.'),
    wd('food', 'Saft', 'noun', 'm', 'juice', 'Ich trinke zum Frühstück ein Glas Saft.'),
    wd('food', 'Brot', 'noun', 'n', 'bread', 'Wir kaufen frisches Brot beim Bäcker.'),
    wd('food', 'Käse', 'noun', 'm', 'cheese', 'Ich mag das Sandwich mit Käse.'),
    wd('food', 'Ei', 'noun', 'n', 'egg', 'Mein Vater brät ein Ei zum Frühstück.'),
    wd('food', 'Fleisch', 'noun', 'n', 'meat', 'Das Fleisch liegt im Kühlschrank.'),
    wd('food', 'Hähnchen', 'noun', 'n', 'chicken (as food)', 'Heute essen wir Hähnchen mit Reis.'),
    wd('food', 'Fisch', 'noun', 'm', 'fish (as food)', 'Der Fisch gart im Ofen.'),
    wd('food', 'Reis', 'noun', 'm', 'rice', 'Reis gehört zu vielen Mahlzeiten.'),
    wd('food', 'Suppe', 'noun', 'f', 'soup', 'Die Suppe ist noch heiß.'),
    wd('food', 'Salat', 'noun', 'm', 'salad', 'Ich mache einen Salat mit Tomaten und Gurken.'),
    wd('food', 'Obst', 'noun', 'n', 'fruit', 'Ich esse jeden Tag Obst.'),
    wd('food', 'Apfel', 'noun', 'm', 'apple', 'Ein roter Apfel liegt auf dem Tisch.'),
    wd('food', 'Orange', 'noun', 'f', 'orange (the fruit)', 'Ich presse eine Orange für den Saft.'),
    wd('food', 'Traube', 'noun', 'f', 'grape', 'Diese grüne Traube ist sehr süß.'),
    wd('food', 'Erdbeere', 'noun', 'f', 'strawberry', 'Die Erdbeere ist rot und süß.'),
    wd('food', 'Wassermelone', 'noun', 'f', 'watermelon', 'Die Wassermelone ist perfekt für den Sommer.'),
    wd('food', 'Gemüse', 'noun', 'n', 'vegetables', 'Wir sollten jeden Tag Gemüse essen.'),
    wd('food', 'Karotte', 'noun', 'f', 'carrot', 'Das Kaninchen frisst eine Karotte.'),
    wd('food', 'Tomate', 'noun', 'f', 'tomato', 'Ich schneide eine Tomate für den Salat.'),
    wd('food', 'Kartoffel', 'noun', 'f', 'potato', 'Die Kartoffel wächst unter der Erde.'),
    wd('food', 'Keks', 'noun', 'm', 'cookie', 'Ich möchte einen Keks zur Milch.'),
    wd('food', 'Eis', 'noun', 'n', 'ice cream (also: ice)', 'Mein liebstes Eis ist Schokolade.'),
    wd('food', 'Frühstück', 'noun', 'n', 'breakfast', 'Das Frühstück ist die erste Mahlzeit des Tages.'),
    wd('food', 'Mittagessen', 'noun', 'n', 'lunch', 'Das Mittagessen gibt es in der Mensa.'),
    wd('food', 'Abendessen', 'noun', 'n', 'dinner', 'Das Abendessen ist um sieben Uhr fertig.'),
    wd('food', 'Butter', 'noun', 'f', 'butter', 'Ich streiche Butter auf das Brot.'),
    wd('food', 'Salz', 'noun', 'n', 'salt', 'Die Suppe braucht ein bisschen Salz.'),
    wd('food', 'Hamburger', 'noun', 'm', 'hamburger', 'Ich bestelle einen Hamburger ohne Zwiebeln.')
  ];
  var deSubjects = [
    wd('school-subjects', 'Mathematik', 'noun', 'f', 'math', 'Mathematik beginnt um neun Uhr.'),
    wd('school-subjects', 'Physik', 'noun', 'f', 'physics (science class)', 'In Physik lernen wir etwas über Kraft und Bewegung.'),
    wd('school-subjects', 'Geschichte', 'noun', 'f', 'history (also: story)', 'In Geschichte lesen wir über die alten Römer.'),
    wd('school-subjects', 'Erdkunde', 'noun', 'f', 'geography', 'In Erdkunde lernen wir die Namen der Länder.'),
    wd('school-subjects', 'Englisch', 'noun', 'n', 'English (the language or the class)', 'Englisch macht mir viel Spaß.'),
    wd('school-subjects', 'Deutsch', 'noun', 'n', 'German (the language or the class)', 'Ich spreche Deutsch mit meiner Oma.'),
    wd('school-subjects', 'Kunst', 'noun', 'f', 'art', 'In Kunst malen wir eine Landschaft.'),
    wd('school-subjects', 'Musik', 'noun', 'f', 'music', 'In Musik lernen wir Flöte spielen.'),
    wd('school-subjects', 'Informatik', 'noun', 'f', 'computer science; technology', 'In Informatik lernen wir programmieren.'),
    wd('school-subjects', 'Lesen', 'noun', 'n', 'reading', 'Beim Lesen sprechen wir über eine kurze Geschichte.'),
    wd('school-subjects', 'Schreiben', 'noun', 'n', 'writing', 'Beim Schreiben achten wir auf die Rechtschreibung.'),
    wd('school-subjects', 'Sport', 'noun', 'm', 'physical education; PE', 'In Sport laufen wir auf dem Schulhof.'),
    wd('school-subjects', 'Geometrie', 'noun', 'f', 'geometry', 'In Geometrie messen wir Winkel.'),
    wd('school-subjects', 'Biologie', 'noun', 'f', 'biology', 'In Biologie lernen wir etwas über Zellen.'),
    wd('school-subjects', 'Chemie', 'noun', 'f', 'chemistry', 'In Chemie machen wir Experimente mit Farben.')
  ];

  var ROOT_NOTE = 'A root card\'s sentence holds a word built on the root, so Fill in the blank leaves most of them out.';

  var packs = [
    { id: 'argument', name: 'Argument vocabulary', grade: '6–8', words: argument,
      description: 'Words for building and judging an argument: claim, evidence, reasoning, counterclaim, rebuttal and more.' },
    { id: 'informational', name: 'Informational text', grade: '6–8', words: informational,
      description: 'Text features (heading, caption, glossary, diagram) and text structures (sequence, cause and effect, compare and contrast).' },
    { id: 'affixes', name: 'Prefixes and suffixes', grade: '6–8', words: affixes,
      description: '25 common prefixes and 15 common suffixes, each with its meaning and a sentence using a word built on it.',
      note: 'A prefix or suffix card has no whole word in its sentence, so Fill in the blank leaves it out.' },
    { id: 'roots-6', name: 'Word roots, grade 6', grade: '6', words: roots6,
      description: '20 Greek and Latin roots behind everyday words (graph, port, spect, aud), each with its meaning, its language and a word built on it.',
      note: ROOT_NOTE },
    { id: 'roots-7', name: 'Word roots, grade 7', grade: '7', words: roots7,
      description: '20 Greek and Latin roots met across subjects (chron, psych, ject, tract), each with its meaning, its language and a word built on it.',
      note: ROOT_NOTE },
    { id: 'roots-8', name: 'Word roots, grade 8', grade: '8', words: roots8,
      description: '20 Greek and Latin roots in harder reading (dem, crat, morph, cogn), each with its meaning, its language and a word built on it.',
      note: ROOT_NOTE },
    { id: 'tier2-6', name: 'Academic words, grade 6', grade: '6', words: tier26,
      description: '40 Tier-2 words used in every class (identify, predict, method, accurate), each with a sentence.' },
    { id: 'tier2-7', name: 'Academic words, grade 7', grade: '7', words: tier27,
      description: '40 Tier-2 words used in every class (analyze, infer, consequence, significant), each with a sentence.' },
    { id: 'tier2-8', name: 'Academic words, grade 8', grade: '8', words: tier28,
      description: '40 Tier-2 words used in every class (synthesize, implicit, criteria, plausible), each with a sentence.' },
    { id: 'literary-terms', name: 'Literary terms', grade: '6–12', words: literary,
      description: '60 terms for talking about stories, poems and plays: plot, conflict, the kinds of irony, symbolism, foil, tone, mood, meter.' },
    { id: 'confusables', name: 'Commonly confused words', grade: '6–12', words: confusables,
      description: '40 pairs and trios that are easy to mix up (affect / effect, their / there / they\'re), one card each, with a sentence using one.',
      note: 'A pair card holds two or three words, not one, so Fill in the blank leaves it out.' },
    { id: 'tier2-9-10', name: 'Academic words, 9–10', grade: '9–10', words: tier2910,
      description: '40 Tier-2 words used in every class (hypothesis, verify, crucial, consequently), each with a sentence.' },
    { id: 'tier2-11-12', name: 'Academic words, 11–12', grade: '11–12', words: tier21112,
      description: '40 harder Tier-2 words used in every class (corroborate, paradigm, empirical, conversely), each with a sentence.' },
    { id: 'roots-hs', name: 'Word roots, high school', grade: '9–12', words: rootsHs,
      description: '25 Greek and Latin roots in high-school reading (arch, dox, gnos, luc), each with its meaning, its language and a word built on it.',
      note: ROOT_NOTE },
    { id: 'es-classroom', name: 'Spanish: Classroom objects', grade: '6–8', lang: 'es', words: esClassroom,
      description: '30 classroom objects in Spanish (libro, mochila, pizarra, aula), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'es-greetings', name: 'Spanish: Greetings and courtesy', grade: '6–8', lang: 'es', words: esGreetings,
      description: '20 greetings and polite phrases in Spanish (hola, buenos días, por favor, de nada), each with its English meaning and a short sentence. Model-drafted, second-model checked.' },
    { id: 'es-numbers', name: 'Spanish: Numbers', grade: '6–8', lang: 'es', words: esNumbers,
      description: '31 numbers in Spanish: 0 to 20, 21, then 30 to 100 by tens, and 1,000 (cero, quince, cuarenta, cien, mil), each with a short sentence. Model-drafted, second-model checked.' },
    { id: 'es-calendar-weather', name: 'Spanish: Calendar and weather', grade: '6–8', lang: 'es', words: esCalendar,
      description: '29 words in Spanish: the 7 days, the 12 months and 10 weather words (lunes, marzo, lluvia, frío), each with a short sentence. Model-drafted, second-model checked.' },
    { id: 'es-family', name: 'Spanish: Family', grade: '6–8', lang: 'es', words: esFamily,
      description: '20 family words in Spanish (madre, abuelo, primo, sobrina), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'es-food', name: 'Spanish: Food', grade: '6–8', lang: 'es', words: esFood,
      description: '30 foods and meals in Spanish (pan, manzana, sopa, desayuno), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.',
      note: 'The sentence for verdura uses the plural (verduras), so Fill in the blank leaves that one card out.' },
    { id: 'es-school-subjects', name: 'Spanish: School subjects', grade: '6–8', lang: 'es', words: esSubjects,
      description: '15 school subjects in Spanish (matemáticas, historia, música, educación física), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-classroom', name: 'French: Classroom objects', grade: '6–8', lang: 'fr', words: frClassroom,
      description: '30 classroom objects in French (livre, cahier, tableau, salle de classe), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-greetings', name: 'French: Greetings and courtesy', grade: '6–8', lang: 'fr', words: frGreetings,
      description: '20 greetings and polite phrases in French (bonjour, au revoir, s\'il te plaît, de rien), each with its English meaning and a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-numbers', name: 'French: Numbers', grade: '6–8', lang: 'fr', words: frNumbers,
      description: '31 numbers in French: 0 to 20, 21, then 30 to 100 by tens, and 1,000 (zéro, quinze, soixante-dix, cent, mille), each with a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-calendar-weather', name: 'French: Calendar and weather', grade: '6–8', lang: 'fr', words: frCalendar,
      description: '29 words in French: the 7 days, the 12 months and 10 weather words (lundi, mars, pluie, froid), each with a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-family', name: 'French: Family', grade: '6–8', lang: 'fr', words: frFamily,
      description: '20 family words in French (mère, grand-père, cousin, nièce), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-food', name: 'French: Food', grade: '6–8', lang: 'fr', words: frFood,
      description: '30 foods and meals in French (pain, pomme, soupe, petit déjeuner), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'fr-school-subjects', name: 'French: School subjects', grade: '6–8', lang: 'fr', words: frSubjects,
      description: '15 school subjects in French (mathématiques, histoire, musique, éducation physique), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-classroom', name: 'German: Classroom objects', grade: '6–8', lang: 'de', words: deClassroom,
      description: '30 classroom objects in German (Buch, Heft, Tafel, Klassenzimmer), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-greetings', name: 'German: Greetings and courtesy', grade: '6–8', lang: 'de', words: deGreetings,
      description: '20 greetings and polite phrases in German (Hallo, Guten Morgen, Bitte, Gern geschehen), each with its English meaning and a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-numbers', name: 'German: Numbers', grade: '6–8', lang: 'de', words: deNumbers,
      description: '31 numbers in German: 0 to 20, 21, then 30 to 100 by tens, and 1,000 (null, fünfzehn, vierzig, hundert, tausend), each with a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-calendar-weather', name: 'German: Calendar and weather', grade: '6–8', lang: 'de', words: deCalendar,
      description: '29 words in German: the 7 days, the 12 months and 10 weather words (Montag, März, Regen, Kälte), each with a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-family', name: 'German: Family', grade: '6–8', lang: 'de', words: deFamily,
      description: '20 family words in German (Mutter, Großvater, Cousin, Nichte), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-food', name: 'German: Food', grade: '6–8', lang: 'de', words: deFood,
      description: '30 foods and meals in German (Brot, Apfel, Suppe, Frühstück), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' },
    { id: 'de-school-subjects', name: 'German: School subjects', grade: '6–8', lang: 'de', words: deSubjects,
      description: '15 school subjects in German (Mathematik, Geschichte, Musik, Sport), each with its English meaning, its gender and a short sentence. Model-drafted, second-model checked.' }
  ];


  /* ---- gender on cards (WG15 part a) ----
     genderCode(g)  a word's gender as 'm', 'f' or 'n', or '' when it has none. The Word Lists store keeps
                    gender as free text, so 'masc', 'fem', 'el', 'la', 'der', 'die', 'das' are read too.
     genderArticle(lang, gender, term)  the term as the "Article" setting prints it: the article in front
                    (es el/la; de der/die/das; fr le/la; it il/lo/la), and for an elision (fr and it l' before
                    a vowel or a mute h) the term with "(m)" or "(f)" after it, since l' does not tell the
                    gender. Any other language, a gender with no article in that language (es or fr "n") and
                    a word with no gender show the term with "(m)", "(f)" or "(n)" after it, or the bare term. A term that
                    already begins with an article of the language is returned as it is. Spanish: a feminine noun
                    that begins with a stressed a takes el (el agua, el aula) and is marked "(f)"; a plural-only
                    noun takes las (las matemáticas, las ciencias). French: a plural-only school subject
                    takes les (les mathématiques, les sciences). Pure; no DOM. */
  var G_WORD = { m: 'm', masc: 'm', masculine: 'm', el: 'm', le: 'm', der: 'm', il: 'm', lo: 'm',
    f: 'f', fem: 'f', feminine: 'f', la: 'f', die: 'f', n: 'n', neut: 'n', neuter: 'n', das: 'n' };
  function genderCode(g) {
    var k = String(g == null ? '' : g).trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(G_WORD, k) ? G_WORD[k] : '';
  }
  var ARTICLES = {
    es: ['el', 'la', 'los', 'las', 'un', 'una'],
    de: ['der', 'die', 'das', 'ein', 'eine'],
    fr: ['le', 'la', 'les', 'un', 'une'],
    it: ['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'una', 'uno']
  };
  var ES_STRESSED_A = ['agua', 'aula', 'águila', 'arma', 'alma', 'área', 'ave', 'hada', 'hambre', 'hacha', 'ala', 'ancla', 'arpa'];
  var ES_PLURAL = ['matemáticas', 'ciencias'];
  var FR_PLURAL = ['mathématiques', 'sciences'];
  var FR_ASPIRATED_H = ['haricot', 'héros', 'hibou', 'hockey', 'honte', 'hasard', 'hamburger', 'huit', 'hérisson', 'hanche', 'hauteur', 'hangar', 'hamster',
    'haine', 'hache', 'haut', 'hall', 'héron', 'hareng', 'hamac', 'harpe', 'homard', 'housse'];
  function startsWithVowelFr(t) {
    var c = t.charAt(0).toLowerCase();
    if (c === 'y') return false; // le yaourt, le yoga: an initial y before a vowel is not elided
    if ('aeiouàâäéèêëîïôöùûüœ'.indexOf(c) !== -1) return true;
    return c === 'h' && FR_ASPIRATED_H.indexOf(t.toLowerCase()) === -1;
  }
  function genderArticle(lang, gender, term) {
    var t = String(term == null ? '' : term), g = genderCode(gender);
    if (!g || !t) return t;
    var lg = String(lang == null ? '' : lang).trim().toLowerCase().slice(0, 2), mark = t + ' (' + g + ')';
    var first = t.toLowerCase().split(/\s+/)[0];
    var arts = ARTICLES[lg];
    if (arts && (arts.indexOf(first) !== -1 || /^l['’]/i.test(t) && (lg === 'fr' || lg === 'it'))) return t;
    var lower = t.toLowerCase();
    if (lg === 'es') {
      if (g === 'm') return 'el ' + t;
      if (g === 'f') {
        if (ES_PLURAL.indexOf(lower) !== -1) return 'las ' + t;
        if (ES_STRESSED_A.indexOf(lower) !== -1) return 'el ' + t + ' (f)';
        return 'la ' + t;
      }
      return mark;
    }
    if (lg === 'de') return (g === 'm' ? 'der ' : g === 'f' ? 'die ' : 'das ') + t;
    if (lg === 'fr') {
      if (g === 'n') return mark;
      if (FR_PLURAL.indexOf(lower) !== -1) return 'les ' + t;
      return startsWithVowelFr(t) ? "l'" + t + ' (' + g + ')' : (g === 'm' ? 'le ' : 'la ') + t;
    }
    if (lg === 'it') {
      if (g === 'n') return mark;
      if (/^[aeiouàèéìòù]/i.test(t) || /^h/i.test(t)) return "l'" + t + ' (' + g + ')';
      if (g === 'f') return 'la ' + t;
      return /^(s[^aeiouàèéìòù\s]|z|gn|pn|ps|x|y)/i.test(t) ? 'lo ' + t : 'il ' + t;
    }
    return mark;
  }

  function get(id) {
    for (var i = 0; i < packs.length; i++) if (packs[i].id === id) return packs[i];
    return null;
  }

  /* A pack as the Word Lists review takes it: a fresh copy, so nothing the hub does reaches this file. */
  function asList(id) {
    var p = get(id);
    if (!p) return null;
    var l = { name: p.name, words: JSON.parse(JSON.stringify(p.words)) };
    if (p.lang) l.lang = p.lang;
    return l;
  }

  root.VfgStarters = { packs: packs, get: get, asList: asList, genderArticle: genderArticle, genderCode: genderCode };
})(typeof window !== 'undefined' ? window : globalThis);
