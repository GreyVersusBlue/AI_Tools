// smoke-namesakes.mjs: loading a renamed class in 068 never moves another child's contacts (AI-499).
//
//   node Tools/parent-contact-log/test/smoke-namesakes.mjs   (npm run test:parent-log-namesakes; port 11650)
//
// 068 keeps a student as a NAME. P1 and P2 each have a Tom Ek; a contact is logged for P2's; P1's is renamed in
// 006; "Load from Name Picker" of P1 used to rename the contact of P2's. Everything here is done with the real
// buttons of 006 and 068 (../../missing-work-tracker/test/_teacher.mjs).
import { serve, launch, settle } from '../../board-check/harness.mjs';
import { teacher } from '../../missing-work-tracker/test/_teacher.mjs';

const PORT = 11650, BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT), browser = await launch();
const P1 = ['Tom Ek', 'Ada Byron', 'Kai Oduya'], P2 = ['Tom Ek', 'Bea Cole', 'Cy Dunn'];
const block = async (label, f) => {
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};

await block('two classes, one name', async T => {
  await T.newClass('P1', P1); await T.newClass('P2', P2);
  await T.load068('P1'); await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call');
  await T.rowRename('P1', 'Tom Ek', 'Tom Ekman');
  const said = await T.load068('P1');
  eq(await T.entries(), { 'P2 Tom call': 'Tom Ek' }, "loading P1 leaves the contact of P2's Tom Ek under his name");
  ok(/1 contact/.test(said) && /Tom Ek/.test(said) && /Tom Ekman/.test(said) && /Edit/.test(said), `068 says what stayed and how to change it (${JSON.stringify(said)})`);
});

console.log(`\nsmoke-namesakes: ${passed} passed, ${failed} failed`);
await browser.close(); server.close(); void settle;
process.exit(failed ? 1 : 0);
