// verify-offline-copy.mjs — proves AI_Tools-offline.zip actually works when
// opened via a real file:// URL, not just that make-offline-copy.mjs ran
// without throwing.
//
//   node Tools/board-check/verify-offline-copy.mjs        (or: npm run offline:verify)
//
// Unzips to a scratch directory OUTSIDE the repo and opens each patched
// entry point with a real file:// URL in headless Chromium — using an http
// server here (the way the other test suites do, via harness.mjs's serve())
// would defeat the entire point of testing file://.
//
// Some tools have a real, pre-existing (not introduced by the offline-copy
// generator) dependency on the open internet regardless of file:// vs http —
// e.g. Blank Map Generator auto-runs a Wikimedia Commons search for a new
// project, and the _ds design-system stylesheet some tools link @imports
// Google Fonts (the same site-wide gap harness.mjs's own test suites already
// document and work around). A sandboxed CI/container network can't reach
// either, and shouldn't be expected to — what matters for THIS check is
// whether the LOCAL file:// loading (the thing this generator actually
// fixes) works, not whether Wikimedia/Google Fonts happen to be reachable
// from wherever this script runs. So: a failed request to a genuine offsite
// http(s) URL is logged but not fatal; a failed request to a local file://
// resource, or any uncaught page error, is fatal.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { launch, SITE } from './harness.mjs';

const ZIP_PATH = path.join(SITE, 'AI_Tools-offline.zip');

const LANDING = 'Click Me! (Start Here).html';     // the staged index.html; see make-offline-copy.mjs
const ENTRIES = [
  LANDING,
  'Tools/046-blank-map-generator.html',
  'Tools/035-schedule-visualizer.html',
  'Tools/036-final_grade_checker.html',
  'Tools/032-School Calendar Visualizer.html',
  'Tools/007-Name Picker.html',
  'Tools/008-behavior-points-tracker.html',
  'Tools/004-Classroom Timer.html',
  'Tools/005-Seating Chart Generator.html',
  'Tools/classroom-timer/mirror.html',
  'Tools/010-command-center-dashboard.html',
];

function fail(msg) {
  console.error('verify-offline-copy: ' + msg);
  process.exit(1);
}

if (!fs.existsSync(ZIP_PATH)) {
  fail(`${path.relative(SITE, ZIP_PATH)} not found — run \`npm run offline:build\` first.`);
}

// Unzip portably. `unzip` is the obvious choice on Linux/macOS but simply
// doesn't exist on Windows, where this repo is also edited — so fall back to
// bsdtar (`tar.exe`, shipped in System32 since Windows 10 1803, and on macOS),
// which reads zip archives natively. GNU tar on Linux does NOT, hence the
// order: unzip first, tar only as the fallback.
function unzipTo(zip, dest) {
  const attempts = [
    ['unzip', ['-q', zip, '-d', dest]],
    ['tar', ['-xf', zip, '-C', dest]],
  ];
  const failures = [];
  for (const [cmd, args] of attempts) {
    try {
      execFileSync(cmd, args, { stdio: 'pipe' });
      return;
    } catch (e) {
      failures.push(`${cmd}: ${e.code === 'ENOENT' ? 'not installed' : (e.stderr?.toString().trim() || e.message)}`);
    }
  }
  fail('could not unzip the offline copy — no working extractor found.\n    ' + failures.join('\n    '));
}

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'aplp-offline-verify-'));
unzipTo(ZIP_PATH, scratch);

const browser = await launch();
const errors = [];

