/* Text Structure Toolkit (130): the five structures and the sample passages, as data.

   Publishes window.TstData = { STRUCTURES, PASSAGES, structure(key), signalRanges(text, signals),
   worksheet(opts), wordCount(text) }. A plain script that needs nothing; tst-data.test.mjs runs it in a vm.

   STRUCTURES, in teaching order: { key, name, question (what a reader asks of a text with this
   structure), definition, organizer (the name of its blank organizer), signals (the signal words
   on its poster, 8 to 12, from the E17 spec) }.

   PASSAGES: { id, structure, grade (6, 7 or 8), title, text, signals, why }. Every passage is
   original informational text written for this tool (no textbook or published anchor text),
   60 to 120 words, with one structure and no signal word of another structure's poster (the
   test checks both). `signals` are the words the reveal highlights: each is on its structure's
   poster and occurs in the text, whole words, any case. `why` is one sentence that names them
   and says what they signal. Ids are 'p' + a number and are never reused: append only.

   Thirty passages, two per structure for each of grades 6, 7 and 8. Part 1 of E17 (AI-202)
   shipped p0-p9 (a grade-6 and a grade-8 per structure); part 2 (AI-212) appended p10-p29.
   Every one was checked by a second model for fact accuracy and single-structure clarity
   (HISTORY.md). No passage carries a reading-level label: the test prints a
   Flesch-Kincaid estimate for the record only. */
