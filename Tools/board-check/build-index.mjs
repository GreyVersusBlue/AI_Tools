#!/usr/bin/env node
// build-index.mjs — writes (or checks) the tool rows of index.html, and README.md's tools table, from
// index-rows.json (AI-30, rank 70; the README half AI-44).
//
//   node Tools/board-check/build-index.mjs            rewrite index.html's category blocks and the two
//                                                     page-wide counts ("N records", "N tools"), and the
//                                                     README table between its two marker comments
//   node Tools/board-check/build-index.mjs --check    exit 1 if either file is not what the data renders
//                                                     (npm run check:index; runs in CI)
//
// index.html stays a plain static page: the rows are committed HTML, so the page works from file://,
// is read as-is by crawlers, check:social, check:registry, check:precache and the offline copy, and
// needs no script to show its tools. What changed is where a person edits: a new tool is one object in
// index-rows.json (its category, number, name, pitch, tags, grade), and the "N tools" in each category
// heading and the two page-wide counts are COUNTED from the data, not typed. Everything outside the category blocks (the head, the
// pinned "My Tools" shell, the progress log, the scripts) is still edited by hand in index.html.
//
// AI-76: the same data renders sitemap.xml (the landing page and every row's page); the memo date and the footer's
// rev are the newest dated "## " heading of HISTORY.md; --check also holds robots.txt to "allow all + the sitemap".
//
// Fields of a row: d (entrance delay, optional), href, tool (slug), tags, filterTags, per (the number),
// name, pitch, comment (raw HTML text: write &amp; and &rsquo; as the page does), chips (the three
// visible tag spans), grade, gradeTitle, and optionally pin (when the pin button's name differs from
// `name`) and icon (a sprite id like "t007"). (`scribble`, the grade circle's path, went in AI-161.)
//
// G01 (AI-106): two more optional fields, `added` and `updated`, each a YYYY-MM-DD date. Present, they are
// written on the row's <a> as data-added / data-updated, and index.html's script shows a "New" badge for 30
// days after `added` or an "Updated" one for 14 days after `updated`. Absent, the row is byte-for-byte what it
// was. `added` is set only from a first-ship date HISTORY.md records; any other value is an error.
//
// README.md's "Tool | File | What it does" table (AI-44) is rendered from the same rows: `readme` is the
// row's "What it does" cell (Markdown, written as README writes it; it is not the landing page's pitch),
// the Tool cell is `name` with its HTML entities turned into characters unless `readmeName` says otherwise,
// and the File cell is the decoded `href`. The table's order is the top-level `readmeOrder` list of slugs,
// which must name every row exactly once. Only the lines between README_START and README_END are written.
//
// WG25 (2026-12-14): works-with.html, "How tools connect", is generated here too, between its works-with:start and
// works-with:end markers, by Tools/board-check/works-with.mjs from _shared/tool-registry.js and _shared/handoffs.js (not from
// this data, except for each tool's name, link and category). --check fails when it is stale; the shell around the markers is
// hand-written.
//
// G03 (AI-183, part 1): the top-level `tasks` list is the home page's "I need to…" view: [{ id, title, blurb,
// tools: [{ tool: slug, why }] }]. Each tool's name and href come from its row, never from the task, so a renamed
// or moved tool cannot leave a stale link; a slug that is not a row, an empty task, a repeated id or slug, or
// missing text is an error, and the build stops. It is written between TASKS_START and TASKS_END in index.html as
// one <section id="tasks" hidden>, an <article> per task. `title`, `blurb` and `why` are plain text (escaped here).
// Until part 2 adds the By subject / I need to… switch the section stays hidden and nothing on the page reads it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildGraph, loadSources, renderPage as renderWorksWithPage } from './works-with.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(here, '..', '..');
const INDEX = path.join(SITE, 'index.html');
const DATA = path.join(here, 'index-rows.json');
const README = path.join(SITE, 'README.md');
const HISTORY = path.join(SITE, 'HISTORY.md');
const SITEMAP = path.join(SITE, 'sitemap.xml');
const WORKS_WITH = path.join(SITE, 'works-with.html');
const ROBOTS = path.join(SITE, 'robots.txt');
export const ORIGIN = 'https://www.aspermylessonplan.com';

