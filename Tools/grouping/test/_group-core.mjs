// _group-core.mjs: group-names.js and what it needs, without a page; hands for _group-chain.mjs that press nothing (AI-507).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './_group-chain.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const file = f => fs.readFileSync(path.join(root, f), 'utf8');
const BEFORE = ['Tools/missing-work-tracker/leave-ask.js', '_shared/grouping.js', '_shared/name-records.js', 'Tools/group-team-generator/gtg-memory.js', 'Tools/group-team-generator/gtg-teams.js', 'Tools/lab-group-role-randomizer/lgrr-rotate.js', 'Tools/novel-study-circles-manager/nsc-assess.js'].map(file);
export const SRC = file('Tools/grouping/group-names.js');
export function world(src = SRC) { const g = { console }; g.window = g; vm.createContext(g); g.JSON = vm.runInContext('JSON', g); BEFORE.concat([src]).forEach(s => vm.runInContext(s, g)); return g; }
export const plain = v => JSON.parse(JSON.stringify(v));
export const EMPTY = {
  '002': () => ({ name: 'A', names: '', keepApart: [], keepTogether: [], absentNames: [], pairHistory: {}, pairGen: 0, rosterName: '', idNames: {} }),
  '022': () => ({ name: 'A', students: '', keepApart: [], absent: [], lastExcludedForSafety: [], history: {}, groupHistory: { v: 1, gen: 0, keys: [], names: [], seen: [], pairs: {}, roles: {} }, lastGroups: null, rosterName: '', idNames: {} }),
  '027': () => ({ name: 'A', students: '', groups: [], meetings: [], history: {}, groupHistory: { v: 1, gen: 0, keys: [], names: [], seen: [], pairs: {}, roles: {} }, rosterName: '', idNames: {} })
};
export function hands(W, kind) {
  const G = W.GroupNames, H = W.Grouping.history, P = t => W.JSON.parse(JSON.stringify(parse(t))), inside = v => W.JSON.parse(JSON.stringify(v));
  let s = EMPTY[kind](), rosters = [], open = false, back = null, meetings = 0; const list = kind === '002' ? 'names' : 'students';
  const take = r => { s = plain(r.section); open = r.fresh; back = null; };
  return {
    get s() { return s; }, set s(v) { s = v; },
    hub: w => { rosters = Object.entries(w).map(([name, l]) => ({ name, students: l.map(([id, n]) => ({ id, name: n })) })); },
    section: () => plain(s),
    load: c => take(G.change(kind, inside(s), { to: c, next: inside(rosters.find(r => r.name === c).students.map(x => x.name)), rosters: inside(rosters), parse: P })),
    type: l => { s.settledNames = s[list]; s[list] = l.join('\n'); take(G.change(kind, inside(s), { typed: true, parse: P })); },
    asked: () => { if (!open || !s.nameAsk) return null; const l = G.asks(kind, inside(s), P), w = plain(G.words(l, {}, { roster: s.rosterName })); return { ...w, ticked: 0, focus: w.buttons[0][0] }; },
    answer: y => { open = false; if (!y) return; const before = plain(s); s = plain(G.answer(kind, inside(s), inside(Object.fromEntries(y.map((v, i) => [i, v]))), { parse: P, rosters: inside(rosters) }).section); back = before; },
    reopen: () => { open = !!s.nameAsk; },
    undo: () => { s = back; back = null; },
    same: (f, t) => { if (!G.held(kind, inside(s), f) || G.together(kind, inside(s), f, t)) return false; s = plain(G.same(kind, inside(s), f, t, { parse: P }).section); return true; },
    pair: (a, b, t) => { const l = s[t ? 'keepTogether' : 'keepApart']; if (!l.some(p => p.includes(a) && p.includes(b))) l.push([a, b]); },
    rate: (n, v) => { s.names = parse(s.names).map(x => (x.name === n ? n + ', ' + v : x.skill ? x.name + ', ' + x.skill : x.name)).join('\n'); },
    mark: n => { const m = inside(s); W.NscAssess.set(m.meetings[0], n, 'participated', 2); s = plain(m); },
    group: (tokens, size) => {
      const names = inside(G.namesOf(kind, inside(s), P)), t = inside(tokens), ids = x => G.idsOf(inside(s), inside(x));
      if (kind === '002') {
        const h = s.groupHistory || H.fromLegacy(inside({ pairHistory: s.pairHistory, pairGen: s.pairGen, idNames: s.idNames })), id = H.identify(inside(h), names, ids(names));
        const n = H.record(id.history, inside(id.members.reduce((g, m, i) => { const at = size ? i * 7 % Math.ceil(names.length / size) : 0; (g[at] = g[at] || []).push(m.key); return g; }, [])), { members: id.members }), l = H.toLegacyPairs(n);
        s.groupHistory = plain(n); s.pairHistory = plain(l.pairHistory); s.pairGen = l.pairGen;
        s.roleHistory = plain(W.GtgMemory.recordRoles(inside(s.roleHistory || {}), names, W.GtgMemory.assignRoles(names, t, inside(s.roleHistory || {}), s.pairGen, Math.random), s.pairGen));
        return;
      }
      const d = W.LabRotation.deal(inside(s.groupHistory), names, t, { idsFor: ids });
      s.groupHistory = plain(d.memory); s.history = plain(H.toLegacyRoles(d.memory));
      if (kind === '022') s.lastGroups = [{ station: null, members: plain(names).map(n => ({ name: n, role: d.assignment[n] })) }];
      else { s.groups = [{ id: 'g', label: 'Group 1', members: plain(names) }]; s.meetings.unshift({ id: 'm' + (++meetings), date: '', groups: [{ id: 'g', label: 'Group 1', assignment: plain(names).map(n => ({ name: n, role: d.assignment[n] })) }] }); }
    }
  };
}
