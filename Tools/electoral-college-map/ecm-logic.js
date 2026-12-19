// ecm-logic.js — the arithmetic of 115 Electoral College Map (H14, AI-171). Pure: no DOM, no
// storage. Held by Tools/electoral-college-map/test/ecm-logic.test.mjs (npm run test:electoral-map).
//
// A "unit" is anything that casts electoral votes as one: a state, DC, Maine's or Nebraska's
// statewide pair, or one of their districts. An assignment maps a unit id to 'A', 'B' or 'C'
// (no entry = not given out yet).

import {
  STATES, APPORTIONMENTS, DEFAULT_APPORTIONMENT, DISTRICTS, STATEWIDE_VOTES, TO_WIN, TOTAL, RESULTS, MESSAGES,
} from './ecm-data.js';

export const SIDES = Object.freeze(['A', 'B', 'C']);

function apportionmentOf(key) {
  return APPORTIONMENTS[key] || APPORTIONMENTS[DEFAULT_APPORTIONMENT];
}

/** Every unit under an apportionment, in alphabetical order of state with districts after their state. */
export function units(key) {
  const votes = apportionmentOf(key).votes;
  const out = [];
  for (const s of STATES) {
    const d = DISTRICTS[s.abbr];
    if (!d) {
      out.push({ id: s.abbr, abbr: s.abbr, state: s.abbr, name: s.name, label: s.name, votes: votes[s.abbr], district: 0 });
      continue;
    }
    out.push({ id: s.abbr, abbr: s.abbr, state: s.abbr, name: s.name, label: s.name + ' (statewide)', votes: STATEWIDE_VOTES, district: 0 });
    for (let i = 1; i <= d; i++) {
      out.push({ id: s.abbr + '-' + i, abbr: s.abbr + '-' + i, state: s.abbr, name: s.name,
        label: s.name + ' district ' + i, votes: 1, district: i });
    }
  }
  return out;
}

/** id -> votes for one apportionment. */
export function voteTable(key) {
  const out = {};
  for (const u of units(key)) out[u.id] = u.votes;
  return out;
}

/** The map's state name -> its unit id (the statewide unit for Maine and Nebraska). */
export function idForName(name) {
  const s = STATES.find(x => x.name === name);
  return s ? s.abbr : null;
}

/** What one more click does: clear -> A -> B (-> C when a third candidate is on) -> clear. */
export function nextOwner(current, third) {
  if (!current) return 'A';
  if (current === 'A') return 'B';
  if (current === 'B') return third ? 'C' : '';
  return '';
}

/** Votes per side and the votes not given out yet. */
export function tally(assign, key) {
  const t = { A: 0, B: 0, C: 0, open: 0 };
  for (const u of units(key)) {
    const side = assign && assign[u.id];
    if (side === 'A' || side === 'B' || side === 'C') t[side] += u.votes;
    else t.open += u.votes;
  }
  return t;
}

/** More open units than this and the count means nothing (WH13, AI-425): the panel asks for more places to be locked first. */
export const PATHS_MAX_OPEN = 40;

/**
 * "Paths to 270" (WH13, AI-425). Every way the open units (no owner yet) could be split between A and B,
 * each way counted once: no polls, no odds. Each Maine and Nebraska district is its own unit. Counts are
 * BigInt (2 to the 56th at most). Subset sums come from one pass of a knapsack count over 0..open votes.
 *   wins   how many splits end with 270 or more for that side
 *   tie    splits that end 269-269 (only possible while C holds nothing)
 *   neither  splits where no side has 270 and it is not a tie (a third candidate's locked votes)
 *   status 'already' (locked votes alone reach 270), 'possible', or 'cannot' (even every open unit is not enough)
 *   must   open units the side needs in every winning split (empty when 'already' or 'cannot')
 *   fewest the fewest open units that reach 270 for that side:
 *          largest first until one unit covers the rest, then the smallest unit that does; that is a minimum-count pick
 * Open units come back as ids; `openUnits` lists them in unit order.
 */
export function pathsTo270(assign, key) {
  const all = units(key);
  const locked = { A: 0, B: 0, C: 0 };
  const open = [];
  for (const u of all) {
    const side = assign && assign[u.id];
    if (side === 'A' || side === 'B' || side === 'C') locked[side] += u.votes;
    else open.push(u);
  }
  const openVotes = open.reduce((n, u) => n + u.votes, 0);
  const ways = new Array(openVotes + 1).fill(0n);
  ways[0] = 1n;
  for (const u of open) for (let s = openVotes; s >= u.votes; s--) ways[s] += ways[s - u.votes];
  let a = 0n, b = 0n, tie = 0n, neither = 0n;
  for (let s = 0; s <= openVotes; s++) {
    const at = locked.A + s, bt = locked.B + openVotes - s;
    if (at >= TO_WIN) a += ways[s];
    else if (bt >= TO_WIN) b += ways[s];
    else if (at === 269 && bt === 269) tie += ways[s];
    else neither += ways[s];
  }
  const side = (who, wins) => {
    const have = locked[who];
    const status = have >= TO_WIN ? 'already' : (have + openVotes >= TO_WIN ? 'possible' : 'cannot');
    const must = [], fewest = [];
    if (status === 'possible') {
      for (const u of open) if (have + openVotes - u.votes < TO_WIN) must.push(u.id);
      // largest first until one unit covers what is still missing, then the smallest unit that does
      let missing = TO_WIN - have;
      const left = open.map((u, i) => ({ u, i }));
      while (missing > 0 && left.length) {
        const cover = left.filter(x => x.u.votes >= missing).sort((x, y) => x.u.votes - y.u.votes || x.i - y.i)[0];
        const pick = cover || left.slice().sort((x, y) => y.u.votes - x.u.votes || x.i - y.i)[0];
        fewest.push(pick.u.id);
        missing -= pick.u.votes;
        left.splice(left.indexOf(pick), 1);
      }
      const rank = new Map(open.map((u, i) => [u.id, i]));
      fewest.sort((x, y) => rank.get(x) - rank.get(y));
    }
    return { wins, status, must, fewest };
  };
  return {
    open: open.length, openVotes, openUnits: open.map(u => u.id), locked,
    total: 1n << BigInt(open.length),
    A: side('A', a), B: side('B', b), tie, neither,
  };
}

