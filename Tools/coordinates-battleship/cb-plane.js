// cb-plane.js — where everything goes on the coordinate-plane board of 116 (WM23).
//
// Pure (no DOM, no fetch): the Node suite calls it. The board is a square of grid lines in SVG
// units. Positive x runs RIGHT and positive y runs UP, on the screen and on paper, so y = 5 is
// the top row of a -5..5 board. The two axes are the lines through 0; the numbers stand on the
// OUTER edges (x along the bottom, y down the left), never on an axis and never among the
// shots, which sit on the grid points. Beyond the outermost points the frame keeps a margin
// (MARGIN) where the axes end in arrowheads, so a ship at x = 5 never sits on an arrow.

export const MARGIN = 40;
/** Units between neighbouring grid lines: a -5..5 board has 56, a -10..10 board 28 (a 560-unit grid either way). */
export const cellFor = n => (n === 5 ? 56 : 28);

/**
 * The board for a plane of size n (x and y from -n to n) with labels `fs` units tall: its
 * `frame` (the square the grid and the margin fill), the padding the numbers and the axis
 * letters need round it, and the whole `width` by `height`. Pure.
 */
export function planeBoard(n, fs = 15) {
  const cell = cellFor(n);
  const span = 2 * n * cell;
  const side = span + 2 * MARGIN;
  const pad = { left: Math.round(fs * 2.9), right: Math.round(fs * 1.7), top: Math.round(fs * 1.7), bottom: Math.round(fs * 1.9) };
  const b = { kind: 'plane', n, cell, span, side, pad, fs, width: side + pad.left + pad.right, height: side + pad.top + pad.bottom };
  b.frame = { x: pad.left, y: pad.top, width: side, height: side };
  b.xs = [];
  b.ys = [];
  for (let v = -n; v <= n; v++) { b.xs.push({ v, px: xAt(b, v) }); b.ys.push({ v, py: yAt(b, v) }); }
  return b;
}

export const xAt = (b, x) => b.pad.left + MARGIN + (x + b.n) * b.cell;
/** y is measured UP: y = n is the top row. */
export const yAt = (b, y) => b.pad.top + MARGIN + (b.n - y) * b.cell;
/** A point's position on the board. */
export const pointForXY = (b, p) => ({ x: xAt(b, p.x), y: yAt(b, p.y) });
