/* Lab Group & Role Randomizer (022): role presets by kind of lab (S27, v693).
   Publishes window.LabRolePresets. A plain script; it needs nothing.

     LabRolePresets.list()   -> [{ id, label, roles: [{ name, description }] }]
     LabRolePresets.get(id)  -> one preset, or null
     LabRolePresets.roles(id)-> a fresh copy of that preset's roles, or null

   Every call hands back copies, so a page that edits the roles it was given
   (022's role list is edited in place) cannot change the preset. Each preset
   has four roles, the number of students at a typical lab bench, with names
   unique within it and a one-line description that prints on 022's table
   tents. The page asks before a preset replaces a role list. Nothing here is
   stored: the chosen roles become the roster's own `roles`, as if typed. */
(function (global) {
  'use strict';

  var PRESETS = [
    { id: 'chemistry', label: 'Chemistry', roles: [
      { name: 'Safety Officer', description: 'Check goggles and aprons, watch for spills, know where the eyewash is.' },
      { name: 'Materials Manager', description: 'Collect, hand out and return chemicals and equipment.' },
      { name: 'Measurer', description: 'Measure and pour; read the cylinder at eye level, at the bottom of the meniscus.' },
      { name: 'Recorder and Reporter', description: "Write down data and share the group's results." }
    ] },
    { id: 'biology', label: 'Biology (microscope)', roles: [
      { name: 'Microscope Operator', description: 'Carry the microscope with two hands, start on low power, and use only the fine focus on high power.' },
      { name: 'Slide Preparer', description: 'Make the wet mount: add a drop of water and the specimen, then lower the coverslip at an angle to keep out air bubbles.' },
      { name: 'Illustrator and Recorder', description: 'Draw what you see, label the parts, and write the magnification beside each drawing.' },
      { name: 'Safety and Cleanup', description: 'Report broken glass to the teacher, clean lenses only with lens paper, and leave the station clean.' }
    ] },
    { id: 'physics', label: 'Physics', roles: [
      { name: 'Builder', description: 'Set up the equipment the way the procedure shows and check it before each trial.' },
      { name: 'Measurer', description: 'Measure lengths, masses and angles carefully, and say the unit with every number.' },
      { name: 'Timer and Data Collector', description: 'Run the stopwatch or sensor and call out each result to the Recorder.' },
      { name: 'Recorder', description: 'Fill in the data table with units on every number, and note anything unusual about a trial.' }
    ] },
    { id: 'earth', label: 'Earth science', roles: [
      { name: 'Sample Collector', description: 'Gather and label the samples, and return each one to its tray at the end.' },
      { name: 'Observer and Describer', description: 'Look closely at each sample and describe its color, texture and other properties.' },
      { name: 'Recorder', description: "Write the group's observations and data in the table." },
      { name: 'Reporter', description: "Share the group's findings with the class and answer questions." }
    ] },
    { id: 'engineering', label: 'Engineering design', roles: [
      { name: 'Project Manager', description: 'Keep the group on the design steps and on time, and make sure everyone is heard.' },
      { name: 'Builder', description: "Build the prototype from the group's plan, using only the allowed materials." },
      { name: 'Tester', description: 'Run each test the same way every time and report what worked and what failed.' },
      { name: 'Recorder', description: 'Sketch each design, record the test results, and note what was changed and why.' }
    ] }
  ];

  function copy(p) {
    return { id: p.id, label: p.label, roles: p.roles.map(function (r) { return { name: r.name, description: r.description }; }) };
  }

  function get(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return copy(PRESETS[i]);
    return null;
  }

  global.LabRolePresets = {
    list: function () { return PRESETS.map(copy); },
    get: get,
    roles: function (id) { var p = get(id); return p ? p.roles : null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
