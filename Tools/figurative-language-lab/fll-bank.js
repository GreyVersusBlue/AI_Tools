/* Figurative Language Lab (133): the 25 devices and the bank of sentences, as data.

   Publishes window.FllBank = { DEVICES, SETS, ROWS, device(key), devices(set), rows() }. A plain script that needs
   nothing; fll-bank.test.mjs runs it in a vm.

   DEVICES, in teaching order: { key, name, definition, spot, set }. `spot` is the "how to spot it"
   clue the Name it reveal shows (and the posters print). `set` is 'figurative' (the first ten and
   the eleven literary devices added by WE06) or 'rhetoric' (anaphora, rhetorical question,
   parallelism, antithesis); only the rhetoric entries write it, the rest get 'figurative' below.
   Devices are APPEND ONLY too: a teacher's saved settings and own rows name them by key.
   SETS is the Device set menu: { key, label } for figurative and rhetoric (the page adds All).

   ROWS: [sentence, device, grade, why], as the E15 spec writes them. A row's id is 'b' + its
   index in ROWS, so the list is APPEND ONLY: never reorder, delete or insert a row (hide it in
   the page instead), because a teacher's hidden list and E23 refer to rows by id. rows() gives
   them as { id, sentence, device, grade, why }.

   GRADES (WE06, 2026-12-18): grade is 6, 7 or 8 for one middle-school grade, 9 for the grades
   9-10 band and 11 for the grades 11-12 band (_shared/grade-bands.js names them). The first 120
   rows are the original grade 6-8 bank, untouched. Rows 120 to 159 add two band 9 and two band 11
   rows to each of the first ten devices; the rest give each of the fifteen new devices twelve
   rows, four at grade 8, four at band 9 and four at band 11. 340 rows in all.

   The content rules (E15 "Content brief"): twelve sentences per device, four per grade (6, 7,
   8); one intended device per sentence and no second device a student could defend; 8 to 25
   words (a situational or dramatic irony row may run to 40, because its setup is a sentence or
   two); original, nothing quoted from a book, poem or song; `why` is one sentence naming the
   clue words; an idiom's `why` states its figurative meaning; grade 6 plain and concrete, grade
   8 subtler; topics school, nature and sport, with no brands and no family members. Every
   sentence was written for this tool (AI-206, 2026-12-06) and checked by a second model
   (HISTORY.md). */
