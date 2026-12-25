// _snapshot-seed.mjs — the made-up school the 006 snapshot suite (and its screenshots) read. Not run by itself.
// Every name here is invented. The ids are the ones 006 itself mints into crh_students_v1 when the roster
// opens; the other tools' keys are written after that, tagged with those ids, in the shapes their own code writes
// (123 and 124 are Store envelopes { v, data }, 068 and 006's flags are bare).
//
//   Period 2 Geography   Marco Polo (a full record: 14 non-present days, 11 missing items, 7 contacts),
//                        Ada Lovelace (a little of everything), Mansa Musa (nothing anywhere),
//                        Sam Lee (shares his name with Sam Lee of Period 4 Civics: 068 keeps names only),
//                        Ida B Wells (flags only), Zheng He (only an old entry: out of the 30-day range)
//   Period 4 Civics      Sam Lee (another child), Hypatia Alexandria

export const ROSTERS = {
  'Period 2 Geography': ['Marco Polo', 'Ada Lovelace', 'Mansa Musa', 'Sam Lee', 'Ida B Wells', 'Zheng He'],
  'Period 4 Civics': ['Sam Lee', 'Hypatia Alexandria'],
};

/* Opens `url` with the rosters seeded, then writes the other keys with the real ids. Returns { today, ids }. */
export async function seedWorld(page, url, { projector = false, extra = null } = {}) {
  await page.addInitScript(r => { if (!localStorage.getItem('np_rosters')) localStorage.setItem('np_rosters', JSON.stringify(r)); }, ROSTERS);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  // opening each roster makes 006 mint its ids
  await page.selectOption('#rosterSwitch', 'Period 4 Civics');
  await page.waitForTimeout(200);
  await page.selectOption('#rosterSwitch', 'Period 2 Geography');
  await page.waitForTimeout(300);
  return page.evaluate(({ projector, extra }) => {
    const today = StudentFlags.dayKey();
    const iso = n => { const d = new Date(); d.setDate(d.getDate() - n); return StudentFlags.dayKey(d); };
    const recs = JSON.parse(localStorage.getItem('crh_students_v1')).rosters;
    const id = (roster, name) => recs[roster].students.find(s => s.name === name).id;
    const ids = {
      marco: id('Period 2 Geography', 'Marco Polo'), ada: id('Period 2 Geography', 'Ada Lovelace'), mansa: id('Period 2 Geography', 'Mansa Musa'),
      sam: id('Period 2 Geography', 'Sam Lee'), ida: id('Period 2 Geography', 'Ida B Wells'), zheng: id('Period 2 Geography', 'Zheng He'),
      sam4: id('Period 4 Civics', 'Sam Lee'), hyp: id('Period 4 Civics', 'Hypatia Alexandria'),
    };
    const P2 = 'Period 2 Geography', P4 = 'Period 4 Civics';
    // 123: 14 non-present days for Marco (A, T, E mixed), 3 for Ada, an old absence for Zheng
    const days = {};
    const mark = (n, sid, m) => { const k = iso(n); days[k] = days[k] || { a: {}, l: {} }; days[k].a[sid] = m; };
    for (let n = 1; n <= 14; n++) mark(n, ids.marco, n % 3 === 0 ? 'T' : n % 5 === 0 ? 'E' : 'A');
    for (let n = 1; n <= 20; n++) { if (n > 14) mark(n, ids.marco, 'P'); mark(n, ids.mansa, 'P'); }
    mark(2, ids.ada, 'A'); mark(5, ids.ada, 'T'); mark(9, ids.ada, 'P');
    mark(80, ids.zheng, 'A');
    const st = (r, list) => list.map(([sid, name]) => ({ id: sid, name }));
    const alc = { v: 1, data: { v: 1, current: P2, sections: { [P2]: { rosterName: P2,
      students: st(P2, [[ids.marco, 'Marco Polo'], [ids.ada, 'Ada Lovelace'], [ids.mansa, 'Mansa Musa'], [ids.sam, 'Sam Lee'], [ids.ida, 'Ida B Wells'], [ids.zheng, 'Zheng He']]), days } } } };
    localStorage.setItem('alc_v1', JSON.stringify(alc));
    // 124: Marco has 11 missing items (some undated), Ada 1 missing and 1 late
    const assignments = [], cells = {};
    for (let n = 0; n < 12; n++) {
      const aid = 'm' + n;
      assignments.push({ id: aid, title: n === 3 ? 'Map of the trade routes of the Indian Ocean, with a key and a short paragraph on monsoon winds' : 'Worksheet ' + (n + 1), due: n === 7 ? '' : iso(25 - n * 2) });
      cells[aid] = {};
      if (n < 11) cells[aid][ids.marco] = 'M';
      if (n === 1) cells[aid][ids.ada] = 'M';
      if (n === 2) cells[aid][ids.ada] = 'L';
    }
    localStorage.setItem('mwt_v1', JSON.stringify({ v: 1, data: { v: 1, current: P2, sections: { [P2]: { rosterName: P2,
      students: st(P2, [[ids.marco, 'Marco Polo'], [ids.ada, 'Ada Lovelace']]), assignments, cells } } } }));
    // 068: 7 entries for Marco (one with a long outcome), 1 for Ada, 2 under the name Sam Lee (two children bear it)
    const e = (student, n, reason, outcome) => ({ id: 'e' + student.replace(/\W/g, '') + n, student, date: iso(n), method: n % 2 ? 'Phone call' : 'Email', reason, initials: 'TM', outcome });
    const entries = [];
    for (let n = 1; n <= 7; n++) entries.push(e('Marco Polo', n * 3, n === 2 ? 'Missing work' : 'Check-in', n === 1 ? 'Spoke with a parent about the monsoon map and agreed on a plan for the two weeks ahead, with a short check on Friday and a call after the unit test to see how it went at home' : 'Reached a guardian; will send the packet home'));
    entries.push(e('Ada Lovelace', 4, 'Good news', 'Shared a kind note'));
    entries.push(e('Sam Lee', 6, 'Check-in', 'Left a message'), e('Sam Lee', 9, 'Missing work', 'Sent a reminder'));
    localStorage.setItem('pcl_entries_v1', JSON.stringify(entries));
    // 006's own flags: Ida is absent today, Marco is not to be cold called
    localStorage.setItem('crh_flags_v1', JSON.stringify({ version: 1, flags: { [ids.ida]: { absent: today }, [ids.marco]: { noCall: true } } }));
    if (projector) localStorage.setItem('gvb-command-center:settings', JSON.stringify({ projector: true }));
    if (extra) (new Function('ids', 'iso', 'P2', 'P4', 'localStorage', extra))(ids, iso, P2, P4, localStorage);
    return { today, ids };
  }, { projector, extra });
}