const DATE = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function dateAttr(r, field) {
  if (r[field] === undefined) return '';
  if (typeof r[field] !== 'string' || !DATE.test(r[field])) throw new Error(`build-index: row ${r.tool}: "${field}" must be a YYYY-MM-DD date (got ${JSON.stringify(r[field])})`);
  return ` data-${field}="${r[field]}"`;
}

// A row is one tile of the drawer: an icon, a name, and .about (the pitch and the red-pen comment), which the page
// shows on hover and focus, or always in its list layout. AI-161: what every row repeats is not written here, so
// index.html stays under check:precache's 300,000-byte HEAVY line as tools are added. The pin's star lives once, in
// index.html's <template id="row-parts">, and its role, tabindex, aria-pressed, aria-label ("Pin <name> to My Tools",
// from the row's .name) and data-pin are written by the page's script before anything reads a row. A row whose pin
// label is not its name says so in `pin`, and only that row carries a static aria-label. A tool with no icon gets its
// first letter. The data's `d`, `per`, `chips`, `grade` and `gradeTitle` belonged to the gradebook list the drawer
// replaced (2026-12-23) and are not rendered; the chips are all in `filterTags`, which the tag filter and search read.
export function renderRow(r) {
  if (r.scribble !== undefined) throw new Error(`build-index: row ${r.tool}: "scribble" is gone (AI-161)`);
  const dates = dateAttr(r, 'added') + dateAttr(r, 'updated');
  const icon = r.icon ? `<svg aria-hidden="true"><use href="assets/art/icons/tools.svg#${r.icon}"/></svg>` : `<b aria-hidden="true">${r.name.match(/[A-Za-z0-9]/)[0]}</b>`;
  const pinLabel = r.pin ? ` aria-label="Pin ${r.pin} to My Tools"` : '';
  return `    <a class="row" href="${r.href}" data-tool="${r.tool}" data-tags="${r.tags}" data-filter-tags="${r.filterTags}"${dates}>\n` +
    `<span class="icon">${icon}</span><span class="name">${r.name}</span>\n` +
    `<span class="about"><span class="pitch">${r.pitch}</span><span class="comment" aria-hidden="true">${r.comment}</span></span>\n` +
    `<span class="pin"${pinLabel}></span>\n` +
    `    </a>\n`;
}

export function renderCategory(c) {
  return `    <section class="cat" data-cat="${c.key}">\n` +
    `    <div class="shelf-head"><h2>${c.title}</h2><span class="cat-count">${c.rows.length} tool${c.rows.length === 1 ? '' : 's'}</span></div>\n` +
    `    <div class="tiles">\n` + c.rows.map(renderRow).join('') + `    </div>\n` +
    `    </section>\n`;
}

// The Start here shelf's tools: slugs, each a row, in the order they show.
export function popularSlugs(data) {
  const list = data.popular;
  if (!Array.isArray(list) || !list.length) throw new Error('build-index: "popular" must be a non-empty list of slugs');
  const known = new Set(data.categories.flatMap(c => c.rows).map(r => r.tool));
  for (const [i, t] of list.entries()) {
    if (!known.has(t)) throw new Error('build-index: "popular" names "' + t + '", which is not a row in index-rows.json');
    if (list.indexOf(t) !== i) throw new Error('build-index: "popular" names "' + t + '" twice');
  }
  return list.join(' ');
}

