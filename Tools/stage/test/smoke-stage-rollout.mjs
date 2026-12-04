// smoke-stage-rollout.mjs — the tools that adopted _shared/stage.js after 024:
// 021, 023 and 025 (Path 5 P2's remaining "known copies"), and 001 and 004
// (Path 5 P3's stage rollout — the last two pages on the site that were still
// hand-rolling requestFullscreen), and since G06 part (a) 055, 038 and 057,
// three pages that had no fullscreen at all, and since part (b) 080 (two
// panes, two stages), 022 and 027 (the groups and today's roles).
//
//   node Tools/stage/test/smoke-stage-rollout.mjs      (or: npm run test:stage)
//
// 024's own suite (Tools/number-talks-board/test/smoke-stage.mjs) proves the
// helper's behaviour in depth on one page. This one proves the *adoption* on
// the others, which is a different claim and has its own ways to go wrong.
// For each page it drives the real browser and checks:
//
//   - the page loads the helper and no longer hand-rolls requestFullscreen;
//   - the button really fullscreens the stage element, and the CSS that used
//     to hang off `:fullscreen` now fires — measured as the stage filling the
//     viewport, because that is what those rewritten rules do;
//   - the toggle button is REACHABLE while on stage. This is the wrinkle the
//     platform notes record being rediscovered four times: the Fullscreen API
//     renders only the fullscreened subtree, so 023's and 025's buttons — both
//     outside their stage in the markup — had to be moved in with `hud`, and
//     have to come back out on exit;
//   - F enters and exits, and F while the teacher is typing does not;
//   - axe finds nothing serious ON the stage, scanned in that state, which is
//     a state the site-wide sweep never reaches;
//   - the refused-fullscreen fallback fills the viewport and Escape leaves it —
//     none of these three had any fallback before, so a browser that says no
//     used to leave the button doing nothing at all.
//
// 023 and 025 each have TWO stages, gated by `enabled`, so both are driven:
// 023's Discussion Board on its own tab, and 025's Anonymous Responses overlay.
//
// The stage is named by a CSS SELECTOR, not an id, because 004's stage is
// <body> — the timer is the page, so there is no smaller subtree to project —
// and 010 mounts the body for the same reason. An id-only harness could not
// have driven either.
//
// 001 is the one adopter whose enter and exit are two different buttons, and
// whose stage element is display:none until the tool opens it. It gets
// `enterBtnSel` instead of the single toggle: clicking the toolbar's Projector
// View button un-hides the view and THEN asks for fullscreen (the order an
// element that is display:none requires), and the view's own Exit button is
// already inside the subtree.
//
// Headless Chromium grants requestFullscreen from a click; a Playwright
// Escape does not exit REAL fullscreen (that key is the browser's own), so
// real exits are driven by the button or F and only the fallback by Escape.
//
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8412;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

console.log('Stage rollout — 001, 004, 017, 021, 022, 023, 025, 027, 030, 038, 055, 057, 064 and 080 on _shared/stage.js');

/** The state every one of these checks reads, for a given stage + button. */
const readState = (page, stageSel, btnSel) => page.evaluate(({ stageSel, btnSel }) => {
  // What document.fullscreenElement is, as a name a failure message can print.
  // <body> has no id, so 004's stage would otherwise read as an empty string.
  const name = el => (!el ? null : el === document.body ? 'body' : (el.id || el.tagName.toLowerCase()));
  const el = document.querySelector(stageSel);
  const btn = document.querySelector(btnSel);
  const r = el.getBoundingClientRect();
  return {
    fs: name(document.fullscreenElement),
    cls: el.className,
    body: document.body.classList.contains('stage-presenting'),
    btnInStage: el.contains(btn),
    btnText: (btn.textContent || '').trim(),
    btnHidden: !!btn.hidden,
    box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
  };
}, { stageSel, btnSel });

const fillsViewport = box => box[2] >= 1270 && box[3] >= 890;

