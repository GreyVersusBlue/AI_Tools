/* ml-data.js — 063 Grammar Mad Libs: the built-in stories, the word banks and the
   teacher-facing names of the blanks. `MlData = { TEMPLATES, WORD_BANK, TAG_LABELS }`.
   Plain global script (the page reads it before its own script); the pure suite
   runs it in a vm context and reads `MlData` off it.

   Append-only. The story chooser stores nothing about a template, but a list index
   picks it, so a template is never reordered or removed; a tag is never renamed,
   because a teacher's saved stories and word banks name them. Text that was in
   063's page before E12 moved here byte for byte.

   A story marks a blank {tag}, tag being lower-case letters and hyphens. Frame
   rules for the stories added from E12 on (ml-data.test.mjs holds them), so every
   bank word reads correctly:
     no a / an directly before a blank ("enormous" makes it wrong);
     {verb-past}: nothing after it that only some verbs take ("froze to the front"
       is wrong): punctuation, an {adverb}, and / while / until / as / when;
     {verb-ing}: no object after it;
     {conjunction}: after a comma, then a simple past event ("the bowl tipped over"),
       with a main clause that goes on ("kept ...", so "until" fits);
     {preposition}: after a verb of motion, before "the ...";
     {pronoun-subject}: before a past or modal verb, never was / were / is;
     {pronoun-object}: never in a sentence whose subject is I or we;
     {comparative}: after was / looked;
     {food}: after "the ..." (a bare "serve taco" is wrong);
     {place}: never after the / a (the bank's words carry their own article). */