// AI-76 (ML-13): the footer's "rev" is the newest date in a HISTORY.md "## " heading, read
// at build time, never typed. A heading with no date is skipped; no dated heading at all is an error.
export function historyStamp(history) {
  const dates = history.split('\n').filter(l => l.startsWith('## ')).flatMap(l => l.match(/\b20\d\d-\d\d-\d\d\b/g) || []);
  if (!dates.length) throw new Error('build-index: HISTORY.md has no "## " heading carrying a YYYY-MM-DD date');
  return dates.sort().pop();
}

export const TASKS_START = '<!-- tasks:start (generated from Tools/board-check/index-rows.json; edit the data, then run npm run build:index) -->';
export const TASKS_END = '<!-- tasks:end -->';
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (v, where) => {
  if (typeof v !== 'string' || !v.trim() || v.includes('\n')) throw new Error('build-index: ' + where + ' needs one line of text (got ' + JSON.stringify(v) + ')');
  return esc(v);
};
export function renderTasks(data) {
  const tasks = data.tasks;
  if (!Array.isArray(tasks) || !tasks.length) throw new Error('build-index: "tasks" must be a non-empty list');
  const bySlug = new Map(data.categories.flatMap(c => c.rows).map(r => [r.tool, r]));
  const ids = new Set();
  return '<section id="tasks" hidden aria-label="Tools by task">\n<h2>I need to…</h2>\n<div class="cards">\n' + tasks.map(t => {
    if (typeof t.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(t.id)) throw new Error('build-index: a task id must be a lowercase slug (got ' + JSON.stringify(t.id) + ')');
    if (ids.has(t.id)) throw new Error('build-index: task id "' + t.id + '" is used twice');
    ids.add(t.id);
    if (!Array.isArray(t.tools) || !t.tools.length) throw new Error('build-index: task "' + t.id + '" has no tools');
    const seen = new Set();
    const items = t.tools.map(x => {
      const r = bySlug.get(x.tool);
      if (!r) throw new Error('build-index: task "' + t.id + '" names "' + x.tool + '", which is not a row in index-rows.json');
      if (seen.has(x.tool)) throw new Error('build-index: task "' + t.id + '" names "' + x.tool + '" twice');
      seen.add(x.tool);
      return `<li><a href="${r.href}">${r.name}</a> <span>${text(x.why, 'task "' + t.id + '", tool "' + x.tool + '": why')}</span></li>\n`;
    }).join('');
    return `<article data-task="${t.id}"><h3>${text(t.title, 'task "' + t.id + '": title')}</h3>\n<p>${text(t.blurb, 'task "' + t.id + '": blurb')}</p>\n<ul>\n${items}</ul></article>\n`;
  }).join('') + '</div>\n</section>\n';
}

export function render(html, data, stamp) {
  const first = html.indexOf('    <section class="cat" data-cat="' + data.categories[0].key + '"');
  const endMark = '\n  </div>\n';
  const lastCat = html.lastIndexOf('    </section>\n', html.indexOf(endMark, first));
  if (first < 0 || lastCat < 0) throw new Error('build-index: could not find the category blocks in index.html');
  const end = lastCat + '    </section>\n'.length;
  const total = data.categories.reduce((n, c) => n + c.rows.length, 0);
  let out = html.slice(0, first) + data.categories.map(renderCategory).join('\n') + html.slice(end);
  const a = out.indexOf(TASKS_START), b = out.indexOf(TASKS_END);
  if (a < 0 || b < a || out.indexOf(TASKS_START, a + 1) >= 0) throw new Error('build-index: index.html needs one ' + TASKS_START + ' … ' + TASKS_END + ' pair');
  out = out.slice(0, a) + TASKS_START + '\n' + renderTasks(data) + out.slice(b);
  const put = (re, to, what) => { if (!re.test(out)) throw new Error('build-index: index.html has no ' + what); out = out.replace(re, to); };
  put(/(<span id="tool-total">)\d+/, '$1' + total, '<span id="tool-total">');
  put(/(id="popularRows" data-tools=")[^"]*/, '$1' + popularSlugs(data), 'id="popularRows" data-tools');
  if (stamp) {
    out = out.replace(/(<span id="rev">)[^<]*/, '$1' + stamp);
  }
  return out;
}

