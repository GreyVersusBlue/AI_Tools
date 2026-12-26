// build-index.test.mjs — Tools/board-check/build-index.mjs and index-rows.json (AI-30, rank 70). Pure Node.
// index.html must be exactly what the data renders; each row must point at a real tool page; slugs and
// numbers are unique; the "N tools" in a category heading and the two
// page-wide counts are the counts of the data; and the renderer notices a change to a row or a count.
// README.md's tools table (AI-44) is the same data's render too, in readmeOrder, and its mutants are seen.
//   node Tools/board-check/test/build-index.test.mjs   (npm run test:build-index)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORIGIN } from '../build-index.mjs';
import { buildGraph, loadSources, renderWorksWith, renderPage, WW_END } from '../works-with.mjs';
import { renderPage as renderWorksWithPage } from '../works-with.mjs';
import { render, renderRow, renderCategory, renderReadme, renderReadmeTable, decodeEntities, README_START, README_END, historyStamp, renderSitemap, categoryProblems, loadRegistryTools, robotsOk, renderTasks, TASKS_START, TASKS_END } from '../build-index.mjs';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
const md = fs.readFileSync(path.join(site, 'README.md'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(site, 'Tools', 'board-check', 'index-rows.json'), 'utf8'));
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };

ok(render(html, data) === html, 'index.html equals the render of index-rows.json');
const rows = data.categories.flatMap(c => c.rows);
const total = rows.length;
ok(total >= 90, 'at least the 90 rows the page had (' + total + ')');
ok(new Set(rows.map(r => r.tool)).size === total, 'slugs are unique');
ok(new Set(rows.map(r => r.per)).size === total, 'numbers are unique');
for (const r of rows) {
  const file = path.join(site, decodeURIComponent(r.href));
  ok(fs.existsSync(file), 'the page exists: ' + r.href);
  ok(r.chips.length >= 1 && r.chips.length <= 3, 'one to three chips: ' + r.tool);
  ok(!r.icon || /^t\d{3}$/.test(r.icon), 'icon id: ' + r.tool);
}
for (const c of data.categories) {
  const m = html.match(new RegExp('data-cat="' + c.key + '"[\\s\\S]*?<span class="cat-count">(\\d+) tools?</span>'));
  ok(m && +m[1] === c.rows.length, 'category count is the row count: ' + c.key);
  ok(m && m[0].endsWith(c.rows.length === 1 ? ' tool</span>' : ' tools</span>'), 'category count is singular for one tool (AI-63, L13): ' + c.key);
  const inBlock = html.match(new RegExp('<section class="cat" data-cat="' + c.key + '"[\\s\\S]*?</section>'))[0];
  ok((inBlock.match(/<a class="row"/g) || []).length === c.rows.length, 'rows in the page block: ' + c.key);
}
ok(html.includes('<span id="tool-total">' + total + '</span> free tools'), 'the tool count on Start here is the row count');
ok(html.includes('id="popularRows" data-tools="' + data.popular.join(' ') + '"'), 'the popular tools are the data\'s');
for (const bad of [undefined, [], ['no-such-tool'], [data.popular[0], data.popular[0]]]) ok((() => { try { render(html, { ...data, popular: bad }); return false; } catch { return true; } })(), 'a popular list that is ' + JSON.stringify(bad) + ' is an error');
const live = html.slice(html.indexOf('<div class="rows" id="rows">'));
ok((live.match(/<a class="row"/g) || []).length === total, 'every row on the page is in the data');

// mutants: the renderer must see a changed row and a changed count
const copy = JSON.parse(JSON.stringify(data));
copy.categories[0].rows[0].pitch += ' x';
ok(render(html, copy) !== html, 'mutant: a changed pitch changes the render');
const copy2 = JSON.parse(JSON.stringify(data));
copy2.categories[3].rows.pop();
ok(render(html, copy2) !== html, 'mutant: a removed row changes the render');
// one row reads "1 tool", any other count "N tools" (AI-63, L13: Platform-Wide said "1 tools")
const one = { key: 'x', title: 'X', rows: [rows[0]] };
ok(renderCategory(one).includes('<span class="cat-count">1 tool</span>'), 'a one-row category says "1 tool"');
ok(renderCategory({ ...one, rows: [rows[0], rows[1]] }).includes('<span class="cat-count">2 tools</span>'), 'a two-row category says "2 tools"');
ok(renderCategory({ ...one, rows: [] }).includes('<span class="cat-count">0 tools</span>'), 'an empty category says "0 tools"');
ok(renderRow(rows[0]).includes('data-tool="' + rows[0].tool + '"'), 'renderRow carries the slug');

