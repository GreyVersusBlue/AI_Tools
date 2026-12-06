// _load.mjs — rs-bank.js and rs-sort.js in a vm context, for the two 136 suites.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export function load() {
  const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['rs-bank.js', 'rs-sort.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'Tools/reading-sorts', f), 'utf8'), ctx, { filename: f });
  return ctx;
}
