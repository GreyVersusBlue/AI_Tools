// _group-chain.mjs: random chains for 002, 022 and 027 with a ledger that knows the CHILD each thing was made for (AI-507). The same chain
// runs over the pure half of group-names.js (group-names.test.mjs, fast, with mutants) and over the real pages (smoke-group-fuzz.mjs).
//
// THE LEDGER. Every grouping gives everybody on the list a role with a name of its own, so a role in the store says whose name it is
// under. From that every keep-apart and keep-together pair, rating, pairing count, circle, meeting and discussion mark in the store is
// read as a thing of CHILDREN and compared with what the ledger holds: `lost`, or on another child (`misfiled`), pairs counted apart.
// An answer changes the ledger as the teacher said, also when the answer is wrong.
// A question that was not answered may not go (`unasked`): while what it is about is kept off the list, it is stored, and it is asked
// whenever the class it was asked in is there again with who may be the same child.
//
// What no page can know is not made: a child put in another one's place with the same name AND the same id, or in a class that has
// names only, between two loads. (The first ids of such a class are in it: then it asks.)
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const words = n => { const t = String(n).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase().split(','); return t.length === 2 ? t[1].trim() + ' ' + t[0].trim() : t[0]; };
const FIRSTS = ['Tom', 'Ada', 'Nia', 'Kai', 'Jon', 'Mia', 'Leo', 'Zoe', 'Ana', 'Bea', 'Max', 'Ivy', 'Sam', 'Uma'], LASTS = ['Ek', 'Cole', 'Byron', 'Lind', 'Oduya', 'Li', 'Roth', 'Paz'];
const SEP = '␟', base = n => n.replace(/ \(earlier( \d+)?\)$/, '');
export const parse = text => String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(.*?),\s*([1-5])$/.exec(l); return m ? { name: m[1], skill: +m[2] } : { name: l, skill: null }; });

/* everything in a stored section, by name: [[type, detail, name, name?]] */
export function things(kind, s) {
  const out = [], pair = (t, p) => out.push([t, '', p[0], p[1]]);
  (s.keepApart || []).forEach(p => pair('apart', p)); (s.keepTogether || []).forEach(p => pair('together', p));
  if (kind === '002') {
    parse(s.names).forEach(x => x.skill && out.push(['rating', x.skill, x.name])); Object.entries(s.awayRatings || {}).forEach(([n, v]) => out.push(['rating', v, n]));
    Object.entries(s.roleHistory || {}).forEach(([n, h]) => Object.entries(h.counts).forEach(([r, c]) => { for (let i = 0; i < c; i++) out.push(['role', r, n]); }));
    Object.entries(s.pairHistory || {}).forEach(([k, v]) => { for (let i = 0; i < v.count; i++) out.push(['met', '', ...k.split(SEP)]); });
  } else Object.entries(s.history || {}).forEach(([n, l]) => l.forEach(r => out.push(['role', r, n])));
  if (kind === '027') (s.meetings || []).forEach(m => { m.groups.forEach(g => g.assignment.forEach(a => out.push(['meeting', m.id, a.name]))); (m.assess || []).forEach(a => out.push(['mark', m.id + ':' + a.participated, a.name])); });
  return out;
}
const canon = l => l.map(([t, d, a, b]) => t + '|' + d + '|' + (b === undefined ? a : [a, b].sort((x, y) => x - y).join('&')));
const isPair = x => /^(apart|together)\|/.test(x);
function tally(list) { const c = new Map(); list.forEach(x => c.set(x, (c.get(x) || 0) + 1)); return c; }

