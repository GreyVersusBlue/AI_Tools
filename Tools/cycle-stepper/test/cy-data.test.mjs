// cy-data.test.mjs — CycleData (Tools/cycle-stepper/cy-data.js), 095 Cycle Stepper (S16, AI-118).
// The spec's "Done when" for the data: every edge's ends are node ids; `order` walks every edge
// once; 8 water edges, at least 12 carbon (respiration from plants, animals and decomposers as
// three edges), exactly the rock cycle's 10 (source, process, target) triples; the rock graph is
// strongly connected (the "web, not a circle" claim); evaporation names the Sun; ids unique.
// WS03 (AI-344) adds nitrogen, oxygen (photosynthesis and respiration), mitosis (the cell cycle) and the
// three life rings: every cycle, each ring on its own, is strongly connected, walks each edge once, has
// icons for every node and a prediction that points at a real step; the cell cycle and the life rings
// go one way round (every stage has one arrow in and one out); water, carbon and rock are byte-for-byte
// what they were (a frozen hash).
// WH21 (AI-428) adds three social studies cycles after them: the circular flow of the economy, the business cycle
// and the dynastic cycle (the Mandate of Heaven). Each is a cycle of its own with a `group: 'social'` (the page's
// Social studies menu group; the seven science cycles have none), drawn big, with no pace, a prediction that points
// at a real step, and the shape its subject has: a five-node ring with two markets and a government, four phases that
// go one way round, and six dynastic stages that go one way round. Their stores' icons are the five new ones or old ones.
// Then each rule is run against a deliberately broken copy of the file, which must fail it.
//   node Tools/cycle-stepper/test/cy-data.test.mjs   (npm run test:cycle-stepper)
// Pure Node, no browser, no port. Exits 1 on any failure.
import crypto from 'node:crypto';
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

