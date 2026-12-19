// pct-es.test.mjs - the Spanish pack for 085 (WG07), pure Node.
//   node Tools/parent-communication-templates/test/pct-es.test.mjs
// Reads the 16 English built-ins out of the page and holds the Spanish pack to them:
// every id present, no empty string, the named fields (the page's KNOWN_FIELDS) the
// same in both languages, the same number of free prompts, and no other [placeholder].
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', '..', '085-parent-communication-templates.html'), 'utf8');
let passed = 0; const fails = [];
const ok = (c, l) => { if (c) passed++; else { fails.push(l); console.log('  FAIL ' + l); } };

const m = /var BUILTIN = (\[[\s\S]*?\n {2}\]);/.exec(html);
const BUILTIN = vm.runInNewContext(m[1]);
const known = vm.runInNewContext(/var KNOWN_FIELDS = (\[[^\]]*\]);/.exec(html)[1]);
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(here, '..', 'pct-es.js'), 'utf8'), ctx);
const es = ctx.window.PctTranslations.es;

ok(BUILTIN.length === 16, 'the page has 16 built-ins');
ok(es.label === 'Español', 'label is Español');
ok(Object.keys(es.templates).length === 16, '16 Spanish templates');
const brackets = t => t.match(/\[[^\]]+\]/g) || [];
const named = t => brackets(t).filter(b => known.includes(b.slice(1, -1))).sort();
for (const t of BUILTIN) {
  const s = es.templates[t.id];
  ok(!!s, t.id + ' has a Spanish version');
  if (!s) continue;
  ok(typeof s.subject === 'string' && s.subject.trim() && typeof s.body === 'string' && s.body.trim(), t.id + ' has no empty string');
  const en = t.subject + '\n' + t.body, sp = s.subject + '\n' + s.body;
  ok(JSON.stringify([...new Set(named(en))]) === JSON.stringify([...new Set(named(sp))]), `${t.id}: same named fields (${named(en)} vs ${named(sp)})`);
  ok(named(en).length === named(sp).length, `${t.id}: each named field appears as often as in English`);
  ok(brackets(en).length === brackets(sp).length, `${t.id}: same number of [placeholders] (${brackets(en).length} vs ${brackets(sp).length})`);
  ok(!/\[[^\]]*\]/.test(sp.replace(/\[[^\]]+\]/g, '')), t.id + ': brackets balanced');
  ok(!/[ ]/.test(sp) && !/ {2,}/.test(sp), t.id + ': no stray double or non-breaking spaces');
  ok(/^Estimado\/a \[Parent\/Guardian\]:/.test(s.body), t.id + ': formal salutation');
}
for (const id of Object.keys(es.templates)) ok(BUILTIN.some(t => t.id === id), id + ' is a real template id');
ok(es.ui.subject === 'Asunto' && es.ui.divider.length > 5, 'ui strings');
ok(!/(Student|Parent\/Guardian)\]\s*(hijo|hija)/i.test(JSON.stringify(es)), 'no su hijo/a');
ok(!/\bmailto:|https?:\/\//.test(JSON.stringify(es)), 'no links, no service');

console.log(`pct-es: ${passed} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
