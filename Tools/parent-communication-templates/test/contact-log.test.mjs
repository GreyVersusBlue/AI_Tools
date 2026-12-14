// contact-log.test.mjs — the pure half of _shared/contact-log.js (WG06).
//   node Tools/parent-communication-templates/test/contact-log.test.mjs
// Every name here is invented. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';
// _shared/ files are classic scripts: run it the way a page does, in a context with no window
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../../../_shared/contact-log.js', import.meta.url), 'utf8'), ctx);
const CL = ctx.ContactLog;

let passed = 0; const fails = [];
const ok = (c, l) => { if (c) passed++; else { fails.push(l); console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const mem = (init = {}) => { const m = { ...init }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; }, m }; };
const item = (name, extra = {}) => ({ key: 'pos_praise-' + CL.normKey(name), name, date: '2026-12-14', method: 'Email', reason: 'Positive news', outcome: 'Sent: X', initials: 'DM', ...extra });

eq(CL.normKey('  Ada   O\'Konkwo-Smith '), 'ada-o-konkwo-smith', 'normKey collapses to lowercase dashes');
eq(CL.METHODS.includes('Note home') && CL.REASONS.includes('Positive news'), true, 'the method and reason lists 068 uses');

const roster = ['Ada Okonkwo', 'Ben Marsh'];
let p = CL.plan([], roster, [item('ada  okonkwo'), item('Ben Marsh'), item('Zed Nobody')], { prefix: 'pct' });
eq(p.add.map(e => e.id), ['pct-2026-12-14-pos_praise-ada-okonkwo', 'pct-2026-12-14-pos_praise-ben-marsh'], 'ids are prefix-date-key');
eq(p.add[0].student, 'Ada Okonkwo', 'filed under the roster spelling');
eq(p.notOnRoster, ['Zed Nobody'], 'a name off the roster is reported, not logged');
eq(p.noRoster, false, 'noRoster false when a roster exists');

p = CL.plan([{ id: 'pct-2026-12-14-pos_praise-ada-okonkwo' }], roster, [item('Ada Okonkwo'), item('Ada Okonkwo')], { prefix: 'pct' });
eq([p.add.length, p.already], [0, 1], 'an id already logged is counted, and a repeat inside one batch is dropped');
eq(CL.plan([], [], [item('Ada Okonkwo')]).noRoster, true, 'empty roster is flagged');
eq(CL.plan([], roster, [item('Ada Okonkwo', { date: 'today' })]).add.length, 0, 'a bad date is never logged');
const odd = CL.plan([], roster, [item('Ada Okonkwo', { method: 'Carrier pigeon', reason: 'x', initials: 'ABCDEFGH', outcome: 'y'.repeat(900) })]).add[0];
eq([odd.method, odd.reason, odd.initials.length, odd.outcome.length], ['Other', 'Other', 6, 400], 'unknown method/reason fall to Other, long text is clipped');

const st = mem({ pcl_roster_v1: JSON.stringify(roster), pcl_entries_v1: JSON.stringify([{ id: 'old' }]) });
const add = CL.plan(CL.readEntries(st), CL.readRoster(st), [item('Ada Okonkwo')], { prefix: 'pct' }).add;
st.setItem('pcl_entries_v1', JSON.stringify([{ id: 'old' }, { id: 'from-another-tab' }]));
eq(CL.append(st, add), { ok: true, added: 1 }, 'append writes');
eq(JSON.parse(st.m.pcl_entries_v1).map(e => e.id), ['old', 'from-another-tab', add[0].id], 'append re-reads, so another tab\'s entry survives');
eq(CL.append(st, add), { ok: true, added: 0 }, 'a second append of the same id adds nothing');
eq(CL.readEntries(mem({ pcl_entries_v1: '{bad' })), [], 'unreadable storage reads as empty');
eq(CL.append({ getItem: () => null, setItem() { throw new Error('full'); } }, add).ok, false, 'a failing write is reported');

console.log(`\n${passed} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
