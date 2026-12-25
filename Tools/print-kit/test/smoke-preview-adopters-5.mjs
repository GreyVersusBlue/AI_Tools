// smoke-preview-adopters-5.mjs — part 5 of 5 of the print preview on the pages that adopted PrintKit.preview
// or SimKit.mountPrint (AI-480 split the one suite, which took about 36 minutes on CI). The table, what is held
// and how to add an adopter are in _preview-adopters.mjs; which adopters are in which part is PARTS there, and
// preview-adopters-parts.test.mjs fails if a page is in no part, in two, or missing from the list below.
//
//   node Tools/print-kit/test/smoke-preview-adopters-5.mjs [--only 051]
//
// Port 11284. Exits 1 on any failure.
//
// Pages this suite opens (the selector does not follow a table):
//   Tools/042-certificate-award-maker.html
//   Tools/043-field-trip-permission-slip.html
//   Tools/073-science-fair-project-tracker.html
//   Tools/093-source-corroboration-matrix.html
//   Tools/131-sentence-combining.html
//   Tools/125-protractor-angle-maker.html
//   Tools/083-propaganda-analysis-worksheet-generator.html
//   Tools/119-lesson-plan-week-grid.html
//   Tools/145-supply-and-demand.html
//   Tools/149-circuit-builder.html
//   Tools/152-trig-explorer.html
//   Tools/156-function-grapher.html
//   Tools/128-solar-system-scale.html
//   Tools/005-Seating Chart Generator.html
//   Tools/155-performance-program.html
//   Tools/154-classroom-library.html
//   Tools/162-ela-warmup.html
//   Tools/103-punnett-square-lab.html
//   Tools/164-trade-ppf.html

import { runPart } from './_preview-adopters.mjs';

await runPart(5);
