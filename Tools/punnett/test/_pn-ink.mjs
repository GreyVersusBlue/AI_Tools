// _pn-ink.mjs: measure on the INK (pixels), not on boxes: the clear ground between a raised letter and the line or picture above it.
// Not a suite. (AI-492 fix pass 2.) A screenshot of the stage is read back inside the page, so nothing needs an image library.

/* Pixels of a region of the page that are dark ink, as per-row counts, for each region given in page coordinates. */
export async function inkRows(page, clip, regions) {
  const c = { x: Math.floor(clip.x), y: Math.floor(clip.y), width: Math.ceil(clip.width) + 1, height: Math.ceil(clip.height) + 1 };
  const buf = await page.screenshot({ clip: c });
  return page.evaluate(async ([b64, c, regions]) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + b64; });
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const scale = img.width / c.width;
    return regions.map(r => {
      const x0 = Math.max(0, Math.round((r.x - c.x) * scale)), x1 = Math.min(img.width, Math.round((r.x + r.w - c.x) * scale));
      const y0 = Math.max(0, Math.round((r.y - c.y) * scale)), y1 = Math.min(img.height, Math.round((r.y + r.h - c.y) * scale));
      if (x1 <= x0 || y1 <= y0) return { rows: [], y0 };
      const d = cx.getImageData(x0, y0, x1 - x0, y1 - y0).data, rows = [];
      for (let y = 0; y < y1 - y0; y++) {
        let n = 0;
        for (let x = 0; x < x1 - x0; x++) {
          const i = (y * (x1 - x0) + x) * 4;
          if (d[i + 3] > 0 && (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) < 150) n++;
        }
        rows.push(n);
      }
      return { rows, y0 };
    });
  }, [buf.toString('base64'), c, regions]);
}

/* The clear rows between the top of a region and its first ink, for the two things the class sees: a parent box's top border
   and a grid cell's picture. A raised letter must have at least 4 clear rows under the parent box's border, 3 under a cell's picture. */
export async function gaps(page) {
  const spec = await page.evaluate(() => {
    const st = document.getElementById('stage').getBoundingClientRect();
    const parents = ['par1', 'par2'].map(id => {
      const f = document.getElementById(id), b = f.getBoundingClientRect(), bw = parseFloat(getComputedStyle(f).borderTopWidth) || 0;
      /* inside the border, clear of the rounded corners */
      return { id, x: b.left + 14, w: b.width - 28, y: b.top + bw, h: 60 };
    });
    const cells = [...document.querySelectorAll('#grid tbody td')].map((td, i) => {
      const s = td.querySelector('svg'), g = td.querySelector('.pn-cell-geno');
      if (!s || !g) return null;
      const sr = s.getBoundingClientRect(), gr = g.getBoundingClientRect();
      /* the raised letters sit on the first allele: measure the whole genotype's width */
      return { id: 'cell' + i, x: gr.left, w: gr.width, y: sr.bottom, h: gr.bottom - sr.bottom + 4 };
    }).filter(Boolean);
    return { clip: { x: st.left, y: st.top, width: st.width, height: st.height }, parents, cells };
  });
  const regions = spec.parents.concat(spec.cells);
  const res = await inkRows(page, spec.clip, regions);
  const first = r => { const i = r.rows.findIndex(n => n > 0); return i < 0 ? 99 : i; };
  return { parents: res.slice(0, spec.parents.length).map(first), cells: res.slice(spec.parents.length).map(first) };
}