// AI-76 (ML-19): sitemap.xml lists the landing page and every row's page, from the same data as the rows.
const xmlEsc = u => u.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function renderSitemap(data) {
  const urls = [ORIGIN + '/', ORIGIN + '/works-with.html'].concat(data.categories.flatMap(c => c.rows.map(r => ORIGIN + '/' + r.href)));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '  <url><loc>' + xmlEsc(u) + '</loc></url>\n').join('') + '</urlset>\n';
}
export const robotsOk = txt => /^User-agent:\s*\*\s*$/mi.test(txt) && /^Allow:\s*\/\s*$/mi.test(txt) && txt.includes('Sitemap: ' + ORIGIN + '/sitemap.xml');

export const README_START = '<!-- tools-table:start (generated from Tools/board-check/index-rows.json; edit the data, then run npm run build:index) -->';
export const README_END = '<!-- tools-table:end -->';
const ENTITIES = { amp: '&', rarr: '→', ndash: '–', mdash: '—', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’' };
export function decodeEntities(s) {
  return s.replace(/&(\w+);/g, (m, n) => {
    if (!(n in ENTITIES)) throw new Error('build-index: no README spelling for &' + n + '; in "' + s + '" (add it to ENTITIES or give the row a readmeName)');
    return ENTITIES[n];
  });
}

export function renderReadmeTable(data) {
  const rows = data.categories.flatMap(c => c.rows);
  const bySlug = new Map(rows.map(r => [r.tool, r]));
  const order = data.readmeOrder || [];
  const missing = rows.filter(r => !order.includes(r.tool)).map(r => r.tool);
  const unknown = order.filter(t => !bySlug.has(t));
  const twice = order.filter((t, i) => order.indexOf(t) !== i);
  if (missing.length || unknown.length || twice.length) {
    throw new Error('build-index: readmeOrder must name every row once' +
      (missing.length ? '; missing: ' + missing.join(', ') : '') +
      (unknown.length ? '; not a row: ' + unknown.join(', ') : '') +
      (twice.length ? '; twice: ' + twice.join(', ') : ''));
  }
  const noText = order.filter(t => !bySlug.get(t).readme);
  if (noText.length) throw new Error('build-index: a row with no "readme" text: ' + noText.join(', '));
  return '| Tool | File | What it does |\n|---|---|---|\n' + order.map(t => {
    const r = bySlug.get(t);
    return `| ${r.readmeName || decodeEntities(r.name)} | \`${decodeURIComponent(r.href)}\` | ${r.readme} |\n`;
  }).join('');
}

export function renderReadme(md, data) {
  const a = md.indexOf(README_START), b = md.indexOf(README_END);
  if (a < 0 || b < a || md.indexOf(README_START, a + 1) >= 0) throw new Error('build-index: README.md needs one ' + README_START + ' … ' + README_END + ' pair');
  return md.slice(0, a) + README_START + '\n' + renderReadmeTable(data) + '\n' + md.slice(b);
}

// WF01 (2026-12-13): the home page's category for a tool must be the one _shared/tool-registry.js gives it (the registry
// wins). Twelve rows (139-149, 090) sat under the wrong heading until this existed, because nothing compared the two.
// Returns one sentence per problem; [] means every row agrees. `registryTools` is ToolRegistry.tools (see loadRegistryTools()).
export function loadRegistryTools() {
  const ctx = vm.createContext({});
  vm.runInContext('var window = this;', ctx);
  vm.runInContext(fs.readFileSync(path.join(SITE, '_shared', 'tool-registry.js'), 'utf8'), ctx, { filename: '_shared/tool-registry.js' });
  return ctx.window.ToolRegistry.tools;
}
export function categoryProblems(data, registryTools) {
  const byFile = new Map(registryTools.map(t => [decodeURIComponent(t.file), t]));
  const out = [];
  for (const c of data.categories) for (const r of c.rows) {
    const href = decodeURIComponent(r.href);
    const t = byFile.get(href) || byFile.get(href.replace(/^Tools\//, ''));
    if (!t) out.push(`${href} is on the home page but has no row in tool-registry.js`);
    else if (t.category !== c.key) out.push(`${href} is under ${c.key} on the home page but ${t.category} in tool-registry.js`);
  }
  return out;
}

const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return b.slice(0, i).split('\n').length; };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const html = fs.readFileSync(INDEX, 'utf8');
  const out = render(html, data, historyStamp(fs.readFileSync(HISTORY, 'utf8')));
  const sm = renderSitemap(data);
  const smOld = fs.existsSync(SITEMAP) ? fs.readFileSync(SITEMAP, 'utf8') : '';
  const md = fs.readFileSync(README, 'utf8');
  const mdOut = renderReadme(md, data);
  const total = data.categories.reduce((n, c) => n + c.rows.length, 0);
  const wwGraph = buildGraph(loadSources(), data);
  const ww = fs.readFileSync(WORKS_WITH, 'utf8');
  const wwOut = renderWorksWithPage(ww, wwGraph, data);
  const catProblems = categoryProblems(data, loadRegistryTools());
  if (process.argv.includes('--check')) {
    let bad = false;
    for (const p of catProblems) { console.log('check-index: FAIL — ' + p); bad = true; }
    if (out !== html) {
      console.log(`check-index: FAIL — index.html differs from what index-rows.json renders (first difference near line ${firstDiff(out, html)}). Edit the data and run: node Tools/board-check/build-index.mjs`);
      bad = true;
    }
    if (mdOut !== md) {
      console.log(`check-index: FAIL — README.md's tools table differs from what index-rows.json renders (first difference near line ${firstDiff(mdOut, md)}). Edit the data and run: node Tools/board-check/build-index.mjs`);
      bad = true;
    }
    for (const w of wwGraph.warnings) console.log('check-index: note — works-with: ' + w);
    if (wwOut !== ww) {
      console.log(`check-index: FAIL — works-with.html differs from what the registry and handoffs.js render (first difference near line ${firstDiff(wwOut, ww)}). Edit those, not the page, and run: node Tools/board-check/build-index.mjs`);
      bad = true;
    }
    if (sm !== smOld) {
      console.log('check-index: FAIL — sitemap.xml is not what index-rows.json renders. Run: node Tools/board-check/build-index.mjs');
      bad = true;
    }
    if (!fs.existsSync(ROBOTS) || !robotsOk(fs.readFileSync(ROBOTS, 'utf8'))) {
      console.log('check-index: FAIL — robots.txt must allow all and name ' + ORIGIN + '/sitemap.xml');
      bad = true;
    }
    if (bad) process.exit(1);
    console.log(`check-index: OK — index.html and README.md's tools table are exactly what index-rows.json renders, and works-with.html what the registry and handoffs.js render (${data.categories.length} categories, ${total} rows, ${wwGraph.edges.length} links).`);
  } else {
    if (catProblems.length) {
      for (const p of catProblems) console.log('build-index: REFUSED — ' + p);
      process.exit(1);
    }
    if (out !== html) fs.writeFileSync(INDEX, out);
    if (mdOut !== md) fs.writeFileSync(README, mdOut);
    if (sm !== smOld) fs.writeFileSync(SITEMAP, sm);
    if (wwOut !== ww) fs.writeFileSync(WORKS_WITH, wwOut);
    console.log(`build-index: ${out !== html ? 'rewrote' : 'no change to'} index.html, ${mdOut !== md ? 'rewrote' : 'no change to'} README.md's table (${data.categories.length} categories, ${total} rows).`);
  }
}
