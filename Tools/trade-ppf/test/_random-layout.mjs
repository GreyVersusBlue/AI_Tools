// _random-layout.mjs — the long layout run for 164: N random scenarios (default 500, with big and small countries and long names) at every step on
// the stage at one size, every graph and caption probed (see _probe.mjs). Not a suite (it starts with "_"); run it by hand, under the suites lock,
// once per size and per font:
//   node Tools/trade-ppf/test/_random-layout.mjs 1280 720 500
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node Tools/trade-ppf/test/_random-layout.mjs 1024 768 500
// Port 11453. Exits 1 on any problem.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { probe } from './_probe.mjs';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ppf-model.js']) vm.runInContext(fs.readFileSync(path.join(site, 'Tools/trade-ppf', f), 'utf8'), ctx);
const M = ctx.PpfModel;
const [W, H, N] = [+process.argv[2] || 1280, +process.argv[3] || 720, +process.argv[4] || 500];
const server = await serve(11453), browser = await launch();
const page = await prepPage(browser, 'http://127.0.0.1:11453', { width: W, height: H });
await page.goto('http://127.0.0.1:11453/Tools/164-trade-ppf.html'); await settle(page, 300);
await page.click('#presentBtn'); await settle(page, 400);
let seed = 424242; const rnd = m => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return 1 + (seed % m); };
const NAMES = ['Aland', 'The Grand Duchy of Ostmark', 'Westmarch-on-the-Thorne', 'Kingdom of Lower Brae', 'Bland', 'Northumbrian Free Cities'];
const GOODS = [['grain', 'cloth'], ['yards of woollen cloth', 'barrels of herring'], ['a quite long first good', 'a quite long second good'], ['bread', 'scarves']];
let runs = 0, bad = 0;
for (let t = 0; t < N; t++) {
  const big = t % 3 === 0, g = GOODS[rnd(GOODS.length) - 1], n0 = NAMES[rnd(NAMES.length) - 1];
  let n1 = NAMES[rnd(NAMES.length) - 1]; if (n1 === n0) n1 = 'Other land';
  const sp = { goods: { a: M.plain(g[0]), b: M.plain(g[1]) }, countries: [{ name: n0, workers: rnd(big ? 1000 : 40), perWorker: { a: rnd(big ? 100 : 12), b: rnd(big ? 100 : 12) } }, { name: n1, workers: rnd(big ? 1000 : 40), perWorker: { a: rnd(big ? 100 : 12), b: rnd(big ? 100 : 12) } }] };
  if (M.validate(sp).length || !M.tradeRange(sp).exists) continue;
  for (let st = 0; st <= 5; st++) {
    await page.evaluate(([x, s]) => window.__ppf.load(x, s, null, null), [sp, st]); await settle(page, 30);
    const m = await probe(page); runs++;
    if (m.problems.length) { bad++; if (bad < 12) console.log(`FAIL ${JSON.stringify(sp.countries)} ${JSON.stringify(g)} step ${st + 1}: ${m.problems.slice(0, 2).join(' / ')}`); }
  }
}
console.log(`${W}x${H}: ${runs} runs, ${bad} with a problem`);
await browser.close(); server.close();
process.exit(bad ? 1 : 0);
