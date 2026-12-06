/* Reading Sorts (136): the three sorts and their bank of cards, as data.

   Publishes window.RsBank = { SORTS, ORDER, ROWS, sort(key), column(sortKey, colKey), rows(sortKey?) }.
   A plain script that needs nothing; rs-bank.test.mjs runs it in a vm.

   SORTS: { theme, pov, purpose }, each { key, name, title, ask, columns: [{ key, name, hint }] }.
   `name` is the tab's label, `title` the printed heading, `ask` the line over the cards, and a
   column's `hint` the one line the sort mat prints under its head.

   ROWS: { id, sort, grade, text, answer, why }, as the E23 spec writes a row, built from the
   [sort, grade, text, answer, why] lines of DATA below. A row's id is 'r' + its index in DATA, so
   the list is APPEND ONLY: never reorder, delete or insert a line (hide it in the page instead),
   because a teacher's hidden list refers to rows by id. rows(sortKey?) gives fresh copies.

   The content rules (E23 "Content brief"). Theme sort: 30 cards, 10 per column; a topic is one to
   three words naming a subject; a plot card tells what happens in one sentence with no lesson; a
   theme is a full sentence stating a message that applies beyond one story and names no character.
   Point of view: 32 excerpts, 8 per type, each 1 to 3 sentences; limited shows one character's
   thoughts only; omniscient shows more than one character's; second person addresses "you".
   Author's purpose: 42 passages of 2 or 3 sentences, 14 per purpose; inform is neutral and factual,
   persuade takes a side and asks the reader to act, entertain is funny or story-like; no passage
   that could honestly be two purposes. All original; facts true; no real person; school-neutral.
   "Grades spread 3/3/2" is read as the ratio 6:7:8 = 3:3:2 inside every column, rounded: 4/4/2 of
   ten, 3/3/2 of eight, 5/5/4 of fourteen (AI-221; HISTORY.md). r0, r30 and r62 are the spec's own
   three examples. Every card was written for this tool (AI-221, 2026-12-06) and sorted blind by a
   second model (HISTORY.md). */