/**
 * The run every adopted stage gets: enter by button, assert the class, the
 * body class, the viewport fill and that the button came along; scan with axe;
 * leave by F; then refuse fullscreen and check the fallback plus Escape.
 *
 * `stage` is a CSS selector and `stageName` is what document.fullscreenElement
 * should read as — 'body' for 004, the id for everyone else.
 *
 * `hudded` says whether the toggle button lives outside the stage in the markup
 * and therefore has to be moved in — 021's is already inside its own stage, and
 * 004's is inside because the stage is the whole body.
 *
 * `enterBtn` is 001's shape and only 001's: two buttons instead of one toggle,
 * the enter button staying outside the stage for good (it is in the toolbar the
 * projector view covers) and the exit button living inside the view already.
 * With it, `btn` is the exit button, no relabelling is expected, and F is what
 * leaves — which is also the only way to check that 001's F reaches a stage
 * whose element was display:none when the key was pressed.
 */
async function driveStage(browser, { label, url, stage, stageName, btn, enterBtn, prep, hudded, fOnlyLeaves }) {
  const enterSel = enterBtn || btn;
  const twoButton = !!enterBtn;

  /* ── real fullscreen ── */
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await page.goto(url, { waitUntil: 'networkidle' });
    await settle(page, 300);
    ok(await page.evaluate(() => !!window.Stage), `${label}: _shared/stage.js is loaded`);
    if (prep) await prep(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());

    let s = await readState(page, stage, btn);
    eq(s.fs, null, `${label}: not fullscreen at load`);
    ok(!/is-fullscreen/.test(s.cls), `${label}: no stage class at load (${s.cls})`);
    eq(s.btnInStage, !hudded, `${label}: the button starts ${hudded ? 'outside' : 'inside'} the stage`);
    if (twoButton) ok(s.btnHidden, `${label}: the exit button is hidden until the stage is up`);
    const home = s.btnText;

    await page.click(enterSel);
    await settle(page, 400);
    s = await readState(page, stage, btn);
    eq(s.fs, stageName, `${label}: the button puts ${stage} into real fullscreen`);
    ok(/\bis-fullscreen\b/.test(s.cls) && !/stage-fallback/.test(s.cls),
       `${label}: the stage carries is-fullscreen and not stage-fallback (${s.cls})`);
    ok(s.body, `${label}: body carries stage-presenting`);
    ok(fillsViewport(s.box), `${label}: the rewritten .is-fullscreen CSS fills the viewport (${s.box.join(',')})`);
    ok(s.btnInStage, `${label}: the toggle button is inside the fullscreened subtree, so it is visible`);
    if (twoButton) ok(!s.btnHidden, `${label}: and the exit button is showing`);
    else ok(s.btnText !== home && /exit/i.test(s.btnText), `${label}: the button relabelled to "${s.btnText}"`);

    const violations = await a11yScan(page, { include: stage });
    ok(violations.length === 0,
       `${label}: axe finds nothing serious on the stage while on it: ` +
       JSON.stringify(violations.map(v => v.id + '×' + v.count)));

    /* Two-button pages get the exit button exercised too — it is the path a
       teacher actually uses, and on 001 it is the one the tool owns rather
       than the helper. Then F re-enters, so F is proved both ways. */
    if (twoButton) {
      await page.click(btn);
      await settle(page, 400);
      s = await readState(page, stage, btn);
      eq(s.fs, null, `${label}: the view's own Exit button leaves fullscreen`);
      ok(!/is-fullscreen/.test(s.cls), `${label}: the class is gone after Exit (${s.cls})`);
      if (fOnlyLeaves) {
        // the view needs setup the tool asks for (064's game: teams), so F cannot open it; re-enter by the button
        await page.click(enterSel);
      } else {
        await page.evaluate(() => document.activeElement && document.activeElement.blur());
        await page.keyboard.press('f');
      }
      await settle(page, 400);
      s = await readState(page, stage, btn);
      eq(s.fs, stageName, `${label}: ${fOnlyLeaves ? 'the enter button re-enters' : 'F re-enters — the stage element was display:none when the key was pressed'}`);
    }

    await page.keyboard.press('f');
    await settle(page, 400);
    s = await readState(page, stage, btn);
    eq(s.fs, null, `${label}: F leaves fullscreen`);
    ok(!/is-fullscreen/.test(s.cls), `${label}: the class is gone (${s.cls})`);
    ok(!s.body, `${label}: body class restored`);
    eq(s.btnInStage, !hudded, `${label}: the button went back where it came from`);
    eq(s.btnText, home, `${label}: and back to its own label`);
    await page.close();
  }

  /* ── the browser refuses ── */
  {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    await page.addInitScript(() => {
      Element.prototype.requestFullscreen = function () {
        return Promise.reject(new TypeError('Fullscreen request denied'));
      };
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    await settle(page, 300);
    if (prep) await prep(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());

    await page.click(enterSel);
    await settle(page, 400);
    let s = await readState(page, stage, btn);
    eq(s.fs, null, `${label}: no real fullscreen when the browser refuses`);
    ok(/\bis-fullscreen\b/.test(s.cls) && /stage-fallback/.test(s.cls),
       `${label}: the fallback carries both classes (${s.cls})`);
    ok(s.box[0] === 0 && s.box[1] === 0 && fillsViewport(s.box),
       `${label}: the fallback fills the viewport (${s.box.join(',')}) — this tool had no fallback before`);
    ok(s.btnInStage, `${label}: the button is reachable on the fallback stage too`);

    await page.keyboard.press('Escape');
    await settle(page, 250);
    s = await readState(page, stage, btn);
    ok(!/is-fullscreen/.test(s.cls), `${label}: Escape exits the fallback (${s.cls})`);
    ok(!s.body, `${label}: and the body class is gone`);
    await page.close();
  }
}

/* ── 021 — PE Tournament & Station Rotation ───────────────────────────────
   One stage, one button, and the button is already inside the stage. */
await driveStage(browser, {
  label: '021',
  url: BASE + '/Tools/021-pe-tournament-stations.html',
  stage: '#stage',
  stageName: 'stage',
  btn: '#fullscreenBtn',
  hudded: false,
});

/* ── 023 — Exit Ticket Generator, two stages on two tabs ─────────────────── */
await driveStage(browser, {
  label: '023 prompt',
  url: BASE + '/Tools/023-exit-ticket-generator.html',
  stage: '#stage',
  stageName: 'stage',
  btn: '#fullscreenBtn',
  hudded: true,
});
await driveStage(browser, {
  label: '023 discussion',
  url: BASE + '/Tools/023-exit-ticket-generator.html',
  stage: '#discussionStage',
  stageName: 'discussionStage',
  btn: '#discussionFullscreenBtn',
  hudded: true,
  prep: async page => {
    await page.click('.tab-btn[data-tab="discussion"]');
    await settle(page, 200);
  },
});

/* ── 025 — Writing Prompt Generator, prompt stage + anonymous overlay ────── */
await driveStage(browser, {
  label: '025 prompt',
  url: BASE + '/Tools/025-writing-prompt-generator.html',
  stage: '#stage',
  stageName: 'stage',
  btn: '#fullscreenBtn',
  hudded: true,
});
await driveStage(browser, {
  label: '025 anon',
  url: BASE + '/Tools/025-writing-prompt-generator.html',
  stage: '#anonOverlay',
  stageName: 'anonOverlay',
  btn: '#anonFsBtn',
  hudded: false,
  prep: async page => {
    await page.fill('#anonList textarea', 'Because the water cycle keeps going.');
    await page.click('#projectAnonBtn');
    await settle(page, 250);
  },
});

/* ── 001 — Digital Hall Pass Log, Projector View (Path 5 P3) ──────────────
   The two-button page: the toolbar's Projector View button enters, the view's
   own Exit (Esc) button leaves, and the stage element is display:none until
   the tool shows it. Nothing needs seeding — the projector view renders "0
   students currently out" on an empty log, which is a real state a teacher
   sees, and the counts come from the same render either way. */
await driveStage(browser, {
  label: '001 projector',
  url: BASE + '/Tools/001-hall-pass-log.html',
  stage: '#projectorView',
  stageName: 'projectorView',
  btn: '#projectorCloseBtn',
  enterBtn: '#projectorBtn',
  hudded: false,
});

/* ── 017 — Gallery Walk QR, rotation projector (Path 5 P5-1) ──────────────
   Devon's call of 2026-10-21: the home-made `inset: 0` overlay moved onto the
   shared fullscreen. 001's shape: a display:none view the tool un-hides, a
   toolbar button that enters, the view's own Exit button inside the subtree. */
await driveStage(browser, {
  label: '017 projector',
  url: BASE + '/Tools/017-gallery-walk-qr.html',
  stage: '#projectorView',
  stageName: 'projectorView',
  btn: '#pjExit',
  enterBtn: '#projectorBtn',
  hudded: false,
});

/* ── 064 — Trading Card Maker, review game (Path 5 P5-1) ──────────────────
   001's shape again, with a sample deck loaded first so the game can start: the
   editor's Start button un-hides the overlay and enters, "Pause & close" is the
   exit button inside it, and F only ever leaves (a game needs its teams chosen,
   so F cannot start one). */
await driveStage(browser, {
  label: '064 game',
  url: BASE + '/Tools/064-historical-trading-card-maker.html',
  stage: '#gameOverlay',
  stageName: 'gameOverlay',
  btn: '#gmCloseBtn',
  enterBtn: '#gmStartBtn',
  hudded: false,
  fOnlyLeaves: true,
  prep: async page => {
    await page.click('#sampleDeckBtn');
    await settle(page, 300);
  },
});

/* ── 030 — Review Game Board (Path 5 P5-1) ───────────────────────────────
   The body is the stage, as on 004 and 010: the board and both of its overlays
   (clue, round) are inside it. A board has to exist for the toolbar's button to
   show, so the prep builds one by hand the way smoke-dark-rollout's does. */
await driveStage(browser, {
  label: '030 board',
  url: BASE + '/Tools/030-review-game-board.html',
  stage: 'body',
  stageName: 'body',
  btn: '#fullscreenBtn',
  hudded: false,
  prep: async page => {
    page.on('dialog', d => d.accept());
    await page.click('#addCategoryBtn');
    await settle(page, 250);
    const blocks = page.locator('.category-block');
    for (let i = 0, n = await blocks.count(); i < n; i++) {
      const block = blocks.nth(i);
      await block.locator('.cat-name-input').fill('Category ' + (i + 1));
      for (let j = 0, m = await block.locator('.clue-question').count(); j < m; j++) {
        await block.locator('.clue-question').nth(j).fill('Question ' + (j + 1) + '?');
        await block.locator('.clue-answer').nth(j).fill('Answer ' + (j + 1));
      }
    }
    await page.click('#buildFromManualBtn');
    await settle(page, 800);
  },
});

/* ── 004 — Classroom Timer (Path 5 P3) ────────────────────────────────────
   The stage is <body>: the timer is the page. This is the case an id-keyed
   harness could not express, and the reason readState takes a selector. The
   page used to fullscreen <html> instead, which no stage mount can do — the
   helper puts its classes on the element it is given, and the fallback rule
   would have had nothing to pin. */
await driveStage(browser, {
  label: '004 timer',
  url: BASE + '/Tools/004-Classroom%20Timer.html',
  stage: 'body',
  stageName: 'body',
  btn: '#fullscreenBtn',
  hudded: false,
});

/* ── 055 — Daily Editing Warm-Up, the Projector display tab (G06) ─────────
   The tab panel is the stage; its button sits in the row above the card,
   inside the panel, so nothing has to be moved in. */
await driveStage(browser, {
  label: '055 display',
  url: BASE + '/Tools/055-daily-editing-warmup-generator.html',
  stage: '#stage-display',
  stageName: 'stage-display',
  btn: '#fullscreenBtn',
  hudded: false,
});

/* ── 038 — Data Chart Builder, the preview card (G06) ────────────────────
   The sample data is loaded first, so the stage holds a drawn chart and its
   statistics, the state a teacher projects. */
await driveStage(browser, {
  label: '038 preview',
  url: BASE + '/Tools/038-data-chart-builder.html',
  stage: '#previewCard',
  stageName: 'previewCard',
  btn: '#fullscreenBtn',
  hudded: false,
  prep: async page => {
    await page.click('.sample-bar button:has-text("Load sample data")');
    await settle(page, 400);
  },
});

/* ── 057 — Dichotomous Key Builder, the Tree view (G06) ──────────────────
   The starter key every empty install shows is enough for a tree. */
await driveStage(browser, {
  label: '057 tree',
  url: BASE + '/Tools/057-dichotomous-key-builder.html',
  stage: '#treeCard',
  stageName: 'treeCard',
  btn: '#treeFullscreenBtn',
  hudded: false,
});

/* ── 055's keys: arrows and Space only on stage, F only on its tab ─────── */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.goto(BASE + '/Tools/055-daily-editing-warmup-generator.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  const num = () => page.evaluate(() => document.getElementById('displayNum').textContent);
  const fs = () => page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null);
  const shown = () => page.evaluate(() => document.getElementById('displayFixed').classList.contains('shown'));
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const first = await num();
  await page.keyboard.press('ArrowRight');
  await settle(page, 150);
  eq(await num(), first, '055: off stage, ArrowRight is the page\'s own (it does not step the sentence)');

  await page.click('.tab-btn[data-stage="bank"]');
  await settle(page, 200);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('f');
  await settle(page, 300);
  eq(await fs(), null, '055: on the Sentence bank tab, F is just a letter');

  await page.click('.tab-btn[data-stage="display"]');
  await settle(page, 200);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('f');
  await settle(page, 400);
  eq(await fs(), 'stage-display', '055: on the display tab, F puts the display on stage');
  await page.keyboard.press('ArrowRight');
  await settle(page, 150);
  ok(/^Sentence 2 of \d+$/.test(await num()), `055: on stage, ArrowRight steps to the next sentence (${await num()})`);
  await page.keyboard.press('ArrowLeft');
  await settle(page, 150);
  eq(await num(), first, '055: and ArrowLeft steps back');
  ok(!(await shown()), '055: the correction is hidden before Space');
  await page.focus('#fullscreenBtn');  // where focus is after a teacher clicks it
  await page.keyboard.press(' ');
  await settle(page, 150);
  ok(await shown(), '055: Space reveals the correction');
  eq(await fs(), 'stage-display', '055: and Space did not press the focused Fullscreen button (still on stage)');
  await page.keyboard.press('f');
  await settle(page, 300);
  eq(await fs(), null, '055: F leaves');
  await page.close();
}

