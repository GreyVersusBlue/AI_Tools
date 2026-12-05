// lab-roles.test.mjs — pure tests for 022's role presets (lgrr-presets.js) and
// multi-day rotation (lgrr-rotate.js), S27.
//
//   node Tools/lab-group-role-randomizer/test/lab-roles.test.mjs   (or: npm run test:lab-roles)
//
// Both files are classic scripts that publish a global, so they run here in a
// vm context beside _shared/grouping.js, as the grouping suite does. What this
// holds:
//   1. A group of four with four roles, dealt on day 1 and rotated three times,
//      gives each student four different roles over the four days, for every
//      one of 300 seeds.
//   2. A group of three with four roles, rotated over three days, never gives a
//      student the same role twice (300 seeds).
//   3. A rotation keeps the members, their order, the station and "Keep this
//      group"; a kept role stays; an extra student past the roles is a Team
//      Member (null).
//   4. The schedule's day N is exactly what N-1 rotations with the same seeds
//      give, so the printed schedule and the button agree; it is capped at 6.
//   5. Every preset has four roles with unique names and non-empty
//      descriptions, and what the module hands out is a copy.
//   6. A copy of lgrr-rotate.js that forgets to carry the memory from one day
//      to the next must fail check 1 (a check that cannot fail is not one).
// Every name is invented. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const GROUPING = read('_shared/grouping.js');
const ROTATE = read('Tools/lab-group-role-randomizer/lgrr-rotate.js');
const PRESETS = read('Tools/lab-group-role-randomizer/lgrr-presets.js');

function load(rotateSrc = ROTATE) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(GROUPING, ctx);
  vm.runInContext(rotateSrc, ctx);
  vm.runInContext(PRESETS, ctx);
  return { G: ctx.window.Grouping, R: ctx.window.LabRotation, P: ctx.window.LabRolePresets };
}

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const J = x => JSON.stringify(x);

const ROLES4 = ['Safety Officer', 'Materials Manager', 'Measurer', 'Recorder and Reporter'];

/** Day 1 is dealt from an empty memory, then `days - 1` rotations. Returns
    each student's roles, day by day. */
function run(R, G, names, roles, days, seed) {
  let mem = G.history.empty();
  const d1 = R.deal(mem, names, roles, { seed: seed + ':d1' });
  mem = d1.memory;
  let groups = [{ station: { name: 'Bench 1', equipment: '' }, members: names.map(n => ({ name: n, role: d1.assignment[n] })) }];
  const held = Object.fromEntries(names.map(n => [n, [d1.assignment[n]]]));
  for (let d = 2; d <= days; d++) {
    const r = R.nextDay(groups, roles, mem, { seed: seed + ':day' + d });
    groups = r.groups; mem = r.memory;
    groups[0].members.forEach(m => held[m.name].push(m.role));
  }
  return held;
}

function checkFourDays(R, G) {
  const names = ['Ada Quill', 'Bram Holt', 'Cyd Marsh', 'Dov Penn'];
  for (let s = 0; s < 300; s++) {
    const held = run(R, G, names, ROLES4, 4, 'four' + s);
    for (const n of names) {
      if (new Set(held[n]).size !== 4 || held[n].some(r => !r)) return `seed four${s}: ${n} held ${J(held[n])}`;
    }
  }
  return null;
}

/* ── 1 and 2 ─────────────────────────────────────────────────────────────── */
{
  const { G, R } = load();
  const bad = checkFourDays(R, G);
  ok(bad === null, '1: four students, four roles, four days: four different roles each' + (bad ? ' — ' + bad : ''));

  const names = ['Eko Brandt', 'Fia Lomax', 'Gil Okoro'];
  let bad3 = null;
  for (let s = 0; s < 300 && !bad3; s++) {
    const held = run(R, G, names, ROLES4, 3, 'three' + s);
    for (const n of names) if (new Set(held[n]).size !== 3 || held[n].some(r => !r)) bad3 = `seed three${s}: ${n} held ${J(held[n])}`;
  }
  ok(bad3 === null, '2: three students, four roles, three days: no repeats' + (bad3 ? ' — ' + bad3 : ''));
}

