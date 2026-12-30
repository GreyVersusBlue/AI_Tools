// _asks.mjs: answers the questions of LeaveAsk.sure() and askText(), which stand where 001, 002, 008, 013, 022, 027, 033, 068, 123 and 124
// had confirm() and prompt() (AI-509). What page.on('dialog') was for those. Each question is really opened, and its own button pressed,
// before the click that asked it returns.
//
//   await answers(page, { yes, text })      every question from now on, also after a reload: yes (default) or no; text goes into the box
//                                           (default: what stands in it). Before the first page.goto() too. no = Cancel, or Escape
//                                           where there is no such button (the optional notes of 001 and 008)
//   await once(page, { yes, text })         the next question only; any other stays open unless answers() was called
//   await asked(page)                       'confirm:<words>' or 'prompt:<words>' of each question answered since the page was loaded
// 'Is this the same student?' and its like are not answered here.
function inPage(o) {
  if (window.__asks) { if (o) Object.assign(window.__asks, { all: o }); return; }
  const A = window.__asks = { all: o, next: [], log: [] }, done = new WeakSet();
  const look = () => {
    const d = document.querySelector('#leaveAsk[data-ask]');
    if (!d || !d.open || done.has(d)) return;
    const a = A.next.shift() || A.all;
    if (!a) return;
    done.add(d);
    const box = d.querySelector('#leaveAskText');
    A.log.push((d.dataset.ask === 'text' ? 'prompt:' : 'confirm:') + [...d.querySelectorAll('h2, p:not(.la-more)')].map(x => x.textContent).join(' '));
    if (a.yes === false) { const no = d.querySelector('[data-answer="cancel"]'); if (no) no.click(); else d.dispatchEvent(new Event('cancel', { cancelable: true })); return; }
    if (box && typeof a.text === 'string') box.value = a.text;
    (d.querySelector('[data-answer="remove"]:not([hidden])') || d.querySelector('[data-answer="keep"]')).click();
  };
  new MutationObserver(look).observe(document, { childList: true, subtree: true });
}
const put = (page, o) => page.evaluate(inPage, o).catch(() => {});
export async function answers(page, o = {}) { await page.addInitScript(inPage, o); await put(page, o); }
export async function once(page, o = {}) { await put(page, null); await page.evaluate(o => { window.__asks.next.push(o); }, o); }
export const asked = page => page.evaluate(() => (window.__asks ? window.__asks.log : []));
