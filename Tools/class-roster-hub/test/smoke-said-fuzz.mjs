// smoke-said-fuzz.mjs: random chains through 006 in two windows and the ten tools that follow its answer (AI-513), all of it on the real pages.
//
//   node Tools/class-roster-hub/test/smoke-said-fuzz.mjs   (npm run test:said-fuzz; port 11951)     SEEDS=400 FIRST=1 ONLY=001,123 TRACE=1 for more
//   BEFORE=1   what 006 writes down of an answer is taken off again after every press: the same chains, with a question in every tool, as before v1126
//
// In 006: a name mended, a name typed over by another child, a name given back (to its child, or to another one), two at once, names exchanged,
// namesakes in the class and in the other one, added, taken off, archived and restored, moved, a class copied, a class archived and restored, and
// the second window with something typed while the first one saves. In the tools: records made, a class loaded, now or much later, the page
// opened again, another class with a namesake typed over the list, the questions answered as it is, or left ('Not now', Cancel).
// In the Name Picker (PICKER=0 leaves it out; OLDPICKER=1: a page of before v1127, which tells 006's records nothing): somebody off or on, another child on
// under any name, also exactly the one that was just taken off, a class typed anew with such a name in it, a class deleted and made again.
//
// THE LEDGER knows children (numbers), not names: whose name was meant at each press, and who earned each record. It has no rule of the code, and nothing of
// what 006 wrote down. After every step of a tool each record has to be there, and one that stands under a name on the list has to be that child's.
// The Name Picker gives a name its id by the name alone. Where it gave a child's very name to another one, a tool that has that name sees no change at all, on
// v1125 as now: such a record STAYS, and is not judged any more. One that MOVES to another name is judged, always: for that the teacher has to be asked.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { hands } from './_hub-hands.mjs';
import { rng, POOL } from './_hub-ledger.mjs';
import { picker } from './_picker-hands.mjs';
import { teacher } from '../../missing-work-tracker/test/_teacher.mjs';
import { open as openNames, TOOLS as NAMES } from '../../roster/test/_names.mjs';
import { open as openGroups, TOOLS as GROUPS } from '../../grouping/test/_group-hands.mjs';
const PORT = 11951, BASE = `http://127.0.0.1:${PORT}`, SEEDS = +(process.env.SEEDS || 14), FIRST = +(process.env.FIRST || 1), TRACE = !!process.env.TRACE, BEFORE = !!process.env.BEFORE;
const ALL = (process.env.ONLY || '001,008,013,033,002,022,027,123,124,068').split(',');
const server = await serve(PORT), browser = await launch(), st = { chains: 0, loads: 0, hub: 0, tools: 0, followed: 0, ticked: 0, other: 0, lost: 0, failed: 0 }, by = {}, errs = [];
const first = await prepPage(browser, BASE, { width: 1280, height: 900 }), ctx = first.context();
const watch = p => { p.on('pageerror', e => errs.push(p.url().split('/').pop() + ': ' + String(e.message))); return p; };
const H = [await hands(watch(first), BASE), await hands(watch(await ctx.newPage()), BASE)], K = picker(watch(await ctx.newPage()), BASE), PICKER = process.env.PICKER !== '0'; K.old = !!process.env.OLDPICKER;
const key = s => s.replace(/\s+/g, ' ').trim().toLowerCase();

