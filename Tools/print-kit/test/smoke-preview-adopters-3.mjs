// smoke-preview-adopters-3.mjs — part 3 of 5 of the print preview on the pages that adopted PrintKit.preview
// or SimKit.mountPrint (AI-480 split the one suite, which took about 36 minutes on CI). The table, what is held
// and how to add an adopter are in _preview-adopters.mjs; which adopters are in which part is PARTS there, and
// preview-adopters-parts.test.mjs fails if a page is in no part, in two, or missing from the list below.
//
//   node Tools/print-kit/test/smoke-preview-adopters-3.mjs [--only 051]
//
// Port 11282. Exits 1 on any failure.
//
// Pages this suite opens (the selector does not follow a table):
//   Tools/076-sub-note-feedback-slip-generator.html
//   Tools/051-classroom-label-maker.html
//   Tools/070-peer-feedback-checklist-generator.html
//   Tools/018-qr-scavenger-hunt-builder.html
//   Tools/096-civilization-comparison-chart.html
//   Tools/133-figurative-language-lab.html
//   Tools/122-tape-diagram-builder.html
//   Tools/129-climograph-pyramid-builder.html
//   Tools/109-puzzle-maker-from-a-list.html
//   Tools/137-equation-balance.html
//   Tools/082-citation-generator.html
//   Tools/138-transformations-board.html
//   Tools/159-angle-relationships.html
//   Tools/160-growing-patterns.html
//   Tools/102-moon-phases.html
//   Tools/139-states-of-matter.html
//   Tools/013-lab-safety-contract-tracker.html
//   Tools/163-redistricting-grid.html
//   Tools/006-class-roster-hub.html

import { runPart } from './_preview-adopters.mjs';

await runPart(3);