(function (global) {
  'use strict';

  var SORTS = {
    theme: {
      key: 'theme', name: 'Topic, plot or theme', title: 'Topic, plot summary or theme',
      ask: 'Is it a topic, a plot summary or a theme?',
      columns: [
        { key: 'topic', name: 'Topic', hint: 'One to three words naming a subject.' },
        { key: 'plot', name: 'Plot summary', hint: 'What happens, in one sentence, with no lesson.' },
        { key: 'theme', name: 'Theme', hint: 'A full sentence: a message that fits many stories and names no character.' }
      ]
    },
    pov: {
      key: 'pov', name: 'Point of view', title: 'Point of view',
      ask: 'Who is telling it, and whose thoughts do we hear?',
      columns: [
        { key: 'first', name: 'First person', hint: 'The narrator is in the story: I, me, we.' },
        { key: 'second', name: 'Second person', hint: 'The narrator speaks to you, as if you are the character.' },
        { key: 'third-limited', name: 'Third person limited', hint: 'He, she or they; one character’s thoughts only.' },
        { key: 'third-omniscient', name: 'Third person omniscient', hint: 'He, she or they; more than one character’s thoughts.' }
      ]
    },
    purpose: {
      key: 'purpose', name: 'Author’s purpose', title: 'Author’s purpose',
      ask: 'Why did the author write it?',
      columns: [
        { key: 'persuade', name: 'Persuade', hint: 'Takes a side and asks the reader to act.' },
        { key: 'inform', name: 'Inform', hint: 'Gives facts plainly, without taking a side.' },
        { key: 'entertain', name: 'Entertain', hint: 'Tells a story or tries to make you laugh.' }
      ]
    }
  };
  var ORDER = ['theme', 'pov', 'purpose'];

  var DATA = [
    /* ---- theme sort: topic, plot, theme (r0 to r29) ---- */
    ['theme', 6, 'Loyal friends help you even when it costs them something.', 'theme', 'It states a message about life that fits many stories and names no character.'],
    ['theme', 6, 'Friendship', 'topic', 'One word naming a subject; it says nothing about what happens or what it means.'],
    ['theme', 6, 'Courage', 'topic', 'One word naming a subject, not a message.'],
    ['theme', 6, 'Family', 'topic', 'One word naming a subject, not an event or a lesson.'],
    ['theme', 6, 'Honesty', 'topic', 'One word naming a subject; a theme would say what the story teaches about honesty.'],
    ['theme', 7, 'Growing up', 'topic', 'Two words naming a subject, with no event and no message.'],
    ['theme', 7, 'Fear of failure', 'topic', 'Three words naming a subject; it is not a full sentence.'],
    ['theme', 7, 'Peer pressure', 'topic', 'Two words naming a subject, with no event and no message.'],
    ['theme', 7, 'Forgiveness', 'topic', 'One word naming a subject, not a message about it.'],
    ['theme', 8, 'Identity', 'topic', 'One word naming a subject; it is not a sentence and teaches nothing.'],
    ['theme', 8, 'Power and greed', 'topic', 'Three words naming a subject, not a message about it.'],
    ['theme', 6, 'A girl finds a lost puppy in the rain and searches the neighborhood until she finds its owner.', 'plot', 'It tells what one character does in one story, with no lesson.'],
    ['theme', 6, 'Two brothers build a raft and float down the creek until it sinks near the old bridge.', 'plot', 'It tells the events of one story and states no message.'],
    ['theme', 6, 'Jamal forgets his lines during the school play, and his friend whispers them from backstage.', 'plot', 'It names a character and tells what happens to him, with no lesson.'],
    ['theme', 6, 'A boy enters his homemade robot in the science fair, and it breaks on the morning of the contest.', 'plot', 'It tells the events of one story and states no message.'],
    ['theme', 7, 'After moving to a new city, Lena joins the chess club and wins her first tournament in the spring.', 'plot', 'It names a character and tells what happens, with no lesson.'],
    ['theme', 7, 'A sailor is shipwrecked on an island and signals a passing plane with a mirror.', 'plot', 'It tells the events of one story and states no message.'],
    ['theme', 7, 'Three friends sneak into an empty house on a dare and find a box of old letters in the attic.', 'plot', 'It tells what happens to particular characters, with no lesson.'],
    ['theme', 7, 'Marcus takes the blame for a window that his little sister broke.', 'plot', 'It names a character and tells what he does, without saying what it teaches.'],
    ['theme', 8, 'A young farmer refuses to sell her land to a mining company, and the company builds a fence around her fields.', 'plot', 'It tells the events of one story and states no message.'],
    ['theme', 8, 'During a long drought, a village digs a new well, and two families argue over who will control it.', 'plot', 'It tells what happens in one story, with no lesson.'],
    ['theme', 6, 'Telling the truth can be hard, but it builds trust.', 'theme', 'A full sentence with a message that fits many stories; no character is named.'],
    ['theme', 6, 'Working together can solve problems that one person cannot solve alone.', 'theme', 'A full sentence with a message about life that fits many stories.'],
    ['theme', 6, 'Being brave does not mean you are never afraid.', 'theme', 'A full sentence with a message about courage that fits many stories.'],
    ['theme', 7, 'People often discover their strength only when they are tested.', 'theme', 'A full sentence with a message about people in general, not about one story.'],
    ['theme', 7, 'Holding on to anger hurts the person who carries it most of all.', 'theme', 'A full sentence with a lesson that fits many stories; no character is named.'],
    ['theme', 7, 'Real friends accept you for who you are, not for what you have.', 'theme', 'A full sentence with a message about friendship that fits many stories.'],
    ['theme', 7, 'Mistakes can teach lessons that success never could.', 'theme', 'A full sentence with a message about life, naming no character.'],
    ['theme', 8, 'Power can change people who chase it, often for the worse.', 'theme', 'A full sentence with a message about people in general, not one story.'],
    ['theme', 8, 'Trying too hard to fit in can cost you the things that make you who you are.', 'theme', 'A full sentence with a lesson that fits many stories; no character is named.'],

    /* ---- point of view: first, second, third-limited, third-omniscient (r30 to r61) ---- */
    ['pov', 8, 'Mara held her breath as the doors slid shut, certain everyone could hear her heart. Across the elevator, Mr. Ortiz was too busy worrying about his own meeting to notice anything at all.', 'third-omniscient', 'The narrator shares the thoughts of two different characters.'],
    ['pov', 6, 'I tied my shoes twice before the race because my hands would not stop shaking. When the whistle blew, I forgot all about them.', 'first', 'The narrator is in the story and says I.'],
    ['pov', 6, 'My grandmother’s kitchen always smelled like cinnamon. I would sit on the tall stool and watch her roll the dough flat.', 'first', 'The narrator is in the story and says my and I.'],
    ['pov', 6, 'We missed the bus by thirty seconds. I watched it pull away and knew my mom was going to hear about this.', 'first', 'The narrator is in the story and says we and I.'],
    ['pov', 7, 'I had never seen snow before we moved north. The first morning, I ran outside in my socks and regretted it right away.', 'first', 'The narrator is in the story and says I.'],
    ['pov', 7, 'Nobody in my family can sing, but that never stopped us. On every car trip, we belted out the same three songs until my dad begged for quiet.', 'first', 'The narrator is in the story and says my, us and we.'],
    ['pov', 7, 'I told myself the noise in the attic was just the wind. Still, I pulled the blanket over my head and stayed there until morning.', 'first', 'The narrator is in the story and says I.'],
    ['pov', 8, 'I knew the answer, but I kept my hand down. Being right in that class was a quick way to get laughed at, and I had learned that lesson in September.', 'first', 'The narrator is in the story and says I.'],
    ['pov', 8, 'My brother and I did not speak for a whole summer after the argument. Looking back now, I cannot even remember what it was about.', 'first', 'The narrator is in the story and says I and my.'],
    ['pov', 6, 'You open the box slowly. Inside, something small and furry blinks up at you.', 'second', 'The narrator speaks to you as if you are the character.'],
    ['pov', 6, 'You hear footsteps behind you in the empty hallway. You walk faster, and so do they.', 'second', 'The narrator tells you what you hear and do, so you are the character.'],
    ['pov', 6, 'You reach the top of the hill and drop your bike in the grass. Below you, the whole town is lit up for the festival.', 'second', 'The narrator speaks to you as if you are the character.'],
    ['pov', 7, 'You have three minutes before the bell rings, and your locker will not open. You try the code again, slower this time.', 'second', 'The narrator tells you what you do, so you are the character.'],
    ['pov', 7, 'The door creaks as you push it open. You smell smoke, and you wonder who lit a fire in an empty cabin.', 'second', 'The narrator speaks to you and tells you your own thoughts.'],
    ['pov', 7, 'You stand at the end of the diving board, toes curled over the edge. Everyone below is watching you.', 'second', 'The narrator speaks to you as if you are the character.'],
    ['pov', 8, 'You promised yourself you would not cry at the airport. Then your sister turns around at the security gate and waves, and you feel your eyes sting.', 'second', 'The narrator tells you your own promise and feelings, so you are the character.'],
    ['pov', 8, 'You finally reach the front of the line, but the ticket window slams shut. You stare at the Sold Out sign and try to decide what to tell your friends.', 'second', 'The narrator speaks to you as if you are the character.'],
    ['pov', 6, 'Rosa stared at the spelling list and groaned. She was sure she would never remember how to spell “necessary.”', 'third-limited', 'The narrator says she and shares only Rosa’s thoughts.'],
    ['pov', 6, 'Ben counted the coins in his jar again. If he saved for two more weeks, he thought, he could finally buy the skateboard.', 'third-limited', 'The narrator says he and shares only Ben’s thoughts.'],
    ['pov', 6, 'The puppy chewed Ava’s new sneaker. Ava wanted to be angry, but she could not stop laughing as it wagged its tail.', 'third-limited', 'The narrator says she and shares only Ava’s feelings; the puppy is only seen.'],
    ['pov', 7, 'Dev watched his coach pace along the sideline. He wondered if he had made a mistake by asking to play goalie.', 'third-limited', 'The narrator says he and shares only Dev’s thoughts; the coach is only seen.'],
    ['pov', 7, 'Kira pressed her ear to the door. Her parents were arguing in low voices, and she hoped, more than anything, that it was not about her.', 'third-limited', 'The narrator says she and shares only Kira’s thoughts; her parents are only heard.'],
    ['pov', 7, 'Theo hated the new school uniform. The collar itched, the pants were too long, and he was certain everyone was staring at him.', 'third-limited', 'The narrator says he and shares only Theo’s thoughts.'],
    ['pov', 8, 'As the judges whispered to each other, Nadia felt her stomach drop. She was sure they had noticed the wrong note in her second song, though their faces gave nothing away.', 'third-limited', 'The narrator shares only Nadia’s thoughts; the judges’ faces give nothing away.'],
    ['pov', 8, 'Owen read the letter three times before he believed it. He had been accepted, and all he could think about was how to tell his father, who sat across the table reading the newspaper.', 'third-limited', 'The narrator shares only Owen’s thoughts; his father is only seen.'],
    ['pov', 6, 'Lily thought the cake looked perfect. Her brother thought it looked lopsided, but he decided not to say so.', 'third-omniscient', 'The narrator shares the thoughts of Lily and of her brother.'],
    ['pov', 6, 'Max hoped the teacher would not call on him. At the front of the room, Ms. Park was wondering why Max had been so quiet all week.', 'third-omniscient', 'The narrator shares the thoughts of Max and of Ms. Park.'],
    ['pov', 6, 'The cat watched the bird and dreamed of a chase. The bird, safe on a high branch, was thinking only about the worm in the grass.', 'third-omniscient', 'The narrator shares the thoughts of both the cat and the bird.'],
    ['pov', 7, 'Jonah was certain he would win the race. Two lanes over, Priya was calmly planning to pass him on the final turn.', 'third-omniscient', 'The narrator shares the thoughts of Jonah and of Priya.'],
    ['pov', 7, 'The new girl wondered whether anyone would sit with her. At the next table, Sam was trying to work up the courage to wave her over.', 'third-omniscient', 'The narrator shares the thoughts of the new girl and of Sam.'],
    ['pov', 7, 'Grandpa believed the old truck still had a few good years left. His daughter, watching it smoke in the driveway, was already planning to replace it.', 'third-omniscient', 'The narrator shares the thoughts of Grandpa and of his daughter.'],
    ['pov', 8, 'Everyone at the dinner table had a secret. Aunt Ruth was worried about money, Carlos was planning to quit his job, and little Bea was simply wishing dessert would hurry up.', 'third-omniscient', 'The narrator shares the thoughts of three different characters.'],

    /* ---- author's purpose: persuade, inform, entertain (r62 to r103) ---- */
    ['purpose', 7, 'Every student should learn to swim. Drowning is preventable, and a few lessons can save a life, so ask your school board to add swimming to the schedule today.', 'persuade', 'It takes a side and asks the reader to act.'],
    ['purpose', 6, 'Our town needs a skate park. Kids need a safe place to ride, so come to the town meeting on Tuesday and tell the council you agree.', 'persuade', 'It takes a side and asks the reader to come to the meeting.'],
    ['purpose', 6, 'Pick up your litter after lunch. A clean cafeteria is everyone’s job, so do your part today.', 'persuade', 'It tells the reader what they should do and why.'],
    ['purpose', 6, 'Adopt a pet from a shelter instead of buying one. Shelter animals need homes, and you could give one a second chance this weekend.', 'persuade', 'It takes a side and asks the reader to adopt.'],
    ['purpose', 6, 'Recess should be longer. Students focus better after they move around, so sign the petition in the front office.', 'persuade', 'It takes a side and asks the reader to sign a petition.'],
    ['purpose', 6, 'Turn off the lights when you leave a room. It saves energy and money, so start making it a habit tonight.', 'persuade', 'It gives a reason and asks the reader to change a habit.'],
    ['purpose', 7, 'The school library should stay open after school. Not everyone has a quiet place to study at home, so please email the principal and ask for later hours.', 'persuade', 'It takes a side and asks the reader to email the principal.'],
    ['purpose', 7, 'Put down your phone at dinner. Your family time matters more than any notification, so try one phone-free meal this week.', 'persuade', 'It takes a side and asks the reader to try something.'],
    ['purpose', 7, 'Plant a tree this spring. Trees cool neighborhoods and clean the air, so pick up a free seedling at the garden center on Saturday.', 'persuade', 'It gives reasons and asks the reader to act.'],
    ['purpose', 7, 'Volunteer at the food bank this month. Families in our town are counting on help, and just two hours of your time can make a difference.', 'persuade', 'It asks the reader to volunteer and gives a reason to.'],
    ['purpose', 8, 'Our city should build protected bike lanes on Main Street. Riders deserve to feel safe, so vote yes on the bike lane question in November.', 'persuade', 'It takes a side and asks the reader to vote.'],
    ['purpose', 8, 'Students should be allowed to choose one elective every semester. Choice makes learning meaningful, so join us at the school board meeting and speak up.', 'persuade', 'It takes a side and asks the reader to speak up.'],
    ['purpose', 8, 'Stop buying bottled water. Tap water costs far less and creates much less plastic waste, so carry a refillable bottle starting tomorrow.', 'persuade', 'It takes a side and asks the reader to change what they buy.'],
    ['purpose', 8, 'Our school should start a gardening club. Growing food teaches patience and teamwork, so sign up in the front office before Friday.', 'persuade', 'It takes a side and asks the reader to sign up.'],
    ['purpose', 6, 'Octopuses have three hearts. Two pump blood through the gills, and the third pumps it to the rest of the body.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 6, 'The Sahara is the largest hot desert in the world. It covers much of North Africa.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 6, 'Honeybees share information by dancing. A worker bee’s waggle dance tells other bees which way to fly to find flowers.', 'inform', 'It explains a fact and asks nothing of the reader.'],
    ['purpose', 6, 'Sound travels about four times faster through water than through air. Whales use sound to communicate across the ocean.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 6, 'A group of crows is called a murder. Crows can recognize individual human faces and remember them for years.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 7, 'An adult human skeleton has 206 bones. Babies are born with more, but some of them fuse together as the child grows.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 7, 'Lightning can heat the air around it to about 50,000 degrees Fahrenheit, several times hotter than the surface of the sun. The heated air expands so fast that it makes the sound we call thunder.', 'inform', 'It explains how something works and takes no side.'],
    ['purpose', 7, 'The Great Wall of China is not one wall but many walls built over many centuries. Different rulers added sections to guard against invasions from the north.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 7, 'Volcanoes form where melted rock, called magma, rises through cracks in Earth’s crust. When magma reaches the surface, it is called lava.', 'inform', 'It explains how something works and asks nothing of the reader.'],
    ['purpose', 7, 'Almost all penguins live in the Southern Hemisphere. The Galápagos penguin is the only kind that lives at the equator.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 8, 'Water expands when it freezes, so ice is less dense than liquid water. That is why ice floats and lakes freeze from the top down.', 'inform', 'It explains a fact of science and takes no side.'],
    ['purpose', 8, 'Mercury is the planet closest to the sun, but Venus is the hottest planet. Venus has thick clouds that trap heat and keep its surface hotter than an oven.', 'inform', 'It gives facts plainly and takes no side.'],
    ['purpose', 8, 'Most tsunamis are caused by earthquakes under the ocean floor. In deep water a tsunami may be less than a meter high, but it grows much taller as it reaches shallow water near the coast.', 'inform', 'It explains how something works and takes no side.'],
    ['purpose', 8, 'Plants make their own food through photosynthesis. They use sunlight, water and carbon dioxide, and they give off oxygen.', 'inform', 'It explains a process and asks nothing of the reader.'],
    ['purpose', 6, 'My dog thinks he is a cat. He sleeps on the windowsill, ignores everyone and knocks pencils off the desk just to watch them fall.', 'entertain', 'It is a funny picture of a pet, told to make the reader smile.'],
    ['purpose', 6, 'The cloud drifted over the town looking for a place to rain. It finally picked the one picnic where everyone had forgotten an umbrella.', 'entertain', 'It is a short, funny story about a cloud that acts like a person.'],
    ['purpose', 6, 'Grandpa says he once caught a fish so big it pulled his boat across the lake. Every time he tells the story, the fish gets bigger.', 'entertain', 'It is a funny story meant to make the reader laugh.'],
    ['purpose', 6, 'The broom was tired of sweeping. One night it slipped out the back door and went dancing under the stars.', 'entertain', 'It is a made-up story about a broom that acts like a person.'],
    ['purpose', 6, 'Our class hamster escaped on Friday. On Monday we found him asleep in the teacher’s coffee mug, looking very proud of himself.', 'entertain', 'It is a funny story meant to make the reader smile.'],
    ['purpose', 7, 'The knight rode for three days to rescue the princess. When he arrived, she had already escaped and was waiting for him with a map, asking what took so long.', 'entertain', 'It is a story with a funny surprise at the end.'],
    ['purpose', 7, 'Omar’s alarm clock had only one job, and it failed again. He woke up at noon to find his cat asleep on top of it.', 'entertain', 'It is a short, funny story.'],
    ['purpose', 7, 'Every night, the moon wrote a letter to the sun. The sun never wrote back, because the sun was always asleep at night.', 'entertain', 'It is a made-up story with a joke at the end.'],
    ['purpose', 7, 'My little sister announced she would dig a hole to the other side of the world. By dinnertime she had found two worms, a bottle cap and a strong need for a bath.', 'entertain', 'It is a funny story about a family member.'],
    ['purpose', 7, 'The robot chef tried to make pancakes for the first time. Twenty minutes later, the ceiling was covered in batter and the smoke alarm was singing.', 'entertain', 'It is a made-up story meant to make the reader laugh.'],
    ['purpose', 8, 'The old lighthouse keeper swore the ghost came out only on foggy nights. On the foggiest night of the year, it finally appeared and asked politely if he had any tea.', 'entertain', 'It is a story with a funny twist at the end.'],
    ['purpose', 8, 'The detective studied the empty cookie jar. The crumbs led straight to the couch, where the suspect, a golden retriever, was pretending to be asleep.', 'entertain', 'It is a funny story told like a mystery.'],
    ['purpose', 8, 'The two rival chefs agreed to a cook-off at noon. By one o’clock, the judges had eaten so much that they fell asleep before naming a winner.', 'entertain', 'It is a story with a funny ending.'],
    ['purpose', 8, 'When the time machine finally worked, June set the dial for the year 3000. She stepped out into a world exactly like her own, except that everyone wore socks on their hands.', 'entertain', 'It is a made-up story with a silly surprise.']
  ];

  function sort(key) { return Object.prototype.hasOwnProperty.call(SORTS, key) ? SORTS[key] : null; }
  function column(sortKey, colKey) {
    var s = sort(sortKey);
    if (!s) return null;
    for (var i = 0; i < s.columns.length; i++) if (s.columns[i].key === colKey) return s.columns[i];
    return null;
  }
  var ROWS = DATA.map(function (r, i) {
    return Object.freeze({ id: 'r' + i, sort: r[0], grade: r[1], text: r[2], answer: r[3], why: r[4] });
  });
  /* A fresh copy each call, so a page can tag its copies without touching the bank. */
  function rows(sortKey) {
    return ROWS.filter(function (r) { return !sortKey || r.sort === sortKey; })
      .map(function (r) { return Object.assign({}, r); });
  }

  global.RsBank = { SORTS: SORTS, ORDER: ORDER, ROWS: ROWS, sort: sort, column: column, rows: rows };
})(typeof window !== 'undefined' ? window : globalThis);
