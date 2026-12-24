// _preview-adopters-all.mjs — `npm run test:preview-adopters`: every part of the print-preview adopter suite, one
// after the other, as the one suite it was before AI-480 split it (see _preview-adopters.mjs). Starts with `_`, so
// it is a helper and not a suite of its own: CI and run-suites.mjs run the parts.
//
//   node Tools/print-kit/test/_preview-adopters-all.mjs              all parts; exits 1 if any fails
//   node Tools/print-kit/test/_preview-adopters-all.mjs --only 051   the part that holds 051 (unknown number: exits 1)

import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PARTS } from './_preview-adopters.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const at = args.indexOf('--only');
const only = at >= 0 ? args[at + 1] : null;
let parts = Object.keys(PARTS);
if (at >= 0) {
  parts = parts.filter(k => PARTS[k].includes(only));
  if (!parts.length) { console.log(`FAIL no adopter ${only ? 'numbered ' + only : '(--only needs a number)'}: nothing was checked`); process.exit(1); }
}
let bad = 0;
for (const k of parts) {
  const r = spawnSync(process.execPath, [path.join(here, `smoke-preview-adopters-${k}.mjs`), ...args], { stdio: 'inherit' });
  if (r.status !== 0) { bad++; console.log(`part ${k} FAILED (exit ${r.status})`); }
}
console.log(bad ? `${bad} of ${parts.length} part${parts.length === 1 ? '' : 's'} failed` : `all ${parts.length} part${parts.length === 1 ? '' : 's'} passed`);
process.exit(bad ? 1 : 0);
