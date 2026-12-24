// smoke-preview-adopters-2.mjs — part 2 of 5 of the print preview on the pages that adopted PrintKit.preview
// or SimKit.mountPrint (AI-480 split the one suite, which took about 36 minutes on CI). The table, what is held
// and how to add an adopter are in _preview-adopters.mjs; which adopters are in which part is PARTS there, and
// preview-adopters-parts.test.mjs fails if a page is in no part, in two, or missing from the list below.
//
//   node Tools/print-kit/test/smoke-preview-adopters-2.mjs [--only 051]
//
// Port 11281. Exits 1 on any failure.
//
// Pages this suite opens (the selector does not follow a table):
//   Tools/049-book-tasting-menu-generator.html
//   Tools/064-historical-trading-card-maker.html
//   Tools/092-fluency-timing-sheet.html
//   Tools/097-class-jobs-chart.html
//   Tools/118-constitution-cards.html
//   Tools/120-graphic-organizer-maker.html
//   Tools/121-probability-lab.html
//   Tools/098-pythagorean-explorer.html
//   Tools/100-percent-bar-grid.html
//   Tools/107-daily-agenda.html
//   Tools/108-weekly-newsletter.html
//   Tools/117-map-scale-distance.html
//   Tools/090-packet-builder.html
//   Tools/141-food-web.html
//   Tools/146-natural-selection.html
//   Tools/147-virtual-lab-bench.html
//   Tools/150-geoboard-lab.html
//   Tools/126-density-buoyancy.html
//   Tools/143-atom-builder.html

import { runPart } from './_preview-adopters.mjs';

await runPart(2);
