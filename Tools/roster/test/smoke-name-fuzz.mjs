// smoke-name-fuzz.mjs: whose records are whose in 001, 008, 013 and 033 (AI-504), as random terms with a ledger of their own.
//
//   node Tools/roster/test/smoke-name-fuzz.mjs   (npm run test:name-fuzz; port 11752)
//   SEEDS=300 FIRST=1 ONLY=008 TABS=2 node ...    more terms, one tool, two tabs that act in turns, and one records something while a
//                                                 question stands in the other (AI-509)
//
// The ledger knows the CHILD each record was made for, which no tool does. Two classes with namesakes and one with names only; rows
// typed over, spelling fixes, new ids, children who leave, join and change class, ids that change places; sections made, made again,
// renamed onto each other, deleted; lists loaded, typed and pasted; answers of every kind; days filed; reloads, also on a question
// and before a box is left (AI-505). After every step: each record
// is there once, under a name that is on the list only when that child has the name there, and two children never share a name's
// records, unless an answer said so. What the names alone cannot tell is not made: see `held still`.
import { serve, launch, prepPage } from '../../board-check/harness.mjs';
import { TOOLS, open, hub } from './_names.mjs';

const PORT = 11752, BASE = `http://127.0.0.1:${PORT}`, SEEDS = +(process.env.SEEDS || 8), FIRST = +(process.env.FIRST || 1), TABS = +(process.env.TABS || 1), STEPS = 16;
const only = (process.env.ONLY || Object.keys(TOOLS).join()).split(',');
const server = await serve(PORT), browser = await launch();
let failed = 0, said = 0;
const stats = {};
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const words = n => { const t = String(n).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase().split(','); return t.length === 2 ? t[1].trim() + ' ' + t[0].trim() : t[0]; };
const FIRSTS = ['Tom', 'Ada', 'Nia', 'Kai', 'Jon', 'Mia', 'Leo', 'Zoe', 'Ana', 'Bea', 'Max', 'Ivy'], LASTS = ['Ek', 'Cole', 'Byron', 'Lind', 'Oduya', 'Li', 'Roth'];