for (const rel of ENTRIES) {
  const filePath = path.join(scratch, rel);
  if (!fs.existsSync(filePath)) { errors.push(`${rel}: not found in unzipped copy`); continue; }

  const page = await browser.newPage();
  const pageErrs = [];
  const offsiteNoise = [];
  page.on('pageerror', e => pageErrs.push(String(e)));
  page.on('console', msg => {
    // "Failed to load resource" is Chromium's generic echo of a request
    // that already failed at the network layer — the requestfailed handler
    // below captures the actual URL and decides on/offsite, so this generic
    // duplicate is never itself the source of truth (same convention as
    // harness.mjs's prepPage()).
    if (msg.type() === 'error' && !/^Failed to load resource/.test(msg.text())) {
      pageErrs.push(msg.text());
    }
  });
  page.on('requestfailed', req => {
    const url = req.url();
    if (url.startsWith('file://')) {
      pageErrs.push(`local resource failed to load: ${url} (${req.failure()?.errorText || 'unknown'})`);
    } else {
      offsiteNoise.push(`${url} (${req.failure()?.errorText || 'unknown'})`);
    }
  });

  await page.goto(pathToFileURL(filePath).href);
  await page.waitForTimeout(500);

  if (offsiteNoise.length) {
    console.log(`  ..  ${rel}: ${offsiteNoise.length} offsite request(s) unreachable from this environment (expected, not a failure):`);
    for (const n of offsiteNoise) console.log(`        ${n}`);
  }

  if (pageErrs.length) {
    errors.push(`${rel}: ${pageErrs.length} console/page error(s):\n    ` + pageErrs.join('\n    '));
  } else {
    console.log(`  ok  ${rel}`);
  }

  // Deeper check for Blank Map Generator: prove the bmg-vector.js patch
  // actually renders a built-in base map offline, not just that the page
  // didn't throw.
  if (rel === 'Tools/046-blank-map-generator.html' && !pageErrs.length) {
    try {
      await page.selectOption('#baseMapSelect', 'world');
      await page.click('#btnBaseMap');
      await page.waitForFunction(
        () => {
          // Since v432 a built-in map is drawn from the vectors on #baseCanvas and has no picture; it has
          // rendered when the canvas is showing and holds more than one colour.
          const c = document.getElementById('baseCanvas');
          if (!c || c.hidden || !c.width) return false;
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          const seen = new Set();
          for (let i = 0; i < d.length; i += 64) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
          return seen.size >= 3;
        },
        null,
        { timeout: 10000 }
      );
      console.log('  ok  Tools/046-blank-map-generator.html: built-in base map rendered offline');
    } catch (e) {
      errors.push(`Tools/046-blank-map-generator.html: built-in base map did not render — ${e}`);
    }
  }

  // Deeper check for 035: its Publish .toString()s live functions, so they
  // must be the source text, not a bundler's reprint (make-offline-copy's
  // unbundleScheduleBrowser()). Every published piece is compared.
  if (rel === 'Tools/035-schedule-visualizer.html' && !pageErrs.length) {
    const live = fs.readFileSync(path.join(SITE, 'Tools', 'schedule-visualizer', 'sv-browser.js'), 'utf8').replace(/\r/g, '');
    const texts = await page.evaluate(() => window.brPublishFnList().map(f => [f.name, f.toString()]));
    const off = texts.filter(([, s]) => !live.includes(s)).map(([n]) => n);
    if (!texts.length || off.length) errors.push(`Tools/035-schedule-visualizer.html: ${off.length} of ${texts.length} published functions are not their source text offline: ${off.slice(0, 5).join(', ')}`);
    else console.log(`  ok  Tools/035-schedule-visualizer.html: all ${texts.length} published functions are their source text`);
  }

  // Deeper check for the landing page: every tool icon has to put ink on the
  // screen. An external <use href="…tools.svg#t007"> draws nothing under
  // file:// (the builder inlines the sprite for that reason), and a blank
  // <svg> throws no error, so "no console errors" alone would not catch a
  // regression. Each icon is screenshotted and the pixels unlike
  // its tile counted in a blank page's canvas.
  if (rel === LANDING && !pageErrs.length) {
    // Still pictures only: a tile's hover and shelf changes are animated, and
    // the page drops them under prefers-reduced-motion.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // One shelf shows at a time (#425); show them all, so every tile can be
    // photographed. A tile without a drawn icon has a letter and is skipped.
    await page.evaluate(() => document.querySelectorAll('#rows .cat:not(.cat-pinned)').forEach(c => {
      c.hidden = false;
      c.style.setProperty('display', 'block', 'important');
    }));
    const icons = page.locator('#rows .cat:not(.cat-pinned) .icon svg:has(use)');
    const n = await icons.count();
    if (!n) errors.push(`${LANDING}: no tool icon on the landing page`);
    const shots = [];
    for (let i = 0; i < n; i++) {
      const el = icons.nth(i);
      await el.scrollIntoViewIfNeeded();
      const href = await el.locator('use').getAttribute('href');
      shots.push({ href, png: (await el.screenshot()).toString('base64') });
    }
    const scratchPage = await browser.newPage();
    const blank = [];
    for (const s of shots) {
      const ink = await scratchPage.evaluate(async b64 => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + b64;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        // drawn = unlike the tile behind it, which fills the corner pixel
        let ink = 0;
        for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 150) ink++;
        return ink;
      }, s.png);
      if (ink < 20) blank.push(`${s.href} (${ink} ink pixels)`);
    }
    await scratchPage.close();
    if (blank.length) errors.push(`${LANDING}: ${blank.length} of ${n} tool icons drew nothing from file://:\n    ` + blank.join('\n    '));
    else if (n) console.log(`  ok  ${LANDING}: all ${n} tool icons draw from file://`);
  }

  await page.close();
}

await browser.close();
fs.rmSync(scratch, { recursive: true, force: true });

if (errors.length) {
  console.error(`\nverify-offline-copy: FAILED (${errors.length} issue(s)):\n`);
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
}

console.log(`\nverify-offline-copy: OK — all ${ENTRIES.length} entry points load cleanly from a real file:// URL.`);