(function (global) {
  'use strict';

  var TEMPLATES = [
    { name: 'A Very Silly School Day',
      text: 'This morning I woke up and put on my {adjective} shoes. When I got to school, my teacher, {name}, was riding a {animal} down the hallway! During {subject-area} class, we had to {verb} for {number} minutes straight while singing about {plural-noun}. At lunch, I ate a {adjective} {food} that tasted like {color} paint. By the end of the day, everyone was {adverb} {adjective}, and we all agreed it was the {adjective} day of the year.' },
    { name: 'The Adventure Story',
      text: 'Deep in the {adjective} forest, a young explorer named {name} discovered a {color} {noun} buried under a pile of {plural-noun}. Without thinking twice, they picked it up and {verb-ed} toward the nearest {place}. Suddenly, a {adjective} {animal} jumped out and shouted, "{exclamation}!" {name} had to think fast, so they {verb-ed} {adverb} until they reached safety.' },
    { name: 'Book Report Parody',
      text: 'The book I read was called "The {adjective} {noun}." It is about a {adjective} {animal} who wants to {verb} more than anything else in the world. Along the way, they meet a {noun} who teaches them to {verb} {adverb}. My favorite part was when the {animal} {verb-ed} all the way to {place}. I would give this book {number} out of 10 stars.' },
    { name: 'A Day in the Life of a Pet',
      text: 'Being a pet {animal} is {adjective} work. Every morning I wake up and demand {number} bowls of {food}. Then I {verb} around the {place} until my human, {name}, gives me a {adjective} {noun} to play with. At night, I curl up on the {adjective} {noun} and dream about {plural-noun}.' },
    { name: 'The Science Fair Disaster',
      text: 'For my science fair project, I decided to build a {adjective} volcano that could erupt {plural-noun} instead of lava. My partner, {name}, brought in a {color} {noun} to make it look more official. Everything was going {adverb} until the volcano started to {verb} out of control and sprayed {food} all over {number} classmates. Our teacher just shouted "{exclamation}!" and gave us extra credit for being creative. Next year, I want to build a robot that can {verb-ed} across the {place} on its own.' },
    { name: 'Space Mission Log',
      text: 'Mission log, day {number}: Captain {name} steered our {adjective} spaceship toward a {color} planet covered in {plural-noun}. The crew had to {verb} through a cloud of floating {food} to land safely. A {adjective} alien {animal} appeared and shouted "{exclamation}!" before trading a {noun} for our {body-part} scanner. We {verb-ed} back to the ship {adverb} and set a course for {place}.' },
    { name: "Weekend at Grandma's House",
      text: 'Every time I visit Grandma {name}, something {adjective} happens. Last weekend, she taught me to {verb} while her {animal} watched us make {number} batches of {food}. Then we walked to {place} and found a {color} {noun} hidden in the {plural-noun}. Grandma {verb-ed} {adverb} and said "{exclamation}, we should sell these!" I hurt my {body-part} laughing so hard.' },
    { name: 'The Group Project',
      text: 'On Monday, our teacher told every group to build {adjective} models of {plural-noun}. My partner, {name}, said {pronoun-subject} would bring the {color} paint, so I promised to find the cardboard. After school, we walked {preposition} the art room and collected {number} empty boxes. All week, we kept {verb-ing} {adverb}, {conjunction} the glue spilled. By Friday morning, our model with the {noun} on top looked {comparative} than every other project in the class. When the bell rang, my partner and I {verb-past} {adverb}, and the whole room turned to stare. Our teacher smiled, shouted, "{exclamation}!" and gave {pronoun-object} a loud round of applause.' },
    { name: 'The Museum Field Trip',
      text: 'Last Friday, our class rode the bus to the {adjective} museum of {plural-noun}. The tour guide, {name}, told everyone not to touch anything, but {pronoun-subject} never stopped {verb-ing} near the exhibits. First, we walked {preposition} the giant skeleton of the {animal}. It looked {comparative} than the pictures in our textbook. In the next room, we found the {color} {noun} that once belonged to {name}. We always stayed together, {conjunction} the lights went out. When the alarm suddenly beeped, everyone {verb-past}. On the ride home, our teacher thanked {pronoun-object} for behaving so well. The best part of the trip was the {adjective} {food} from the gift shop, which cost {number} dollars.' },
    { name: 'The Talent Show',
      text: 'The {adjective} talent show began right after lunch. My friend {name} planned to {verb} on stage while holding the {color} {noun}. Backstage, I could not stop {verb-ing}, and my {body-part} would not hold still. Then the announcer, {name}, walked {preposition} the curtain and called our names. The first act was {comparative} than anything I had ever seen. When the music stopped, my friend {verb-past}, and the judges clapped {adverb}. At the end, the principal kept handing {pronoun-object} the golden trophy, {conjunction} the microphone squealed. Later, {pronoun-subject} said the show was good enough to take to {place}, and somebody in the back row yelled, "{exclamation}!"' },
    { name: 'The Class Election',
      text: 'When I ran for class president, I promised to put {plural-noun} in every locker and to serve the best {food} every day. My campaign manager, {name}, painted all of our posters {color}. Before school, we marched {preposition} the gym while holding the signs high. My opponent gave {number} short speeches, but my speech was {comparative}. During the big debate, I kept {verb-ing}, {conjunction} the principal sneezed. The voters {verb-past} {adverb} and shouted, "{exclamation}!" After lunch, {pronoun-subject} counted every ballot twice. In the end, the school elected the class {animal} instead. The new president sat on the {adjective} {noun} and waved while the crowd cheered for {pronoun-object}.' },
    { name: 'The Cooking Contest',
      text: 'In cooking class, our teacher challenged every team to invent {adjective} snacks for the fall contest. We chose the {food}, {number} {plural-noun}, and one {color} {noun} for decoration. My teammate, {name}, said {pronoun-subject} knew the secret step. We always took turns stirring, {conjunction} the bowl tipped over. Suddenly, the batter flew {preposition} the counter and splashed onto the {animal} poster. The smell was {comparative} than anything in the gym lockers. I {verb-past} while the others kept {verb-ing} {adverb}. Finally, the judge tasted our creation, scratched an itchy {body-part}, and said, "{exclamation}!" Then the judge handed {pronoun-object} the blue ribbon, and we promised to try the recipe again someday.' }
  ];

  var WORD_BANK = {
    noun: ['sandwich', 'trampoline', 'umbrella', 'dragon', 'backpack', 'volcano'],
    'plural-noun': ['socks', 'penguins', 'noodles', 'balloons', 'robots', 'pickles'],
    verb: ['jump', 'giggle', 'wobble', 'sprint', 'daydream', 'wiggle'],
    'verb-ed': ['wiggled', 'sprinted', 'giggled', 'wobbled', 'zoomed', 'tiptoed'],
    adjective: ['squishy', 'enormous', 'sparkly', 'mysterious', 'wobbly', 'gigantic'],
    adverb: ['quietly', 'suddenly', 'cheerfully', 'nervously', 'dramatically', 'clumsily'],
    place: ['the moon', 'the cafeteria', 'a haunted castle', 'the library', 'outer space', 'the school gym'],
    name: ['Mr. Wobblesworth', 'Captain Noodle', 'Aunt Petunia', 'Zorp', 'Ms. Higgins', 'Sir Reginald'],
    number: ['seven', 'forty-two', 'three', 'one hundred', 'nine', 'twelve'],
    exclamation: ['Yikes', 'Great Scott', 'Holy cow', 'Oh no', 'Well butter my biscuit', 'Good grief'],
    color: ['neon green', 'purple', 'polka-dotted', 'rainbow', 'glow-in-the-dark', 'burnt orange'],
    animal: ['llama', 'penguin', 'raccoon', 'octopus', 'kangaroo', 'hedgehog'],
    food: ['pizza', 'meatloaf', 'jellybean', 'taco', 'broccoli', 'ice cream'],
    'body-part': ['elbow', 'nose', 'toe', 'eyebrow', 'kneecap', 'pinky finger'],
    'subject-area': ['math', 'science', 'gym', 'art', 'music', 'social studies'],
    /* Added with E12 (AI-219). Eight words each, except the two pronoun banks
       (four each); every word has to read as the same part of speech in every
       frame a story puts the tag in (ml-data.test.mjs holds the frame rules). */
    preposition: ['under', 'beside', 'across', 'through', 'around', 'past', 'behind', 'beyond'],
    conjunction: ['because', 'although', 'while', 'since', 'unless', 'until', 'whenever', 'after'],
    'pronoun-subject': ['he', 'she', 'they', 'we'],
    'pronoun-object': ['him', 'her', 'them', 'us'],
    'verb-ing': ['building', 'racing', 'whispering', 'juggling', 'sketching', 'stomping', 'cheering', 'hiding'],
    'verb-past': ['ran', 'marched', 'spun', 'dashed', 'climbed', 'froze', 'hurried', 'swam'],
    comparative: ['taller', 'louder', 'sillier', 'faster', 'messier', 'more colorful', 'more mysterious', 'less ordinary']
  };

  /* What a blank is called to the class, and a hint for the teacher reading it
     aloud. `label` follows "Give me a ..." / "Give me an ..."; a key page lists
     "3. proper name - a name with a capital letter". */
  var TAG_LABELS = {
    noun: { label: 'noun', hint: 'a person, place or thing (just one)' },
    'plural-noun': { label: 'plural noun', hint: 'more than one person, place or thing' },
    verb: { label: 'verb', hint: 'an action word in its plain form, like jump' },
    'verb-ed': { label: 'past-tense verb', hint: 'an action that already happened, ending in -ed' },
    adjective: { label: 'adjective', hint: 'a word that describes a noun' },
    adverb: { label: 'adverb', hint: 'a word that tells how, often ending in -ly' },
    place: { label: 'place', hint: 'somewhere you can go' },
    name: { label: 'proper name', hint: 'a name that starts with a capital letter' },
    number: { label: 'number', hint: 'any number, in digits or in words' },
    exclamation: { label: 'exclamation', hint: 'a word you shout, like Wow' },
    color: { label: 'color', hint: 'a color or a pattern' },
    animal: { label: 'animal', hint: 'any creature (just one)' },
    food: { label: 'food', hint: 'something to eat (just one)' },
    'body-part': { label: 'body part', hint: 'a part of the body' },
    'subject-area': { label: 'school subject', hint: 'a class you take at school' },
    preposition: { label: 'preposition', hint: 'shows where or which way, like under or past' },
    conjunction: { label: 'conjunction', hint: 'joins two clauses, like because or while' },
    'pronoun-subject': { label: 'subject pronoun', hint: 'he, she, they or we' },
    'pronoun-object': { label: 'object pronoun', hint: 'him, her, them or us' },
    'verb-ing': { label: '-ing verb', hint: 'an action word ending in -ing' },
    'verb-past': { label: 'past-tense verb', hint: 'an action that already happened, like ran or swam' },
    comparative: { label: 'comparative', hint: 'compares two things, like taller or more colorful' }
  };

  var api = { TEMPLATES: TEMPLATES, WORD_BANK: WORD_BANK, TAG_LABELS: TAG_LABELS };
  global.MlData = api;
})(typeof window !== 'undefined' ? window : globalThis);
