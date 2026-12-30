// smoke-adopters.mjs — the pages that split a class through _shared/grouping.js
// (Path 13 P2), driven in a browser.
//
//   node Tools/grouping/test/smoke-adopters.mjs     (or: npm run test:grouping-adopters)
//
// parity.test.mjs holds the engine, with each tool's options, to a copy of that
// tool's old splitter. What a pure suite cannot see is whether the page really
// loads the engine and calls it with those options. So for each adopter this
// pins the engine's generator in the page (Grouping.pin(seed)), presses the
// tool's own button, reads the groups off the screen, and compares them with
// the old splitter (_legacy.mjs) fed the same seed's numbers in Node. Equal
// groups in equal order, for every seed, is "the port changed nothing".
//
// A new adopter gets an entry in ADOPTERS. Exits 1 on any failure. Every name
// here is invented.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle, downloadText } from '../../board-check/harness.mjs';
import * as L from './_legacy.mjs';

const PORT = 8555;
const BASE = `http://127.0.0.1:${PORT}`;
const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, '..', '..', '..', '_shared/grouping.js'), 'utf8'), ctx);
const G = ctx.window.Grouping;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const J = x => JSON.stringify(x);
// 022 and 027 since the storage step (v342, v343): the role memory is
// groupHistory, and the saved `history` map is exactly the one written from it.
const mirrored = got => !!got.groupHistory && Array.isArray(got.groupHistory.keys) &&
  J(G.history.toLegacyRoles(got.groupHistory)) === J(got.history);

/* Since v351 022 and 027 hand roles out with method 'best' (the cheapest assignment), so the roles are no longer the old
   picker's draw for draw (that picker is still the engine's 'greedy', held by test:grouping-parity). A hand-out is held by
   what it must be: roles from the list, none twice in a group, and the role memory exactly the old map plus what was
   handed out, in order (the shape the old page wrote). `groups` is one list per hand-out of lists of { name, role }. */
function rolesOk(before, groups, roles, history) {
  const expect = JSON.parse(JSON.stringify(before));
  let valid = true;
  groups.forEach(group => {
    const seen = new Set();
    group.forEach(({ name, role }) => {
      if (!role) return;
      if (!roles.includes(role)) valid = false;
      expect[name] = (expect[name] || []).concat(role).slice(-30);
    });
    const byName = new Map(group.map(x => [x.name, x.role]));
    [...byName.values()].filter(Boolean).forEach(r => { if (seen.has(r)) valid = false; seen.add(r); });
  });
  const sorted = o => J(Object.keys(o).sort().map(k => [k, o[k]]));
  return valid && sorted(expect) === sorted(history);
}

const CLASS = ['Ada Lovelace', 'Marco Polo', 'Nellie Bly', 'Zheng He', 'Grace Hopper', 'Ida B Wells',
  'Mae Jemison', 'Alan Turing', 'Rosa Parks', 'Carl Sagan', 'Mary Seacole', 'Nikola Tesla', 'Katherine Johnson'];
const SEEDS = [1, 7, 42, 20261025, 3735928559];

/* Each adopter: the page, how to load a class, anything to open first, how to
   ask for one case (a count, or [by, n]) and press the button, how to read the
   groups back, and the old splitter for the same case (or, where there is more
   than groups to compare, a compare() that runs the old code itself). */