async function term(tool, seed, tabs) {
  const R = rng(seed * 7919 + tool * 31), pick = l => l[Math.floor(R() * l.length)], log = [], T = TOOLS[tool], st = stats[tool];
  let nk = 0, ni = 0, nm = 0, page = tabs[0];
  const kid = () => ({ k: ++nk }), id = () => 'x' + (++ni) + 'q' + seed;
  const used = new Set(), fresh = () => { let n; do n = pick(FIRSTS) + ' ' + pick(LASTS); while (used.has(words(n))); used.add(words(n)); return n; };
  const world = { P1: [], P2: [], P3: [] };      // P3: a class of the Name Picker, names only
  const shared = [fresh(), fresh()];
  shared.forEach(n => { world.P1.push({ kid: kid(), id: id(), name: n }); world.P2.push({ kid: kid(), id: id(), name: n }); });
  for (let i = 0; i < 2; i++) { world.P1.push({ kid: kid(), id: id(), name: fresh() }); world.P2.push({ kid: kid(), id: id(), name: fresh() }); world.P3.push({ kid: kid(), id: null, name: fresh() }); }
  world.P3.push({ kid: kid(), id: null, name: shared[0] });
  const save = () => hub(page, Object.fromEntries(Object.entries(world).map(([c, l]) => [c, l.map(s => [s.id, s.name])])));
  const D = (f, ...a) => page.evaluate(([f, a]) => window.D[f](...a), [f, a]);
  const book = {};      // section -> { tiles: Map(name -> kid), recs: Map(mark -> kid) }
  const typedKids = new Set();      // held still: a list that is only typed says nothing of whose child it is but the name, so the child keeps name and class
  const sectionNow = () => D('now');
  const bad = async why => { failed++; if (said++ < 12) console.log(`  FAIL ${tool} seed ${seed}: ${why}\n    ${log.join('\n    ')}`); return false; };

  for (const p of tabs) { page = p; await page.evaluate(() => localStorage.clear()); }
  page = tabs[0]; await save();
  for (const p of tabs) { await p.goto('about:blank'); }
  for (const p of tabs) { await p.goto(BASE + '/Tools/' + T.file, { waitUntil: 'load' }); }
  book[await sectionNow()] = { tiles: new Map(), recs: new Map() };

  async function check() {
    const sets = await page.evaluate(() => Object.fromEntries(Object.entries(window.D.sets()).map(([n, s]) => [n, { list: window.D.list(s), marks: window.D.marks(s), totals: window.D.totals(s) }])));
    const a = Object.keys(sets).sort().join('|'), b = Object.keys(book).sort().join('|');
    if (a !== b) return bad(`sections ${a}, want ${b}`);
    for (const [n, s] of Object.entries(sets)) {
      const L = book[n], under = {}, count = {};
      if (s.list.join('|') !== [...L.tiles.keys()].join('|')) return bad(`${n}: the list is ${s.list.join(', ')}, want ${[...L.tiles.keys()].join(', ')}`);
      for (const [m, kidOf] of L.recs) {
        const at = s.marks[m]; if (!at) return bad(`${n}: ${m} is lost`); if (at.length !== 1) return bad(`${n}: ${m} is there ${at.length} times`);
        const name = at[0]; count[name] = (count[name] || 0) + 1;
        if (L.tiles.has(name) && L.tiles.get(name) !== kidOf) return bad(`${n}: ${m} of child ${kidOf.k} is under ${name}, who is child ${L.tiles.get(name).k}`);
        if (under[name] && under[name] !== kidOf) return bad(`${n}: ${name} has the records of two children`);
        under[name] = kidOf;
        if (s.marks[m + '#'] && s.marks[m + '#'].join() !== name) return bad(`${n}: the finished book of ${m} is under ${s.marks[m + '#']}`);
        if (m.endsWith('f') && !s.marks[m + '#']) return bad(`${n}: the finished book of ${m} is lost`);
      }
      const more = Object.keys(s.marks).filter(m => !L.recs.has(m.replace('#', ''))); if (more.length) return bad(`${n}: ${more} should be gone`);
      if (tool === '008' && JSON.stringify(Object.entries(s.totals).sort()) !== JSON.stringify(Object.entries(count).sort())) return bad(`${n}: points ${JSON.stringify(s.totals)}, want ${JSON.stringify(count)}`);
    }
    return true;
  }
  /* the question, answered. tiles = the new list with its children */
  async function answer(L, tiles, apply, typed) {
    const q = await D('asked');
    if (!q) { apply(); return; }
    st.asked++;
    if (q.ticked) await bad('a tick is on');
    if (!/^keep/.test(q.focus)) await bad('the safe answer has not the focus: ' + q.focus);
    const mode = pick(['truth', 'truth', 'none', 'none', 'random', 'all', 'cancel', 'escape', 'reload', 'reload']);
    const marks = await page.evaluate(n => window.D.marks(window.D.sets()[n]), await sectionNow()), owner = new Map();
    const pairs = q.pairs.map(t => {
      let m = /^(.+?) → (.+?) \(/.exec(t); if (m) return [m[1], m[2]];
      m = /^(.+?), (?:typed again|also on the new list|on the roster again|now the one of P\d|a new entry on the roster)(?: as (.+?))? \((?!earlier)/.exec(t); if (!m) throw new Error('a line I cannot read: ' + t); return [m[1], m[2] || m[1]];
    });
    log.push(`${mode}: ${q.title} ${JSON.stringify(q.pairs)}`);
    /* the page is loaded again while the question stands: a list typed in 001 or 008 waits, and is asked about again; elsewhere nothing has happened */
    if (mode === 'reload') {
      await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(60); st.reloaded++;
      const waits = !!typed && (tool === '001' || tool === '008'), again = !!await D('asked');
      if (again !== waits) await bad(waits ? 'a reload, and nobody is asked any more' : 'a reload, and a question stands'); else if (waits) await answer(L, tiles, apply, typed);
      return;
    }
    if (mode === 'cancel' || mode === 'escape') { if (mode === 'cancel') await D('answer', 'cancel'); else await page.keyboard.press('Escape'); return; }
    for (const [i, [from, to]] of pairs.entries()) {
      const his = [...L.recs].filter(([m]) => marks[m] && marks[m][0] === from), same = his.every(([, k]) => k === tiles.get(to));
      if (!tiles.has(to)) await bad(`the question is about ${to}, who is not on the list`);
      const tick = mode === 'all' || (mode === 'truth' && his.length && same) || (mode === 'random' && R() < .5);
      if (!tick) continue;
      await D('tick', i); st.ticked++;
      if (typed && from === to && his.length) { tiles.set(to, his[0][1]); continue; }      // told so: whoever is on the typed list is the child of before, and his id stays
      his.forEach(([m]) => owner.set(m, tiles.get(to)));
    }
    await D('answer', 'keep');
    owner.forEach((k, m) => L.recs.set(m, k)); apply();
  }
  /* a question stands in this tab, and in the other one something is recorded for the same section: it is there afterwards, and what was asked is done, or asked again */
  async function holding(cur, L, names) {
    const here = page, other = tabs.find(p => p !== page); await other.waitForTimeout(90);
    const O = (f, ...a) => other.evaluate(([f, a]) => window.D[f](...a), [f, a]); if (await O('now') !== cur || (await O('list', (await O('sets'))[cur])).join('|') !== names.join('|')) return;
    const what = pick(tool === '001' || tool === '008' ? ['note', 'archive', 'delete'] : ['delete']), n1 = pick(names), n2 = pick(names), m1 = `m${++nm}x${seed}`, m2 = `m${++nm}x${seed}`;
    log.push(`${cur}: ${what}${what === 'note' ? ' ' + m1 + ' for ' + n1 : ''} is asked, and the other tab records ${m2} for ${n2}`);
    if (what === 'note') await here.evaluate(tool => { if (tool === '008' && !document.querySelector('#noteMode').checked) document.querySelector('#noteMode').click(); if (tool === '001') [...document.querySelectorAll('.dest-chip')].find(c => c.textContent === 'Nurse').click(); }, tool);
    await here.waitForTimeout(40); await here.evaluate(() => { window.D.auto = false; });
    if (what === 'note') await here.evaluate(n => [...document.querySelectorAll('.student-card')].find(c => c.dataset.name === n).click(), n1); else await D(what === 'delete' ? 'del' : 'archive');
    const stood = await here.evaluate(() => !!document.querySelector('#leaveAsk[data-ask]')); await O('record', n2, m2); L.recs.set(m2, L.tiles.get(n2)); await here.waitForTimeout(90);
    if (stood) {
      st.held = (st.held || 0) + 1; await here.evaluate(m => { window.D.say = m; window.D.reply(); window.D.say = ''; }, m1); await here.waitForTimeout(20);
      if (what === 'note') { L.recs.set(m1, L.tiles.get(n1)); if (tool === '001') await here.evaluate(n => [...document.querySelectorAll('.student-card')].find(c => c.dataset.name === n).click(), n1); }
      const again = await here.evaluate(() => { const d = document.querySelector('#leaveAsk .la-why'); return d ? d.textContent : ''; });
      if (what === 'delete') { if (!/changed in another tab/.test(again)) await bad('deleted, or asked without why, after the other tab recorded something'); else await here.evaluate(() => { window.D.yes = false; window.D.reply(); window.D.yes = true; }); } else if (again) await bad('asked again for nothing');
    }
    await here.evaluate(() => { window.D.auto = true; }); await here.waitForTimeout(60);
  }
  const canChange = s => !typedKids.has(s.kid);
  const inUse = c => new Set(world[c].map(s => words(s.name)));

  for (let step = 0; step < STEPS; step++) {
    page = pick(tabs);
    if (tabs.length > 1 && !book[await sectionNow()]) await page.waitForTimeout(120);      // renamed in the other tab this very moment
    const cur = await sectionNow(), L = book[cur];
    if (!L) { await bad('this tab shows ' + cur); break; }
    const names = [...L.tiles.keys()], op = R();
    if (op < .34 && names.length) {
      const n = pick(names), m = `m${++nm}x${seed}` + (tool === '033' ? pick(['', 'n', 'f']) : tool === '013' ? pick(['', 's']) : '');
      log.push(`${cur}: record ${m} for ${n} (child ${L.tiles.get(n).k})`);
      const today = await page.evaluate(([c, n]) => { const s = window.D.sets()[c]; return (s.log || []).filter(e => e.name === n).length; }, [cur, n]);
      if (today < 6) { await D('record', n, m); L.recs.set(m, L.tiles.get(n)); st.records++; }
      if (today < 5 && tabs.length > 1 && R() < .5) await holding(cur, L, names);
    } else if (op < .58) {
      const c = pick(['P1', 'P1', 'P2', 'P2', 'P3']), tiles = new Map(world[c].map(s => [s.name, s.kid]));
      log.push(`${cur}: load ${c}: ${world[c].map(s => s.name + '=' + s.kid.k).join(', ')}`);
      await D('load', c); await answer(L, tiles, () => { L.tiles = tiles; L.from = c; });
    } else if (op < .66) {
      /* typed: a line goes, a child of a class comes, a new child comes, or one name is written for another */
      let tiles = new Map(L.tiles); const way = R(), left = R() < .7;
      if (R() < .6 && names.length) {      // another class pasted over it: not one that has every old name, in the old order, and more
        const c = pick(['P1', 'P2']), old = names.map(words), next = world[c].map(s => words(s.name)), came = next.filter(n => !old.includes(n)).length;
        let i = 0; next.forEach(n => { if (n === old[i]) i++; });
        if (came >= 2 && came * 2 >= next.length && !(old.length > 2 && i === old.length)) {
          tiles = new Map(world[c].map(s => [s.name, s.kid])); world[c].forEach(s => { if (Object.values(world).flat().filter(x => words(x.name) === words(s.name)).length > 1) Object.values(world).flat().filter(x => words(x.name) === words(s.name)).forEach(x => typedKids.add(x.kid)); });
          log.push(`${cur}: paste ${c}: ${[...tiles].map(([n, k]) => n + '=' + k.k).join(', ')}`); st.pasted++;
          await D('type', [...tiles.keys()]); await answer(L, tiles, () => { L.tiles = tiles; L.from = c; }, true);
          if (!await check()) break; st.steps++; continue;
        }
      }
      if (way < .35 && names.length) tiles.delete(pick(names));
      const c = pick(['P1', 'P2']), s = pick(world[c]), at = Object.values(world).flat().filter(x => words(x.name) === words(s.name)).length;
      const visit = s && [...tiles.keys()].every(n => words(n) !== words(s.name)) && L.from !== 'P3' && !(L.from === c && at < 2);
      if (way >= .35 && way < .75 && visit) { tiles.set(s.name, s.kid); if (at > 1) Object.values(world).flat().filter(x => words(x.name) === words(s.name)).forEach(x => typedKids.add(x.kid)); }
      if (way >= .75 && names.length) { const old = pick(names); tiles.delete(old); tiles.set(fresh(), R() < .5 ? L.tiles.get(old) : kid()); }
      log.push(`${cur}: type ${[...tiles].map(([n, k]) => n + '=' + k.k).join(', ')}`);
      if (left || T.save) await D('type', [...tiles.keys()]);
      else {      // the page is loaded again before the box is left
        log.push('... and reload in the box'); st.reloaded++;
        await page.evaluate(([b, l]) => { const e = document.querySelector(b); e.value = l; e.dispatchEvent(new Event('input', { bubbles: true })); }, [T.box, [...tiles.keys()].join('\n')]);
        await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(60);
      }
      await answer(L, tiles, () => { L.tiles = tiles; }, true);
    } else if (op < .82) {
      const c = pick(['P1', 'P1', 'P2', 'P2', 'P3']), l = world[c], s = pick(l), what = pick(['fix', 'over', 'text', 'leave', 'join', 'namesake', 'words', 'swap', 'move']);
      if (!s) continue;
      if (what === 'join') l.push({ kid: kid(), id: s.id && id(), name: fresh() });
      else if (what === 'namesake') { const o = pick(world[c === 'P1' ? 'P2' : 'P1']); if (c !== 'P3' && o && !inUse(c).has(words(o.name)) && canChange(o)) l.push({ kid: kid(), id: id(), name: o.name }); }
      else if (!canChange(s)) continue;
      else if (what === 'fix') s.name = fresh();
      else if (what === 'over') { s.name = fresh(); s.kid = kid(); }
      else if (what === 'text') { s.name = fresh(); s.id = s.id && id(); if (R() < .5) s.kid = kid(); }
      else if (what === 'leave') { if (l.length > 2) l.splice(l.indexOf(s), 1); }
      else if (what === 'words') { const w = s.name.split(' '); if (!s.name.includes(',') && w.length === 2) s.name = pick([w[1] + ', ' + w[0], s.name.toUpperCase(), w[0] + ' ' + w[1].toLowerCase()]); }
      else if (what === 'swap') { const o = pick(l); if (o !== s && canChange(o)) [s.id, o.id] = [o.id, s.id]; }
      else if (what === 'move') { const d = c === 'P1' ? 'P2' : 'P1'; if (s.id && l.length > 2 && !inUse(d).has(words(s.name))) { l.splice(l.indexOf(s), 1); world[d].push(s); } }
      log.push(`006: ${what} in ${c}: ${l.map(x => x.name + '=' + x.kid.k + '/' + x.id).join(', ')}`); await save();
    } else if (op < .86) {
      const n = pick(['Block A', 'Block B', 'Block C', ' block  a', 'BLOCK B']), there = Object.keys(book).find(x => words(x) === words(n));
      log.push(`new section "${n}"${there ? ' (there is ' + there + ')' : ''}`); await D('add', n);
      const now = await sectionNow(); if (!there) book[n.trim()] = { tiles: new Map(), recs: new Map() };
      if (now !== (there || n.trim())) { await bad('shows ' + now); break; }
      if (!(await D('options')).includes(now)) { await bad(now + ' is not in the list of sections'); break; }
    } else if (op < .89) {
      const n = pick(['Block A', 'Block B', 'Block D', 'block b']), there = Object.keys(book).find(x => x !== cur && words(x) === words(n));
      log.push(`rename ${cur} to "${n}"`); await D('rename', n);
      if (!there && n !== cur) { book[n] = L; delete book[cur]; }
      if (await sectionNow() !== (there ? cur : n)) { await bad('the name box says ' + await sectionNow()); break; }
    } else if (op < .90) {
      log.push(`delete ${cur}`); delete book[cur]; await D('del'); const now = await sectionNow(); if (!book[now]) book[now] = { tiles: new Map(), recs: new Map() };
    } else if (op < .93) { const n = pick(Object.keys(book)); log.push(`open ${n}`); await D('open', n); }
    else if (op < .95) { log.push('file the day'); await D('archive'); }
    else if (op < .97) { log.push('reload'); await page.reload({ waitUntil: 'load' }); }
    else {
      const kept = await D('kept');
      if (!kept.length) continue;
      const n = pick(kept).replace(/ \((?!earlier).*$/, ''), marks = await page.evaluate(c => window.D.marks(window.D.sets()[c]), cur), his = [...L.recs.keys()].filter(m => marks[m][0] === n);
      if (names.length && R() < .7) { const to = pick(names); log.push(`${cur}: ${n} is the same student as ${to}`); await D('keptBtn', n, 0); await D('same', to); his.forEach(m => L.recs.set(m, L.tiles.get(to))); }
      else { log.push(`${cur}: remove ${n}`); await D('keptBtn', n, 1); await D('answer', 'remove'); his.forEach(m => L.recs.delete(m)); }
    }
    if (tabs.length > 1) await page.waitForTimeout(R() < .5 ? 90 : 0);
    if (!await check()) break;
    st.steps++;
  }
  st.terms++;
}

for (const tool of only) {
  stats[tool] = { terms: 0, steps: 0, records: 0, asked: 0, ticked: 0, pasted: 0, reloaded: 0 };
  const first = await prepPage(browser, BASE, { width: 1280, height: 900 }), tabs = [first], errors = [];
  for (let i = 1; i < TABS; i++) tabs.push(await first.context().newPage());
  for (const p of tabs) { p.on('pageerror', e => errors.push(String(e))); p.setDefaultTimeout(5000); await open(p, BASE, tool); }
  for (let s = FIRST; s < FIRST + SEEDS; s++) { try { await term(tool, s, tabs); } catch (e) { failed++; if (said++ < 12) console.log(`  FAIL ${tool} seed ${s} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); } }
  if (errors.length) { failed++; console.log(`  FAIL ${tool} page errors: ${[...new Set(errors)].slice(0, 3).join(' | ')}`); }
  console.log(`  ${tool}: ${JSON.stringify(stats[tool])}`);
  await first.context().close();
}
await browser.close(); server.close();
console.log(`\n${Object.values(stats).reduce((n, s) => n + s.steps, 0)} steps checked, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