/* ── 057: F typed into the key's title is a letter; a closed tree opens ─── */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.goto(BASE + '/Tools/057-dichotomous-key-builder.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.focus('#keyTitle');
  await page.keyboard.press('f');
  await settle(page, 300);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     null, '057: F typed into the title box is a letter, not a hotkey');
  ok((await page.evaluate(() => document.getElementById('keyTitle').value)).endsWith('f'),
     '057: and the letter reached the box');
  await page.evaluate(() => { document.getElementById('treeCard').open = false; document.activeElement.blur(); });
  await page.keyboard.press('f');
  await settle(page, 400);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     'treeCard', '057: F puts a closed tree view on stage');
  ok(await page.evaluate(() => document.getElementById('treeCard').open), '057: and opens it, so the tree is what the room sees');
  await page.keyboard.press('f');
  await settle(page, 300);
  await page.close();
}

/* ── 080 — Virtual Manipulatives Board, two panes, two stages (G06) ──────
   Each pane carries its own button in its own button row, so neither is a
   hud. A piece is placed first: a board with something on it is the state a
   teacher projects. */
await driveStage(browser, {
  label: '080 blocks',
  url: BASE + '/Tools/080-virtual-manipulatives-board.html',
  stage: '#pane-blocks',
  stageName: 'pane-blocks',
  btn: '#blocksFullscreenBtn',
  hudded: false,
  prep: async page => {
    await page.click('#palette [data-add="ten"]');
    await settle(page, 150);
  },
});
await driveStage(browser, {
  label: '080 number line',
  url: BASE + '/Tools/080-virtual-manipulatives-board.html',
  stage: '#pane-numberline',
  stageName: 'pane-numberline',
  btn: '#lineFullscreenBtn',
  hudded: false,
  prep: async page => {
    await page.click('.tab-btn[data-pane="numberline"]');
    await settle(page, 200);
  },
});