// README.md's tools table (AI-44): the same rows, README's own wording, README's own order
ok(renderReadme(md, data) === md, 'README.md equals the render of index-rows.json');
ok(md.split(README_START).length === 2 && md.split(README_END).length === 2, 'README.md has one start and one end marker');
const table = md.slice(md.indexOf(README_START), md.indexOf(README_END)).split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| Tool |'));
ok(table.length === total, 'the README table has a line per row (' + table.length + ')');
ok(new Set(data.readmeOrder).size === total && data.readmeOrder.length === total, 'readmeOrder names every row once');
for (const r of rows) {
  ok(typeof r.readme === 'string' && r.readme.length > 0 && !r.readme.includes('\n'), 'a one-line readme text: ' + r.tool);
  ok(table.some(l => l.includes('| `' + decodeURIComponent(r.href) + '` |')), 'the README names the file: ' + r.tool);
}
ok(table.some(l => l.startsWith('| Image → PDF Assembler |')), 'an entity in a name is a character in the README');
ok(table.some(l => l.startsWith('| Command Center |')), 'readmeName wins over the landing-page name');
ok(decodeEntities('A &amp; B &ndash; C') === 'A & B – C', 'decodeEntities turns the page\'s entities into characters');
const throws = f => { try { f(); return false; } catch { return true; } };
ok(throws(() => decodeEntities('&hellip;')), 'an entity with no README spelling is an error, not a guess');
const m1 = JSON.parse(JSON.stringify(data)); m1.categories[0].rows[0].readme += ' x';
ok(renderReadme(md, m1) !== md, 'mutant: a changed readme text changes the README');
const m2 = JSON.parse(JSON.stringify(data)); m2.readmeOrder.pop();
ok(throws(() => renderReadmeTable(m2)), 'mutant: a row missing from readmeOrder is an error');
const m3 = JSON.parse(JSON.stringify(data)); m3.readmeOrder.push(m3.readmeOrder[0]);
ok(throws(() => renderReadmeTable(m3)), 'mutant: a row named twice in readmeOrder is an error');
const m4 = JSON.parse(JSON.stringify(data)); m4.readmeOrder.reverse();
ok(renderReadme(md, m4) !== md, 'mutant: a different order changes the README');
const m5 = JSON.parse(JSON.stringify(data)); delete m5.categories[2].rows[0].readme;
ok(throws(() => renderReadmeTable(m5)), 'mutant: a row with no readme text is an error');
ok(throws(() => renderReadme(md.replace(README_END, ''), data)), 'a README without its end marker is an error');
ok(render(html, data) === html, 'the README fields leave index.html unchanged');
// AI-76: generated dates, sitemap, robots
const hist = fs.readFileSync(path.join(site, 'HISTORY.md'), 'utf8');
const stamp = historyStamp(hist);
ok(/^20\d\d-\d\d-\d\d$/.test(stamp), 'the stamp is a date: ' + stamp);
ok(render(html, data, stamp) === html, 'index.html carries the HISTORY stamp in rev');
ok(html.includes('<span id="rev">' + stamp + '</span>'), 'the footer date is the stamp');
ok(render(html, data, '2001-01-01') !== html, 'mutant: another stamp changes the render');
ok(historyStamp('## a 2026-01-02\n## b 2026-03-04 x\n## c\ntext 2030-01-01') === '2026-03-04', 'the stamp is the newest dated ## heading, not body text');
ok(throws(() => historyStamp('## none\n')), 'no dated heading is an error');
const sm = renderSitemap(data);
ok(sm === fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8'), 'sitemap.xml is the render of the data');
ok((sm.match(/<loc>/g) || []).length === total + 2, 'the sitemap has the index, works-with.html and every row');
const m6 = JSON.parse(JSON.stringify(data)); m6.categories[0].rows.pop();
ok(renderSitemap(m6) !== sm, 'mutant: a removed row changes the sitemap');
ok(robotsOk(fs.readFileSync(path.join(site, 'robots.txt'), 'utf8')), 'robots.txt allows all and names the sitemap');
ok(!robotsOk('User-agent: *\nDisallow: /\n'), 'mutant: a robots.txt that blocks everything fails');
// G01 (AI-106): optional added / updated dates become data-added / data-updated on the row's <a>, only when present
const plain = rows.find(r => !r.added && !r.updated);
ok(!renderRow(plain).includes('data-added') && !renderRow(plain).includes('data-updated'), 'a row with no dates renders no date attributes: ' + plain.tool);
const dated = rows.filter(r => r.added);
ok(dated.length >= 1, 'at least one row carries an added date (' + dated.map(r => r.tool).join(', ') + ')');
for (const r of dated) {
  ok(renderRow(r).includes(` data-added="${r.added}">`), 'the added date is on the row: ' + r.tool);
  ok(html.includes(`data-tool="${r.tool}"`) && new RegExp(`data-tool="${r.tool}"[^>]*data-added="${r.added}"`).test(html), 'index.html carries the added date: ' + r.tool);
}
ok((html.match(/ data-added="/g) || []).length === dated.length, 'index.html has a data-added only on the rows that have one');
ok(!html.includes(' data-updated="') || rows.some(r => r.updated), 'index.html has a data-updated only if a row has one');
const both = { ...plain, added: '2026-11-13', updated: '2026-12-01' };
ok(renderRow(both).includes('data-filter-tags="' + plain.filterTags + '" data-added="2026-11-13" data-updated="2026-12-01">'), 'both dates render, added first');
ok(throws(() => renderRow({ ...plain, added: '2026-13-01' })), 'an added date that is not a date is an error');
ok(throws(() => renderRow({ ...plain, updated: '12/01/2026' })), 'an updated date in another format is an error');
ok(throws(() => renderRow({ ...plain, added: '' })), 'an empty added date is an error, not a missing one');
const m7 = JSON.parse(JSON.stringify(data)); m7.categories[0].rows[0].added = '2026-12-01';
ok(render(html, m7) !== html, 'mutant: a new added date changes the render');
const m8 = JSON.parse(JSON.stringify(data)); for (const c of m8.categories) for (const r of c.rows) delete r.added;
ok(render(html, m8) !== html && !render(html, m8).includes(' data-added="'), 'mutant: removing every added date removes the attributes');
ok(renderReadme(md, m8) === md, 'the date fields leave README.md unchanged');
// AI-161: a row carries none of what every row repeats; the page puts it back from <template id="row-parts">
for (const r of rows) {
  const out = renderRow(r);
  ok((out.match(/<svg/g) || []).length === (r.icon ? 1 : 0), 'a row carries no inline svg but its tool icon: ' + r.tool);
  ok(!/role="button"|tabindex=|aria-pressed=|data-pin/.test(out), 'the pin\'s button semantics are the script\'s, not the row\'s: ' + r.tool);
  ok(out.includes('<span class="pin"' + (r.pin ? ' aria-label="Pin ' + r.pin + ' to My Tools"' : '') + '></span>'), 'only a row whose pin names something else carries a static label: ' + r.tool);
}
ok(rows.some(r => r.pin), 'at least one row names its pin differently (keeps the static-label branch tested)');
ok(throws(() => renderRow({ ...plain, scribble: 'M0 0' })), 'a row still carrying a scribble is an error');
const tpl = html.match(/<template id="row-parts">([\s\S]*?)<\/template>/);
ok(tpl && (tpl[1].match(/<svg /g) || []).length === 1, 'index.html has the one row-parts template, with the star');
ok(html.indexOf('<template id="row-parts">') > html.lastIndexOf('    </section>\n') && html.indexOf("getElementById('row-parts')") > 0, 'the template sits outside the generated blocks, and the script reads it');
const perRow = rows.reduce((n, r) => n + Buffer.byteLength(renderRow(r)), 0) / rows.length;
ok(perRow < 1200, 'a row is under 1,200 bytes on average (1,936 before AI-161; now ' + Math.round(perRow) + ')');
// G03 (AI-183, part 1): the "I need to…" task cards come from the data's `tasks`; names and hrefs come from the rows
ok(Array.isArray(data.tasks) && data.tasks.length === 8, 'eight tasks (' + (data.tasks || []).length + ')');
ok(html.split(TASKS_START).length === 2 && html.split(TASKS_END).length === 2, 'index.html has one tasks start and one end marker');
const tasksBlock = html.slice(html.indexOf(TASKS_START), html.indexOf(TASKS_END));
ok(tasksBlock.includes(renderTasks(data)), 'index.html carries the render of the tasks');
ok(/<section id="tasks" hidden aria-label="Tools by task">/.test(tasksBlock), 'the task section is rendered hidden (part 2 adds the switch)');
ok(html.indexOf(TASKS_START) < html.indexOf('<div class="rows" id="rows">'), 'the task section sits above the rows, outside #rows');
ok((tasksBlock.match(/<article data-task="/g) || []).length === data.tasks.length, 'an article per task');
ok((tasksBlock.match(/<h3>/g) || []).length === data.tasks.length && (tasksBlock.match(/<h2>/g) || []).length === 1, 'an h3 per task under one h2');
const bySlugT = new Map(rows.map(r => [r.tool, r]));
for (const t of data.tasks) {
  ok(t.tools.length >= 4 && t.tools.length <= 6, 'four to six tools: ' + t.id);
  ok(typeof t.blurb === 'string' && t.blurb.length > 0, 'a blurb: ' + t.id);
  const art = tasksBlock.match(new RegExp('<article data-task="' + t.id + '">[\\s\\S]*?</article>'));
  ok(!!art, 'the article is on the page: ' + t.id);
  for (const x of t.tools) {
    const r = bySlugT.get(x.tool);
    ok(!!r, 'a task names a real row: ' + t.id + ' / ' + x.tool);
    ok(art && r && art[0].includes(`<a href="${r.href}">${r.name}</a>`), 'the link is the row\'s href and name: ' + t.id + ' / ' + x.tool);
    ok(typeof x.why === 'string' && x.why.length > 0 && x.why.length <= 90, 'a one-line why: ' + t.id + ' / ' + x.tool);
  }
}
ok(!/\bstudents? (use|uses|open|do|play)\b/i.test(JSON.stringify(data.tasks)), 'no task text says students use a tool');
const tm = () => JSON.parse(JSON.stringify(data));
const t1 = tm(); t1.tasks[0].tools[0].tool = 'no-such-tool';
ok(throws(() => renderTasks(t1)) && throws(() => render(html, t1)), 'mutant: a slug that is not a row fails the build');
const t2 = tm(); t2.tasks[1].tools = [];
ok(throws(() => render(html, t2)), 'mutant: a task with no tools fails the build');
const t3 = tm(); t3.tasks[2].id = t3.tasks[0].id;
ok(throws(() => render(html, t3)), 'mutant: a repeated task id fails the build');
const t4 = tm(); t4.tasks[0].tools.push(t4.tasks[0].tools[0]);
ok(throws(() => render(html, t4)), 'mutant: a tool named twice in a task fails the build');
const t5 = tm(); t5.tasks[0].tools[0].why = '';
ok(throws(() => render(html, t5)), 'mutant: an empty why fails the build');
const t6 = tm(); delete t6.tasks;
ok(throws(() => render(html, t6)), 'mutant: no tasks list fails the build');
const t7 = tm(); t7.tasks[0].tools[0].why += ' x';
ok(render(html, t7) !== html, 'mutant: a changed why changes the render');
const t8 = tm(); t8.categories[0].rows[0].name += ' x';
ok(renderTasks(t8) !== renderTasks(data), 'mutant: a renamed row renames its task link');
const t9 = tm(); t9.tasks[0].blurb = 'a < b & c';
ok(renderTasks(t9).includes('<p>a &lt; b &amp; c</p>'), 'task text is escaped');
ok(throws(() => render(html.replace(TASKS_END, ''), data)), 'an index.html without the tasks end marker is an error');
ok(renderReadme(md, t7) === md, 'the tasks leave README.md unchanged');

// WF01 (2026-12-13): each row's category is the registry's. The real file agrees; a row moved back, or one the registry does not know, is named.
const regTools = loadRegistryTools();
ok(categoryProblems(data, regTools).length === 0, 'every home-page row is under its registry category: ' + categoryProblems(data, regTools).join('; '));
const cat = (d, k) => d.categories.find(c => c.key === k);
const w1 = JSON.parse(JSON.stringify(data));
const sim = cat(w1, 'science').rows.find(r => r.href.includes('139-states-of-matter'));
cat(w1, 'science').rows = cat(w1, 'science').rows.filter(r => r !== sim); cat(w1, 'ela').rows.push(sim);
const w1p = categoryProblems(w1, regTools);
ok(w1p.length === 1 && /139-states-of-matter.* is under ela on the home page but science in tool-registry\.js/.test(w1p[0]), 'mutant: 139 back under ela is named: ' + w1p.join('; '));
const w2 = JSON.parse(JSON.stringify(data));
const pb = cat(w2, 'scheduling-subs').rows.find(r => r.href.includes('090-packet-builder'));
cat(w2, 'scheduling-subs').rows = cat(w2, 'scheduling-subs').rows.filter(r => r !== pb); cat(w2, 'assessment-grading').rows.push(pb);
ok(categoryProblems(w2, regTools).length === 1, 'mutant: 090 back under assessment-grading is named');
const w3 = JSON.parse(JSON.stringify(data)); cat(w3, 'ela').rows[0].href = 'Tools/999-nothing.html';
ok(categoryProblems(w3, regTools).some(p => /999-nothing\.html .*no row in tool-registry\.js/.test(p)), 'mutant: a row the registry does not know is named');
const counts = Object.fromEntries(data.categories.map(c => [c.key, c.rows.length]));
ok(counts.science === 27 && counts.ela === 26 && counts['social-studies'] === 23 && counts['scheduling-subs'] === 10 && counts['assessment-grading'] === 7, 'the moved rows put 27 / 26 / 23 / 10 / 7 on the home page (163 Redistricting Grid and 164 Trade & Opportunity Cost are the 22nd and 23rd social studies row)');

// WG25 (2026-12-14): works-with.html is what the registry and handoffs.js render.
const wwPage = fs.readFileSync(path.join(site, 'works-with.html'), 'utf8');
const wwSrc = loadSources();
const wwG = buildGraph(wwSrc, data);
ok(renderWorksWithPage(wwPage, wwG, data) === wwPage, 'works-with.html equals the render of the registry and handoffs.js');
ok(!wwG.edges.some(e => (e.keys || []).some(k => ['np_rosters', 'crh_students_v1', 'crh_flags_v1', 'crh_archive_v1', 'scv_calendar_v1'].includes(k))), 'no site-wide key is an edge on the real page')
// fixture: three tools, one owner key, one reader, one writer, one self-read, one site-wide read, one unowned read, one handoff
const fx = () => {
  const mk = (slug, extra) => Object.assign({ slug, title: slug, file: 'Tools/' + slug + '.html', category: 'x' }, extra);
  const tools = [
    mk('a', { keys: [{ k: 'a_data' }], reads: ['a_data', 'np_rosters'] }),
    mk('b', { keys: [{ k: 'b_data' }, { k: 'np_rosters' }], reads: ['a_data', 'ghost_key'], writes: ['c_data'] }),
    mk('c', { keys: [{ k: 'c_data' }] }),
    mk('shared', { keys: [], writes: ['b_data'] }),
  ];
  const own = k => { for (const t of tools) if ((t.keys || []).some(x => x.k === k)) return { tool: t }; return null; };
  const d = { categories: [{ key: 'x', title: 'X', rows: ['a', 'b', 'c'].map(sl => ({ tool: sl, href: 'Tools/' + sl + '.html', name: 'Tool ' + sl.toUpperCase(), per: '1' })) }] };
  return { src: { tools, handoffs: [{ from: 'c', to: 'a', label: 'Send to A', note: 'every row becomes a card' }], registry: { lookupKey: own } }, d };
};
{
  const { src, d } = fx();
  const g = buildGraph(src, d);
  const has = (from, to, via) => g.edges.some(e => e.from === from && e.to === to && e.via === via);
  ok(has('a', 'b', 'storage'), 'a read adds an edge from the key owner to the reader');
  ok(has('b', 'c', 'storage'), 'a write adds an edge from the writer to the key owner');
  ok(has('c', 'a', 'handoff'), 'a handoff adds an edge');
  ok(!g.edges.some(e => e.from === e.to), 'a tool reading its own key is not an edge');
  ok(!g.edges.some(e => e.keys && e.keys.includes('np_rosters')), 'np_rosters is no edge');
  ok(g.siteWide.length === 1 && g.siteWide[0].key === 'np_rosters' && g.siteWide[0].owner === 'b' && g.siteWide[0].readers.join() === 'a', 'np_rosters is listed once as site-wide, with its owner and readers');
  ok(!g.edges.some(e => e.from === 'shared' || e.to === 'shared'), 'the shared pseudo-row has no edge');
  ok(g.warnings.length === 1 && /ghost_key/.test(g.warnings[0]), 'a read no row owns is a warning: ' + g.warnings.join('; '));
  const html1 = renderWorksWith(g, d);
  ok(/<article class="tool" id="a">[^]*?Gets from[^]*?Tool C[^]*?Send to A[^]*?every row becomes a card/.test(html1), 'the handoff renders with its label and note under the receiver');
  ok(/<article class="tool" id="c">[^]*?Sends to[^]*?Tool A[^]*?Send to A/.test(html1), 'and under the sender');
  ok(html1.includes('<article class="tool" id="a">') && html1.includes('<article class="tool" id="b">') && html1.includes('<article class="tool" id="c">'), 'every tool with an edge has an article with its slug as the id');
  ok(g.chains.length === 3 && g.chains.some(c => c.path.join() === 'c,a,b') && g.chains.every(c => c.path.length === 3), 'the three tools make three chains of three (a ring, each starting at a different tool): ' + JSON.stringify(g.chains.map(c => c.path)));
  const { src: src2, d: d2 } = fx();
  src2.tools[2].reads = ['a_data'];
  const g2 = buildGraph(src2, d2);
  ok(g2.edges.some(e => e.from === 'a' && e.to === 'c' && e.via === 'storage') && renderWorksWith(g2, d2) !== html1, 'an added reads adds the edge and changes the page, in both tools\' lists');
  const h2 = renderWorksWith(g2, d2);
  ok(/id="c">[^]*?Gets from[^]*?Tool A/.test(h2) && /id="a">[^]*?Sends to[^]*?Tool C/.test(h2), 'the new read shows under the reader (Gets from) and the owner (Sends to)');
}
// the real data
ok(wwG.chains.some(c => c.path.join() === 'group-team-generator,lab-group-role-randomizer,seating-chart'), 'the chain 002 > 022 > 005 is on the page');
ok(wwG.chains.length <= 30, 'at most thirty chains');
ok(wwG.edges.filter(e => e.via === 'handoff').length === wwSrc.handoffs.length, 'every handoff is on the page (' + wwSrc.handoffs.length + ')');
ok(wwG.siteWide.map(s => s.key).sort().join() === 'crh_archive_v1,crh_flags_v1,crh_students_v1,np_rosters,scv_calendar_v1', 'the site-wide box names the five shared keys the tools use');
const wwSrcMut = { ...wwSrc, tools: wwSrc.tools.map(t => t.slug === 'timeline-builder' ? { ...t, reads: [...(t.reads || []), 'gvb-word-lists'] } : t) };
ok(renderPage(wwPage, buildGraph(wwSrcMut, data), data) !== wwPage, 'mutant: a new reads line makes the committed page stale (what --check catches)');
ok(throws(() => renderPage(wwPage.replace(WW_END, ''), wwG, data)), 'a works-with.html without its end marker is an error');
ok(renderSitemap(data).includes('<loc>' + ORIGIN + '/works-with.html</loc>'), 'the sitemap lists works-with.html');
ok(/<a href="works-with\.html">How tools connect<\/a>/.test(html) && fs.readFileSync(path.join(site, 'sw.js'), 'utf8').includes('"works-with.html"'), 'index.html links the page and sw.js precaches it');
console.log(`build-index: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
