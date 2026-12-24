// ecm-logic.js — the arithmetic of 115 Electoral College Map (H14, AI-171). Pure: no DOM, no
// storage. Held by Tools/electoral-college-map/test/ecm-logic.test.mjs (npm run test:electoral-map).
//
// A "unit" is anything that casts electoral votes as one: a state, DC, Maine's or Nebraska's
// statewide pair, or one of their districts. An assignment maps a unit id to 'A', 'B' or 'C'
// (no entry = not given out yet).

import {
  STATES, APPORTIONMENTS, DEFAULT_APPORTIONMENT, DISTRICTS, STATEWIDE_VOTES, TO_WIN, TOTAL, RESULTS, MESSAGES,
  APPORTIONMENT_POPULATION, HOUSE_SIZE, LAB_MIN, LAB_MAX,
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

/* ── the House apportionment lab (WH14, AI-487) ────────────────────────────────────────────────
   Pure arithmetic over the Census Bureau's apportionment populations (ecm-data.js). Nothing here is
   rounded before it is compared: two states' priority values are compared as whole numbers (BigInt),
   so rounding never decides a seat. */

/**
 * The method of equal proportions (Huntington-Hill), the method in use since the 1941 law.
 * Every state gets one seat first; each later seat goes to the state with the highest priority value
 *   P / sqrt(n * (n - 1))   where P is its population and n is the seat it would be (2, 3, 4, ...).
 * `pops` maps abbreviation -> apportionment population; `seats` is the House size (at least the number
 * of states). Returns
 *   seats  abbreviation -> seats
 *   order  every seat after the first one each, in the order handed out:
 *          { house (the seat's number in the House, 51 for the first of these), abbr, n (the state's seat
 *          number), priority (for display; a float), pop }
 * Compared exactly: priority(a) > priority(b) when Pa^2 * nb(nb-1) > Pb^2 * na(na-1), in BigInt. A tie
 * (it has never happened in a census) goes to the state with the larger population, then to the
 * abbreviation that comes first in the alphabet.
 */
export function huntingtonHill(pops, seats) {
  const abbrs = Object.keys(pops).sort();
  const count = abbrs.length;
  const total = Math.max(count, Math.floor(Number(seats)) || count);
  const have = {};
  const sq = {};
  for (const a of abbrs) { have[a] = 1; sq[a] = BigInt(pops[a]) * BigInt(pops[a]); }
  const weight = n => BigInt(n) * BigInt(n - 1);
  const order = [];
  for (let house = count + 1; house <= total; house++) {
    let best = null;
    for (const a of abbrs) {
      if (best === null) { best = a; continue; }
      const left = sq[a] * weight(have[best] + 1);
      const right = sq[best] * weight(have[a] + 1);
      if (left > right || (left === right && pops[a] > pops[best])) best = a;
    }
    have[best]++;
    order.push({ house, abbr: best, n: have[best], priority: pops[best] / Math.sqrt(have[best] * (have[best] - 1)), pop: pops[best] });
  }
  return { seats: have, order };
}

/** The House size at which the smallest state's population is one seat's worth: round(total / smallest). Integers only. */
export function wyomingSize(pops) {
  const v = Object.values(pops);
  const total = v.reduce((s, x) => s + x, 0);
  const min = Math.min(...v);
  return Math.floor((2 * total + min) / (2 * min));
}

/**
 * The fewest people a state that lost the last seat would have needed to add to win it:
 * the smallest whole number x with (P + x) squared over its weight above the winner's, compared exactly.
 * `winner` and `loser` are order entries ({ pop, n }); the loser's n is the seat it was after.
 */
export function missedBy(winner, loser) {
  const w = BigInt(winner.n) * BigInt(winner.n - 1);
  const l = BigInt(loser.n) * BigInt(loser.n - 1);
  const target = BigInt(winner.pop) * BigInt(winner.pop) * l;   // (P + x)^2 * w must be above this
  let x = BigInt(Math.max(0, Math.floor(winner.priority * Math.sqrt(Number(l)) - loser.pop) - 2));
  for (;;) {
    const p = BigInt(loser.pop) + x;
    if (p * p * w > target) return Number(x);
    x++;
  }
}

/** Electoral votes at a House size: seats + 2 for each state. The District gets what it would as a state, but no more than the least populous state (23rd Amendment). */
export function electoralVotes(pops, seats) {
  const votes = {};
  let least = null;
  for (const a of Object.keys(pops)) {
    votes[a] = seats[a] + 2;
    if (least === null || pops[a] < pops[least]) least = a;
  }
  // The District's own population is larger than the least populous state's in both censuses
  // (resident, Table 2: 2020 DC 689,545 against Wyoming 576,851; 2010 601,723 against 563,626), so as a
  // state it would get at least as many seats, and the cap is the number it gets.
  const dc = votes[least];
  const states = Object.values(votes).reduce((s, v) => s + v, 0);
  const total = states + dc;
  return { votes, dc, least, total, majority: Math.floor(total / 2) + 1 };
}

/** The sizes the lab accepts: a whole number from LAB_MIN to LAB_MAX. Empty, null or not a number is `fallback` (the size in use, 435 at the start), never the smallest size. */
export function cleanSize(v, fallback = HOUSE_SIZE) {
  if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return fallback;
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(LAB_MAX, Math.max(LAB_MIN, n));
}

export const LAB_SORTS = Object.freeze(['name', 'pop', 'seats', 'change', 'per']);

/** The lab's saved choices, cleaned; null when there is nothing saved. */
export function cleanLab(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    open: raw.open === true,
    census: raw.census === '2010' ? '2010' : '2020',
    size: cleanSize(raw.size),
    sort: LAB_SORTS.includes(raw.sort) ? raw.sort : 'name',
    desc: raw.desc === true,
  };
}

