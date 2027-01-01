// _teacher.mjs: a teacher's hands for the record-safety suites (AI-499). Every step goes through the real
// buttons of 006, 068, 123 and 124; the stores are only read. Invented children only.
//
//   const T = await teacher(browser, BASE);  await T.newClass('P1', ['Tom Ek', ...]);  ...  await T.end();
//
// T.answer = 'keep' | 'same' (every tick, then the first button) | 'remove' | 'cancel' | 'Escape' | 'hold' (left open) is what
// the teacher answers when 123 or 124 asks; T.asked holds the text of each question asked.
import { prepPage, settle } from '../../board-check/harness.mjs';
import { answers, once } from './_asks.mjs';

const T0 = new Date();
export const day = n => { const d = new Date(T0.getFullYear(), T0.getMonth(), T0.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* 006's own question at the save (AI-508), when it asks: same = every name is the same student, who keeps the id; else a new student with a
   new id. The other tools must not take either answer for theirs, which is what the suites with these hands are about. */
export async function hubReply(p, same) {
  if (!await p.$('#leaveAsk[open]')) return '';
  const text = await p.innerText('#leaveAsk');
  if (same) for (const b of await p.$$('#leaveAsk label:not(.la-all) input')) await b.check();
  await p.click('#leaveAsk [data-answer="keep"]'); await settle(p, 60);
  return text;
}

export async function teacher(browser, base, size = { width: 1280, height: 900 }) {
  const p = size.page || await prepPage(browser, base, size);
  p.setDefaultTimeout(6000);
  await answers(p);
  const at = f => p.url().includes(f);
  const go = async f => { await p.goto(base + '/Tools/' + f, { waitUntil: 'domcontentloaded' }); await settle(p, 150); };
  const T = {
    page: p, answer: 'keep', asked: [], errors: [],
    go,
    /* a second tab of the same browser: the same hands, the same stores */
    tab: async () => teacher(browser, base, { page: await p.context().newPage() }),
    close: () => p.close(),
    /* from the next page this tab opens it hears nothing of the other tabs (no storage events), or hears them again: a
       listener added to an open page comes after the page's own, so this has to be there first */
    async deaf(on) {
      if (!T.earplugs) { T.earplugs = true; await p.addInitScript(() => { if (sessionStorage.getItem('deaf')) window.addEventListener('storage', e => e.stopImmediatePropagation(), true); }); }
      await p.evaluate(on => (on ? sessionStorage.setItem('deaf', '1') : sessionStorage.removeItem('deaf')), on);
    },
    read: k => p.evaluate(k => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.data && v.v ? v.data : v; }, k),

    /* ---- 006 ---- */
    async hub(cls) {
      if (!at('006-')) await go('006-class-roster-hub.html');
      if (cls && await p.inputValue('#rosterSwitch').catch(() => '') !== cls) { await p.selectOption('#rosterSwitch', cls); await settle(p, 50); }
    },
    async newClass(name, names) {
      await go('006-class-roster-hub.html');
      if (await p.isVisible('#newRosterBtn')) { await once(p, { text: name }); await p.click('#newRosterBtn'); } else await p.fill('#rosterName', name);
      await settle(p, 60); await p.click('#tabText'); await p.fill('#namesInput', names.join('\n')); await p.click('#saveBtn'); await settle(p, 60); await p.click('#tabList');
    },
    /* the name typed over in its row, and 006 is told that it is the same student: the child's id stays. What 006 writes down of that answer since
       AI-513 is taken off again: these suites are about a new name that nothing vouches for (one from before v1126, or an old cached page), and
       then the tools ask as ever. With it: smoke-hub-tools.mjs and smoke-said-fuzz.mjs. Changed in the text list, and 006
       is told that it is another one: a new id */
    async rowRename(cls, from, to) {
      await T.hub(cls);
      const i = await p.evaluate(n => [...document.querySelectorAll('.stu-row')].findIndex(r => r.querySelector('input.nm').value === n), from);
      await p.locator('.stu-row input.nm').nth(i).fill(to); await p.click('#saveBtn'); await settle(p, 60); await hubReply(p, true);
      await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('crh_students_v1'), (k, v) => (k === 'mended' ? undefined : v)); localStorage.setItem('crh_students_v1', JSON.stringify(d)); });
    },
    /* the name a student goes by: with it 006 asks when the row gets another name, and rowRename's answer keeps the id (AI-508) */
    async goesBy(cls, name, v) {
      await T.hub(cls); await p.check('#showDetails');
      const i = await p.evaluate(n => [...document.querySelectorAll('.stu-row')].findIndex(r => r.querySelector('input.nm').value === n), name);
      await p.locator('.stu-row input.pf').nth(i).fill(v); await p.click('#saveBtn'); await settle(p, 60);
    },
    async textList(cls, f) {
      await T.hub(cls); await p.click('#tabText');
      const v = (await p.inputValue('#namesInput')).split('\n').filter(Boolean);
      await p.fill('#namesInput', f(v).join('\n')); await p.click('#saveBtn'); await settle(p, 60); await hubReply(p, false); await p.click('#tabList');
    },

    /* a class of the Name Picker: names, and no ids until 006 saves it */
    async picker(cls, names) {
      await go('007-Name%20Picker.html');
      await p.evaluate(([c, l]) => { const all = JSON.parse(localStorage.getItem('np_rosters') || '{}'); all[c] = l; localStorage.setItem('np_rosters', JSON.stringify(all)); }, [cls, names]);
    },
    /* the first Save of 006: every student gets an id */
    async giveIds(cls) { await T.hub(cls); await p.click('#saveBtn'); await settle(p, 60); },

    /* ---- 068 ---- */
    async load068(cls, save = true) {
      if (!at('068-')) await go('068-parent-contact-log.html');
      await once(p, { text: cls }); await p.click('#loadNamePickerBtn'); await p.evaluate(() => { window.__asks.next = []; }); await settle(p, 40);
      const said = await p.evaluate(() => [document.getElementById('namePickerHint'), document.getElementById('leftNote')].filter(e => e && e.offsetParent).map(e => e.innerText).join('\n'));
      if (save) { await p.click('#saveRosterBtn'); await settle(p, 40); }
      return said;
    },
    async log068(name, outcome) {
      if (!at('068-')) await go('068-parent-contact-log.html');
      await p.selectOption('#entryStudent', name); await p.fill('#entryOutcome', outcome); await p.click('#logEntryBtn'); await settle(p, 40);
    },
    /* the answer to one pair of 068's box: 'same' | 'leave' */
    async pair068(from, answer) {
      const li = p.locator('#leftNote li', { hasText: from + ' is now ' }).first(); await li.locator('[data-pair="' + answer + '"]').click(); await settle(p, 40);
      return p.innerText('#leftSaid');
    },
    /* the first pair of the box, whatever it says */
    async pair068x(answer) { await p.locator('#leftNote li [data-pair="' + answer + '"]').first().click(); await settle(p, 40); },
    entries: async () => Object.fromEntries((await T.read('pcl_entries_v1') || []).map(e => [e.outcome, e.student])),

    /* ---- the question of 123 and 124 ---- */
    async reply() {
      if (!await p.$('#leaveAsk[open]')) return '';
      const text = await p.innerText('#leaveAsk'); T.asked.push(text);
      if (T.answer === 'hold') return text;
      if (T.answer === 'Escape') await p.keyboard.press('Escape');
      else {
        if (T.answer === 'same') for (const b of await p.$$('#leaveAsk li input, #leaveAsk label:not(.la-all) input')) await b.check();
        /* the question for a class that has just got its ids (AI-506) has 'All ... are the same students' for it */
        const all = T.answer === 'same' && await p.$('#leaveAsk [data-answer="show"]:not([hidden])');
        const b = all || await p.$('#leaveAsk [data-answer="' + T.answer + '"]');
        if (b && await b.isVisible()) await b.click(); else await p.click('#leaveAsk [data-answer="keep"]');
      }
      await settle(p, 40); return text;
    },

    /* ---- 123 ---- */
    async add123(cls) { await go('123-attendance-lunch-count.html'); await p.selectOption('#rosterSelect', cls); await p.click('#addSectionBtn'); await settle(p, 40); },
    async mark123(cls, name, ago, taps = 2) {
      if (!at('123-')) await go('123-attendance-lunch-count.html');
      await p.selectOption('#sectionSelect', cls); await p.fill('#dateInput', day(ago)); await p.dispatchEvent('#dateInput', 'change'); await settle(p, 30);
      const i = await p.evaluate(n => [...document.querySelectorAll('button.who .nm')].findIndex(e => e.firstChild.textContent === n), name);
      for (let k = 0; k < taps; k++) await p.locator('button.who').nth(i).click();
    },
    async sync123(cls) {
      await go('123-attendance-lunch-count.html'); await p.selectOption('#sectionSelect', cls); await p.click('#syncBtn'); await settle(p, 40);
      await T.reply(); return p.innerText('#status');
    },
    /* { 'Tom Ek|<id>': marks } for one class */
    marks123: async cls => {
      const s = (await T.read('alc_v1')).sections[cls], out = {};
      s.students.forEach(st => { out[st.name + '|' + st.id] = Object.values(s.days).filter(d => d.a[st.id]).length; }); return out;
    },

    /* ---- 124 ---- */
    async open124() { if (!at('124-')) await go('124-missing-work-tracker.html'); await p.evaluate(() => { document.getElementById('setup').open = true; }); },
    async add124(sec) { await T.open124(); await p.fill('#newSection', sec); await p.click('#addSectionBtn'); await settle(p, 40); },
    async use124(sec, cls) { await T.open124(); await p.selectOption('#sectionSelect', sec); await p.selectOption('#rosterSelect', cls); await p.click('#useRosterBtn'); await settle(p, 40); await T.reply(); return p.innerText('#msg'); },
    async type124(sec, names) { await T.open124(); await p.selectOption('#sectionSelect', sec); await p.fill('#namesBox', names.join('\n')); await p.click('#useNamesBtn'); await settle(p, 40); await T.reply(); return p.innerText('#msg'); },
    async mark124(sec, name, title) {
      await T.open124(); await p.selectOption('#sectionSelect', sec);
      if (!(await p.$$eval('th[data-a] .a-title', x => x.map(e => e.textContent))).includes(title)) { await p.fill('#newTitle', title); await p.click('#addABtn'); await settle(p, 40); }
      await p.evaluate(([n, t]) => {
        const tr = [...document.querySelectorAll('#gridBody tr')].find(r => r.querySelector('th.stu').firstChild.textContent === n);
        const a = [...document.querySelectorAll('th[data-a]')].find(h => h.querySelector('.a-title').textContent === t).dataset.a;
        tr.querySelector('button[data-aid="' + a + '"]').click();
      }, [name, title]);
    },
    marks124: async sec => {
      const s = (await T.read('mwt_v1')).sections[sec], out = {};
      s.students.forEach(st => { out[st.name + '|' + st.id] = Object.values(s.cells).filter(c => c[st.id]).length; }); return out;
    },
    end: () => p.context().close(),
  };
  p.on('pageerror', e => T.errors.push(String(e.message)));
  return T;
}
/* marks by name, ids dropped: { 'Tom Ek': [3, 1] } */
export const byName = m => { const o = {}; Object.entries(m).forEach(([k, n]) => { const x = k.split('|')[0]; (o[x] = o[x] || []).push(n); }); return o; };
