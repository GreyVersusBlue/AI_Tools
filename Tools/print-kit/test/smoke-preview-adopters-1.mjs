// smoke-preview-adopters-1.mjs — part 1 of 5 of the print preview on the pages that adopted PrintKit.preview
// or SimKit.mountPrint (AI-480 split the one suite, which took about 36 minutes on CI). The table, what is held
// and how to add an adopter are in _preview-adopters.mjs; which adopters are in which part is PARTS there, and
// preview-adopters-parts.test.mjs fails if a page is in no part, in two, or missing from the list below.
//
//   node Tools/print-kit/test/smoke-preview-adopters-1.mjs [--only 051]
//
// Port 11280. Exits 1 on any failure.
//
// Pages this suite opens (the selector does not follow a table):
//   Tools/063-grammar-mad-libs-generator.html
//   Tools/023-exit-ticket-generator.html
//   Tools/040-vocab-flashcard-generator.html
//   Tools/016-qr-code-generator.html
//   Tools/094-primary-secondary-sort.html
//   Tools/132-mentor-sentence.html
//   Tools/134-economy-classroom-sim.html
//   Tools/101-factor-trees-charts.html
//   Tools/105-characterization-organizer.html
//   Tools/112-poetry-toolkit.html
//   Tools/110-slope-line-explorer.html
//   Tools/111-cer-argument-builder.html
//   Tools/157-essay-planner.html
//   Tools/116-coordinates-battleship.html
//   Tools/084-socratic-seminar-prep-organizer.html
//   Tools/148-light-and-mirrors.html
//   Tools/114-wave-explorer.html
//   Tools/140-forces-and-motion.html
//   Tools/142-seasons-and-tilt.html

import { runPart } from './_preview-adopters.mjs';

await runPart(1);