const ADOPTERS = [
  {
    tool: '007',
    url: '/Tools/007-Name%20Picker.html',
    async load(page, names) {
      await page.evaluate(r => localStorage.setItem('np_current', JSON.stringify(r)), names);
    },
    async split(page, k, seed) {
      return page.evaluate(([k, seed]) => {
        document.getElementById('groupCount').value = String(k);
        window.Grouping.pin(seed);
        document.getElementById('makeGroups').click();
        window.Grouping.pin(null);
        return Array.from(document.querySelectorAll('#groupsResult .group-card-names'))
          .map(el => el.textContent === '' ? [] : el.textContent.split(', '));
      }, [k, seed]);
    },
    cases: [2, 3, 4, 5, 12],
    legacy: (names, k, rng) => L.np007(names, k, rng)
  },
  {
    tool: '087',
    url: '/Tools/087-class-screen.html',
    async load(page, names) {
      await page.evaluate(r => { localStorage.clear(); localStorage.setItem('np_rosters', JSON.stringify({ 'Period 2': r })); }, names);
    },
    async ready(page) {
      await page.click('#dock button[data-add="groups"]');
      await settle(page, 150);
    },
    async split(page, [by, n], seed) {
      const gm = page.locator('#board .w[data-type="groups"]');
      await gm.getByLabel('Group by').selectOption(by);
      await gm.getByLabel('How many').selectOption(String(n));
      await page.evaluate(seed => window.Grouping.pin(seed), seed);
      await gm.getByRole('button', { name: 'Make groups' }).click();
      await page.evaluate(() => window.Grouping.pin(null));
      return gm.locator('.group').evaluateAll(gs => gs.map(g => Array.from(g.querySelectorAll('li'), li => li.textContent)));
    },
    cases: [['size', 2], ['size', 3], ['size', 4], ['size', 5], ['size', 12], ['count', 2], ['count', 4], ['count', 12]],
    legacy: (names, [by, n], rng) => L.cs087(names, by, n, rng)
  },
  {
    tool: '021',
    url: '/Tools/021-pe-tournament-stations.html',
    // a pasted roster is not de-duplicated: two students of one name stay two
    names: CLASS.concat(['Ada Lovelace']),
    async load() {},
    async split(page, k, seed) {
      return page.evaluate(([k, seed, names]) => {
        window.confirm = () => true;
        const ta = document.getElementById('rosterText');
        ta.value = names.join('\n');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('splitCount').value = String(k);
        window.Grouping.pin(seed);
        document.getElementById('splitBtn').click();
        window.Grouping.pin(null);
        const store = JSON.parse(localStorage.getItem('pe-tournament-stations'));
        return store.projects[store.current].groups.map(g => g.members === '' ? [] : g.members.split(', '));
      }, [k, seed, this.names]);
    },
    cases: [1, 2, 4, 5, 13, 20],
    legacy: (names, k, rng) => L.pe021(names, String(k), rng)
  },
  {
    // a split, then three meetings' roles, and the role memory they leave
    tool: '027',
    url: '/Tools/027-novel-study-circles-manager.html',
    names: CLASS.concat(['Ada Lovelace']),
    async load() {},
    async split(page, [mode, v], seed) {
      return page.evaluate(([mode, v, seed, names]) => {
        const cur = () => JSON.parse(localStorage.getItem('novel-study-circles'))[localStorage.getItem('novel-study-circles-current')];
        const ta = document.getElementById('namesInput');
        ta.value = names.join('\n');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        const radio = document.getElementById(mode === 'size' ? 'mode-size' : 'mode-count');
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        const sv = document.getElementById('splitValue');
        sv.value = String(v);
        sv.dispatchEvent(new Event('input', { bubbles: true }));
        const before = cur().history || {};
        window.Grouping.pin(seed);
        document.getElementById('splitBtn').click();
        for (let m = 0; m < 3; m++) document.getElementById('logMeetingBtn').click();
        window.Grouping.pin(null);
        const st = cur();
        return {
          before, roles: st.roles.map(r => r.name.trim()).filter(Boolean),
          groups: st.groups.map(g => g.members),
          meetings: st.meetings.slice(0, 3).reverse().map(mt => mt.groups.map(g => g.assignment)),
          history: st.history, groupHistory: st.groupHistory
        };
      }, [mode, v, seed, this.names]);
    },
    compare(got, names, [mode, v], rng) {
      const groups = L.nsc027(names, { mode, splitValue: String(v) }, rng);
      const mirror = mirrored(got);
      const flatGroups = got.meetings.flatMap(mt => mt.map(g => g.map(x => ({ name: x.name, role: x.role }))));
      const rolesGood = rolesOk(got.before, flatGroups, got.roles, got.history);
      return [mirror && got.meetings.length === 3 && Object.keys(got.history).length > 0 && J(got.groups) === J(groups) && rolesGood,
        `mirror ${mirror}; roles ok ${rolesGood}; groups ${J(got.groups)} vs ${J(groups)}; meetings ${J(got.meetings)}`];
    },
    cases: [['count', 3], ['count', 5], ['size', 4], ['size', 3], ['count', 20]]
  },
  {
    // three presses of Shuffle (groups and roles each time), and the memory;
    // the last case adds keep-apart pairs, which stay for the rest of the page.
    // No pair names the repeated student: with two of one name, the page's
    // warning (findApartViolations, by name) and the engine (by position) can
    // disagree about which of the two a pair means, as the old page's repair
    // and warning already could.
    tool: '022',
    url: '/Tools/022-lab-group-role-randomizer.html',
    names: CLASS.concat(['Ada Lovelace']),
    async load() {},
    async split(page, [mode, v, pairs], seed) {
      return page.evaluate(([mode, v, pairs, seed, names]) => {
        const cur = () => JSON.parse(localStorage.getItem('lgrr_rosters'))[localStorage.getItem('lgrr_current')];
        const ta = document.getElementById('namesInput');
        ta.value = names.join('\n');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        const radio = document.getElementById(mode === 'size' ? 'mode-size' : 'mode-count');
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        const sv = document.getElementById('splitValue');
        sv.value = String(v);
        sv.dispatchEvent(new Event('input', { bubbles: true }));
        pairs.forEach(([a, b]) => {
          document.getElementById('pairA').value = names[a];
          document.getElementById('pairB').value = names[b];
          document.getElementById('addPairBtn').click();
        });
        const before = cur().history || {};
        const out = [];
        window.Grouping.pin(seed);
        for (let m = 0; m < 3; m++) {
          document.getElementById('shuffleBtn').click();
          out.push(cur().lastGroups.map(g => g.members));
        }
        window.Grouping.pin(null);
        const st = cur();
        return { before, roles: st.roles.map(r => (r.name || '').trim()).filter(Boolean), keepApart: st.keepApart,
          presses: out, history: st.history, groupHistory: st.groupHistory, warn: document.getElementById('warnArea').textContent };
      }, [mode, v, pairs, seed, this.names]);
    },
    compare(got, names, [mode, v, pairs], rng) {
      /* The first press splits from the start of the stream, so its groups are the old page's draw for draw (with no pair; with
         pairs, the page's own engine call run here); after it the roles have drawn a different number of numbers than the old
         picker, so the later presses are held to shape: every student once, the group count, keep-apart kept. */
      let apartBroken = 0, first;
      if (!pairs.length) first = L.lab022(names, { mode, splitValue: String(v), keepApart: [] }, rng).groups;
      else {
        const apart = pairs.map(([a, b]) => [String(a), String(b)]);
        const k = Math.max(1, Math.min(mode === 'size' ? Math.ceil(names.length / v) : v, names.length));
        const res = G.formGroups(names.map((n, i) => ({ key: String(i), name: n })), { count: k, apart, rng, search: { restarts: 10 } });
        first = res.groups.map(g => g.map(key => names[+key]));
      }
      const named = got.presses.map(p => p.map(g => g.map(x => x.name)));
      const sameFirst = J(named[0]) === J(first);
      const shapeOk = named.every(p => p.length === first.length && J(p.flat().slice().sort()) === J(names.slice().sort()));
      got.presses.forEach(p => p.forEach(g => {
        const n = g.map(x => x.name);
        pairs.forEach(([a, b]) => { if (n.includes(names[a]) && n.includes(names[b])) apartBroken++; });
      }));
      const rolesGood = rolesOk(got.before, got.presses.flat(), got.roles, got.history);
      const pairsOk = !pairs.length || (got.keepApart.length === pairs.length && apartBroken === 0 && !/keep-apart/.test(got.warn));
      const mirror = mirrored(got);
      return [mirror && pairsOk && Object.keys(got.history).length > 0 && sameFirst && shapeOk && rolesGood,
        `mirror ${mirror}; pairs ok ${pairsOk} (${got.keepApart.length} stored, ${apartBroken} broken, warn ${J(got.warn)}); first press ${sameFirst}; shape ${shapeOk}; roles ok ${rolesGood}; presses ${J(got.presses)}`];
    },
    cases: [['count', 3, []], ['count', 5, []], ['size', 4, []], ['size', 3, []], ['count', 20, []],
      ['count', 4, [[1, 2], [3, 4], [5, 6], [1, 7]]]]
  },
  {
    // 002 draws from Math.random, which its own golden suite seeds, so here the
    // page's Math.random is the seeded generator for three presses: Make
    // Groups, Reshuffle, and Reshuffle with group 1 locked. Compared with the
    // old makeGroups() on the same numbers: the groups, the floaters, and the
    // pairing memory the page saves (pairHistory/pairGen, and groupHistory,
    // which they are written from). Long memory and roles are gtg-memory.js's
    // and stay off here (smoke-year-memory.mjs holds them). No repeated name:
    // that is the named exception (the old page counted one pair for both).
    // A case ending in true has the class in Class Roster Hub, so since v344
    // a roster knows every name: a typed list takes no ids from it (AI-507), and
    // is dealt the same. Keys never move a draw.
    tool: '002',
    url: '/Tools/002-group-team-generator.html',
    async load(page) { await page.evaluate(() => localStorage.clear()); },
    async split(page, c, seed) {
      const [strategy, odd, mode, v, apart, together, absent, ids] = c;
      await page.evaluate(() => localStorage.clear());
      if (ids) await page.evaluate(names => { window.Roster.setRoster('Ids', names); window.Roster.syncRecords('Ids', names); }, CLASS);
      await page.reload({ waitUntil: 'networkidle' });
      await settle(page, 200);
      const skills = strategy !== 'random' && strategy !== 'coverage';
      const lines = CLASS.map((n, i) => skills ? n + ', ' + (1 + ((i * 3) % 5)) : n);
      await page.fill('#names-input', lines.join('\n'));
      await page.dispatchEvent('#names-input', 'input');
      await page.click(mode === 'size' ? 'label[for="mode-size"]' : 'label[for="mode-count"]');
      await page.fill('#split-value', String(v));
      await page.selectOption('#strategy-select', strategy);
      await page.selectOption('#odd-mode-select', odd);
      for (const [a, b] of apart) { await page.selectOption('#pair-a', CLASS[a]); await page.selectOption('#pair-b', CLASS[b]); await page.click('#add-pair-btn'); }
      for (const [a, b] of together) { await page.selectOption('#together-a', CLASS[a]); await page.selectOption('#together-b', CLASS[b]); await page.click('#add-together-btn'); }
      for (const i of absent) await page.locator('#absent-list label').nth(i).click();
      await page.evaluate(seed => { window.__rnd = Math.random; Math.random = window.Grouping.rng(seed); }, seed);
      const grab = () => page.evaluate(() => {
        const fl = document.querySelector('#results .floater-box');
        return { groups: [...document.querySelectorAll('#results .group-card')].map(c => [...c.querySelectorAll('li > span:first-child')].map(x => x.textContent)),
          floaters: fl ? fl.textContent : '' };
      });
      const presses = [];
      await page.click('#generate-btn'); presses.push(await grab());
      await page.click('#regenerate-btn'); presses.push(await grab());
      await page.click('[data-lock="0"]'); await page.click('#regenerate-btn'); presses.push(await grab());
      await page.evaluate(() => { Math.random = window.__rnd; });
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gtg:data:' + localStorage.getItem('gtg:current'))));
      return { presses, saved, mirror: await page.evaluate(h => Grouping.history.toLegacyPairs(h), saved.groupHistory) };
    },
    compare(got, names, [strategy, odd, mode, v, apart, together, absent, ids], rng) {
      const skills = strategy !== 'random' && strategy !== 'coverage';
      const students = CLASS.map((n, i) => ({ name: n, skill: skills ? 1 + ((i * 3) % 5) : null }));
      const absentSet = {}; absent.forEach(i => { absentSet[CLASS[i]] = true; });
      const state = { pairHistory: {}, pairGen: 0 };
      const ctx = { students, absent: absentSet, mode, splitValue: String(v), strategy, oddMode: odd,
        keepApart: apart.map(([a, b]) => [CLASS[a], CLASS[b]]), keepTogether: together.map(([a, b]) => [CLASS[a], CLASS[b]]), lastGroups: null, state };
      const want = [];
      for (let p = 0; p < 3; p++) {
        const lockedFlags = p === 2 ? ctx.lastGroups.groups.map((_, i) => i === 0) : null;
        const r = L.gtg002(ctx, { lockedFlags }, rng);
        ctx.lastGroups = { groups: r.groups };
        want.push({ groups: r.groups.map(g => g.map(st => st.name)), floaters: r.floaters.map(st => st.name) });
      }
      const gotShape = got.presses.map(x => ({ groups: x.groups, floaters: x.floaters }));
      const sorted = o => J(Object.keys(o).sort().map(k => [k, o[k]]));
      /* Since v347 "students per group" with floaters or an own group means groups of that size and the rest left
         over, so it is no longer the old page's deal (the old page rounded the group count up and popped every group
         down). That is the one intended change: those cases are held to the new rule by shape, the memory and the keys
         are held exactly as before, and the old path (a group count, or size with "extra") is still compared
         draw for draw below. */
      if (mode === 'size' && odd !== 'extra') {
        const present = CLASS.filter((_, i) => !absent.includes(i));
        const full = Math.floor(present.length / v), rem = present.length % v;
        const shapeOk = got.presses.every((x, i) => {
          const left = present.filter(n => x.floaters.includes(n)).length;
          const inGroups = x.groups.reduce((a, g) => a + g.length, 0);
          const everyone = inGroups + left === present.length && new Set(x.groups.flat()).size === inGroups;
          if (i === 2) return everyone;    // group 1 locked: the rest are dealt round it, so only "everyone once" is held
          const sizes = x.groups.map(g => g.length);
          const want = odd === 'floater' ? Array(full).fill(v).concat([])
            : Array(full).fill(v).concat(rem >= 2 ? [rem] : []);
          const wantLeft = odd === 'floater' ? rem : (rem === 1 ? 1 : 0);
          return everyone && J(sizes) === J(want) && left === wantLeft;
        });
        const sameMemory = got.saved.pairGen === 3 && J(got.mirror) === J({ pairHistory: got.saved.pairHistory, pairGen: got.saved.pairGen });
        const keys = got.saved.groupHistory ? got.saved.groupHistory.keys : [];
        const keyed = keys.length === CLASS.length && keys.every(k => k.indexOf('n:') === 0);
        const apartBroken = apart.some(([a, b]) => got.presses.some(x => x.groups.some(g => g.includes(CLASS[a]) && g.includes(CLASS[b]))));
        return [shapeOk && sameMemory && keyed && !apartBroken,
          `new size rule: shape ${shapeOk}, memory ${sameMemory}, keys ${keyed}, apart broken ${apartBroken}; ${J(gotShape)}`];
      }
      /* Since v348 the three skill strategies keep their strategy over last time's partners (search.keepStrategy), so
         after the first press, which has no memory and (with no pair rule) is the old page's draw for draw, the later presses are held to
         their shape, to the old group count and to no student lost or twice; what the strategy now achieves is
         smoke-year-memory.mjs's section 1b. Random and coverage, and everything with a count of none, are compared in full. */
      const keeps = ['balanced', 'heterogeneous', 'homogeneous'].includes(strategy);
      const sameAs = (x, w) => J(x.groups) === J(w.groups) && w.floaters.every(n => x.floaters.includes(n)) && (w.floaters.length > 0) === (x.floaters !== '');
      const shapeAs = (x, w) => x.groups.length === w.groups.length &&
        new Set(x.groups.flat()).size === x.groups.flat().length && J(x.groups.flat().concat(CLASS.filter(n => x.floaters.includes(n))).sort()) === J(w.groups.flat().concat(w.floaters).sort());
      // With a pair rule the first press can differ too: the repair now also keeps the strategy where it used to swap it away.
      const noRules = !apart.length && !together.length;
      const apartOk = x => apart.every(([a, b]) => !x.groups.some(g => g.includes(CLASS[a]) && g.includes(CLASS[b])));
      const sameGroups = got.presses.every((x, i) => keeps && (i > 0 || !noRules) ? shapeAs(x, want[i]) && apartOk(x) : sameAs(x, want[i]));
      const sameMemory = got.saved.pairGen === 3 && (keeps || sorted(got.saved.pairHistory) === sorted(state.pairHistory)) &&
        J(got.mirror) === J({ pairHistory: got.saved.pairHistory, pairGen: got.saved.pairGen });
      const keys = got.saved.groupHistory ? got.saved.groupHistory.keys : [];
      const keyed = keys.length === CLASS.length && keys.every(k => k.indexOf('n:') === 0);
      return [sameGroups && sameMemory && keyed, `groups ${sameGroups}, memory ${sameMemory}, keys ${keyed} ${J(keys.slice(0, 2))}; ${J(gotShape)} vs ${J(want)}`];
    },
    cases: [
      ['random', 'extra', 'count', 3, [], [], []],
      ['balanced', 'floater', 'size', 4, [], [], []],
      ['balanced', 'floater', 'size', 4, [], [], [2, 9]],
      ['random', 'pair', 'size', 5, [], [], []],
      ['heterogeneous', 'extra', 'count', 4, [[0, 1], [2, 3]], [[4, 5]], []],
      ['homogeneous', 'floater', 'count', 5, [], [], []],
      ['coverage', 'pair', 'size', 3, [[6, 7]], [], []],
      ['random', 'extra', 'size', 4, [], [], []],
      ['heterogeneous', 'extra', 'count', 4, [[0, 1], [2, 3]], [[4, 5]], [], true],
      ['coverage', 'pair', 'size', 3, [[6, 7]], [], [], true]
    ]
  }
];