/* D = the hands: { load(roster), type(lines), group(tokens), pair(a, b, together), rate(name, n), mark(name), section(), asked(), answer(ticks | null), meanwhile(on)? the hands are in the other tab, held(on)? the same while 'Delete' is asked in this one, reopen(), same(from, to), undo(), hub(world), reload()? } */
export async function chain(kind, seed, D, st, STEPS = 18) {
  const R = rng(seed * 7919 + +kind * 31), pick = l => l[Math.floor(R() * l.length)], log = [];
  let nk = 0, ni = 0, nt = 0, fails = 0;
  const kid = () => ++nk, id = () => 'x' + (++ni) + 'q' + seed, used = new Set();
  const fresh = last => { let n, i = 0; do n = pick(FIRSTS) + ' ' + (last && i++ < 30 ? last : pick(LASTS)) + (i > 60 ? ' ' + String.fromCharCode(65 + (nk % 26)) : ''); while (used.has(words(n)) && ++i); used.add(words(n)); return n; };
  const world = { P1: [], P2: [], P3: [] }, frozen = new Set(), left = [];
  const shared = [fresh(), fresh()];
  shared.forEach(n => { world.P1.push({ kid: kid(), id: id(), name: n }); world.P2.push({ kid: kid(), id: id(), name: n }); });
  for (let i = 0; i < 3; i++) { world.P1.push({ kid: kid(), id: id(), name: fresh() }); world.P2.push({ kid: kid(), id: id(), name: fresh() }); world.P3.push({ kid: kid(), id: null, name: fresh() }); }
  let named = true;      // P3 is a class of the Name Picker, names only
  const hub = () => D.hub(Object.fromEntries(Object.entries(world).map(([c, l]) => [c, l.map(s => [s.id, s.name])])));
  await hub();
  /* A teacher who says that two are the same student is believed, from then on and everywhere. */
  let alias = new Map(); const who = k => { while (alias.has(k)) k = alias.get(k); return k; }, one = (k, to) => { if (who(k) !== who(to)) alias.set(who(k), who(to)); };
  const again = x => x.replace(/[^|]*$/, e => e.split('&').map(k => who(+k)).sort((a, b) => a - b).join('&'));
  let tiles = new Map(), book = {}, undo = null, open = [], cls = '';
  const bad = (what, n = 1) => { fails++; st[what] = (st[what] || 0) + n; if ((st.said = (st.said || 0) + 1) <= (st.show || 6)) console.log(`  FAIL ${kind} seed ${seed}: ${what}\n    ${log.join('\n    ')}`); };

  const label = new Map();      // who had a name last, for one that has nothing of the ledger's own under it
  /* whose name is it? by the roles under it; on the list, the child who has it there */
  function whose(s) {
    const by = new Map(), wrong = [];
    things(kind, s).filter(x => x[0] === 'role').forEach(([, r, n]) => {
      const k = book.role.get(r); if (k === undefined) return;
      if (by.has(n) && who(by.get(n)) !== who(k)) wrong.push(n); by.set(n, k);
    });
    return { by, wrong, kid: n => who(by.has(n) ? by.get(n) : tiles.get(n) || label.get(n) || label.get(base(n))) };
  }
  function read(s) { const w = whose(s); return canon(things(kind, s).map(([t, d, a, b]) => [t, d, w.kid(a), b === undefined ? undefined : w.kid(b)])); }
  book.role = new Map(); book.want = [];
  async function check(why) {
    const s = await D.section(), w = whose(s), firsts = new Set((s.nameAsk || []).filter(x => x.kind === 'first').map(x => x.from));
    if (parse(s[kind === '002' ? 'names' : 'students']).map(x => x.name).join('|') !== [...tiles.keys()].join('|')) { bad(`${why}: the list is ${parse(s.names || s.students).map(x => x.name)}, want ${[...tiles.keys()]}`); return false; }
    let fine = true;
    if (w.wrong.length) { bad('misfiled'); log.push('two children under ' + w.wrong); fine = false; }
    for (const [n, k] of w.by) if (tiles.has(n) && who(tiles.get(n)) !== who(k) && !firsts.has(n)) { log.push(`${why}: ${n} is child ${tiles.get(n)} and has what child ${k} did`); bad('misfiled'); fine = false; }
    /* a pair is one, however often it was made; so is the pair of a child with himself none */
    const norm = l => [...new Set(l.filter(isPair))].filter(x => { const m = /(\d+)&(\d+)$/.exec(x); return !m || m[1] !== m[2]; }).concat(l.filter(x => !isPair(x) && !/^met\|\|(\d+)&\1$/.test(x)));
    const have = tally(norm(read(s))), want = tally(norm(book.want.map(again)));
    for (const [x, c] of want) if ((have.get(x) || 0) < c) { log.push(`${why}: gone ${x}`); bad(isPair(x) ? 'pairLost' : 'lost'); fine = false; }
    for (const [x, c] of have) if ((want.get(x) || 0) < c) { log.push(`${why}: too many ${x}`); bad(isPair(x) ? 'pairMisfiled' : 'misfiled'); fine = false; }
    if (JSON.stringify(s).includes('\\u0000')) { bad('a name of the machine is stored'); fine = false; }
    const at = k => [...w.by].filter(([n, o]) => who(o) === k && !tiles.has(n)).map(([n]) => n), live = s.nameAsk || [], kept = live.concat(s.laterAsk || []);
    for (const q of open) {
      const rec = who(q.rec), names = at(rec), to = [...tiles].find(([, k]) => k === q.to); if (!names.length || rec === who(q.to)) continue;
      const here = to && (cls ? cls === q.cls : words(to[0]) === q.name);      // a typed list knows him by his name only
      if (!(here ? live : kept).some(x => names.includes(x.from) || tiles.has(x.from) && x.kind === 'first')) { log.push(`${why}: the question about what is under ${names}${to ? ' and ' + to[0] : ''} (${q.cls || 'typed'}) is gone${here && kept.some(x => names.includes(x.from)) ? ' from the page' : ''}`); bad('unasked'); fine = false; }
    }
    live.forEach(x => { const q = { rec: w.kid(x.from), to: tiles.get(x.to), cls, name: words(x.to) }; if (!open.some(o => who(o.rec) === who(q.rec) && who(o.to) === who(q.to) && o.cls === cls)) open.push(q); });
    tiles.forEach((k, n) => label.set(n, k));
    return fine;
  }
  const settled = async () => { book.want = read(await D.section()); };      // only after check() said that it is right

  async function answerIt(tilesNow) {
    const q = await D.asked(); if (!q) return;
    st.asked = (st.asked || 0) + 1;
    let s = await D.section(); const list = s.nameAsk, first = list.some(x => x.kind === 'first');
    if (D.meanwhile && !first && tiles.size > 1 && R() < .4) { log.push('meanwhile, in the other tab:'); await D.meanwhile(true); await groupNow(); await D.meanwhile(false); s = await D.section(); st.meanwhile = (st.meanwhile || 0) + 1; }
    const w = whose(s);
    if (!/cancel/.test(q.focus) === first) bad('the safe answer has not the focus: ' + q.focus);
    if (q.ticked) bad('a tick is on');
    const mode = pick(['truth', 'truth', 'truth', 'none', 'random', 'later', ...(D.reload ? ['reload'] : [])]);
    log.push(`${mode}: ${q.title} ${JSON.stringify(q.pairs)}`);
    if (mode === 'later') { await D.answer(null); return; }
    if (mode === 'reload') { await D.reload(); if (await D.asked()) bad('it asks again by itself'); return; }
    const yes = list.map(x => (mode === 'truth' ? w.kid(x.from) === who(tilesNow.get(x.to)) : mode === 'random' && R() < .5));
    const before = { want: book.want, role: new Map(book.role), tiles: new Map(tiles), alias: new Map(alias), open: open.slice() };
    /* the ledger does as it is told */
    list.forEach((x, i) => { if (yes[i]) one(w.kid(x.from), tilesNow.get(x.to)); });
    list.forEach((x, i) => { const rec = w.kid(x.from), to = who(tilesNow.get(x.to)); open = open.filter(o => who(o.rec) !== who(rec) || (!yes[i] && who(o.to) !== to && !(cls === '' && o.cls === '' && o.name === words(x.to)))); });      // a name on two typed lists is one name
    const told = read(s);
    /* of two ratings the one on the list stays */
    if (kind === '002') list.forEach((x, i) => { const on = parse(s.names).find(p => p.name === x.to); if (yes[i] && x.kind !== 'first' && on && on.skill && s.awayRatings && s.awayRatings[x.from]) told.splice(told.indexOf(`rating|${s.awayRatings[x.from]}|${who(tilesNow.get(x.to))}`), 1); });
    if (kind === '002') { const got = new Map(); list.forEach((x, i) => { if (!yes[i] || x.kind === 'first' || !s.awayRatings || !s.awayRatings[x.from]) return; const on = parse(s.names).find(p => p.name === x.to); if (on && on.skill) return; if (got.has(x.to)) told.splice(told.indexOf(`rating|${s.awayRatings[x.from]}|${who(tilesNow.get(x.to))}`), 1); got.set(x.to, 1); }); }
    book.want = told; yes.forEach(y => y && (st.ticked = (st.ticked || 0) + 1));
    await D.answer(yes, first);
    if (await D.asked()) { log.push('asked again, for something it says has changed'); await D.answer(yes, first); if (await D.asked()) bad('it asks for ever'); }
    undo = before;
  }

  async function groupNow() {
    const names = [...tiles.keys()], tokens = names.map((_, i) => `t${++nt}x${seed}i${i}`); log.push(`groups of ${names.map(n => n + '=' + tiles.get(n)).join(', ')}`);
    await D.group(tokens);
    const s = await D.section(), got = things(kind, s).filter(x => x[0] === 'role' && tokens.includes(x[1])), add = [];
    if (got.length !== names.length) bad(`${got.length} roles for ${names.length} students`);
    got.forEach(([, r, n]) => { if (!tiles.has(n)) bad(`a role for ${n}, who is not on the list`); book.role.set(r, tiles.get(n)); add.push(['role', r, tiles.get(n)]); });
    if (kind === '002') names.forEach((a, i) => names.slice(i + 1).forEach(b => add.push(['met', '', tiles.get(a), tiles.get(b)])));
    if (kind === '027') names.forEach(a => add.push(['meeting', s.meetings[0].id, tiles.get(a)]));
    book.want = book.want.concat(canon(add)); undo = null; st.groupings = (st.groupings || 0) + 1;
  }
  const drop = x => { book.want = book.want.map(again); const i = book.want.indexOf(again(x)); if (i !== -1) book.want.splice(i, 1); else bad('the ledger has no ' + x); };
  for (let step = 0; step < STEPS && !fails; step++) {
    const names = [...tiles.keys()], op = R(), sec = await D.section(), waits = (sec.nameAsk || []).length, first = (sec.nameAsk || []).some(x => x.kind === 'first');
    if (op < .2 && names.length > 1 && !first) {
      /* 'Delete' is asked in this tab while the other one makes groups: asked again, and answered with No (AI-509) */
      if (D.held && R() < .4) { log.push('Delete is asked, and in the other tab:'); await D.held(true); await groupNow(); if (!await D.held(false)) bad('deleted, or asked without why, after groups were made in the other tab'); st.held = (st.held || 0) + 1; } else await groupNow();
    }
    else if (op < .34 && names.length > 1 && !first) {
      const s = await D.section(), w = whose(s), known = names.filter(n => w.by.has(n)), a = pick(known.length ? known : names), b = pick(names.filter(n => n !== a && w.by.has(n)).concat([]));
      if (!w.by.has(a)) continue;
      if (kind === '027') { if (!(s.meetings || []).length || !s.meetings[0].groups.some(g => g.assignment.some(x => x.name === a))) continue; if ((s.meetings[0].assess || []).some(x => x.name === a)) continue; await D.mark(a); book.want.push(`mark|${s.meetings[0].id}:2|${tiles.get(a)}`); log.push(`discussion mark for ${a}`); }
      else if (kind === '002' && R() < .4) {
        if (R() < .8) { const line = parse(s.names).find(x => x.name === a), v = 1 + Math.floor(R() * 5); if (line.skill) drop(`rating|${line.skill}|${tiles.get(a)}`); await D.rate(a, v); book.want.push(`rating|${v}|${tiles.get(a)}`); log.push(`rating ${v} for ${a}`); }
      } else if (b) { const t = kind === '002' && R() < .3; await D.pair(a, b, t); book.want.push(canon([[t ? 'together' : 'apart', '', tiles.get(a), tiles.get(b)]])[0]); log.push(`${t ? 'together' : 'apart'}: ${a} & ${b}`); st.pairs = (st.pairs || 0) + 1; }
      undo = null;
    } else if (op < .56) {
      const c = pick(['P1', 'P1', 'P1', 'P2', 'P3']); tiles = new Map(world[c].map(s => [s.name, s.kid])); undo = null; cls = c;
      log.push(`load ${c}: ${world[c].map(s => s.name + '=' + s.kid + '/' + s.id).join(', ')}`); st.loads = (st.loads || 0) + 1;
      await D.load(c); if (!await check('load')) break; await settled(); await answerIt(tiles);
    } else if (op < .64) {
      const next = new Map(tiles), way = R(), rated = kind === '002' ? Object.fromEntries(parse(sec.names).map(x => [x.name, x.skill])) : {};
      if (first) continue;
      if (way < .25 && names.length > 2) { const n = pick(names); next.delete(n); }
      else if (way < .45) next.set(fresh(), kid());
      else if (way < .75 && names.length) {      // one name written for another: another spelling, or another child
        const old = pick(names), k = R() < .5 ? tiles.get(old) : kid(), nw = fresh(R() < .5 ? base(old).split(' ')[1] : ''), l = [...tiles].map(e => (e[0] === old ? [nw, k] : e)); next.clear(); l.forEach(e => next.set(...e)); if (rated[old]) { drop(`rating|${rated[old]}|${tiles.get(old)}`); book.want.push(`rating|${rated[old]}|${k}`); rated[nw] = rated[old]; delete rated[old]; }
        Object.values(world).flat().filter(s => s.kid === tiles.get(old)).forEach(s => frozen.add(s.kid));
      } else {      // another class pasted over it: two new names at least, and half of the list
        const c = pick(['P1', 'P2']), old = names.map(words), nx = world[c].map(s => words(s.name)), came = nx.filter(n => !old.includes(n)).length; let i = 0; nx.forEach(n => { if (n === old[i]) i++; });
        if (!(came >= 2 && came * 2 >= nx.length && !(old.length > 2 && i === old.length))) continue;
        names.filter(n => rated[n]).forEach(n => { drop(`rating|${rated[n]}|${tiles.get(n)}`); delete rated[n]; });
        next.clear(); world[c].forEach(s => { next.set(s.name, s.kid); frozen.add(s.kid); Object.values(world).flat().filter(x => words(x.name) === words(s.name)).forEach(x => frozen.add(x.kid)); }); st.pasted = (st.pasted || 0) + 1; cls = '';
      }
      const lines = [...next.keys()].map(n => (rated[n] ? n + ', ' + rated[n] : n));
      names.filter(n => !next.has(n) && rated[n]).forEach(n => drop(`rating|${rated[n]}|${tiles.get(n)}`));      // the line is the teacher's own text
      log.push(`type ${[...next].map(e => e.join('=')).join(', ')}`); st.typed = (st.typed || 0) + 1;
      tiles = next; undo = null; await D.type(lines); if (!await check('typed')) break; await settled(); await answerIt(tiles);
    } else if (op < .68 && waits) { log.push('the question again'); await D.reopen(); await answerIt(tiles); }
    else if (op < .72 && undo && D.undo) { log.push('undo of the answer'); await D.undo(); book.want = undo.want; book.role = undo.role; tiles = undo.tiles; alias = undo.alias; open = undo.open; undo = null; st.undone = (st.undone || 0) + 1; }
    else if (op < .76 && names.length) {
      const w = whose(sec), offs = [...w.by.keys()].filter(n => !tiles.has(n)); if (!offs.length || first) continue;
      const f = pick(offs), to = names.find(n => who(tiles.get(n)) === w.kid(f)) || pick(names);
      if (!await D.same(f, to)) continue;
      open = open.filter(o => who(o.rec) !== w.kid(f)); one(w.kid(f), tiles.get(to)); const told = read(sec);
      if (kind === '002' && sec.awayRatings && sec.awayRatings[f]) { const on = parse(sec.names).find(p => p.name === to); if (on.skill) told.splice(told.indexOf(`rating|${sec.awayRatings[f]}|${who(tiles.get(to))}`), 1); }
      log.push(`${f} is the same student as ${to}`); book.want = told; undo = null; st.same = (st.same || 0) + 1;
    } else if (op < .79 && D.reload) { log.push('the page is loaded again'); await D.reload(); undo = null; if (await D.asked()) bad('it asks by itself after a reload'); }
    else {
      /* the class changes in Class Roster Hub; the tool hears of it at the next Load */
      const c = pick(['P1', 'P1', 'P2', 'P3']), l = world[c], s = pick(l), way = R(), free = s && !frozen.has(s.kid), unseen = c === 'P3' && named;
      if (way < .14 && free && s.name.indexOf(',') === -1) { const t = s.name.split(' '); s.name = t[t.length - 1] + ', ' + t.slice(0, -1).join(' '); log.push(`${c}: ${s.name} the same words`); }
      else if (way < .3 && free) { const o = s.name, n = words(o).split(' '); s.name = fresh(n[n.length - 1][0].toUpperCase() + n[n.length - 1].slice(1)); log.push(`${c}: ${o} is spelt ${s.name}`); left.push({ name: o, kid: s.kid, id: null, gone: true }); }
      else if (way < .5 && free && !unseen) { const o = { ...s }; s.kid = kid(); s.name = fresh(); left.push(o); log.push(`${c}: ${s.name}=${s.kid} typed over ${o.name}`); }
      else if (way < .6 && free && l.length > 3 && !unseen) { l.splice(l.indexOf(s), 1); left.push(s); log.push(`${c}: ${s.name} leaves`); }
      else if (way < .7 && !unseen) { const n = { kid: kid(), id: id(), name: fresh() }; l.push(n); log.push(`${c}: ${n.name}=${n.kid} comes`); }
      else if (way < .8 && left.length && !unseen) {      // a name of before is back: the same child, or another one with a new id
        const o = pick(left), taken = Object.values(world).flat().some(x => words(x.name) === words(o.name)), on = Object.values(world).flat().some(x => x.kid === o.kid);
        if (taken || frozen.has(o.kid)) continue; const own = !o.gone && !on && R() < .5;
        l.push({ kid: own ? o.kid : kid(), id: id(), name: o.name }); left.splice(left.indexOf(o), 1); log.push(`${c}: ${o.name} is back, ${own ? 'the same child' : 'another child'}`);
      } else if (way < .86 && !unseen && !l.some(x => frozen.has(x.kid))) { l.forEach(x => { x.id = id(); }); log.push(`${c}: made again, with new ids`); }
      else if (c === 'P3' && named) {      // the first ids, after a change nobody could see
        if (free && R() < .7) { const o = s.kid; s.kid = kid(); log.push(`P3: another ${s.name}=${s.kid}, was ${o}`); }
        l.forEach(x => { x.id = id(); }); named = false; log.push('P3 gets its ids');
      } else continue;
      await hub();
    }
    if (!await check('after')) break;
    st.steps = (st.steps || 0) + 1;
  }
  st.chains = (st.chains || 0) + 1;
  return !fails;
}
