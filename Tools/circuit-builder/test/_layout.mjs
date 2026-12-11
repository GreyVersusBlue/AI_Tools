// _layout.mjs — the layout check smoke-circuit-build.mjs runs in the page for every board it builds.
// Not a suite (the underscore): one function, handed to page.evaluate, so it may name nothing outside itself.
//
// Returns the problems it finds, as sentences, for the picture as it is drawn now: a stage text outside the picture
// or (a label, the banner) outside the board; two texts overlapping; a label or the banner on a part, a wire or a
// shorted battery's sign; a meter's letter off its circle; a tray name outside its tile or two tiles overlapping;
// at 1280 wide, a stage text under 24 px as drawn; side-column text outside the column; the column scrolling sideways.
export function layoutProblems({ tag, w }) {
  const svg = document.getElementById('svg'), side = document.getElementById('panel'), bad = [];
  const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
  const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const sr = svg.getBoundingClientRect(), k = sr.width / 900;
  const boardRect = document.getElementById('board').getBoundingClientRect();
  const texts = [];
  svg.querySelectorAll('text').forEach(t => {
    const spans = t.querySelectorAll('tspan');
    (spans.length ? [...spans] : [t]).forEach(e => { if (e.textContent.trim()) texts.push({ own: t, s: e.textContent, r: e.getBoundingClientRect(), px: parseFloat(getComputedStyle(e).fontSize) * k }); });
  });
  texts.forEach(x => {
    if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
    if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
  });
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (texts[i].own !== texts[j].own && hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
  const labels = texts.filter(x => x.own.hasAttribute('data-label') || x.own.getAttribute('data-text') === 'banner');
  const solid = [...svg.querySelectorAll('[data-part] .cb-hit, [data-wire], [data-short-mark]')].map(e => e.getBoundingClientRect());
  labels.forEach(x => {
    if (solid.some(r => hit(x.r, r))) bad.push(tag + ': a label lies on a part or a wire: ' + x.s);
    if (!inside(x.r, boardRect, 0.5)) bad.push(tag + ': a label is off the board (over the tray or the edge): ' + x.s);
  });
  const banner = svg.querySelector('.cb-banner');
  if (banner) {
    const br = banner.getBoundingClientRect(), bt = svg.querySelector('[data-text="banner"]').getBoundingClientRect();
    if (!inside(bt, br, 0.5)) bad.push(tag + ': the banner’s words leave its box');
    if (!inside(br, boardRect, 0.5)) bad.push(tag + ': the banner is off the board');
  }
  svg.querySelectorAll('#parts [data-text="letter"]').forEach(t => {
    const c = t.parentNode.querySelector('.cb-body').getBoundingClientRect(), r = t.getBoundingClientRect();
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    if (Math.abs(cx - (c.left + c.right) / 2) > 2 * k || Math.abs(cy - (c.top + c.bottom) / 2) > 3 * k || r.width > c.width - 6 * k) bad.push(tag + ': the letter ' + t.textContent + ' is not centred inside its meter');
  });
  /* the tray */
  const tiles = [...svg.querySelectorAll('.cb-tile')].map(t => ({ name: t.getAttribute('data-tile'), box: t.querySelector('.cb-tile-box').getBoundingClientRect(), text: t.querySelector('[data-text="tile"]').getBoundingClientRect(), all: t.getBoundingClientRect() }));
  if (tiles.length !== 7) bad.push(tag + ': the tray has ' + tiles.length + ' tiles');
  tiles.forEach((t, i) => {
    if (!inside(t.text, t.box, 0.5)) bad.push(tag + ': the tray name of ' + t.name + ' leaves its tile');
    if (!inside(t.all, t.box, 1.5)) bad.push(tag + ': the picture of ' + t.name + ' leaves its tile');
    if (!inside(t.box, sr, 0.5) || t.box.top < boardRect.bottom - 0.5) bad.push(tag + ': the tile of ' + t.name + ' is not inside the tray');
    if (i && hit(t.box, tiles[i - 1].box)) bad.push(tag + ': the tiles of ' + t.name + ' and ' + tiles[i - 1].name + ' overlap');
  });
  /* the side column */
  if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
  const pr = side.getBoundingClientRect();
  const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
  for (let nd; (nd = walker.nextNode());) {
    const pe = nd.parentElement;
    if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr') || pe.closest('option')) continue;
    const range = document.createRange(); range.selectNodeContents(nd);
    for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
    const own = pe.closest('button, label, legend, dt, dd, li, p, h2');
    if (own && own.scrollWidth > own.clientWidth + 1 && getComputedStyle(own).display !== 'inline') bad.push(tag + ': side text wider than its own box: ' + nd.textContent.trim().slice(0, 30));
  }
  [...document.querySelectorAll('#outs [data-sim-readout]')].forEach(row => {
    const a = row.querySelector('dt').getBoundingClientRect(), b = row.querySelector('dd').getBoundingClientRect();
    if (hit(a, b)) bad.push(tag + ': a readout overlaps its label: ' + row.textContent.slice(0, 40));
  });
  const btns = [...side.querySelectorAll('.cb-tools button')].map(b => b.getBoundingClientRect());
  for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(btns[i], btns[j])) bad.push(tag + ': two buttons overlap');
  return bad;
}