const OLD_THREE_SHA = 'f45f8e946698bfda7105ccb3c061c07d8164f2142f1974e2d2618fcc71af6a2f';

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

  ok(D.ids().join() === 'water,carbon,rock,nitrogen,oxygen,mitosis,life,circular-flow,business-cycle,dynastic-cycle', 'ten cycles: water, carbon, rock, nitrogen, oxygen, mitosis, life, circular-flow, business-cycle, dynastic-cycle (never reordered)');
  ok(new Set(D.ids()).size === D.ids().length, 'cycle ids unique');

  for (const c of D.all()) {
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
    ok(D.stronglyConnected(c), `${c.id}${c.kind ? ':' + c.kind : ''}: every store reaches every other`);
    ok(typeof D.get(c.id).short === 'string' && D.get(c.id).short.length > 0, `${c.id}: has its short name for the choice`);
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

  // predictions: one per cycle (one per life ring), answer among its choices, its step an edge of that ring
  const pids = D.promptIds();
  ok(new Set(pids).size === pids.length && pids.length === D.all().length, 'one prediction for each drawable cycle');
  for (const c of D.all()) {
    const pid = D.promptId(c.id, c.kind), p = D.PROMPTS[pid];
    ok(p && p.id === pid, `${pid}: has its prediction`);
    ok(p && p.choices.length >= 2 && p.choices.length <= 4 && p.choices.some(ch => ch.id === p.answer), `${pid}: prediction's answer is one of 2 to 4 choices`);
    ok(p && D.edge(c, p.step), `${pid}: prediction's step is an edge`);
    ok(p && typeof p.explain === 'string' && p.explain.length > 0 && /[?.]$/.test(p.question), `${pid}: question and explanation`);
    if (p && D.PROMPTS[pid].cycle) ok(p.cycle === c.id && (!c.kind || p.kind === c.kind), `${pid}: names its cycle (and ring)`);
  }

  // the four new cycles, each as the spec describes it
  const nitrogen = cyc('nitrogen');
  ok(nitrogen.edges.length >= 7 && nitrogen.edges.length <= 8, 'nitrogen: 7 or 8 edges, got ' + nitrogen.edges.length);
  const fix = D.edge(nitrogen, 'fixation');
  ok(fix && fix.from === 'air' && (fix.also || []).length === 1, 'nitrogen: fixation leaves the air and has one `also` (lightning)');
  ok(fix && /lightning/.test(fix.caption) && /[Bb]acteria/.test(fix.driver), 'nitrogen: fixation names bacteria and lightning');
  ok(['nitrification', 'uptake', 'eating', 'ammonification', 'denitrification'].every(id => D.edge(nitrogen, id)), 'nitrogen: nitrification, uptake, eating, ammonification and denitrification are there');
  const den = D.edge(nitrogen, 'denitrification');
  ok(den && den.from === 'nitrates' && den.to === 'air', 'nitrogen: denitrification goes from the nitrates in the soil back to the air');
  const nit = D.edge(nitrogen, 'nitrification');
  ok(nit && nit.from === 'ammonium' && nit.to === 'nitrates', 'nitrogen: nitrification turns ammonium into nitrates (it does not start at the fixing bacteria)');
  ok(fix && fix.to === 'ammonium' && fix.also[0] === 'nitrates', 'nitrogen: fixation makes ammonium (bacteria) and nitrates (lightning)');
  ok(D.edge(nitrogen, 'ammonification').to === 'ammonium' && D.edge(nitrogen, 'uptake').from === 'nitrates', 'nitrogen: ammonification makes ammonium; roots take nitrates');
  ok(D.edge(nitrogen, 'ammonification') && D.edge(nitrogen, 'ammonification').from === 'decomposers', 'nitrogen: ammonification is the decomposers');
  ok(nitrogen.edges.filter(e => e.label === 'Death and waste').map(e => e.from).sort().join() === 'animals,plants', 'nitrogen: death and waste from plants and from animals');

  const oxygen = cyc('oxygen');
  ok(oxygen.nodes.length === 4 && oxygen.edges.length === 5, 'oxygen: 4 stores, 5 processes');
  const ps = D.edge(oxygen, 'photosynthesis');
  ok(ps && ps.driver === 'Light energy' && [ps.to].concat(ps.also || []).sort().join() === 'air,glucose', 'oxygen: photosynthesis is driven by light energy and makes glucose and releases oxygen into the air');
  ok(oxygen.edges.filter(e => /respiration/.test(e.id)).length === 2 && oxygen.edges.filter(e => /respiration/.test(e.id)).every(e => e.driver === 'Energy stored in food' && e.to === 'air'),
    'oxygen: plant and animal respiration, both "Energy stored in food", both to the air');
  ok(D.edge(oxygen, 'eating') && D.edge(oxygen, 'eating').from === 'glucose', 'oxygen: eating takes the glucose');

  const mit = cyc('mitosis');
  ok(mit.nodes.map(n => n.label).join() === 'Interphase (G1, S, G2),Prophase,Metaphase,Anaphase,Telophase,Cytokinesis', 'mitosis: the six stages in order, interphase naming G1, S and G2');
  ok(mit.order.map(id => D.edge(mit, id).from).join() === 'interphase,prophase,metaphase,anaphase,telophase,cytokinesis', 'mitosis: each step leaves the next stage in the ring');
  ok(D.edge(mit, mit.order[5]).to === 'interphase', 'mitosis: the last step goes back to interphase');
  ok(/G1/.test(D.edge(mit, 'grow').caption) && /\(S\)/.test(D.edge(mit, 'grow').caption) && /G2/.test(D.edge(mit, 'grow').caption), 'mitosis: the step into interphase says what G1, S and G2 are');
  ok(D.node(mit, 'cytokinesis').icon === 'dividing' && D.node(mit, 'cytokinesis').icon !== D.node(mit, 'interphase').icon && D.node(mit, 'cytokinesis').icon !== D.node(mit, 'telophase').icon, 'mitosis: cytokinesis has a dividing-cell icon of its own');
  ok(mit.edges.every(e => e.driver === 'Signals inside the cell'), 'mitosis: driven by signals inside the cell');
  ok(/prophase/i.test(mit.standard) === false && /MS-LS3-1/.test(mit.standard), 'mitosis: MS-LS3-1 as background');

  const kinds = cyc('life').kinds.map(k => k.id);
  ok(kinds.join() === 'butterfly,grasshopper,plant', 'life: three rings, butterfly first');
  ok(D.get('life').id === 'life' && D.get('life').kind === 'butterfly' && D.get('life', 'nonsense').kind === 'butterfly', 'life: the default ring is the butterfly, a kind that does not exist falls back to it');
  const stages = k => D.get('life', k).nodes.map(n => n.id).join();
  ok(stages('butterfly') === 'egg,larva,pupa,adult', 'life: butterfly egg, larva, pupa, adult');
  ok(stages('grasshopper') === 'egg,nymph,adult' && !D.get('life', 'grasshopper').nodes.some(n => n.id === 'pupa' || n.id === 'larva'), 'life: grasshopper egg, nymph, adult (no larva, no pupa)');
  ok(D.get('life', 'plant').nodes.length === 5 && D.edge(D.get('life', 'plant'), 'pollination'), 'life: flowering plant has pollination in its five stages');
  ok(D.get('life', 'grasshopper').edges.some(e => e.id === 'molting'), 'life: the nymph molts');
  const gh = D.get('life', 'grasshopper');
  ok(/wing buds/.test(D.edge(gh, 'hatching').caption) && /wing buds/.test(D.edge(gh, 'molting').caption) && !/no wings/.test(D.edge(gh, 'hatching').caption + D.PROMPTS['life-grasshopper'].question),
    'life: the nymph has wing buds that grow with each molt (hatching and molting agree; nothing says "no wings")');
  const pol = D.edge(D.get('life', 'plant'), 'pollination').caption + D.PROMPTS['life-plant'].explain;
  ok(/[Ss]perm/.test(pol) && /ovules/.test(pol) && !/pollen fertilizes/.test(pol), 'life: pollination says sperm from the pollen fertilize egg cells in the ovules');

  // WH21: the three social studies cycles, each as its spec describes it
  const SOCIAL = ['circular-flow', 'business-cycle', 'dynastic-cycle'];
  ok(D.CYCLES.filter(c => c.group === 'social').map(c => c.id).join() === SOCIAL.join() && D.CYCLES.filter(c => !c.group).length === 7,
    'the three social studies cycles say group "social"; the seven science cycles say nothing');
  const cf = cyc('circular-flow');
  ok(cf.nodes.map(n => n.id).sort().join() === 'factor,firms,government,households,product', 'circular flow: households, firms, product market, factor market, government');
  ok(cf.edges.length >= 10 && cf.edges.length <= 12, 'circular flow: about 10 arrows, got ' + cf.edges.length);
  const flow = (a, b) => cf.edges.filter(e => e.from === a && [e.to].concat(e.also || []).includes(b)).map(e => e.label);
  ok(flow('households', 'factor').join() === 'Labor, land, capital' && flow('factor', 'firms').join() === 'Resources', 'circular flow: households give resources to the factor market, which passes them to firms');
  ok(flow('firms', 'product').join() === 'Goods and services' && flow('product', 'households').join() === 'Goods and services', 'circular flow: goods and services go from firms through the product market to households');
  ok(flow('households', 'product').join() === 'Consumer spending' && flow('product', 'firms').join() === 'Sales revenue', 'circular flow: consumer spending goes through the product market to firms as sales revenue');
  ok(flow('firms', 'factor').join() === 'Wages, rent, interest, profit' && flow('factor', 'households').join() === 'Income', 'circular flow: wages, rent and profit go through the factor market to households as income');
  ok(flow('households', 'government').join() === 'Taxes' && flow('firms', 'government').join() === 'Taxes', 'circular flow: households and firms pay taxes to the government');
  ok(flow('government', 'product').join() === 'Purchases, transfers' && flow('government', 'households').join() === 'Purchases, transfers', 'circular flow: the government buys in the product market and makes transfers to households (one step, two arrowheads)');
  ok(cf.nodes.filter(n => n.id === 'households' || n.id === 'firms').every(n => !cf.edges.some(e => e.from === n.id && [e.to].concat(e.also || []).some(t => t === (n.id === 'households' ? 'firms' : 'households')))),
    'circular flow: households and firms never trade directly: every flow between them goes through a market');
  const bc = cyc('business-cycle');
  ok(bc.nodes.map(n => n.label).join() === 'Expansion,Peak,Contraction,Trough', 'business cycle: expansion, peak, contraction, trough');
  ok(bc.order.map(id => D.edge(bc, id).from + '>' + D.edge(bc, id).to).join() === 'expansion>peak,peak>contraction,contraction>trough,trough>expansion', 'business cycle: the four phases go one way round');
  ok(/grow/.test(bc.note) && /peak/.test(bc.note), 'business cycle: its note says the economy tends to grow over many years, so peaks are often higher');
  const dc = cyc('dynastic-cycle');
  ok(dc.nodes.map(n => n.label).join() === 'New dynasty claims the Mandate,Peace and prosperity,Decline and corruption,Disasters and revolts,Mandate seen as lost,Overthrow', 'dynastic cycle: the six stages');
  ok(dc.order.map(id => D.edge(dc, id).from).join() === 'claim,peace,decline,disasters,lost,overthrow' && D.edge(dc, dc.order[5]).to === 'claim', 'dynastic cycle: the six stages go one way round and the last leads to a new dynasty');
  ok(/traditional/.test(dc.note) && /not a law of history/.test(dc.note), 'dynastic cycle: its note says it is the traditional explanation, not a law of history');
  ok(/^D2\.(Eco|His)\.\d+\.6-8$/.test(dc.standard) && /^D2\.Eco\.\d+\.6-8$/.test(cf.standard) && /^D2\.Eco\.\d+\.6-8$/.test(bc.standard), 'the three name a C3 Framework indicator (D2.Eco.* or D2.His.*)');
  for (const id of SOCIAL) {
    const c = cyc(id), text = JSON.stringify(c.edges.map(e => [e.label, e.caption, e.driver])) + c.note;
    ok(!/\u2014|\u2013/.test(text), `${id}: no dash characters in its words`);
    ok(c.edges.every(e => e.pace === undefined) && c.big === true && c.nodes.every(n => n.w > 0), `${id}: drawn big, with no pace`);
    ok(c.edges.every(e => e.driver.length <= 80), `${id}: every driver fits the readout`);
  }

  // a ring: every stage has one arrow in and one out; no new cycle is a matter cycle (no pace)
  for (const c of [mit, bc, dc, ...kinds.map(k => D.get('life', k))]) {
    for (const n of c.nodes) {
      ok(c.edges.filter(e => e.from === n.id).length === 1 && c.edges.filter(e => e.to === n.id).length === 1, `${c.id}${c.kind ? ':' + c.kind : ''}/${n.id}: one arrow in, one arrow out`);
    }
  }
  for (const c of D.all().filter(c => ['nitrogen', 'oxygen', 'mitosis', 'life', 'circular-flow', 'business-cycle', 'dynastic-cycle'].includes(c.id))) {
    ok(c.edges.every(e => e.pace === undefined), `${c.id}: no pace (only the carbon cycle has one)`);
    ok(c.big === true, `${c.id}: drawn big (28 px text)`);
    ok(c.nodes.every(n => n.w > 0), `${c.id}: every node has its own width`);
  }
  ok(['water', 'carbon', 'rock'].every(id => !cyc(id).big), 'the old three are not big: their layouts are untouched');

  // the old three are exactly what they were (hash of the data and their predictions, less the new `short`)
  const strip = c => { const o = Object.assign({}, c); delete o.short; return o; };
  const frozen = JSON.stringify({ cycles: ['water', 'carbon', 'rock'].map(id => strip(cyc(id))), prompts: ['water', 'carbon', 'rock'].map(id => D.PROMPTS[id]) });
  ok(crypto.createHash('sha256').update(frozen).digest('hex') === OLD_THREE_SHA, 'water, carbon and rock (data and predictions) are unchanged since AI-118');

  // text a teacher reads: plain characters, no entity left in a string, and no caption cut off
  for (const c of D.all()) {
    for (const e of c.edges) {
      ok(!/&[a-z#0-9]+;/i.test(e.caption + e.label + e.driver), `${c.id}/${e.id}: no HTML entity in its words`);
      ok(e.caption.length <= 260, `${c.id}/${e.id}: caption under 260 characters (${e.caption.length})`);
    }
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
  ['nitrogen: no way back to the air', s => s.replace("{ id: 'denitrification', from: 'nitrates', to: 'air'", "{ id: 'denitrification', from: 'nitrates', to: 'plants'")],
  ['nitrogen: fixation loses lightning', s => s.replace("also: ['nitrates'], label: 'Nitrogen fixation'", "label: 'Nitrogen fixation'")],
  ['oxygen: photosynthesis driven by food energy', s => s.replace("driver: 'Light energy',", "driver: 'Energy stored in food',")],
  ['mitosis: the ring is broken after telophase', s => s.replace("{ id: 'divide', from: 'telophase', to: 'cytokinesis'", "{ id: 'divide', from: 'telophase', to: 'interphase'")],
  ['mitosis: a step left out of the order', s => s.replace("'new-nuclei', 'divide', 'grow']", "'new-nuclei', 'grow']")],
  ['life: the grasshopper gets a pupa', s => s.replace("{ id: 'nymph', label: 'Nymph', icon: 'hopper'", "{ id: 'pupa', label: 'Nymph', icon: 'hopper'")],
  ['life: the pupa has no way out', s => s.replace("{ id: 'emerging', from: 'pupa', to: 'adult'", "{ id: 'emerging', from: 'adult', to: 'adult2'")],
  ['a new cycle given a pace', s => s.replace("label: 'Eating', lx: 835,", "label: 'Eating', pace: 'fast', lx: 835,")],
  ['a prediction that points at a step that is not there', s => s.replace("answer: 'pupa', step: 'pupating'", "answer: 'pupa', step: 'pupating-x'")],
  ['an icon that does not exist', s => s.replace("icon: 'dividing', x", "icon: 'bacillus', x")],
  ['water data touched', s => s.replace("note: 'Driven by the Sun’s energy and gravity.'", "note: 'Driven by the Sun’s energy.'")],
  ['an entity in a caption', s => s.replace("Eating: animals get nitrogen by eating plants", "Eating: animals get nitrogen &amp; by eating plants")],
  ['circular flow: households and firms trade directly', s => s.replace("{ id: 'goods-bought', from: 'product', to: 'households'", "{ id: 'goods-bought', from: 'firms', to: 'households'")],
  ['circular flow: no taxes from firms', s => s.replace("{ id: 'taxes-firms', from: 'firms', to: 'government'", "{ id: 'taxes-firms', from: 'firms', to: 'product'")],
  ['circular flow: transfers lose their second arrowhead', s => s.replace("to: 'product', also: ['households'], label: 'Purchases, transfers'", "to: 'product', label: 'Purchases, transfers'")],
  ['business cycle: the loop skips the trough', s => s.replace("{ id: 'bottoming-out', from: 'contraction', to: 'trough'", "{ id: 'bottoming-out', from: 'contraction', to: 'expansion'")],
  ['business cycle: no growth-trend note', s => s.replace("tends to grow over time, so peaks are often higher. ", "")],
  ['dynastic cycle: sold as a law of history', s => s.replace(", not a law of history.", ".")],
  ['dynastic cycle: no way to a new dynasty', s => s.replace("{ id: 'new-claim', from: 'overthrow', to: 'claim'", "{ id: 'new-claim', from: 'overthrow', to: 'overthrow2'")],
  ['a social studies cycle with no group', s => s.replace("group: 'social',\n      title: 'The business cycle'", "title: 'The business cycle'")],
  ['an em dash in a caption', s => s.replace("Recovery: after the trough, spending", "Recovery: after the trough \u2014 spending")],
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

/* wordEntries (WS22 part 2): the word bank as flashcards. Every stop and process name of every cycle (each life ring
   on its own) has a definition made from the cycle's own text; the words are the page's word bank (stores and process
   names, alphabetical); a process name's definition is its arrow's caption, a stop's names the arrows into and out of it. */
{
  const D = load();
  const bad = [];
  let total = 0;
  for (const c of D.all()) {
    const list = D.wordEntries(c);
    const want = c.nodes.map(n => n.label).concat(D.processNames(c)).sort((a, b) => a.localeCompare(b));
    const got = list.map(w => w.term);
    if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${c.id}/${c.kind || ''}: words differ from the word bank`);
    if (new Set(got.map(t => t.toLowerCase())).size !== got.length) bad.push(`${c.id}: a term is listed twice`);
    for (const w of list) {
      total++;
      if (!w.definition || w.definition.length < 15 || w.definition.length > 300) bad.push(`${c.id}/${w.term}: definition length ${w.definition.length}`);
      if (/undefined|\[object|&amp;|\n/.test(w.definition)) bad.push(`${c.id}/${w.term}: junk in the definition`);
      if (w.definition.indexOf(w.term + ': ') === 0) bad.push(`${c.id}/${w.term}: definition starts with its own term and a colon`);
    }
    for (const n of c.nodes) {
      const d = list.find(w => w.term === n.label).definition;
      const ins = c.edges.filter(e => [e.to].concat(e.also || []).includes(n.id));
      const outs = c.edges.filter(e => e.from === n.id);
      if (!ins.every(e => d.includes(e.label))) bad.push(`${c.id}/${n.label}: an arrow into it is missing`);
      if (!outs.every(e => d.includes(e.label))) bad.push(`${c.id}/${n.label}: an arrow out of it is missing`);
    }
    for (const e of D.steps(c)) {
      const d = list.find(w => w.term === e.label).definition;
      const lead = d.split(' The same step also runs from ')[0];
      if (!D.steps(c).some(x => x.label === e.label && (x.caption.includes(lead) || x.caption.includes(lead.charAt(0).toLowerCase() + lead.slice(1))))) bad.push(`${c.id}/${e.label}: definition is not part of an arrow caption`);
    }
  }
  const water = D.wordEntries(D.get('water'));
  const evap = water.find(w => w.term === 'Evaporation');
  if (!evap || evap.definition.indexOf('The Sun’s energy turns liquid water') !== 0) bad.push('water/Evaporation: caption without its "Evaporation: " lead');
  const oc = water.find(w => w.term === 'Ocean');
  if (!oc || oc.definition !== 'One stop in the water cycle. Arrows in: Precipitation; Runoff; Groundwater flow. Arrow out: Evaporation.') bad.push('water/Ocean: ' + (oc && oc.definition));
  const resp = D.wordEntries(D.get('carbon')).find(w => w.term === 'Respiration');
  if (!resp || !/also runs from animals to carbon dioxide in the air; decomposers and soil to carbon dioxide in the air\.$/.test(resp.definition)) bad.push('carbon/Respiration: ' + (resp && resp.definition));
  if (total < 100) bad.push('only ' + total + ' words in all');
  if (bad.length) { failed++; console.log('FAIL wordEntries:\n  ' + bad.join('\n  ')); }
  else console.log(`ok  wordEntries: ${total} words in ${D.all().length} cycles, each with a definition`);
}

console.log(failed ? `\n${failed} failure(s)` : `\nall passed (${MUTANTS.length} mutants caught)`);
process.exit(failed ? 1 : 0);
