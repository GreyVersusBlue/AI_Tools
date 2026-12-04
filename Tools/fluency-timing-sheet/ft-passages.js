/* ft-passages.js — FtPassages, the built-in passages of 092 Fluency Timing
   Sheet (E25). Twelve original passages written for this tool, four for each
   of grades 6, 7 and 8, narrative and informational mixed, 150 to 250 words
   each (ft-core.test.mjs counts them with FtCore). None is taken from a
   published reading program or book. Each was read by a second model for
   correctness, kindness and grade fit before it shipped (HISTORY.md, AI-110);
   no teacher has timed a student on them yet.

     FtPassages.all()      a copy of every record, { id, grade, title, kind, text }
     FtPassages.byId(id)   one record, or null
     FtPassages.grades()   [6, 7, 8]

   An id is stable once shipped: the page saves the chosen id in its settings. */
(function (root) {
  'use strict';

  var LIST = [
    { id: 'g6-lost-dog', grade: 6, kind: 'narrative', title: 'The Dog Who Waited',
      text: 'Every afternoon at three, a scruffy brown dog sat beside the bus stop on Maple Street. ' +
        'Marcus noticed him on the first day of sixth grade, and by the second week he had named him Biscuit. ' +
        'The dog never barked or begged. He simply watched each bus pull in, studied the faces that stepped off, and then lay down again with a sigh. ' +
        'One rainy Thursday, Marcus could not stand it any longer. He knelt down and read the worn tag on the dog\'s collar. ' +
        'It said "Pepper" and listed a phone number. ' +
        'That evening, Marcus and his mom called the number. A woman answered, and her voice shook when she heard the dog\'s name. ' +
        'Pepper had belonged to her father, who used to ride that bus home from work every day. ' +
        'He had moved to a care home in the spring, and Pepper had slipped out of the yard the following week. ' +
        'The family had searched for months. ' +
        'On Saturday, the woman drove her father to Maple Street. ' +
        'When the car door opened, Pepper leaped up, spun in a circle, and pressed his whole body against the old man\'s knees. ' +
        'Nobody said anything for a long moment. ' +
        'Marcus still walks past that bus stop every afternoon. The spot by the pole is empty now, and he is glad.' },
    { id: 'g6-octopus', grade: 6, kind: 'informational', title: 'Clever Octopuses',
      text: 'The octopus may be one of the smartest animals in the ocean. ' +
        'It has no bones, so it can squeeze its soft body through any gap larger than its beak, which is the only hard part it has. ' +
        'An octopus has eight arms lined with suckers, and each sucker can both grip and taste. ' +
        'Scientists have watched octopuses solve problems in ways that surprise them. ' +
        'In aquariums, some have learned to twist the lids off jars to reach the crabs inside. ' +
        'Others have slipped out of their tanks at night, crept across the floor, and climbed into a neighboring tank for a snack. ' +
        'In the wild, one kind of octopus carries coconut shell halves along the sea floor and hides between them when danger is near. ' +
        'Octopuses are also masters of disguise. ' +
        'Special cells in their skin let them change color in less than a second. ' +
        'They can turn sandy brown to match the bottom, or flash bright patterns to warn an enemy away. ' +
        'Some can even raise small bumps on their skin so they look like rough rock or seaweed. ' +
        'Because most octopuses live only a year or two, they must learn quickly. ' +
        'That short, busy life makes their cleverness even more remarkable.' },
    { id: 'g6-garden', grade: 6, kind: 'narrative', title: 'The Rooftop Garden',
      text: 'When the city closed the empty lot behind their apartment building, Lena thought the neighborhood had lost its only patch of green. ' +
        'Then Mr. Okafor from the fourth floor knocked on her door with a question. ' +
        '"How would you like to help me grow tomatoes on the roof?" ' +
        'At first, the idea sounded silly. The roof was flat, gray, and covered in pebbles. ' +
        'But Mr. Okafor had a plan. He collected old buckets from the hardware store, and Lena drilled small holes in the bottoms so the water could drain. ' +
        'Together they carried bags of soil up six flights of stairs, resting on every landing. ' +
        'They planted tomatoes, peppers, beans, and a row of bright yellow sunflowers. ' +
        'Lena watered the garden each morning before school. ' +
        'Soon other neighbors began to climb the stairs to see what was growing. ' +
        'Mrs. Rivera brought basil seeds. The twins from the second floor painted signs for every bucket. ' +
        'By August, the roof was a jungle of leaves and vines. ' +
        'On the last weekend of summer, the whole building gathered there for dinner. ' +
        'Lena looked around at the full plates and the laughing faces, and she realized the neighborhood had not lost anything at all.' },
    { id: 'g6-bicycle', grade: 6, kind: 'informational', title: 'How the Bicycle Changed',
      text: 'The first bicycles looked very different from the ones we ride today. ' +
        'In the early 1800s, a German inventor built a wooden machine with two wheels and no pedals. ' +
        'Riders sat on it and pushed against the ground with their feet, a little like a scooter. ' +
        'Later, inventors added pedals to the front wheel. ' +
        'Because each turn of the pedals turned the wheel only once, builders made the front wheel larger and larger so the bike would go faster. ' +
        'Some front wheels grew almost as tall as a grown man. ' +
        'These high-wheel bicycles were fast, but they were also dangerous. ' +
        'A rider who hit a bump could fly over the handlebars and land on the hard road. ' +
        'In the 1880s, a new design solved the problem. ' +
        'The "safety bicycle" had two wheels of the same size and a chain that connected the pedals to the back wheel. ' +
        'Riders could sit lower and put their feet on the ground when they stopped. ' +
        'Soon after, air-filled rubber tires made the ride much smoother. ' +
        'The safety bicycle became popular almost overnight. ' +
        'For the first time, many ordinary people could travel miles on their own, cheaply and quickly. ' +
        'Nearly every bike built today still follows that same basic design.' },

    { id: 'g7-river-crossing', grade: 7, kind: 'narrative', title: 'Crossing the Creek',
      text: 'The trail map showed a footbridge over Hollow Creek, but when Priya and her older brother, Dev, reached the water, there was no bridge at all. ' +
        'A spring flood had carried it away, leaving two broken posts and a creek that was louder and wider than either of them expected. ' +
        'Dev wanted to wade across immediately. ' +
        '"It\'s barely knee-deep," he insisted, pointing at a line of rocks. ' +
        'Priya was not so sure. ' +
        'She tossed a stick into the current and watched it race downstream, spinning, until it vanished around a bend. ' +
        'She remembered her scout leader\'s warning that moving water is far stronger than it looks. ' +
        'Instead of arguing, she unfolded the map again. ' +
        'About half a mile upstream, the creek split into two narrower channels around a small island. ' +
        'It would add an hour to their hike, and Dev groaned loudly. ' +
        'Still, he followed her. ' +
        'At the island, the water was shallow and slow, and they crossed both channels easily, holding hands for balance. ' +
        'That evening, a ranger stopped by their campsite. ' +
        'He mentioned that two hikers had been swept off their feet near the old bridge that afternoon and had needed help getting out. ' +
        'Dev was quiet for a while. ' +
        'Then he handed Priya the map. "You can be the navigator tomorrow," he said.' },
    { id: 'g7-volcano', grade: 7, kind: 'informational', title: 'Islands Made of Fire',
      text: 'The Hawaiian Islands were built by volcanoes, one layer of lava at a time. ' +
        'Deep beneath the Pacific Ocean lies a hot spot, a place where melted rock rises from far inside the Earth. ' +
        'When this magma breaks through the sea floor, it cools in the cold water and hardens into rock. ' +
        'Over hundreds of thousands of years, eruption after eruption piles up until a mountain finally rises above the waves. ' +
        'The hot spot itself stays in roughly the same place, but the Pacific Plate, the huge slab of crust above it, slowly moves to the northwest. ' +
        'It travels only a few inches each year, about twice as fast as your fingernails grow. ' +
        'As the plate moves, each volcano is carried away from the hot spot, and its eruptions gradually stop. ' +
        'A new volcano then begins to form over the hot spot. ' +
        'This explains why the islands form a long chain. ' +
        'The oldest islands in the northwest have been worn down by wind, rain, and waves for millions of years. ' +
        'The youngest, the Big Island, still has active volcanoes. ' +
        'Off its southeast coast, a new underwater volcano is already growing. ' +
        'Someday, long after all of us are gone, it may become the next Hawaiian island.' },
    { id: 'g7-substitute', grade: 7, kind: 'narrative', title: 'The Substitute',
      text: 'Ms. Alvarez, the substitute, had a voice so soft that the back row had to lean forward to hear her. ' +
        'By the second day, half of Room 214 had decided she was easy to ignore. ' +
        'Jordan was not proud of it, but he was one of them. ' +
        'On Wednesday, the class was supposed to finish a worksheet on fractions. ' +
        'Instead, Ms. Alvarez set a small wooden box on her desk and waited until the room grew curious enough to fall silent. ' +
        'Inside was a collection of old coins from places Jordan had never heard of. ' +
        'She explained that she had grown up in five countries before she was twelve and that she had kept one coin from each new home. ' +
        'Then she passed the coins around and asked the class to figure out what fraction of her childhood she had spent in each place. ' +
        'Suddenly everyone was working. ' +
        'Jordan and his partner argued happily about whether four and a half years was three-eighths or three-sixteenths of her first twelve years. ' +
        'When the bell rang, nobody moved right away. ' +
        'On his way out, Jordan stopped by her desk. ' +
        '"Sorry about this week," he said quietly. ' +
        'Ms. Alvarez smiled and closed the box. ' +
        '"Tomorrow," she said, "I\'ll bring the stamps." ' +
        'Jordan found that he was already looking forward to it.' },
    { id: 'g7-sleep', grade: 7, kind: 'informational', title: 'Why Teenagers Need Sleep',
      text: 'Sleep is not wasted time. While you sleep, your brain is busy sorting the day\'s memories, storing the important ones and clearing away what it does not need. ' +
        'Your body uses the same hours to repair muscles and release the hormones that help you grow. ' +
        'Doctors recommend that teenagers get eight to ten hours of sleep each night, yet many get far less. ' +
        'Part of the reason is biology. ' +
        'During the teenage years, the body begins releasing melatonin, the hormone that makes people feel sleepy, later in the evening than it did in childhood. ' +
        'As a result, many teenagers do not feel tired until eleven o\'clock or even later, but they still have to wake up early for school. ' +
        'Screens make the problem worse. The bright light from phones and tablets can fool the brain into thinking it is still daytime. ' +
        'A tired student may find it harder to concentrate, remember new information, or stay calm when something goes wrong. ' +
        'Researchers have also found that well-rested students react faster in sports and are less likely to get sick. ' +
        'Simple habits can help. Going to bed at the same time each night, putting devices away an hour before sleep, and keeping the bedroom cool and dark all make it easier to fall asleep and stay asleep.' },

    { id: 'g8-lighthouse', grade: 8, kind: 'narrative', title: 'The Last Keeper',
      text: 'For thirty-one years, Eleanor Reyes climbed the one hundred and twelve steps of the Point Hallow lighthouse every evening at dusk. ' +
        'She trimmed the wick, polished the great glass lens, and kept watch until dawn, recording the weather in a leather logbook. ' +
        'In all that time, no ship had wrecked on the rocks below. ' +
        'Then the letter arrived. ' +
        'The government had decided to install an automatic light, and the position of keeper would no longer be necessary. ' +
        'Eleanor read the letter twice, folded it carefully, and placed it inside the logbook. ' +
        'On her final night, a storm rolled in from the west. ' +
        'Rain lashed the windows, and the wind howled around the tower like a living thing. ' +
        'Near midnight, the power failed, and the new electric beacon, installed only a week earlier, went dark. ' +
        'Eleanor did not hesitate. ' +
        'She lit the old oil lamp she had kept clean out of habit and set it in its place behind the lens. ' +
        'Through the long hours of the storm, she tended it by hand. ' +
        'At sunrise, a fishing boat chugged safely into the harbor, and its captain later told the town that the beam had guided him home. ' +
        'Eleanor wrote one last entry in her logbook: "Light kept. All well." Then she closed it for good.' },
    { id: 'g8-printing-press', grade: 8, kind: 'informational', title: 'The Machine That Spread Ideas',
      text: 'Before the middle of the fifteenth century, nearly every book in Europe was copied by hand. ' +
        'A single Bible could take a skilled scribe more than a year to complete, so books were rare, expensive, and owned mostly by churches, universities, and the wealthy. ' +
        'Around 1450, a German goldsmith named Johannes Gutenberg changed that. ' +
        'He developed a system of movable metal type, in which each letter was cast as a separate small block. ' +
        'Workers arranged the letters into lines and pages, coated them with ink, and pressed paper against them using a machine adapted from the presses used to make wine. ' +
        'Once a page was set, it could be printed hundreds of times, and the letters could later be rearranged for the next page. ' +
        'The effects were enormous. ' +
        'Within fifty years, printing shops had opened in more than two hundred European cities, and millions of books had been produced. ' +
        'As books became cheaper, more people learned to read. ' +
        'Scholars could share their discoveries quickly and check one another\'s work. ' +
        'New ideas about religion, government, and the natural world traveled farther and faster than ever before. ' +
        'Many historians consider the printing press one of the most important inventions in human history.' },
    { id: 'g8-debate', grade: 8, kind: 'narrative', title: 'Arguing the Other Side',
      text: 'When Mr. Chen announced the debate topics, Aisha felt a surge of confidence. ' +
        'The resolution was that the school should extend lunch by fifteen minutes, and she had complained about rushed lunches since September. ' +
        'Then he read the assignments, and her stomach dropped. ' +
        'She would be arguing against it. ' +
        'For two days, she sulked. ' +
        'How could anyone defend a twenty-five-minute lunch? ' +
        'Eventually, though, she started researching, mostly to prove that the other side had nothing to say. ' +
        'What she found surprised her. ' +
        'A longer lunch would mean either a longer school day or shorter classes. ' +
        'The buses, which served three schools, could not leave later without disrupting the elementary school schedule. ' +
        'She interviewed the cafeteria manager, who explained that staffing an extra fifteen minutes would cost more than the school\'s entire field trip budget. ' +
        'On debate day, Aisha presented her case clearly and calmly, and her team won the round. ' +
        'Afterward, a classmate asked whether she had changed her mind. ' +
        'Aisha thought about it carefully. ' +
        '"I still want a longer lunch," she admitted. "But now I understand why it is complicated. ' +
        'If we really want it, we need a plan that solves the bus problem, not just a louder complaint." ' +
        'Mr. Chen, who had overheard, smiled and wrote her name on the sign-up sheet for student council.' },
    { id: 'g8-coral', grade: 8, kind: 'informational', title: 'Partners on the Reef',
      text: 'A coral reef may look like a garden of colorful rocks, but it is actually built by living animals. ' +
        'Each coral is a colony of tiny creatures called polyps, many of them smaller than a pencil eraser. ' +
        'Over time, the polyps build hard skeletons of limestone beneath themselves, and those skeletons gradually form the enormous structures that shelter thousands of species of fish, crabs, and other sea life. ' +
        'Reef-building corals depend on a remarkable partnership. ' +
        'Inside their bodies live microscopic algae that use sunlight to make food through photosynthesis. ' +
        'The algae share much of that food with the coral, and in return, the coral provides the algae with shelter and nutrients. ' +
        'The algae also give many corals much of their color. ' +
        'This partnership is delicate. ' +
        'When ocean water stays too warm for too long, corals become stressed and push the algae out of their tissues. ' +
        'Without the algae, the coral turns pale white, a process known as bleaching. ' +
        'A bleached coral is not dead yet, but it is starving. ' +
        'If the water cools in time, the algae can return and the coral may recover. ' +
        'Scientists around the world are studying which corals survive heat best, hoping to help reefs endure a warming ocean.' }
  ];

  function copy(p) { return { id: p.id, grade: p.grade, title: p.title, kind: p.kind, text: p.text }; }

  root.FtPassages = {
    all: function () { return LIST.map(copy); },
    byId: function (id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return copy(LIST[i]); return null; },
    grades: function () { return [6, 7, 8]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
