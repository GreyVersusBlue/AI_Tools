// smoke-hub-fuzz.mjs: random chains of everything that can change who stands in a row of 006, on the real page, against _hub-ledger.mjs (AI-508).
//
//   node Tools/class-roster-hub/test/smoke-hub-fuzz.mjs   (npm run test:hub-fuzz; port 11831)      SEEDS=300 FIRST=1 TRACE=1 for more
//
// Two tabs. Names typed over, mended, respelled, exchanged; rows added, removed, moved up; the text tab; a file added to the class or in its
// place; a file for several classes; merge, move, archive a student or a class and back; a list changed by another tool; a reload; a class renamed,
// its name with odd spaces; whole lists with middle initials; the question answered line by line at random, left, overtaken by the other tab, or the
// page reloaded or the tab closed under it: what was typed and not saved has to come back after a reload, until it is saved or discarded, and nothing of it in
// another tab or on another day. Where both windows changed the same thing the page has to ask, and a line that is not ticked leaves what is stored. After every save each word a student was given must be
// at the student the ledger says, once: `lost` and `misfiled` are counted, the no-call flags apart, and a question that did not come.
import { serve, launch, prepPage } from '../../board-check/harness.mjs';
import { hands } from './_hub-hands.mjs';
import { rng, POOL, POINTS, blank, saved, lines, view, tail, has, norm, words } from './_hub-ledger.mjs';
const PORT = 11831, BASE = `http://127.0.0.1:${PORT}`, SEEDS = +(process.env.SEEDS || 12), FIRST = +(process.env.FIRST || 1), TRACE = !!process.env.TRACE;
const server = await serve(PORT), browser = await launch(), st = {}, errs = [];
const n = k => { st[k] = (st[k] || 0) + 1; };
const p0 = await prepPage(browser, BASE, { width: 1280, height: 900 }), p1 = await p0.context().newPage();
const T = [await hands(p0, BASE), await hands(p1, BASE)];
const watch = p => p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 300))); [p0, p1].forEach(watch);
const tight = x => x.replace(/ +/g, ' ').split('\n').sort().join('\n');      // the order is the page's
const clone = x => JSON.parse(JSON.stringify(x));

