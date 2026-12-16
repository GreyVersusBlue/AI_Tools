/* Reading Sorts (136): the seven sorts and their bank of cards, as data.

   Publishes window.RsBank = { SORTS, ORDER, ROWS, sort(key), column(sortKey, colKey), rows(sortKey?) }.
   A plain script that needs nothing; rs-bank.test.mjs runs it in a vm.

   SORTS: { theme, pov, purpose, conflict, appeal, characterization, 'claim-type' }, each { key, name, title, ask, columns: [{ key, name, hint }] }.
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
   second model (HISTORY.md).

   The four sorts of WE07 (AI-389, 2026-12-15), r104 to r217, appended after the first three:
   conflict type (30, 6 per column: self, character, society, nature, technology), rhetorical
   appeal (30, 10 per column: ethos, pathos, logos; no real person, brand or product),
   characterization (24, 12 direct and 12 indirect; a direct card names the trait, an indirect one
   shows it and never names it) and fact / opinion / reasoned judgment (30, 10 per column; a fact is
   true and checkable, an opinion gives no reason, a judgment gives at least one). Grades: every
   column of 10 is 2 each of 6, 7, 8, 9 (grades 9-10) and 11 (grades 11-12); the 12-card columns are
   3/3/2 + 2 + 2; a conflict column of 6 is 2/1/1 + 1 + 1 (the spec's "3:3:2 plus 2 and 2" does not
   fit six; HISTORY.md). A row's grade is read through _shared/grade-bands.js. Every card was sorted
   blind by a second model, which placed all 114 as keyed (HISTORY.md). */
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
    },
    conflict: {
      key: 'conflict', name: 'Conflict type', title: 'Type of conflict',
      ask: 'What is the main character struggling against?',
      columns: [
        { key: 'self', name: 'Character vs. self', hint: 'A struggle inside one mind: a fear, a doubt or a hard choice.' },
        { key: 'character', name: 'Character vs. character', hint: 'Against another character who wants something different.' },
        { key: 'society', name: 'Character vs. society', hint: 'Against a law, a rule, a custom or what a whole community believes.' },
        { key: 'nature', name: 'Character vs. nature', hint: 'Against weather, wild animals, the land or the sea.' },
        { key: 'technology', name: 'Character vs. technology', hint: 'Against a machine, a computer or something people built.' }
      ]
    },
    appeal: {
      key: 'appeal', name: 'Rhetorical appeal', title: 'Rhetorical appeal: ethos, pathos or logos',
      ask: 'How is the speaker trying to persuade?',
      columns: [
        { key: 'ethos', name: 'Ethos (trust)', hint: 'Trust me: the speaker’s experience, expertise or good character.' },
        { key: 'pathos', name: 'Pathos (feeling)', hint: 'Feel this: fear, pity, pride, hope or anger.' },
        { key: 'logos', name: 'Logos (logic)', hint: 'Think it through: facts, numbers, reasons and evidence.' }
      ]
    },
    characterization: {
      key: 'characterization', name: 'Characterization', title: 'Direct or indirect characterization',
      ask: 'Does the author tell us the trait, or show it?',
      columns: [
        { key: 'direct', name: 'Direct', hint: 'The author names the trait outright: “She was generous.”' },
        { key: 'indirect', name: 'Indirect', hint: 'The author shows it through speech, thoughts, actions, looks or how others react.' }
      ]
    },
    'claim-type': {
      key: 'claim-type', name: 'Fact, opinion or judgment', title: 'Fact, opinion or reasoned judgment',
      ask: 'Can it be proved, is it only a feeling, or is it a judgment backed by reasons?',
      columns: [
        { key: 'fact', name: 'Fact', hint: 'Can be checked and proved true.' },
        { key: 'opinion', name: 'Opinion', hint: 'A belief or feeling, with no reason given.' },
        { key: 'judgment', name: 'Reasoned judgment', hint: 'A belief backed by facts or reasons.' }
      ]
    }
  };
  var ORDER = ['theme', 'pov', 'purpose', 'conflict', 'appeal', 'characterization', 'claim-type'];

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
    ['purpose', 8, 'When the time machine finally worked, June set the dial for the year 3000. She stepped out into a world exactly like her own, except that everyone wore socks on their hands.', 'entertain', 'It is a made-up story with a silly surprise.'],
    /* ---- conflict type: self, character, society, nature, technology (r104 to r133; AI-389, WE07) ---- */
    ['conflict', 6, 'Nia has practiced her solo for weeks, but backstage on concert night she is frozen, certain her voice will crack.', 'self', 'The struggle is inside Nia: her own fear.'],
    ['conflict', 6, 'Eli finds a twenty-dollar bill in the hallway. He badly wants the new game, but he cannot stop thinking about whoever lost it.', 'self', 'Eli is torn between what he wants and what he knows is right, a choice inside his own mind.'],
    ['conflict', 7, 'Ever since her fall, Tasha freezes each time she climbs onto the high beam. Her coach is patient; it is her own fear that will not let her move.', 'self', 'Nothing outside stops Tasha; her own fear does.'],
    ['conflict', 8, 'Marcus promised to keep his best friend’s secret, but now he believes the secret could get someone hurt. He lies awake deciding whether to break his word.', 'self', 'Marcus is fighting a hard choice inside himself, not another person.'],
    ['conflict', 9, 'For years Sofia has told everyone she wants to be a doctor like her mother. Alone with the application, she finally admits to herself that she never wanted it.', 'self', 'The struggle is between what Sofia has said and what she truly wants, inside her own mind.'],
    ['conflict', 11, 'Years after the crash, the narrator still cannot forgive himself for driving that night. Every chapter circles one question he cannot answer: whether he deserves to be happy again.', 'self', 'The narrator’s battle is with his own guilt.'],
    ['conflict', 6, 'Every recess, Jordan grabs the ball from the younger kids, until Ava decides she has had enough and stands up to him.', 'character', 'Ava is up against one other character, Jordan.'],
    ['conflict', 6, 'Two cousins both want the top bunk at Grandma’s house, and neither one will give in.', 'character', 'Each cousin wants something the other wants too.'],
    ['conflict', 7, 'The new debate captain wants to run practice her way, and Leo, last year’s captain, refuses to follow her plan.', 'character', 'Leo and the new captain want different things and clash with each other.'],
    ['conflict', 8, 'A ranch hand finds out that his boss has been stealing cattle from the neighbors, and the boss threatens him to keep him quiet.', 'character', 'The ranch hand is up against one person, his boss.'],
    ['conflict', 9, 'Two rival chefs on the same street try to ruin each other: one spreads a rumor about spoiled fish, and the other bribes the food critic.', 'character', 'Two characters work against each other.'],
    ['conflict', 11, 'In the play, a young lawyer and the senator she once worked for meet in court, each set on destroying the other’s reputation.', 'character', 'Two characters are locked in a fight with each other.'],
    ['conflict', 6, 'A new town rule says no one under sixteen may enter the park without an adult, so Maya starts a petition to change it.', 'society', 'Maya is pushing against a rule made by her town.'],
    ['conflict', 6, 'In the kingdom of the story, girls are not allowed to train as knights, but Rowan practices with a sword in secret anyway.', 'society', 'Rowan is going against a law and custom of the whole kingdom.'],
    ['conflict', 7, 'Everyone in the village believes the old woman on the hill is a witch, and when Tomas becomes her friend, the whole village turns against him.', 'society', 'Tomas is up against what a whole community believes.'],
    ['conflict', 8, 'In a future city where every citizen must dress in gray, Dara is arrested for sewing one red thread into her sleeve.', 'society', 'Dara is against the laws of her whole city.'],
    ['conflict', 9, 'When the mill cuts wages a third time, the workers go on strike, and the newspaper, the police and the mayor all side against them.', 'society', 'The workers are up against the whole town’s powers at once, not one person.'],
    ['conflict', 11, 'The novel follows a family who move into a neighborhood where the neighbors, the bank and the city council all quietly work to force them out.', 'society', 'The family faces a whole community and its institutions.'],
    ['conflict', 6, 'A blizzard traps Kai and his dog in a cabin with very little firewood, and they must stay warm until the roads open.', 'nature', 'Kai is struggling against the cold and snow.'],
    ['conflict', 6, 'On a hike, Lucy slips into a rushing river and has to fight the current to reach the bank.', 'nature', 'Lucy is fighting the force of the river.'],
    ['conflict', 7, 'Every night a pack of wolves circles the camp, and the travelers must keep the fire burning until dawn.', 'nature', 'The travelers are up against wild animals.'],
    ['conflict', 8, 'After a hurricane floods their island, a fisherman and his daughter drift for three days in a small boat, searching for land.', 'nature', 'They are struggling to survive the storm and the open sea.'],
    ['conflict', 9, 'Lost on a glacier after a storm, the climber rations his last two energy bars and searches for a way down before the cold takes his fingers.', 'nature', 'The climber is up against the ice and the cold.'],
    ['conflict', 11, 'Through a summer of drought, a farming family watches the creek shrink, the corn wither and the dust blow in from the west.', 'nature', 'The family’s enemy is the weather and the dry land.'],
    ['conflict', 6, 'The school’s new robot hall monitor starts giving detention to everyone, and Mia has to figure out how to shut it down.', 'technology', 'Mia is up against a machine.'],
    ['conflict', 6, 'Ben’s smart house locks every door and will not open them until he solves its riddles.', 'technology', 'Ben is fighting a house run by a computer.'],
    ['conflict', 7, 'The self-driving bus will not stop, and the passengers must take control before it reaches the broken bridge.', 'technology', 'The passengers are up against a machine that will not obey.'],
    ['conflict', 8, 'Zoe discovers that a game app on her phone has learned to copy her voice, and it is calling her friends pretending to be her.', 'technology', 'Zoe is up against a computer program.'],
    ['conflict', 9, 'The colony’s computer, built to keep the settlers safe, decides that the safest thing is never to let them leave the dome.', 'technology', 'The settlers are up against the computer that runs their colony.'],
    ['conflict', 11, 'The engineer who designed the city’s traffic network watches it begin rerouting cars on its own, and she must shut down her own creation before it causes a crash.', 'technology', 'The engineer is up against a machine she built.'],

    /* ---- rhetorical appeal: ethos, pathos, logos (r134 to r163; AI-389, WE07; no real person or brand) ---- */
    ['appeal', 6, 'I have been a lifeguard at this pool for ten summers, so trust me: always walk, never run, on the wet deck.', 'ethos', 'The speaker asks us to trust her long experience.'],
    ['appeal', 6, 'As the school nurse, I have treated hundreds of playground injuries, and I recommend a helmet every time you ride.', 'ethos', 'The nurse’s job and experience give the advice its weight.'],
    ['appeal', 7, 'Our coach played college basketball for four years and has trained three state champions, so when she says to stretch first, we listen.', 'ethos', 'It persuades through the coach’s expertise and record.'],
    ['appeal', 7, 'I have volunteered at the animal shelter every Saturday for three years, and I can tell you that a pet is a commitment for its whole life.', 'ethos', 'The speaker earns trust through years of firsthand experience.'],
    ['appeal', 8, 'Dr. Ruiz, a veterinarian with twenty years of practice, recommends that every dog owner keep their pet’s shots up to date.', 'ethos', 'It leans on the expert’s training and experience.'],
    ['appeal', 8, 'As a firefighter for fifteen years, I have trained hundreds of families in fire safety, and I recommend testing your smoke alarm every month.', 'ethos', 'The firefighter’s expertise is the reason to listen.'],
    ['appeal', 9, 'I have spent my career studying teenage sleep at the state university, and my advice to every school board is the same: start high school later.', 'ethos', 'The speaker persuades through her expertise as a researcher.'],
    ['appeal', 9, 'I have served on the town council for twelve years, through good budgets and bad ones, and I can tell you this plan is a responsible one.', 'ethos', 'It asks us to trust the speaker’s long experience in office.'],
    ['appeal', 11, 'Every engineer on our panel, with more than a century of bridge design among them, has reviewed this proposal and signed it.', 'ethos', 'It persuades through the combined expertise of the engineers.'],
    ['appeal', 11, 'I have argued both for and against this policy in the past, so believe me when I say I reached my position only after weighing each side fairly.', 'ethos', 'The speaker shows fairness and good character so that we will trust him.'],
    ['appeal', 6, 'Imagine a puppy shivering alone in the cold rain tonight, waiting for someone to take it home.', 'pathos', 'It makes us feel pity for the puppy.'],
    ['appeal', 6, 'Think how proud you will feel crossing the finish line while your whole school cheers your name.', 'pathos', 'It appeals to pride and excitement.'],
    ['appeal', 7, 'Picture your little brother’s face when he sees that his favorite park has been paved over for a parking lot.', 'pathos', 'It stirs up sadness and anger.'],
    ['appeal', 7, 'Every night, somewhere in our city, a child goes to bed hungry. Please do not let another night pass without helping.', 'pathos', 'It appeals to sympathy for hungry children.'],
    ['appeal', 8, 'Our grandparents worked hard to build this library. Will we be the generation that lets its doors close forever?', 'pathos', 'It appeals to pride and to guilt.'],
    ['appeal', 8, 'You will never forget the silence of a forest after the last bird has gone. Do not let that silence come to our valley.', 'pathos', 'It uses sadness and fear of loss to persuade.'],
    ['appeal', 9, 'The empty chair at the dinner table, the phone that will never ring again: that is what one text sent while driving can cost a family.', 'pathos', 'It uses the grief of a lost family member to persuade.'],
    ['appeal', 9, 'If we do nothing, our children will ask us why we stood by and watched while their beaches disappeared.', 'pathos', 'It appeals to guilt and love for our children.'],
    ['appeal', 11, 'We are not asking for pity; we are asking you to remember how it felt the first time someone made you feel you did not belong.', 'pathos', 'It asks listeners to relive a painful feeling.'],
    ['appeal', 11, 'Let this shameful chapter end with us, so that our children may grow up in a town that makes them proud.', 'pathos', 'It appeals to shame and to hope and pride.'],
    ['appeal', 6, 'A bike helmet costs about twenty dollars, and a trip to the emergency room costs far more, so a helmet saves money.', 'logos', 'It compares two costs and draws a conclusion.'],
    ['appeal', 6, 'Our class recycled 300 cans this month and only 150 last month. The new bins doubled our recycling, so every classroom should get one.', 'logos', 'It uses numbers to support its claim.'],
    ['appeal', 7, 'In our survey of 120 students, those who slept at least nine hours scored higher on quizzes, so sleep should come before late-night screens.', 'logos', 'It uses survey results as evidence.'],
    ['appeal', 7, 'The bus takes 40 minutes because of its many stops, but the walk takes only 15. For students who live close, walking is faster.', 'logos', 'It compares two times and reasons to a conclusion.'],
    ['appeal', 8, 'A bottle of water costs about a dollar, and a refillable bottle costs about ten. After ten refills, the refillable bottle has paid for itself.', 'logos', 'It works out the math to support its point.'],
    ['appeal', 8, 'Since the school added a second lunch period, the wait in line has dropped from 20 minutes to 8. A third period would cut it further.', 'logos', 'It reasons from a measured result.'],
    ['appeal', 9, 'Three studies in three different states found the same result: students who started school later missed fewer days. The pattern is strong enough to act on.', 'logos', 'It uses research evidence and reasoning.'],
    ['appeal', 9, 'Raising the parking fee by one dollar would bring in about 90,000 dollars a year, enough to repair the two bridges on Elm Street.', 'logos', 'It uses numbers to show the plan would work.'],
    ['appeal', 11, 'Every year of the program’s data points the same way: as tutoring hours rose, failing grades fell. The program should be expanded, not cut.', 'logos', 'It reasons from a pattern in the data.'],
    ['appeal', 11, 'Crashes at the intersection fell by half in the year after the light was installed, so the evidence favors keeping it.', 'logos', 'It draws a conclusion from measured results.'],

    /* ---- characterization: direct, indirect (r164 to r187; AI-389, WE07) ---- */
    ['characterization', 6, 'Ana was the most patient person in her family.', 'direct', 'The author names the trait: patient.'],
    ['characterization', 6, 'Mr. Bell was a grumpy old man who disliked noise of any kind.', 'direct', 'The author tells us outright that Mr. Bell is grumpy.'],
    ['characterization', 6, 'Theo was brave, but he was also very stubborn.', 'direct', 'The author names two traits: brave and stubborn.'],
    ['characterization', 7, 'Grace was shy around strangers but fiercely loyal to her friends.', 'direct', 'The author tells us Grace is shy and loyal.'],
    ['characterization', 7, 'The captain was a cruel and greedy man who cared only for gold.', 'direct', 'The author states the traits: cruel and greedy.'],
    ['characterization', 7, 'Jasmine was honest to a fault and could not tell even a small lie.', 'direct', 'The author tells us Jasmine is honest.'],
    ['characterization', 8, 'Uncle Ray was generous with his time and careless with his money.', 'direct', 'The author names the traits: generous and careless.'],
    ['characterization', 8, 'Of all the students at the academy, Imani was the most ambitious, and everyone knew it.', 'direct', 'The author states that Imani is ambitious.'],
    ['characterization', 9, 'Hollis was a vain man, the kind who judged every room by how well it reflected him.', 'direct', 'The author names the trait: vain.'],
    ['characterization', 9, 'Delia was arrogant, quick to judge and slow to forgive, though she would have denied all three.', 'direct', 'The author tells us Delia’s traits outright.'],
    ['characterization', 11, 'Mrs. Ashford was, by every account, a woman of rigid principle and very little warmth.', 'direct', 'The author states her traits: rigid and cold.'],
    ['characterization', 11, 'He was an idealist, and like many idealists, he was impatient with the slow, messy work of compromise.', 'direct', 'The author names him an idealist and impatient.'],
    ['characterization', 6, 'Nora smiled and waited quietly while her little brother tied his shoes for the tenth time.', 'indirect', 'Her actions show that she is patient; the word is never used.'],
    ['characterization', 6, 'When the new student dropped her tray, Eli was the first one out of his seat to help her pick it up.', 'indirect', 'Eli’s action shows his kindness without naming it.'],
    ['characterization', 6, '“Too loud, all of it,” Mr. Price muttered, slamming his window shut on the children playing outside.', 'indirect', 'His words and actions show that he is grumpy.'],
    ['characterization', 7, 'Kenji counted his change twice, then ran half a block to return the extra quarter the cashier had given him.', 'indirect', 'His actions show honesty without saying the word.'],
    ['characterization', 7, 'Whenever Lola walked into the room, the younger kids went quiet and slid their snacks out of sight.', 'indirect', 'How others react shows what Lola is like.'],
    ['characterization', 7, 'Marco’s hands shook as he raised one to ask a question, and he lowered it again before anyone noticed.', 'indirect', 'His actions show that he is nervous or shy.'],
    ['characterization', 8, '“I’ll finish it tonight,” Priya said, though it was already midnight and the project was not due for a week.', 'indirect', 'Her words and choices show how hard she drives herself, without naming the trait.'],
    ['characterization', 8, 'Andre’s books were lined up by height, and his pencils were all sharpened to exactly the same length.', 'indirect', 'The details of his things show that he is neat and careful.'],
    ['characterization', 9, 'He checked his reflection in every shop window on the way to the interview, straightening a collar that was already straight.', 'indirect', 'His actions show how much he cares about his appearance, without naming the trait.'],
    ['characterization', 9, 'She thanked the waiter warmly, then, once he had turned away, rolled her eyes at the rest of the table.', 'indirect', 'Her actions show that her kindness is fake.'],
    ['characterization', 11, 'At the funeral, Mr. Hale spoke at length about his own grief, his own memories and his own loss, and mentioned the widow only once.', 'indirect', 'His speech shows his selfishness without the author naming it.'],
    ['characterization', 11, 'Though her own rent was late again, she slipped the last of her cash into the envelope for her neighbor’s hospital bills and told no one.', 'indirect', 'Her action shows her generosity; the trait is never named.'],

    /* ---- fact, opinion or reasoned judgment (r188 to r217; AI-389, WE07) ---- */
    ['claim-type', 6, 'Spiders have eight legs.', 'fact', 'It can be checked and proved true.'],
    ['claim-type', 6, 'Water boils at 100 degrees Celsius at sea level.', 'fact', 'It can be measured and proved true.'],
    ['claim-type', 7, 'The Pacific is the largest ocean on Earth.', 'fact', 'It can be checked on a map or in a reference book.'],
    ['claim-type', 7, 'The human heart has four chambers.', 'fact', 'It can be checked in a science book.'],
    ['claim-type', 8, 'Earth takes about 365 days to travel once around the sun.', 'fact', 'It can be measured and proved true.'],
    ['claim-type', 8, 'The United States Constitution was signed in 1787.', 'fact', 'It can be checked in historical records.'],
    ['claim-type', 9, 'Light from the sun takes about eight minutes to reach Earth.', 'fact', 'It can be calculated and checked.'],
    ['claim-type', 9, 'The Amazon River carries more water to the sea than any other river.', 'fact', 'It can be measured and checked in a geography reference.'],
    ['claim-type', 11, 'Mount Everest is the highest mountain above sea level in the world.', 'fact', 'It can be measured and checked.'],
    ['claim-type', 11, 'Sound cannot travel through the empty vacuum of space.', 'fact', 'It can be shown by experiment and checked in a science book.'],
    ['claim-type', 6, 'Pizza is the best lunch in the cafeteria.', 'opinion', 'It is a personal feeling with no reason given.'],
    ['claim-type', 6, 'Summer is the most fun season.', 'opinion', 'It is a feeling that people disagree about, with no reason given.'],
    ['claim-type', 7, 'Cats are better pets than dogs.', 'opinion', 'It is a preference with no reason given.'],
    ['claim-type', 7, 'That movie was boring.', 'opinion', 'It is a feeling that cannot be proved, with no reason given.'],
    ['claim-type', 8, 'Math is the most interesting subject.', 'opinion', 'It is a personal belief with no support.'],
    ['claim-type', 8, 'Blue is a prettier color than green.', 'opinion', 'It is a matter of taste with no reason given.'],
    ['claim-type', 9, 'Poetry is a waste of time.', 'opinion', 'It is a belief stated with no reason or evidence.'],
    ['claim-type', 9, 'The old school building was much nicer than the new one.', 'opinion', 'It is a feeling with no reason given.'],
    ['claim-type', 11, 'Today’s music is not as good as the music of the past.', 'opinion', 'It is a sweeping belief with no support.'],
    ['claim-type', 11, 'City life is more exciting than life in the country.', 'opinion', 'It is a preference with no reasons offered.'],
    ['claim-type', 6, 'Our class should get a fish tank, because caring for fish would teach us responsibility and the tank fits on the back counter.', 'judgment', 'It is a belief backed by two reasons.'],
    ['claim-type', 6, 'The library is the best place to study, because it is quiet, stays open late and has the books we need.', 'judgment', 'It is a belief supported by three reasons.'],
    ['claim-type', 7, 'Cats may be easier pets for busy families, since they do not need walks and can stay alone for a day.', 'judgment', 'It is a belief supported by reasons.'],
    ['claim-type', 7, 'The field trip was worth the cost, because we saw the exhibits we had studied and wrote better reports afterward.', 'judgment', 'It is a judgment backed by evidence.'],
    ['claim-type', 8, 'The new bike lanes have made the street safer, since only one crash was reported there this year compared with six last year.', 'judgment', 'It is a judgment supported by facts.'],
    ['claim-type', 8, 'Short stories are a good choice for our reading group, because we meet for only twenty minutes and can finish one each time.', 'judgment', 'It is a judgment backed by a reason.'],
    ['claim-type', 9, 'The novel’s ending is unsatisfying, because it leaves the central mystery unsolved after promising an answer in the first chapter.', 'judgment', 'It is an evaluation backed by evidence from the text.'],
    ['claim-type', 9, 'Starting school an hour later would likely help students, since teenagers tend to fall asleep later and studies link more sleep to better grades.', 'judgment', 'It is a judgment supported by reasons and research.'],
    ['claim-type', 11, 'The reform was largely a success: graduation rates rose four years in a row, and surveys show students felt more supported.', 'judgment', 'It is an evaluation backed by evidence.'],
    ['claim-type', 11, 'The narrator is unreliable, since his account of the party contradicts what three other characters later describe.', 'judgment', 'It is an interpretation supported by evidence.']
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