/* ── 022 — Lab Group & Role Randomizer, the groups (G06) ─────────────────
   #resultsArea is rewritten on every render and every print, so the stage is
   its wrapper and the button (in the Shuffle card) comes in as a hud. */
const LAB_CLASS = ['Avery Lin', 'Bo Okafor', 'Cam Ruiz', 'Dani Shah', 'Eli Moreau', 'Fen Adair', 'Gus Varga', 'Hana Ito'];
await driveStage(browser, {
  label: '022 groups',
  url: BASE + '/Tools/022-lab-group-role-randomizer.html',
  stage: '#resultsWrap',
  stageName: 'resultsWrap',
  btn: '#fullscreenBtn',
  hudded: true,
  prep: async page => {
    await page.fill('#namesInput', LAB_CLASS.join('\n'));
    await page.click('#shuffleBtn');
    await settle(page, 300);
  },
});

/* ── 027 — Novel Study Circles, today's roles (G06) ──────────────────────
   A meeting has to be logged before there are roles to show. */
const CIRCLE = ['Ada Brook', 'Ben Cole', 'Cara Dunn', 'Deja Fox', 'Eli Grant', 'Fay Hale', 'Gus Ivey', 'Hana Jule'];
const prep027 = async page => {
  await page.fill('#bookTitle', 'The Giver');
  await page.fill('#namesInput', CIRCLE.join('\n'));
  await page.click('#splitBtn');
  await settle(page, 250);
  await page.fill('#meetingDate', '2026-12-04');
  await page.click('#logMeetingBtn');
  await settle(page, 300);
};
await driveStage(browser, {
  label: '027 roles',
  url: BASE + '/Tools/027-novel-study-circles-manager.html',
  stage: '#resultsWrap',
  stageName: 'resultsWrap',
  btn: '#fullscreenBtn',
  hudded: false,
  prep: prep027,
});