(function (global) {
  'use strict';

  var DEVICES = [
    {
      key: 'simile', name: 'Simile',
      definition: 'A comparison of two unlike things using like or as.',
      spot: 'Look for like or as joining two things that are not alike in most ways.'
    },
    {
      key: 'metaphor', name: 'Metaphor',
      definition: 'A comparison that says one thing is another, without using like or as.',
      spot: 'Look for one thing named as something it cannot literally be, often joined by is, was or are, with no like or as.'
    },
    {
      key: 'personification', name: 'Personification',
      definition: 'Giving human actions, feelings or qualities to an animal, object or idea.',
      spot: 'Ask whether something that is not a person is doing or feeling what only people do.'
    },
    {
      key: 'hyperbole', name: 'Hyperbole',
      definition: 'A deliberate exaggeration, too big to be literally true, used for emphasis or humor.',
      spot: 'Ask whether it could really happen. If the claim is impossibly large, it is there for emphasis.'
    },
    {
      key: 'idiom', name: 'Idiom',
      definition: 'A common expression whose meaning is different from the meaning of its separate words.',
      spot: 'Ask whether the words mean what they literally say. If not, and the phrase is a familiar saying, it is an idiom.'
    },
    {
      key: 'alliteration', name: 'Alliteration',
      definition: 'The repetition of the same beginning consonant sound in words that are close together.',
      spot: 'Read it aloud and listen for the same first sound, by sound and not by spelling, starting several nearby words.'
    },
    {
      key: 'onomatopoeia', name: 'Onomatopoeia',
      definition: 'A word that imitates the sound it names.',
      spot: 'Look for a word that sounds like the noise it describes, such as buzz, sizzle or thump.'
    },
    {
      key: 'oxymoron', name: 'Oxymoron',
      definition: 'Two words with opposite or contradictory meanings placed side by side.',
      spot: 'Look for a pair of words next to each other whose meanings seem to cancel out.'
    },
    {
      key: 'understatement', name: 'Understatement',
      definition: 'Saying deliberately less than the truth, so that something big or serious sounds small or mild.',
      spot: 'Compare the words with the situation. A huge event described as minor or mild is understatement, the opposite of hyperbole.'
    },
    {
      key: 'imagery', name: 'Imagery',
      definition: 'Descriptive language that appeals to the senses: sight, sound, smell, taste and touch.',
      spot: 'Ask which senses the details reach. Look for colors, smells, tastes and textures described literally, with no comparison.'
    },
    {
      key: 'verbal-irony', name: 'Verbal irony',
      definition: 'Saying the opposite of what you mean, so that the words and the real meaning clash.',
      spot: 'Ask whether the speaker means the words literally. If the situation or tone shows the real meaning is the opposite, it is verbal irony.'
    },
    {
      key: 'situational-irony', name: 'Situational irony',
      definition: 'An outcome that is the opposite of what was expected or of what would seem fitting.',
      spot: 'Ask what everyone expected to happen. If the opposite happens, and nobody is saying the opposite of what they mean, it is situational irony.'
    },
    {
      key: 'dramatic-irony', name: 'Dramatic irony',
      definition: 'When the audience or reader knows something a character does not, so the character’s words and actions mean more to us than to them.',
      spot: 'Ask what the audience knows that the character does not. If a character’s words or actions carry a second meaning for us, it is dramatic irony.'
    },
    {
      key: 'symbolism', name: 'Symbolism',
      definition: 'Using an object, color, animal, place or image to stand for a larger idea or feeling.',
      spot: 'Ask whether an object or image matters more than its everyday job. If it stands for an idea such as hope, loss or freedom, it is a symbol.'
    },
    {
      key: 'allusion', name: 'Allusion',
      definition: 'A brief reference to a well-known person, story, myth or event that the reader is expected to recognize.',
      spot: 'Look for a name or phrase that points to a famous story, myth or event, and ask what that comparison adds to the meaning.'
    },
    {
      key: 'assonance', name: 'Assonance',
      definition: 'The repetition of the same vowel sound in nearby words, usually with different consonants around it.',
      spot: 'Read it aloud and listen for one vowel sound repeating inside nearby words, by sound and not by spelling. If the repeated sound is a first consonant, it is alliteration instead.'
    },
    {
      key: 'consonance', name: 'Consonance',
      definition: 'The repetition of the same consonant sound inside or at the end of nearby words, not only at the start.',
      spot: 'Read it aloud and listen for a consonant sound that repeats in the middle or at the end of nearby words. If it is only the first sound, it is alliteration instead.'
    },
    {
      key: 'pun', name: 'Pun',
      definition: 'A play on words that uses a word with two meanings, or two words that sound alike, usually for humor.',
      spot: 'Look for one word that fits two meanings at once, or a word that sounds like another, and ask why the writer chose it.'
    },
    {
      key: 'paradox', name: 'Paradox',
      definition: 'A statement that seems to contradict itself but holds a deeper truth.',
      spot: 'Ask whether the statement seems impossible at first. If thinking about it shows it is true in a deeper way, it is a paradox.'
    },
    {
      key: 'apostrophe', name: 'Apostrophe',
      definition: 'Speaking directly to someone who is absent, or to an object or idea, as if it could hear. It is a figure of speech, not the punctuation mark.',
      spot: 'Look for a speaker who calls out to a thing, an idea or an absent person and talks straight to it, as if it could answer.'
    },
    {
      key: 'euphemism', name: 'Euphemism',
      definition: 'A mild or polite phrase used in place of a blunt or unpleasant one.',
      spot: 'Ask whether the phrase softens something harsh, such as death, firing or failure. Gentler words in place of plain ones are the clue.'
    },
    {
      key: 'anaphora', name: 'Anaphora', set: 'rhetoric',
      definition: 'The repetition of the same word or phrase at the beginning of several sentences or clauses in a row.',
      spot: 'Read the first words of each line or clause. If the same words open them again and again, it is anaphora.'
    },
    {
      key: 'rhetorical-question', name: 'Rhetorical question', set: 'rhetoric',
      definition: 'A question asked to make a point or to persuade, not to get an answer.',
      spot: 'Ask whether anyone expects an answer. If the question is really a statement meant to make you think or agree, it is a rhetorical question.'
    },
    {
      key: 'parallelism', name: 'Parallelism', set: 'rhetoric',
      definition: 'Using the same grammatical pattern for two or more related ideas, so they match in sound and shape.',
      spot: 'Look at the items in a list or the clauses in a sentence. If each has the same grammatical shape, such as three -ing phrases, it is parallelism.'
    },
    {
      key: 'antithesis', name: 'Antithesis', set: 'rhetoric',
      definition: 'Placing two opposite ideas side by side in balanced phrases or clauses, to sharpen the contrast.',
      spot: 'Look for two opposite ideas set in matching phrases, often joined by but, yet, or a semicolon. The balance and the contrast together make antithesis.'
    }
  ];

  /* [sentence, device, grade, why]. Append only: a row's id is 'b' + its index. */
  var ROWS = [
    // ---- simile ----
    ['After the long cross-country run, my legs felt as wobbly as jelly.', 'simile', 6, 'The words as wobbly as compare tired legs to jelly.'],
    ['The fresh snow on the soccer field looked like a clean white sheet.', 'simile', 6, 'The word like compares the snowy field to a white sheet.'],
    ['Our class hamster raced around its wheel like a tiny race car.', 'simile', 6, 'The word like compares the running hamster to a race car.'],
    ['After the custodian waxed it, the gym floor was as shiny as a mirror.', 'simile', 6, 'The words as shiny as compare the waxed floor to a mirror.'],
    ['The rumor spread through the cafeteria like a spark across dry grass.', 'simile', 7, 'The word like compares how fast a rumor spreads to a spark catching in dry grass.'],
    ['Ben’s handwriting sprawled across the page like a tangle of loose yarn.', 'simile', 7, 'The word like compares messy handwriting to tangled yarn.'],
    ['The early bus crawled up the steep hill as slowly as a turtle.', 'simile', 7, 'The words as slowly as compare the bus to a turtle.'],
    ['The quiet in the library settled over us like a heavy blanket.', 'simile', 7, 'The word like compares the thick quiet to a heavy blanket.'],
    ['When the final bell rang, students poured out of the building like water through a broken dam.', 'simile', 8, 'The word like compares the rush of students to water bursting through a dam.'],
    ['His confidence faded like the last light over the lake at dusk.', 'simile', 8, 'The word like compares slowly losing confidence to daylight fading at dusk.'],
    ['Memories of the science camp came back to her as clearly as photographs in an album.', 'simile', 8, 'The words as clearly as compare sharp memories to photographs.'],
    ['The marching band moved across the field like the gears of one giant clock.', 'simile', 8, 'The word like compares the band moving in step to gears turning together.'],
    // ---- metaphor ----
    ['During group projects, our classroom is a beehive, with everyone moving and talking at once.', 'metaphor', 6, 'The classroom is called a beehive, without like or as, to show how busy it is.'],
    ['On that gray Monday morning, the new student’s smile was a sunrise.', 'metaphor', 6, 'The smile is called a sunrise, without like or as, to show how bright and cheerful it was.'],
    ['The school library was a quiet island in the middle of the noisy building.', 'metaphor', 6, 'The library is called an island, without like or as, to show it was calm and apart from the noise.'],
    ['My best friend is a dinosaur encyclopedia, so ask her anything about fossils.', 'metaphor', 6, 'The friend is called an encyclopedia, without like or as, to show how much she knows.'],
    ['The coach’s halftime speech was the fuel our team needed for the second half.', 'metaphor', 7, 'The speech is called fuel, without like or as, to show it gave the team energy.'],
    ['Her notebook was a garden of doodles, sketches and half-finished poems.', 'metaphor', 7, 'The notebook is called a garden, without like or as, to show how full and varied it was.'],
    ['For the new sixth graders, the long main hallway was a maze with no map.', 'metaphor', 7, 'The hallway is called a maze, without like or as, to show how confusing it felt.'],
    ['The school garden is a classroom without walls.', 'metaphor', 7, 'The garden is called a classroom, without like or as, to show that students learn there.'],
    ['Each failed experiment was a stepping stone toward the right answer.', 'metaphor', 8, 'Each failure is called a stepping stone, without like or as, to show it moved the work forward.'],
    ['After the loss, his silence was a wall that none of his teammates knew how to climb.', 'metaphor', 8, 'His silence is called a wall, without like or as, to show it shut his teammates out.'],
    ['The team’s opening argument was the foundation for the rest of their debate.', 'metaphor', 8, 'The argument is called a foundation, without like or as, to show everything else rested on it.'],
    ['For the shy speaker, the microphone at the assembly was a spotlight she could not escape.', 'metaphor', 8, 'The microphone is called a spotlight, without like or as, to show how exposed she felt.'],
    // ---- personification ----
    ['The old school bus refused to start on the coldest morning of the year.', 'personification', 6, 'The bus is given a human choice: it refused.'],
    ['The sunflowers turned their faces toward the morning sun.', 'personification', 6, 'The flowers are given faces, as if they were people.'],
    ['My alarm clock nagged me until I finally rolled out of bed.', 'personification', 6, 'The clock is given a human action: it nagged.'],
    ['Fallen leaves danced across the playground in the autumn wind.', 'personification', 6, 'The leaves are given a human action: they danced.'],
    ['The computer decided to freeze right before I saved my essay.', 'personification', 7, 'The computer is given a human choice: it decided.'],
    ['The stars kept watch over our campsite all night long.', 'personification', 7, 'The stars are given a human job: they kept watch like guards.'],
    ['The greedy waves stole the sandcastle we had spent all afternoon building.', 'personification', 7, 'The waves are given a human quality and action: they were greedy and stole.'],
    ['The empty stadium waited patiently for the first game of the season.', 'personification', 7, 'The stadium is given a human feeling and action: it waited patiently.'],
    ['Fear tapped her on the shoulder as she stepped up to the free-throw line.', 'personification', 8, 'Fear, an idea, is given a human action: it tapped her on the shoulder.'],
    ['The deadline crept closer while our group argued about the colors of the poster.', 'personification', 8, 'The deadline is given a human way of moving: it crept closer.'],
    ['History keeps repeating its lessons for anyone who refuses to listen.', 'personification', 8, 'History is given a teacher’s actions: it repeats its lessons to listeners.'],
    ['The abandoned farmhouse stared at the highway through its broken windows.', 'personification', 8, 'The farmhouse is given a human action: it stared.'],
    // ---- hyperbole ----
    ['This math worksheet has about ten thousand problems on it.', 'hyperbole', 6, 'Ten thousand problems is an impossible exaggeration that stresses how long the worksheet feels.'],
    ['The line for pizza at lunch stretched all the way to the next town.', 'hyperbole', 6, 'A lunch line cannot reach the next town; the exaggeration stresses how long it was.'],
    ['The little kid’s scream was loud enough to shake every house in the neighborhood.', 'hyperbole', 6, 'A scream cannot shake every house; the exaggeration stresses how loud it was.'],
    ['I waited about a hundred years for the bus this morning.', 'hyperbole', 6, 'Nobody waits a hundred years; the exaggeration stresses how long the wait felt.'],
    ['Our science teacher can grade a whole stack of tests in three seconds flat.', 'hyperbole', 7, 'Three seconds for a stack of tests is impossible; the exaggeration stresses how fast the teacher grades.'],
    ['Her new sneakers were so bright that astronauts could see them from space.', 'hyperbole', 7, 'Astronauts could not see sneakers from space; the exaggeration stresses how bright they were.'],
    ['By the end of the hike, I was thirsty enough to drink an entire lake.', 'hyperbole', 7, 'Nobody can drink a lake; the exaggeration stresses how thirsty the hiker was.'],
    ['Jordan’s backpack holds every pencil that has ever been made.', 'hyperbole', 7, 'No backpack could hold every pencil ever made; the exaggeration stresses how much it holds.'],
    ['The hallway between classes was so crowded that I aged a full year getting to my locker.', 'hyperbole', 8, 'Nobody ages a year walking to a locker; the exaggeration stresses how slow the crowd was.'],
    ['When the principal announced a snow day, the cheering could be heard on the moon.', 'hyperbole', 8, 'Cheering cannot be heard on the moon; the exaggeration stresses how loud it was.'],
    ['By the time the bell rang, our study group’s chat about the quiz had four million messages.', 'hyperbole', 8, 'Four million messages before one bell is an exaggeration that stresses how busy the chat was.'],
    ['If the movie had been any longer, we would have needed to pack breakfast, lunch and dinner.', 'hyperbole', 8, 'No movie lasts three meals; the exaggeration stresses how long it felt.'],
    // ---- idiom ----
    ['Once I got my balance, learning to ride the bike was a piece of cake.', 'idiom', 6, 'A piece of cake means very easy; nobody was eating cake.'],
    ['The test is tomorrow, so our whole class has to hit the books tonight.', 'idiom', 6, 'Hit the books means study hard; nobody will strike a book.'],
    ['Please do not let the cat out of the bag about the surprise party for our coach.', 'idiom', 6, 'Let the cat out of the bag means tell a secret; there is no cat or bag.'],
    ['I am feeling under the weather today, so I will skip soccer practice.', 'idiom', 6, 'Under the weather means feeling sick; it has nothing to do with the weather.'],
    ['Our group finished the science project at the eleventh hour, just before it was due.', 'idiom', 7, 'At the eleventh hour means at the last possible moment, not at eleven o’clock.'],
    ['At the first team meeting, the captain told a joke to break the ice.', 'idiom', 7, 'Break the ice means ease the awkward feeling when people first meet; no ice is broken.'],
    ['Priya decided to bite the bullet and ask the teacher for extra help.', 'idiom', 7, 'Bite the bullet means make yourself do something hard you have been avoiding.'],
    ['Losing the first game was a blessing in disguise because it showed us what to practice.', 'idiom', 7, 'A blessing in disguise means something that seems bad at first but turns out to be good.'],
    ['The candidate promised a longer lunch period, but most of us took it with a grain of salt.', 'idiom', 8, 'Take it with a grain of salt means doubt that something is completely true; there is no salt.'],
    ['Instead of answering the question, Marcus kept beating around the bush.', 'idiom', 8, 'Beating around the bush means avoiding the main point instead of saying it directly.'],
    ['Our group was on the same page about the project until we reached the final slide.', 'idiom', 8, 'On the same page means in agreement; it is not about the page of a book.'],
    ['When the field trip was canceled, our teacher told us not to cry over spilled milk.', 'idiom', 8, 'Do not cry over spilled milk means do not be upset about something that cannot be changed.'],
    // ---- alliteration ----
    ['Seven sleepy seals swam slowly past the sandy shore.', 'alliteration', 6, 'The s sound starts seven, sleepy, seals, swam, slowly and sandy.'],
    ['Paul packed peanut butter pretzels for the class picnic in the park.', 'alliteration', 6, 'The p sound starts Paul, packed, peanut, pretzels, picnic and park.'],
    ['Lucy lost her lime-green lunchbox last Thursday after lunch.', 'alliteration', 6, 'The l sound starts Lucy, lost, lime, lunchbox, last and lunch.'],
    ['Tim’s team tried to tie the game in the tense final two minutes.', 'alliteration', 6, 'The t sound starts Tim’s, team, tried, tie, tense and two.'],
    ['Gray geese glided gracefully over the glassy green pond.', 'alliteration', 7, 'The g sound starts gray, geese, glided, gracefully, glassy and green.'],
    ['The careful coach called a quick conference in the corner of the court.', 'alliteration', 7, 'The k sound starts careful, coach, called, quick, conference, corner and court.'],
    ['Mia made marvelous muffins for the Monday morning meeting.', 'alliteration', 7, 'The m sound starts Mia, made, marvelous, muffins, Monday, morning and meeting.'],
    ['Dozens of damp, dirty dogs dozed beside the door of the shelter.', 'alliteration', 7, 'The d sound starts dozens, damp, dirty, dogs, dozed and door.'],
    ['The storm left the soccer field soggy, silent and strewn with sticks.', 'alliteration', 8, 'The s sound starts storm, soccer, soggy, silent, strewn and sticks.'],
    ['Frank frowned at the final four questions on the fractions quiz.', 'alliteration', 8, 'The f sound starts Frank, frowned, final, four and fractions.'],
    ['Bright blue banners hung above the bleachers before the big game.', 'alliteration', 8, 'The b sound starts bright, blue, banners, bleachers, before and big.'],
    ['Weeks of wet weather washed away the work we had done in the garden.', 'alliteration', 8, 'The w sound starts weeks, wet, weather, washed, work and we.'],
    // ---- onomatopoeia ----
    ['The bacon sizzled in the pan while we set the table for breakfast.', 'onomatopoeia', 6, 'Sizzled imitates the sound of bacon frying.'],
    ['Buzz! A fly circled my head all through the spelling test.', 'onomatopoeia', 6, 'Buzz imitates the sound a fly makes.'],
    ['The dog’s tail went thump, thump, thump against the kitchen floor.', 'onomatopoeia', 6, 'Thump imitates the sound of the tail hitting the floor.'],
    ['Crunch went the dry leaves under our boots on the walk to school.', 'onomatopoeia', 6, 'Crunch imitates the sound of dry leaves being stepped on.'],
    ['Rainwater went drip, drip, drip from the gym ceiling into a metal bucket.', 'onomatopoeia', 7, 'Drip imitates the sound of falling drops.'],
    ['With a loud pop, the balloon burst and the whole class jumped.', 'onomatopoeia', 7, 'Pop imitates the sound of the balloon bursting.'],
    ['The referee’s whistle went tweet, and every player stopped running.', 'onomatopoeia', 7, 'Tweet imitates the sound of the whistle.'],
    ['The old door creaked open, and its rusty hinges squeaked.', 'onomatopoeia', 7, 'Creaked and squeaked imitate the sounds of the door and its hinges.'],
    ['Somewhere behind the bleachers, a sprinkler hissed and clicked as it turned.', 'onomatopoeia', 8, 'Hissed and clicked imitate the sounds the sprinkler makes.'],
    ['The printer clattered and whirred while the line of students grew longer.', 'onomatopoeia', 8, 'Clattered and whirred imitate the sounds of the working printer.'],
    ['Thunder rumbled in the distance as the last bus pulled away from the curb.', 'onomatopoeia', 8, 'Rumbled imitates the low, rolling sound of thunder.'],
    ['The marbles clinked against one another as they rolled across the tile floor.', 'onomatopoeia', 8, 'Clinked imitates the sound of glass marbles touching.'],
    // ---- oxymoron ----
    ['The jumbo shrimp at the class party were gone in a few minutes.', 'oxymoron', 6, 'Jumbo means very large and shrimp means something small, so the pair contradicts itself.'],
    ['From the back of the gym, the coach gave a loud whisper telling us to line up.', 'oxymoron', 6, 'Loud and whisper have opposite meanings, placed side by side.'],
    ['The captain gave a quiet shout from the dugout so the other team would not hear.', 'oxymoron', 6, 'Quiet and shout have opposite meanings, placed side by side.'],
    ['The substitute gave us an exact estimate: the quiz would take about twenty minutes.', 'oxymoron', 6, 'Exact means precise and estimate means a rough guess, so the pair contradicts itself.'],
    ['Saying goodbye to our favorite teacher on the last day of school was bittersweet.', 'oxymoron', 7, 'Bittersweet joins bitter and sweet, two opposite tastes, to show sad and happy feelings at once.'],
    ['The librarian keeps the original copy of the school’s first newspaper in a locked glass case.', 'oxymoron', 7, 'An original is the first one and a copy is made from it, so original copy contradicts itself.'],
    ['When the photographer arrived, the coach told us to act naturally.', 'oxymoron', 7, 'Acting means pretending and naturally means without pretending, so act naturally contradicts itself.'],
    ['The coach called our last-place finish a successful failure because everyone beat their own best time.', 'oxymoron', 7, 'Successful and failure have opposite meanings, placed side by side.'],
    ['After the referee’s final call, a deafening silence filled the gym.', 'oxymoron', 8, 'Silence makes no sound and deafening means extremely loud, so the pair contradicts itself.'],
    ['The first minutes of the school carnival were a kind of organized chaos.', 'oxymoron', 8, 'Chaos means complete disorder, so organized chaos joins opposite ideas.'],
    ['The band’s first concert, after only two weeks of practice, was awfully good.', 'oxymoron', 8, 'Awfully comes from awful, the opposite of good, so the pair contradicts itself.'],
    ['When I asked whether we could stay for the second game, the answer was a definite maybe.', 'oxymoron', 8, 'Definite means certain and maybe means uncertain, so definite maybe contradicts itself.'],
    // ---- understatement ----
    ['After the tornado knocked down the shed, our neighbor said the yard was a little messy.', 'understatement', 6, 'A tornado wrecking a yard is serious, but a little messy makes it sound small.'],
    ['Scoring zero points in the whole game was not exactly our best effort.', 'understatement', 6, 'Scoring zero is a terrible result, but not exactly our best effort makes it sound mild.'],
    ['When our team won the state championship, the captain grinned and said it was pretty nice.', 'understatement', 6, 'Winning the state title is huge, but pretty nice makes it sound small.'],
    ['The power was out for three days during the blizzard, which was a bit inconvenient.', 'understatement', 6, 'Three days without power is serious, but a bit inconvenient makes it sound minor.'],
    ['Getting a perfect score on the hardest test of the year was not too bad.', 'understatement', 7, 'A perfect score is an excellent result, but not too bad makes it sound ordinary.'],
    ['The runner called the twenty-six-mile marathon a nice little jog.', 'understatement', 7, 'A marathon is an exhausting race, but a nice little jog makes it sound easy.'],
    ['With the stage curtain on fire, the director admitted that opening night was not going quite as planned.', 'understatement', 7, 'A fire on stage is an emergency, but not going quite as planned makes it sound like a small hiccup.'],
    ['Spilling a whole gallon of blue paint across the art room carpet caused a small problem.', 'understatement', 7, 'A gallon of paint on the carpet is a big mess, but a small problem makes it sound minor.'],
    ['Losing our only map deep in the forest was, to put it mildly, unhelpful.', 'understatement', 8, 'Being lost without a map is dangerous, but unhelpful, said mildly, plays it down.'],
    ['The scientist described the volcano’s eruption as a bit of activity on the mountain.', 'understatement', 8, 'An eruption is violent, but a bit of activity makes it sound calm.'],
    ['After a season of zero wins and ten losses, the coach was less than thrilled.', 'understatement', 8, 'A winless season is crushing, but less than thrilled makes the coach sound only mildly unhappy.'],
    ['Climbing the world’s tallest mountain without extra oxygen is a somewhat tiring way to spend a week.', 'understatement', 8, 'Such a climb is deadly hard, but somewhat tiring makes it sound like light exercise.'],
    // ---- imagery ----
    ['The warm cinnamon rolls at the school bake sale gave off a sweet, buttery smell.', 'imagery', 6, 'Warm and sweet, buttery smell appeal to touch and smell.'],
    ['Cold, gritty sand stuck to my wet feet as I walked down to the water.', 'imagery', 6, 'Cold, gritty and wet appeal to the sense of touch.'],
    ['Bright red, orange and yellow leaves covered the sidewalk outside the school.', 'imagery', 6, 'Bright red, orange and yellow appeal to the sense of sight.'],
    ['The icy lemonade was so sour that it made my lips pucker.', 'imagery', 6, 'Icy, sour and lips pucker appeal to taste and touch.'],
    ['Steam rose from our cups of cocoa at the soccer game, and the smell of chocolate drifted over the bleachers.', 'imagery', 7, 'Rising steam and the smell of chocolate appeal to sight and smell.'],
    ['The locker room smelled of damp towels, rubber mats and old sneakers.', 'imagery', 7, 'Damp towels, rubber mats and old sneakers appeal to the sense of smell.'],
    ['Rough bark scraped my palms as I climbed onto the lowest branch of the oak.', 'imagery', 7, 'Rough bark scraping palms appeals to the sense of touch.'],
    ['The pale morning light made the frosty field look silver and blue.', 'imagery', 7, 'Pale light, frost, silver and blue appeal to the sense of sight.'],
    ['Campfire smoke soaked into our jackets, and the toasted marshmallows left our fingers sticky.', 'imagery', 8, 'Smoke on jackets and sticky fingers appeal to smell and touch, with toasted marshmallows adding taste.'],
    ['Under the hot stage lights, the velvet curtain felt heavy, and the dusty air tasted dry.', 'imagery', 8, 'Hot lights, heavy velvet and dry, dusty air appeal to touch and taste.'],
    ['Icy ocean spray hit our faces as gray waves broke against the black rocks.', 'imagery', 8, 'Icy spray on our faces appeals to touch, and gray waves on black rocks to sight.'],
    ['The school windows shone yellow in the dusk, and the scent of cut grass drifted across the empty field.', 'imagery', 8, 'The yellow windows appeal to sight and the scent of cut grass to smell.'],
    // ---- WE06: grades 9-10 (9) and 11-12 (11) rows for the first ten devices, two of each band ----
    ['The candidate’s promises dissolved under questioning like sugar stirred into hot tea.', 'simile', 9, 'The word like compares vanishing promises to sugar dissolving in tea.'],
    ['Through the telescope, the planet hung in the darkness as calmly as a lantern over a still harbor.', 'simile', 9, 'The words as calmly as compare the planet’s steady glow to a lantern over a harbor.'],
    ['The council debate dragged on like a long winter that nobody believed would end.', 'simile', 11, 'The word like compares the endless debate to a winter that seems to have no end.'],
    ['Her argument advanced as steadily and surely as a glacier moves down a valley.', 'simile', 11, 'The words as steadily and surely as compare her slow, unstoppable argument to a glacier.'],
    ['The old library is a time capsule, sealed against everything that has changed outside.', 'metaphor', 9, 'The library is called a time capsule, without like or as, to show that it preserves the past.'],
    ['For the exhausted runner, the final hill was a wall of stone.', 'metaphor', 9, 'The hill is called a wall of stone, without like or as, to show how hard it was to climb.'],
    ['Memory is a river that keeps no record of the water it has already carried.', 'metaphor', 11, 'Memory is called a river, without like or as, to show how its contents keep flowing away.'],
    ['To the weary delegates, the compromise was a harbor after months of open sea.', 'metaphor', 11, 'The compromise is called a harbor, without like or as, to show that it brought rest after a long struggle.'],
    ['The ancient furnace grumbled its complaints through the night and refused to be ignored.', 'personification', 9, 'The furnace is given human actions: it grumbled complaints and refused to be ignored.'],
    ['The ancient clock tower sulked over the town, frowning at every late arrival.', 'personification', 9, 'The tower is given human actions: it sulked and frowned.'],
    ['The storm bullied the coastal town for three nights, pounding on every door and shutter.', 'personification', 11, 'The storm is given human actions: it bullied the town and pounded on doors.'],
    ['History will not forgive a generation that looks away from the evidence.', 'personification', 11, 'History is given a human ability: it can forgive or refuse to forgive.'],
    ['Our history final was so long that I aged a decade before I reached question ten.', 'hyperbole', 9, 'Nobody ages ten years during a test; the exaggeration stresses how long it felt.'],
    ['The cafeteria line stretched so far that its end was in another time zone.', 'hyperbole', 9, 'A line cannot reach another time zone; the exaggeration stresses how long it was.'],
    ['The new policy would demand enough paperwork to bury the entire capitol building.', 'hyperbole', 11, 'No stack of paperwork could bury a capitol; the exaggeration stresses how much the policy demands.'],
    ['The senator spoke for so long that three seasons changed outside the chamber window.', 'hyperbole', 11, 'A speech cannot last three seasons; the exaggeration stresses how long it ran.'],
    ['The new coach has a lot on her plate this season, with three teams to manage.', 'idiom', 9, 'A lot on her plate means many tasks to handle; no plate is involved.'],
    ['Before the science fair, the team burned the midnight oil to finish the model.', 'idiom', 9, 'Burned the midnight oil means worked late into the night; no oil was burned.'],
    ['Everyone avoided mentioning the missing funds, the elephant in the room at the budget meeting.', 'idiom', 11, 'The elephant in the room means an obvious problem that everyone avoids discussing.'],
    ['Social media proved a double-edged sword for the campaign, bringing both supporters and critics.', 'idiom', 11, 'A double-edged sword means something that has both helpful and harmful effects.'],
    ['Beneath the bridge, brooding black birds battled for breadcrumbs.', 'alliteration', 9, 'The b sound starts beneath, bridge, brooding, black, birds, battled and breadcrumbs.'],
    ['The determined diver dove down into the dim, dark depths.', 'alliteration', 9, 'The d sound starts determined, diver, dove, down, dim, dark and depths.'],
    ['Persistent protesters paraded past the palace, pressing for a plain promise.', 'alliteration', 11, 'The p sound starts persistent, protesters, paraded, past, palace, pressing, plain and promise.'],
    ['Cold, calculating critics combed the candidate’s campaign claims.', 'alliteration', 11, 'The k sound starts cold, calculating, critics, combed, candidate’s, campaign and claims.'],
    ['The cracked pipe hissed and gurgled behind the old laboratory wall.', 'onomatopoeia', 9, 'Hissed and gurgled imitate the sounds of the leaking pipe.'],
    ['Rain pattered on the tin roof of the boathouse while thunder boomed overhead.', 'onomatopoeia', 9, 'Pattered and boomed imitate the sounds of rain and thunder.'],
    ['The old elevator clanked and shuddered, then wheezed to a stop on the fourth floor.', 'onomatopoeia', 11, 'Clanked and wheezed imitate the sounds of the old elevator.'],
    ['Behind the curtain, programs rustled and floorboards creaked as the cast waited.', 'onomatopoeia', 11, 'Rustled and creaked imitate the sounds of paper and old wood.'],
    ['The teacher’s retirement was an open secret that nobody in the school would admit knowing.', 'oxymoron', 9, 'Open means known by everyone and secret means hidden from others, so the pair contradicts itself.'],
    ['Telling him the truth about his essay was a cruel kindness that helped him improve.', 'oxymoron', 9, 'Cruel means unkind and kindness means caring, so the pair contradicts itself.'],
    ['In the final scene, the actor let out a silent scream that said everything.', 'oxymoron', 11, 'Silent means making no sound and scream means a loud cry, so the pair contradicts itself.'],
    ['Critics called the film a beautiful disaster, gorgeous to watch and impossible to follow.', 'oxymoron', 11, 'Beautiful means pleasing and disaster means a terrible failure, so the pair contradicts itself.'],
    ['After the pipe burst and flooded the entire gym, the principal said the floor was a little damp.', 'understatement', 9, 'A flooded gym is serious, but a little damp makes it sound minor.'],
    ['Surviving three days on a raft in open water was, the sailor admitted, not entirely pleasant.', 'understatement', 9, 'Three days adrift is a life-threatening ordeal, but not entirely pleasant makes it sound mild.'],
    ['Examining the ruins of the stadium after the earthquake, the engineer remarked that it needed some work.', 'understatement', 11, 'A collapsed stadium is a disaster, but needed some work makes it sound minor.'],
    ['Asked about the avalanche that buried the base camp, the climber called it a slight inconvenience.', 'understatement', 11, 'An avalanche over a camp is deadly, but a slight inconvenience makes it sound trivial.'],
    ['Gold light slanted through the dusty windows, and the faint smell of chalk and old paper hung in the air.', 'imagery', 9, 'Gold light, dusty windows and the smell of chalk and old paper appeal to sight and smell.'],
    ['The cold river tasted of iron and stone, and sharp pebbles shifted under my bare feet.', 'imagery', 9, 'The iron taste and the sharp pebbles underfoot appeal to taste and touch.'],
    ['On the high ridge, the wind carried the resin scent of pine, and the valley below lay gray and green.', 'imagery', 11, 'The scent of pine and the gray and green valley appeal to smell and sight.'],
    ['In the empty gymnasium, footsteps echoed on the polished boards, and the air smelled faintly of rubber and floor wax.', 'imagery', 11, 'Echoing footsteps and the smell of rubber and floor wax appeal to hearing and smell.'],
    // ---- verbal irony ----
    ['As rain soaked our picnic blanket, Dana grinned and said it was perfect weather for a picnic.', 'verbal-irony', 8, 'Dana says the weather is perfect when she means it is terrible, so her words say the opposite of what she means.'],
    ['When the bus broke down for the third time that week, Leo sighed that he just loved how reliable it was.', 'verbal-irony', 8, 'Leo says the bus is reliable when he means it is not reliable at all.'],
    ['Looking at the mud-splattered gym floor after practice, the coach remarked that we had kept it spotless.', 'verbal-irony', 8, 'Spotless is said of a filthy floor, so the words say the opposite of the truth.'],
    ['After I tripped over my own shoelaces in front of the whole class, Maya whispered that I had been very graceful.', 'verbal-irony', 8, 'Maya says graceful when she means the trip was clumsy, so her words say the opposite of what she means.'],
    ['Handed fifty questions and only twenty minutes, Ravi remarked that the teacher was being wonderfully generous.', 'verbal-irony', 9, 'Ravi says generous when he means the teacher is giving far too little time.'],
    ['When the principal canceled the field trip for the fourth time, Mei said it was exactly the news the class had been hoping for.', 'verbal-irony', 9, 'Mei says it is the news they hoped for when she means they are disappointed.'],
    ['As the goalie let the easiest shot of the game roll past her, the captain called out that it was a nice save.', 'verbal-irony', 9, 'The captain says nice save when the goalie missed, so the words say the opposite of what happened.'],
    ['Stuck in a traffic jam that had not moved in an hour, the driver muttered that nothing was more relaxing than rush hour.', 'verbal-irony', 9, 'The driver says rush hour is relaxing when he means it is stressful.'],
    ['Reviewing a writer’s sloppy draft, the editor noted dryly that the author’s commitment to proofreading was truly inspiring.', 'verbal-irony', 11, 'The editor calls the commitment inspiring when he means the proofreading was missing, so the words say the opposite of the truth.'],
    ['Asked how the all-night study session went, Priya yawned and said she felt completely refreshed and ready for the exam.', 'verbal-irony', 11, 'Priya says she feels refreshed when her yawn shows she is exhausted, so her words say the opposite of what is true.'],
    ['After the senator dodged every question for an hour, the reporter thanked him for such a clear and direct answer.', 'verbal-irony', 11, 'The reporter calls the answers clear and direct when she means they were evasive.'],
    ['Watching the contractor finish the bridge two years late and over budget, the mayor praised his remarkable sense of timing.', 'verbal-irony', 11, 'The mayor praises the contractor’s timing when he means the work was far too late.'],
    // ---- situational irony ----
    ['The fire station, built to protect the town from fires, burned down on its opening day.', 'situational-irony', 8, 'A fire station is meant to stop fires, so its burning down is the opposite of what anyone expected.'],
    ['Maya spent the whole week reminding everyone to back up their files, and then lost her own project when her computer crashed.', 'situational-irony', 8, 'The person who preached backing up files is the one who loses her work, which is the opposite of what her advice leads us to expect.'],
    ['The school held an assembly to honor perfect attendance, but half the students were home sick that day.', 'situational-irony', 8, 'An assembly honoring perfect attendance is missed by half the students, which is the opposite of what was expected.'],
    ['The lifeguard who had taught half the town to swim slipped on the wet deck and had to be rescued from the pool.', 'situational-irony', 8, 'A lifeguard who rescues others ends up being the one rescued, which is the opposite of what we expect.'],
    ['The author of the book on time management arrived two hours late to her own book signing.', 'situational-irony', 9, 'An expert on time management is late to her own event, which is the opposite of what we would expect.'],
    ['The city painted a mural celebrating its famously clean river, and the day after it was unveiled the river was closed for pollution.', 'situational-irony', 9, 'A mural celebrating a clean river is followed by the river’s closing for pollution, which is the opposite of what was expected.'],
    ['The detective who had solved dozens of burglaries came home to find that his own house had been robbed.', 'situational-irony', 9, 'A detective who solves burglaries is robbed himself, which is the opposite of what we expect.'],
    ['The class that won the school’s save-paper contest celebrated by printing hundreds of certificates.', 'situational-irony', 9, 'A contest to save paper ends with hundreds of printed certificates, the opposite of what the contest stands for.'],
    ['The city’s fire marshal gave a speech about the importance of smoke alarms, and then it came out that his own home had none.', 'situational-irony', 11, 'The official who preaches smoke alarm safety has none, which is the opposite of what we would expect.'],
    ['The company won an award for the fastest delivery in the country, and the trophy arrived three weeks late.', 'situational-irony', 11, 'A speed award delivered three weeks late is the opposite of what the award celebrates.'],
    ['The two delegates who had flown in to sign the peace treaty got into a shoving match over who would sign it first.', 'situational-irony', 11, 'A meeting meant to make peace ends in a fight, which is the opposite of what everyone expected.'],
    ['The state passed a law to reduce traffic jams, and the new rule sent so many drivers to one road that it grew more crowded than ever.', 'situational-irony', 11, 'A law meant to reduce traffic makes it worse, which is the opposite of the intended result.'],
    // ---- dramatic irony ----
    ['The movie shows the audience a burglar hiding in the closet, but Jamal strolls over humming a tune and reaches for the door to hang up his coat.', 'dramatic-irony', 8, 'The audience knows about the burglar and Jamal does not, so his humming is tense for us.'],
    ['We watch Sam’s friends plan a surprise party in the gym, while Sam complains that nobody remembered his birthday.', 'dramatic-irony', 8, 'We know about the party and Sam does not, so his complaint means more to us than to him.'],
    ['The audience has seen the milk spoil on the counter, but the hungry hero in the play eagerly pours himself a tall glass.', 'dramatic-irony', 8, 'The audience knows the milk has spoiled and the hero does not, so his eager pour builds suspense.'],
    ['The reader has learned that the bridge is washed out, but the traveler in the story whistles and drives faster as he nears it.', 'dramatic-irony', 8, 'The reader knows the bridge is out and the traveler does not, so his confidence is tense for us.'],
    ['In the opening scenes we learn that the new mayor secretly plans to close the school, so his speech promising a bright future for every student sounds very different to us than to the cheering crowd.', 'dramatic-irony', 9, 'We know the mayor’s secret plan and the crowd does not, so his promise means something different to us.'],
    ['The narrator has told us that the lantern’s oil is nearly gone, yet the explorers laugh and announce that they will stay out all night.', 'dramatic-irony', 9, 'We know the lantern is nearly empty and the explorers do not, so their plan carries a warning for us.'],
    ['Readers know that Elena’s letter never reached its destination, so her cheerful wait by the mailbox each morning is painful to watch.', 'dramatic-irony', 9, 'Readers know the letter was lost and Elena does not, so her cheerful waiting means more to us than to her.'],
    ['Because the audience has watched the villain swap the real key for a fake, the hero’s confident boast that he holds the only key makes us wince.', 'dramatic-irony', 9, 'The audience knows the key was swapped and the hero does not, so his boast gains a second meaning for us.'],
    ['Early in the play the audience learns that the king’s trusted advisor has been poisoning his wine, so the king’s toast to loyalty and friendship takes on a chilling second meaning.', 'dramatic-irony', 11, 'The audience knows about the poison and the king does not, so his toast to loyalty means something darker to us.'],
    ['The narrator has already told the reader that the pardon will arrive an hour too late, so each of the prisoner’s hopeful remarks about tomorrow weighs heavily on us.', 'dramatic-irony', 11, 'The reader knows the pardon will come too late and the prisoner does not, so his hope is painful for us.'],
    ['We have seen the detective’s partner copy the case files for the thief, yet the detective proudly praises his partner’s loyalty at the retirement dinner.', 'dramatic-irony', 11, 'The audience knows the partner is a traitor and the detective does not, so his praise means something bitter to us.'],
    ['While the sailors in the novel celebrate their calm seas, the narrator reveals that a storm is already gathering just past the horizon where they cannot see it.', 'dramatic-irony', 11, 'The reader knows the storm is coming and the sailors do not, so their celebration is tense for us.'],
    // ---- symbolism ----
    ['In the story, the white dove the girl sets free at the end stands for the peace her village longs for.', 'symbolism', 8, 'The white dove is an image that stands for the idea of peace.'],
    ['The heart-shaped balloon drifting away in the film stands for the friendship the two characters have lost.', 'symbolism', 8, 'The balloon is an object that stands for a lost friendship.'],
    ['Throughout the novel, the green sprout pushing through the cracked pavement represents hope in a hard neighborhood.', 'symbolism', 8, 'The sprout is an image that represents the idea of hope.'],
    ['In the poem, a locked gate stands for the barriers the speaker feels between herself and her classmates.', 'symbolism', 8, 'The locked gate is an object that stands for the barriers the speaker feels.'],
    ['The author uses the empty chair at the table to symbolize the grief the characters cannot say aloud.', 'symbolism', 9, 'The empty chair is an object that symbolizes unspoken grief.'],
    ['Each time the character picks up the cracked mirror, it symbolizes how broken her sense of identity has become.', 'symbolism', 9, 'The cracked mirror is an object that symbolizes a broken sense of identity.'],
    ['The stubborn old oak that survives every flood in the novel symbolizes the endurance of the town.', 'symbolism', 9, 'The oak is an object that symbolizes the town’s endurance.'],
    ['In the film’s final scene, the open door at the end of the dark hallway symbolizes the character’s chance at a new beginning.', 'symbolism', 9, 'The open door is an image that symbolizes a new beginning.'],
    ['In the novel, the character’s growing pile of unopened letters symbolizes the conversations he has avoided for years.', 'symbolism', 11, 'The unopened letters are objects that symbolize the conversations he avoids.'],
    ['Gray fog settles over the harbor whenever the captain makes a doomed decision, serving as a symbol of his clouded judgment.', 'symbolism', 11, 'The fog is an image that symbolizes the captain’s clouded judgment.'],
    ['The author keeps returning to a stopped clock in the abandoned house, a symbol of a character who cannot move past one painful moment.', 'symbolism', 11, 'The stopped clock is an object that symbolizes a character stuck in the past.'],
    ['By ending with a single lit window in a darkened city, the poet makes the window a symbol of stubborn hope.', 'symbolism', 11, 'The lit window is an image that symbolizes hope in a dark time.'],
    // ---- allusion ----
    ['The team’s star pitcher was great, but his weak curveball was his Achilles’ heel.', 'allusion', 8, 'Achilles’ heel alludes to the Greek hero whose heel was his only weak spot.'],
    ['Our school’s new robotics coach has the Midas touch, and every team she leads wins a trophy.', 'allusion', 8, 'The Midas touch alludes to the king in Greek myth whose touch turned everything to gold, here meaning success at everything.'],
    ['The free game download was a Trojan horse, and it filled the school computers with pop-up ads.', 'allusion', 8, 'A Trojan horse alludes to the Greek story of the wooden horse that hid soldiers inside it, here meaning a harmful thing hidden in a gift.'],
    ['In the championship, our tiny school faced a David and Goliath matchup against the three-time champions.', 'allusion', 8, 'David and Goliath alludes to the Bible story of a young shepherd who defeated a giant warrior.'],
    ['The coach told the overconfident sprinter to remember Icarus before he tried to run faster than his body could manage.', 'allusion', 9, 'Icarus alludes to the Greek myth of the boy whose wax wings melted when he flew too near the sun, a warning against overconfidence.'],
    ['Grading three hundred essays by hand each week was a Sisyphean task for the overworked teacher.', 'allusion', 9, 'Sisyphean alludes to Sisyphus, the Greek king condemned to roll a boulder uphill forever, so it means endless and exhausting labor.'],
    ['Their families ran rival bakeries on the same street, so the two sweethearts had a real Romeo and Juliet problem.', 'allusion', 9, 'Romeo and Juliet alludes to Shakespeare’s play about two young lovers kept apart by their feuding families.'],
    ['Once the leaked memo reached social media, the principal knew she had opened Pandora’s box.', 'allusion', 9, 'Pandora’s box alludes to the Greek myth in which a container opened by Pandora let loose troubles into the world.'],
    ['For ten years the engineer played Cassandra, predicting the dam’s failure while the council ignored her.', 'allusion', 11, 'Cassandra alludes to the Trojan princess in Greek myth who was cursed so that no one believed her true warnings.'],
    ['When the senator broke with his own party to vote against the bill, he crossed the Rubicon and could not turn back.', 'allusion', 11, 'Crossing the Rubicon alludes to Julius Caesar’s march across that river into Italy, a decision that could not be undone.'],
    ['After four unbeaten seasons, the team met its Waterloo against a school nobody had heard of.', 'allusion', 11, 'Waterloo alludes to the battle in 1815 where Napoleon was finally defeated, so it means a final and decisive defeat.'],
    ['The skinflint treasurer, a real-life Scrooge, refused to approve even a box of markers for the art club.', 'allusion', 11, 'Scrooge alludes to the miserly character in Charles Dickens’s story A Christmas Carol.'],
    // ---- assonance ----
    ['The brave hikers waited for the pale day to fade behind the lake.', 'assonance', 8, 'The long a sound repeats in brave, waited, pale, day, fade and lake.'],
    ['The tired pilot smiled and climbed into the wide sky.', 'assonance', 8, 'The long i sound repeats in tired, pilot, smiled, climbed, wide and sky.'],
    ['Our young runner tugged the rusty bucket up the muddy hill.', 'assonance', 8, 'The short u sound repeats in young, runner, tugged, rusty, bucket, up and muddy.'],
    ['The cool blue moon rose soon above the smooth pool.', 'assonance', 8, 'The oo sound repeats in cool, blue, moon, soon, smooth and pool.'],
    ['Joe’s old boat rode slowly over the cold ocean.', 'assonance', 9, 'The long o sound repeats in Joe’s, old, boat, rode, slowly, over, cold and ocean.'],
    ['He heard the bird’s urgent word before the girl turned.', 'assonance', 9, 'The er sound repeats in heard, bird’s, urgent, word, girl and turned.'],
    ['The boy enjoyed the noise of his toys and the voice of his loyal friend.', 'assonance', 9, 'The oy sound repeats in boy, enjoyed, noise, toys, voice and loyal.'],
    ['Sweet dreams seem to creep beneath the eaves each evening.', 'assonance', 9, 'The long e sound repeats in sweet, dreams, seem, creep, beneath, eaves, each and evening.'],
    ['The proud scout found an owl drowsing on the mountain tower.', 'assonance', 11, 'The ow sound repeats in proud, scout, found, owl, drowsing, mountain and tower.'],
    ['Autumn’s awful thaw taught the cautious fawns to pause on the lawn.', 'assonance', 11, 'The aw sound repeats in autumn’s, awful, thaw, taught, cautious, fawns, pause and lawn.'],
    ['The far-off stars charmed the dark harbor, calm and large.', 'assonance', 11, 'The ar sound repeats in far-off, stars, charmed, dark, harbor and large.'],
    ['Ellen’s ready friend said the dreadful weather threatened every settled plan.', 'assonance', 11, 'The short e sound repeats in Ellen’s, ready, friend, said, dreadful, weather, threatened and settled.'],
    // ---- consonance ----
    ['The black duck pecked at the thick brick track.', 'consonance', 8, 'The k sound repeats at the end of black, duck, thick, brick and track, and inside pecked.'],
    ['The tall bell fell still in the cold, dull hall.', 'consonance', 8, 'The l sound repeats at the end of tall, bell, fell, still, dull and hall, and inside cold.'],
    ['Mist drifted past the last frosty post of the coast.', 'consonance', 8, 'The s and t sounds repeat together in mist, past, last, frosty, post and coast.'],
    ['Ben’s hands spun the sand on the dunes in the wind.', 'consonance', 8, 'The n sound repeats in Ben’s, hands, spun, sand, dunes and wind.'],
    ['The steep slope kept the weary group from reaching the top.', 'consonance', 9, 'The p sound repeats in steep, slope, kept, group and top.'],
    ['The warm, dim room held the calm of a long autumn dream.', 'consonance', 9, 'The m sound repeats at the end of warm, dim, room, calm, autumn and dream.'],
    ['The rough, tough climb left every hiker stiff at the cliff.', 'consonance', 9, 'The f sound repeats in rough, tough, left, stiff and cliff.'],
    ['The old road ended beyond the wide, shadowed field.', 'consonance', 9, 'The d sound repeats in old, road, ended, beyond, wide, shadowed and field.'],
    ['Fast winds lift the last drifts of dust past the cracked, rusted fort.', 'consonance', 11, 'The t sound repeats in fast, lift, last, drifts, dust, past, cracked, rusted and fort.'],
    ['The pale gold sunlight spilled over the silent hills.', 'consonance', 11, 'The l sound repeats inside or at the end of pale, gold, sunlight, spilled, silent and hills.'],
    ['Thick bark stuck to the oak beside the still lake.', 'consonance', 11, 'The k sound repeats at the end of thick, bark, stuck, oak and lake.'],
    ['Each coach watched the pitch from the porch bench.', 'consonance', 11, 'The ch sound repeats at or near the end of each, coach, watched, pitch, porch and bench.'],
    // ---- pun ----
    ['The orchestra’s drummer kept his job because he always beat the competition.', 'pun', 8, 'Beat means both to strike a drum and to defeat, and the sentence plays on both meanings.'],
    ['The clock factory had to cut hours, and the workers said it was about time.', 'pun', 8, 'About time means both finally and concerning clocks, so the phrase plays on two meanings.'],
    ['When the lights went out in the school, the electrician said that the whole staff was in the dark about the plan.', 'pun', 8, 'In the dark means both without light and uninformed, and the sentence uses both meanings.'],
    ['When the paper airplane club met, the teacher said that the new topic was sure to take off.', 'pun', 8, 'Take off means both to leave the ground and to become popular, and the club is about planes.'],
    ['The farmer who grew prize pumpkins said that his secret was never to squash anyone’s dreams.', 'pun', 9, 'Squash means both a kind of vegetable and to crush, and the sentence plays on both meanings.'],
    ['After the thunderstorm knocked down the old oak, the landscaper called it a tree-mendous loss.', 'pun', 9, 'Tree-mendous plays on tremendous by replacing part of the word with tree, the thing that fell.'],
    ['The lumberjack’s favorite computer task is logging in, because it reminds him of work.', 'pun', 9, 'Logging in means both signing in to a computer and cutting down trees, and the joke uses both meanings.'],
    ['Thanks to the new oven, the baker’s sales rose steadily, and so did her bread.', 'pun', 9, 'Rose means both increased and puffed up with yeast, so one word serves two meanings.'],
    ['The grammar teacher said she would never lie about a verb, because she hated to be caught in a tense situation.', 'pun', 11, 'Tense means both a verb form and strained or nervous, and the teacher plays on both meanings.'],
    ['The geologist told the class not to take her lessons for granite, since they were rock solid.', 'pun', 11, 'For granite plays on for granted, swapping in the rock the geologist studies.'],
    ['The sculptor’s statue of the runner was widely praised as a moving piece, though it never moved an inch.', 'pun', 11, 'Moving means both emotionally touching and in motion, and the sentence jokes that the statue never moves.'],
    ['The lightbulb factory manager told the new workers that bright ideas were welcome but dim ones were not.', 'pun', 11, 'Bright and dim mean both shining and smart or not smart, and the joke uses both meanings.'],
    // ---- paradox ----
    ['The more you share your knowledge with others, the more you know.', 'paradox', 8, 'Giving something away usually leaves less, but sharing knowledge adds to what the giver knows.'],
    ['You have to lose a few games before you can learn how to win.', 'paradox', 8, 'Losing seems the opposite of winning, but the sentence says losing is how you learn to win.'],
    ['The best way to get faster is to slow down and rest.', 'paradox', 8, 'Slowing down seems the opposite of getting faster, but rest lets muscles recover and grow stronger.'],
    ['Sometimes the quickest way to solve a hard puzzle is to walk away from it for a while.', 'paradox', 8, 'Walking away seems the opposite of solving, but stepping back gives the mind a chance to find the answer.'],
    ['The club grew bigger only after it stopped trying to admit everyone.', 'paradox', 9, 'Turning people away should shrink a club, but the sentence says it grew once it stopped admitting everyone.'],
    ['The dancer found freedom only inside the strict rules of the choreography.', 'paradox', 9, 'Rules seem the opposite of freedom, but the dancer finds freedom inside them.'],
    ['Her greatest strength was her willingness to admit her weakness.', 'paradox', 9, 'Admitting weakness seems like weakness, but the sentence says it is her greatest strength.'],
    ['The experiments that failed taught the lab more about success than the ones that worked.', 'paradox', 9, 'Failure seems the opposite of success, but the sentence says failure taught the most about it.'],
    ['Freedom, the delegates argued, requires the limits of law, because without law no one is free.', 'paradox', 11, 'Law seems to limit freedom, but the delegates argue that freedom cannot exist without it.'],
    ['The explorer found that the only way to keep the treasure was to give it away.', 'paradox', 11, 'Giving something away seems the opposite of keeping it, but the sentence says giving was the only way to keep it.'],
    ['To find herself, the explorer first had to become completely lost.', 'paradox', 11, 'Being lost is the opposite of finding something, but the explorer found herself only by getting lost.'],
    ['The poet said she wrote best on the days when she had nothing to say.', 'paradox', 11, 'Having nothing to say seems the opposite of writing well, but the sentence says that is when she wrote best.'],
    // ---- apostrophe ----
    ['Oh, stubborn alarm clock, please let me sleep until the sun is up!', 'apostrophe', 8, 'The speaker talks directly to the alarm clock as if it could hear and obey.'],
    ['Come back soon, sweet summer, and bring your long, lazy days with you!', 'apostrophe', 8, 'The speaker talks directly to summer, a season, as if it could listen.'],
    ['Locker, you rascal, open up before the bell rings!', 'apostrophe', 8, 'The speaker talks directly to the locker as if it could hear and obey.'],
    ['Oh, mighty hill, how steep you are and how slowly I climb you!', 'apostrophe', 8, 'The speaker talks directly to the hill as if it could answer.'],
    ['Wind, carry my message across the sea to the friends I have left behind.', 'apostrophe', 9, 'The speaker gives a command directly to the wind as if it could obey.'],
    ['O Time, slow your steps and let the happiest days linger a little longer.', 'apostrophe', 9, 'The speaker talks directly to Time, an idea, as if it could listen and obey.'],
    ['Little notebook, you keep every secret I could not say out loud.', 'apostrophe', 9, 'The speaker talks directly to the notebook as if it could hear.'],
    ['Dear coach, wherever you are, if you could see us now, you would never believe how far we have come.', 'apostrophe', 9, 'The speaker talks directly to a coach who is not there, as if the coach could hear.'],
    ['Distant stars, tell me whether any of you remember the first people who named you.', 'apostrophe', 11, 'The speaker talks directly to the stars as if they could answer.'],
    ['O Justice, hear our plea and do not turn away from those who still wait for you.', 'apostrophe', 11, 'The speaker talks directly to Justice, an idea, as if it could hear and answer.'],
    ['Silent river, tell me where you carry the leaves that fall at my feet.', 'apostrophe', 11, 'The speaker talks directly to the river as if it could reply.'],
    ['Tomorrow, hear my promise: I will not waste you as I have wasted today.', 'apostrophe', 11, 'The speaker talks directly to tomorrow, a time that cannot hear, as if it could listen.'],
    // ---- euphemism ----
    ['Our class pet passed away over the winter break, and the teacher told us gently.', 'euphemism', 8, 'Passed away is a gentler way to say died.'],
    ['The teacher told us the class hamster had gone to live on a farm, a gentle way to avoid saying it had died.', 'euphemism', 8, 'Gone to live on a farm is a gentler way to say died.'],
    ['After the long bus ride, Theo asked to visit the restroom, a polite phrase for using the toilet.', 'euphemism', 8, 'Visit the restroom is a gentler way to say use the toilet.'],
    ['The note said our bus driver had been let go, which was a softer way to say he had been fired.', 'euphemism', 8, 'Let go is a gentler way to say fired.'],
    ['The company said it was downsizing, a softer word for firing hundreds of workers.', 'euphemism', 9, 'Downsizing is a gentler way to say firing workers.'],
    ['The district called the closed school a consolidated campus, a mild way to say it had been shut down.', 'euphemism', 9, 'Consolidated campus is a gentler way to say a school that has been closed.'],
    ['The report described the failed project as a learning experience, a mild way to say it had been a disaster.', 'euphemism', 9, 'Learning experience is a gentler way to say failure.'],
    ['The mayor called the tax increase a revenue enhancement, a gentle phrase for charging residents more money.', 'euphemism', 9, 'Revenue enhancement is a gentler way to say tax increase.'],
    ['The general reported that the bombing had caused collateral damage, a phrase that hid the deaths of civilians.', 'euphemism', 11, 'Collateral damage is a gentler way to say the deaths of innocent people.'],
    ['The press release said the senator had misspoken, a mild way to say he had said something untrue.', 'euphemism', 11, 'Misspoken is a gentler way to say he said something untrue.'],
    ['The general called the invasion a border adjustment, a gentle phrase for seizing land by force.', 'euphemism', 11, 'Border adjustment is a gentler way to say seizing land by force.'],
    ['The dean described the student’s plagiarism as an irregularity in citation, a mild way to say he had copied.', 'euphemism', 11, 'An irregularity in citation is a gentler way to say copying.'],
    // ---- anaphora ----
    ['We practiced in the rain, we practiced in the snow, and we practiced when nobody was watching.', 'anaphora', 8, 'We practiced opens three clauses in a row, which is repetition at the start.'],
    ['Every player brings energy, every player brings heart, and every player brings a reason to cheer.', 'anaphora', 8, 'Every player brings opens three clauses in a row, which is repetition at the start.'],
    ['Read the directions carefully. Read the questions twice. Read your answers before you turn in the test.', 'anaphora', 8, 'Read opens each of the three sentences in a row.'],
    ['Our school is a place to learn, our school is a place to laugh, and our school is a place to belong.', 'anaphora', 8, 'Our school is a place to opens three clauses in a row.'],
    ['Because the team trusted each other, because the coach trusted the plan, and because the fans trusted the team, the comeback seemed certain.', 'anaphora', 9, 'Because opens three clauses in a row before the main idea arrives.'],
    ['Look at the empty lockers, look at the quiet halls, and look at the faded banners from last year.', 'anaphora', 9, 'Look at opens three clauses in a row.'],
    ['There was time to ask questions, there was time to make mistakes, and there was time to try again.', 'anaphora', 9, 'There was time to opens three clauses in a row.'],
    ['No one asked for the storm, no one prepared for the flood, and no one was ready for the silence afterward.', 'anaphora', 9, 'No one opens three clauses in a row.'],
    ['Let the doubters speak, let the critics measure, and let the results answer them.', 'anaphora', 11, 'Let the opens three clauses in a row.'],
    ['We owe the first settlers our respect; we owe the later arrivals our welcome; we owe the next generation our honesty.', 'anaphora', 11, 'We owe opens three clauses in a row.'],
    ['When the evidence was clear, when the witnesses agreed, and when the data had been checked twice, the committee still refused to act.', 'anaphora', 11, 'When opens three clauses in a row before the main idea arrives.'],
    ['To the engineers who built it, to the workers who maintained it, and to the travelers who crossed it, the bridge meant more than steel.', 'anaphora', 11, 'To the opens three phrases in a row before the main idea arrives.'],
    // ---- rhetorical question ----
    ['Who wants to do a hundred math problems on a Friday afternoon?', 'rhetorical-question', 8, 'No one expects an answer; the question makes the point that nobody wants that homework.'],
    ['Do you really think the team can win without practicing?', 'rhetorical-question', 8, 'The question is not asking for an answer; it makes the point that practice is needed to win.'],
    ['How many times do I have to remind you to turn in your forms?', 'rhetorical-question', 8, 'The question does not ask for a number; it shows the speaker’s frustration.'],
    ['Isn’t it time for all of us to take care of the school garden?', 'rhetorical-question', 8, 'The question expects the answer yes, so it urges everyone to help.'],
    ['If we do not protect the river, who will drink from it tomorrow?', 'rhetorical-question', 9, 'The question has no real answer to give; it makes the point that we must protect the river.'],
    ['Can a school truly call itself fair if only some students have a seat at the table?', 'rhetorical-question', 9, 'The question expects the answer no, so it argues that fairness must include everyone.'],
    ['What good is a library that closes before anyone can use it?', 'rhetorical-question', 9, 'The question expects the answer none, so it argues that the library hours are a problem.'],
    ['Why should anyone trust a promise that has been broken three times?', 'rhetorical-question', 9, 'The question expects the answer no one, so it argues that the promise cannot be trusted.'],
    ['When a government hides the facts from the people it serves, how can it claim to represent them?', 'rhetorical-question', 11, 'The question expects the answer it cannot, so it argues that hiding facts betrays the people.'],
    ['How can we call it courage if it only appears when a crowd is cheering?', 'rhetorical-question', 11, 'The question expects the answer we cannot, so it argues that true courage does not depend on applause.'],
    ['How long can a community call itself healthy while its youngest members go hungry?', 'rhetorical-question', 11, 'The question expects the answer not at all, so it argues that hunger means the community is not healthy.'],
    ['How can we honor a hero while her work remains unfinished?', 'rhetorical-question', 11, 'The question expects the answer we cannot, so it argues that honoring a hero means finishing her work.'],
    // ---- parallelism ----
    ['The new coach teaches us to run faster, pass smarter and lose gracefully.', 'parallelism', 8, 'Run faster, pass smarter and lose gracefully are three verb phrases built in the same pattern.'],
    ['Mia enjoys painting portraits, writing poems and building tiny robots.', 'parallelism', 8, 'Painting portraits, writing poems and building tiny robots all use the same -ing pattern.'],
    ['The recipe says to chop the onions finely, stir the sauce slowly and bake the bread gently.', 'parallelism', 8, 'Each step is a verb, an object and an adverb, in the same pattern.'],
    ['During the assembly, the speaker was funny, thoughtful and brave.', 'parallelism', 8, 'Funny, thoughtful and brave are three adjectives in a matching list.'],
    ['The student council promised cleaner hallways, shorter lunch lines and fairer rules.', 'parallelism', 9, 'Each item is a comparative adjective followed by a plural noun, in the same pattern.'],
    ['He believed in working hard, thinking clearly and acting kindly.', 'parallelism', 9, 'Working hard, thinking clearly and acting kindly all use the same -ing pattern with an adverb.'],
    ['The explorers crossed rivers on rafts, deserts on camels and mountains on foot.', 'parallelism', 9, 'Each part names a place and the way it was crossed, in the same pattern.'],
    ['The poster was bold in color, simple in design and clear in purpose.', 'parallelism', 9, 'Bold in color, simple in design and clear in purpose each use an adjective followed by in and a noun.'],
    ['The new law protects renters, funds libraries and rewards volunteers.', 'parallelism', 11, 'Each part is a verb followed by a plural noun, in the same pattern.'],
    ['A good citizen reads widely, questions carefully and votes responsibly.', 'parallelism', 11, 'Each part is a verb followed by an adverb, in the same pattern.'],
    ['Her lab report was thorough in method, precise in measurement and honest in conclusion.', 'parallelism', 11, 'Each part is an adjective followed by in and a noun, in the same pattern.'],
    ['The festival offered music for the dancers, stories for the listeners and food for the hungry.', 'parallelism', 11, 'Each part is a noun followed by for and a group of people, in the same pattern.'],
    // ---- antithesis ----
    ['We can argue about the problem, or we can work together on the answer.', 'antithesis', 8, 'The matching clauses set arguing against working together.'],
    ['Winning one game takes a single night, but earning respect takes a whole season.', 'antithesis', 8, 'The balanced clauses set a single night against a whole season.'],
    ['The sprinter started the race in last place, but she finished it in first.', 'antithesis', 8, 'Last place and first place are opposites placed in matching phrases.'],
    ['Our fears are small when we share them, but they are huge when we hide them.', 'antithesis', 8, 'The balanced clauses set small against huge and share against hide.'],
    ['The bully wanted to be feared, but the leader wanted to be trusted.', 'antithesis', 9, 'Feared and trusted are opposite goals placed in matching clauses.'],
    ['The old building was built for the few, but it now serves the many.', 'antithesis', 9, 'The few and the many are opposites placed in matching clauses.'],
    ['In our group project, mistakes were quick to make but slow to repair.', 'antithesis', 9, 'Quick to make and slow to repair are opposites placed in matching phrases.'],
    ['The speaker’s voice was gentle, but her words were fierce.', 'antithesis', 9, 'Gentle and fierce are opposites placed in matching clauses.'],
    ['The tyrant promised order and delivered fear; the reformer promised little and delivered justice.', 'antithesis', 11, 'The two matching clauses set a tyrant’s empty promise against a reformer’s real result.'],
    ['The campaign was loud in its promises and silent in its results.', 'antithesis', 11, 'Loud and silent are opposites placed in matching phrases.'],
    ['Easy to praise from a distance, her courage was hard to match up close.', 'antithesis', 11, 'Easy to praise and hard to match are opposites placed in matching phrases.'],
    ['We build monuments to those we have lost, yet we neglect those we still have.', 'antithesis', 11, 'The balanced clauses set honoring the lost against neglecting the living.']
  ];

  var SETS = [
    { key: 'figurative', label: 'Figurative language' },
    { key: 'rhetoric', label: 'Rhetorical devices' }
  ];

  var BY_KEY = {};
  DEVICES.forEach(function (d) { if (!d.set) d.set = 'figurative'; BY_KEY[d.key] = d; });

  function device(key) { return Object.prototype.hasOwnProperty.call(BY_KEY, key) ? BY_KEY[key] : null; }

  /* The devices of one set ('figurative' or 'rhetoric'), in teaching order; any other value, '' or
     'all' gives every device. */
  function devices(set) {
    return DEVICES.filter(function (d) { return set === 'figurative' || set === 'rhetoric' ? d.set === set : true; });
  }

  /* ROWS as records, with ids. */
  function rows() {
    return ROWS.map(function (r, i) { return { id: 'b' + i, sentence: r[0], device: r[1], grade: r[2], why: r[3] }; });
  }

  global.FllBank = { DEVICES: DEVICES, SETS: SETS, ROWS: ROWS, device: device, devices: devices, rows: rows };
})(typeof window !== 'undefined' ? window : globalThis);
