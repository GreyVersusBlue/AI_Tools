/* ml-data.js — 063 Grammar Mad Libs: the built-in stories, the word banks and the
   teacher-facing names of the blanks. `MlData = { TEMPLATES, WORD_BANK, TAG_LABELS }`.
   Plain global script (the page reads it before its own script); the pure suite
   runs it in a vm context and reads `MlData` off it.

   Append-only. The story chooser stores nothing about a template, but a list index
   picks it, so a template is never reordered or removed; a tag is never renamed,
   because a teacher's saved stories and word banks name them. Text that was in
   063's page before E12 moved here byte for byte.

   A story marks a blank {tag}, tag being lower-case letters and hyphens. A frame
   rule for the stories added from E12 on (ml-data.test.mjs holds it): no a / an
   directly before a blank, because a bank word such as "enormous" makes it wrong. */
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
      text: 'Every time I visit Grandma {name}, something {adjective} happens. Last weekend, she taught me to {verb} while her {animal} watched us make {number} batches of {food}. Then we walked to {place} and found a {color} {noun} hidden in the {plural-noun}. Grandma {verb-ed} {adverb} and said "{exclamation}, we should sell these!" I hurt my {body-part} laughing so hard.' }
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
    /* Added with E12 (AI-219). Eight words each; every word has to read as the
       same part of speech in every frame a story puts the tag in. */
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
