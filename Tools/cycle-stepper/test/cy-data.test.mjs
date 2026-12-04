// cy-data.test.mjs — CycleData (Tools/cycle-stepper/cy-data.js), 095 Cycle Stepper (S16, AI-118).
// The spec's "Done when" for the data: every edge's ends are node ids; `order` walks every edge
// once; 8 water edges, at least 12 carbon (respiration from plants, animals and decomposers as
// three edges), exactly the rock cycle's 10 (source, process, target) triples; the rock graph is
// strongly connected (the "web, not a circle" claim); evaporation names the Sun; ids unique.
// Then each rule is run against a deliberately broken copy of the file, which must fail it.
//   node Tools/cycle-stepper/test/cy-data.test.mjs   (npm run test:cycle-stepper)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/cycle-stepper/cy-data.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.CycleData;
}

const ROCK_TRIPLES = [
  'magma|Cooling and crystallizing|igneous',
  'igneous|Weathering and erosion|sediment',
  'sedimentary|Weathering and erosion|sediment',
  'metamorphic|Weathering and erosion|sediment',
  'sediment|Compaction and cementation|sedimentary',
  'igneous|Heat and pressure|metamorphic',
  'sedimentary|Heat and pressure|metamorphic',
  'igneous|Melting|magma',
  'sedimentary|Melting|magma',
  'metamorphic|Melting|magma',
].sort();

function check(D) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const cyc = id => D.get(id);

  ok(D.ids().join() === 'water,carbon,rock', 'three cycles: water, carbon, rock');
  ok(new Set(D.ids()).size === D.ids().length, 'cycle ids unique');

  for (const c of D.CYCLES) {
    const nodeIds = c.nodes.map(n => n.id);
    const edgeIds = c.edges.map(e => e.id);
    ok(new Set(nodeIds).size === nodeIds.length, `${c.id}: node ids unique`);
    ok(new Set(edgeIds).size === edgeIds.length, `${c.id}: edge ids unique`);
    for (const e of c.edges) {
      ok(nodeIds.includes(e.from), `${c.id}/${e.id}: from "${e.from}" is a node`);
      ok(nodeIds.includes(e.to), `${c.id}/${e.id}: to "${e.to}" is a node`);
      for (const a of e.also || []) ok(nodeIds.includes(a), `${c.id}/${e.id}: also "${a}" is a node`);
      ok(e.from !== e.to, `${c.id}/${e.id}: not a loop on one node`);
      ok(typeof e.label === 'string' && e.label.length > 0, `${c.id}/${e.id}: has a label`);
      ok(typeof e.driver === 'string' && e.driver.length > 0, `${c.id}/${e.id}: names what drives it`);
      ok(typeof e.caption === 'string' && e.caption.indexOf(e.label + ':') === 0 || e.caption.indexOf(e.label + ' in ') === 0,
        `${c.id}/${e.id}: caption starts with its process`);
    }
    ok(c.order.length === c.edges.length && new Set(c.order).size === c.order.length
      && c.order.every(id => edgeIds.includes(id)), `${c.id}: order lists every edge exactly once`);
    for (const n of c.nodes) {
      ok(n.x >= 0 && n.x <= 900 && n.y >= 0 && n.y <= 600, `${c.id}/${n.id}: inside the 900x600 viewBox`);
      ok(typeof D.ICONS[n.icon] === 'string', `${c.id}/${n.id}: icon "${n.icon}" exists`);
    }
    for (const e of c.edges) {
      const pts = [];
      if (e.lx !== undefined) pts.push([e.lx, e.ly]);
      if (e.via) (typeof e.via[0] === 'number' ? [e.via] : e.via).forEach(p => pts.push(p));
      (e.alsoVia || []).forEach(v => { if (v) pts.push(v); });
      ok(pts.every(p => p[0] >= 0 && p[0] <= 900 && p[1] >= 0 && p[1] <= 600), `${c.id}/${e.id}: label and control points inside the viewBox`);
      ok(!e.alsoVia || e.alsoVia.length === (e.also || []).length, `${c.id}/${e.id}: one alsoVia per also`);
    }
    ok(typeof c.note === 'string' && c.note.length > 0, `${c.id}: has its note`);
    ok(D.steps(c).length === c.order.length, `${c.id}: steps() follows order`);
  }

  // water: 8 edges, evaporation names the Sun, precipitation reaches land and ocean
  const w = cyc('water');
  ok(w.edges.length === 8, 'water: 8 edges, got ' + w.edges.length);
  ok(w.nodes.length === 6, 'water: 6 nodes');
  const evap = D.edge(w, 'evaporation');
  ok(evap && evap.from === 'ocean' && evap.to === 'atmosphere', 'water: evaporation is ocean to atmosphere');
  ok(evap && /Sun/.test(evap.driver) && /Sun/.test(evap.caption), 'water: evaporation lists the Sun');
  const pre = D.edge(w, 'precipitation');
  ok(pre && [pre.to].concat(pre.also || []).includes('ocean') && [pre.to].concat(pre.also || []).includes('land'),
    'water: precipitation falls on land and ocean');
  ok(pre && /[Gg]ravity/.test(pre.driver), 'water: precipitation is gravity');
  ok(/Sun/.test(w.note) && /gravity/.test(w.note), 'water: note names the Sun and gravity');

  // carbon: at least 12, respiration three ways, a fast and a slow pace on every edge
  const c = cyc('carbon');
  ok(c.edges.length >= 12, 'carbon: at least 12 edges, got ' + c.edges.length);
  const resp = c.edges.filter(e => e.label === 'Respiration');
  ok(resp.map(e => e.from).sort().join() === 'animals,decomposers,plants' && resp.every(e => e.to === 'atmosphere'),
    'carbon: respiration from plants, animals and decomposers, three edges to the air');
  ok(c.edges.every(e => e.pace === 'fast' || e.pace === 'slow'), 'carbon: every edge is fast or slow');
  ok(c.edges.some(e => e.pace === 'slow') && c.edges.some(e => e.pace === 'fast'), 'carbon: both timescales present');
  const photo = D.edge(c, 'photosynthesis');
  ok(photo && photo.from === 'atmosphere' && photo.to === 'plants', 'carbon: photosynthesis is air to plants');
  ok(['fossilization', 'rock-formation'].every(id => D.edge(c, id) && D.edge(c, id).pace === 'slow'),
    'carbon: fossil fuel formation and shell/rock formation are slow');
  ok(D.stronglyConnected(c), 'carbon: every store reaches every other');

  // rock: exactly the ten triples, a web
  const r = cyc('rock');
  const triples = r.edges.map(e => `${e.from}|${e.label}|${e.to}`).sort();
  ok(triples.join('\n') === ROCK_TRIPLES.join('\n'), 'rock: exactly the 10 (source, process, target) triples\n  got ' + triples.join('; '));
  ok(r.edges.every(e => !e.also), 'rock: no shared arrowheads');
  ok(D.stronglyConnected(r), 'rock: strongly connected (any rock type reaches any other)');
  ok(D.reachable(r, 'metamorphic').includes('sedimentary'), 'rock: metamorphic reaches sedimentary (the rock prediction)');

  ok(D.stronglyConnected({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] }) === false,
    'stronglyConnected: a one-way pair is not');
  // water is a cycle too
  ok(D.stronglyConnected(w), 'water: every store reaches every other');

  // helpers
  ok(D.route(w, pre) === 'Clouds to Land and plants, Mountain snow and Ocean', 'route() names every arrowhead: ' + D.route(w, pre));
  ok(D.route(r, D.edge(r, 'cooling')) === 'Magma to Igneous rock', 'route() of a single arrow');
  ok(D.processNames(r).length === 5, 'rock: five distinct process names for the word bank, got ' + D.processNames(r).length);
  ok(D.processNames(c).filter(l => l === 'Respiration').length === 1, 'processNames: each once');

  // predictions: one per cycle, answer among its choices, its step an edge
  for (const id of D.ids()) {
    const p = D.PROMPTS[id];
    ok(p && p.choices.some(ch => ch.id === p.answer), `${id}: prediction's answer is a choice`);
    ok(p && D.edge(cyc(id), p.step), `${id}: prediction's step is an edge`);
  }
  return bad;
}

