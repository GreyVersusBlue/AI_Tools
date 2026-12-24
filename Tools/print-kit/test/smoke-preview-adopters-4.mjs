// smoke-preview-adopters-4.mjs — part 4 of 5 of the print preview on the pages that adopted PrintKit.preview
// or SimKit.mountPrint (AI-480 split the one suite, which took about 36 minutes on CI). The table, what is held
// and how to add an adopter are in _preview-adopters.mjs; which adopters are in which part is PARTS there, and
// preview-adopters-parts.test.mjs fails if a page is in no part, in two, or missing from the list below.
//
//   node Tools/print-kit/test/smoke-preview-adopters-4.mjs [--only 051]
//
// Port 11283. Exits 1 on any failure.
//
// Pages this suite opens (the selector does not follow a table):
//   Tools/077-testing-accommodations-card-generator.html
//   Tools/escape-room-builder/monitor.html
//   Tools/017-gallery-walk-qr.html
//   Tools/046-blank-map-generator.html
//   Tools/130-text-structure-toolkit.html
//   Tools/135-context-clues-practice.html
//   Tools/136-reading-sorts.html
//   Tools/123-attendance-lunch-count.html
//   Tools/099-function-machine.html
//   Tools/113-spelling-list-builder.html
//   Tools/124-missing-work-tracker.html
//   Tools/151-time-zone-explorer.html
//   Tools/144-energy-skate-ramp.html
//   Tools/088-braille-reading-trainer.html
//   Tools/047-art-critique-worksheet-generator.html
//   Tools/048-art-portfolio-label-maker.html
//   Tools/153-conference-scheduler.html
//   Tools/158-debate-round-runner.html
//   Tools/161-text-dependent-questions.html

import { runPart } from './_preview-adopters.mjs';

await runPart(4);
