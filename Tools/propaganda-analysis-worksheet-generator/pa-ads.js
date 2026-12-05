/* Propaganda & Persuasion Analysis Worksheet Generator (083): its built-in
   content, as data (H12, AI-170). Publishes window.PropagandaAds; a plain
   script that needs nothing, and `module.exports` the same object so the
   suite can read it from Node.

   What is here, and who reads it:
     TECHNIQUES    the nine techniques, { key, label, def }. Moved here word
                   for word from the page's inline script (they were lines
                   185-195), so the checklist, the poster and the stage read
                   one list.
     POSTER_LINES  one original example line per technique, for the printed
                   "Technique reference poster". Deliberately not one of the
                   ADS, so the poster on the wall does not give the stage away.
     ADS           eighteen short ads for "Spot the technique", two per
                   technique: { id, technique, text, context?, why }. `context`
                   says where the words appear when the words alone would not
                   show the technique (a juice box, a TV spot). `why` is what
                   the reveal says.
     PAIRS         three optional ads for Honors GT that use two techniques at
                   once: { id, techniques: [a, b], text, context?, why }.
     EXAMPLE_DOC   the "Load example" worksheet: Flagg's 1917 Army poster.
                   No image ships; the teacher adds it from the Library of
                   Congress.
     SAMPLE        sample responses for EXAMPLE_DOC, one per step key (A to F),
                   printed on the answer key only when the example's source is
                   loaded.

   Rules for this file (H12 spec): every brand, person and product is made up;
   nothing partisan (the "vote" lines are school-election style); no real ad
   copy. Content checked by a second model before it shipped (HISTORY.md,
   AI-170). */
