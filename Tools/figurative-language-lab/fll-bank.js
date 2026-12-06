/* Figurative Language Lab (133): the ten devices and the bank of sentences, as data.

   Publishes window.FllBank = { DEVICES, ROWS, device(key), rows() }. A plain script that needs
   nothing; fll-bank.test.mjs runs it in a vm.

   DEVICES, in teaching order: { key, name, definition, spot }. `spot` is the "how to spot it"
   clue the Name it reveal shows (and the posters of part 2 will print).

   ROWS: [sentence, device, grade, why], as the E15 spec writes them. A row's id is 'b' + its
   index in ROWS, so the list is APPEND ONLY: never reorder, delete or insert a row (hide it in
   the page instead), because a teacher's hidden list and E23 refer to rows by id. rows() gives
   them as { id, sentence, device, grade, why }.

   The content rules (E15 "Content brief"): twelve sentences per device, four per grade (6, 7,
   8); one intended device per sentence and no second device a student could defend; 8 to 25
   words; original, nothing quoted from a book, poem or song; `why` is one sentence naming the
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
    ['The school windows shone yellow in the dusk, and the scent of cut grass drifted across the empty field.', 'imagery', 8, 'The yellow windows appeal to sight and the scent of cut grass to smell.']
  ];

  var BY_KEY = {};
  DEVICES.forEach(function (d) { BY_KEY[d.key] = d; });

  function device(key) { return Object.prototype.hasOwnProperty.call(BY_KEY, key) ? BY_KEY[key] : null; }

  /* ROWS as records, with ids. */
  function rows() {
    return ROWS.map(function (r, i) { return { id: 'b' + i, sentence: r[0], device: r[1], grade: r[2], why: r[3] }; });
  }

  global.FllBank = { DEVICES: DEVICES, ROWS: ROWS, device: device, rows: rows };
})(typeof window !== 'undefined' ? window : globalThis);