/** A BigInt share as a percent with one decimal: 3n of 4n is "75.0". Exact (integer arithmetic). */
export function percentOf(part, whole) {
  if (whole <= 0n) return '0.0';
  const tenths = (part * 1000n) / whole;
  return (Number(tenths) / 10).toFixed(1);
}

/**
 * What the line under the tally says: someone has 270, a 269-269 tie, or (every vote given
 * out, three candidates) no one has a majority. `kind` is '' when the race is still open.
 */
export function verdict(t, names) {
  const nm = side => (names && names[side]) || ('Candidate ' + side);
  for (const side of SIDES) {
    if (t[side] >= TO_WIN) return { kind: 'win', side, text: MESSAGES.win.replace('{name}', nm(side)).replace('{n}', String(t[side])) };
  }
  if (t.A === 269 && t.B === 269) return { kind: 'tie', side: '', text: MESSAGES.tie };
  if (t.open === 0) return { kind: 'noMajority', side: '', text: MESSAGES.noMajority };
  return { kind: '', side: '', text: '' };
}

/** A past result as an assignment: the winner's units 'A', everything else 'B'. */
export function resultAssignment(result) {
  const all = units(result.apportionment);
  const out = {};
  if (result.aWins) {
    const won = new Set(result.aWins);
    for (const u of all) out[u.id] = won.has(u.id) ? 'A' : 'B';
  } else {
    const lost = new Set(result.bWins || []);
    for (const u of all) out[u.id] = lost.has(u.id) ? 'B' : 'A';
  }
  return out;
}

export function findResult(year) {
  return RESULTS.find(r => r.year === Number(year)) || null;
}

/** A count as a whole number of votes, or 0 for anything else. */
export function cleanCount(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 99999) : 0;
}

/**
 * The class mock election: per unit, the side with the most votes wins it. A unit with no votes
 * is left open; a unit whose top count is shared is left open and listed in `ties`.
 * `counts` maps unit id -> { A, B, C }; `third` says whether C is in the race.
 */
export function mockAssignment(counts, key, third) {
  const assign = {};
  const ties = [];
  const sides = third ? SIDES : ['A', 'B'];
  for (const u of units(key)) {
    const c = (counts && counts[u.id]) || {};
    let best = 0, who = [];
    for (const s of sides) {
      const n = cleanCount(c[s]);
      if (n > best) { best = n; who = [s]; } else if (n === best && n > 0) who.push(s);
    }
    if (best === 0) continue;
    if (who.length > 1) { ties.push(u.id); continue; }
    assign[u.id] = who[0];
  }
  return { assign, ties };
}

const NAME_MAX = 40;
function cleanName(v, fallback) {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, NAME_MAX) : '';
  return s || fallback;
}

/** The stored state, cleaned: unknown units, sides and fields are dropped. Never throws. */
export function cleanState(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const key = APPORTIONMENTS[r.apportionment] ? String(r.apportionment) : DEFAULT_APPORTIONMENT;
  const ids = new Set(units(key).map(u => u.id));
  const third = r.third === true;
  const names = {
    A: cleanName(r.names && r.names.A, 'Candidate A'),
    B: cleanName(r.names && r.names.B, 'Candidate B'),
    C: cleanName(r.names && r.names.C, 'Candidate C'),
  };
  const assign = {};
  if (r.assign && typeof r.assign === 'object') {
    for (const id of Object.keys(r.assign)) {
      const s = r.assign[id];
      if (ids.has(id) && (s === 'A' || s === 'B' || (s === 'C' && third))) assign[id] = s;
    }
  }
  const counts = {};
  if (r.counts && typeof r.counts === 'object') {
    for (const id of Object.keys(r.counts)) {
      if (!ids.has(id) || !r.counts[id] || typeof r.counts[id] !== 'object') continue;
      const row = {};
      for (const s of SIDES) { const n = cleanCount(r.counts[id][s]); if (n) row[s] = n; }
      if (Object.keys(row).length) counts[id] = row;
    }
  }
  const year = findResult(r.year) ? Number(r.year) : 0;
  const view = r.view === 'tiles' ? 'tiles' : 'map';
  return { apportionment: key, third, names, assign, counts, year, view };
}

export { TOTAL, TO_WIN };