/* ── 080: the palette works on stage, F is gated to the pane, nothing hides ─ */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.goto(BASE + '/Tools/080-virtual-manipulatives-board.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  const fs = () => page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null);
  const pieces = () => page.evaluate(() => document.querySelectorAll('#board .piece').length);
  await page.click('#blocksFullscreenBtn');
  await settle(page, 400);
  eq(await fs(), 'pane-blocks', '080: the blocks pane is on stage');
  ok(await page.evaluate(() => { const r = document.getElementById('palette').getBoundingClientRect(); return r.height > 0 && r.top >= 0; }),
     '080: the palette is showing on stage');
  const before = await pieces();
  await page.click('#palette [data-add="unit"]');
  await settle(page, 150);
  eq(await pieces(), before + 1, '080: a palette button adds a piece while on stage');
  const boardBox = await page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  ok(boardBox[3] > 600, `080: the board takes the screen's height on stage (${Math.round(boardBox[3])}px)`);
  // drag the new piece to the bottom right of the big board
  const piece = await page.evaluate(() => { const els = document.querySelectorAll('#board .piece'); const r = els[els.length - 1].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.move(piece[0], piece[1]);
  await page.mouse.down();
  await page.mouse.move(boardBox[0] + boardBox[2] - 20, boardBox[1] + boardBox[3] - 20, { steps: 8 });
  await page.mouse.up();
  await settle(page, 150);
  const lowTop = await page.evaluate(() => { const els = document.querySelectorAll('#board .piece'); return parseFloat(els[els.length - 1].style.top); });
  ok(lowTop > 500, `080: a piece drags on the stage board (top ${lowTop}px)`);
  await page.keyboard.press('f');
  await settle(page, 400);
  eq(await fs(), null, '080: F leaves');
  const inside = await page.evaluate(() => {
    const board = document.getElementById('board'), o = board.getBoundingClientRect();
    const b = { top: o.top + board.clientTop, left: o.left + board.clientLeft };  // inside the border
    b.bottom = b.top + board.clientHeight; b.right = b.left + board.clientWidth;
    return Array.prototype.every.call(document.querySelectorAll('#board .piece'), el => {
      const r = el.getBoundingClientRect();
      return r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.left >= b.left - 1 && r.right <= b.right + 1;
    });
  });
  ok(inside, '080: off stage, every piece is back inside the smaller board (none hidden by its overflow)');

  await page.click('.tab-btn[data-pane="numberline"]');
  await settle(page, 200);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('f');
  await settle(page, 400);
  eq(await fs(), 'pane-numberline', '080: on the Number Line tab, F stages the line and not the hidden blocks pane');
  const onLine = await page.evaluate(() => {
    const line = document.getElementById('nlLine').getBoundingClientRect();
    const ticks = Array.prototype.map.call(document.querySelectorAll('#nlTicks .nl-tick'), t => t.getBoundingClientRect());
    return ticks.length > 1 && ticks.every(t => t.top <= line.top && t.bottom >= line.bottom) &&
      Math.abs(ticks[0].left - line.left) <= 1 && Math.abs(ticks[ticks.length - 1].left - line.right) <= 2;
  });
  ok(onLine, '080: on stage the ticks cross the line and span it end to end');
  const zero = await page.evaluate(() => { const t = document.querySelectorAll('#nlTicks .nl-tick')[10].getBoundingClientRect(); return [t.x + t.width / 2, t.y + t.height / 2]; });
  await page.mouse.click(zero[0], zero[1]);
  await settle(page, 150);
  eq(await page.evaluate(() => document.querySelectorAll('#nlMarkers .nl-marker').length), 1,
     '080: a click on the 0 tick drops a marker (the tick does not swallow the click)');
  await page.keyboard.press('f');
  await settle(page, 300);
  await page.focus('#nlMin');
  await page.keyboard.press('f');
  await settle(page, 300);
  eq(await fs(), null, '080: F typed into the Min box does not fullscreen');
  await page.close();
}

/* ── 022: the room sees names and roles, not the teacher's ticks ─────────── */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.goto(BASE + '/Tools/022-lab-group-role-randomizer.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.fill('#namesInput', LAB_CLASS.join('\n'));
  await page.click('#shuffleBtn');
  await settle(page, 300);
  await page.click('[data-absent-name="Bo Okafor"]');
  await settle(page, 200);
  await page.click('#fullscreenBtn');
  await settle(page, 400);
  const seen = await page.evaluate(() => {
    const vis = sel => Array.prototype.some.call(document.querySelectorAll('#resultsWrap ' + sel), el => el.getClientRects().length > 0);
    return { lock: vis('.lock-ctl'), hint: vis('.lock-hint'), tick: vis('.absent-check input'), absent: vis('li.absent-row'),
             names: document.querySelectorAll('#resultsWrap .group-card li:not(.absent-row) .name').length,
             size: parseFloat(getComputedStyle(document.querySelector('#resultsWrap .group-card li .name')).fontSize) };
  });
  ok(!seen.lock && !seen.hint && !seen.tick, '022: on stage the keep and absent ticks and the hints are off the projector');
  ok(!seen.absent, '022: and so is the absent student\'s line, as on the printed sheet');
  eq(seen.names, LAB_CLASS.length - 1, '022: every present student is on stage');
  ok(seen.size >= 22, `022: names are projector-sized (${seen.size}px)`);
  await page.click('#fullscreenBtn');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('fullscreenBtn').closest('.editor') !== null),
     '022: the button is back in the Shuffle card');
  await page.click('#shuffleBtn');
  await settle(page, 300);
  ok(await page.evaluate(() => !!document.getElementById('fullscreenBtn')), '022: a reshuffle off stage leaves the button in place');
  await page.close();
}