async function chain(seed) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], log = [];
  let u = 0, w = 0;
  const fresh = () => ++u, word = k => k + (++w), W = {}, shelf = [], tabs = [{ H: T[0], at: 0 }, { H: T[1], at: 1 }];
  const say = t => { log.push(t); if (TRACE) console.log('   ' + t); };
  const die = t => { const e = new Error(t); e.log = log; throw e; };
  const free = () => { const used = new Set(Object.values(W).flatMap(c => c.list.concat(c.away)).map(x => words(x.name)).concat(tabs.flatMap(t => (t.rows || []).map(x => words(x.name))))); return pick(POOL.filter(x => !used.has(words(x)))); };
  const respell = x => { const m = pick(['case', 'space', 'comma']); return m === 'case' ? x.toUpperCase() : m === 'space' ? x.replace(' ', '  ') : /,/.test(x) ? x : x.replace(/^(\S+) (.+)$/, '$2, $1'); };

  /* ---- the ledger's side of opening a class ---- */
  function load(t, cls) {
    const c = W[cls], v = view(c.np || c.list.map(x => x.name), c.list, fresh);
    const waits = v.left.some(has) || v.rows.some((x, i) => !v.of[i] && c.away.some(a => words(a.name) === words(x.name) && has(a)));
    if (!waits) { c.list = v.rows; c.np = null; }
    t.cls = cls; t.opened = clone(v.rows); t.rows = clone(v.rows); t.off = new Set();
  }
  const touched = t => JSON.stringify(t.rows.map(x => [x.u, x.name, x.pf, x.sy])) !== JSON.stringify(t.opened.map(x => [x.u, x.name, x.pf, x.sy]));
  /* a tab in which nothing was changed draws what the other one stored */
  function heard(by, classes) { tabs.forEach(t => { if (t !== by && classes.includes(t.cls) && W[t.cls] && !touched(t)) load(t, t.cls); }); }

  /* ---- what is typed and not saved ---- t.draft: the page says so, and has to bring it back after a reload */
  const sorted = l => l.map(x => JSON.stringify([norm(x.name), x.pf, x.sy])).sort().join(), changed = t => sorted(t.rows) !== sorted(t.opened);
  async function sync(t) {
    if (!t.draft || !W[t.cls]) return;
    t.draft = /Discard/.test(await t.H('sign'));
    if (!t.draft && changed(t)) { n('draftLost'); die('no sign of what is not saved: ' + t.rows.map(x => x.name).join(' | ')); }
  }
  /* the page has just opened cls: what is stored; after a reload (`back`) what was typed, if the class is still the one it was typed for */
  async function shown(t, cls, back) {
    const sign = await t.H('sign'), was = t.cls, c = W[was], here = new Set(c ? c.list.concat(c.away).map(x => x.u) : []);
    const due = back && t.draft && changed(t) && c && (!t.opened.length || t.opened.some(x => here.has(x.u)));
    if (!sign) { if (due) { n('draftLost'); die(`what was typed for ${was} did not come back: ${t.rows.map(x => x.name).join(' | ')}`); } load(t, cls); t.draft = false; return; }
    const names = await t.H('names');
    if (!back || !t.draft || was !== cls || tight(names.join('\n')) !== tight(t.rows.map(x => x.name).join('\n'))) { n('draftWrong'); die('on the screen and not saved, but not what was typed here: ' + names.join(' | ')); }
    n('drafts');
  }
  /* the tab is closed, whatever stands on it, and the page opened in a new one */
  async function closed(t) {
    say('  the tab is closed, and the page opened again'); n('closed');
    const ctx = t.H.page.context(), p = await ctx.newPage(); watch(p); await t.H.page.close(); t.H = T[t.at] = await hands(p, BASE); await t.H.go(); t.draft = false;
    await shown(t, await t.H('now')); await compare('closed and opened again');
  }

  async function compare(why) {
    const now = await T[0]('world'), at = {}, place = (cls, where, x) => ['pf', 'sy'].forEach(k => { if (x[k]) at[x[k]] = (at[x[k]] || []).concat(cls + '|' + where + '|' + norm(x.name)); });
    const want = {}, wantNo = [], isNo = [];
    for (const cls of Object.keys(W)) {
      if (!now[cls]) die(why + ': the class ' + cls + ' is gone');
      Object.values(now[cls].list).forEach(x => { place(cls, 'list', x); if (x.no) isNo.push(cls + '|list|' + norm(x.name)); });
      now[cls].away.forEach(x => { place(cls, 'away', x); if (x.no) isNo.push(cls + '|away|' + norm(x.name)); if (x.unlisted) die(why + ': ' + x.name + ' has a record in the archive and no name there'); });
      if (W[cls].np) { now[cls].waiting.forEach(x => { place(cls, 'list', x); if (x.no) isNo.push(cls + '|list|' + norm(x.name)); }); }
      W[cls].list.forEach(x => { ['pf', 'sy'].forEach(k => { if (x[k]) want[x[k]] = cls + '|list|' + norm(x.name); }); if (x.no) wantNo.push(cls + '|list|' + norm(x.name)); });
      W[cls].away.forEach(x => { ['pf', 'sy'].forEach(k => { if (x[k]) want[x[k]] = cls + '|away|' + norm(x.name); }); if (x.no) wantNo.push(cls + '|away|' + norm(x.name)); });
      if (!W[cls].np) {
        const a = now[cls].order.map(norm).sort().join(), b = W[cls].list.map(x => norm(x.name)).sort().join();
        if (a !== b) die(`${why}: the list of ${cls} is ${now[cls].order.join(', ')} and should be ${W[cls].list.map(x => x.name).join(', ')}`);
        const c = now[cls].away.map(x => norm(x.name)).sort().join(), d = W[cls].away.map(x => norm(x.name)).sort().join();
        if (c !== d) die(`${why}: archived in ${cls}: ${c}; should be ${d}`);
      }
    }
    for (const k of Object.keys(want)) {
      if (!at[k]) { n('lost'); die(`${why}: ${k} of ${want[k]} is lost`); }
      if (at[k].length !== 1 || at[k][0] !== want[k]) { n('misfiled'); die(`${why}: ${k} is at ${at[k].join(' and ')}, and should be at ${want[k]}`); }
      delete at[k];
    }
    if (Object.keys(at).length) { n('misfiled'); die(`${why}: ${Object.entries(at).map(x => x.join(' at ')).join('; ')}: nobody should have it`); }
    /* a list that another tool changed: a name written another way there is the same student's */
    const no = l => l.filter(x => !Object.keys(W).some(c => W[c].np && x.startsWith(c + '|'))).sort().join('; ');
    if (no(wantNo) !== no(isNo)) { n(no(isNo).length < no(wantNo).length ? 'flagLost' : 'flagMisfiled'); die(`${why}: no-call at ${no(isNo)}; should be at ${no(wantNo)}`); }
  }

  /* A press that saves. jobs() = [{ cls, tab }] the classes it saves; then(ok) what else it does in the ledger. */
  async function commit(t, press, jobs, then, busy) {
    const before = await t.H('store'); let q, asks = 0; t.take = new Map();
    await press();
    for (;;) {
      q = await t.H('asked');
      const js = jobs(), several = js.length > 1;
      const run = ls => js.map(j => { const c = W[j.cls] || { list: [], away: [] }, v = c.np ? view(c.np, c.list, fresh) : null; if (v) v.rows.forEach((x, i) => { if (!v.of[i]) { const o = j.tab.opened.find(y => norm(y.name) === norm(x.name)); if (o) x.u = o.u; } }); return saved(c.list, c.away, j.tab, ls && ls(j.cls), fresh, v ? v.rows : c.list); });
      const first = run(null), clash = first.flatMap(x => x.clash), maybe = first.flatMap(x => x.maybe), both = !!q && q.title === 'Changed in another window too';
      const lineOf = x => x.replace(/: changed there \(.*\), taken off the list here$/, ': taken off here'), asked = both ? q.pairs.map(lineOf) : [];
      if (clash.some(x => !asked.includes(x)) || asked.some(x => !clash.includes(x) && !maybe.includes(x))) { n('unasked'); die(`changed in both windows: ${clash.join(' / ')} (perhaps ${maybe.join(' / ')}); asked: ${asked.join(' / ')}; the page says: ${await t.H('said')}`); }
      const must = both ? [] : first.flatMap((x, i) => x.must.map(m => [...m, js[i].cls]));
      if (must.length && !q) { n('unasked'); die('no question about ' + JSON.stringify(must) + '; the page says: ' + await t.H('said')); }
      if (q) {
        const all = both ? q.pairs : js.flatMap(j => lines(q, q.pairs.map(() => false), j.cls, several));
        if (all.length !== q.pairs.length) die('a line that cannot be read: ' + q.pairs.join(' / '));
        must.forEach(m => { if (!all.some(l => l.from === m[0])) { n('unasked'); die('not asked about ' + m.join(', ') + ': ' + q.pairs.join(' / ')); } });
        if (q.ticked) die('something is ticked');
        if (await t.H('store') !== before && !busy) die('something was stored while the question stands');
        if (!asks++) n('asked');
        n('questions');
        /* the other tab saves something while the question is open */
        const o = tabs.find(x => x !== t);
        if (!busy && r() < 0.12 && !(await o.H('asked')) && o.cls && W[o.cls]) {
          say('  meanwhile, in the other tab:'); busy = true; n('meanwhile');
          await step(o, pick(['over', 'add', 'detail', 'del'])); await save(o, true);
        }
        if (r() < 0.1) {
          n('left'); const again = r() < 0.6, kept = async () => (await t.H('store')).split('\u0001').filter((x, i) => i !== 3).join('\n'), s = await kept(), file = await t.H('importing'), np = Object.values(W).some(c => c.np);
          if (again && !file) { t.draft = true; say('  reload while the question stands'); await t.H.reload(); await shown(t, await t.H('now'), true); } else await closed(t);
          if (await kept() !== s && !np) die('stored by closing the tab');
          return false;
        }
        if (r() < 0.15) {
          n('left'); say('  not now');
          const s = await t.H('store');
          if (r() < 0.5) await t.H('answer', null); else await t.H.page.keyboard.press('Escape');
          await t.H.page.waitForTimeout(8);
          if (await t.H('store') !== s) die('stored after "Not now"');
          await t.H.page.waitForTimeout(80); heard(null, [t.cls]);
          if (await t.H('importing')) { await t.H('importStop'); return false; }
          if (!/Nothing is saved yet/.test(await t.H('said'))) die('it does not say that nothing is saved: ' + await t.H('said'));
          const l = (await t.H('names')).join('\n'); if (tight(l) !== tight(t.rows.map(x => x.name).join('\n'))) die(`the text is not there any more: ${l.replace(/\n/g, ' | ')}; the ledger has ${t.rows.map(x => x.name).join(' | ')}`);
          if (await t.H('sign') !== 'Not saved yet.' + (changed(t) || /Discard/.test(await t.H('sign')) ? ' [Discard]' : '')) die('no "Not saved yet" with Discard beside the button');
          t.draft = true; await sync(t);
          const k = r(); if (k < 0.5) await step(t, 'reload'); else if (k < 0.6) await closed(t); else if (k < 0.7) await step(t, 'discard');
          return false;
        }
        const k = r(), yes = q.pairs.map(() => (k < 0.3 ? false : k < 0.5 ? true : r() < 0.5));
        say('  asked: ' + q.pairs.map((x, i) => (yes[i] ? '[x] ' : '[ ] ') + x).join(' / ')); yes.forEach(y => y && n('ticked'));
        await t.H('answer', yes);
        if (both) { n('bothChanged'); asked.forEach((x, i) => t.take.set(tail(x), yes[i])); continue; }
        const again = await t.H('asked');
        if (again) { if (again.title !== 'Changed in another window too' && !/another tab meanwhile/.test(again.text)) die('asked twice without a reason'); n('askedAgain'); continue; }
        /* the other tab took away what the question was about: it is saved without the answer, and the page says so */
        const void_ = /your answer was not needed any more/.test(await t.H('said')); if (void_) n('voided');
        const got = run(cls => (void_ ? [] : lines(q, yes, cls, several)));
        js.forEach((j, i) => { W[j.cls] = { list: got[i].store, away: got[i].away, np: null }; });
      } else { const got = run(() => []); js.forEach((j, i) => { W[j.cls] = { list: got[i].store, away: got[i].away, np: null }; }); }
      break;
    }
    n('saves'); if (!jobs()[0].tab.file) t.draft = false;
    const extra = (then && await then()) || [];
    if (W[t.cls] && !(jobs()[0].tab.file && !jobs().some(j => j.cls === t.cls))) { if (jobs()[0].tab.file) await shown(t, t.cls); else load(t, t.cls); }      // a file for other classes leaves this one as it is on the screen
    heard(t, jobs().map(j => j.cls).concat(extra));
    await t.H.page.waitForTimeout(70);                              // the other tab hears of it
    await compare(log.at(-1));
    return true;
  }
  const save = (t, busy) => { say('save ' + t.cls); return commit(t, () => t.H('save'), () => [{ cls: t.cls, tab: t }], null, busy); };

  /* the names of a text or a file on the screen: whoever is there keeps the row, then whoever is in the stored class */
  function adopt(t, names) {
    const l = names.filter((x, i) => x.trim() && names.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).map(x => x.replace(/\s+/g, ' ').trim());
    const a = view(l, t.rows.filter(x => x.name.trim()), () => 0), here = new Set(t.rows.map(x => x.u));
    const rest = l.filter((x, i) => !a.of[i]), b = view(rest, t.opened.filter(x => !here.has(x.u) && !t.off.has(x.u)), fresh); let j = 0;
    t.rows = l.map((x, i) => (a.of[i] ? a.rows[i] : { ...b.rows[j++], no: false }));
  }

  /* the ledger does not say in which order the list stands: that is read off the page, and who stands there is not */
  async function sameOrder(t) {
    const l = await t.H('names'), left = t.rows.slice(), out = l.map(x => { const i = left.findIndex(y => norm(y.name) === norm(x)); return i === -1 ? null : left.splice(i, 1)[0]; });
    if (left.length || out.includes(null)) die(`the page shows ${l.join(' | ')}; the ledger has ${t.rows.map(x => x.name).join(' | ')}`);
    if (!touched(t)) t.opened = clone(out);          // the page drew it in this order, nobody moved a row
    t.rows = out;
  }
  async function step(t, kind) { await act(t, kind); await sync(t); }
  async function act(t, kind) {
    await sameOrder(t);
    const H = t.H, i = Math.floor(r() * t.rows.length), x = t.rows[i], others = Object.keys(W).filter(c => c !== t.cls), saveOf = () => [{ cls: t.cls, tab: t }];
    const type = async (k, name) => { say(`type ${t.rows[k].name} > ${name}`); await H('name', k, name); t.rows[k].name = name; };
    if (kind === 'over' && x) await type(i, r() < 0.2 && W[t.cls].away.length ? pick(W[t.cls].away).name : r() < 0.15 && others.length && W[others[0]].list.length ? pick(W[others[0]].list).name : r() < 0.12 ? pick(t.opened.length ? t.opened : [{ name: free() }]).name : free());
    else if (kind === 'mend' && x) await type(i, x.name.replace(/(\S)$/, '$1$1'));
    else if (kind === 'respell' && x) await type(i, respell(x.name));
    else if (kind === 'order' && x) await type(i, x.name.replace(',', '').split(' ').reverse().join(' '));
    else if (kind === 'clear' && x) await type(i, '');
    else if (kind === 'swap' && t.rows.length > 1) { const j = (i + 1) % t.rows.length, a = x.name, b = t.rows[j].name; await type(i, b); await type(j, a); n('swaps'); }
    else if (kind === 'add') { const name = r() < 0.3 && W[t.cls].away.length ? pick(W[t.cls].away).name : r() < 0.3 && t.opened.length ? pick(t.opened).name : free(); say('add ' + name); await H('add', name); t.rows.push(blank(fresh(), name)); }
    else if (kind === 'del' && x) { say('remove ' + x.name); await H('del', i); const o = t.opened.find(y => y.u === x.u); if (o && words(o.name) === words(x.name)) { t.off.add(x.u); n('removed'); } t.rows.splice(i, 1); }
    else if (kind === 'up' && i > 0) { await H('up', i); t.rows.splice(i - 1, 0, t.rows.splice(i, 1)[0]); }
    else if (kind === 'detail' && x) { const k = pick(['pf', 'sy']), v = word(k === 'pf' ? 'g' : 's'); say(`${k} of ${x.name}: ${v}`); await H('detail', i, k, v); x[k] = v; }
    else if (kind === 'flag' && x) {
      const c = W[t.cls], s = c.list.find(y => y.u === x.u), can = !!s && words(s.name) === words(x.name);
      say('no call for ' + (x.name || 'a row')); await H('flag', i); const said = await H('said');
      if (!can) { if (!/is not saved yet, so the flag was not set/.test(said)) die('a flag on a row that is not saved: ' + said); n('flagRefused'); }
      else { s.no = !s.no; tabs.forEach(y => ['rows', 'opened'].forEach(l => y[l] && (y === t || l === 'rows') && y.cls === t.cls && y[l].forEach(z => { if (z.u === s.u) z.no = s.no; }))); }
    } else if (kind === 'text' || kind === 'file') {
      let l = t.rows.map(y => y.name).filter(y => y.trim()); const how = pick(['one', 'one', 'two', 'drop', 'more', 'shuffle', 'all', 'order', 'middle', 'middle']);
      const k = Math.floor(r() * l.length);
      if (how === 'one' && l.length) l[k] = r() < 0.5 ? l[k] + 'e' : free(); else if (how === 'two' && l.length > 1) { l[k] = free(); l[(k + 1) % l.length] = free(); }
      else if (how === 'drop') l.splice(k, 1); else if (how === 'more') l.splice(k, 0, free()); else if (how === 'shuffle') l.sort(() => r() - 0.5); else if (how === 'order' && l.length) l[k] = l[k].replace(',', '').split(' ').reverse().join(' ');
      else if (how === 'middle') l = l.map(y => { const p = y.split(' '); return /,/.test(y) || p.length < 2 || r() < 0.15 ? y : p.length > 2 ? p[0] + ' ' + p.at(-1) : `${p[0]} ${pick(['B.', 'M.', 'Q'])} ${p[1]}`; });
      else if (how === 'all') { l = [free(), free(), free(), free()]; if (r() < 0.5 && t.opened.length) l.push(pick(t.opened).name); }
      if (!l.length) return;
      if (kind === 'text') { say('text ' + how + ': ' + l.join(' | ')); await H('text', l); await H('tab', 'list'); adopt(t, l); n('texts'); }
      else {
        const replace = r() < 0.6; say(`file ${how}, ${replace ? 'in place of the list' : 'added'}: ${l.join(' | ')}`); await H.files([{ name: 'x.csv', rows: [['Name']].concat(l.map(y => [y])) }], { replace });
        const f = l.map(flip); adopt(t, replace ? f : t.rows.map(y => y.name).concat(f)); n('imports');
      }
    } else if (kind === 'merge' && others.length) { const from = pick(others), c = W[from]; say('merge ' + from); if (!(c.np || c.list).length) return; await H('merge', from); adopt(t, t.rows.map(y => y.name).concat(c.np || c.list.map(y => y.name))); n('merges'); }
    else if (kind === 'files') {
      const g = ['P1', 'P2', 'P3'].filter(() => r() < 0.6).map(cls => { const c = W[cls], l = c ? (c.np || c.list.map(y => y.name)).slice() : [free(), free()]; l.forEach((y, k) => { if (r() < 0.25) l[k] = r() < 0.5 ? y + 'n' : free(); }); if (r() < 0.3) l.push(free()); if (r() < 0.3) l.shift(); return [cls, l.map(flip).filter((y, k, a) => a.findIndex(z => norm(z) === norm(y)) === k)]; }).filter(y => y[1].length);
      if (!g.length) return;
      say('a file for ' + g.map(y => y[0] + ': ' + y[1].join(' | ')).join('; ')); n('files');
      const jobs = g.map(([cls, l]) => ({ cls, tab: { opened: [], rows: l.map(y => blank(0, y)), off: new Set(), file: true } }));
      await commit(t, () => H.files([{ name: 'all.csv', rows: [['Name', 'Class']].concat(g.flatMap(([cls, l]) => l.map(y => [y, cls]))) }], { split: true }), () => jobs, null);
    } else if (kind === 'archive' && x && x.name.trim()) {
      const name = norm(x.name); say('archive ' + x.name); n('archived');
      await commit(t, () => H('arch', i), saveOf, () => { const c = W[t.cls], k = c.list.findIndex(y => norm(y.name) === name); if (k !== -1) c.away.push(c.list.splice(k, 1)[0]); });
    } else if (kind === 'restore') {
      const l = await H('archived'), k = Math.floor(r() * l.length); if (!l.length || l.filter(y => norm(y) === norm(l[k])).length > 1) return;
      const name = norm(l[k]); say('restore ' + l[k]); n('restored');
      await commit(t, () => H('restore', k), saveOf, () => { const c = W[t.cls], a = c.away.findIndex(y => norm(y.name) === name); if (a !== -1 && !c.list.some(y => norm(y.name) === name)) c.list.push(c.away.splice(a, 1)[0]); });
    } else if (kind === 'move' && x && x.name.trim()) {
      const typed = pick(['P1', 'P2', 'P3', 'N  4', ' N 5  b '].filter(c => clean(c) !== t.cls)), to = clean(typed), name = norm(x.name); say(`move ${x.name} to ${to}`); n('moves');
      await H('tick', i);
      await commit(t, () => H('move', Object.keys(W).includes(to) ? to : typed), saveOf, () => {
        const c = W[t.cls], k = c.list.findIndex(y => norm(y.name) === name), d = W[to] || (W[to] = { list: [], away: [] }); if (k === -1) return [];
        const y = c.list[k], twin = (d.np || d.list.map(z => z.name)).some(z => norm(z) === name);
        if (twin && !d.list.some(z => z.u === y.u)) return []; c.list.splice(k, 1); if (!twin) { d.list.push(y); if (d.np) d.np.push(y.name); } return [to];
      });
      await t.H('untick');
    } else if (kind === 'elsewhere') {                                  // the Name Picker changes the list, and knows nothing of ids
      const c = W[t.cls], l = (c.np || c.list.map(y => y.name)).slice(), k = Math.floor(r() * l.length); if (!l.length) return;
      if (r() < 0.6) l[k] = r() < 0.5 ? l[k] + 'a' : free(); else l.splice(k, 1);
      say(`another tool: ${t.cls} is ${l.join(' | ')}`); n('elsewhere');
      await tabs.find(y => y !== t).H.page.evaluate(([c, l]) => { const a = JSON.parse(localStorage.getItem('np_rosters')); a[c] = l; localStorage.setItem('np_rosters', JSON.stringify(a)); }, [t.cls, l]);
      c.np = l; tabs.forEach(y => { if (y.cls === t.cls) y.stale = true; }); for (const y of tabs) await open(y, y.cls);
    } else if (kind === 'reload') { say('reload'); n('reloads'); const back = await H('said'); await H.reload(); const s = await H('said'); if (t.draft && !/are back on the screen|is not put back/.test(s)) die('the page does not say what became of the text: ' + s + ' / ' + back); await shown(t, await H('now'), true); await compare('reload'); }
    else if (kind === 'discard') { if (!t.draft) return; say('discard'); n('discarded'); await H('discard'); await shown(t, t.cls); await compare('discard'); }
    else if (kind === 'close') await closed(t);
    else if (kind === 'both' && x && x.name.trim()) {                   // typed here, and the same student changed and saved in the other tab before this one saves
      const o = tabs.find(y => y !== t); if (touched(o) || o.draft || W[t.cls].np) return;
      if (o.cls !== t.cls || o.stale) { o.stale = false; await open(o, t.cls); } await sameOrder(o);
      const k = o.rows.findIndex(y => y.u === x.u); if (k === -1) return;
      const how = pick(['pf', 'sy', 'del', 'del', 'name', 'flag']), v = word(how === 'sy' ? 's' : 'g'), f = how === 'sy' ? 'sy' : 'pf'; n('both');
      if (how === 'del') { say('remove ' + x.name); await H('del', i); const y = t.opened.find(z => z.u === x.u); if (y && words(y.name) === words(x.name)) t.off.add(x.u); t.rows.splice(i, 1); }
      else if (how === 'name') await type(i, free()); else { say(`${f} of ${x.name}: ${v}`); await H('detail', i, f, v); x[f] = v; }
      say('  and in the other tab:'); const z = o.rows[k];
      if (how === 'flag') { await act(o, 'flag'); return; }
      if (how === 'name') { const m = free(); say(`type ${z.name} > ${m}`); await o.H('name', k, m); z.name = m; } else { const m = word(f === 'pf' ? 'g' : 's'); say(`${f} of ${z.name}: ${m}`); await o.H('detail', k, f, m); z[f] = m; }
      await save(o, true); if (r() < 0.7 && W[t.cls]) await save(t);
    }
    else if (kind === 'rename') {
      const o = tabs.find(y => y !== t), cls = t.cls, typed = pick(['Q  7', ' Q 8 ', 'Period 3   Bio', 'R\u00a0 9']), to = clean(typed); if (W[to] || o.cls === cls && (touched(o) || o.draft)) return;
      say(`rename ${cls} to ${JSON.stringify(typed)}`); n('renames'); await H('rename', typed); if (await H('now') !== to) die('the class is called ' + await H('now'));
      W[to] = W[cls]; delete W[cls]; t.cls = to; await sync(t); if (o.cls === cls) { await o.H.reload(); await shown(o, await o.H('now')); } await H.page.waitForTimeout(70); await compare('the class is renamed');
    }
    else if (kind === 'class') {
      const o = tabs.find(y => y !== t); if (Object.keys(W).length < 2 || touched(o) || o.draft) return;
      say('archive the class ' + t.cls); n('classes');
      const cls = t.cls;
      if (!await commit(t, () => H('archiveClass'), saveOf, async () => { await H('ok'); shelf.unshift({ name: cls, c: W[cls] }); delete W[cls]; return [cls]; })) return;
      t.cls = await H('now'); await shown(t, t.cls); await o.H.reload(); await shown(o, await o.H('now')); await compare('the class is archived');
      if (r() < 0.8) { const s = shelf.shift(); say('restore the class'); await H('restoreClass', 0); W[s.name] = s.c; await shown(t, s.name); await o.H.reload(); await shown(o, await o.H('now')); await compare('the class is back'); }
    }
  }
  function flip(y) { const p = y.split(','); return p.length > 1 ? (p.slice(1).join(',').trim() + ' ' + p[0].trim()).trim() : y; }
  async function open(t, cls) { await t.H.page.waitForTimeout(70); if (await t.H('now') === cls) { await t.H('open', cls); } else await t.H('open', cls); await shown(t, cls); }
  function clean(y) { return y.replace(/\s+/g, ' ').trim(); }

  /* ---- the chain ---- */
  await T[1].page.goto('about:blank'); await T[0].page.goto(BASE + '/manifest.json'); const p0 = T[0].page; await p0.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await p0.evaluate(l => localStorage.setItem('behavior-points-tracker-sections', JSON.stringify({ sets: { All: { namesText: '', log: l.map(x => ({ name: x, delta: 1 })) } } })), POINTS);
  await T[0].go();
  for (const cls of ['P1', 'P2']) {
    const l = []; while (l.length < 4) { const x = pick(POOL); if (!l.includes(x)) l.push(x); }
    W[cls] = { list: [], away: [] }; await T[0]('newClass', cls); await T[0]('text', l); await T[0]('save'); await T[0]('tab', 'list'); W[cls].list = l.map(x => blank(fresh(), x));
    load(tabs[0], cls);
    for (let i = 0; i < l.length; i++) { for (const k of ['pf', 'sy']) if (r() < 0.45) { const v = word(k === 'pf' ? 'g' : 's'); await T[0]('detail', i, k, v); tabs[0].rows[i][k] = v; } if (r() < 0.3) { await T[0]('flag', i); W[cls].list[i].no = true; } }
    await save(tabs[0]);
  }
  await T[1].go(); load(tabs[1], await T[1]('now'));
  const KINDS = 'over over over mend respell order clear swap add del up detail detail flag flag text text file files merge archive restore restore move elsewhere reload class rename close text file discard both both both'.split(' ');
  for (let k = 0; k < 16; k++) {
    const t = r() < 0.65 ? tabs[0] : tabs[1];
    if (!W[t.cls]) { await t.H.reload(); await shown(t, await t.H('now')); }
    if (r() < 0.08) { const c = pick(Object.keys(W)); say('open ' + c); await open(t, c); }
    await step(t, pick(KINDS)); n('steps');
    if (r() < 0.5 && W[t.cls]) await save(t);
  }
  for (const t of tabs) if (W[t.cls]) { await save(t); }
  for (const t of tabs) { await t.H.reload(); } await compare('at the end, after a reload');
  n('chains');
}

let failed = 0;
for (let s = FIRST; s < FIRST + SEEDS; s++) {
  if (TRACE) console.log('seed ' + s);
  try { await chain(s); } catch (e) { failed++; console.log(`  FAIL seed ${s}: ${TRACE || !e.log ? e.stack : e.message}`); if (e.log && process.env.LOG) console.log('     ' + e.log.slice(-12).join('\n     ')); }
  if (errs.length) { failed++; console.log('  FAIL page error: ' + errs.splice(0).join(' | ')); }
}
console.log(Object.entries(st).map(x => x.join(' ')).join(', '));
console.log(`lost ${st.lost || 0}, misfiled ${st.misfiled || 0}, flags lost ${st.flagLost || 0}, flags misfiled ${st.flagMisfiled || 0}, typing lost ${st.draftLost || 0}, not asked ${st.unasked || 0}`);
await browser.close(); await server.close();
console.log(failed ? `FAIL ${failed}` : `PASS ${st.chains} chains`); process.exit(failed ? 1 : 0);
