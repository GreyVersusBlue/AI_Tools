// smoke-hub-fuzz.mjs: random chains of everything that can change who stands in a row of 006, on the real page, against _hub-ledger.mjs (AI-508).
//
//   node Tools/class-roster-hub/test/smoke-hub-fuzz.mjs   (npm run test:hub-fuzz; port 11831)      SEEDS=300 FIRST=1 TRACE=1 for more
//
// Two tabs. Names typed over, mended, respelled, exchanged; rows added, removed, moved up; the text tab; a file added to the class or in its
// place; a file for several classes; merge, move, archive a student or a class and back; a list changed by another tool; a reload; a class renamed,
// its name with odd spaces; whole lists with middle initials; the question answered line by line at random, left, overtaken by the other tab, or the
// page reloaded or the tab closed under it: what was typed and not saved has to come back after a reload, until it is saved or discarded, and nothing of it in
// another tab or on another day. Where both windows changed the same thing the page has to ask, and a line that is not ticked leaves what is stored. After every save each word a student was given must be
// at the student the ledger says, once, and its period, course and year at the class: `lost` and `misfiled` are counted, the no-call flags apart, and a question that did not come.
// The boxes of New roster, Rename onto another class, Move to a new roster, Clear the flags and Delete are answered, refused, and left standing while the
// other tab saves something (AI-510); and the class that is open in one tab is renamed or deleted in the other, with something typed in the first.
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
    t.cls = cls; t.opened = clone(v.rows); t.rows = clone(v.rows); t.off = new Set(); t.meta = c.meta.slice(); t.om = c.meta.slice();
  }
  /* the boxes for period, course and year: t.meta what stands in them, t.om what stood there before the typing, c.meta what is stored */
  const BOX = ['Period', 'Course', 'School year'], metaLine = l => /^(Period|Course|School year): “/.test(l), typedMeta = t => t.meta.some((v, i) => v !== t.om[i]);
  const metaClash = t => BOX.map((b, i) => { const there = W[t.cls].meta[i], v = t.meta[i]; return v !== t.om[i] && there && there !== t.om[i] && there !== v ? `${b}: “${there}” there, ${v ? `“${v}”` : 'nothing'} here` : null; });
  /* a save of the list alone leaves what was typed there, and what stood there before it */
  function keepMeta(t, was) { was.meta.forEach((v, i) => { if (v !== was.om[i]) { t.meta[i] = v; if (v !== W[t.cls].meta[i]) t.om[i] = was.om[i]; } }); }
  const touched = t => !!t.naming || typedMeta(t) || JSON.stringify(t.rows.map(x => [x.u, x.name, x.pf, x.sy])) !== JSON.stringify(t.opened.map(x => [x.u, x.name, x.pf, x.sy]));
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
    if (Object.keys(now).filter(c => c[0] !== '#').sort().join() !== Object.keys(W).sort().join()) die(`${why} (${await T[0]('said')} / ${await T[1]('said')}): the classes are ${Object.keys(now).join()}; should be ${Object.keys(W).join()}`);
    for (const cls of Object.keys(W)) {
      if (now[cls].meta.join('|') !== W[cls].meta.join('|')) { n('metaLost'); die(`${why}: period, course and year of ${cls} are ${now[cls].meta.join(', ')}; should be ${W[cls].meta.join(', ')}`); }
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
  async function commit(t, press, jobs, then, busy, form) {
    let before = await t.H('store'), q, asks = 0, overtaken = false; t.take = new Map(); const mtake = new Map();
    const at = await press(); if (at === false) return false; if (typeof at === 'string') before = at;      // stored by the other tab while a box stood
    for (;;) {
      q = await t.H('asked');
      /* everybody was moved out of a class in the other tab, and nothing else tells it from another one of its name: asked, and here left */
      if (q && /^Is this still the same/.test(q.title)) {
        n('maybeAnother'); say('  is it still the same class? left');
        if (await t.H('store') !== before && !busy) die('something was stored while the question stands');
        await t.H('answer', null); await t.H.page.waitForTimeout(80); heard(null, [t.cls]);
        if (await t.H('importing')) await t.H('importStop');
        t.draft = true; await sync(t); return false;
      }
      const js = jobs(), several = js.length > 1;
      const run = ls => js.map(j => { const c = W[j.cls] || { list: [], away: [] }, v = c.np ? view(c.np, c.list, fresh) : null; if (v) v.rows.forEach((x, i) => { if (!v.of[i]) { const o = j.tab.opened.find(y => norm(y.name) === norm(x.name)); if (o) x.u = o.u; } }); return saved(c.list, c.away, j.tab, ls && ls(j.cls), fresh, v ? v.rows : c.list); });
      const first = run(null), clash = first.flatMap(x => x.clash), maybe = first.flatMap(x => x.maybe), both = !!q && q.title === 'Changed in another window too';
      const lineOf = x => x.replace(/: changed there \(.*\), taken off the list here$/, ': taken off here'), asked = both ? q.pairs.filter(l => !metaLine(l)).map(lineOf) : [], mline = both ? q.pairs.filter(metaLine) : [], mdue = form ? metaClash(t).filter(l => l && !mtake.has(l)) : [];
      if (mline.join('/') !== mdue.join('/')) { n('unasked'); die(`boxes changed in both windows: ${mdue.join(' / ')}; asked: ${mline.join(' / ')}; the page says: ${await t.H('said')}`); }
      if (clash.some(x => !asked.includes(x)) || asked.some(x => !clash.includes(x) && !maybe.includes(x) && !(overtaken && t.take.has(x)))) { n('unasked'); die(`changed in both windows: ${clash.join(' / ')} (perhaps ${maybe.join(' / ')}); asked: ${asked.join(' / ')}; the page says: ${await t.H('said')}`); }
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
          say('  meanwhile, in the other tab:'); busy = overtaken = true; n('meanwhile');
          await step(o, pick(['over', 'add', 'detail', 'del'])); await save(o, true);
        }
        const leave = () => { if (W[t.cls] && W[t.cls].unborn) delete W[t.cls]; };      // made again only when it is saved
        if (r() < 0.1) {
          leave(); n('left'); const again = r() < 0.6, kept = async () => (await t.H('store')).split('\u0001').filter((x, i) => i !== 3).join('\n'), s = await kept(), file = await t.H('importing'), np = Object.values(W).some(c => c.np);
          if (again && !file) { t.draft = true; say('  reload while the question stands'); await t.H.reload(); await shown(t, await t.H('now'), true); } else await closed(t);
          if (await kept() !== s && !np) die('stored by closing the tab');
          return false;
        }
        if (r() < 0.15) {
          leave(); n('left'); say('  not now');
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
        if (both) { n('bothChanged'); q.pairs.forEach((x, i) => { if (metaLine(x)) { mtake.set(x, yes[i]); n('bothBoxes'); } else t.take.set(tail(lineOf(x)), yes[i]); }); continue; }
        const again = await t.H('asked');
        if (again) { if (again.title !== 'Changed in another window too' && !/another tab meanwhile/.test(again.text)) die('asked twice without a reason'); n('askedAgain'); continue; }
        /* the other tab took away what the question was about: it is saved without the answer, and the page says so */
        const void_ = /your answer was not needed any more/.test(await t.H('said')); if (void_) n('voided');
        const got = run(cls => (void_ ? [] : lines(q, yes, cls, several)));
        js.forEach((j, i) => { W[j.cls] = { list: got[i].store, away: got[i].away, np: null, meta: (W[j.cls] || { meta: ['', '', ''] }).meta }; });
      } else { const got = run(() => []); js.forEach((j, i) => { W[j.cls] = { list: got[i].store, away: got[i].away, np: null, meta: (W[j.cls] || { meta: ['', '', ''] }).meta }; }); }
      break;
    }
    n('saves'); if (!jobs()[0].tab.file) t.draft = false;
    const boxesWere = { meta: t.meta.slice(), om: t.om.slice() }, file = jobs()[0].tab.file;
    if (form) { const c = metaClash(t); W[t.cls].meta = t.meta.map((v, i) => (v === t.om[i] || (c[i] && !mtake.get(c[i])) ? W[t.cls].meta[i] : v)); }
    const extra = (then && await then()) || [];
    if (W[t.cls] && !(jobs()[0].tab.file && !jobs().some(j => j.cls === t.cls))) { if (jobs()[0].tab.file) await shown(t, t.cls); else { load(t, t.cls); if (!form && !file) keepMeta(t, boxesWere); } }      // a file for other classes leaves this one as it is on the screen
    heard(t, jobs().map(j => j.cls).concat(extra));
    await t.H.page.waitForTimeout(70);                              // the other tab hears of it
    await compare(log.at(-1));
    return true;
  }
  const save = (t, busy) => { say('save ' + t.cls); return commit(t, () => t.H('save'), () => [{ cls: t.cls, tab: t }], null, busy, true); };

  /* the names of a text or a file on the screen: whoever is there keeps the row, then whoever is in the stored class */
  function adopt(t, names) {
    const l = names.filter((x, i) => x.trim() && names.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).map(x => x.replace(/\s+/g, ' ').trim());
    const a = view(l, t.rows.filter(x => x.name.trim()), () => 0), here = new Set(t.rows.map(x => x.u));
    const rest = l.filter((x, i) => !a.of[i]), b = view(rest, t.opened.filter(x => !here.has(x.u) && !t.off.has(x.u)), fresh); let j = 0;
    t.rows = l.map((x, i) => (a.of[i] ? a.rows[i] : { ...b.rows[j++], no: false }));
  }

  /* the ledger does not say in which order the list stands: that is read off the page, and who stands there is not */
  async function sameOrder(t) {
    const b = await t.H('boxes'); if (b.join('|') !== t.meta.join('|')) die(`the boxes of ${t.cls} show ${b.join(', ')}; typed or stored: ${t.meta.join(', ')}`);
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
      await H('untick'); await H('tick', i);
      await commit(t, () => H('move', Object.keys(W).includes(to) ? to : typed), saveOf, moved(t, to, t.opened.some(y => y.u === x.u && words(y.name) === words(x.name)) ? x : null, name));
      await t.H('untick');
    } else if (kind === 'meta') { const k = Math.floor(r() * 3), v = r() < 0.15 ? '' : word('m'); say(`${BOX[k]} ${v}`); await H('period', k, v); t.meta[k] = v; n('boxes'); }
    else if (kind === 'metaBoth') {                                     // typed here, another one saved there, a press that saves the list alone, and then the Save
      const o = tabs.find(y => y !== t); if (touched(o) || o.draft || o.cls !== t.cls || W[t.cls].np) return;
      const k = Math.floor(r() * 3), a = word('m'), b = word('m'); say(`${BOX[k]} ${a}, and in the other tab ${b}`); await H('period', k, a); t.meta[k] = a; await o.H('period', k, b); o.meta[k] = b; n('metaBoth');
      if (!await save(o, true)) return; if (W[t.cls]) { await step(t, pick(['archive', 'restore', 'move', 'archive'])); if (W[t.cls]) await save(t); }
    }
    else if (kind === 'new') {
      const name = pick(['N  6', 'N 7', ...Object.keys(W)]), to = clean(name), no = r() < 0.2; say(`new roster ${to}${no ? ', refused' : ''}`); await H('newPress'); await meanwhile(t); n('newRosters');
      if (no) { const s = await H('store'); await H('reply', false); if (await H('store') !== s) die('Cancel of New roster stored something'); return; }
      const there = !!W[to]; await H('reply', name); const q = await H('stands');
      if (there !== !!(q && /already exists/.test(q.title))) die('New roster, the name is ' + (there ? '' : 'not ') + 'there: ' + JSON.stringify(q));
      if (there) { if (r() < 0.3) { await H('reply', false); return; } await H('reply', true); } else W[to] = { list: [], away: [], meta: ['', '', ''] };
      if (await H('now') !== to) die('New roster opened ' + await H('now')); await shown(t, to); await H.page.waitForTimeout(70); await compare('a new roster');
    }
    else if (kind === 'over2') {                                        // renamed onto another class, whose students go
      const o = tabs.find(y => y !== t), to = pick(others), cls = t.cls; if (!to || touched(o) || o.draft || W[cls].np || W[to].np) return;
      say(`rename ${cls} onto ${to}`); n('overwrites'); const drafted = t.draft; await H('renamePress', to); t.naming = true; let q = await H('stands'); if (!q || !/will be overwritten/.test(q.title)) die('not asked before a class is overwritten');
      const seen = inside(W[to]); await meanwhile(t, to); const s = await H('store'); if (!W[to] || !W[cls]) { t.naming = false; await H('reply', false); await H.reload(); await shown(t, await H('now'), true); return; }
      const no = r() < 0.25; await H('reply', !no); q = await H('stands');
      if (!no && inside(W[to]) !== seen) { if (!q || !q.why || await H('store') !== s) die('that class has changed meanwhile, and it is not asked again'); n('askedAgain'); await H('reply', true); q = await H('stands'); }
      if (q) die('still asked: ' + JSON.stringify(q)); t.naming = false;
      if (no) { if (await H('store') !== s) die('Cancel stored something'); await H.page.evaluate(c => { document.querySelector('#rosterName').value = c; }, cls); await H.reload(); await shown(t, await H('now'), true); return; }
      W[to] = W[cls]; delete W[cls]; t.cls = to; t.draft = drafted; await H.reload(); await shown(t, await H('now'), true); await o.H.reload(); await shown(o, await o.H('now')); await compare('overwritten');
    }
    else if (kind === 'moveNew' && x && x.name.trim()) {
      const typed = pick(['N 4', ' N 8  b ', ...others].filter(c => clean(c) !== t.cls)), to = clean(typed), name = norm(x.name), was = t.opened.find(y => y.u === x.u), own = !!was && words(was.name) === words(x.name); say(`move ${x.name} to the new roster ${to}`); n('moveNew');
      await H('untick'); await H('tick', i); let stopped = false;
      await commit(t, async () => {
        await H('movePress', '\u0000none'); if (!(await H('stands') || {}).name && own && !W[t.cls].np && !W[t.cls].list.some(y => y.u === x.u || norm(y.name) === name) && /Nothing was moved: the student was taken off/.test(await H('said'))) { stopped = true; n('goneMove'); return false; }      // it knew before it asked
        if (!(await H('stands') || {}).name) die('Move asks for no name: ' + await H('said'));
        await meanwhile(t);
        const c = W[t.cls], still = c.np || !own || c.list.some(y => y.u === x.u || norm(y.name) === name), s = await H('store'), no = r() < 0.2, there = !!W[to];
        await H('reply', no ? false : typed); let q = await H('stands');
        if (no) { stopped = true; if (await H('store') !== s) die('Cancel of Move stored something'); await H.page.waitForTimeout(70); heard(null, [t.cls]); return false; }
        if (!still) { stopped = true; if (q || await H('store') !== s || !/Nothing was moved/.test(await H('said'))) die('the student was taken off there, and is moved all the same: ' + await H('said')); n('goneMove'); await H.page.waitForTimeout(70); heard(null, [t.cls]); return false; }
        if (there) { if (!q || !/already exists/.test(q.title)) die('moved into a class that was there, without a word'); await H('reply', true); q = await H('stands'); }
        if (q) die('still asked: ' + JSON.stringify(q)); return s;
      }, saveOf, moved(t, to, own ? x : null, name));
      if (!stopped && W[t.cls]) await t.H('untick'); else if (stopped && await H('names').then(l => l.length)) await H('untick');
    }
    else if (kind === 'clearFlags') {
      const off = () => { const all = l => l.forEach(y => { y.no = false; }); [...Object.values(W), ...shelf.map(y => y.c)].forEach(c => { all(c.list); all(c.away); }); tabs.forEach(y => ['rows', 'opened'].forEach(l => y[l] && all(y[l]))); };
      if (!(await H('store')).split('\u0001')[3].includes('true')) return; say('clear the flags'); n('cleared'); await H('clearFlags'); if (!await H('stands')) die('Clear the flags does not ask');
      const f = async () => (await H('store')).split('\u0001')[3], was = await f(), o = tabs.find(y => y !== t); if (r() < 0.4 && o.rows.length && W[o.cls] && !(await o.H('asked'))) { await act(o, 'flag'); }
      const s = await f(); if (r() < 0.25) { await H('reply', false); if (await f() !== s) die('Cancel cleared the flags'); return; }
      await H('reply', true); let q = await H('stands'); const none = !s.includes('true');
      if (none ? !!q : (s !== was) !== !!q) die('the flags have ' + (s !== was ? '' : 'not ') + 'changed meanwhile, and the page asks ' + JSON.stringify(q)); if (q) { if (!q.why || await f() !== s) die('not asked again with why'); n('askedAgain'); await H('reply', true); }
      off(); await H.page.waitForTimeout(70); await compare('the flags are cleared');
    }
    else if (kind === 'delete') {
      const o = tabs.find(y => y !== t), cls = t.cls; if (others.length < 2 || touched(o) || o.draft || W[cls].np) return; say('delete ' + cls); n('deletes'); await H('deleteClass'); const seen = inside(W[cls]); await meanwhile(t, cls); if (!W[cls]) { await H('reply', false); return; }
      const s = await H('store'); await H('reply', true); const q = await H('stands'); if (inside(W[cls]) !== seen) { if (!q || !q.why || await H('store') !== s) die('the class has changed meanwhile, and it is not asked again'); n('askedAgain'); await H('reply', true); } else if (q) die('asked again without a reason');
      delete W[cls]; t.draft = false; await shown(t, await H('now')); await o.H.reload(); await shown(o, await o.H('now')); await compare('deleted');
    }
    else if (kind === 'gone') {                                         // the class that is open here is renamed or deleted there, and saved here
      const o = tabs.find(y => y !== t), cls = t.cls, how = pick(['rename', 'delete']); if (touched(o) || o.draft || W[cls].np || (how === 'delete' && others.length < 2)) return;
      const ids = l => l.map(y => y.u).sort().join(); if (!t.opened.length || ids(t.opened) !== ids(W[cls].list)) return;
      await act(t, pick(['detail', 'meta', 'over', 'add'])); await sameOrder(t); if (o.cls !== cls) await open(o, cls);
      if (o.cls !== cls || touched(o)) return;
      const to = pick(['G 1', 'G 2', 'G 3', 'G 4'].filter(c => !W[c])), old = W[cls], flagged = new Map(old.list.concat(old.away).map(y => [y.u, y.no])); if (how === 'rename' && !to) return;
      say(`in the other tab: ${how} ${cls}${how === 'rename' ? ' to ' + to : ''}`); n('goneThere');
      if (how === 'rename') { await o.H('rename', to); W[to] = old; o.cls = to; } else { await o.H('deleteClass'); await o.H('reply', true); }
      delete W[cls]; if (how === 'delete') await shown(o, await o.H('now')); await H.page.waitForTimeout(90); await compare(how + ' there');
      say('save ' + cls);
      const back = async () => { await H('discard'); if (!/was renamed or deleted in another tab/.test(await H('said'))) die('Discard does not say it: ' + await H('said')); t.draft = false; await shown(t, await H('now')); };
      
      const done = await commit(t, async () => {
        const s = await H('store'); await H('save'); const q = await H('asked'); if (!q || !q.title.startsWith(`"${cls}" is `)) die('the class is gone, and the Save does not say so: ' + JSON.stringify(q) + ' ' + await H('said')); if (await H('store') !== s) die('stored before the answer');
        if (q.title !== `"${cls}" is not there any more` || q.buttons.join('|') !== `Cancel|Save "${cls}" again`) die('another class is offered: ' + JSON.stringify(q)); if (how === 'rename' && !q.text.includes(`students are in "${to}" now`) && !q.text.includes(`student is in "${to}" now`)) die('it does not say where the students are: ' + q.text);
        if (how === 'rename' || r() < 0.25) { await H('where', 'cancel'); if (await H('store') !== s) die('Cancel stored something'); if (!/Nothing is saved yet/.test(await H('said'))) die('Cancel does not say that nothing is saved'); await back(); return false; }      // saved again, both would have the same students: the ledger knows each child once
        await H('where', 'show'); W[cls] = { list: clone(t.opened).map(y => ({ ...y, no: !!flagged.get(y.u) })), away: [], np: null, meta: t.om.slice(), unborn: true }; n('madeAgain');
        return true;
      }, saveOf, null, true, true);
      if (done && how === 'delete') n('madeAgainSaved');
    }
    else if (kind === 'elsewhere') {                                  // the Name Picker changes the list, and knows nothing of ids
      const c = W[t.cls], l = (c.np || c.list.map(y => y.name)).slice(), k = Math.floor(r() * l.length); if (!l.length) return;
      if (r() < 0.6) l[k] = r() < 0.5 ? l[k] + 'a' : free(); else l.splice(k, 1);
      say(`another tool: ${t.cls} is ${l.join(' | ')}`); n('elsewhere');
      await tabs.find(y => y !== t).H.page.evaluate(([c, l]) => { const a = JSON.parse(localStorage.getItem('np_rosters')); a[c] = l; localStorage.setItem('np_rosters', JSON.stringify(a)); }, [t.cls, l]);
      c.np = l; tabs.forEach(y => { if (y.cls === t.cls) y.stale = true; }); for (const y of tabs) await open(y, y.cls);
    } else if (kind === 'reload') { say('reload'); n('reloads'); const back = await H('said'); await H.reload(); const s = await H('said'); if (t.draft && !/are back on the screen|is not put back/.test(s)) die('the page does not say what became of the text: ' + s + ' / ' + back); await shown(t, await H('now'), true); await compare('reload'); }
    else if (kind === 'discard') { if (!t.draft) return; say('discard'); n('discarded'); await H('discard'); await shown(t, W[t.cls] ? t.cls : await H('now')); await compare('discard'); }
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
      if (!await commit(t, () => H('archiveClass'), saveOf, async () => { await H('ok'); shelf.unshift({ name: cls, c: W[cls] }); delete W[cls]; return [cls]; }, null, true)) return;
      t.cls = await H('now'); await shown(t, t.cls); await o.H.reload(); await shown(o, await o.H('now')); await compare('the class is archived');
      if (r() < 0.8) { const s = shelf.shift(); say('restore the class'); await H('restoreClass', 0); W[s.name] = s.c; await shown(t, s.name); await o.H.reload(); await shown(o, await o.H('now')); await compare('the class is back'); }
    }
  }
  /* after the save: the student goes. By u, as long as the name of the row was not typed over: the other tab may have mended the name */
  function moved(t, to, x, name) {
    return () => {
      const c = W[t.cls]; let k = x ? c.list.findIndex(y => y.u === x.u) : -1; if (k === -1) k = c.list.findIndex(y => norm(y.name) === name); if (k === -1) return [];
      const d = W[to] || (W[to] = { list: [], away: [], meta: ['', '', ''] }), y = c.list[k], twin = (d.np || d.list.map(z => z.name)).some(z => norm(z) === norm(y.name));
      if (twin && !d.list.some(z => z.u === y.u)) return []; c.list.splice(k, 1); if (!twin) { d.list.push(y); if (d.np) d.np.push(y.name); } return [to];
    };
  }
  /* while a box stands in t, the other tab saves something: anything, or something in `cls` */
  async function meanwhile(t, cls) {
    const o = tabs.find(y => y !== t); if (r() < 0.5 || !W[o.cls] || await o.H('asked') || await o.H('stands')) return;
    if (cls && o.cls !== cls && r() < 0.7) { if (touched(o) || o.draft || W[cls].np) return; await open(o, cls); }
    say('  meanwhile, in the other tab:'); n('meanwhileBox'); await step(o, pick(['over', 'add', 'detail', 'del', 'meta', 'mend'])); await save(o, true); await t.H.page.waitForTimeout(50);      // its keys arrive one after the other
  }
  function flip(y) { const p = y.split(','); return p.length > 1 ? (p.slice(1).join(',').trim() + ' ' + p[0].trim()).trim() : y; }
  async function open(t, cls) { await t.H.page.waitForTimeout(70); if (await t.H('now') === cls) { await t.H('open', cls); } else await t.H('open', cls); await shown(t, cls); }
  const inside = c => JSON.stringify([c.list.map(y => [y.u, y.name, y.pf, y.sy]), c.away.map(y => [y.u, y.name, y.pf, y.sy]), c.meta]);
  function clean(y) { return y.replace(/\s+/g, ' ').trim(); }

  /* ---- the chain ---- */
  await T[1].page.goto('about:blank'); await T[0].page.goto(BASE + '/manifest.json'); const p0 = T[0].page; await p0.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await p0.evaluate(l => localStorage.setItem('behavior-points-tracker-sections', JSON.stringify({ sets: { All: { namesText: '', log: l.map(x => ({ name: x, delta: 1 })) } } })), POINTS);
  await T[0].go();
  for (const cls of ['P1', 'P2']) {
    const l = []; while (l.length < 4) { const x = pick(POOL); if (!l.includes(x)) l.push(x); }
    W[cls] = { list: [], away: [], meta: ['', '', ''] }; await T[0]('newClass', cls); await T[0]('text', l); await T[0]('save'); await T[0]('tab', 'list'); W[cls].list = l.map(x => blank(fresh(), x));
    load(tabs[0], cls);
    for (let i = 0; i < l.length; i++) { for (const k of ['pf', 'sy']) if (r() < 0.45) { const v = word(k === 'pf' ? 'g' : 's'); await T[0]('detail', i, k, v); tabs[0].rows[i][k] = v; } if (r() < 0.3) { await T[0]('flag', i); W[cls].list[i].no = true; } }
    tabs[0].meta = [cls.slice(1), 'Bio ' + cls, '2026']; for (let i = 0; i < 3; i++) await T[0]('period', i, tabs[0].meta[i]);
    await save(tabs[0]);
  }
  await T[1].go(); load(tabs[1], await T[1]('now'));
  const KINDS = 'over over over mend respell order clear swap add del up detail detail flag flag text text file files merge archive restore restore move elsewhere reload class rename close text file discard both both both meta meta metaBoth new new over2 over2 moveNew moveNew clearFlags delete gone gone gone'.split(' ');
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
console.log(`lost ${st.lost || 0}, misfiled ${st.misfiled || 0}, flags lost ${st.flagLost || 0}, flags misfiled ${st.flagMisfiled || 0}, typing lost ${st.draftLost || 0}, period, course or year lost ${st.metaLost || 0}, not asked ${st.unasked || 0}`);
await browser.close(); await server.close();
console.log(failed ? `FAIL ${failed}` : `PASS ${st.chains} chains`); process.exit(failed ? 1 : 0);