/* ---- the tools: load(class) -> the questions [{ from, to }] or null; reply(yes | null); record(name, token); where() -> [[token, name, on the list]] ---- */
const tools = {};
async function tool(t) {
  if (tools[t]) return tools[t];
  const p = watch(await ctx.newPage()), D = (f, ...a) => p.evaluate(([f, a]) => window.D[f](...a), [f, a]), X = tools[t] = { t, page: p };
  const soon = () => p.evaluate(() => new Promise(r => setTimeout(() => setTimeout(r, 0), 0)));
  /* its hands are put in once: each time more they would answer each other's questions */
  let in_ = false; const again = async (open, file) => { if (in_) { await p.goto(BASE + '/Tools/' + file, { waitUntil: 'load' }); await settle(p, 60); } else { in_ = true; await open(p, BASE, t); } };
  /* 'Tom Ek → Tom B. Ek (2 passes)', 'Tom Ek, on the roster again as tom ek (2 passes)' */
  const line = s => { const x = s.replace(/ \((?!earlier)[^]*$/, ''), a = x.split(' → '); if (a.length === 2) return { from: a[0], to: a[1] }; const m = /^(.*?), (?:on the roster again|also on the new list|now the one of .*?|a new entry on the roster|typed again)(?: as (.*))?$/.exec(x); if (!m) throw new Error('a line that is not understood: ' + s); return { from: m[1], to: m[2] || m[1].replace(/ \(earlier( \d+)?\)$/, '') }; };
  if ('001,008,013,033'.includes(t)) {
    Object.assign(X, {
      open: () => again(openNames, NAMES[t].file),
      load: async c => { await D('load', c); await soon(); const q = await D('asked'); return q && q.pairs.map(line); },
      type: async l => { await D('type', l); await settle(p, 20); const q = await D('asked'); return q && q.pairs.map(line); },
      reply: async yes => { if (yes) for (const [i, y] of yes.entries()) if (y) await D('tick', i); await D('answer', yes ? 'keep' : 'cancel'); await soon(); },
      record: async (n, k) => { await D('record', n, 'm' + k); return [[k, n]]; },
      where: () => p.evaluate(() => { const s = window.D.sets()[window.D.now()], on = window.D.list(s); return Object.entries(window.D.marks(s)).map(([m, l]) => [+m.replace(/\D/g, ''), l[0], on.includes(l[0]), l.length]); }),
      left: async () => !!(await D('asked'))
    });
  } else if ('002,022,027'.includes(t)) {
    const roles = async () => { const s = await D('section'); return Object.entries((t === '002' ? s.roleHistory : s.history) || {}).flatMap(([n, h]) => (t === '002' ? Object.keys(h.counts) : h).map(r => [+r.slice(1), n])); };
    const on = () => D('lines').then(l => l.map(x => x.replace(/,\s*[1-5]$/, '').trim()).filter(Boolean));
    Object.assign(X, {
      open: async () => { await again(openGroups, GROUPS[t].file); await D('add', 'S1'); },
      load: async c => { await D('load', c); await settle(p, 20); await soon(); return (await D('asked')) && (await D('section')).nameAsk.map(x => ({ from: x.from, to: x.to })); },
      reply: async yes => { if (yes) for (const [i, y] of yes.entries()) if (y) await D('tick', i); await D('answer', yes ? 'keep' : 'cancel'); await soon(); },
      /* everybody gets a role with a name of its own; and one of them something that is always asked about: a pair, a discussion mark */
      record: async (n, k) => { const l = await on(); await D('group', l.map((_, i) => 'r' + (k * 100 + i))); await settle(p, 10); if (t === '027') await D('mark', n); else await D('pair', n, l.find(x => x !== n)); const got = (await roles()).filter(x => Math.floor(x[0] / 100) === k); if (got.length !== l.length) throw new Error('not everybody got a role'); return got; },
      where: async () => { const l = await on(); return (await roles()).map(x => [...x, l.includes(x[1]), 1]); }
    });
  } else {
    const T = await teacher(browser, BASE, { page: p }); T.answer = 'hold';
    const asked = async () => { const l = await p.$$eval('#leaveAsk[open] label:not(.la-all)', x => x.map(e => e.textContent)); return (await p.$('#leaveAsk[open]')) ? l.map(line) : null; };
    const reply = async yes => { const b = await p.$$('#leaveAsk label:not(.la-all) input'); if (yes) for (const [i, y] of yes.entries()) if (y) await b[i].check(); await p.click('#leaveAsk [data-answer="' + (yes ? 'keep' : 'cancel') + '"]'); await settle(p, 20); };
    const days = new Map();
    if (t === '123') Object.assign(X, {
      open: async () => { days.clear(); await T.go('123-attendance-lunch-count.html'); },
      /* 123 has each class as it is called in 006 */
      load: async c => { X.cls = c; if (!(await T.read('alc_v1') || { sections: {} }).sections[c]) { await T.add123(c); return null; } await T.sync123(c); return asked(); }, reply,
      record: async (n, k) => { const { day } = await import('../../missing-work-tracker/test/_teacher.mjs'); days.set(day(k), k); await T.mark123(X.cls, n, k); return [[k, n]]; },
      where: async () => Object.entries(((await T.read('alc_v1')) || { sections: {} }).sections).flatMap(([c, s]) => Object.entries(s.days).flatMap(([d, x]) => Object.keys(x.a).map(id => { const y = s.students.find(z => z.id === id); return [days.get(d), y ? y.name : '?', !!y && !y.kept, 1, c]; }))), many: true
    });
    else if (t === '124') Object.assign(X, {
      open: async () => { await T.go('124-missing-work-tracker.html'); await T.add124('S1'); },
      load: async c => { await T.use124('S1', c); return asked(); }, reply, type: async l => { await T.type124('S1', l); return asked(); },
      record: async (n, k) => { await T.mark124('S1', n, 'Essay ' + k); return [[k, n]]; },
      where: async () => { const s = (await T.read('mwt_v1')).sections.S1; return s.assignments.flatMap(a => Object.keys(s.cells[a.id] || {}).map(id => { const y = s.students.find(z => z.id === id); return [+a.title.slice(6), y ? y.name : '?', !!y && !y.kept, 1]; })); }
    });
    else Object.assign(X, {
      open: () => T.go('068-parent-contact-log.html'),
      load: async c => { await T.load068(c); const l = await p.$$eval('#leftNote li', x => x.map(e => e.textContent)); return l.length ? l.map(s => { const m = /^(.+?) is now (.+?) on the roster\./.exec(s); return { from: m[1], to: m[2], note: /nothing is moved/.test(s) }; }) : null; },
      type: async l => { await p.fill('#rosterInput', l.join('\n')); await p.click('#saveRosterBtn'); await settle(p, 30); return null; },
      reply: async (yes, q) => { if (yes) for (const [i, y] of yes.entries()) await T.pair068(q[i].from, y && !q[i].note ? 'same' : 'leave').catch(() => {}); },
      record: async (n, k) => { await T.log068(n, 'c' + k); return [[k, n]]; },
      /* 068 keeps names, and a child who is off its list has the same entries as one who is on it: only what MOVES is judged */
      where: async () => Object.entries(await T.entries()).map(([k, n]) => [+k.slice(1), n, true, 1]), moves: true
    });
  }
  return X;
}

async function chain(seed) {
  const r = rng(seed * 7919), r2 = rng(seed * 104729 + 5), twoOf = new Set(), swapped = new Set(), pick = a => a[Math.floor(r() * a.length)], log = [], W = { P1: new Map(), P2: new Map() }, past = new Set(), idOf = new Map(), mine = ALL.length < 4 ? ALL.slice() : [...ALL].sort(() => r() - .5).slice(0, 3);
  let kids = 0, tok = 0, n_mixed = 0;
  const say = t => { log.push(t); if (TRACE) console.log('   ' + t); }, die = (k, t) => { st[k]++; const e = new Error(t); e.chain = log; throw e; }, child = () => ++kids;
  const free = cls => { const used = new Set([...W[cls].keys()].map(key)), old = [...past].filter(n => !used.has(key(n))); return old.length && r() < .3 ? pick(old) : pick(POOL.filter(n => !used.has(key(n)))); };

  /* ---- 006 ---- */
  /* what stands in the store now, whose it is by what was typed; an id is one child's for good */
  async function readBack(typed = {}, cls0 = '', picked = false) {
    const w = await H[0].page.evaluate(() => ({ np: JSON.parse(localStorage.getItem('np_rosters') || '{}'), cr: (JSON.parse(localStorage.getItem('crh_students_v1') || '{}')).rosters || {} }));
    const prev = Object.fromEntries(Object.entries(W).map(x => [x[0], new Map(x[1])]));
    for (const c of Object.keys(W)) if (!w.np[c]) delete W[c];
    /* whoever is off the list there has his record still, and 006 gives it to the next one of his name, as it did before */
    if (picked) for (const [c, e] of Object.entries(w.cr)) for (const x of e.students || []) if (!(w.np[c] || []).includes(x.name)) { twoOf.add(x.id); swapped.add(key(x.name)); }
    for (const [c, l] of Object.entries(w.np)) {
      const was = W[c] || (c.includes('(copy') ? new Map(W[c.replace(/ \(copy.*$/, '')]) : new Map()), now = new Map();
      for (const n of l) {
        const rec = ((w.cr[c] || {}).students || []).find(x => x.name === n), meant = c === cls0 && typed[key(n)] ? typed[key(n)] : was.get(n) || [...was].filter(x => key(x[0]) === key(n)).map(x => x[1])[0], known = rec && idOf.get(rec.id), u = meant || known;
        if (!u) die('failed', `${n} of ${c} is nobody`);
        if (known && known !== u && (picked || twoOf.has(rec.id))) twoOf.add(rec.id);      // the Name Picker: one id, and two children by now
        else if (known && known !== u) die('other', `006: the id of child ${known} is at ${n}, who is child ${u}`);
        if (rec) idOf.set(rec.id, u); now.set(n, u); past.add(n);
      }
      W[c] = now;
    }
    for (const [c, e] of Object.entries(w.cr)) for (const x of e.archived || []) if (!idOf.has(x.id)) { const u = (prev[c] || new Map()).get(x.name); if (!u) die('failed', 'somebody unknown is archived: ' + x.name); idOf.set(x.id, u); }      // one of the Name Picker, who had no id before this save
    if (BEFORE) await H[0].page.evaluate(() => { const d = JSON.parse(localStorage.getItem('crh_students_v1'), (k, v) => (k === 'mended' ? undefined : v)); localStorage.setItem('crh_students_v1', JSON.stringify(d)); });
  }
  /* the answers to the question at the Save: as it is */
  async function saved(h, cls, typed) {
    for (let i = 0; i < 6; i++) {
      const q = await h('asked'); if (!q) break;
      if (/^Changed in another window/.test(q.title)) { await h('answer', q.pairs.map(() => false)); continue; }
      if (!q.pairs.length) { await h('where', 'cancel'); say('  006 asks something else: ' + q.title); await h.reload(); break; }
      st.hub++;
      const away = await h.page.evaluate(c => (JSON.parse(localStorage.getItem('crh_students_v1')).rosters[c] || {}).archived || [], cls);
      const yes = q.pairs.map(t => { const x = t.slice(0, t.indexOf(' (')), a = x.split(' → '), again = /^(.*), archived and now on the list again$/.exec(x), off = /^(.*), taken off and typed again$/.exec(x);
        if (again) { const l = away.filter(y => key(y.name) === key(again[1])); return idOf.get(l[l.length - 1].id) === typed[key(again[1])]; }
        if (off) return W[cls].get(off[1]) === typed[key(off[1])];
        const from = [...W[cls]].filter(y => key(y[0]) === key(a[0]))[0]; return !!from && from[1] === (typed[key(a[1])] || W[cls].get(a[1])); });
      say(`  006 asks: ${q.pairs.map((p, j) => p.replace(/ \(.*/, '') + (yes[j] ? ': the same' : ': no')).join('; ')}`);
      await h('answer', yes);
    }
  }
  /* the class is open there, as it is stored: what the other window saved is drawn by an event that may still be under way */
  const go = async (h, c) => {
    const ok = async () => await h('now') === c && (await h('names')).map(key).sort().join() === [...W[c].keys()].map(key).sort().join();
    if (await h('now') !== c) { await h('open', c); await settle(h.page, 10); } for (let i = 0; i < 4 && !await ok(); i++) await settle(h.page, 20);
    if (!await ok()) { st.redrawn = (st.redrawn || 0) + 1; await h.reload(); await h('open', c); await settle(h.page, 20); if (!await ok()) die('failed', `${c} is not on the screen as it is stored: ${await h('names')}`); }
  };
  const row = async (h, n) => { for (let i = 0; ; i++) { const at = (await h('names')).findIndex(x => key(x) === key(n)); if (at !== -1 || i > 9) return at; await settle(h.page, 20); } };      // drawn again just now
  async function hub() {
    const classes = Object.keys(W).filter(c => W[c].size), cls = W.P1 && W.P1.size && r() < .6 ? 'P1' : pick(classes), names = [...W[cls].keys()], h = pick(H), typed = {}, x = r(); await go(h, cls);
    const mend = async (hh, n, to, u) => { typed[key(to)] = u; await hh('name', await row(hh, n), to); };
    if (x < .34) { const n = pick(names), to = free(cls); say(`${cls}: ${n} is ${to} now, the same child`); await mend(h, n, to, W[cls].get(n)); await h('save'); await saved(h, cls, typed); }
    else if (x < .46) { const n = pick(names), to = free(cls); say(`${cls}: ${to}, another child, is typed over ${n}`); await mend(h, n, to, child()); await h('save'); await saved(h, cls, typed); }
    else if (x < .54 && names.length > 2) { const [a, b] = [...names].sort(() => r() - .5), A = free(cls), B = free(cls); if (key(A) === key(B)) return; say(`${cls}: ${a} is ${A} now, and ${B}, another child, is typed over ${b}`); await mend(h, a, A, W[cls].get(a)); await mend(h, b, B, child()); await h('save'); await saved(h, cls, typed); }
    else if (x < .58 && names.length > 1) { const [a, b] = [...names].sort(() => r() - .5); say(`${cls}: ${a} and ${b} change places`); await h('name', await row(h, a), 'x'); await h('name', await row(h, b), a); await h('name', await row(h, 'x'), b); await h('save'); await saved(h, cls, typed); }
    else if (x < .68) { const to = free(cls); say(`${cls}: ${to}, a new child, is added`); typed[key(to)] = child(); await h('add', to); await h('save'); await saved(h, cls, typed); }
    else if (x < .72 && names.length > 2) { const n = pick(names); say(`${cls}: ${n} is taken off`); await h('del', await row(h, n)); await h('save'); await saved(h, cls, typed); }
    else if (x < .78 && names.length > 2) { const n = pick(names); say(`${cls}: ${n} is archived`); await h('arch', await row(h, n)); await saved(h, cls, typed); }
    else if (x < .85) {
      const l = await h('archived'); if (!l.length) return; const i = Math.floor(r() * l.length), n = l[i].replace(/ \([^(]*\)$/, '');
      if (r() < .5) { say(`${cls}: ${n} is restored`); await h('restore', i); await settle(h.page, 20); await saved(h, cls, typed); }
      else if (!names.some(y => key(y) === key(n))) { const same = r() < .6, away = await h.page.evaluate(c => (JSON.parse(localStorage.getItem('crh_students_v1')).rosters[c] || {}).archived || [], cls), last = away.filter(y => key(y.name) === key(n)).pop(); if (!last) return; typed[key(n)] = same ? idOf.get(last.id) : child(); say(`${cls}: ${n} is typed again, ${same ? 'the same child' : 'another one'}`); await h('add', n); await h('save'); await saved(h, cls, typed); }
    }
    else if (x < .89 && names.length > 2 && W.P1 && W.P2) { const n = pick(names), to = cls === 'P1' ? 'P2' : 'P1', u = W[cls].get(n); say(`${n} moves from ${cls} to ${to}`); await h('untick'); await h('tick', await row(h, n)); await h('move', to); await settle(h.page, 15); await saved(h, cls, typed); await readBack({ [key(n)]: [...W[to].keys()].some(y => key(y) === key(n)) ? [...W[to]].find(y => key(y[0]) === key(n))[1] : u }, to); return; }
    else if (x < .9 && !Object.keys(W).some(c => c.includes('copy'))) { say(`${cls} is copied`); await h('duplicate'); await settle(h.page, 20); await saved(h, cls, typed); }
    else if (x < .92) { say(`${cls} is archived as a class, and comes back`); const was = W[cls]; await h('archiveClass'); await settle(h.page, 10); await saved(h, cls, typed); await settle(h.page, 10); await h('ok'); await settle(h.page, 10); await h('restoreClass', 0); await settle(h.page, 10); const old = W[cls]; await readBack(Object.fromEntries([...was].map(y => [key(y[0]), y[1]])), cls); void old; return; }
    else if (names.length > 1) {
      /* the other window has something typed while this one saves */
      const g = H[h === H[0] ? 1 : 0], a = pick(names), A = free(cls), b = pick(names), B = free(cls), u = W[cls].get(a), v = r() < .6 ? W[cls].get(b) : child(); if (key(A) === key(B)) return;
      await go(g, cls); await g('name', await row(g, a), A); say(`${cls}: in the other window ${a} is being mended to ${A}; here ${b} becomes ${B}, ${v === W[cls].get(b) ? 'the same child' : 'another child'}`);
      await mend(h, b, B, v); await h('save'); await saved(h, cls, typed); await settle(g.page, 20); await readBack(typed, cls);
      const t2 = { [key(A)]: u }; await g('save'); await saved(g, cls, t2); await readBack(t2, cls); return;
    }
    await settle(h.page, 10); await readBack(typed, cls);
  }

  /* ---- the Name Picker: lists of names, and who is meant by them is known here alone ---- */
  async function pick7() {
    const on = Object.keys(W).filter(c => W[c].size > 1); if (!on.length) return;
    const any = a => a[Math.floor(r2() * a.length)], cls = any(on), names = [...W[cls].keys()], n = any(names), at = names.indexOf(n), rest = names.filter(x => x !== n), x = r2(), typed = {}, used = new Set(names.map(key));
    const other = name => { typed[key(name)] = child(); if (past.has(name)) swapped.add(key(name)); return name; }, fresh = () => { const old = [...past].filter(y => !used.has(key(y))), f = old.length && r2() < .5 ? any(old) : any(POOL.filter(y => !used.has(key(y)))); used.add(key(f)); return f; };
    st.picker = (st.picker || 0) + 1;
    const put = async (...lists) => { await K.save(cls, ...lists); await settle(first, 60); await readBack(typed, cls, true); };
    if (x < .35) { const again = r2() < .6; if (again && K.old && at === rest.length) return;      // the same line once more, and nobody told 006's records: nothing to be seen
      const to = other(again ? n : fresh()), back = [...rest]; back.splice(!K.old && r2() < .5 ? at : rest.length, 0, to); say(`Name Picker, ${cls}: ${n} is off, saved; then ${to}, another child, on line ${back.indexOf(to) + 1}`); await put(rest, back); }
    else if (x < .5) { if (at === rest.length) return; other(n); say(`Name Picker, ${cls}: another child of the name ${n} on the last line, in one save`); await put([...rest, n]); }
    else if (x < .7) { const to = other(fresh()); say(`Name Picker, ${cls}: ${to}, a new child, is added`); await put([...names, to]); }
    else if (x < .8) { const l = [other(n), other(fresh()), other(fresh()), other(fresh())].sort(() => r2() - .5); say(`Name Picker, ${cls}: the class is typed anew, all of them other children: ${l.join(', ')}`); await put(l); }
    else if (x < .9) { const l = K.old ? [other(fresh()), other(n), other(fresh())] : names.map(other); say(`Name Picker, ${cls}: the class is deleted and made again, other children: ${l.join(', ')}`); await K.erase(cls); await settle(first, 60); await readBack({}, '', true); await put(l); }
    else if (names.length > 2) { say(`Name Picker, ${cls}: ${n} is off`); await put(rest); }
  }

  /* ---- a tool ---- */
  for (const p of [...H.map(x => x.page), ...Object.values(tools).map(x => x.page)]) await p.goto('about:blank');
  await first.goto(BASE + '/manifest.json'); await first.evaluate(() => localStorage.clear()); await H[0].go();
  const start = l => Object.fromEntries(l.map(n => [n, ['g' + n.replace(/\W/g, ''), '', false]])), pool = [...POOL].sort(() => r() - .5), L1 = pool.slice(0, 4), L2 = [pool[4], pool[5], r() < .4 ? L1[0] : pool[6]];
  for (const [c, l] of [['P1', L1], ['P2', L2]]) { await H[0].make(c, l, start(l)); W[c] = new Map(); await readBack(Object.fromEntries(l.map(n => [key(n), child()])), c); }
  await H[1].go();
  const S = {};
  for (const t of mine) { const X = await tool(t); await X.open(); S[t] = { X, own: new Map(), hand: new Set(), who: {}, cls: '', at: new Map() }; }

  async function look(s, why) {
    const got = await s.X.where(), have = new Set(got.map(x => x[0]));
    for (const k of s.own.keys()) if (!have.has(k)) die('lost', `${s.X.t}, ${why}: record ${k} of child ${s.own.get(k)} is gone`);
    for (const [k, n, on, times, cls] of got) {
      if (times > 1) die('lost', `${s.X.t}, ${why}: record ${k} is there ${times} times`);
      const was = s.at.get(k), u = s.own.get(k);
      /* 068 has one list for all classes: loading P2 can move what is a child's of P1, whom it knows from there */
      const whose = s.X.moves ? Object.values(W).filter(m => m.has(n)).map(m => m.get(n)) : [], who = s.X.moves ? whose.find(x => x !== u) ?? whose[0] : (s.who[cls || s.cls] || new Map()).get(n);
      /* 124: a list typed by hand keeps the ids of the class before it for the names both have, and takes the very same name for the same child when that class is back.
         As before AI-513; from then on the two cannot be told apart there, and the record is not judged any more */
      if (s.X.t === '124' && s.hand.has(k) && was === n && on && who !== u) { s.own.delete(k); s.at.delete(k); n_mixed++; continue; }
      if (u === undefined) continue;
      if (swapped.has(key(n)) && was === n && on && who !== u) { s.own.delete(k); s.at.delete(k); st.stayed = (st.stayed || 0) + 1; continue; }
      if (on && (!s.X.moves || (was !== undefined && was !== n)) && who !== u) die('other', `${s.X.t}, ${why}: record ${k} of child ${u} is at ${n}, who is child ${who}`);
    }
    const moved = got.filter(x => s.own.has(x[0]) && s.at.has(x[0]) && s.at.get(x[0]) !== x[1]).length;
    s.at = new Map(got.filter(x => s.own.has(x[0])).map(x => [x[0], x[1]])); return moved;
  }
  async function bring(t, c) {
    const s = S[t], id = s.X.many ? c : '', before = s.who[id || s.cls], from = s.cls;
    if (s.X.many) s.cls = c; else s.who[c] = s.who[c] || new Map();
    const q = await s.X.load(c), now = new Map(W[c]); st.loads++; by[t] = by[t] || [0, 0]; by[t][0]++;
    /* whose things stand under the name, as they were earned */
    const owner = n => { const k = [...s.at].find(x => x[1] === n); return k === undefined ? (before || new Map()).get(n) : s.own.get(k[0]); };
    if (q) {
      st.tools++; by[t][1]++;
      const yes = q.map(x => owner(x.from) === now.get(x.to) && owner(x.from) !== undefined), leave = r() < .12;
      say(`${t} loads ${c} and asks: ${q.map((x, i) => `${x.from} → ${x.to}${yes[i] ? ': the same' : ': no'}`).join('; ')}${leave ? ' (left)' : ''}`);
      st.ticked += leave ? 0 : yes.filter(Boolean).length;
      await s.X.reply(leave ? null : yes, q);
      if (leave && !'002,022,027,068'.includes(t)) { s.cls = s.X.many ? c : from; await look(s, 'after Cancel'); return; }      // nothing was changed
    } else say(`${t} loads ${c}`);
    if (!s.X.many) { s.who = {}; s.cls = c; } s.who[c] = now;
    const moved = await look(s, `after loading ${c}`); if (!q) st.followed += moved;
  }
  async function record(t) {
    const s = S[t], who = s.who[s.cls]; if (!who || !who.size) return;
    const n = pick([...who.keys()]), k = ++tok; say(`${t}: record ${k} for ${n} (child ${who.get(n)})`);
    for (const [a, b] of await s.X.record(n, k)) { s.own.set(a, who.get(b)); s.at.set(a, b); if (s.cls === '') s.hand.add(a); }
    await look(s, 'after a record');
  }
  /* the names of a class that 006 does not know, typed over the list: one of them is written like a child who stood there */
  async function typed(t) {
    const s = S[t], who = s.who[s.cls]; if (!s.X.type || !who || !who.size) return;
    /* 124 and 068 take a typed name for the one that is there, as they always did: there the namesake is a child who has no record yet */
    const can = [...who.keys()].filter(n => !'124,068'.includes(t) || ![...s.at.values()].includes(n)); if (!can.length) return;
    const twin = pick(can), l = [twin, ...[...POOL].sort(() => r() - .5).filter(n => ![...who.keys(), ...s.at.values()].some(y => key(y) === key(n))).slice(0, 3)], now = new Map(l.map(n => [n, child()])), q = await s.X.type(l); st.typed = (st.typed || 0) + 1;
    say(`${t}: another class is typed over the list: ${l.join(', ')}${q ? '; it asks, and none is the same' : ''}`);
    if (q) { st.tools++; await s.X.reply(q.map(() => false), q); }
    s.who = { '': now }; s.cls = ''; await look(s, 'after typing');
  }
  for (const t of mine) { await bring(t, pick(['P1', 'P1', 'P1', 'P2'])); await record(t); await record(t); }
  for (let i = 0; i < 20; i++) {
    if (PICKER && r2() < .12) await pick7();
    const x = r(), t = pick(mine), s = S[t];
    if (x < .42) await hub();
    else if (x < .7) { const c = Object.keys(W).filter(k => W[k].size > 1); if (c.length) await bring(t, r() < .75 && W[s.cls] && W[s.cls].size > 1 ? s.cls : pick(c)); }
    else if (x < .73) await typed(t);
    else if (x < .78) { say(t + ': the page is opened again'); await s.X.page.reload({ waitUntil: 'load' }); await settle(s.X.page, 40); if (await s.X.page.$('#leaveAsk[open]')) await s.X.page.keyboard.press('Escape'); await look(s, 'opened again'); }
    else await record(t);
  }
  st.chains++; st.mixed = (st.mixed || 0) + n_mixed;
}

const t0 = Date.now();
/* without a number of your own: three more, in which v1126 gave a child's records to one who came by the Name Picker */
const seeds = Array.from({ length: SEEDS }, (_, i) => FIRST + i).concat(process.env.SEEDS || process.env.FIRST ? [] : [34, 53, 66]);
for (const s of seeds) {
  const n = errs.length;
  try { await chain(s); } catch (e) { if (!e.chain) st.failed++; console.log(`  FAIL seed ${s}: ${String(e.chain ? e.message : e.stack).split('\n').slice(0, 9).join(' | ')}` + (e.chain ? '\n    ' + e.chain.slice(-8).join('\n    ') : '')); }
  if (errs.length > n) { st.failed++; console.log(`  FAIL seed ${s}: page error ${errs.slice(n).join(' | ')}`); }
}
await browser.close(); await server.close();
console.log(`${BEFORE ? 'without what 006 was told: ' : ''}${st.chains} chains in ${Math.round((Date.now() - t0) / 1000)} s, ${st.loads} lists loaded; ${st.hub} questions in 006, ${st.tools} in the tools (${Object.entries(by).sort().map(x => `${x[0]}: ${x[1][1]} of ${x[1][0]}`).join(', ')}), ${st.ticked} ticks there; ${st.followed} records followed without a question; ${st.typed || 0} lists typed by hand (${st.mixed || 0} records of 124 taken for a namesake's by the very same name, as before); ${st.picker || 0} times the Name Picker (${st.stayed || 0} records stayed under a name that it gave to another child, as before)`);
console.log(`smoke-said-fuzz: ${st.other} records with another child, ${st.lost} lost, ${st.failed} chains broken off`);
if (!BEFORE && SEEDS > 9 && !st.followed) { st.failed++; console.log('  FAIL nothing was followed: the chains prove nothing'); }
process.exit(st.other + st.lost + st.failed ? 1 : 0);
