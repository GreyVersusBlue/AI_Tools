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

eq(CL.normKey('  Ada   Okonkwo '), 'ada-okonkwo', 'normKey collapses to lowercase dashes');
ok(/^ada-o-konkwo-smith~[a-z0-9]+$/.test(CL.normKey("  Ada   O'Konkwo-Smith ")), 'a name with punctuation keeps its readable slug and adds a hash');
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

/* ── AI-347: non-Latin and accented names, and the empty key ── */
const eight = ['李明', '王芳', 'Иван Петров', 'Мария Иванова', 'José Ruiz', 'Jose Ruiz', 'Ann-Marie Lee', 'Ann Marie Lee'];
const keys = eight.map(n => CL.normKey(n));
eq(new Set(keys).size, 8, 'the 8-name roster gives 8 distinct keys: ' + keys.join(' | '));
ok(keys.every(k => k && k !== '-'), 'no key is empty');
p = CL.plan([], eight, eight.map(n => item(n)), { prefix: 'pct' });
eq([p.add.length, p.already, p.repeated.length], [8, 0, 0], 'eight students, eight entries');
eq(new Set(p.add.map(e => e.id)).size, 8, 'eight distinct ids');
eq(p.add.map(e => e.student), eight, 'each filed under its own spelling');
p = CL.plan(p.add, eight, eight.map(n => item(n)), { prefix: 'pct' });
eq([p.add.length, p.already], [0, 8], 'pressed again: all eight already logged');
eq(p.alreadyNames, eight, 'and the batch names every student it skipped');
p = CL.plan([], ['李明', 'Ada'], [item('李明'), item('李明'), item('Ada')], { prefix: 'pct' });
eq([p.add.length, p.repeated], [2, ['李明']], 'a name that came twice is logged once and named');
p = CL.plan(CL.plan([], ['李明', '王芳', 'Ada'], [item('李明')], { prefix: 'pct' }).add, ['李明', '王芳', 'Ada'], [item('李明'), item('王芳'), item('Ada')], { prefix: 'pct' });
eq([p.add.map(e => e.student), p.alreadyNames], [['王芳', 'Ada'], ['李明']], 'one already logged does not hide the others');
for (const odd of ['???', '  ', '---', '😀', "O'Brien", 'a.b', '李明', '\u0041\u030a ngström', '\u00c5 ngström']) ok(CL.normKey(odd) !== '', 'never an empty key for ' + JSON.stringify(odd));
eq(CL.normKey('Ångström'), CL.normKey('A\u030angström'), 'NFC and NFD spellings of one name share a key');
eq(CL.normKey('Ångström') !== CL.normKey('Angstrom'), true, 'accents are not folded away');
eq(CL.plan([], ['Ångström'], [item('A\u030angström')], { prefix: 'pct' }).add.length, 1, 'an NFD name finds its NFC roster entry');
/* ids earlier versions wrote still dedupe (plain Latin names keep their slug) */
for (const [n, old] of [['Ada Okonkwo', 'ada-okonkwo'], ['  Ben   Marsh ', 'ben-marsh'], ['Cy Diaz', 'cy-diaz'], ['Zoe 2nd', 'zoe-2nd']]) eq(CL.normKey(n), old, 'unchanged key for ' + n);
p = CL.plan([{ id: 'pct-2026-12-14-pos_praise-ada-okonkwo' }], ['Ada Okonkwo'], [item('Ada Okonkwo')], { prefix: 'pct' });
eq([p.add.length, p.already], [0, 1], 'an id written before this change still counts as logged');

console.log(`\n${passed} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
