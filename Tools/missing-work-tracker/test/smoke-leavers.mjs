// smoke-leavers.mjs: 123 "Update from roster" and 124 "Use this roster" / "Use these names" never delete a mark
// without asking (AI-499).
//
//   node Tools/missing-work-tracker/test/smoke-leavers.mjs   (npm run test:leavers; port 11651)
//
// A child renamed in 006's text list gets a new id, and both tools used to delete every mark of the old one without
// a word. Everything here is done with the real buttons of 006, 123 and 124 (_teacher.mjs).
import { serve, launch } from '../../board-check/harness.mjs';
import { teacher, byName } from './_teacher.mjs';

const PORT = 11651, BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT), browser = await launch();
const P1 = ['Tom Ek', 'Ada Byron', 'Kai Oduya'];
const block = async (label, f) => {
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};
const swap = (a, b) => l => l.map(x => (x === a ? b : x));

await block('renamed in the text list', async T => {
  await T.newClass('P1', P1);
  await T.add123('P1'); await T.mark123('P1', 'Ada Byron', 1); await T.mark123('P1', 'Ada Byron', 2); await T.mark123('P1', 'Tom Ek', 2);
  await T.add124('Science'); await T.use124('Science', 'P1'); await T.mark124('Science', 'Ada Byron', 'Essay'); await T.mark124('Science', 'Tom Ek', 'Essay');
  await T.textList('P1', swap('Ada Byron', 'Ada King'));
  await T.sync123('P1');
  eq(byName(await T.marks123('P1'))['Ada Byron'], [2], "123: Ada Byron's 2 marks are still there after Update from roster and the default answer");
  await T.use124('Science', 'P1');
  eq(byName(await T.marks124('Science'))['Ada Byron'], [1], "124: Ada Byron's mark is still there after Use this roster and the default answer");
  await T.type124('Science', ['Tom Ek', 'Kai Oduya']);
  eq(byName(await T.marks124('Science'))['Ada Byron'], [1], "124: ... and after Use these names without her");
});

console.log(`\nsmoke-leavers: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
