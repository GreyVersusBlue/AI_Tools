// _hub-ledger.mjs: a ledger of who has what in 006, and random chains against it (AI-508), for smoke-hub-fuzz.mjs. It has none of the page's
// own rules: it knows the rows a teacher has typed on, what she answered line by line, and where everything has to be after it.
//
// A thing is { u, name, pf, sy, no }: a student with a name to go by, a pronunciation and a no-call flag, each of them a word made once
// ('g12', 's12'), so a word that turns up at another student, twice or nowhere is seen. u = the student (what 006's id stands for).
export const norm = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
export const words = s => { const t = norm(s), p = t.split(','); return p.length === 2 && p[0].trim() && p[1].trim() ? p[1].trim() + ' ' + p[0].trim() : t; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const FIRST = 'Tom Ada Nia Ben Li Ana Kai Mia Leo Zoe Sam Eva'.split(' '), LAST = 'Ek Ruiz Cole Ott Ana Li Day Kim'.split(' ');
export const POOL = FIRST.flatMap(f => LAST.filter(l => l !== f).map(l => f + ' ' + l));
/* names the Points page has something for: the question must come for them too */
export const POINTS = POOL.filter((n, i) => i % 9 === 0);

const clone = x => JSON.parse(JSON.stringify(x));
export const blank = (u, name) => ({ u, name, pf: '', sy: '', no: false });
const own = x => !!(x.pf || x.sy || x.no);

/* 'goes by “g1” there, goes by “g2” here': the answer holds although the student was given another name in the other window meanwhile */
export const tail = line => (/: (goes by|said) /.test(line) ? line.slice(line.indexOf(': ')) : line);
/* What has to be stored after a save. store = [thing] of the class now, away = [thing] archived, tab = { opened: [thing], rows: [thing], off: Set of u }.
   ask = null (what lines must there be?) or [{ from, to, yes }] the lines of the question and the answers.
   tab.take = Map(line -> yes) the answers to the question before it, about what both windows changed; .clash = the lines that have no answer yet,
   .maybe = those that may come: a flag the other window had set before the typing began. */
export function saved(store, away, tab, ask, fresh, now = store) {
  const U = l => new Map(l.map(x => [x.u, x])), S = U(now), O = U(tab.opened), M = U(tab.rows), rows = [], F = ['name', 'pf', 'sy'];
  /* two tabs: what the other one did is there, with what was changed here on top; where both changed the same thing, what was answered, else the other one's */
  const clash = [], maybe = [], off = new Set(tab.off), stay = new Set(), take = line => { const t = tab.take || new Map(), a = t.get(line) ?? t.get(tail(line)); if (a === undefined) clash.push(line); return !!a; };
  const d = (f, v) => (f === 'sy' ? 'said ' : 'goes by ') + (v ? `“${v}”` : 'nothing'), here = (s, f, m, name) => take(`${s.name}${words(name) === words(s.name) ? '' : ` (${name} here)`}: ${d(f, s[f])} there, ${d(f, m[f])} here`);
  if (!tab.file) for (const o of tab.opened) {
    const s = S.get(o.u), m = M.get(o.u);
    if (!s || (m && m.name.trim()) || tab.rows.some(x => words(x.name) === words(s.name)) || (!off.has(o.u) && has(s))) continue;
    const line = s.name + ': taken off here', sure = words(s.name) !== words(o.name) || ['pf', 'sy'].some(f => s[f] && s[f] !== o[f]);
    if (!sure && !s.no) continue;
    if (!sure && !(tab.take && tab.take.has(line))) { maybe.push(line); continue; }
    if (!take(line)) { stay.add(o.u); off.delete(o.u); }
  }
  // `now` is the list as the class shows it: `store` can also hold somebody whom another tool took off the list
  if (tab.file) rows.push(...tab.rows.map(clone));                   // a file: its names, and nothing of a screen
  else for (const m of tab.rows) {
    const o = O.get(m.u), s = S.get(m.u);
    if (stay.has(m.u)) continue;
    if (o && s) {
      const w = [m, o, s].map(x => words(x.name));
      if (w[0] && new Set(w).size === 3 && !has(s) && !take(`${o.name}: “${s.name}” there, “${m.name}” here`)) { rows.push(clone(s)); continue; }
      const r = { ...m, no: s.no, typed: {} };
      for (const f of F) { if (m[f] === o[f]) r[f] = s[f]; else if (f !== 'name' && s[f] && s[f] !== o[f] && s[f] !== m[f] && !here(s, f, m, m.name)) { r[f] = s[f]; r.typed[f] = m[f]; } }
      rows.push(r);
    }
    else if (o && F.every(f => m[f] === o[f])) continue;
    else {
      const twin = now.find(x => !O.has(x.u) && !M.has(x.u) && norm(x.name) === norm(m.name) && !rows.some(r => r.u === x.u));
      const typed = { ...m, pf: o && m.pf === o.pf ? '' : m.pf, sy: o && m.sy === o.sy ? '' : m.sy, no: o ? false : m.no };
      const t = f => (!typed[f] || (twin[f] && twin[f] !== typed[f] && !here(twin, f, typed, twin.name)) ? twin[f] : typed[f]);
      rows.push(twin ? { ...typed, u: twin.u, pf: t('pf'), sy: t('sy'), no: twin.no } : { ...typed, u: o ? 0 : m.u });
    }
  }
  if (!tab.file) for (const s of now) if ((stay.has(s.u) || (!O.has(s.u) && !M.has(s.u))) && !rows.some(r => r.u === s.u)) rows.push(clone(s));
  /* one row for a name: that of the student who has it */
  const list = [];
  for (const r of rows) {
    if (!r.name.trim()) continue;
    const i = list.findIndex(x => norm(x.name) === norm(r.name));
    if (i === -1) list.push(r); else if (S.has(r.u) && norm(S.get(r.u).name) === norm(r.name)) list[i] = r;
  }
  S.clear(); store.forEach(x => S.set(x.u, x));
  const base = store.filter(x => !off.has(x.u));
  const taken = new Set(), whose = list.map(() => null), give = (i, b) => { whose[i] = b; taken.add(b); };
  list.forEach((r, i) => { const b = base.find(x => !taken.has(x) && x.u === r.u && norm(x.name) === norm(r.name)); if (b) give(i, b); });
  list.forEach((r, i) => { const b = whose[i] ? null : base.find(x => !taken.has(x) && norm(x.name) === norm(r.name)); if (b) give(i, b); });
  list.forEach((r, i) => { const same = base.filter(x => words(x.name) === words(r.name)); if (!whose[i] && same.length === 1 && !taken.has(same[0]) && list.filter(x => words(x.name) === words(r.name)).length === 1) give(i, same[0]); });
  const left = base.filter(x => !taken.has(x)), gone0 = store.filter(x => off.has(x.u)), next = [], back = new Set(), must = [];
  /* what the row showed was its own student's; what was typed into it is for the name that stands there now */
  const put = (r, b) => {
    const s = S.get(r.u), f = k => (r.typed && r.typed[k] && s !== b ? r.typed[k] : b && s === b ? r[k] : (s && r[k] === s[k] ? '' : r[k]) || (b ? b[k] : ''));
    return { u: b ? b.u : S.has(r.u) || !r.u || away.some(x => x.u === r.u) || next.some(x => x.u === r.u) ? fresh() : r.u, name: r.name.replace(/\s+/g, ' ').trim(), pf: f('pf'), sy: f('sy'), no: b ? b.no || (!s && r.no) : !s && r.no };
  };
  list.forEach((r, i) => {
    let b = whose[i], line = null;
    if (!b && ask) line = ask.find(l => (l.kind === 'renamed' ? norm(l.to) === norm(r.name) : words(l.from) === words(r.name))) || null;
    if (!b) {
      /* a row typed over, and somebody archived or taken off whose name is typed again, must be asked about */
      const again = away.concat(gone0).filter(x => words(x.name) === words(r.name) && has(x)), mine = left.find(x => x.u === r.u);
      if (again.length) must.push([norm(again.at(-1).name), norm(r.name), 'again']); else if (mine && has(mine)) must.push([norm(mine.name), norm(r.name), 'over']);
    }
    if (line && line.yes) {
      b = line.kind === 'again' ? away.filter(x => norm(x.name) === line.from && has(x)).at(-1) : line.kind === 'removed' ? gone0.filter(x => norm(x.name) === line.from).at(-1) : left.find(x => norm(x.name) === line.from);
      if (!b) throw new Error('the question names somebody who is not free: ' + line.from);
      back.add(b.u); taken.add(b);
    }
    next.push(put(r, b));
  });
  /* a middle name put in or left out: the first and the last word are those of one who leaves and one who comes, and of nobody else of the two */
  const ends = x => { const p = words(x.name).split(' '); return p[0] + ' ' + p.at(-1); }, came = list.filter((r, i) => !whose[i]);
  if (!ask) for (const x of left) { const c = came.filter(r => ends(r) === ends(x)); if (has(x) && c.length === 1 && left.filter(y => ends(y) === ends(x)).length === 1 && !must.some(m => m[1] === norm(c[0].name))) must.push([norm(x.name), norm(c[0].name), 'middle']); }
  const gone = base.filter(x => !taken.has(x) && has(x));
  return { store: next, away: away.filter(x => !back.has(x.u) && !gone.some(g => g.u === x.u)).concat(gone.map(clone)), must, clash, maybe };
}

/* The lines of the question as { from, to, kind, yes }, those of one class: 'Tom Ek \u2192 Nia Cole (goes by g1)'. */
export function lines(asked, yes, cls, several) {
  return asked.pairs.map((t, i) => {
    let s = t.slice(0, t.indexOf(' ('));
    if (several) { if (!s.endsWith(', ' + cls)) return null; s = s.slice(0, -cls.length - 2); }
    const kind = s.endsWith(', archived and now on the list again') ? 'again' : s.endsWith(', taken off and typed again') ? 'removed' : 'renamed';
    const [from, to] = kind === 'renamed' ? s.split(' \u2192 ') : [s.slice(0, s.search(/, (archived and now|taken off and typed)/)), ''];
    return { from: norm(from), to, kind, yes: yes[i], text: t };
  }).filter(Boolean);
}

/* The list as a class shows it when it is opened: its names, each with the student who had it. */
export function view(names, store, fresh) {
  const taken = new Set(), of = names.map(() => null);
  names.forEach((n, i) => { const b = store.find(x => !taken.has(x) && norm(x.name) === norm(n)); if (b) { of[i] = b; taken.add(b); } });
  names.forEach((n, i) => { const b = store.filter(x => words(x.name) === words(n)); if (!of[i] && b.length === 1 && !taken.has(b[0]) && names.filter(x => words(x) === words(n)).length === 1) { of[i] = b[0]; taken.add(b[0]); } });
  return { rows: names.map((n, i) => (of[i] ? { ...of[i], name: n } : blank(fresh(), n))), left: store.filter(x => !taken.has(x)), of };
}
export const has = x => own(x) || POINTS.some(p => words(p) === words(x.name));
