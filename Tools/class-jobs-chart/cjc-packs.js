/* cjc-packs.js — the job packs of 097 Class Jobs Chart (WG23, AI-340). Pure data; publishes
   window.CjcPacks (and module.exports for the Node suite). No DOM, no storage, no clock.

   A pack is { id, name, jobs: [{ title, slots (1-4), note (<= 120), desc (<= 300) }] }, 8 to 10 jobs each.
   `desc` is the plain steps a student follows, printed on the job card; `note` is the one-line reminder that
   already prints on the wall chart. Adding a pack goes through CjcCore.addPack(), which skips a title the
   class already lists, so "Librarian" in two packs is one job. Nothing here is stored: a pack job becomes
   an ordinary job (with its own id) the moment it is added, and the teacher edits it from there. */
(function (root) {
  'use strict';

  function J(title, slots, note, desc) { return { title: title, slots: slots, note: note, desc: desc }; }

  var PACKS = [
    { id: 'general', name: 'General', jobs: [
      J('Line leader', 1, 'Walks at the front, stops at doors.',
        'Stand at the front of the line. Walk, do not run. Stop at each corner and door until the class catches up. Keep the line quiet.'),
      J('Door holder', 1, 'Holds the door for everyone.',
        'Hold the door open until the last person has gone through. Go through last, and close the door gently.'),
      J('Paper passer', 2, 'Hands out and collects papers.',
        'Take the papers from the teacher. Give one to each person, going row by row. Collect them the same way and put them in the tray.'),
      J('Board eraser', 1, 'Cleans the board.',
        'At the end of the day, erase the board from top to bottom. Wipe the marker tray. Tell the teacher if a marker is dry.'),
      J('Supply manager', 1, 'Keeps pencils, markers and scissors in order.',
        'Check the supply bins each morning. Put pencils, markers and scissors back where they belong. Tell the teacher what is running low.'),
      J('Tech helper', 1, 'Helps with the computer and projector.',
        'Turn on the projector or computer when asked. Plug in or put away chargers and devices. Never touch a damaged cord or plug. Ask the teacher before fixing anything yourself.'),
      J('Attendance runner', 1, 'Takes the attendance note to the office.',
        'Take the attendance note to the office. Walk quietly. Come straight back to class and hand the teacher anything the office gave you.'),
      J('Librarian', 1, 'Looks after the class books.',
        'Keep the class books in order on the shelf. Put back any that are left out. Tell the teacher if a book is torn or missing.'),
      J('Plant and pet carer', 1, 'Waters the plants or feeds the class pet.',
        'Water the plants, or feed the class pet, once a day, as the teacher showed you. Do not give extra. Wash your hands afterward.'),
      J('Sanitizer', 1, 'Wipes desks and shared things.',
        'Use only the wipes the teacher gives you. Never spray or mix any cleaner. Wipe the tables and shared items like pencil cups. Throw used wipes in the trash and wash your hands afterward.')
    ] },
    { id: 'music', name: 'Music', jobs: [
      J('Folder passer', 2, 'Hands out and collects music folders.',
        'Hand each person their folder at the start. Collect them at the end and stack them in order in the box.'),
      J('Stand setter', 2, 'Sets up and puts away music stands.',
        'Set up the music stands before class, one per player. At the end, fold them and put them back in the closet.'),
      J('Chair stacker', 2, 'Sets out and stacks the chairs.',
        'Set out the chairs in rows before class. At the end, stack them neatly by the wall, no higher than the teacher says. Lift with your legs and ask for help if needed.'),
      J('Instrument checker', 1, 'Checks instruments are put away.',
        'Before everyone leaves, look at each instrument case. Make sure each instrument is in its case and the case is shut. Tell the teacher if anything is missing.'),
      J('Librarian', 1, 'Looks after the music library.',
        'Find the music for the day and give it to the teacher. Put music back in the right place at the end. Tell the teacher about any torn pages.'),
      J('Instrument wiper', 1, 'Wipes shared instruments.',
        'After class, wipe shared instruments like drums, mallets and keyboards with the wipe the teacher gives you. Do not share or clean mouthpieces; the teacher handles those. Put everything in the box. Wash your hands afterward.'),
      J('Rhythm leader', 1, 'Keeps the beat to start a piece.',
        'Watch the teacher. When asked, count the class in out loud, clearly, and keep a steady beat on the drum or your hands.'),
      J('Cleanup captain', 1, 'Checks the room is tidy.',
        'At the end of class, walk around the room. Check the floor, the chairs and the stands. Ask anyone who left something to put it away.')
    ] },
    { id: 'pe', name: 'PE', jobs: [
      J('Equipment manager', 2, 'Gets out and collects equipment.',
        'Get the equipment the teacher asks for from the storage room. Carry it safely. At the end, collect it and put it back where it belongs.'),
      J('Warm-up leader', 1, 'Leads the warm-up.',
        'Stand where everyone can see you. Lead the warm-up the teacher chose, counting out loud. Keep it safe and go at a steady pace.'),
      J('Cone setter', 1, 'Sets out and picks up cones.',
        'Place the cones where the teacher points. At the end, pick them all up, stack them and put them away.'),
      J('Ball counter', 1, 'Counts the balls out and back.',
        'Count the balls as they go out and write the number down. At the end, count them again. Tell the teacher if one is missing.'),
      J('Door and line leader', 1, 'Leads the line to and from class.',
        'Lead the line to and from the gym or field. Hold the door. Stop at each door and wait for the class to catch up.'),
      J('Scorekeeper', 1, 'Keeps the score for games.',
        'Keep the score for the game, using the board or the sheet. Say the score out loud when asked. Be fair to both teams.'),
      J('Water break timer', 1, 'Times water breaks.',
        'Start the timer when the teacher says. Tell the class when time is up. Do not start it again unless the teacher asks.'),
      J('First-aid runner', 1, 'Fetches the teacher if someone is hurt.',
        'If someone is hurt, tell the teacher at once. Do not move the person. If asked, get the first-aid kit. Never treat an injury yourself.')
    ] },
    { id: 'lab', name: 'Lab', jobs: [
      J('Materials manager', 1, 'Collects and returns lab materials.',
        'Collect the materials for your group from the supply table. Check you have everything on the list. At the end, return them clean and dry.'),
      J('Safety checker', 1, 'Checks goggles and safe behavior.',
        'Before starting, check that everyone in your group is wearing goggles and has long hair tied back. Remind your group: never taste or smell anything unless the teacher says. Tell the teacher at once about any spill or accident.'),
      J('Goggle sanitizer', 1, 'Cleans the goggles.',
        'After class, wipe each pair of goggles with the cloth the teacher gives you. Let them dry. Put them back in the cabinet.'),
      J('Data recorder', 1, 'Writes down the measurements.',
        'Write down the measurements and observations your group agrees on. Use the table in the lab sheet. Write clearly with units.'),
      J('Timekeeper', 1, 'Keeps track of the time.',
        'Watch the clock or timer for your group. Say when each step should start and finish. Tell the group when five minutes are left.'),
      J('Cleanup lead', 1, 'Makes sure the bench is cleaned.',
        'Make sure your bench is clean and dry before you leave. Check that every item is back in its place. Remind your group to wash their hands. Tell the teacher when your group is ready.'),
      J('Waste sorter', 1, 'Puts waste in the right bin.',
        'Put paper and plastic in the correct bin. Never touch broken glass, sharp things or chemicals; tell the teacher instead. Never pour liquids into the trash. Ask the teacher if you are not sure.'),
      J('Reader', 1, 'Reads the steps out loud.',
        'Read each step of the lab sheet out loud, slowly. Wait until your group has finished before reading the next step.')
    ] },
    { id: 'art', name: 'Art', jobs: [
      J('Palette and paint manager', 1, 'Hands out paint and palettes.',
        'Hand out the palettes and paint the teacher chooses. Check the lids are on tight at the end. Put paint away on its shelf.'),
      J('Brush washer', 2, 'Washes and dries the brushes.',
        'Rinse each brush in the water until the water runs clear. Reshape the tip with your fingers. Stand the brushes upright to dry.'),
      J('Paper passer', 1, 'Hands out and collects paper.',
        'Hand a sheet of paper to each person. Take care not to bend it. Collect finished work flat and put it on the shelf.'),
      J('Drying rack manager', 1, 'Puts wet work on the rack.',
        'Put each wet artwork flat on the drying rack, with names facing up. Do not stack wet work. Check the rack at the end of class.'),
      J('Table wiper', 2, 'Wipes the tables.',
        'Wipe the tables with a damp cloth when the work is cleared. Wipe the chairs if there is paint on them. Rinse and hang the cloth.'),
      J('Supply checker', 1, 'Checks the art supplies.',
        'Look at the supply shelves at the end of class. Make sure each thing is where it belongs. Tell the teacher what is running low.'),
      J('Gallery hanger', 1, 'Hangs finished work for display.',
        'Hang the finished work the teacher picked on the display board. Make sure it is straight and the names can be seen. Never stand on a chair or desk; ask the teacher for high spots. Take it down when asked.'),
      J('Smock collector', 1, 'Hands out and collects smocks.',
        'Hand out the smocks at the start. Collect them at the end and hang them on the hooks. Tell the teacher if a smock needs washing.')
    ] }
  ];

  function copyJob(j) { return { title: j.title, slots: j.slots, note: j.note, desc: j.desc }; }

  /** Every pack as { id, name, jobs } (copies, so a caller cannot change the data). */
  function list() {
    return PACKS.map(function (p) { return { id: p.id, name: p.name, jobs: p.jobs.map(copyJob) }; });
  }
  /** One pack by id, or null. */
  function get(id) {
    for (var i = 0; i < PACKS.length; i++) if (PACKS[i].id === id) return list()[i];
    return null;
  }

  var api = { list: list, get: get };
  root.CjcPacks = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