(function (global) {
  'use strict';

  var TECHNIQUES = [
    { key: 'bandwagon', label: 'Bandwagon', def: 'Everyone else is doing it, so you should too.' },
    { key: 'testimonial', label: 'Testimonial', def: 'A well-known or trusted person endorses the message.' },
    { key: 'nameCalling', label: 'Name-Calling', def: 'An unflattering label is attached to a person, group, or idea to make it seem bad.' },
    { key: 'glittering', label: 'Glittering Generalities', def: 'Vague, emotionally appealing words (freedom, hope, justice) used without real evidence.' },
    { key: 'plainFolks', label: 'Plain Folks', def: 'The message-maker presents themselves as an ordinary, relatable person.' },
    { key: 'cardStacking', label: 'Card Stacking', def: 'Only facts that support one side are shown; opposing facts are left out.' },
    { key: 'transfer', label: 'Transfer', def: 'The prestige or emotion of a symbol (a flag, a respected figure) is linked to the message.' },
    { key: 'fear', label: 'Fear Appeal', def: "The message warns of a bad outcome if you don't agree or act." },
    { key: 'repetition', label: 'Repetition', def: 'A word, phrase, or image is repeated so it sticks in your memory.' }
  ];

  var POSTER_LINES = {
    bandwagon: '"Join the thousands of fans already wearing Hawk Pride shirts!"',
    testimonial: '"Famous chef Rosa Delgado cooks only with Sunfield pans."',
    nameCalling: '"Only a sore loser would vote against the new lunch schedule."',
    glittering: '"Vote Jordan for class president: Hope. Pride. A brighter future."',
    plainFolks: '"I grew up on a farm just like yours. That\'s why I make Homestead Jam."',
    cardStacking: '"Our new lunch menu has more choices than ever!" (It leaves out that every choice now costs more.)',
    transfer: 'A statue of a famous national hero stands beside a stack of Monument Mattresses.',
    fear: '"Without SafeStep shoes, one slip could ruin your whole season."',
    repetition: '"Fresh. Fresh. Fresh. Bayside Bakery is fresh."'
  };

  var ADS = [
    { id: 'band-1', technique: 'bandwagon',
      text: 'Ten million families switched to Zippy Cereal. Don\'t be the last on your street!',
      why: 'It never says why the cereal is good, only that everyone else has it and you will be left out.' },
    { id: 'band-2', technique: 'bandwagon',
      text: 'Everyone in your grade already uses the Zoomly app. Join them.',
      why: 'The only reason given is that everyone else is doing it.' },
    { id: 'test-1', technique: 'testimonial',
      text: 'Star goalie Mia Torres drinks Peakwell Water before every game.',
      why: 'A famous athlete\'s name is used to sell the water; her skill in goal says nothing about the water.' },
    { id: 'test-2', technique: 'testimonial',
      text: 'Dr. Lee, a dentist, brushes with BrightMint every morning.',
      why: 'A trusted expert is shown using the product, so you trust the product. One dentist\'s habit is not evidence.' },
    { id: 'name-1', technique: 'nameCalling',
      context: 'A flyer in a student council election',
      text: 'Don\'t vote for Sam Frost\'s plan. It\'s a lazy, selfish scheme.',
      why: 'It attaches insulting labels ("lazy", "selfish") to the plan instead of saying what is wrong with it.' },
    { id: 'name-2', technique: 'nameCalling',
      context: 'A sign outside Bunford\'s Burgers',
      text: 'Other burgers are soggy little patties for people who don\'t know better.',
      why: 'It insults other burgers and the people who eat them instead of saying what makes its own burger better.' },
    { id: 'glit-1', technique: 'glittering',
      context: 'A TV ad for Roamer camping vans',
      text: 'Freedom. Joy. Adventure. That\'s the Roamer way of life.',
      why: 'Big, warm words with nothing behind them: not one fact about the van.' },
    { id: 'glit-2', technique: 'glittering',
      text: 'A better tomorrow starts with Harborlight Bank.',
      why: '"A better tomorrow" sounds good but promises nothing you could check.' },
    { id: 'plain-1', technique: 'plainFolks',
      text: 'I\'m just a regular dad who wants a fair price on a good truck. Big Hank\'s Trucks.',
      why: 'The seller presents himself as an ordinary person like you, so you trust him.' },
    { id: 'plain-2', technique: 'plainFolks',
      context: 'A radio ad for Hilltop Roofing',
      text: 'No fancy suit here, just a neighbor who\'ll fix your roof.',
      why: 'The company presents itself as a plain, friendly neighbor rather than a business.' },
    { id: 'card-1', technique: 'cardStacking',
      context: 'Printed on a box of Fizzleberry Juice',
      text: 'No artificial colors!',
      why: 'True, but the box leaves out that one cup has 30 grams of sugar. Only the good fact is shown.' },
    { id: 'card-2', technique: 'cardStacking',
      context: 'A poster for the Kestrel 5 phone',
      text: 'Voted best phone for battery life!',
      why: 'The same survey ranked it last for durability. The ad shows only the result that helps it.' },
    { id: 'tran-1', technique: 'transfer',
      context: 'A TV ad',
      text: 'A bald eagle soars over a flag while a voice says, "Build strong with Eaglecrest Tires."',
      why: 'The pride people feel for the eagle and the flag is borrowed for tires, which have nothing to do with them.' },
    { id: 'tran-2', technique: 'transfer',
      context: 'A TV ad',
      text: 'Soft music, a sunrise and a grandmother\'s kitchen while a voice sells Golden Morning Flakes.',
      why: 'Warm feelings about home and family are linked to a cereal.' },
    { id: 'fear-1', technique: 'fear',
      text: 'What if your family isn\'t protected? Get Hearthwatch Alarm tonight.',
      why: 'It makes you worry something bad will happen to your family unless you buy now.' },
    { id: 'fear-2', technique: 'fear',
      text: 'Don\'t let germs win. Only GleamGuard Wipes protect your home.',
      why: 'It warns of danger (germs) and says only this product keeps you safe.' },
    { id: 'rep-1', technique: 'repetition',
      context: 'A TV jingle',
      text: 'Munch, munch, Mallow Munch! Munch, munch, Mallow Munch! Try Mallow Munch!',
      why: 'The same sounds are repeated so the name sticks in your head.' },
    { id: 'rep-2', technique: 'repetition',
      context: 'A radio jingle for Blip soda',
      text: 'Blip, blip, blip. Everybody say Blip.',
      why: 'The name is said over and over until you remember it, with no reason to buy it.' }
  ];

  var PAIRS = [
    { id: 'pair-1', techniques: ['bandwagon', 'testimonial'],
      text: 'Join the 50,000 families who already wear Coach Rivera\'s favorite sneaker, the Swiftstep.',
      why: 'Bandwagon: "join the 50,000 families". Testimonial: a coach people trust is said to love it.' },
    { id: 'pair-2', techniques: ['transfer', 'fear'],
      context: 'A TV ad',
      text: 'A flag waves on screen as the announcer says, "Don\'t wait for a break-in. Ironhold Locks keep danger out."',
      why: 'Transfer: the flag lends its pride to a lock. Fear: it warns of a break-in if you do not buy.' },
    { id: 'pair-3', techniques: ['repetition', 'glittering'],
      text: 'Glow Cola. Pure joy. Glow Cola. Pure joy. Glow Cola.',
      why: 'Repetition: the name and slogan are said again and again. Glittering generalities: "pure joy" means nothing you could check.' }
  ];

  var EXAMPLE_DOC = {
    name: 'I Want YOU (example)',
    level: 'honors',
    source: {
      title: 'I Want YOU for U.S. Army',
      creator: 'James Montgomery Flagg',
      date: '1917',
      origin: 'Library of Congress, Prints and Photographs Division (public domain)',
      imageDataUrl: ''
    }
  };

  var SAMPLE = {
    overview: 'A U.S. Army recruiting poster drawn by James Montgomery Flagg and printed in 1917, the year the United States entered World War I. Flagg first drew the picture for the cover of Leslie\'s Weekly in July 1916. It was made for young American men who could join the Army.',
    symbols: 'Uncle Sam, a figure who stands for the United States government, in a top hat with stars on it. He looks straight out and points his finger at the viewer. The red, white and blue match the flag.',
    techniques: 'Transfer: Uncle Sam stands for the nation, so answering him feels like answering the country. Good discussion point: the poster speaks straight to the viewer ("I want YOU", the pointing finger). No technique on this list names that exactly, so ask the class which one comes closest and why.',
    appeals: 'Ethos: the authority of the nation, through Uncle Sam. Pathos: a feeling of duty and pride, and maybe guilt at not answering when he points at you.',
    message: 'Join the U.S. Army now. It is aimed at young men old enough to serve, and the bottom of the poster sends them to the nearest recruiting station.',
    evaluate: 'One-sided: it gives no reasons against joining and shows nothing of the danger of war. Someone opposed to the war, or a family afraid of losing a son, would answer it differently.'
  };

  var api = {
    TECHNIQUES: TECHNIQUES,
    POSTER_LINES: POSTER_LINES,
    ADS: ADS,
    PAIRS: PAIRS,
    EXAMPLE_DOC: EXAMPLE_DOC,
    SAMPLE: SAMPLE,
    /** A fresh copy of the example worksheet, so a caller can store it. */
    exampleDoc: function () { return JSON.parse(JSON.stringify(EXAMPLE_DOC)); },
    /** True when a worksheet's source is the example's (the key's samples apply). */
    isExample: function (doc) {
      var s = doc && doc.source;
      return !!s && s.title === EXAMPLE_DOC.source.title && s.creator === EXAMPLE_DOC.source.creator;
    },
    technique: function (key) {
      for (var i = 0; i < TECHNIQUES.length; i++) if (TECHNIQUES[i].key === key) return TECHNIQUES[i];
      return null;
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.PropagandaAds = api;
})(typeof window !== 'undefined' ? window : globalThis);
