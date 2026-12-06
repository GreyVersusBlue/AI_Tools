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

   A PACK  { id, name, description, grade, note?, words: [word] }
     id     stable and never reused: E19 (Context Clues & Word Parts) is to read
            040's lists, and part 2 of E03 adds packs beside these. The ids in
            use: 'argument', 'informational', 'affixes'. Part 2's planned ids:
            'roots-6', 'roots-7', 'roots-8', 'tier2-6', 'tier2-7', 'tier2-8'.
     name   the list's name once added (the Word Lists card shows it).
     note   optional: one line shown in the review before Add.
   A WORD is exactly _shared/word-list.js's shape less the id (ids are given
   on import): { term, definition, example, partOfSpeech, tags }.
     term          as it goes on the card; an affix keeps its hyphen ('un-').
     definition    at most 15 words, plain language, never uses the term;
                   a verb's starts "to ...".
     example       an original sentence holding the term exactly as spelled,
                   so Fill in the blank can use it. An affix card cannot (its
                   example holds a whole word built on it), and Fill in the
                   blank lists it as left out; that is expected.
     partOfSpeech  one of noun, verb, adjective, adverb, prefix, suffix, root.
     tags          from a fixed set: greek, latin, prefix, suffix, tier2,
                   argument, informational, grade:6, grade:7, grade:8. Never a
                   'unit:' tag (that is the teacher's word wall's).
   Everything here is original wording and an original selection: no published
   list's definitions or order. Every sentence is invented; no brand and no
   real person. Each word was checked by a second model (HISTORY.md, AI-204).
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

  var packs = [
    { id: 'argument', name: 'Argument vocabulary', grade: '6–8', words: argument,
      description: 'Words for building and judging an argument: claim, evidence, reasoning, counterclaim, rebuttal and more.' },
    { id: 'informational', name: 'Informational text', grade: '6–8', words: informational,
      description: 'Text features (heading, caption, glossary, diagram) and text structures (sequence, cause and effect, compare and contrast).' },
    { id: 'affixes', name: 'Prefixes and suffixes', grade: '6–8', words: affixes,
      description: '25 common prefixes and 15 common suffixes, each with its meaning and a sentence using a word built on it.',
      note: 'A prefix or suffix card has no whole word in its sentence, so Fill in the blank leaves it out.' }
  ];

  function get(id) {
    for (var i = 0; i < packs.length; i++) if (packs[i].id === id) return packs[i];
    return null;
  }

  /* A pack as the Word Lists review takes it: a fresh copy, so nothing the hub does reaches this file. */
  function asList(id) {
    var p = get(id);
    return p ? { name: p.name, words: JSON.parse(JSON.stringify(p.words)) } : null;
  }

  root.VfgStarters = { packs: packs, get: get, asList: asList };
})(typeof window !== 'undefined' ? window : globalThis);