(function (global) {
  'use strict';

  var STRUCTURES = [
    {
      key: 'description', name: 'Description', question: 'What is it like?',
      definition: 'The author describes a topic by listing its features, characteristics and examples.',
      organizer: 'Description web',
      signals: ['for example', 'such as', 'for instance', 'characteristics', 'including', 'looks like', 'appears', 'is made of']
    },
    {
      key: 'sequence', name: 'Sequence', question: 'In what order does it happen?',
      definition: 'The author tells events or steps in the order they happen.',
      organizer: 'Sequence chain',
      signals: ['first', 'next', 'then', 'finally', 'before', 'after', 'meanwhile', 'at last']
    },
    {
      key: 'compare-contrast', name: 'Compare and contrast', question: 'How are they alike and different?',
      definition: 'The author explains how two or more things are alike and how they are different.',
      organizer: 'Compare chart',
      signals: ['similar', 'different', 'both', 'however', 'unlike', 'on the other hand', 'in contrast', 'while', 'whereas']
    },
    {
      key: 'cause-effect', name: 'Cause and effect', question: 'Why did it happen, and what happened as a result?',
      definition: 'The author explains why something happens (the cause) and what happens because of it (the effect).',
      organizer: 'Cause and effect arrows',
      signals: ['because', 'since', 'as a result', 'therefore', 'so', 'consequently', 'due to', 'leads to']
    },
    {
      key: 'problem-solution', name: 'Problem and solution', question: 'What is the problem, and how is it solved?',
      definition: 'The author describes a problem and one or more ways to solve it.',
      organizer: 'Problem and solution boxes',
      signals: ['problem', 'issue', 'solution', 'solve', 'so that', 'one answer', 'challenge', 'to fix']
    }
  ];

  var PASSAGES = [
    { id: 'p0', structure: 'description', grade: 6, title: 'The Barn Owl',
      text: 'The barn owl is a night hunter with many special features. Its pale, heart-shaped face looks like a shallow dish that gathers sound toward its ears. Its feathers have soft, fringed edges, and it flies almost silently. Other characteristics help it hunt in the dark, such as long legs and sharp, curved talons. Its back is usually golden brown and gray, its chest is white, and its dark eyes face forward. For example, a barn owl can find a mouse moving under grass or snow just by listening.',
      signals: ['looks like', 'characteristics', 'such as', 'For example'],
      why: 'Looks like, characteristics, such as and for example point to the owl’s features and examples of them.' },
    { id: 'p1', structure: 'description', grade: 8, title: 'Granite',
      text: 'Granite is a common rock that forms deep underground when melted rock cools slowly. It is made of several minerals, including quartz, feldspar and mica. Each mineral appears as a separate grain of color: quartz looks like cloudy gray glass, feldspar is often pink or white, and mica shows up as small, shiny flakes. Its characteristics also include great hardness; for instance, a steel knife usually cannot scratch it. Granite is often used for countertops, steps and monuments.',
      signals: ['is made of', 'including', 'appears', 'looks like', 'for instance', 'characteristics'],
      why: 'Is made of, including, appears, looks like, for instance and characteristics list what granite is made of and what it is like.' },
    { id: 'p2', structure: 'sequence', grade: 6, title: 'Washing Your Hands',
      text: 'Washing your hands well takes only a few steps. First, wet your hands with clean running water. Next, turn off the tap and put on soap. Then rub your hands together until the soap makes a lather, and scrub the backs of your hands, between your fingers and under your nails for at least twenty seconds. After scrubbing, rinse your hands well under clean running water. Finally, dry them with a clean towel or let them air-dry.',
      signals: ['First', 'Next', 'Then', 'After', 'Finally'],
      why: 'First, next, then, after and finally put the steps of hand washing in order.' },
    { id: 'p3', structure: 'sequence', grade: 8, title: 'How a Bill Becomes a Law',
      text: 'An idea must pass through several stages before it becomes a federal law. First, a member of Congress introduces it as a bill in the House of Representatives or the Senate. Next, a committee studies the bill, holds hearings and may change it. The bill then goes to the full chamber, where members debate it and vote. If a majority votes yes, the bill moves to the other chamber, which repeats the process. At last, once the two chambers have passed the same version, the bill reaches the president, who may sign it into law or veto it.',
      signals: ['before', 'First', 'Next', 'then', 'At last'],
      why: 'Before, first, next, then and at last show the order of the stages a bill passes through.' },
    { id: 'p4', structure: 'compare-contrast', grade: 6, title: 'Alligators and Crocodiles',
      text: 'Alligators and crocodiles are both large reptiles that hunt in and near water. Their bodies are similar, with thick, scaly skin, strong tails and powerful jaws. However, their snouts are different. An alligator has a wide, U-shaped snout, whereas a crocodile has a narrower, V-shaped snout. Unlike an alligator, a crocodile shows some of its lower teeth when its mouth is closed. Most alligators live in fresh water, while many crocodiles can live in salt water.',
      signals: ['both', 'similar', 'However', 'different', 'whereas', 'Unlike', 'while'],
      why: 'Both and similar show how the two reptiles are alike; however, different, whereas, unlike and while show how they differ.' },
    { id: 'p5', structure: 'compare-contrast', grade: 8, title: 'Weather and Climate',
      text: 'People often mix up weather and climate, yet the two ideas are different. Weather describes conditions in the air over hours or days, like a rainy afternoon or a windy morning. Climate, in contrast, is the usual pattern of weather in a place over many years. Both rely on the same measurements, like temperature and rainfall. One cold week tells us about the weather, whereas thirty years of records tell us about the climate. Weather can change in an hour; on the other hand, a region’s climate usually changes only over decades or longer.',
      signals: ['different', 'in contrast', 'Both', 'whereas', 'on the other hand'],
      why: 'Both shows how weather and climate are alike; different, in contrast, whereas and on the other hand show how they differ.' },
    { id: 'p6', structure: 'cause-effect', grade: 6, title: 'Why Bread Rises',
      text: 'Bread dough rises because of tiny living organisms called yeast. When yeast is mixed into dough, it feeds on sugars and gives off carbon dioxide gas. The gas forms bubbles, and stretchy gluten in the dough traps them. As a result, the dough puffs up. In the oven, heat makes the bubbles grow even more, so the loaf gets a little taller. The heat also kills the yeast and firms up the dough; therefore, the loaf keeps its shape as it cools.',
      signals: ['because', 'As a result', 'so', 'therefore'],
      why: 'Because, as a result, so and therefore show what makes the dough rise and what happens because of it.' },
    { id: 'p7', structure: 'cause-effect', grade: 8, title: 'Why Earth Has Seasons',
      text: 'Earth has seasons because its axis is tilted. As Earth travels around the Sun, the axis keeps pointing in the same direction in space. Consequently, for part of the year the Northern Hemisphere leans toward the Sun. Sunlight strikes it more directly and the days are longer; as a result, that half of Earth warms up and has summer. Six months later, the same hemisphere leans away from the Sun. Due to the lower angle of sunlight and the shorter days, it cools and has winter.',
      signals: ['because', 'Consequently', 'as a result', 'Due to'],
      why: 'Because, consequently, as a result and due to connect the tilt of Earth’s axis to the seasons it causes.' },
    { id: 'p8', structure: 'problem-solution', grade: 6, title: 'A Thirsty Garden',
      text: 'Our class garden had one big problem: every summer, many plants dried up with no one at school to water them. The class met to solve it. One answer was a drip hose hooked up to a timer. The timer turns on the water early each morning so that the roots get a slow, steady drink. To fix the issue of the soil drying out in the hot sun, the class also spread a layer of mulch over the beds. Now the garden stays green all summer long.',
      signals: ['problem', 'solve', 'One answer', 'so that', 'To fix', 'issue'],
      why: 'Problem and issue name what went wrong; solve, one answer, so that and to fix tell how the class dealt with it.' },
    { id: 'p9', structure: 'problem-solution', grade: 8, title: 'Turning Down the Lights',
      text: 'Light pollution is a challenge in many towns. Bright outdoor lights shine into the night sky and hide the stars. They can also confuse wildlife: newly hatched sea turtles may crawl toward a lit road instead of the ocean. One answer is a shield that aims a streetlight down at the ground, so that light falls only where people need it. Motion sensors offer another solution by switching lights on only when someone walks by. Some beach towns solve the problem for turtles by using dim amber lights during nesting season.',
      signals: ['challenge', 'One answer', 'so that', 'solution', 'solve', 'problem'],
      why: 'Challenge and problem name the trouble; one answer, so that, solution and solve tell how towns are dealing with it.' },
    { id: 'p10', structure: 'description', grade: 6, title: 'The Sea Star',
      text: 'The sea star is an ocean animal that lives on the sea floor. Most sea stars have five arms, but some kinds have many more. For example, the sunflower sea star can have up to twenty-four. A sea star’s upper side is rough and often brightly colored, such as orange, purple or red. Its body has other unusual characteristics, including hundreds of tiny tube feet under each arm that it uses to crawl and to grip rocks. A simple eye spot at the tip of each arm senses light and dark. A sea star has no brain and no blood; seawater moves through its body instead.',
      signals: ['such as', 'characteristics', 'including', 'For example'],
      why: 'Such as, characteristics, including and for example point to the sea star’s features and examples of them.' },
    { id: 'p11', structure: 'description', grade: 7, title: 'The Saguaro Cactus',
      text: 'The saguaro is a giant cactus of the Sonoran Desert, which stretches across southern Arizona and northern Mexico. A full-grown saguaro looks like a tall green column with arms that curve upward. Other characteristics help it survive the dry heat. Its waxy skin is folded into pleats that can swell like an accordion to store water from a rainstorm. Sharp spines cover its ribs, protecting the plant and shading its skin from the sun. In late spring, a ring of creamy white flowers crowns the tip of each stem and arm. Desert birds, such as the Gila woodpecker, carve nest holes in its trunk.',
      signals: ['looks like', 'characteristics', 'such as'],
      why: 'Looks like, characteristics and such as describe what the saguaro is like and give examples.' },
    { id: 'p12', structure: 'description', grade: 7, title: 'The Honeycomb',
      text: 'A honeycomb is the wax structure inside a beehive where honeybees raise their young and store their food. It is made of wax that young worker bees produce from glands on the underside of their bodies. The comb appears as rows of six-sided cells that fit together with no gaps. Each cell has thin walls and tilts slightly upward, which helps keep honey from dripping out. The cells have several uses, including storing honey and pollen and sheltering growing young bees. When the honey in a cell is ripe, the bees seal it with a cap of wax.',
      signals: ['is made of', 'appears', 'including'],
      why: 'Is made of, appears and including tell what a honeycomb is made of, what it is like and what it holds.' },
    { id: 'p13', structure: 'description', grade: 8, title: 'The Human Heart',
      text: 'The human heart is a muscular organ about the size of a fist, found in the chest just left of center. It is made of a special kind of muscle, called cardiac muscle, that tightens and relaxes on its own about once a second. Inside, the heart has four chambers: two upper atria and two lower ventricles. Valves, such as the mitral valve, act like one-way doors that keep blood moving in a single direction. The wall of the left ventricle, the chamber that pumps blood to the whole body, is the thickest. From the outside, the heart looks like a lumpy, reddish cone wrapped in a thin, tough sac.',
      signals: ['is made of', 'such as', 'looks like'],
      why: 'Is made of, such as and looks like describe the parts of the heart and what it is like.' },
    { id: 'p14', structure: 'sequence', grade: 6, title: 'The Life of a Monarch Butterfly',
      text: 'A monarch butterfly goes through four stages in its life. First, a female lays a tiny egg on a milkweed leaf. After about four days, a small caterpillar hatches and eats its own eggshell. Next, the caterpillar feeds on milkweed and grows quickly, shedding its skin several times. Then it hangs upside down and forms a green case called a chrysalis. Inside the case, its body is completely rebuilt. At last, about ten days later, an adult butterfly breaks out, dries its wings and flies away.',
      signals: ['First', 'After', 'Next', 'Then', 'At last'],
      why: 'First, after, next, then and at last put the stages of the monarch’s life in order.' },
    { id: 'p15', structure: 'sequence', grade: 7, title: 'Making Butter in a Jar',
      text: 'You can make butter in a classroom with only a jar and some cream. First, pour cold heavy cream into a clean jar until it is about half full, and screw the lid on tight. Next, shake the jar hard. After a few minutes, the cream thickens into whipped cream and the sloshing sound stops. Keep shaking. Before long, a yellow lump of butter forms in a thin, watery liquid called buttermilk. Then pour off the buttermilk and rinse the butter in cold water. Finally, press out the extra liquid and add a pinch of salt if you like.',
      signals: ['First', 'Next', 'After', 'Before', 'Then', 'Finally'],
      why: 'First, next, after, before, then and finally give the steps of making butter in order.' },
    { id: 'p16', structure: 'sequence', grade: 7, title: 'Planting a Young Tree',
      text: 'Planting a young tree takes care, but the steps are simple. First, dig a hole two or three times as wide as the root ball and about as deep. Next, take the tree out of its pot and gently loosen any roots that circle the ball. Then set the tree in the hole with the top of the root ball level with the ground. After that, fill the hole with the soil you dug out, pressing it down lightly with your hands, and water the tree slowly and deeply. Finally, spread a ring of mulch around the base, keeping it a few inches away from the trunk.',
      signals: ['First', 'Next', 'Then', 'After', 'Finally'],
      why: 'First, next, then, after and finally put the steps of planting a tree in order.' },
    { id: 'p17', structure: 'sequence', grade: 8, title: 'How Paper Is Recycled',
      text: 'Recycling turns used paper into new paper in a series of steps. First, trucks collect paper from homes and businesses and carry it to a recycling center, where machines and workers sort it by type. Next, the paper goes into a large tank called a pulper, where it is mixed with water and chopped into a soupy mush of fibers. Then screens remove staples, tape and other bits that are not paper. Next, the pulp may be washed with soapy water to strip out ink. After cleaning, the pulp is sprayed onto a wide moving screen, where the water drains away. At last, heated rollers press and dry the fibers into a long sheet that is wound onto huge rolls.',
      signals: ['First', 'Next', 'Then', 'After', 'At last'],
      why: 'First, next, then, after and at last show the order of the steps in recycling paper.' },
    { id: 'p18', structure: 'compare-contrast', grade: 6, title: 'Bees and Wasps',
      text: 'Bees and wasps are both flying insects with stingers, and many people mix them up. They share a similar body plan: a head, a thorax, an abdomen, two pairs of wings and six legs. However, a honeybee is round and fuzzy, whereas a common wasp is smooth and narrow at the waist. Bees feed on pollen and nectar from flowers. In contrast, many wasps hunt other insects to feed their young. A honeybee usually stings only once, while a wasp can sting again and again.',
      signals: ['both', 'similar', 'However', 'whereas', 'In contrast', 'while'],
      why: 'Both and similar show how bees and wasps are alike; however, whereas, in contrast and while show how they differ.' },
    { id: 'p19', structure: 'compare-contrast', grade: 7, title: 'Plant Cells and Animal Cells',
      text: 'Plant cells and animal cells are alike in many ways. Both have a cell membrane, a nucleus and mitochondria. However, a plant cell has a stiff cell wall outside its membrane, whereas an animal cell has none. Many plant cells also contain chloroplasts, which capture sunlight to make food; animals, on the other hand, must get their food by eating. A plant cell usually has one large vacuole that stores water, while an animal cell has small vacuoles or none at all. Unlike the boxy plant cell, an animal cell is often round or uneven.',
      signals: ['Both', 'However', 'whereas', 'on the other hand', 'while', 'Unlike'],
      why: 'Both shows a likeness; however, whereas, on the other hand, while and unlike show differences.' },
    { id: 'p20', structure: 'compare-contrast', grade: 7, title: 'Sharks and Dolphins',
      text: 'Sharks and dolphins can look alike as they glide through the ocean. Both have streamlined bodies, a fin on the back and a powerful tail. Their lives, however, are very different. A shark is a fish that breathes with gills, while a dolphin is a mammal that must swim to the surface to breathe air through a blowhole. A shark’s tail fin stands up and down and sweeps from side to side; in contrast, a dolphin’s tail flukes lie flat and move up and down. Shark pups get no care from a parent. Dolphin calves, unlike shark pups, drink their mother’s milk.',
      signals: ['Both', 'however', 'different', 'while', 'in contrast', 'unlike'],
      why: 'Both shows how sharks and dolphins are alike; however, different, while, in contrast and unlike show how they differ.' },
    { id: 'p21', structure: 'compare-contrast', grade: 8, title: 'Bacteria and Viruses',
      text: 'Bacteria and viruses can both make people sick, yet they are different in almost every other way. A bacterium is a single living cell that takes in food, grows and divides on its own. A virus, in contrast, is far smaller and is not a cell at all. It is a bundle of genetic material in a protein coat, and it can copy itself only inside the cell of a host. Unlike a virus, a bacterium can live on its own almost anywhere: most kinds do people no harm, and many help us digest food. Antibiotics can kill many kinds of bacteria. However, antibiotics have no effect on viruses.',
      signals: ['both', 'different', 'in contrast', 'Unlike', 'However'],
      why: 'Both shows how bacteria and viruses are alike; different, in contrast, unlike and however show how they differ.' },
    { id: 'p22', structure: 'cause-effect', grade: 6, title: 'Why Ice Floats',
      text: 'Ice floats on water because of the way water freezes. When liquid water cools to its freezing point, its molecules lock into an open, six-sided pattern with spaces between them. As a result, ice takes up more room than the same amount of liquid water. This makes ice less dense, so it floats. Floating ice matters to living things. In winter, a layer of ice forms on top of a pond and keeps the water below it from freezing solid. Consequently, fish and frogs can survive the cold months in the liquid water underneath.',
      signals: ['because', 'As a result', 'so', 'Consequently'],
      why: 'Because, as a result, so and consequently connect the way water freezes to what happens because of it.' },
    { id: 'p23', structure: 'cause-effect', grade: 7, title: 'Why Cut Apples Turn Brown',
      text: 'A sliced apple turns brown within minutes because of a chemical reaction. Cutting the fruit breaks open its cells. Due to this damage, an enzyme inside the cells mixes with oxygen from the air. The enzyme changes natural chemicals in the apple into brown substances, so the cut surface darkens. Lemon juice slows the browning since its acid makes the enzyme work much more slowly. Cold also slows the reaction; therefore, apple slices kept in a refrigerator stay fresh-looking longer.',
      signals: ['because', 'Due to', 'so', 'since', 'therefore'],
      why: 'Because, due to, so, since and therefore explain what makes a cut apple brown and what slows it down.' },
    { id: 'p24', structure: 'cause-effect', grade: 7, title: 'What Makes a Tsunami',
      text: 'A tsunami is a series of huge ocean waves, and most tsunamis start with an earthquake under the sea. When a large section of the sea floor suddenly lifts or drops, it shoves the whole column of water above it. As a result, waves spread out in every direction. In deep water they are low and fast. As the waves reach shallow water near a coast, they slow down and pile up into tall walls of water. Because of their great size and force, tsunamis can flood land far from the shore. Therefore, many coastal towns post signs that point people to higher ground.',
      signals: ['As a result', 'Because', 'Therefore'],
      why: 'As a result, because and therefore connect an undersea earthquake to the waves it makes and what they do.' },
    { id: 'p25', structure: 'cause-effect', grade: 8, title: 'Why the Sky Is Blue',
      text: 'The sky is blue because of the way sunlight travels through the air. Sunlight is a mix of every color. When it enters the atmosphere, it strikes tiny gas molecules, mostly nitrogen and oxygen. These molecules scatter blue light, which has short waves, far more strongly than red light, which has long ones. As a result, blue light bounces across the whole sky and reaches our eyes from every direction. At sunset, sunlight must pass through much more air to reach us. Consequently, most of the blue is scattered out along the way. That long trip leads to orange and red evening skies.',
      signals: ['because', 'As a result', 'Consequently', 'leads to'],
      why: 'Because, as a result, consequently and leads to link scattered sunlight to the sky’s colors.' },
    { id: 'p26', structure: 'problem-solution', grade: 6, title: 'The Crowded Bike Rack',
      text: 'Our school had a problem with bikes. The one bike rack by the front door held only ten bikes, and its low bars let bikes tip over. On sunny days students left the extra bikes leaning against the wall, where they blocked the path. The student council took on the challenge. One answer was a second rack, which the parent group paid for and placed near the gym. To fix the issue of bikes falling over, the council replaced the old rack’s low bars with stands that hold each bike upright. Now every bike has a place, and the path stays clear.',
      signals: ['problem', 'challenge', 'One answer', 'To fix', 'issue'],
      why: 'Problem, challenge and issue name what went wrong; one answer and to fix tell how the council dealt with it.' },
    { id: 'p27', structure: 'problem-solution', grade: 7, title: 'Fewer Mosquitoes',
      text: 'Mosquitoes can be more than a nuisance: some of them carry diseases. The problem starts with standing water, where female mosquitoes lay their eggs. One answer is simple: once a week, empty buckets, flowerpot saucers, old tires and birdbaths where water collects. A pond or a rain barrel is a bigger challenge. To fix it, people can cover a rain barrel with fine screen so that mosquitoes cannot reach the water, or stock a pond with small fish that eat the young mosquitoes. Insect repellent and long sleeves offer one more solution for people who spend time outdoors.',
      signals: ['problem', 'One answer', 'challenge', 'To fix', 'so that', 'solution'],
      why: 'Problem and challenge name the trouble; one answer, to fix, so that and solution tell how people can deal with it.' },
    { id: 'p28', structure: 'problem-solution', grade: 7, title: 'Icy Roads',
      text: 'Icy roads are a serious winter problem. A thin, nearly invisible layer of ice can make cars slide out of control. Road crews have several ways to solve it. One answer is salt. Spread on a road, salt mixes with water and lowers its freezing point, which keeps ice from forming at temperatures a little below freezing. In very cold weather, salt works poorly, and crews spread sand instead, which does not melt ice but gives tires something to grip. Another solution is to spray salty water on roads ahead of a storm so that ice cannot stick to the pavement.',
      signals: ['problem', 'solve', 'One answer', 'solution', 'so that'],
      why: 'Problem names the trouble; solve, one answer, solution and so that tell how road crews deal with it.' },
    { id: 'p29', structure: 'problem-solution', grade: 8, title: 'Cleaning Up an Oil Spill',
      text: 'An oil spill at sea is a serious challenge. Oil floats and spreads into a thin layer that can coat the feathers of seabirds and the fur of sea otters, leaving them unable to stay warm. Responders attack the problem in several ways. One answer is a boom, a long floating barrier that surrounds the slick so that the oil cannot spread farther. Boats called skimmers scoop oil off the surface into storage tanks. Near the shore, workers lay down pads that soak up oil like sponges. No single solution removes all of it, and the issue is worse in rough seas, where waves can push oil over the booms.',
      signals: ['challenge', 'problem', 'One answer', 'so that', 'solution', 'issue'],
      why: 'Challenge, problem and issue name the trouble; one answer, so that and solution tell how responders deal with it.' }
  ];

  function structure(key) {
    for (var i = 0; i < STRUCTURES.length; i++) if (STRUCTURES[i].key === key) return STRUCTURES[i];
    return null;
  }

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* Every whole-word, any-case occurrence of each phrase in `signals`, longest phrase first and
     never overlapping ("so that" is one signal, not "so" and then "that"). Returns
     [{ start, end, signal }] sorted by start; `signal` is the entry of `signals` it matched.
     The page highlights exactly these ranges, and the test uses the same function. */
  function signalRanges(text, signals) {
    var list = (signals || []).slice().sort(function (a, b) { return b.length - a.length; });
    var taken = [], out = [];
    list.forEach(function (sig) {
      var re = new RegExp('(^|[^A-Za-z’\'])(' + escapeRe(sig).replace(/ /g, '\\s+') + ')(?=$|[^A-Za-z’\'])', 'gi');
      var m;
      while ((m = re.exec(text))) {
        var start = m.index + m[1].length, end = start + m[2].length;
        var clash = taken.some(function (r) { return start < r[1] && end > r[0]; });
        if (!clash) { taken.push([start, end]); out.push({ start: start, end: end, signal: sig }); }
        re.lastIndex = end;
      }
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }

  /* The passages for a worksheet, picked without chance at print time: the same options always
     give the same list. opts = { structures: [keys] (empty or absent = all five), grade: 6/7/8 or
     '' (all), count, seed (a whole number; "New mix" on the page changes it) }. The passages that
     match are grouped by structure, each group put in an order the seed decides, and taken one
     group at a time, round the groups, until `count` (so a five-passage sheet of all five
     structures has one of each); the list is then put in an order the seed decides, so the
     structures never come in teaching order by rule. Returns the passage objects. */
  function rng(seed) {   /* mulberry32 */
    var a = (seed >>> 0) || 0x9e3779b9;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mix(list, rand) {
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }
  function worksheet(opts) {
    opts = opts || {};
    var keys = opts.structures && opts.structures.length ? opts.structures : STRUCTURES.map(function (s) { return s.key; });
    var g = opts.grade ? Number(opts.grade) : 0;
    var count = Math.max(0, Math.floor(Number(opts.count) || 0));
    var rand = rng(Math.floor(Number(opts.seed) || 0));
    var groups = keys.map(function (k) {
      return mix(PASSAGES.filter(function (p) { return p.structure === k && (!g || p.grade === g); }), rand);
    });
    var out = [];
    for (var round = 0; out.length < count; round++) {
      var took = false;
      for (var i = 0; i < groups.length && out.length < count; i++) {
        if (round < groups[i].length) { out.push(groups[i][round]); took = true; }
      }
      if (!took) break;
    }
    return mix(out, rand);
  }

  function wordCount(text) { return (String(text).match(/[A-Za-z0-9’'-]+/g) || []).length; }

  global.TstData = { STRUCTURES: STRUCTURES, PASSAGES: PASSAGES, structure: structure, signalRanges: signalRanges, worksheet: worksheet, wordCount: wordCount };
})(typeof window !== 'undefined' ? window : globalThis);