/* ── the two-stage gate: F belongs to the stage whose tab (or overlay) is up ─ */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.goto(BASE + '/Tools/023-exit-ticket-generator.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.click('.tab-btn[data-tab="triage"]');
  await settle(page, 200);
  await page.keyboard.press('f');
  await settle(page, 300);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     null, 'gate: on 023\'s Paper Triage tab, F is just a letter — neither stage claims it');

  await page.click('.tab-btn[data-tab="discussion"]');
  await settle(page, 200);
  await page.keyboard.press('f');
  await settle(page, 400);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     'discussionStage', 'gate: on the Discussion tab, F drives the board and not the prompt stage');
  await page.keyboard.press('f');
  await settle(page, 300);

  // typing must swallow the key on every one of these pages
  await page.click('.tab-btn[data-tab="bank"]');
  await settle(page, 200);
  await page.focus('#customPrompt');
  await page.keyboard.press('f');
  await settle(page, 300);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     null, 'gate: F typed into 023\'s custom-prompt box is a letter, not a hotkey');
  eq(await page.evaluate(() => document.getElementById('customPrompt').value), 'f',
     'gate: and the letter actually reached the box');
  await page.close();
}

/* ── 025's overlay takes F from the prompt stage while it is open ────────── */
{
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.goto(BASE + '/Tools/025-writing-prompt-generator.html', { waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.fill('#anonList textarea', 'I would change the ending.');
  await page.click('#projectAnonBtn');
  await settle(page, 250);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('f');
  await settle(page, 400);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     'anonOverlay',
     '025: with the overlay open, F fullscreens the overlay — the hand-rolled version fullscreened the prompt stage behind it');
  await page.click('#anonCloseBtn');
  await settle(page, 400);
  eq(await page.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null),
     null, '025: closing the overlay leaves fullscreen with it');
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