/**
 * Everything the lab shows for one census and size: a row per state, the totals, the seats around
 * the line, and the extremes. A state's change is its seats now minus its seats at 435 (the same census).
 *   rows    { abbr, name, pop, seats, base, change, per (people per seat, rounded), votes, dcRow:false }
 *   window  the ten seats around the last one: from size - 4 to size + 5, each an order entry plus `given`
 *           (true up to the size) and `margin` for the last two
 *   most, fewest   the rows with the most and the fewest people per seat
 */
export function labModel(census, size) {
  const key = census === '2010' ? '2010' : '2020';
  const pops = APPORTIONMENT_POPULATION[key];
  const n = cleanSize(size);
  const here = huntingtonHill(pops, n + 5);
  const seatsAt = new Map(Object.keys(pops).map(a => [a, 1]));
  for (const e of here.order) if (e.house <= n) seatsAt.set(e.abbr, e.n);
  const base = huntingtonHill(pops, HOUSE_SIZE).seats;
  const seats = Object.fromEntries(seatsAt);
  const ev = electoralVotes(pops, seats);
  const names = Object.fromEntries(STATES.map(s => [s.abbr, s.name]));
  const rows = Object.keys(pops).map(a => ({
    abbr: a, name: names[a], pop: pops[a], seats: seats[a], base: base[a], change: seats[a] - base[a],
    per: Math.round(pops[a] / seats[a]), votes: ev.votes[a],
  }));
  const win = here.order.filter(e => e.house >= n - 4 && e.house <= n + 5).map(e => Object.assign({}, e, { given: e.house <= n }));
  const sorted = rows.slice().sort((x, y) => x.per - y.per || (x.abbr < y.abbr ? -1 : 1));
  const total = Object.values(pops).reduce((s, v) => s + v, 0);
  return {
    census: key, size: n, rows, seatsTotal: Object.values(seats).reduce((s, v) => s + v, 0), pop: total,
    ev, window: win, most: sorted[sorted.length - 1], fewest: sorted[0],
    last: win.find(e => e.house === n) || null, next: win.find(e => e.house === n + 1) || null,
  };
}

/** The rows sorted by a column (name, pop, seats, change, per); ties by name. */
export function sortRows(rows, by, desc) {
  const col = LAB_SORTS.includes(by) ? by : 'name';
  const dir = desc ? -1 : 1;
  return rows.slice().sort((x, y) => {
    const a = x[col], b = y[col];
    const c = typeof a === 'string' ? a.localeCompare(b, 'en') : a - b;
    return c * dir || x.name.localeCompare(y.name, 'en');
  });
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
  const out = { apportionment: key, third, names, assign, counts, year, view };
  const lab = cleanLab(r.lab);
  if (lab) out.lab = lab;   // optional: absent in every state saved before WH14, and an older build ignores it
  return out;
}

export { TOTAL, TO_WIN, HOUSE_SIZE, LAB_MIN, LAB_MAX };