/* ── 3: what a rotation keeps ────────────────────────────────────────────── */
{
  const { G, R } = load();
  const roles = ['Builder', 'Measurer', 'Recorder'];
  const groups = [
    { station: { name: 'Ramp A', equipment: 'ramp, cart' }, locked: true, members: [
      { name: 'Hal Ives', role: 'Builder' }, { name: 'Ina Juno', role: 'Measurer' }, { name: 'Jem Kay', role: 'Recorder' }, { name: 'Kit Lund', role: null }] },
    { station: null, members: [
      { name: 'Lia Moss', role: 'Builder', keep: true }, { name: 'Max Nye', role: 'Measurer' }, { name: 'Noa Orr', role: 'Recorder' }] }
  ];
  let mem = G.history.empty();
  const r = R.nextDay(groups, roles, mem, { seed: 'keep' });
  ok(J(r.groups.map(g => g.members.map(m => m.name))) === J(groups.map(g => g.members.map(m => m.name))), '3: members and their order stay');
  ok(J(r.groups[0].station) === J(groups[0].station) && r.groups[1].station === null, '3: stations stay');
  ok(r.groups[0].locked === true && !('locked' in r.groups[1]), '3: "Keep this group" stays, and is not added');
  ok(r.groups[1].members[0].role === 'Builder' && r.groups[1].members[0].keep === true, '3: a kept role stays kept');
  const g0 = r.groups[0].members.map(m => m.role);
  ok(g0.filter(x => x === null).length === 1 && new Set(g0.filter(Boolean)).size === 3, '3: four students, three roles: three distinct roles and one Team Member');
  const g1 = r.groups[1].members.map(m => m.role);
  ok(new Set(g1).size === 3 && g1.every(Boolean), '3: roles stay distinct within a group');
  ok(J(groups[0].members[0]) === J({ name: 'Hal Ives', role: 'Builder' }), '3: the groups passed in are not changed');
  const r2 = R.nextDay(groups, ['Builder', 'Timer'], mem, { seed: 'k2' });
  ok(r2.groups[1].members[0].role === 'Builder' && r2.groups[1].members[0].keep === true, '3: a kept role still listed stays, with fewer roles too');
  const r3 = R.nextDay(groups, ['Timer', 'Recorder'], mem, { seed: 'k3' });
  ok(!('keep' in r3.groups[1].members[0]), '3: a kept role no longer listed is let go');
}

/* ── 4: the schedule is the rotation ─────────────────────────────────────── */
{
  const { G, R } = load();
  const names = ['Ola Pratt', 'Pim Quade', 'Rae Sato', 'Sol Tamm', 'Tia Uhl', 'Udo Vale', 'Vi West', 'Wes Yoon'];
  let mem = G.history.empty();
  const groups = [names.slice(0, 4), names.slice(4)].map(ms => {
    const d = R.deal(mem, ms, ROLES4, { seed: 'sch' + ms[0] });
    mem = d.memory;
    return { station: null, members: ms.map(n => ({ name: n, role: d.assignment[n] })) };
  });
  const seedFor = day => 'lgrr:Test:day' + day;
  const plan = R.schedule(groups, ROLES4, mem, { days: 4, firstDay: 1, seedFor });
  ok(plan.length === 4 && J(plan.map(p => p.day)) === J([1, 2, 3, 4]), '4: four days, numbered 1 to 4');
  ok(plan[0].groups === groups, '4: day 1 is the groups on screen');
  let gs = groups, m2 = mem, same = true;
  for (let d = 2; d <= 4; d++) {
    const r = R.nextDay(gs, ROLES4, m2, { seed: seedFor(d) });
    gs = r.groups; m2 = r.memory;
    if (J(gs) !== J(plan[d - 1].groups)) same = false;
  }
  ok(same, '4: each day of the schedule is the rotation the button gives that day');
  ok(J(R.schedule(groups, ROLES4, mem, { days: 4, firstDay: 1, seedFor })) === J(plan), '4: the same schedule twice');
  ok(R.schedule(groups, ROLES4, mem, { days: 9, firstDay: 1, seedFor }).length === 6, '4: at most six days');
  const from3 = R.schedule(groups, ROLES4, mem, { days: 2, firstDay: 3, seedFor });
  ok(J(from3.map(p => p.day)) === J([3, 4]), '4: a schedule from day 3 is numbered from 3');
  const noRepeat = names.every((n, i) => {
    const gi = i < 4 ? 0 : 1, mi = i % 4;
    return new Set(plan.map(p => p.groups[gi].members[mi].role)).size === 4;
  });
  ok(noRepeat, '4: over the schedule nobody repeats a role');
}

/* ── 5: presets ──────────────────────────────────────────────────────────── */
{
  const { P } = load();
  const list = P.list();
  ok(J(list.map(p => p.id)) === J(['chemistry', 'biology', 'physics', 'earth', 'engineering']), '5: the five presets, in order');
  list.forEach(p => {
    ok(p.roles.length === 4, `5: ${p.id} has four roles`);
    ok(new Set(p.roles.map(r => r.name)).size === 4, `5: ${p.id}'s role names are unique`);
    ok(p.roles.every(r => r.name.trim() && r.description.trim()), `5: ${p.id}'s roles all have a name and a description`);
    ok(typeof p.label === 'string' && p.label.trim(), `5: ${p.id} has a label`);
  });
  const a = P.roles('chemistry');
  a[0].name = 'Changed';
  ok(P.roles('chemistry')[0].name === 'Safety Officer', '5: the roles handed out are a copy');
  ok(P.get('nope') === null && P.roles('nope') === null, '5: an unknown id is null');
}

/* ── 6: the check can fail ───────────────────────────────────────────────── */
{
  const THREAD = 'mem = r.memory;\n      return r.group;';
  const broken = ROTATE.replace(THREAD, 'return r.group;');
  ok(broken !== ROTATE, '6: the mutant applies');
  const { G, R } = load(broken);
  ok(checkFourDays(R, G) !== null, '6: a rotation that forgets the memory between days fails check 1');
}

console.log(`lab-roles: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
