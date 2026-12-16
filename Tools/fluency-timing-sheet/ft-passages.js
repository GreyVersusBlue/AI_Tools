/* ft-passages.js — FtPassages, the built-in passages of 092 Fluency Timing
   Sheet (E25). Twenty original passages written for this tool: four for each
   of grades 6, 7 and 8 (150 to 250 words each), and since WE09 (AI-386) four
   for the grades 9–10 band (grade 9) and four for the grades 11–12 band
   (grade 11), 250 to 350 words each; two narrative and two informational in
   every grade or band (ft-passages.test.mjs counts them with FtCore). A band's
   `grade` is GradeBands' band id (_shared/grade-bands.js): 9 means 9–10, 11
   means 11–12. None is taken from a published reading program or book. Each was
   read by a second model for correctness, kindness and grade fit before it
   shipped (HISTORY.md, AI-110 and AI-386); no teacher has timed a student on
   them yet. No reading level is attached to any of them.

     FtPassages.all()      a copy of every record, { id, grade, title, kind, text }
     FtPassages.byId(id)   one record, or null
     FtPassages.grades()   [6, 7, 8, 9, 11]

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
        'Scientists around the world are studying which corals survive heat best, hoping to help reefs endure a warming ocean.' },
    { id: 'g9-second-draft', grade: 9, kind: 'narrative', title: 'The Second Draft',
      text: 'Nadia got her essay back on a Friday, and the first thing she saw was not a grade. ' +
        'It was a single sentence written in green ink across the top of the page: "You are hiding behind big words." ' +
        'She read it three times on the bus, each time feeling her face grow warmer. ' +
        'She had spent an entire weekend on that essay. She had looked up synonyms for every ordinary word, replacing "use" with "utilize" and "show" with "demonstrate," because she believed that was what serious writers did. ' +
        'At home she spread the pages across the kitchen table and tried to read them as a stranger might. ' +
        'Slowly, the problem became impossible to ignore. ' +
        'Her paragraph about her grandfather, the one who had taught her to repair bicycles in his cramped garage, sounded like a report about a machine. ' +
        'Nowhere did it mention the smell of grease, or the way he hummed off-key while he worked, or the afternoon he let her ride the bike she had rebuilt herself. ' +
        'Those were the details that mattered, and she had buried them under vocabulary. ' +
        'On Sunday she started over. ' +
        'This time she wrote the way she would tell the story to a friend, and then she went back and cut every word that was only there to impress someone. ' +
        'The new draft was shorter, and for a while that worried her. ' +
        'But when she read it aloud to her little brother, he stopped fidgeting halfway through and asked whether the bike still worked. ' +
        'On Monday she handed in both versions, clipped together, with a note of her own: "I think the second one is actually me." ' +
        'Her teacher returned it the next day with two words in green ink: "It is." ' +
        'Nadia kept that page.' },
    { id: 'g9-ocean-map', grade: 9, kind: 'informational', title: 'Mapping the Ocean Floor',
      text: 'More than seventy percent of Earth\'s surface lies under the sea, yet for most of history people knew almost nothing about the shape of the ground beneath the waves. ' +
        'Early sailors measured depth by lowering a weighted rope until it touched bottom, a slow method that produced only scattered points on a chart. ' +
        'That changed in the twentieth century with echo sounding. ' +
        'A ship sends a pulse of sound toward the sea floor and times how long the echo takes to return. ' +
        'Because scientists know roughly how fast sound travels through seawater, they can calculate the depth from that time. ' +
        'In the 1950s, a geologist named Marie Tharp began plotting thousands of these depth readings collected by research ships in the Atlantic Ocean. ' +
        'Working with her colleague Bruce Heezen, she noticed something remarkable. ' +
        'A long mountain range ran down the middle of the ocean, and along its center was a deep valley, like a crack splitting the ridge in two. ' +
        'Tharp suggested that the sea floor was being pulled apart there. ' +
        'Many scientists doubted her at first, but her maps became important evidence for the theory of plate tectonics, which explains how the continents slowly move. ' +
        'Today, ships use sonar systems that sweep a wide strip of the sea floor at once, and satellites can estimate the shape of the bottom from tiny bumps in the ocean surface. ' +
        'Even so, only about a quarter of the sea floor has been mapped in fine detail. ' +
        'In some ways, we still know the surface of the Moon better than the bottom of our own oceans. ' +
        'An international project now aims to complete a detailed map of the entire sea floor, and every new survey adds another piece to the picture.' },
    { id: 'g9-ice-line', grade: 9, kind: 'narrative', title: 'Reading the Ice',
      text: 'Uncle Ray did not let Tomas set foot on the frozen lake until he had answered three questions. ' +
        'The first, which Tomas had been expecting, was simple: "How thick does the ice need to be before it will hold a person?" ' +
        'Tomas had read the answer on the sign by the boat launch, so he said four inches of clear, solid ice for a person on foot. ' +
        'The second question was harder. "How do you know how thick it is?" ' +
        'Tomas guessed that you could tell by looking, and his uncle shook his head. ' +
        'He handed Tomas a heavy steel bar with a chisel at one end and showed him how to strike the ice ahead of each step. ' +
        'Every few yards they stopped, chopped a small hole, and measured the depth with a ruler, and near the shore the ice was nearly six inches thick. ' +
        'Farther out, where a creek fed into the lake, the chisel broke through on the third blow, and the ruler showed barely two inches; Uncle Ray steered them wide and marked the spot with a branch. ' +
        'The surface above it was indistinguishable from the sound ice near the shore, white and smooth and deceptively quiet. ' +
        '"Moving water underneath keeps it thin," Uncle Ray explained. "The ice does not care what it looks like on top." ' +
        'Satisfied that the ice over the bay was uniformly thick, they retraced their tracks and set up their gear beside the first hole. ' +
        'For two hours they caught nothing, and Tomas began to suspect the whole trip was a lesson disguised as a fishing trip. ' +
        'Then his line jerked, and he pulled up a yellow perch no longer than his hand. ' +
        'He was absurdly proud of it. ' +
        'On the walk back, Uncle Ray asked his third question. "What do you do if you are not sure?" ' +
        'Tomas thought about the creek mouth, and about ice that had looked trustworthy and was not. ' +
        '"You stay off," he said. ' +
        'His uncle nodded as if that were the only answer that had ever mattered, and maybe it was.' },
    { id: 'g9-aquifer', grade: 9, kind: 'informational', title: 'The Water Beneath Our Feet',
      text: 'When people picture fresh water, they usually imagine rivers and lakes. ' +
        'Yet much of the fresh water on Earth that is not frozen in ice is hidden underground, soaked into layers of sand, gravel, and cracked rock. ' +
        'These water-bearing layers are called aquifers. ' +
        'An aquifer is not an underground lake. ' +
        'Instead, the water fills the tiny spaces between grains of sediment or the narrow cracks in stone, much as water fills a sponge. ' +
        'Rain and melting snow slowly seep down through the soil to refill it, a process called recharge. ' +
        'Depending on the rock and the depth, that journey can take days, centuries, or even thousands of years. ' +
        'People reach this water by drilling wells. ' +
        'In many rural areas, a well is the only source of drinking water for a household, and farmers in dry regions pump enormous amounts of groundwater to irrigate their crops. ' +
        'The trouble begins when water is pumped out faster than nature can replace it. ' +
        'The water level underground drops, and wells must be drilled deeper, which costs more money and energy. ' +
        'In some places, the ground itself has sunk as the emptied layers compress, cracking roads and damaging buildings. ' +
        'Near coastlines, heavy pumping can even draw salt water into an aquifer, ruining it for drinking. ' +
        'Because groundwater is out of sight, these problems often go unnoticed until they are serious. ' +
        'Communities that depend on aquifers now monitor water levels in test wells, limit how much can be pumped, and capture storm water so that it soaks back into the ground. ' +
        'Protecting what we cannot see may be one of the most important water challenges of this century.' },
    { id: 'g11-interpreter', grade: 11, kind: 'narrative', title: 'The Interpreter',
      text: 'I was eleven the first time I translated for my mother at a doctor\'s office, and I remember being more worried about my own vocabulary than about her health. ' +
        'The doctor spoke quickly, using words like "inflammation" and "prescription refill," and I converted them into the plainest Spanish I could manage, hoping neither of them would notice the gaps. ' +
        'Afterward my mother thanked me in the parking lot, but I could tell she was uneasy, as if something essential had slipped between the two languages and been lost. ' +
        'Over the following years, I became the family\'s unofficial interpreter. ' +
        'I explained letters from the bank, negotiated with a landlord about a broken heater, and sat through parent conferences where I was, absurdly, translating comments about myself. ' +
        'It made me feel capable and important, and also, at times, profoundly tired. ' +
        'What I understood only gradually was how much power that role gave me, and how carefully I needed to use it. ' +
        'An interpreter decides which words to keep and which to soften. ' +
        'When a teacher said I was "occasionally careless," I was tempted to leave out the adjective entirely. ' +
        'When a pharmacist gave a warning in a rushed voice, I learned to slow down and ask him to repeat it, even when the line behind us grew impatient. ' +
        'Accuracy, I realized, was a form of respect. ' +
        'My mother deserved to hear exactly what was said, not a version filtered through my embarrassment or my wish to protect her. ' +
        'This year she enrolled in an evening English class at the community college. ' +
        'Last week she called the dentist herself, pausing over a few words but never stopping, and I stood in the doorway pretending not to listen. ' +
        'When she hung up, she looked at me with a satisfaction I recognized, because I had felt it myself, the first time I got a hard sentence exactly right.' },
    { id: 'g11-bridges', grade: 11, kind: 'informational', title: 'When Bridges Move',
      text: 'Most people assume that a well-built bridge is perfectly rigid, but every bridge moves. ' +
        'Steel expands in summer heat and contracts in winter cold, and long spans flex slightly under traffic and wind. ' +
        'Engineers design for this motion deliberately; the danger lies in motion they fail to anticipate. ' +
        'The most famous example is the Tacoma Narrows Bridge in Washington State, which opened in July 1940. ' +
        'Its deck was unusually narrow and shallow for its length, and it rippled so noticeably in moderate wind that construction workers nicknamed it "Galloping Gertie." ' +
        'On November 7, 1940, only four months after opening, a steady wind of roughly forty miles per hour set the deck twisting violently until a section tore loose and plunged into the water below. ' +
        'No person died, although a dog trapped in an abandoned car was lost. ' +
        'The collapse is often described in textbooks as simple resonance, as if the wind had pushed the bridge at exactly its natural rhythm, the way a child pumps a swing. ' +
        'Engineers now explain it differently. ' +
        'The twisting motion of the deck changed how the air flowed around it, and that altered airflow fed even more energy into the twisting. ' +
        'This self-reinforcing process is called aeroelastic flutter. ' +
        'Six decades later, London\'s Millennium Footbridge revealed another unexpected source of motion. ' +
        'When it opened in June 2000, crowds of pedestrians made it sway from side to side. ' +
        'As the deck moved, walkers instinctively adjusted their stride to keep their balance, unintentionally falling into step and pushing it further. ' +
        'The bridge closed after two days and reopened in 2002 with dampers that absorb the motion. ' +
        'Both episodes taught engineers the same lesson: a structure must be tested not only against the loads we expect, but against the ways it might interact with the world around it.' },
    { id: 'g11-workshop', grade: 11, kind: 'narrative', title: 'Inventory',
      text: 'The workshop behind my grandfather\'s house had been closed for almost a year when my aunt asked me to help empty it. ' +
        'She handed me a clipboard and a roll of masking tape and told me to label everything worth keeping. ' +
        'Then she retreated to the house, and I understood, without needing to be told, that grief had made the task unbearable for her. ' +
        'The room smelled of sawdust and machine oil, exactly as it had when I was small enough to sit on the workbench while he planed boards into smooth, pale curls. ' +
        'At first I approached the task with the detachment of a professional appraiser. ' +
        'I counted chisels, sorted screwdrivers by size, and wrote neat lists that would have satisfied any auditor. ' +
        'But the inventory resisted every effort to keep it purely practical, because each object seemed to carry an account of the man who had owned it. ' +
        'In a coffee can of loose bolts I found a crayon drawing I had made at six, folded into a tight square. ' +
        'Taped inside a cabinet door was a handwritten chart of wood types, with notes in his cramped capital letters: "Oak, stubborn. Pine, forgiving. Walnut, worth the wait." ' +
        'Beneath the bench sat a half-finished rocking chair, its joints fitted but not yet glued. ' +
        'I stood holding that chart for a long time. ' +
        'It occurred to me that I had always thought of my grandfather as a quiet man, and that I had been wrong. ' +
        'He had simply been talking in a language I had not learned to read: in the angle of a joint, in the patience of a finish rubbed into wood over many evenings. ' +
        'By late afternoon the clipboard held four pages of meticulous lists, none of which accounted for what had mattered most. ' +
        'I carried the rocking chair into the house and asked my aunt whether anyone had ever taught her to use clamps. ' +
        'She laughed for the first time that day and said no, but that she supposed it was not too late to learn.' },
    { id: 'g11-sources', grade: 11, kind: 'informational', title: 'How Historians Weigh a Source',
      text: 'A common picture of history is a long list of settled facts waiting to be memorized. ' +
        'Historians, however, spend much of their time doing something closer to detective work, deciding how far to trust the evidence that survives from the past. ' +
        'Their raw material is the primary source: a letter, a diary, a government record, a photograph, or any other document created during the period being studied. ' +
        'A primary source can feel like a direct window into another time, but no source is neutral. ' +
        'Every document was produced by a particular person, for a particular audience, and for a particular purpose. ' +
        'A general\'s report to his superiors may exaggerate his victories and minimize his losses. ' +
        'A private diary may be more candid, yet it captures only one person\'s limited view of events. ' +
        'Even an official census reflects decisions about which people were counted and how they were described. ' +
        'To manage these limitations, historians ask a consistent set of questions. ' +
        'Who created this source, and what did that person stand to gain or lose? ' +
        'When was it written, and was the author actually present? ' +
        'Who was the intended audience? ' +
        'Then they practice corroboration, comparing several independent sources to see where accounts agree and where they diverge. ' +
        'A detail confirmed by people with opposing interests is generally more reliable than one reported by a single witness. ' +
        'Disagreement between sources is not simply a problem to be solved. ' +
        'It often reveals what different groups valued, feared, or wished others to believe. ' +
        'Silence matters as well, since the people who left few written records, often the poor or the powerless, still shaped the past. ' +
        'Learning to weigh sources in this way is useful far beyond the history classroom, in any situation where we must decide what to believe.' }
  ];

  function copy(p) { return { id: p.id, grade: p.grade, title: p.title, kind: p.kind, text: p.text }; }

  root.FtPassages = {
    all: function () { return LIST.map(copy); },
    byId: function (id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return copy(LIST[i]); return null; },
    grades: function () { return [6, 7, 8, 9, 11]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