const server = await serve(PORT);
const browser = await launch();
try {
  for (const a of ADOPTERS) {
    console.log(`${a.tool} — the page's groups are the old splitter's`);
    const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + a.url, { waitUntil: 'networkidle' });
    const names = a.names || CLASS;
    await a.load(page, names);
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 400);
    ok(await page.evaluate(() => typeof window.Grouping === 'object' && typeof window.Grouping.formGroups === 'function'),
      `${a.tool}: the page loads _shared/grouping.js`);
    if (a.ready) await a.ready(page);
    for (const c of a.cases) {
      for (const seed of SEEDS) {
        const got = await a.split(page, c, seed);
        if (a.compare) {
          const [same, detail] = a.compare(got, names.slice(), c, G.rng(seed));
          ok(same, `${a.tool}: ${J(c)}, seed ${seed} (${detail})`);
          continue;
        }
        const want = a.legacy(names.slice(), c, G.rng(seed));
        ok(J(got) === J(want), `${a.tool}: ${J(c)}, seed ${seed} (got ${J(got)}, want ${J(want)})`);
      }
    }
    ok(errors.length === 0, `${a.tool}: no page errors (${errors.join(' | ')})`);
    await page.close();
  }

  /* ── The storage step (022 v342, 027 v343): saves and files of the old shape ──
     Each record below is in a format the pages wrote before groupHistory: the
     old map only (every save before v342/v343), and a groupHistory the map
     disagrees with, as when an older cached page has shuffled, reset or
     renamed since (it writes the map; a restore can put the two side by side).
     The page must hand out roles exactly as the old picker would from
     the old map, with the old map's contents, and save the map it writes from
     the memory. `before` in each adopter's split() is the map as saved, which
     is what the old picker is fed. */
  const OLD = { 'Ada Lovelace': ['Recorder', 'Recorder'], 'Marco Polo': ['Materials Manager'],
    'Zheng He': ['Safety Officer', 'Recorder'], 'Left In June': ['Recorder'] };
  const STALE = { v: 1, gen: 4, keys: ['n:Ada Lovelace', 'n:Rosa Parks', 'n:Marco Polo'],
    names: ['Ada Lovelace', 'Rosa Parks', 'Marco Polo'], seen: [4, 4, 3], pairs: {},
    roles: { 0: ['Recorder'], 1: ['Recorder', 'Recorder'], 2: ['Materials Manager'] } };
  /* the list as it was saved: a name that comes back to an empty list may be another child (AI-507) */
  const listOf = tool => ADOPTERS.find(x => x.tool === tool).names.join('\n');
  const stores = {
    '022': (rec) => ({ lgrr_rosters: { 'Period 2': Object.assign({ name: 'Period 2', students: listOf('022'), mode: 'count', splitValue: 3 }, rec) }, lgrr_current: 'Period 2' }),
    '027': (rec) => ({ 'novel-study-circles': { 'Hatchet': Object.assign({ name: 'Hatchet', students: listOf('027'), groups: [], roles: [], meetings: [] }, rec) }, 'novel-study-circles-current': 'Hatchet' })
  };
  const fileOf = {
    '022': { input: '#importRosterFile', rec: (h) => ({ name: 'Old file', students: listOf('022'), mode: 'count', splitValue: 3, history: h }) },
    '027': { input: '#importProjectFile', rec: (h) => ({ name: 'Old file', students: listOf('027'), groups: [], roles: [], meetings: [], history: h }) }
  };
  const exportOf = { '022': '#exportRosterBtn', '027': '#exportProjectBtn' };
  for (const a of ADOPTERS.filter(x => stores[x.tool])) {
    console.log(`${a.tool} — an old save, a disagreeing older page and an old file hand out roles as before`);
    const fixtures = [
      ['a save from before groupHistory', { history: OLD }, OLD],
      ['a groupHistory an older page has since overtaken', { history: OLD, groupHistory: STALE }, OLD],
      ['a groupHistory whose map an older page reset', { history: {}, groupHistory: STALE }, {}]
    ];
    for (const [what, rec, want] of fixtures) {
      const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(BASE + a.url, { waitUntil: 'networkidle' });
      await page.evaluate(st => { localStorage.clear(); Object.keys(st).forEach(k => localStorage.setItem(k, typeof st[k] === 'string' ? st[k] : JSON.stringify(st[k]))); }, stores[a.tool](rec));
      await page.reload({ waitUntil: 'networkidle' });
      await settle(page, 300);
      const c = a.cases[0], seed = SEEDS[2];
      const got = await a.split(page, c, seed);
      ok(J(got.before) === J(want), `${a.tool}: ${what}: the page reads the old map as it was (${J(got.before)})`);
      const [same, detail] = a.compare(got, a.names.slice(), c, G.rng(seed));
      ok(same, `${a.tool}: ${what}: roles as the old picker hands them out from the old map (${detail})`);
      ok(!Object.prototype.hasOwnProperty.call(got.history, 'Left In June') === !Object.prototype.hasOwnProperty.call(want, 'Left In June'),
        `${a.tool}: ${what}: a student no longer on the list keeps the list the old map had for them`);
      ok(errors.length === 0, `${a.tool}: ${what}: no page errors (${errors.join(' | ')})`);
      await page.close();
    }
    // A file written before the field: imported, it is the old map; exported
    // again, it carries groupHistory and the map written from it.
    const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + a.url, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 300);
    await page.setInputFiles(fileOf[a.tool].input, { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fileOf[a.tool].rec(OLD))) });
    await settle(page, 400);
    const got = await a.split(page, a.cases[0], SEEDS[3]);
    ok(J(got.before) === J(OLD), `${a.tool}: an old file's map arrives as it was (${J(got.before)})`);
    const [same, detail] = a.compare(got, a.names.slice(), a.cases[0], G.rng(SEEDS[3]));
    ok(same, `${a.tool}: an old file's roles are handed out as the old picker would (${detail})`);
    const out = JSON.parse(await downloadText(page, exportOf[a.tool], { what: a.tool + ' export' }));
    ok(mirrored(out) && J(out.history) === J(got.history), `${a.tool}: the exported file carries groupHistory and the map written from it`);
    // ...and that file, read back, is the same memory.
    await page.setInputFiles(fileOf[a.tool].input, { name: 'new.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(out)) });
    await settle(page, 400);
    const back = await page.evaluate(() => {
      const k = document.getElementById('importRosterFile') ? ['lgrr_rosters', 'lgrr_current'] : ['novel-study-circles', 'novel-study-circles-current'];
      return JSON.parse(localStorage.getItem(k[0]))[localStorage.getItem(k[1])];
    });
    ok(J(back.groupHistory) === J(out.groupHistory) && J(back.history) === J(out.history), `${a.tool}: a new file reads back as the same memory`);
    ok(errors.length === 0, `${a.tool}: files: no page errors (${errors.join(' | ')})`);
    await page.close();
  }

  /* ── restarts (v350): a shuffle that ends with a keep-apart pair together deals again ──
     A fixed class found by search on the engine (Path 13 P2 increment 5): 30 students in 3 groups with these 22 keep-apart pairs
     are satisfiable, and one deal and its repair leave a pair together in 31% of shuffles (1,852 of 6,000 seeds); with ten
     restarts none of 6,000 did. 30 unseeded presses on each page: the chance the old rule passes all of them is under
     one in a million, and the new one's chance of failing is under 2%. */
  const RS_PAIRS = [['S22', 'S30'], ['S13', 'S08'], ['S30', 'S13'], ['S06', 'S28'], ['S02', 'S20'], ['S23', 'S26'], ['S25', 'S20'], ['S27', 'S05'],
    ['S20', 'S14'], ['S19', 'S06'], ['S20', 'S29'], ['S01', 'S22'], ['S20', 'S10'], ['S13', 'S20'], ['S26', 'S12'], ['S05', 'S30'], ['S22', 'S20'],
    ['S07', 'S15'], ['S13', 'S14'], ['S25', 'S07'], ['S04', 'S14'], ['S30', 'S26']];
  /* 002 keeps a pairing memory, which gives its repair more to do and fails less often, so it has a class of its own: 28
     pairs, found the same way on the engine with ten presses of memory a class: one deal and its repair leave a pair together
     in 35% of presses (71 of 200), with ten restarts none of 200 did. */
  const RS_PAIRS_002 = [['S27', 'S14'], ['S16', 'S14'], ['S11', 'S29'], ['S06', 'S15'], ['S16', 'S19'], ['S11', 'S03'], ['S29', 'S03'], ['S29', 'S14'],
    ['S16', 'S08'], ['S24', 'S01'], ['S04', 'S13'], ['S10', 'S15'], ['S27', 'S28'], ['S30', 'S28'], ['S19', 'S17'], ['S28', 'S17'], ['S16', 'S03'],
    ['S25', 'S11'], ['S14', 'S03'], ['S14', 'S24'], ['S13', 'S06'], ['S29', 'S17'], ['S23', 'S12'], ['S30', 'S21'], ['S18', 'S24'], ['S21', 'S24'],
    ['S10', 'S07'], ['S11', 'S10']];
  const RS_NAMES = Array.from({ length: 30 }, (_, i) => 'S' + String(i + 1).padStart(2, '0'));
  const apartBrokenIn = (groups, pairs) => pairs.filter(([a, b]) => groups.some(g => g.includes(a) && g.includes(b))).length;
  {
    console.log('002 — restarts keep a keep-apart class clean');
    const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + '/Tools/002-group-team-generator.html', { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 200);
    await page.fill('#names-input', RS_NAMES.join('\n'));
    await page.dispatchEvent('#names-input', 'input');
    await page.click('label[for="mode-count"]');
    await page.fill('#split-value', '3');
    for (const [a, b] of RS_PAIRS_002) { await page.selectOption('#pair-a', a); await page.selectOption('#pair-b', b); await page.click('#add-pair-btn'); }
    let broken = 0;
    for (let i = 0; i < 30; i++) {
      await page.click(i ? '#regenerate-btn' : '#generate-btn');
      const groups = await page.evaluate(() => [...document.querySelectorAll('#results .group-card')].map(c => [...c.querySelectorAll('li > span:first-child')].map(x => x.textContent)));
      if (groups.length !== 3 || groups.flat().length !== 30 || apartBrokenIn(groups, RS_PAIRS_002)) broken++;
    }
    ok(broken === 0, `002: 30 presses of a 30-student, 28-pair class left a pair together ${broken} time(s)`);
    ok(errors.length === 0, `002: restarts: no page errors (${errors.join(' | ')})`);
    await page.close();
  }
  {
    console.log('022 — restarts keep a keep-apart class clean');
    const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + '/Tools/022-lab-group-role-randomizer.html', { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 200);
    const broken = await page.evaluate(([names, pairs]) => {
      const cur = () => JSON.parse(localStorage.getItem('lgrr_rosters'))[localStorage.getItem('lgrr_current')];
      const ta = document.getElementById('namesInput');
      ta.value = names.join('\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      const radio = document.getElementById('mode-count');
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
      const sv = document.getElementById('splitValue');
      sv.value = '3';
      sv.dispatchEvent(new Event('input', { bubbles: true }));
      pairs.forEach(([a, b]) => {
        document.getElementById('pairA').value = a;
        document.getElementById('pairB').value = b;
        document.getElementById('addPairBtn').click();
      });
      let bad = 0;
      for (let i = 0; i < 30; i++) {
        document.getElementById('shuffleBtn').click();
        const groups = cur().lastGroups.map(g => g.members.map(m => m.name));
        if (groups.length !== 3 || groups.flat().length !== 30 || pairs.some(([a, b]) => groups.some(g => g.includes(a) && g.includes(b)))) bad++;
      }
      return bad;
    }, [RS_NAMES, RS_PAIRS]);
    ok(broken === 0, `022: 30 presses of a 30-student, 22-pair class left a pair together ${broken} time(s)`);
    ok(errors.length === 0, `022: restarts: no page errors (${errors.join(' | ')})`);
    await page.close();
  }

  /* ── roles by the cheapest assignment (v351) ──
     Greedy picking handed a student the role they held last time in 1.0 to 4.0% of hand-outs (measured on the engine, 4 to 6
     students and 3 to 5 roles over 12 meetings, 300 classes each); the cheapest assignment never did. 500 meetings of one
     group of 4 with 3 roles on each page: greedy repeats in about 4% of hand-outs there, so the chance it repeats nothing is nil. */
  for (const tool of ['022', '027']) {
    console.log(`${tool} — a role is never the one held last time`);
    const page = await prepPage(browser, BASE, { width: 1280, height: 950 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const url = tool === '022' ? '/Tools/022-lab-group-role-randomizer.html' : '/Tools/027-novel-study-circles-manager.html';
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 200);
    const out = await page.evaluate(([tool, names]) => {
      const key = tool === '022' ? ['lgrr_rosters', 'lgrr_current'] : ['novel-study-circles', 'novel-study-circles-current'];
      const cur = () => JSON.parse(localStorage.getItem(key[0]))[localStorage.getItem(key[1])];
      const ta = document.getElementById('namesInput');
      ta.value = names.join('\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      const radio = document.getElementById('mode-count');
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
      const sv = document.getElementById('splitValue');
      sv.value = '1';
      sv.dispatchEvent(new Event('input', { bubbles: true }));
      if (tool === '027') document.getElementById('splitBtn').click();
      // Three roles for four students: the shape where picking greedily repeats most (4%; measured above).
      while (document.querySelectorAll('#roleList [data-remove-role]').length > 3) document.querySelector('#roleList [data-remove-role]').click();
      let repeats = 0, handed = 0, rolesN = 0;
      for (let i = 0; i < 500; i++) {
        const before = JSON.parse(JSON.stringify(cur().history || {}));
        let given;
        if (tool === '022') {
          document.getElementById('shuffleBtn').click();
          given = cur().lastGroups[0].members;
        } else {
          document.getElementById('logMeetingBtn').click();
          given = cur().meetings[0].groups[0].assignment;
        }
        rolesN = cur().roles.filter(r => (r.name || '').trim()).length;
        given.forEach(x => {
          if (!x.role) return;
          handed++;
          const held = before[x.name] || [];
          if (held.length && held[held.length - 1] === x.role) repeats++;
        });
      }
      return { repeats, handed, rolesN };
    }, [tool, CLASS.slice(0, 4)]);
    ok(out.rolesN === 3 && out.handed >= 500 * 3, `${tool}: the roles were handed out (${out.handed} hand-outs, ${out.rolesN} roles)`);
    ok(out.repeats === 0, `${tool}: a student got the role they held last time ${out.repeats} time(s) in 500 meetings`);
    ok(errors.length === 0, `${tool}: roles: no page errors (${errors.join(' | ')})`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\ngrouping adopters: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