let failed = 0;
const bad = check(load());
if (bad.length) { failed++; console.log('FAIL the shipped data:\n  ' + bad.join('\n  ')); }
else console.log('ok  the shipped data');

const MUTANTS = [
  ['an edge to a node that does not exist', s => s.replace("from: 'snow', to: 'land'", "from: 'snow', to: 'lake'")],
  ['a water edge removed from order', s => s.replace("'runoff', 'infiltration'", "'infiltration'")],
  ['an edge walked twice', s => s.replace("'groundwater-flow', 'transpiration']", "'groundwater-flow', 'evaporation']")],
  ['respiration from decomposers folded away', s => s.replace("to: 'atmosphere', label: 'Respiration', pace: 'fast', via: [315", "to: 'atmosphere', label: 'Decomposing', pace: 'fast', via: [315")],
  ['rock: melting from igneous lost (a circle, not a web)', s => s.replace("from: 'igneous', to: 'magma'", "from: 'igneous', to: 'metamorphic'")],
  ['rock: no way back up from magma', s => s.replace("from: 'magma', to: 'igneous'", "from: 'igneous', to: 'magma'")],
  ['evaporation without the Sun', s => s.replace(/(label: 'Evaporation'[^\n]*\n\s*driver: )'The Sun’s energy'/, "$1'Heat'")],
  ['a duplicate node id', s => s.replace("{ id: 'cloud', label: 'Clouds'", "{ id: 'snow', label: 'Clouds'")],
  ['a carbon edge with no pace', s => s.replace("label: 'Volcanoes', pace: 'slow',", "label: 'Volcanoes',")],
  ['strongly-connected check that passes anything', s => s.replace('reachable(cycle, n.id).length === cycle.nodes.length', 'true')],
  ['route() dropping the also-targets', s => s.replace('[e.to].concat(e.also || []).map', '[e.to].map')],
];
for (const [name, fn] of MUTANTS) {
  let D;
  try { D = load(fn); } catch (e) { failed++; console.log(`FAIL mutant "${name}": ${e.message}`); continue; }
  let b;
  try { b = check(D); } catch (e) { b = ['threw: ' + e.message]; }
  if (b.length) console.log(`ok  mutant caught: ${name}`);
  else { failed++; console.log(`FAIL mutant survived: ${name}`); }
}

console.log(failed ? `\n${failed} failure(s)` : `\nall passed (${MUTANTS.length} mutants caught)`);
process.exit(failed ? 1 : 0);
