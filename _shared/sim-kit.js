/* sim-kit.js — the simulation kit. Improvement list S01. `window.SimKit`.

   Every science interactive (S02 on) is meant to share one toolbar, one
   play/pause/step behaviour, one drag, one set of sliders and one answer to
   "the teacher has asked for less motion". This file is where that lives, so
   that a teacher who has used one simulation has used all of them.

   IT WAS BUILT IN THREE PARTS, and reads in that order. Part (a):

       SimKit.clamp(v, lo, hi)
       SimKit.roundTo(v, step)          0.1 + 0.2 to step 0.1 is 0.3, not 0.30000000000000004
       SimKit.snapTo(v, step, origin)   the nearest origin + k * step
       SimKit.nudge(value, key, shift, { step, big, min, max })
                                        the value a key press gives, or null
                                        when the key is not one that moves
       SimKit.fixedStepper({ dt, maxFrame })   the pure core of the loop
       SimKit.motion                    reduced(), onChange(fn), _force(v)
       SimKit.drag(el, opts)            pointer and keyboard drag of one handle
       SimKit.controls(container, specs, opts)   sliders, steppers, toggles,
                                        choices, buttons, groups

   Part (b):

       SimKit.loop(opts)                play, pause, step, speed, on a fixedStepper
       SimKit.SPEEDS                    [0.25, 0.5, 1, 2, 4]
       SimKit.announcer(root)           the one polite live region
       SimKit.readouts(container, specs)   a <dl> of numbers a sim keeps current
       SimKit.predict(el, opts)         ask the class, hide the giveaway, reveal
       SimKit.mountStage(appEl, opts)   fullscreen (stage.js) and the keys,
                                        and the stage kept above the window's
                                        bottom (fit: false to opt out)
       SimKit.fitWidth(m)               the stage width that fit needs (pure)

   Part (c):

       SimKit.recorder({ max, minDt })  the last samples of a run, for a plot
       SimKit.table(source, cols)       a run's numbers as a table (pure), WS01
       SimKit.mountData(button, opts)   "Data": open them in 038, or copy them
       SimKit.mountWords(button, opts)  "Flashcards": the word box to 040 (WS22)
       SimKit.mountPlan(button, opts)   "Plan an experiment": a new plan in 059 (WS19)
       SimKit.fitCanvas(canvas, w, h)   a canvas drawn in logical units
       SimKit.plot(canvas, opts)        up to three series against time
       SimKit.plotRange(data, keys, window)   the axes those samples need (pure)
       SimKit.snapshot                  svg(), canvas(), stage(), save(): a PNG
       SimKit.state(opts)               the setup a share link carries
       SimKit.observationSheet(spec)    the sheet a student writes on
       SimKit.mountPrint(printBtn, previewBtn, build)   that sheet on paper
       SimKit.remote(opts)              a phone remote for the sim (WS02): ProjectorRemote's panel, the sim's pad

   THE PAGE TO COPY is Tools/sim-kit/test/fixture-pendulum.html: the standard
   layout, every part of the kit in use, and the wiring the kit leaves to the
   page. What each part needs loaded BEFORE this file: mountStage, stage.js;
   snapshot, chart-svg.js; state, state-link.js and share.js (and the QR
   encoder and qr-draw.js for the sheet's QR row); mountPrint, print-kit.js,
   with print-area.css and print-kit.css linked. A part whose file is missing
   says so when it is called, not when the page loads.

   ── fixedStepper ────────────────────────────────────────────────────────
       var s = SimKit.fixedStepper({ dt: 1/120, maxFrame: 0.1 });
       var r = s.advance(wallSeconds, speed);   // { steps, alpha }
       s.reset();
   A simulation advances in fixed steps of `dt` seconds of its own time, so
   the same sliders give the same motion on a fast laptop and a slow
   Chromebook. `advance` is told how much wall time passed since the last
   frame and at what speed the sim runs; it answers how many whole steps to
   take now and how far (0 to 1) the picture is into the next one. A gap
   longer than `maxFrame` is treated as `maxFrame`: a tab that was hidden for
   a minute does not come back and run a minute of physics in one frame. The
   division is floored with a 1e-9 epsilon, because 0.3 / 0.1 is
   2.9999999999999996 in floating point and must be 3 steps.

   ── motion ──────────────────────────────────────────────────────────────
   `SimKit.motion.reduced()` reads `(prefers-reduced-motion: reduce)` live;
   `onChange(fn)` calls fn(reduced) when it changes and returns an off
   function; `_force(true | false | null)` is for suites only. THE POLICY
   EVERY SIM FOLLOWS when it is true: the sim opens paused, never autoplays,
   never tweens (a change jumps to its end state), speed is capped at 1x, and
   every state stays reachable through Step and the sliders. Pressing Play is
   still allowed: the teacher asked for it. Five pages each read the media
   query themselves; a sim page does not, it asks here. A listener is told
   once for each change, by the media query's event or, where Chromium drops
   that event because `matches` was read first, by the read that noticed.

   ── drag ────────────────────────────────────────────────────────────────
       var d = SimKit.drag(el, {
         coords:   'svg' (default when el is inside an <svg>) | 'element' | 'client'
         frame:    for 'element': the element the point is measured from
                   (default el itself, right for a canvas; a handle that moves
                   passes its container)
         logical:  { w, h } for 'element': scale to that size (a 900x600 canvas
                   drawn smaller on screen still reports 0..900, 0..600)
         position: () => ({ x, y })  where the handle is now, in that space.
                   Give it: without it the kit only knows where it last put
                   the handle, which is wrong as soon as a slider moves it.
         bounds:   { minX, maxX, minY, maxY } or a function returning that;
                   any side left out is open
         axis:     'x' | 'y' | none (both)
         snap:     a number, or { x, y, originX, originY }
         keyboardStep: 10, keyboardBig: 50
         label:    aria-label, if el has no name of its own
         onStart(p, ev), onMove(p, ev), onEnd(p, ev)
         onNudge(dx, dy, ev, p)   a key moved it; without this, onMove(p, ev)
         onCancel(p)              Escape or a cancelled pointer; p is the start
         valueText(p)             what a screen reader says for p
       });
       d.destroy(); d.cancel(); d.setValueText(s); d.setPosition({x, y}); d.dragging
   `p` is `{ x, y, dx, dy }`: where the HANDLE now belongs (not the pointer:
   the offset between the two when the drag began is kept, so a handle
   grabbed by its edge does not jump), after the axis lock, the snap and the
   bounds; dx and dy are measured from where it started. The kit moves
   nothing itself: the sim draws the handle at p in onMove.
   Pointer capture, `touch-action: none` and `tabindex="0"` are set here. A
   one-axis drag is `role="slider"` (aria-valuemin/max/now, aria-orientation,
   aria-valuetext); a two-axis one is `role="button"` with
   `aria-roledescription="draggable"` and a description naming the keys.
   Keys are spatial, the way the arrow points: Right +x, Left -x, Down +y,
   Up -y; on an x-only drag Up and Down act as Right and Left (the slider
   convention). Shift makes a step `keyboardBig`, and so do PageUp and
   PageDown (along y when y is free, else along x, PageUp being +x). Home and
   End go to the lower and upper bound of x (of y on a y-only drag). Escape
   during a pointer drag puts the handle back (onMove with the start, then
   onCancel).

   ── controls ────────────────────────────────────────────────────────────
       var panel = SimKit.controls(container, [
         { type: 'slider',  id, label, min, max, step, value, unit, format(v), hint, ticks: [..], onInput(v) },
         { type: 'stepper', id, label, min, max, step, value, unit, format(v), hint, onInput(v) },
         { type: 'toggle',  id, label, value, hint, onInput(v) },
         { type: 'choice',  id, label, options: [{ value, label }], value, hint, onInput(v) },
         { type: 'button',  id, label, hint, onClick(ev) },
         { type: 'group',   legend, controls: [ ...more specs ] }
       ], { legend });
       panel.el; panel.get(id); panel.set(id, v, { silent }); panel.values();
       panel.setValues(obj, { silent }); panel.disable(id | [ids], bool, why);
       panel.control(id); panel.onChange(fn(id, value, values)); panel.destroy();
   Native controls throughout: a slider is an `<input type="range">` with an
   `<output>`, its `aria-valuetext` the formatted value and unit. Every
   control's wrapper carries `data-sim-control="<id>"`, and the working parts
   inside it `data-sim-part` (`input`, `output`, `minus`, `plus`, `option`,
   `button`), which is what a suite selects on. `set` clamps to min and max
   and rounds to the step, so a value from a share link cannot put a slider
   somewhere its track does not reach. A button has no value: `values()`
   leaves it out. Ids are one flat namespace across groups; a repeat throws.
   Everything is built with createElement and textContent: no markup string
   reaches the page, so a sim page's inline-sinks count stays 0.

   ── loop ────────────────────────────────────────────────────────────────
       var loop = SimKit.loop({
         step(dt, t):   advance the model by one fixed dt seconds; t is the
                        sim time before the step
         draw(alpha, t): once a frame; alpha (0 to 1) is how far the picture
                        is into the next step, 0 whenever the loop is paused
         dt: 1/120, speed: 1, maxFrame: 0.1
         until(t):      true when the run is over at sim time t
         onReset():     put the model back to its start
         now, raf, caf: for a suite; now() is in MILLISECONDS, as
                        performance.now() is, and the argument requestAnimationFrame
                        passes is not read
       });
       loop.play(); loop.pause(reason); loop.toggle(); loop.step(n = 1);
       loop.reset(); loop.setSpeed(x); loop.slower(); loop.faster(); loop.destroy();
       loop.time; loop.running; loop.speed; loop.stepCount; loop.dt;
       loop.hiddenNote; loop.speeds;
       var off = loop.on('play' | 'pause' | 'speed' | 'tick' | 'end' | 'reset', fn);
   `time` is stepCount * dt, so it never drifts. `step(n)` pauses, takes n
   steps and draws once. `reset()` pauses too, sets time 0, calls onReset and
   draws. `setSpeed` snaps to the nearest of SimKit.SPEEDS (by ratio) and
   answers the speed the loop now runs at; `speed` is that asked-for speed
   held to 1 while motion.reduced(), and it comes back when the setting does.
   Events: 'pause' carries its reason: 'user', 'hidden', 'end', 'reduced'
   (the OS setting turned on mid-run), 'predict' (a gate opened) or 'error'
   (step or draw threw; the error still reaches the console). 'speed' carries
   the new speed, 'tick' (time, stepsTaken) follows every draw the loop makes
   after stepping, 'end' (time) follows the pause that until() caused. At the
   end play() answers false and starts nothing: reset first.
   THE HIDDEN TAB: a `visibilitychange` to hidden pauses a running loop and
   coming back does NOT resume it. `loop.hiddenNote` ("Paused: this tab was
   hidden.") is what the page announces when it hears that pause.

   ── announcer ───────────────────────────────────────────────────────────
       var live = SimKit.announcer(root);      // root defaults to <body>
       live.announce(text, { assertive, throttleMs: 1500 });  // false if dropped
       live.last(); live.clear(); live.destroy(); live.el
   One `role="status"` `aria-live="polite"` `.sim-sr` element. The same text
   again inside throttleMs is dropped. THE RULE: announce on pause, step,
   preset, reveal and discrete events (sinks, eclipse, balanced). Never per
   frame.

   ── readouts ────────────────────────────────────────────────────────────
       var out = SimKit.readouts(container, [
         { id, label, unit, decimals, format(v), help, value }
       ]);
       out.set(id, number); out.setText(id, 'words'); out.get(id); out.text(id);
       out.setAll({ id: number }); out.values(); out.destroy(); out.el
   A `<dl class="sim-readouts">`, one `<div data-sim-readout="<id>">` a row
   with its `<dt>` and a `<dd data-sim-part="value">`. It is NOT a live
   region: a sim sets these every frame. A number is shown by `format`, else
   to `decimals` places, else rounded to 2; anything that is not a finite
   number shows a dash. `get` gives back what was set, not the text.

   ── predict ─────────────────────────────────────────────────────────────
       var gate = SimKit.predict(el, {
         prompts: [{ id, question, choices: [{ id, label }],
                     answer: id | fn(state), explain: text | fn(state, result) }],
         hide:     [elements]   what would give the answer away
         getState: () => the sim's state, handed to answer() and explain()
         loop:     paused (reason 'predict') when a question is shown
         announcer: says the question, and the answer at the reveal
         onShow(prompt), onReveal(result)
       });
       gate.show(id); gate.next(); gate.choose(choiceId | null); gate.reveal();
       gate.close(); gate.history(); gate.open; gate.revealed; gate.destroy(); gate.el
       gate.addCustom({ question, choices: ['..', '..'], answer: 0, explain }); gate.custom(); gate.removeCustom()
   `show` puts the question up and veils the `hide` targets (class
   `sim-veiled`, `aria-hidden="true"`; what aria-hidden was is put back).
   `choose` records what the TEACHER taps for the class ("Class chose: B",
   or "No choice recorded"); the choice buttons do the same, and a second tap
   takes it back. `reveal` unveils, shows the answer and the explanation and
   returns `{ prompt, chosen, answer, correct }`; correct is null when no
   choice was recorded. `next()` shows the prompt after the last one shown,
   round again from the first. `close` before a reveal records nothing.
   `history()` is in memory only. It is not a student-response tool: no
   student types anything and nothing is stored.
   THE TEACHER'S OWN QUESTION (WS18). Every gate's panel carries "Add a question": a question
   (up to 160 characters), two to four choices (up to 60 each), the ticked right one and an
   optional "why" (up to 240). `addCustom` is the same thing in code: `answer` is the INDEX of
   the right choice (0 is the first), the question and the choices must have text, and what
   it returns is the clean copy, or null when something is out of range (control characters
   are taken out first). One teacher question at a time: a new one replaces the old. It has
   the id `custom`, joins the end of the prompts (so next() reaches it after the built-in
   ones), is veiled, chosen and revealed like any other, and is answered by the ticked choice.
   `custom()` gives a copy of it ({ question, choices, answer, explain }) or null;
   `removeCustom()` takes it away. It lives in memory only and writes nothing to the device.
   It travels in the sim's ?sim= link and prints on the observation sheet (see state and
   observationSheet below). A page's own prompts, onShow and onReveal are not changed, but
   they are called for it too, with prompt.id === 'custom'.

   ── mountStage ──────────────────────────────────────────────────────────
       var m = SimKit.mountStage(appEl, { fullscreenButton, loop, gate, hotkeys, onChange });
       m.stage (Stage.mount's handle); m.keys; m.destroy();
   Needs `_shared/stage.js` loaded first. `f` is fullscreen (Stage's own key).
   With a loop: Space plays or pauses, `.` steps once, `[` and `]` go slower
   and faster, `r` resets. With a gate: `p` asks the next question. `hotkeys`
   adds a sim's own or replaces one of these. A key does nothing while the
   teacher is typing (Stage's guard), with Ctrl, Alt or Meta down, or while
   focus is inside `button, [role=slider], a`: a focused Play button answers
   Space by itself. `appEl` holds the stage, the controls and the readouts,
   so all of them stay on screen in fullscreen.

   ── recorder ────────────────────────────────────────────────────────────
       var rec = SimKit.recorder({ max: 600, minDt: 0 });
       rec.push(t, { angle: 3.2 });   // false when it came sooner than minDt
       rec.data();        // [{ t, vals }], oldest first
       rec.decimate(n);   // at most n of them, the first and the last kept
       rec.clear(); rec.size(); rec.max
   A ring: past `max` the oldest sample goes. A time earlier than the last
   one means the run was reset, and the old samples are dropped. Pure.

   ── table, mountData (WS01) ─────────────────────────────────────────────
       var t = SimKit.table(rec, [            // or an array of rows
         { key: 't', label: 'Time', units: 's', decimals: 2 },   // the first is the x
         { key: 'v', label: 'Velocity', units: 'm/s', decimals: 2 }
       ], { max: 200 });
       t.header;   // ['Time (s)', 'Velocity (m/s)']
       t.rows;     // [[0, 0], [0.5, 1.25], ...] numbers to each column's decimals; null = no value
       t.tsv();    // "Time (s)\tVelocity (m/s)\n0.00\t0.00\n..." the same, as text
   A row is a recorder sample ({ t, vals }: a key is read from vals, else
   from the row) or a plain object. A row whose x is not a finite number is
   dropped; past `max` (200) rows are taken evenly, the first and the last
   kept, as decimate() does. A heading loses any tab or line break. Pure.
       var d = SimKit.mountData(button, {
         tool:  the sim's slug (its Handoffs entry to 038 is looked up by it),
         title: the chart's title when build() names none,
         build: () => ({ source, cols, chartType: 'line' | 'scatter', title, yLabel }),
         gate, loop, announcer, onMessage(text, isError)
       });
       d.update(); d.open(); d.close(); d.table(); d.send(); d.copy(); d.destroy()
   The button opens a small menu under it: "Open in Data Chart Builder"
   (Handoffs.open() with { tsv, columns, chartType, title, yLabel }; 038
   opens in a new tab with the table and the chart; only when the page has
   loaded tool-registry.js and handoffs.js and the tool has an entry; a run
   whose link would pass the entry's maxLink goes with fewer rows, 150, 100,
   75 or 50, taken evenly, and the message says how many) and
   "Copy as table" (navigator.clipboard; when that fails, the table is shown
   selected in a textarea under the button, for Ctrl+C). Both are said
   through the announcer and onMessage. The button reads "Run the sim first"
   and is disabled while the source has fewer than two rows, and is disabled
   while a prediction is up and not yet revealed (nothing veiled leaves the
   page); it follows the loop's events and the gate's panel by itself, and
   d.update() is for a change neither sees. Escape, a press elsewhere or
   focus leaving put the menu away. Built with textContent; nothing stored.

   ── mountWords (WS22) ───────────────────────────────────────────────────
       var w = SimKit.mountWords(button, {
         tool:  the sim's slug (its Handoffs entry to 040 is looked up by it),
         title: the sim's name, which names the list ("<title> words"),
         words: () => ['density', 'mass', ...]   // the word box as the page shows it now;
                // a word may be { term, definition } when the page has its own definition
         announcer, onMessage(text, isError)
       });
       w.send(); w.words(); w.update(); w.destroy()
   One button, no menu: it opens Vocabulary Flashcards (040) in a new tab with
   the word box, each word with its short definition from SimVocab (a word
   with none goes as "term: " and 040 shows it blank). Handoffs.open() does
   the sending, so 040 saves the arrival as a list of its own and the sim
   writes nothing there. Needs tool-registry.js, handoffs.js and sim-vocab.js
   loaded; without the first two, or an entry for the tool, the button is
   hidden. Said through the announcer and onMessage. Nothing stored.

   ── mountPlan (WS19) ────────────────────────────────────────────────────
       var p = SimKit.mountPlan(button, {
         tool:  the sim's slug (its Handoffs entry to 059 is looked up by it),
         title: the sim's name, which names the plan ("From <title>"),
         ivs: [{ id, label, name, units, get() }],  // what a teacher can change: the sliders. label reads inside
                // the question ("the push force"); name is the variable ("Push force", defaults to label);
                // get() is the value as the page shows it now ("10.0")
         dvs: [{ id, label, name, units }],   // what can be measured: the readouts
         fixed: () => ['Surface: smooth']     // optional: more settings, already written, for the controlled list
         // optional on a change: when() offers it only while true (a salt amount needs water); dvs: ['id', ...] or a
         // function returning them lists only the measures that make sense with it. The lists are refreshed whenever
         // the dialog opens or the change is picked; neither given (140), everything is offered.
         announcer, onMessage(text, isError)
       });
       p.open(); p.close(); p.send(ivId, dvId); p.state(ivId, dvId); p.destroy()
   The button opens a small dialog with two selects (what to change, what to measure) and Send. Send opens
   the Experiment Design Planner (059) in a new tab with a new plan: the question "How does <change> affect
   <measure>?", the two variables with their units, and every other change-able setting as a controlled
   variable with its value now ("Mass: 2.0 kg"). No readout and no run travels, only names and settings.
   Handoffs.open() does the sending; 059 saves the arrival as a plan of its own and the sim writes nothing.
   Needs tool-registry.js and handoffs.js loaded; without them, or an entry for the tool, the button is
   hidden. Said through the announcer and onMessage. The dialog is a native <dialog>: Escape closes it
   and focus returns to the button. Built with textContent; nothing stored.

   ── fitCanvas, plot ─────────────────────────────────────────────────────
       var fit = SimKit.fitCanvas(canvas, 900, 600);   // { ctx, w, h, dpr }
   The backing store is the logical size times min(devicePixelRatio, 2) and
   the context is scaled to match, so a sim draws in logical units. Run it
   again after a resize. The CSS size is the page's (`.sim-stage > canvas`).
       var graph = SimKit.plot(canvas, {
         series: [{ key, label, color, dash }],   // at most three; a fourth throws
         xLabel, yLabel, window: seconds, cursor: t,
         w: 900, h: 300, font: 18,
         legendRows: false   // true: the legend one series to a line, for a narrow plot
       });
       graph.draw(rec.decimate(240), { cursor: loop.time }); graph.range(); graph.el
   Lines against time, the newest `window` seconds (or the whole run). The y
   axis runs from 0 to a round top (ChartSvg.niceMax when chart-svg.js is
   loaded), or the same distance either side of 0 once a value is negative.
   Each series has a dash of its own, so colour is never the only signal; a
   series with no `color` is drawn in the canvas's own CSS `color`. The
   canvas is given `role="img"` and a name. It is a line plot and no more.

   ── snapshot ────────────────────────────────────────────────────────────
       SimKit.snapshot.svg(svgEl, { scale: 2, background: '#fff', caption })
       SimKit.snapshot.canvas(canvasEl, opts)
       SimKit.snapshot.stage(stageEl, { width, ...opts })
       SimKit.snapshot.save(source, { filename, caption, announcer })
   Each gives a Promise of a PNG Blob; a 900x600 svg is 1800x1200. `svg`
   copies the computed paint of every node onto a clone (a CSS variable does
   not survive a standalone SVG) and rasterizes it with ChartSvg.toPngBlob:
   there is no second rasterizer here. `stage` puts every <svg> and <canvas>
   inside the stage element where it is on screen (`width` is the logical
   width of the picture when the stage is drawn at another size). A caption
   is a strip under the picture. `save` downloads `<filename>.png` through
   ChartSvg.downloadBlob and announces "Saved <filename>.png". Something a
   prediction has veiled is veiled in the picture too.

   ── state ───────────────────────────────────────────────────────────────
       var link = SimKit.state({
         tool, param: 'sim', schema: 1,
         get():        the setup, as plain numbers, strings and booleans
         validate(v):  REQUIRED to open a link: clamp every field and give
                       back the clean object, or null to refuse
         set(clean):   apply it
         shareButton, title, noun, filename, note, successMessage,
         gate:         the page's SimKit.predict gate (default: the last one made; null: none)
         onMessage(text, isError)
       });
       link.mountShare(button);   // the one share sheet (share.js)
       link.receive();            // opens ?sim= on load; true when applied
       link.receiveFile(file); link.payload(); link.check(p); link.apply(p)
   What travels is `{ schema, values }`. A payload of another schema, one
   with no values, and one validate() refuses are all refused, and the page
   is told through onMessage. Anything in `values` that is not a finite
   number, a string or a boolean never reaches validate(). A SIM WRITES NO
   localStorage: the link and the downloaded file are the persistence.
   THE TEACHER'S QUESTION (WS18) rides in the same `values`, under reserved keys the kit adds
   on the way out and takes off before validate(), so no page's get() or validate() changes:
   `_q` (the question, up to 160), `_q1` to `_q4` (the choices, up to 60 each, in order),
   `_qa` (the right one, 1 to 4) and `_qe` (the why, up to 240). On the way in a link with any
   of them is read as a whole: if one is the wrong type, out of range or missing (a choice
   after a gap, `_qa` past the last choice), the question is left out, the rest of the link
   opens and onMessage says so; otherwise it is handed to gate.addCustom(). A page of the
   old kind, with no gate or no such keys, is unchanged, byte for byte.

   ── observationSheet, mountPrint ────────────────────────────────────────
       var el = SimKit.observationSheet({
         title, learningGoal,
         setup:   [{ label, value }]      how the sim was set
         picture: an <svg> or a <canvas>  the stage as it is now
         pictureAlt,
         prompts: ['My prediction', 'What happened', 'Why'] by default;
                  each a string or { label, lines } (2 ruled lines unless told)
         tables:  [{ caption, cols: [..], rows: n blank rows | [[..]] }]
         lines:   n more ruled lines, under "Notes"
         vocab:   [words] for the word box
         custom:  { question, choices: [..], answer? }   the teacher's own question (WS18): printed as
                  "Teacher's question: ...", the choices lettered A to D, "(circle one)" and 2 ruled lines;
                  the answer and the why are never printed. mountPrint adds it by itself.
       });
   A name and date line come first. The picture is ready the moment the
   sheet is in the page, because Ctrl+P does not wait: an <svg> goes in as a
   copy with its paint written on each node and its ids renamed, a <canvas>
   as an <img> of its pixels.
       var p = SimKit.mountPrint(printBtn, previewBtn, build, { gate });
       p.render(); p.print(); p.preview(); p.destroy(); p.area
   `build()` returns the sheet (call observationSheet in it). The page is
   set to letter, portrait, half-inch margins; Print builds the sheet into
   `#printArea` and prints; Preview builds it and opens PrintKit.preview;
   and `beforeprint` builds it for a Ctrl+P that pressed neither. The page
   needs `<div id="printArea" class="pk-paper">` as a direct child of <body>. `gate` (default: the last
   SimKit.predict gate made; null: none) is where the teacher's question is read from: when it holds one
   and the sheet `build()` gave has none, mountPrint puts it in after the prompts.

   ── the page ────────────────────────────────────────────────────────────
       .app-header (base.css)
       .toolbar.sim-toolbar    presets, Play, Step, speed, Reset, Predict,
                               Snapshot, Share, Fullscreen, Preview, Print
       #simApp.sim-app         what goes fullscreen
         .sim-stage.paper-sheet   one 900x600 <svg viewBox> or canvas;
                                  role="group" on an svg that holds a handle;
                                  stage text at least 18 logical px; a
                                  `.sim-note` in the corner for "not to scale"
         .sim-side                .sim-controls, .sim-readouts, .sim-predict
       #printArea.pk-paper     a direct child of <body>
   What the kit leaves to the page, each a line or two in the fixture: the
   Play button's label (loop.on('play' / 'pause')), a speed readout
   (loop.on('speed')), announcing loop.hiddenNote on a 'hidden' pause, and
   opening paused: a page that would start by itself must not when
   motion.reduced().

   The kit holds NO model (no orbit, wave, circuit or particle), no storage
   key, no network call and no library. Styles are `_shared/sim-kit.css`.

   Plain global script; see state-link.js for why not an ES module. */
(function (global) {
  'use strict';

  var doc = global.document;
  var EPS = 1e-9;

  /* ── pure numbers ────────────────────────────────────────────────── */

  function clamp(v, lo, hi) {
    if (typeof lo === 'number' && !isNaN(lo) && v < lo) return lo;
    if (typeof hi === 'number' && !isNaN(hi) && v > hi) return hi;
    return v;
  }

  /* Digits after the decimal point in the way JavaScript prints n. */
  function decimals(n) {
    var s = String(n);
    var e = s.indexOf('e-');
    if (e >= 0) {
      var mant = s.slice(0, e);
      var md = mant.indexOf('.');
      return Number(s.slice(e + 2)) + (md >= 0 ? mant.length - md - 1 : 0);
    }
    var d = s.indexOf('.');
    return d < 0 ? 0 : s.length - d - 1;
  }

  /* v printed to d places and read back: the float noise goes, the value stays. */
  function tidy(v, d) {
    if (!isFinite(v)) return v;
    return Number(v.toFixed(Math.max(0, Math.min(12, d))));
  }

  function roundTo(v, step) {
    if (!(step > 0) || !isFinite(step) || !isFinite(v)) return v;
    return tidy(Math.round(v / step) * step, decimals(step));
  }

  function snapTo(v, step, origin) {
    var o = Number(origin) || 0;
    if (!(step > 0) || !isFinite(step) || !isFinite(v)) return v;
    return tidy(o + Math.round((v - o) / step) * step, Math.max(decimals(step), decimals(o)));
  }

  /* The value a key gives. null means "not a key that moves a value", so the
     caller knows to leave the event alone. */
  function nudge(value, key, shift, o) {
    o = o || {};
    var step = o.step > 0 ? o.step : 1;
    var big = o.big > 0 ? o.big : step * 10;
    var hasMin = typeof o.min === 'number' && isFinite(o.min);
    var hasMax = typeof o.max === 'number' && isFinite(o.max);
    var by = shift ? big : step;
    var next;
    if (key === 'ArrowRight' || key === 'ArrowUp') next = value + by;
    else if (key === 'ArrowLeft' || key === 'ArrowDown') next = value - by;
    else if (key === 'PageUp') next = value + big;
    else if (key === 'PageDown') next = value - big;
    else if (key === 'Home') next = hasMin ? o.min : value;
    else if (key === 'End') next = hasMax ? o.max : value;
    else return null;
    next = tidy(next, Math.max(decimals(value), decimals(step), decimals(big)));
    return clamp(next, hasMin ? o.min : undefined, hasMax ? o.max : undefined);
  }

  /* ── fixedStepper: the pure core of the loop ─────────────────────── */

  function fixedStepper(o) {
    o = o || {};
    var dt = o.dt > 0 ? o.dt : 1 / 120;
    var maxFrame = o.maxFrame > 0 ? o.maxFrame : 0.1;
    var acc = 0;
    return {
      dt: dt,
      maxFrame: maxFrame,
      advance: function (wallSec, speed) {
        var wall = Number(wallSec);
        if (!(wall > 0)) wall = 0;
        if (wall > maxFrame) wall = maxFrame;
        var sp = speed === undefined || speed === null ? 1 : Number(speed);
        if (!(sp > 0)) sp = 0;
        acc += wall * sp;
        var steps = Math.floor(acc / dt + EPS);
        acc -= steps * dt;
        if (acc < dt * EPS) acc = 0;
        return { steps: steps, alpha: acc / dt };
      },
      pending: function () { return acc; },
      reset: function () { acc = 0; }
    };
  }

  /* ── motion ──────────────────────────────────────────────────────── */

  var motion = (function () {
    var QUERY = '(prefers-reduced-motion: reduce)';
    var forced = null;
    var listeners = [];
    var mq = null;
    var wired = false;
    var known = null;         // what the listeners were last told
    var asked = false;        // a tell() is already waiting its turn

    function query() {
      if (mq === null) {
        try { mq = global.matchMedia ? global.matchMedia(QUERY) : false; }
        catch (e) { mq = false; }
      }
      return mq;
    }
    function read() {
      if (forced !== null) return forced;
      var m = query();
      return !!(m && m.matches);
    }
    /* Tell the listeners, once for each change however it was found out. */
    function tell() {
      var now = read();
      if (now === known) return;
      known = now;
      listeners.slice().forEach(function (fn) { fn(now); });
    }
    function later(fn) {
      if (typeof global.queueMicrotask === 'function') global.queueMicrotask(fn);
      else if (typeof global.Promise === 'function') global.Promise.resolve().then(fn);
      else global.setTimeout(fn, 0);
    }
    /* CHROMIUM DROPS THE CHANGE EVENT WHEN `matches` IS READ FIRST: the read
       brings the list up to date, and the frame that would have sent the
       event then finds nothing changed (measured: 0 of 10 heard after a read,
       10 of 10 without). A running loop reads this every frame, so the event
       alone would never pause a run. So a read that finds a value the
       listeners were not told says so itself, after the caller has finished. */
    function reduced() {
      var now = read();
      if (wired && now !== known && !asked) {
        asked = true;
        later(function () { asked = false; tell(); });
      }
      return now;
    }
    function wire() {
      if (wired) return;
      wired = true;
      known = read();
      var m = query();
      if (!m) return;
      if (m.addEventListener) m.addEventListener('change', tell);
      else if (m.addListener) m.addListener(tell);
    }
    function onChange(fn) {
      if (typeof fn !== 'function') return function () {};
      wire();
      listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    }
    /* Suites only. true or false pins the answer; null goes back to the media query. */
    function force(v) {
      forced = v === null || v === undefined ? null : !!v;
      if (wired) tell();
    }
    return { reduced: reduced, onChange: onChange, _force: force };
  })();

  /* ── small DOM helpers ───────────────────────────────────────────── */

  var uidCount = 0;
  function uid(stem) {
    uidCount += 1;
    return 'sim-' + uidCount + '-' + String(stem).replace(/[^\w-]+/g, '-');
  }
  function make(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function addClass(el, cls) {
    if (el.classList) el.classList.add(cls);
  }
  function removeClass(el, cls) {
    if (el.classList) el.classList.remove(cls);
  }

  /* ── drag ────────────────────────────────────────────────────────── */

  var DRAG_KEYS_ID = 'sim-drag-keys';
  var DRAG_KEYS_TEXT = 'Use the arrow keys to move it. Hold Shift for bigger steps. Home and End go to the left and right edges.';

  /* One hidden sentence for every two-axis handle on the page to point at. */
  function dragKeysNote() {
    var n = doc.getElementById(DRAG_KEYS_ID);
    if (!n) {
      n = make('span', 'sim-sr', DRAG_KEYS_TEXT);
      n.id = DRAG_KEYS_ID;
      n.hidden = true;
      (doc.body || doc.documentElement).appendChild(n);
    }
    return n;
  }

  function readBounds(b) {
    var v = typeof b === 'function' ? b() : b;
    return v || {};
  }

  /* A raw point, held to the axis, the snap and the bounds, in that order:
     the bounds win, so a snap can never push a handle out of its box. */
  function constrain(x, y, start, o) {
    if (o.axis === 'x') y = start.y;
    if (o.axis === 'y') x = start.x;
    var s = o.snap;
    if (typeof s === 'number') s = { x: s, y: s };
    if (s) {
      if (s.x > 0 && o.axis !== 'y') x = snapTo(x, s.x, s.originX);
      if (s.y > 0 && o.axis !== 'x') y = snapTo(y, s.y, s.originY);
    }
    var b = readBounds(o.bounds);
    if (o.axis !== 'y') x = clamp(x, b.minX, b.maxX);
    if (o.axis !== 'x') y = clamp(y, b.minY, b.maxY);
    return { x: x, y: y, dx: x - start.x, dy: y - start.y };
  }

  function drag(el, opts) {
    var o = opts || {};
    var svg = el.ownerSVGElement || (String(el.tagName).toLowerCase() === 'svg' ? el : null);
    var coords = o.coords || (svg ? 'svg' : 'element');
    var stepSmall = o.keyboardStep > 0 ? o.keyboardStep : 10;
    var stepBig = o.keyboardBig > 0 ? o.keyboardBig : stepSmall * 5;
    var last = null;          // where the kit last put the handle
    var active = null;        // { id, start, grabX, grabY } while a pointer holds it
    var dead = false;

    /* A pointer event's place in the chosen space. */
    function toSpace(ev) {
      var x = ev.clientX, y = ev.clientY;
      if (coords === 'svg' && svg && svg.getScreenCTM) {
        var m = svg.getScreenCTM();
        var inv = m && m.inverse ? m.inverse() : null;
        if (inv) return { x: inv.a * x + inv.c * y + inv.e, y: inv.b * x + inv.d * y + inv.f };
      }
      if (coords === 'element') {
        var frame = o.frame || el;
        var r = frame.getBoundingClientRect();
        var px = x - r.left, py = y - r.top;
        if (o.logical && r.width > 0 && r.height > 0) {
          px *= o.logical.w / r.width;
          py *= o.logical.h / r.height;
        }
        return { x: px, y: py };
      }
      return { x: x, y: y };
    }

    function where(fallback) {
      var p = typeof o.position === 'function' ? o.position() : null;
      if (p && isFinite(p.x) && isFinite(p.y)) return { x: Number(p.x), y: Number(p.y) };
      if (last) return { x: last.x, y: last.y };
      if (fallback) return fallback;
      var b = readBounds(o.bounds);
      return { x: isFinite(b.minX) ? b.minX : 0, y: isFinite(b.minY) ? b.minY : 0 };
    }

    function aria(p) {
      if (o.axis === 'x' || o.axis === 'y') {
        var b = readBounds(o.bounds);
        var lo = o.axis === 'x' ? b.minX : b.minY;
        var hi = o.axis === 'x' ? b.maxX : b.maxY;
        if (isFinite(lo)) el.setAttribute('aria-valuemin', String(lo));
        if (isFinite(hi)) el.setAttribute('aria-valuemax', String(hi));
        el.setAttribute('aria-valuenow', String(tidy(o.axis === 'x' ? p.x : p.y, 3)));
      }
      if (typeof o.valueText === 'function') {
        var t = o.valueText(p);
        if (t !== undefined && t !== null) setValueText(t);
      }
    }
    function setValueText(s) {
      if (o.axis === 'x' || o.axis === 'y') el.setAttribute('aria-valuetext', String(s));
      else el.setAttribute('aria-label', (o.label ? o.label + ': ' : '') + String(s));
    }

    function place(p) { last = { x: p.x, y: p.y }; aria(p); }

    function onDown(ev) {
      if (dead || active) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      var pt = toSpace(ev);
      var start = where(pt);
      active = { id: ev.pointerId, start: start, grabX: pt.x - start.x, grabY: pt.y - start.y };
      try { if (el.setPointerCapture) el.setPointerCapture(ev.pointerId); } catch (e) { /* a synthetic pointer has nothing to capture */ }
      addClass(el, 'sim-dragging');
      doc.addEventListener('keydown', onDocKey, true);
      if (ev.preventDefault) ev.preventDefault();
      if (el.focus) { try { el.focus({ preventScroll: true }); } catch (e2) { el.focus(); } }
      var p = { x: start.x, y: start.y, dx: 0, dy: 0 };
      if (o.onStart) o.onStart(p, ev);
    }
    function onMove(ev) {
      if (!active || ev.pointerId !== active.id) return;
      var pt = toSpace(ev);
      var p = constrain(pt.x - active.grabX, pt.y - active.grabY, active.start, o);
      place(p);
      if (o.onMove) o.onMove(p, ev);
    }
    function release() {
      var a = active;
      active = null;
      removeClass(el, 'sim-dragging');
      doc.removeEventListener('keydown', onDocKey, true);
      try { if (a && el.releasePointerCapture) el.releasePointerCapture(a.id); } catch (e) { /* already released */ }
      return a;
    }
    function onUp(ev) {
      if (!active || ev.pointerId !== active.id) return;
      var pt = toSpace(ev);
      var a = active;
      var p = constrain(pt.x - a.grabX, pt.y - a.grabY, a.start, o);
      release();
      place(p);
      if (o.onEnd) o.onEnd(p, ev);
    }
    function cancel(ev) {
      if (!active) return;
      var a = release();
      var p = { x: a.start.x, y: a.start.y, dx: 0, dy: 0 };
      place(p);
      if (o.onMove) o.onMove(p, ev || null);
      if (o.onCancel) o.onCancel(p);
    }
    function onPointerCancel(ev) {
      if (active && ev.pointerId === active.id) cancel(ev);
    }
    function onDocKey(ev) {
      if (ev.key === 'Escape' && active) {
        ev.preventDefault();
        ev.stopPropagation();
        cancel(ev);
      }
    }

    function onKey(ev) {
      if (dead || active) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var k = ev.key;
      var b = readBounds(o.bounds);
      var start = where();
      var x = start.x, y = start.y;
      var nx = { step: stepSmall, big: stepBig, min: b.minX, max: b.maxX };
      var ny = { step: stepSmall, big: stepBig, min: b.minY, max: b.maxY };
      var freeX = o.axis !== 'y', freeY = o.axis !== 'x';
      var moved = null;
      if (k === 'ArrowRight' || k === 'ArrowLeft') {
        if (freeX) moved = x = nudge(x, k, ev.shiftKey, nx);
      } else if (k === 'ArrowUp' || k === 'ArrowDown') {
        /* Down the screen is +y, so the arrow is turned round for nudge(); on
           an x-only handle Up and Down are the slider's Right and Left. */
        if (freeY) moved = y = nudge(y, k === 'ArrowDown' ? 'ArrowUp' : 'ArrowDown', ev.shiftKey, ny);
        else moved = x = nudge(x, k, ev.shiftKey, nx);
      } else if (k === 'PageUp' || k === 'PageDown') {
        if (freeY) moved = y = nudge(y, k === 'PageDown' ? 'PageUp' : 'PageDown', false, ny);
        else moved = x = nudge(x, k, false, nx);
      } else if (k === 'Home' || k === 'End') {
        if (freeX) moved = x = nudge(x, k, false, nx);
        else moved = y = nudge(y, k, false, ny);
      }
      if (moved === null) return;
      ev.preventDefault();
      var p = constrain(x, y, start, o);
      place(p);
      if (o.onNudge) o.onNudge(p.dx, p.dy, ev, p);
      else if (o.onMove) o.onMove(p, ev);
    }

    /* what the handle is, to a keyboard and to a screen reader */
    el.style.touchAction = 'none';
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    addClass(el, 'sim-drag');
    if (o.axis === 'x' || o.axis === 'y') {
      el.setAttribute('role', 'slider');
      el.setAttribute('aria-orientation', o.axis === 'x' ? 'horizontal' : 'vertical');
      if (o.label && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) el.setAttribute('aria-label', o.label);
    } else {
      el.setAttribute('role', 'button');
      el.setAttribute('aria-roledescription', 'draggable');
      if (o.label && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) el.setAttribute('aria-label', o.label);
      el.setAttribute('aria-describedby', dragKeysNote().id);
    }
    var first = where();
    aria({ x: first.x, y: first.y, dx: 0, dy: 0 });

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onPointerCancel);
    el.addEventListener('keydown', onKey);

    var api = {
      cancel: function () { cancel(null); },
      setValueText: setValueText,
      /* The sim moved the handle itself (a slider, a preset): say where. */
      setPosition: function (p) {
        if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
        place({ x: Number(p.x), y: Number(p.y), dx: 0, dy: 0 });
      },
      destroy: function () {
        if (dead) return;
        if (active) release();
        dead = true;
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onPointerCancel);
        el.removeEventListener('keydown', onKey);
        removeClass(el, 'sim-drag');
      }
    };
    Object.defineProperty(api, 'dragging', { enumerable: true, get: function () { return !!active; } });
    return api;
  }

  /* ── controls ────────────────────────────────────────────────────── */

  function defaultFormat(spec) {
    var d = Math.min(6, decimals(spec.step > 0 ? spec.step : 1));
    return function (v) { return Number(v).toFixed(d); };
  }

  function controls(container, specs, opts) {
    var options = opts || {};
    var root = options.legend ? make('fieldset', 'sim-controls') : make('div', 'sim-controls');
    if (options.legend) root.appendChild(make('legend', 'sim-legend', options.legend));
    var items = {};           // id -> { spec, wrap, get, set, enable, why }
    var order = [];
    var listeners = [];
    var cleanup = [];
    var dead = false;

    function listen(node, type, fn) {
      node.addEventListener(type, fn);
      cleanup.push(function () { node.removeEventListener(type, fn); });
    }
    function values() {
      var out = {};
      order.forEach(function (id) { if (items[id].hasValue) out[id] = items[id].get(); });
      return out;
    }
    function changed(id, silent) {
      if (silent) return;
      var it = items[id];
      var v = it.get();
      if (typeof it.spec.onInput === 'function') it.spec.onInput(v);
      var all = values();
      listeners.slice().forEach(function (fn) { fn(id, v, all); });
    }
    function register(spec, it) {
      if (spec.id === undefined || spec.id === null || spec.id === '') throw new Error('SimKit.controls: a ' + spec.type + ' needs an id');
      var id = String(spec.id);
      if (items[id]) throw new Error('SimKit.controls: two controls share the id "' + id + '"');
      it.spec = spec;
      it.wrap.setAttribute('data-sim-control', id);
      items[id] = it;
      order.push(id);
    }
    /* The hint under a control, and the line that says why it is disabled:
       both are what aria-describedby points at. */
    function describe(it, target, spec) {
      var ids = [];
      if (spec.hint) {
        var hint = make('p', 'sim-hint', spec.hint);
        hint.id = uid(spec.id + '-hint');
        it.wrap.appendChild(hint);
        ids.push(hint.id);
      }
      var why = make('p', 'sim-why');
      why.id = uid(spec.id + '-why');
      why.hidden = true;
      it.wrap.appendChild(why);
      it.why = function (text) {
        why.textContent = text || '';
        why.hidden = !text;
        var list = ids.concat(text ? [why.id] : []);
        if (list.length) target.setAttribute('aria-describedby', list.join(' '));
        else target.removeAttribute('aria-describedby');
      };
      it.why('');
    }
    function numberSpec(spec) {
      var min = Number(spec.min), max = Number(spec.max);
      if (!isFinite(min)) min = 0;
      if (!isFinite(max)) max = 100;
      var step = spec.step > 0 ? Number(spec.step) : 1;
      return {
        min: min, max: max, step: step,
        fit: function (v) {
          var n = Number(v);
          if (!isFinite(n)) n = min;
          return clamp(snapTo(n, step, min), min, max);
        },
        text: function (v) {
          var f = typeof spec.format === 'function' ? spec.format : defaultFormat(spec);
          return String(f(v)) + (spec.unit ? ' ' + spec.unit : '');
        }
      };
    }

    function buildSlider(spec) {
      var n = numberSpec(spec);
      var wrap = make('div', 'sim-control sim-slider');
      var head = make('div', 'sim-control-head');
      var input = make('input', 'sim-range');
      input.type = 'range';
      input.id = uid(spec.id);
      input.setAttribute('data-sim-part', 'input');
      input.min = String(n.min); input.max = String(n.max); input.step = String(n.step);
      var label = make('label', 'sim-label', spec.label);
      label.htmlFor = input.id;
      /* aria-valuetext already speaks the value; a live <output> would say it twice. */
      var out = make('output', 'sim-value');
      out.htmlFor = input.id;
      out.setAttribute('aria-live', 'off');
      out.setAttribute('data-sim-part', 'output');
      head.appendChild(label); head.appendChild(out);
      wrap.appendChild(head); wrap.appendChild(input);
      if (spec.ticks && spec.ticks.length) {
        var list = make('datalist');
        list.id = uid(spec.id + '-ticks');
        spec.ticks.forEach(function (t) {
          var opt = make('option');
          opt.value = String(t);
          list.appendChild(opt);
        });
        input.setAttribute('list', list.id);
        wrap.appendChild(list);
      }
      var value = n.fit(spec.value === undefined ? n.min : spec.value);
      function show() {
        input.value = String(value);
        var t = n.text(value);
        out.textContent = t;
        input.setAttribute('aria-valuetext', t);
      }
      var it = {
        wrap: wrap, hasValue: true,
        get: function () { return value; },
        set: function (v) { value = n.fit(v); show(); },
        enable: function (on) { input.disabled = !on; }
      };
      register(spec, it);
      describe(it, input, spec);
      show();
      listen(input, 'input', function () { value = n.fit(input.value); show(); changed(String(spec.id)); });
      return wrap;
    }

    function buildStepper(spec) {
      var n = numberSpec(spec);
      var wrap = make('div', 'sim-control sim-stepper');
      wrap.setAttribute('role', 'group');
      var label = make('span', 'sim-label', spec.label);
      label.id = uid(spec.id + '-label');
      wrap.setAttribute('aria-labelledby', label.id);
      var row = make('div', 'sim-stepper-row');
      var minus = make('button', 'sim-btn sim-step-btn', '−');
      minus.type = 'button';
      minus.setAttribute('aria-label', 'Decrease ' + spec.label);
      minus.setAttribute('data-sim-part', 'minus');
      var plus = make('button', 'sim-btn sim-step-btn', '+');
      plus.type = 'button';
      plus.setAttribute('aria-label', 'Increase ' + spec.label);
      plus.setAttribute('data-sim-part', 'plus');
      var out = make('output', 'sim-value');
      out.setAttribute('data-sim-part', 'output');
      row.appendChild(minus); row.appendChild(out); row.appendChild(plus);
      wrap.appendChild(label); wrap.appendChild(row);
      var value = n.fit(spec.value === undefined ? n.min : spec.value);
      var enabled = true;
      function show() {
        out.textContent = n.text(value);
        minus.disabled = !enabled || value <= n.min;
        plus.disabled = !enabled || value >= n.max;
      }
      var it = {
        wrap: wrap, hasValue: true,
        get: function () { return value; },
        set: function (v) { value = n.fit(v); show(); },
        enable: function (on) { enabled = !!on; show(); }
      };
      register(spec, it);
      describe(it, wrap, spec);
      show();
      function by(sign) {
        var next = n.fit(value + sign * n.step);
        if (next === value) return;
        value = next; show(); changed(String(spec.id));
      }
      listen(minus, 'click', function () { by(-1); });
      listen(plus, 'click', function () { by(1); });
      return wrap;
    }

    function buildToggle(spec) {
      var wrap = make('div', 'sim-control sim-toggle');
      var label = make('label', 'sim-toggle-label');
      var input = make('input', 'sim-check');
      input.type = 'checkbox';
      input.setAttribute('data-sim-part', 'input');
      label.appendChild(input);
      label.appendChild(make('span', 'sim-label', spec.label));
      wrap.appendChild(label);
      input.checked = !!spec.value;
      var it = {
        wrap: wrap, hasValue: true,
        get: function () { return !!input.checked; },
        set: function (v) { input.checked = !!v; },
        enable: function (on) { input.disabled = !on; }
      };
      register(spec, it);
      describe(it, input, spec);
      listen(input, 'change', function () { changed(String(spec.id)); });
      return wrap;
    }

    function buildChoice(spec) {
      var wrap = make('fieldset', 'sim-control sim-choice');
      wrap.appendChild(make('legend', 'sim-label', spec.label));
      var name = uid(spec.id);
      var radios = [];
      var list = spec.options || [];
      list.forEach(function (opt) {
        var label = make('label', 'sim-choice-option');
        var input = make('input', 'sim-radio');
        input.type = 'radio';
        input.name = name;
        input.value = String(opt.value);
        input.setAttribute('data-sim-part', 'option');
        label.appendChild(input);
        label.appendChild(make('span', '', opt.label === undefined ? opt.value : opt.label));
        wrap.appendChild(label);
        radios.push({ input: input, value: opt.value });
        listen(input, 'change', function () { if (input.checked) changed(String(spec.id)); });
      });
      function pick(v) {
        var hit = false;
        radios.forEach(function (r) {
          r.input.checked = !hit && String(r.value) === String(v);
          if (r.input.checked) hit = true;
        });
        return hit;
      }
      if (!pick(spec.value) && radios.length) radios[0].input.checked = true;
      var it = {
        wrap: wrap, hasValue: true,
        get: function () {
          for (var i = 0; i < radios.length; i++) if (radios[i].input.checked) return radios[i].value;
          return undefined;
        },
        /* A value that is not one of the options changes nothing. */
        set: function (v) {
          var keep = it.get();
          if (!pick(v)) pick(keep);
        },
        enable: function (on) { radios.forEach(function (r) { r.input.disabled = !on; }); }
      };
      register(spec, it);
      describe(it, wrap, spec);
      return wrap;
    }

    function buildButton(spec) {
      var wrap = make('div', 'sim-control sim-button');
      var btn = make('button', 'sim-btn', spec.label);
      btn.type = 'button';
      btn.setAttribute('data-sim-part', 'button');
      wrap.appendChild(btn);
      var it = {
        wrap: wrap, hasValue: false,
        get: function () { return undefined; },
        set: function () {},
        enable: function (on) { btn.disabled = !on; }
      };
      register(spec, it);
      describe(it, btn, spec);
      listen(btn, 'click', function (ev) { if (typeof spec.onClick === 'function') spec.onClick(ev); });
      return wrap;
    }

    function build(list, into) {
      (list || []).forEach(function (spec) {
        if (!spec) return;
        if (spec.type === 'group') {
          var set = make('fieldset', 'sim-group');
          set.appendChild(make('legend', 'sim-legend', spec.legend || spec.label || ''));
          build(spec.controls, set);
          into.appendChild(set);
        } else if (spec.type === 'slider') into.appendChild(buildSlider(spec));
        else if (spec.type === 'stepper') into.appendChild(buildStepper(spec));
        else if (spec.type === 'toggle') into.appendChild(buildToggle(spec));
        else if (spec.type === 'choice') into.appendChild(buildChoice(spec));
        else if (spec.type === 'button') into.appendChild(buildButton(spec));
        else throw new Error('SimKit.controls: unknown control type "' + spec.type + '"');
      });
    }

    build(specs, root);
    if (container) container.appendChild(root);

    function need(id) {
      var it = items[String(id)];
      if (!it) throw new Error('SimKit.controls: no control "' + id + '"');
      return it;
    }

    return {
      el: root,
      get: function (id) { return need(id).get(); },
      set: function (id, v, o) {
        var it = need(id);
        if (!it.hasValue) return;
        var before = it.get();
        it.set(v);
        if (it.get() !== before) changed(String(id), o && o.silent);
      },
      values: values,
      setValues: function (obj, o) {
        var self = this;
        Object.keys(obj || {}).forEach(function (id) { if (items[id]) self.set(id, obj[id], o); });
      },
      /* disable(id | [ids], true, 'why') greys a control and says why under it;
         disable(id, false) gives it back. */
      disable: function (ids, off, why) {
        var on = off === false;
        (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
          var it = need(id);
          it.enable(on);
          it.why(on ? '' : (why || ''));
          if (on) removeClass(it.wrap, 'sim-disabled'); else addClass(it.wrap, 'sim-disabled');
        });
      },
      control: function (id) { return need(id).wrap; },
      onChange: function (fn) {
        if (typeof fn !== 'function') return function () {};
        listeners.push(fn);
        return function () {
          var i = listeners.indexOf(fn);
          if (i >= 0) listeners.splice(i, 1);
        };
      },
      destroy: function () {
        if (dead) return;
        dead = true;
        cleanup.forEach(function (off) { off(); });
        cleanup = []; listeners = [];
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  /* ── a small event list, for loop and predict ────────────────────── */

  function emitter() {
    var map = {};
    return {
      on: function (type, fn) {
        if (typeof fn !== 'function') return function () {};
        (map[type] = map[type] || []).push(fn);
        return function () {
          var list = map[type] || [];
          var i = list.indexOf(fn);
          if (i >= 0) list.splice(i, 1);
        };
      },
      emit: function (type, a, b) {
        (map[type] || []).slice().forEach(function (fn) { fn(a, b); });
      },
      clear: function () { map = {}; }
    };
  }

  /* ── loop ────────────────────────────────────────────────────────── */

  var SPEEDS = [0.25, 0.5, 1, 2, 4];
  var HIDDEN_NOTE = 'Paused: this tab was hidden.';

  /* The allowed speed nearest x, by ratio: 3 is nearer 4 than 2, 0.3 is 0.25. */
  function nearestSpeed(x) {
    var n = Number(x);
    if (!(n > 0) || !isFinite(n)) return 1;
    var best = SPEEDS[0], gap = Infinity;
    SPEEDS.forEach(function (s) {
      var g = Math.abs(Math.log(n / s));
      if (g < gap - EPS) { gap = g; best = s; }
    });
    return best;
  }

  function loop(opts) {
    var o = opts || {};
    var stepper = fixedStepper({ dt: o.dt, maxFrame: o.maxFrame });
    var dt = stepper.dt;
    var now = typeof o.now === 'function' ? o.now : function () {
      return global.performance && global.performance.now ? global.performance.now() : Date.now();
    };
    var raf = typeof o.raf === 'function' ? o.raf
      : (global.requestAnimationFrame ? function (fn) { return global.requestAnimationFrame(fn); }
        : function (fn) { return global.setTimeout(fn, 16); });
    var caf = typeof o.caf === 'function' ? o.caf
      : (typeof o.raf === 'function' ? null
        : (global.cancelAnimationFrame ? function (h) { global.cancelAnimationFrame(h); }
          : function (h) { global.clearTimeout(h); }));
    var ev = emitter();
    var running = false;
    var dead = false;
    var stepCount = 0;
    var wanted = nearestSpeed(o.speed === undefined || o.speed === null ? 1 : o.speed);
    var last = 0;             // now() at the frame before this one
    var ticket = 0;           // a frame asked for before a pause finds its ticket stale
    var handle = null;

    function time() { return stepCount * dt; }
    /* What the loop runs at: what was asked for, held to 1x under reduced motion. */
    function speed() { return motion.reduced() ? Math.min(wanted, 1) : wanted; }
    var told = speed();
    function tellSpeed() {
      var s = speed();
      if (s !== told) { told = s; ev.emit('speed', s); }
    }
    function atEnd() { return typeof o.until === 'function' && !!o.until(time()); }
    function draw(alpha) { if (typeof o.draw === 'function') o.draw(alpha, time()); }
    /* Up to n steps of the model, stopping where until() says the run is over. */
    function advance(n) {
      var done = 0;
      for (var i = 0; i < n; i++) {
        if (atEnd()) break;
        if (typeof o.step === 'function') o.step(dt, time());
        stepCount += 1;
        done += 1;
      }
      return done;
    }
    function schedule() {
      var mine = ++ticket;
      handle = raf(function () { if (mine === ticket && running) frame(); });
    }
    function halt() {
      running = false;
      ticket += 1;
      if (handle !== null && caf) { try { caf(handle); } catch (e) { /* nothing to cancel */ } }
      handle = null;
    }
    function frame() {
      var t = now();
      var r = stepper.advance((t - last) / 1000, speed());
      last = t;
      var fine = false;
      try {
        var done = advance(r.steps);
        var ended = atEnd();
        draw(ended ? 0 : r.alpha);
        ev.emit('tick', time(), done);
        fine = true;
      } finally {
        /* A model that throws must not leave a loop that says it is running and is not. */
        if (!fine && running) { halt(); ev.emit('pause', 'error'); }
      }
      if (!running) return;   // a tick listener paused it
      if (ended) { halt(); ev.emit('pause', 'end'); ev.emit('end', time()); }
      else schedule();
    }

    function play() {
      if (dead || running) return running;
      if (atEnd()) return false;
      running = true;
      stepper.reset();
      last = now();
      ev.emit('play');
      schedule();
      return true;
    }
    /* The part of a step the last frame had drawn ahead is dropped, and the
       picture is drawn again where the model is, so it agrees with the readouts. */
    function pause(reason) {
      if (!running) return false;
      halt();
      stepper.reset();
      draw(0);
      ev.emit('pause', reason || 'user');
      return true;
    }
    function toggle() { return running ? (pause('user'), false) : play(); }
    function stepBy(n) {
      if (dead) return 0;
      pause('user');
      var count = n === undefined || n === null ? 1 : Math.floor(Number(n));
      if (!(count >= 1)) count = 1;
      var done = advance(count);
      draw(0);
      ev.emit('tick', time(), done);
      if (done && atEnd()) ev.emit('end', time());
      return done;
    }
    function reset() {
      if (dead) return;
      pause('user');
      stepCount = 0;
      stepper.reset();
      if (typeof o.onReset === 'function') o.onReset();
      draw(0);
      ev.emit('reset');
    }
    function setSpeed(x) {
      wanted = nearestSpeed(x);
      tellSpeed();
      return speed();
    }
    function shift(by) {
      var i = SPEEDS.indexOf(speed()) + by;
      return setSpeed(SPEEDS[clamp(i, 0, SPEEDS.length - 1)]);
    }

    /* A hidden tab pauses the sim, and coming back does not start it: a teacher
       who went to the slides must not return to a sim that ran without them. */
    function onVisibility() {
      if (doc.hidden && running) pause('hidden');
    }
    if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', onVisibility);
    var offMotion = motion.onChange(function (reduced) {
      tellSpeed();
      if (reduced && running) pause('reduced');
    });

    var api = {
      dt: dt,
      speeds: SPEEDS.slice(),
      hiddenNote: HIDDEN_NOTE,
      play: play,
      pause: pause,
      toggle: toggle,
      step: stepBy,
      reset: reset,
      setSpeed: setSpeed,
      slower: function () { return shift(-1); },
      faster: function () { return shift(1); },
      on: ev.on,
      destroy: function () {
        if (dead) return;
        dead = true;
        halt();
        if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', onVisibility);
        offMotion();
        ev.clear();
      }
    };
    Object.defineProperty(api, 'time', { enumerable: true, get: time });
    Object.defineProperty(api, 'running', { enumerable: true, get: function () { return running; } });
    Object.defineProperty(api, 'speed', { enumerable: true, get: speed });
    Object.defineProperty(api, 'stepCount', { enumerable: true, get: function () { return stepCount; } });
    return api;
  }

  /* ── announcer: the one live region ──────────────────────────────── */

  function announcer(root, opts) {
    var o = opts || {};
    var clock = typeof o.now === 'function' ? o.now : function () { return Date.now(); };
    var el = make('div', 'sim-sr');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    (root || doc.body || doc.documentElement).appendChild(el);
    var lastText = '';
    var lastAt = -Infinity;
    return {
      el: el,
      /* true when it was said, false when it was dropped as a repeat. */
      announce: function (text, a) {
        var s = text === undefined || text === null ? '' : String(text);
        if (!s) return false;
        var gap = a && a.throttleMs >= 0 ? Number(a.throttleMs) : 1500;
        var t = clock();
        if (s === lastText && t - lastAt < gap) return false;
        lastText = s;
        lastAt = t;
        el.setAttribute('aria-live', a && a.assertive ? 'assertive' : 'polite');
        /* The same words set twice change nothing, and a screen reader reads
           a change: a no-break space makes the second one a change. */
        el.textContent = el.textContent === s ? s + ' ' : s;
        return true;
      },
      last: function () { return lastText; },
      clear: function () { lastText = ''; lastAt = -Infinity; el.textContent = ''; },
      destroy: function () { if (el.parentNode) el.parentNode.removeChild(el); }
    };
  }

  /* ── readouts ────────────────────────────────────────────────────── */

  var NO_VALUE = '—';

  function readouts(container, specs) {
    var root = make('dl', 'sim-readouts');
    var items = {};
    var order = [];

    function text(spec, v) {
      if (typeof v !== 'number' || !isFinite(v)) return NO_VALUE;
      var s;
      if (typeof spec.format === 'function') s = String(spec.format(v));
      else if (typeof spec.decimals === 'number') s = v.toFixed(clamp(Math.round(spec.decimals), 0, 12));
      else s = String(tidy(v, 2));
      return s + (spec.unit ? ' ' + spec.unit : '');
    }
    function need(id) {
      var it = items[String(id)];
      if (!it) throw new Error('SimKit.readouts: no readout "' + id + '"');
      return it;
    }
    function set(id, v) {
      var it = need(id);
      it.value = v;
      var t = text(it.spec, v);
      if (t !== it.shown) { it.shown = t; it.dd.textContent = t; }
    }

    (specs || []).forEach(function (spec) {
      if (!spec) return;
      if (spec.id === undefined || spec.id === null || spec.id === '') throw new Error('SimKit.readouts: a readout needs an id');
      var id = String(spec.id);
      if (items[id]) throw new Error('SimKit.readouts: two readouts share the id "' + id + '"');
      var row = make('div', 'sim-readout');
      row.setAttribute('data-sim-readout', id);
      var dd = make('dd', 'sim-value');
      dd.setAttribute('data-sim-part', 'value');
      row.appendChild(make('dt', 'sim-label', spec.label));
      row.appendChild(dd);
      if (spec.help) row.appendChild(make('dd', 'sim-hint', spec.help));
      root.appendChild(row);
      items[id] = { spec: spec, dd: dd, value: undefined, shown: null };
      order.push(id);
      set(id, spec.value);
    });
    if (container) container.appendChild(root);

    return {
      el: root,
      set: set,
      /* Words in place of a number ("New Moon", "Balanced"): no unit is added. */
      setText: function (id, s) {
        var it = need(id);
        it.value = s === undefined || s === null ? '' : String(s);
        it.shown = it.value;
        it.dd.textContent = it.value;
      },
      get: function (id) { return need(id).value; },
      text: function (id) { return need(id).dd.textContent; },
      setAll: function (obj) {
        Object.keys(obj || {}).forEach(function (id) { if (items[id]) set(id, obj[id]); });
      },
      values: function () {
        var out = {};
        order.forEach(function (id) { out[id] = items[id].value; });
        return out;
      },
      destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); }
    };
  }

  /* ── predict: ask, hide, then show ───────────────────────────────── */

  var NO_CHOICE = 'No choice recorded';

  /* ── the teacher's own question (WS18) ───────────────────────────── */

  var CUSTOM_ID = 'custom';
  var CUSTOM_MAX = { question: 160, choice: 60, explain: 240 };
  var LETTERS = ['A', 'B', 'C', 'D'];
  var RESERVED_KEYS = ['_q', '_q1', '_q2', '_q3', '_q4', '_qa', '_qe'];
  var lastGate = null;      // the gate made last: where state and mountPrint look when a page names none

  /* One line of plain text: control characters and line breaks become spaces, runs of spaces one. */
  function cleanText(v) {
    if (typeof v !== 'string') return null;
    return v.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').replace(/^ | $/g, '');
  }
  /* A teacher question as the kit holds it, or null when anything is out of range. */
  function cleanCustom(c) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.choices)) return null;
    var q = cleanText(c.question);
    if (!q || q.length > CUSTOM_MAX.question) return null;
    if (c.choices.length < 2 || c.choices.length > LETTERS.length) return null;
    var choices = [];
    for (var i = 0; i < c.choices.length; i++) {
      var t = cleanText(c.choices[i]);
      if (!t || t.length > CUSTOM_MAX.choice) return null;
      choices.push(t);
    }
    if (typeof c.answer !== 'number' || c.answer !== Math.floor(c.answer) || c.answer < 0 || c.answer >= choices.length) return null;
    var why = c.explain === undefined || c.explain === null ? '' : cleanText(c.explain);
    if (why === null || why.length > CUSTOM_MAX.explain) return null;
    return { question: q, choices: choices, answer: c.answer, explain: why };
  }
  /* The reserved keys of a link's values, read as one question: { rest, found, custom }.
     `rest` is the values without them (what the page's validate() sees); `custom` is null when
     none were there or any of them was wrong (found says there were some). */
  function splitCustom(values) {
    var rest = {};
    var has = function (k) { return Object.prototype.hasOwnProperty.call(values, k); };
    Object.keys(values).forEach(function (k) { if (RESERVED_KEYS.indexOf(k) < 0) rest[k] = values[k]; });
    var found = RESERVED_KEYS.some(has);
    if (!found) return { rest: rest, found: false, custom: null };
    var choices = [];
    var gap = false;
    var bad = false;
    for (var i = 1; i <= LETTERS.length; i++) {
      if (!has('_q' + i)) { gap = true; continue; }
      if (gap) { bad = true; break; }
      choices.push(values['_q' + i]);
    }
    var custom = null;
    if (!bad && has('_q') && has('_qa')) {
      custom = cleanCustom({
        question: values._q, choices: choices, answer: typeof values._qa === 'number' ? values._qa - 1 : NaN,
        explain: has('_qe') ? values._qe : ''
      });
    }
    return { rest: rest, found: true, custom: custom };
  }
  /* The reserved keys for a question. */
  function customValues(c) {
    var out = { _q: c.question, _qa: c.answer + 1 };
    c.choices.forEach(function (t, i) { out['_q' + (i + 1)] = t; });
    if (c.explain) out._qe = c.explain;
    return out;
  }

  function predict(el, opts) {
    var o = opts || {};
    var prompts = (o.prompts || []).filter(Boolean);
    var targets = [].concat(o.hide || []).filter(Boolean);
    var past = [];
    var veiled = [];          // { el, had, was }: what aria-hidden was before the veil
    var current = null;       // the prompt on show
    var chosen = null;
    var revealed = false;
    var nextAt = 0;
    var buttons = [];
    var cleanup = [];

    var root = make('div', 'sim-predict');
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', 'Prediction');
    root.hidden = true;
    var question = make('p', 'sim-predict-q');
    question.setAttribute('data-sim-part', 'question');
    var list = make('div', 'sim-predict-choices');
    var chosenLine = make('p', 'sim-predict-chosen', NO_CHOICE);
    chosenLine.setAttribute('data-sim-part', 'chosen');
    var actions = make('div', 'sim-predict-actions');
    var revealBtn = make('button', 'sim-btn', 'Reveal the answer');
    revealBtn.type = 'button';
    revealBtn.setAttribute('data-sim-part', 'reveal');
    var closeBtn = make('button', 'sim-btn', 'Close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('data-sim-part', 'close');
    var answerLine = make('p', 'sim-predict-answer');
    answerLine.setAttribute('data-sim-part', 'answer');
    answerLine.hidden = true;
    var explainLine = make('p', 'sim-predict-explain');
    explainLine.setAttribute('data-sim-part', 'explain');
    explainLine.hidden = true;
    actions.appendChild(revealBtn);
    actions.appendChild(closeBtn);
    [question, list, chosenLine, actions, answerLine, explainLine].forEach(function (n) { root.appendChild(n); });
    if (el) el.appendChild(root);

    function listen(node, type, fn) {
      node.addEventListener(type, fn);
      cleanup.push(function () { node.removeEventListener(type, fn); });
    }
    function say(text) {
      if (o.announcer && typeof o.announcer.announce === 'function') o.announcer.announce(text);
    }
    function state() { return typeof o.getState === 'function' ? o.getState() : undefined; }
    function labelOf(p, id) {
      var hit = null;
      (p.choices || []).forEach(function (c) { if (hit === null && String(c.id) === String(id)) hit = c; });
      return hit ? String(hit.label === undefined ? hit.id : hit.label) : null;
    }
    function veil() {
      targets.forEach(function (t) {
        veiled.push({ el: t, had: t.hasAttribute('aria-hidden'), was: t.getAttribute('aria-hidden') });
        addClass(t, 'sim-veiled');
        t.setAttribute('aria-hidden', 'true');
      });
    }
    function unveil() {
      veiled.forEach(function (v) {
        removeClass(v.el, 'sim-veiled');
        if (v.had) v.el.setAttribute('aria-hidden', v.was);
        else v.el.removeAttribute('aria-hidden');
      });
      veiled = [];
    }
    function paint() {
      buttons.forEach(function (b) {
        b.node.setAttribute('aria-pressed', chosen !== null && String(b.id) === String(chosen) ? 'true' : 'false');
        b.node.disabled = revealed;
      });
      var label = current && chosen !== null ? labelOf(current, chosen) : null;
      chosenLine.textContent = label === null ? NO_CHOICE : 'Class chose: ' + label;
      revealBtn.disabled = revealed;
    }
    function find(id) {
      for (var i = 0; i < prompts.length; i++) if (String(prompts[i].id) === String(id)) return i;
      return -1;
    }

    /* the teacher's own question: one at a time, last in the list, answered by the ticked choice */
    var mine = null;          // { data, prompt }
    function custom() {
      if (!mine) return null;
      return { question: mine.data.question, choices: mine.data.choices.slice(), answer: mine.data.answer, explain: mine.data.explain };
    }
    function removeCustom() {
      if (!mine) return false;
      if (current === mine.prompt) close();
      prompts = prompts.filter(function (p) { return p !== mine.prompt; });
      mine = null;
      paintCustom();
      return true;
    }
    function addCustom(c) {
      var data = cleanCustom(c);
      if (!data) return null;
      removeCustom();
      var prompt = {
        id: CUSTOM_ID,
        question: data.question,
        choices: data.choices.map(function (t, i) { return { id: LETTERS[i], label: t }; }),
        answer: LETTERS[data.answer],
        explain: data.explain || undefined
      };
      prompts.push(prompt);
      mine = { data: data, prompt: prompt };
      paintCustom();
      return custom();
    }

    var customRow = make('div', 'sim-predict-custom');
    customRow.setAttribute('data-sim-part', 'custom');
    var addBtn = make('button', 'sim-btn', 'Add a question');
    addBtn.type = 'button';
    addBtn.setAttribute('data-sim-part', 'custom-add');
    addBtn.setAttribute('aria-expanded', 'false');
    var removeBtn = make('button', 'sim-btn', 'Remove my question');
    removeBtn.type = 'button';
    removeBtn.setAttribute('data-sim-part', 'custom-remove');
    removeBtn.hidden = true;
    var customActions = make('div', 'sim-predict-actions');
    customActions.appendChild(addBtn);
    customActions.appendChild(removeBtn);
    var form = make('form', 'sim-predict-form');
    form.setAttribute('data-sim-part', 'custom-form');
    form.setAttribute('novalidate', '');
    form.setAttribute('aria-label', 'Your own question');
    form.hidden = true;
    function field(tagName, label, max, rows) {
      var id = uid('custom-field');
      var wrap = make('div', 'sim-predict-field');
      var lab = make('label', '', label);
      lab.htmlFor = id;
      var input = make(tagName);
      input.id = id;
      if (tagName === 'input') input.type = 'text';
      else input.rows = rows || 2;
      input.maxLength = max;
      input.setAttribute('maxlength', String(max));
      input.setAttribute('autocomplete', 'off');
      wrap.appendChild(lab);
      wrap.appendChild(input);
      form.appendChild(wrap);
      return input;
    }
    var qInput = field('textarea', 'Your question', CUSTOM_MAX.question, 3);
    qInput.setAttribute('data-sim-part', 'custom-question');
    var legend = make('p', 'sim-predict-legend', 'Two to four choices. Tick the right one.');
    form.appendChild(legend);
    var rightName = uid('custom-right');
    var rows = LETTERS.map(function (letter, i) {
      var row = make('div', 'sim-predict-choice-row');
      var tick = make('input');
      tick.type = 'radio';
      tick.name = rightName;
      tick.value = String(i);
      tick.setAttribute('aria-label', 'Choice ' + letter + ' is the right answer');
      tick.setAttribute('data-sim-part', 'custom-right');
      var text = make('input');
      text.type = 'text';
      text.maxLength = CUSTOM_MAX.choice;
      text.setAttribute('maxlength', String(CUSTOM_MAX.choice));
      text.setAttribute('autocomplete', 'off');
      text.setAttribute('aria-label', 'Choice ' + letter + (i < 2 ? '' : ' (optional)'));
      text.setAttribute('data-sim-part', 'custom-choice');
      row.appendChild(tick);
      var lt = make('span', 'sim-predict-letter', letter);
      lt.setAttribute('aria-hidden', 'true');
      row.appendChild(lt);
      row.appendChild(text);
      form.appendChild(row);
      return { tick: tick, text: text };
    });
    var whyInput = field('input', 'Why (optional)', CUSTOM_MAX.explain);
    whyInput.setAttribute('data-sim-part', 'custom-why');
    var formError = make('p', 'sim-predict-error');
    formError.setAttribute('role', 'alert');
    formError.setAttribute('data-sim-part', 'custom-error');
    formError.hidden = true;
    var formActions = make('div', 'sim-predict-actions');
    var saveBtn = make('button', 'sim-btn', 'Save question');
    saveBtn.type = 'submit';
    saveBtn.setAttribute('data-sim-part', 'custom-save');
    var cancelBtn = make('button', 'sim-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('data-sim-part', 'custom-cancel');
    formActions.appendChild(saveBtn);
    formActions.appendChild(cancelBtn);
    form.appendChild(formError);
    form.appendChild(formActions);
    customRow.appendChild(customActions);
    customRow.appendChild(form);
    root.appendChild(customRow);

    function paintCustom() {
      addBtn.textContent = mine ? 'Change my question' : 'Add a question';
      removeBtn.hidden = !mine;
    }
    function fillForm() {
      var d = mine ? mine.data : null;
      qInput.value = d ? d.question : '';
      rows.forEach(function (r, i) {
        r.text.value = d && d.choices[i] !== undefined ? d.choices[i] : '';
        r.tick.checked = !!d && d.answer === i;
      });
      whyInput.value = d ? d.explain : '';
      formError.hidden = true;
      formError.textContent = '';
    }
    function openForm() {
      fillForm();
      form.hidden = false;
      addBtn.setAttribute('aria-expanded', 'true');
      if (qInput.focus) qInput.focus();
    }
    function closeForm(focusBack) {
      form.hidden = true;
      addBtn.setAttribute('aria-expanded', 'false');
      if (focusBack && addBtn.focus) addBtn.focus();
    }
    function fail(text) {
      formError.textContent = text;
      formError.hidden = false;
    }
    function saveForm() {
      var q = cleanText(qInput.value) || '';
      if (!q) return fail('Type your question first.');
      var choices = [];
      var right = -1;
      var ticked = false;
      rows.forEach(function (r, i) {
        var t = cleanText(r.text.value) || '';
        if (r.tick.checked) ticked = true;
        if (!t) return;
        if (r.tick.checked) right = choices.length;
        choices.push(t);
      });
      if (choices.length < 2) return fail('Give at least two choices.');
      if (!ticked) return fail('Tick the right choice.');
      if (right < 0) return fail('The ticked choice has no text.');
      var made = addCustom({ question: q, choices: choices, answer: right, explain: cleanText(whyInput.value) || '' });
      if (!made) return fail('That is too long: the question can be ' + CUSTOM_MAX.question + ' characters, a choice ' + CUSTOM_MAX.choice + ' and the why ' + CUSTOM_MAX.explain + '.');
      closeForm(false);
      say('Your question was added.');
      show(CUSTOM_ID);
      return made;
    }

    function show(id) {
      var i = id === undefined || id === null ? nextAt % Math.max(1, prompts.length) : find(id);
      var p = prompts[i];
      if (!p) return null;
      if (current) close();
      nextAt = i + 1;
      current = p;
      chosen = null;
      revealed = false;
      if (o.loop && typeof o.loop.pause === 'function') o.loop.pause('predict');
      question.textContent = String(p.question);
      buttons.forEach(function (b) { list.removeChild(b.node); });
      buttons = [];
      (p.choices || []).forEach(function (c) {
        var b = make('button', 'sim-btn sim-predict-choice', c.label === undefined ? c.id : c.label);
        b.type = 'button';
        b.setAttribute('data-sim-part', 'choice');
        b.setAttribute('data-sim-choice', String(c.id));
        /* The teacher taps what the class said; a second tap takes it back. */
        b.addEventListener('click', function () { choose(chosen !== null && String(chosen) === String(c.id) ? null : c.id); });
        list.appendChild(b);
        buttons.push({ id: c.id, node: b });
      });
      answerLine.hidden = true; answerLine.textContent = '';
      explainLine.hidden = true; explainLine.textContent = '';
      veil();
      paint();
      root.hidden = false;
      /* Below 1100 px wide the column is under the stage (sim-kit.css), so a question asked there can open below the
         window: bring it on screen, only as far as it needs (AI-316). A question already in view does not move. */
      var at = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
      if (at && typeof root.scrollIntoView === 'function' && (at.bottom > (global.innerHeight || 0) || at.top < 0)) {
        root.scrollIntoView({ block: 'nearest' });
      }
      if (typeof o.onShow === 'function') o.onShow(p);
      say('Prediction: ' + String(p.question));
      return p;
    }
    function choose(id) {
      if (!current || revealed) return null;
      chosen = id === undefined || id === null || labelOf(current, id) === null ? null : id;
      paint();
      return chosen;
    }
    function reveal() {
      if (!current || revealed) return null;
      var p = current;
      var st = state();
      var answer = typeof p.answer === 'function' ? p.answer(st) : p.answer;
      var hasAnswer = answer !== undefined && answer !== null;
      /* No choice recorded is not a wrong answer: correct is null then. */
      var result = {
        prompt: p.id,
        chosen: chosen,
        answer: hasAnswer ? answer : null,
        correct: chosen === null || !hasAnswer ? null : String(chosen) === String(answer)
      };
      revealed = true;
      unveil();
      var label = hasAnswer ? labelOf(p, answer) : null;
      var answerText = hasAnswer ? 'Answer: ' + (label === null ? String(answer) : label) : '';
      var why = typeof p.explain === 'function' ? p.explain(st, result) : p.explain;
      why = why === undefined || why === null ? '' : String(why);
      answerLine.textContent = answerText;
      answerLine.hidden = !answerText;
      explainLine.textContent = why;
      explainLine.hidden = !why;
      buttons.forEach(function (b) {
        if (hasAnswer && String(b.id) === String(answer)) addClass(b.node, 'sim-predict-right');
      });
      paint();
      past.push(result);
      if (typeof o.onReveal === 'function') o.onReveal(result);
      say(answerText && why ? answerText + (/[.!?]$/.test(answerText) ? ' ' : '. ') + why : answerText || why);
      return { prompt: result.prompt, chosen: result.chosen, answer: result.answer, correct: result.correct };
    }
    /* Put the panel away. Closed before the reveal, nothing is recorded. */
    function close() {
      if (!current) return;
      unveil();
      current = null;
      chosen = null;
      revealed = false;
      root.hidden = true;
    }

    listen(revealBtn, 'click', function () { reveal(); });
    listen(closeBtn, 'click', function () { close(); });
    listen(addBtn, 'click', function () { if (form.hidden) openForm(); else closeForm(true); });
    listen(cancelBtn, 'click', function () { closeForm(true); });
    listen(removeBtn, 'click', function () { removeCustom(); closeForm(false); say('Your question was removed.'); });
    listen(form, 'submit', function (e) { if (e && e.preventDefault) e.preventDefault(); saveForm(); });

    var api = {
      el: root,
      show: show,
      next: function () { return show(); },
      choose: choose,
      reveal: reveal,
      close: close,
      addCustom: addCustom,
      custom: custom,
      removeCustom: removeCustom,
      /* In memory only: a reload forgets it, and nothing here is a student's. */
      history: function () {
        return past.map(function (r) { return { prompt: r.prompt, chosen: r.chosen, answer: r.answer, correct: r.correct }; });
      },
      destroy: function () {
        close();
        cleanup.forEach(function (off) { off(); });
        cleanup = [];
        if (lastGate === api) lastGate = null;
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
    lastGate = api;
    Object.defineProperty(api, 'open', { enumerable: true, get: function () { return current ? current.id : null; } });
    Object.defineProperty(api, 'revealed', { enumerable: true, get: function () { return revealed; } });
    /* The question on the table, set the moment a question opens (before the panel is built), so a reader never
       gets the last one's words from the panel while a new one is opening (the phone remote reads it). */
    Object.defineProperty(api, 'question', { enumerable: true, get: function () { return current ? String(current.question) : null; } });
    return api;
  }

  /* ── mountStage: fullscreen and the keys ─────────────────────────── */

  /* Whatever takes Space or Enter itself: a key meant for it must not also run the sim (Space on the phone remote's
     summary opened the card and pressed Play, AI-491). */
  var KEY_GUARD = 'button, [role=slider], a, summary';
  /* Not [role=button] and its kin: parts and handles in a picture have that role, and the stage's own keys are for them
     (149: a part in focus, then R turns it and Delete removes it). */

  function mountStage(appEl, opts) {
    var o = opts || {};
    var St = global.Stage;
    if (!St || typeof St.mount !== 'function') throw new Error('SimKit.mountStage needs _shared/stage.js loaded before it');
    var lp = o.loop || null;
    var gate = o.gate || null;
    var keys = {};
    if (lp) {
      keys[' '] = function () { lp.toggle(); };
      keys['.'] = function () { lp.step(1); };
      keys['['] = function () { lp.slower(); };
      keys[']'] = function () { lp.faster(); };
      keys.r = function () { lp.reset(); };
    }
    if (gate) {
      /* The next question; while one waits for its reveal, p leaves it be. */
      keys.p = function () { if (gate.open === null || gate.revealed) gate.next(); };
    }
    Object.keys(o.hotkeys || {}).forEach(function (k) { keys[k] = o.hotkeys[k]; });

    /* Stage gets no hotkeys of ours: it calls preventDefault before its
       handler runs, so a handler that then declines the key has already
       taken it from the button that had focus. The keys are heard here. */
    var stage = St.mount(appEl, {
      button: o.fullscreenButton,
      hotkeysWhenActive: false,
      hotkeys: {},
      onChange: function (active) {
        if (fitter) fitter.fit();
        if (typeof o.onChange === 'function') o.onChange(active);
      }
    });
    var fitter = o.fit === false ? null : fitStage(appEl);
    function onKey(e) {
      if (!St.shouldHandleKey(e, doc.activeElement)) return;
      var t = e.target;
      /* A focused button answers Space itself; hearing it here too would
         press Play twice. */
      if (t && typeof t.closest === 'function' && t.closest(KEY_GUARD)) return;
      var k = e.key;
      var fn = Object.prototype.hasOwnProperty.call(keys, k) ? keys[k]
        : (k && k.length === 1 && Object.prototype.hasOwnProperty.call(keys, k.toLowerCase()) ? keys[k.toLowerCase()] : null);
      if (typeof fn !== 'function') return;
      e.preventDefault();
      fn(e);
    }
    doc.addEventListener('keydown', onKey);

    return {
      stage: stage,
      keys: Object.keys(keys),
      fit: function () { if (fitter) fitter.fit(); },
      destroy: function () {
        if (fitter) fitter.destroy();
        doc.removeEventListener('keydown', onKey);
        stage.destroy();
      }
    };
  }

  /* ── fit: the stage's bottom stays on screen ─────────────────────── */

  /* The CSS holds a stage to the window's height with a guess at what is
     above it (the header and a toolbar, in rem), and a page with a caption
     under its picture guesses that too. Both guesses go wrong when the
     toolbar wraps to another line (a narrower window, a wider font: DejaVu
     at 1280 by 720) or the caption does, and below 1100 px, where the column
     goes under the stage, nothing else holds it: 095, 102, 104, 106 and 127
     ran 12 to 38 px past the bottom at 1024 by 768 (AI-327). So, measured:
     when the stage's bottom is past the window's (less FIT_GAP), its width
     is capped (max-width, so the page's own width rule still decides
     everything short of that) at what puts it on screen, never under
     FIT_FLOOR. Pure arithmetic first, for the test. */
  var FIT_GAP = 0;
  var FIT_FLOOR = 480;

  /* m: { room, stageW, stageH, picW, picH, floor }: room is the height the
     stage may take; the picture keeps its own aspect and the rest of the
     stage (a caption, the border) keeps its height. Returns the stage width
     to cap at, or null when the stage already fits. */
  function fitWidth(m) {
    var room = Number(m && m.room), sw = Number(m && m.stageW), sh = Number(m && m.stageH);
    var pw = Number(m && m.picW), ph = Number(m && m.picH);
    var floor = m && m.floor >= 0 ? Number(m.floor) : FIT_FLOOR;
    if (!(isFinite(room) && sw > 0 && sh > 0 && pw > 0 && ph > 0)) return null;
    if (sh <= room + 0.5) return null;
    var extra = sh - ph;
    var w = (room - extra) * (pw / ph) + (sw - pw);
    return Math.max(floor, Math.floor(w));
  }

  function fitStage(appEl) {
    var stageEl = appEl && appEl.querySelector ? appEl.querySelector('.sim-stage') : null;
    if (!stageEl || !global.getComputedStyle) return null;
    var busy = false;
    function picture() {
      for (var c = stageEl.firstElementChild; c; c = c.nextElementSibling) {
        var tag = c.tagName.toLowerCase();
        if (tag === 'svg' || tag === 'canvas') return c;
      }
      return null;
    }
    /* The height the fit holds on screen: the whole stage, less a plot
       (.sim-plot) that was hidden when the stage was mounted. That one is an
       extra a teacher turns on, shown under the picture, and the room scrolls
       to it (144: the picture keeps its size with the plot on); a plot shown
       from the start is part of the stage and is held with it (114). */
    var extras = [];
    for (var e = stageEl.firstElementChild; e; e = e.nextElementSibling) {
      if (e.classList.contains('sim-plot') && e.hidden) extras.push(e);
    }
    function heldHeight(r) {
      var plot = false, bottom = r.top;
      for (var c = stageEl.firstElementChild; c; c = c.nextElementSibling) {
        if (extras.indexOf(c) >= 0) { plot = plot || c.getClientRects().length > 0; continue; }
        if (global.getComputedStyle(c).position === 'absolute' || !c.getClientRects().length) continue;
        bottom = Math.max(bottom, c.getBoundingClientRect().bottom);
      }
      if (!plot) return r.height;
      var cs = global.getComputedStyle(stageEl);
      return bottom - r.top + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    }
    /* A share link's note (.share-note) above the stage says what arrived and
       is read once; the picture does not give up its size for it (146's 24 px
       stage text with the note showing), so the fit counts the stage as if it
       were not there, and the room scrolls past it. */
    function noteHeight(r) {
      var n = 0;
      Array.prototype.forEach.call(doc.querySelectorAll('.share-note'), function (el) {
        if (!el.getClientRects().length) return;
        var b = el.getBoundingClientRect();
        if (b.bottom > r.top + 0.5) return;
        var cs = global.getComputedStyle(el);
        n += b.height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
      });
      return n;
    }
    function fullscreen() { return doc.fullscreenElement === appEl || appEl.classList.contains('is-fullscreen'); }
    function fit() {
      if (busy) return;
      var pic = picture();
      if (!pic) return;
      busy = true;
      try {
        stageEl.style.maxWidth = '';
        var fs = fullscreen();
        /* In fullscreen #simApp scrolls and has its own padding at the bottom. */
        var gap = fs ? parseFloat(global.getComputedStyle(appEl).paddingBottom) || 0 : FIT_GAP;
        for (var i = 0; i < 4; i++) {
          var r = stageEl.getBoundingClientRect();
          var p = pic.getBoundingClientRect();
          var top = r.top + (fs ? appEl.scrollTop : (global.scrollY || 0)) - noteHeight(r);
          var cap = fitWidth({ room: global.innerHeight - gap - top, stageW: r.width, stageH: heldHeight(r), picW: p.width, picH: p.height });
          if (cap === null || cap >= r.width - 0.5) break;
          /* max-width is the content box's: the border is outside it. */
          stageEl.style.maxWidth = (cap - (r.width - stageEl.clientWidth)) + 'px';
        }
      } finally { busy = false; }
    }
    var ro = typeof global.ResizeObserver === 'function' ? new global.ResizeObserver(function () { fit(); }) : null;
    /* The body too: a note shown above the stage moves it down. */
    if (ro) { ro.observe(stageEl); ro.observe(doc.body); }
    global.addEventListener('resize', fit);
    doc.addEventListener('fullscreenchange', fit);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fit, function () {});
    fit();
    return {
      fit: fit,
      destroy: function () {
        if (ro) ro.disconnect();
        global.removeEventListener('resize', fit);
        doc.removeEventListener('fullscreenchange', fit);
        stageEl.style.maxWidth = '';
      }
    };
  }

  /* ══ part (c) ══════════════════════════════════════════════════════ */

  /* ── recorder: the last `max` samples of a run ───────────────────── */

  function recorder(opts) {
    var o = opts || {};
    var max = o.max >= 2 ? Math.floor(o.max) : 600;
    var minDt = o.minDt > 0 ? Number(o.minDt) : 0;
    var buf = [];
    var head = 0;             // where the oldest sample is, once the ring is full
    var lastT = -Infinity;
    function data() { return buf.slice(head).concat(buf.slice(0, head)); }
    return {
      max: max,
      /* false when the sample came sooner than minDt after the last one kept. */
      push: function (t, vals) {
        var time = Number(t);
        if (!isFinite(time)) return false;
        if (time < lastT) { buf = []; head = 0; lastT = -Infinity; }   // the run was reset
        if (time - lastT < minDt - EPS) return false;
        var copy = {};
        Object.keys(vals || {}).forEach(function (k) { copy[k] = vals[k]; });
        var rec = { t: time, vals: copy };
        if (buf.length < max) buf.push(rec);
        else { buf[head] = rec; head = (head + 1) % max; }
        lastT = time;
        return true;
      },
      data: data,
      /* At most n samples, evenly taken, the first and the last always kept. */
      decimate: function (n) {
        var all = data();
        var want = Math.floor(Number(n));
        if (!(want >= 2) || all.length <= want) return all;
        var out = [];
        for (var i = 0; i < want; i++) out.push(all[Math.round(i * (all.length - 1) / (want - 1))]);
        return out;
      },
      clear: function () { buf = []; head = 0; lastT = -Infinity; },
      size: function () { return buf.length; }
    };
  }

  /* ── table: a run's numbers as rows and columns (WS01) ───────────── */

  var TABLE_MAX = 200;

  /* The same even pick as recorder().decimate(n), for a plain array. */
  function pickEvenly(all, want) {
    if (!(want >= 2) || all.length <= want) return all.slice();
    var out = [];
    for (var i = 0; i < want; i++) out.push(all[Math.round(i * (all.length - 1) / (want - 1))]);
    return out;
  }
  /* A heading or a unit as one cell of a tab-separated table: no tab, no line break. */
  function cellText(s) { return String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').trim(); }
  /* What one row holds under `key`: a recorder sample keeps its time in .t and the rest in
     .vals; a plain object holds them by name. */
  function cellOf(row, key) {
    if (!row || typeof row !== 'object') return undefined;
    if (row.vals && typeof row.vals === 'object' && Object.prototype.hasOwnProperty.call(row.vals, key)) return row.vals[key];
    return row[key];
  }
  /* v to d places as a number, never -0; null when it is not a finite number. */
  function fixedNumber(v, d) {
    var n = typeof v === 'number' ? v : NaN;
    if (!isFinite(n)) return null;
    var r = Number(n.toFixed(d));
    return r === 0 ? 0 : r;
  }

  function table(source, cols, opts) {
    var o = opts || {};
    var max = o.max >= 2 ? Math.floor(o.max) : TABLE_MAX;
    var list = (cols || []).filter(function (c) { return c && c.key !== undefined && c.key !== null; }).map(function (c) {
      var d = Math.floor(Number(c.decimals));
      return { key: String(c.key), label: cellText(c.label === undefined ? c.key : c.label), units: cellText(c.units),
        decimals: d >= 0 ? Math.min(d, 10) : 2 };
    });
    var all = source && typeof source.data === 'function' ? source.data() : (Array.isArray(source) ? source : []);
    /* A row with no x is not a point on any chart: it goes before the cap is applied. */
    var x = list[0];
    var usable = x ? all.filter(function (r) { return fixedNumber(cellOf(r, x.key), x.decimals) !== null; }) : [];
    var picked = pickEvenly(usable, max);
    var header = list.map(function (c) { return c.units ? c.label + ' (' + c.units + ')' : c.label; });
    var rows = picked.map(function (r) { return list.map(function (c) { return fixedNumber(cellOf(r, c.key), c.decimals); }); });
    return {
      header: header,
      rows: rows,
      /* The header row, then one line a row; a missing value is an empty cell. */
      tsv: function () {
        var lines = [header.join('\t')];
        rows.forEach(function (r) {
          lines.push(r.map(function (v, i) { return v === null ? '' : v.toFixed(list[i].decimals); }).join('\t'));
        });
        return lines.join('\n');
      }
    };
  }

  /* ── mountData: "Data" -> open in 038, or copy as a table (WS01) ──── */

  var CHART_TOOL = 'data-chart-builder';
  var DATA_LABEL = 'Data';
  var DATA_EMPTY = 'Run the sim first';
  var dataCount = 0;

  function mountData(button, opts) {
    var o = opts || {};
    if (!button || !button.parentNode) throw new Error('SimKit.mountData needs a button that is in the page');
    dataCount += 1;
    var gate = o.gate || null;
    var lp = o.loop || null;
    var cleanup = [];
    var H = global.Handoffs;
    var entry = H && typeof H.from === 'function'
      ? H.from(o.tool).filter(function (h) { return h.to === CHART_TOOL; })[0] || null : null;

    var wrap = make('span', 'sim-data');
    button.parentNode.insertBefore(wrap, button);
    wrap.appendChild(button);
    var menu = make('div', 'sim-data-menu');
    menu.id = 'simDataMenu' + dataCount;
    menu.hidden = true;
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', 'This run’s numbers');
    var openBtn = make('button', 'sim-btn sim-data-item', 'Open in Data Chart Builder');
    openBtn.type = 'button';
    openBtn.setAttribute('data-sim-part', 'open-chart');
    var copyBtn = make('button', 'sim-btn sim-data-item', 'Copy as table');
    copyBtn.type = 'button';
    copyBtn.setAttribute('data-sim-part', 'copy-table');
    var fallback = make('div', 'sim-data-fallback');
    fallback.hidden = true;
    var fallbackNote = make('p', 'sim-data-note', 'Press Ctrl+C (Cmd+C on a Mac) to copy, then paste into a spreadsheet.');
    fallbackNote.id = menu.id + 'Note';
    var area = make('textarea', 'sim-data-text');
    area.readOnly = true;
    area.rows = 4;
    area.setAttribute('aria-label', 'This run’s numbers as a table');
    area.setAttribute('aria-describedby', fallbackNote.id);
    area.setAttribute('data-sim-part', 'table-text');
    fallback.appendChild(fallbackNote);
    fallback.appendChild(area);
    if (entry) menu.appendChild(openBtn);
    menu.appendChild(copyBtn);
    menu.appendChild(fallback);
    wrap.appendChild(menu);
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', menu.id);
    button.setAttribute('data-sim-part', 'data');

    function listen(node, type, fn, capture) {
      node.addEventListener(type, fn, !!capture);
      cleanup.push(function () { node.removeEventListener(type, fn, !!capture); });
    }
    function note(text, isError) {
      if (o.announcer && typeof o.announcer.announce === 'function') o.announcer.announce(text, isError ? { assertive: true } : undefined);
      if (typeof o.onMessage === 'function') o.onMessage(text, !!isError);
    }
    function spec() { return (typeof o.build === 'function' && o.build()) || {}; }
    /* How many rows the run has, without building the table: a recorder's size or an array's length. */
    function count(s) {
      var src = s.source;
      if (src && typeof src.size === 'function') return src.size();
      return Array.isArray(src) ? src.length : 0;
    }
    /* A question is up and not yet answered: what it veils must not leave the page. */
    function asking() { return !!gate && gate.open !== null && gate.open !== undefined && !gate.revealed; }
    var shown = null;
    function update() {
      var now = asking() ? 'ask' : count(spec()) < 2 ? 'empty' : 'ready';
      if (now !== 'ready' && !menu.hidden) close(false);
      if (now === shown) return now;
      shown = now;
      button.textContent = now === 'empty' ? DATA_EMPTY : DATA_LABEL;
      button.disabled = now !== 'ready';
      if (now === 'ask') button.title = 'Not while a prediction is open: reveal the answer or close the question first.';
      else button.removeAttribute('title');
      return now;
    }
    /* Under the button, moved left as far as it needs to stay 8 px inside the window (measured, after
       anything in it changed size), never past the window's left edge. */
    function place() {
      menu.style.left = '0px';
      var vw = doc.documentElement.clientWidth || global.innerWidth || 0;
      if (!vw) return;
      var w = wrap.getBoundingClientRect(), r = menu.getBoundingClientRect();
      var shift = Math.min(0, vw - 8 - r.right);
      shift = Math.max(shift, 8 - w.left);
      menu.style.left = Math.round(shift) + 'px';
    }
    function close(refocus) {
      if (menu.hidden) return;
      menu.hidden = true;
      fallback.hidden = true;
      area.value = '';
      button.setAttribute('aria-expanded', 'false');
      if (refocus && !button.disabled) button.focus();
    }
    function open() {
      if (update() !== 'ready') return false;
      fallback.hidden = true;
      area.value = '';
      menu.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      place();
      (entry ? openBtn : copyBtn).focus();
      return true;
    }
    function current(max) {
      var s = spec();
      return { spec: s, table: table(s.source, s.cols || [], { max: max }) };
    }
    function chartState(c) {
      return { tsv: c.table.tsv(), columns: c.table.header.length, chartType: c.spec.chartType,
        title: c.spec.title || o.title, yLabel: c.spec.yLabel };
    }
    /* A link is plain base64 (state-link.js), so 200 rows of four columns can run past the entry's
       maxLink. The run is then sent with fewer rows, taken evenly, until the link fits; Copy keeps 200. */
    var SEND_CAPS = [TABLE_MAX, 150, 100, 75, 50];
    function sendChart() {
      if (!entry || update() !== 'ready') return null;
      var c = null, state = null;
      for (var i = 0; i < SEND_CAPS.length; i++) {
        c = current(SEND_CAPS[i]);
        state = chartState(c);
        if (!entry.maxLink || typeof global.Handoffs.url !== 'function') break;
        var len;
        try { len = global.Handoffs.url(entry, state).url.length; } catch (e) { break; }
        if (len <= entry.maxLink) break;
      }
      if (c.table.rows.length < 2) { note(DATA_EMPTY + ': there are fewer than two rows to send.', true); return null; }
      var r = global.Handoffs.open(entry, state);
      close(true);
      var all = current().table.rows.length;
      var went = c.table.rows.length === all ? all + ' rows went with it.' : c.table.rows.length + ' of its ' + all + ' rows, taken evenly, went with it.';
      note(r.ok ? r.message + ' ' + went : r.message, !r.ok);
      r.rows = c.table.rows.length;
      return r;
    }
    function copyTable() {
      if (update() !== 'ready') return Promise.resolve(false);
      var c = current();
      var n = c.table.rows.length;
      if (n < 2) { note(DATA_EMPTY + ': there are fewer than two rows to copy.', true); return Promise.resolve(false); }
      var text = c.table.tsv();
      /* No clipboard (an http page, a refused permission): the table is shown selected, for Ctrl+C. */
      function manual() {
        fallback.hidden = false;
        area.value = text;
        place();
        area.focus();
        area.select();
        note('Could not copy by itself. The table is selected below the button: press Ctrl+C (Cmd+C on a Mac) to copy it.', true);
        return false;
      }
      var clip = global.navigator && global.navigator.clipboard;
      if (!clip || typeof clip.writeText !== 'function') return Promise.resolve(manual());
      return clip.writeText(text).then(function () {
        close(true);
        note('Copied ' + n + ' rows and a header row. Paste them into a spreadsheet: each column lands in a column of its own.');
        return true;
      }, manual);
    }

    listen(button, 'click', function () { if (menu.hidden) open(); else close(true); });
    listen(openBtn, 'click', sendChart);
    listen(copyBtn, 'click', copyTable);
    function onEscape(e) {
      if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); e.stopPropagation(); close(true); }
    }
    listen(wrap, 'keydown', onEscape);
    /* A press anywhere else, or focus leaving the button and its menu, puts the menu away. */
    listen(doc, 'pointerdown', function (e) { if (!menu.hidden && !wrap.contains(e.target)) close(false); }, true);
    listen(wrap, 'focusout', function (e) {
      if (!menu.hidden && e.relatedTarget && !wrap.contains(e.relatedTarget)) close(false);
    });
    /* The label follows the run and the question: on the loop's events, and when the gate's panel changes. */
    if (lp && typeof lp.on === 'function') {
      ['tick', 'reset', 'pause', 'play', 'end'].forEach(function (ev) { cleanup.push(lp.on(ev, update)); });
    }
    if (gate && gate.el && typeof global.MutationObserver === 'function') {
      var mo = new global.MutationObserver(function () { update(); });
      mo.observe(gate.el, { attributes: true, subtree: true, attributeFilter: ['hidden', 'disabled'] });
      cleanup.push(function () { mo.disconnect(); });
    }
    update();

    return {
      button: button,
      menu: menu,
      entry: entry,
      update: update,
      open: open,
      close: function () { close(false); },
      table: function () { return current().table; },
      send: sendChart,
      copy: copyTable,
      destroy: function () {
        close(false);
        cleanup.forEach(function (off) { if (typeof off === 'function') off(); });
        cleanup = [];
        if (wrap.parentNode) { wrap.parentNode.insertBefore(button, wrap); wrap.parentNode.removeChild(wrap); }
      }
    };
  }

  /* ── mountWords: "Make flashcards" -> 040 with the sim's word box (WS22) ── */

  var WORDS_TOOL = 'vocab-flashcard-generator';

  function mountWords(button, opts) {
    var o = opts || {};
    if (!button || !button.parentNode) throw new Error('SimKit.mountWords needs a button that is in the page');
    var H = global.Handoffs;
    var entry = H && typeof H.from === 'function'
      ? H.from(o.tool).filter(function (h) { return h.to === WORDS_TOOL; })[0] || null : null;
    var cleanup = [];
    button.setAttribute('data-sim-part', 'words');
    if (entry && !button.hasAttribute('aria-label')) button.setAttribute('aria-label', entry.label);
    if (!entry) button.hidden = true;

    function note(text, isError) {
      if (o.announcer && typeof o.announcer.announce === 'function') o.announcer.announce(text, isError ? { assertive: true } : undefined);
      if (typeof o.onMessage === 'function') o.onMessage(text, !!isError);
    }
    /* The word box as the page shows it now, each word with its definition. */
    function words() {
      var list = typeof o.words === 'function' ? o.words() : [];
      var V = global.SimVocab;
      if (V && typeof V.entries === 'function') return V.entries(o.tool, list);
      return (Array.isArray(list) ? list : []).map(function (w) {
        return { term: String(w && typeof w === 'object' ? w.term : w), definition: w && w.definition ? String(w.definition) : '' };
      });
    }
    function send() {
      if (!entry) return null;
      var list = words();
      if (!list.length) { note('There are no words to send.', true); return null; }
      var r = global.Handoffs.open(entry, { title: o.title, words: list });
      note(r.ok ? r.message + ' ' + list.length + ' words went with it.' : r.message, !r.ok);
      r.count = list.length;
      return r;
    }
    function onClick() { send(); }
    button.addEventListener('click', onClick);
    cleanup.push(function () { button.removeEventListener('click', onClick); });

    return {
      button: button,
      entry: entry,
      words: words,
      send: send,
      update: function () {},
      destroy: function () {
        cleanup.forEach(function (off) { off(); });
        cleanup = [];
      }
    };
  }

  /* ── mountPlan: "Plan an experiment" -> 059 with a question from the sim (WS19) ── */

  var PLAN_TOOL = 'scientific-method-planner';
  var planCount = 0;

  function upperFirst(t) { t = String(t == null ? '' : t); return t.charAt(0).toUpperCase() + t.slice(1); }
  function withUnits(label, units) { return units ? label + ' (' + units + ')' : label; }

  function mountPlan(button, opts) {
    var o = opts || {};
    if (!button || !button.parentNode) throw new Error('SimKit.mountPlan needs a button that is in the page');
    planCount += 1;
    var H = global.Handoffs;
    var entry = H && typeof H.from === 'function'
      ? H.from(o.tool).filter(function (h) { return h.to === PLAN_TOOL; })[0] || null : null;
    var ivs = (Array.isArray(o.ivs) ? o.ivs : []).filter(function (v) { return v && v.id != null && v.label; });
    var dvs = (Array.isArray(o.dvs) ? o.dvs : []).filter(function (v) { return v && v.id != null && v.label; });
    var cleanup = [];
    button.setAttribute('data-sim-part', 'plan');
    if (entry && !button.hasAttribute('aria-label')) button.setAttribute('aria-label', entry.label);
    if (!entry || !ivs.length || !dvs.length) button.hidden = true;

    function note(text, isError) {
      if (o.announcer && typeof o.announcer.announce === 'function') o.announcer.announce(text, isError ? { assertive: true } : undefined);
      if (typeof o.onMessage === 'function') o.onMessage(text, !!isError);
    }
    function nm(v) { return String(v.name || v.label); }
    function byId(list, id) {
      for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i];
      return null;
    }
    /* The state the handoff takes, for a chosen change and measure: pure but for reading the page's values. */
    function planState(ivId, dvId) {
      var iv = byId(ivs, ivId) || ivs[0], dv = byId(dvs, dvId) || dvs[0];
      if (!iv || !dv) return null;
      var controlled = [];
      ivs.forEach(function (v) {
        if (v === iv) return;
        var value = typeof v.get === 'function' ? v.get() : '';
        if (value === undefined || value === null || value === '') return;
        controlled.push(upperFirst(nm(v)) + ': ' + value + (v.units ? ' ' + v.units : ''));
      });
      var extra = typeof o.fixed === 'function' ? o.fixed() : [];
      (Array.isArray(extra) ? extra : []).forEach(function (t) { if (t) controlled.push(String(t)); });
      return {
        title: o.title,
        planTitle: (o.title ? o.title + ': ' : '') + nm(iv).toLowerCase() + ' and ' + nm(dv).toLowerCase(),
        question: 'How does ' + iv.label + ' affect ' + dv.label + '?',
        varIndependent: withUnits(upperFirst(nm(iv)), iv.units),
        varDependent: withUnits(upperFirst(nm(dv)), dv.units),
        controlled: controlled
      };
    }

    var dlg = make('dialog', 'sim-plan');
    dlg.id = 'simPlan' + planCount;
    var headId = dlg.id + 'Head';
    dlg.setAttribute('aria-labelledby', headId);
    dlg.setAttribute('data-sim-part', 'plan-dialog');
    var head = make('h2', 'sim-plan-head', 'Plan an experiment');
    head.id = headId;
    var intro = make('p', 'sim-plan-intro', 'Choose what to change and what to measure. The Experiment Design Planner opens in a new tab with a new plan; the other settings go in as the things to keep the same.');
    var ivId = dlg.id + 'Iv', dvId = dlg.id + 'Dv';
    function field(id, labelText, list) {
      var wrapF = make('p', 'sim-plan-field');
      var lab = make('label', null, labelText);
      lab.setAttribute('for', id);
      var sel = make('select', 'sim-plan-select');
      sel.id = id;
      /* (Re)builds the options, keeping the chosen one when it is still offered. */
      function fill(items) {
        var keep = sel.value;
        while (sel.firstChild) sel.removeChild(sel.firstChild);
        items.forEach(function (v) {
          var op = make('option', null, withUnits(upperFirst(nm(v)), v.units));
          op.value = String(v.id);
          sel.appendChild(op);
        });
        if (keep && byId(items, keep)) sel.value = keep;
      }
      fill(list);
      wrapF.appendChild(lab);
      wrapF.appendChild(sel);
      return { wrap: wrapF, sel: sel, fill: fill };
    }
    /* Which changes and measures are offered. A change may carry `when()` (offered only while true) and `dvs` (the ids of
       the measures that make sense with it, or a function returning them); neither given, everything is offered, as in 140. */
    function offeredIvs() {
      var list = ivs.filter(function (v) { return typeof v.when !== 'function' || !!v.when(); });
      return list.length ? list : ivs;
    }
    function offeredDvs(ivIdNow) {
      var iv = byId(ivs, ivIdNow);
      var ids = iv && (typeof iv.dvs === 'function' ? iv.dvs() : iv.dvs);
      if (!Array.isArray(ids)) return dvs;
      var list = dvs.filter(function (d) { return ids.map(String).indexOf(String(d.id)) >= 0; });
      return list.length ? list : dvs;
    }
    var ivField = field(ivId, 'What will you change?', offeredIvs());
    var dvField = field(dvId, 'What will you measure?', offeredDvs(ivs[0] && offeredIvs()[0].id));
    var preview = make('p', 'sim-plan-question');
    preview.setAttribute('data-sim-part', 'plan-question');
    var row = make('div', 'sim-plan-actions');
    var sendBtn = make('button', 'sim-btn', 'Send to the planner');
    sendBtn.type = 'button';
    sendBtn.setAttribute('data-sim-part', 'plan-send');
    var cancelBtn = make('button', 'sim-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('data-sim-part', 'plan-cancel');
    row.appendChild(sendBtn);
    row.appendChild(cancelBtn);
    [head, intro, ivField.wrap, dvField.wrap, preview, row].forEach(function (n) { dlg.appendChild(n); });
    doc.body.appendChild(dlg);

    /* The lists follow the page's present settings: refreshed whenever the dialog opens or the change is picked. */
    function refill() {
      ivField.fill(offeredIvs());
      dvField.fill(offeredDvs(ivField.sel.value));
    }
    function showQuestion() {
      refill();
      var st = planState(ivField.sel.value, dvField.sel.value);
      preview.textContent = st ? st.question : '';
      return st;
    }
    function isOpen() { return !!dlg.open || dlg.hasAttribute('open'); }
    function close(refocus) {
      if (isOpen()) {
        if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
      }
      if (refocus && !button.hidden) button.focus();
    }
    function open() {
      if (!entry || !ivs.length || !dvs.length) return false;
      showQuestion();
      if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
      ivField.sel.focus();
      return true;
    }
    function send(iv, dv) {
      if (!entry) return null;
      var st = planState(iv === undefined ? ivField.sel.value : iv, dv === undefined ? dvField.sel.value : dv);
      if (!st) { note('There is nothing to plan yet.', true); return null; }
      var r = global.Handoffs.open(entry, st);
      note(r.ok ? r.message : r.message, !r.ok);
      if (r.ok) close(true);
      r.state = st;
      return r;
    }
    function listen(node, type, fn) {
      node.addEventListener(type, fn);
      cleanup.push(function () { node.removeEventListener(type, fn); });
    }
    listen(button, 'click', function () { open(); });
    listen(ivField.sel, 'change', showQuestion);
    listen(dvField.sel, 'change', function () { var st = planState(ivField.sel.value, dvField.sel.value); preview.textContent = st ? st.question : ''; });
    listen(sendBtn, 'click', function () { send(); });
    listen(cancelBtn, 'click', function () { close(true); });
    /* A press on the dimmed page behind the box (the dialog's own backdrop is the dialog element). */
    listen(dlg, 'click', function (e) { if (e.target === dlg) close(true); });
    /* Escape closes a native dialog by itself; the page's own keys must not also see it. */
    listen(dlg, 'keydown', function (e) { if (e.key === 'Escape') e.stopPropagation(); });
    listen(dlg, 'close', function () { if (!button.hidden && doc.activeElement === doc.body) button.focus(); });

    return {
      button: button,
      dialog: dlg,
      entry: entry,
      open: open,
      close: function () { close(false); },
      send: send,
      state: planState,
      update: showQuestion,
      destroy: function () {
        close(false);
        cleanup.forEach(function (off) { off(); });
        cleanup = [];
        if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
      }
    };
  }

  /* ── fitCanvas ───────────────────────────────────────────────────── */

  function fitCanvas(canvas, w, h) {
    var lw = w > 0 ? Number(w) : 900;
    var lh = h > 0 ? Number(h) : 600;
    var dpr = clamp(Number(global.devicePixelRatio) || 1, 1, 2);
    canvas.width = Math.round(lw * dpr);
    canvas.height = Math.round(lh * dpr);
    canvas.setAttribute('data-sim-w', String(lw));
    canvas.setAttribute('data-sim-h', String(lh));
    var ctx = canvas.getContext('2d');
    if (ctx && ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: lw, h: lh, dpr: dpr };
  }

  /* ── plot: up to three series against time, on a canvas ──────────── */

  var PLOT_DASHES = [[], [10, 6], [2, 5]];

  function niceTop(v) {
    var C = global.ChartSvg;
    if (C && typeof C.niceMax === 'function') return C.niceMax(v);
    if (!(v > 0)) return 1;
    var mag = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var norm = v / mag;
    return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  }

  /* The axes a set of samples needs: x over the last `window` seconds (or the
     whole run), y from 0 up, or the same distance either side of 0 when any
     value is negative. Pure. */
  function plotRange(data, keys, windowSec) {
    var list = data || [];
    var x1 = list.length ? list[list.length - 1].t : 0;
    var x0 = list.length ? list[0].t : 0;
    if (windowSec > 0) { x1 = Math.max(x1, windowSec); x0 = x1 - windowSec; }
    if (!(x1 > x0)) x1 = x0 + 1;
    var top = 0, below = false;
    list.forEach(function (rec) {
      if (rec.t < x0 - EPS) return;
      (keys || []).forEach(function (k) {
        var v = rec.vals ? rec.vals[k] : undefined;
        if (typeof v !== 'number' || !isFinite(v)) return;
        if (v < 0) below = true;
        if (Math.abs(v) > top) top = Math.abs(v);
      });
    });
    var y1 = niceTop(top);
    return { x0: x0, x1: x1, y0: below ? -y1 : 0, y1: y1 };
  }

  function plot(canvas, opts) {
    var o = opts || {};
    var series = (o.series || []).filter(Boolean);
    if (series.length > 3) throw new Error('SimKit.plot draws at most three series; it was given ' + series.length);
    var fit = fitCanvas(canvas, o.w > 0 ? o.w : 900, o.h > 0 ? o.h : 300);
    var ctx = fit.ctx, W = fit.w, H = fit.h;
    var font = o.font > 0 ? Number(o.font) : 18;
    var keys = series.map(function (s) { return s.key; });
    if (!canvas.hasAttribute('role')) canvas.setAttribute('role', 'img');
    if (!canvas.hasAttribute('aria-label')) {
      canvas.setAttribute('aria-label', 'Graph of ' + series.map(function (s) { return s.label || s.key; }).join(', ') +
        ' against ' + (o.xLabel || 'time'));
    }
    var lastRange = null;

    function num(v) {
      var C = global.ChartSvg;
      return C && typeof C.formatNum === 'function' ? C.formatNum(v) : String(tidy(v, 2));
    }
    function draw(data, d) {
      var list = data || [];
      var ink = (global.getComputedStyle ? global.getComputedStyle(canvas).color : '') || '#000';
      var r = plotRange(list, keys, o.window);
      lastRange = r;
      /* legendRows: one line of the legend per series, down the top right, for a plot drawn narrow (ML-85) */
      var rows = !!o.legendRows;
      var left = font * 3.4, right = font * 0.8, top = rows ? font * (1.25 * series.length + 0.45) : font * 1.7, bottom = font * 2.6;
      var pw = W - left - right, ph = H - top - bottom;
      function px(t) { return left + (t - r.x0) / (r.x1 - r.x0) * pw; }
      function py(v) { return top + (r.y1 - v) / (r.y1 - r.y0) * ph; }
      ctx.clearRect(0, 0, W, H);
      ctx.font = font + 'px system-ui, sans-serif';
      ctx.fillStyle = ink; ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5; ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(left, top); ctx.lineTo(left, top + ph); ctx.lineTo(left + pw, top + ph);
      if (r.y0 < 0) { ctx.moveTo(left, py(0)); ctx.lineTo(left + pw, py(0)); }
      ctx.stroke();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
      ctx.fillText(num(r.y1), left - 6, top);
      ctx.fillText(num(r.y0), left - 6, top + ph);
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.fillText(num(tidy(r.x0, 2)), left, top + ph + 6);
      ctx.textAlign = 'right';
      ctx.fillText(num(tidy(r.x1, 2)), left + pw, top + ph + 6);
      ctx.textAlign = 'center';
      if (o.xLabel) ctx.fillText(String(o.xLabel), left + pw / 2, top + ph + 6);
      if (o.yLabel) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(String(o.yLabel), 4, 0); }
      /* the series: colour is one signal, the dash a second */
      var lx = W - right;
      series.forEach(function (s, i) {
        var dash = s.dash || PLOT_DASHES[i];
        ctx.strokeStyle = s.color || ink;
        ctx.lineWidth = 3;
        ctx.setLineDash(dash);
        ctx.beginPath();
        var pen = false;
        list.forEach(function (rec) {
          var v = rec.vals ? rec.vals[s.key] : undefined;
          if (rec.t < r.x0 - EPS || typeof v !== 'number' || !isFinite(v)) { pen = false; return; }
          if (pen) ctx.lineTo(px(rec.t), py(v)); else ctx.moveTo(px(rec.t), py(v));
          pen = true;
        });
        ctx.stroke();
        /* the legend, right to left along the top */
        var label = String(s.label || s.key);
        var ly = rows ? i * font * 1.25 : 0;
        if (rows) lx = W - right;
        ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillStyle = ink;
        ctx.fillText(label, lx, ly);
        lx -= ctx.measureText(label).width + 6;
        ctx.beginPath(); ctx.moveTo(lx - 34, ly + font * 0.55); ctx.lineTo(lx, ly + font * 0.55); ctx.stroke();
        lx -= 34 + font;
      });
      ctx.setLineDash([]);
      var cursor = d && d.cursor !== undefined ? d.cursor : o.cursor;
      if (typeof cursor === 'number' && cursor >= r.x0 && cursor <= r.x1) {
        ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px(cursor), top); ctx.lineTo(px(cursor), top + ph); ctx.stroke();
      }
      return r;
    }
    draw([]);
    return {
      el: canvas,
      draw: draw,
      range: function () { return lastRange; }
    };
  }

  /* ── snapshot: the stage as a PNG ────────────────────────────────── */

  /* What a standalone SVG loses with the page's stylesheet, and so what is
     written onto each node of a copy. */
  var SVG_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap',
    'stroke-linejoin', 'stroke-opacity', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style',
    'text-anchor', 'dominant-baseline', 'visibility', 'display', 'marker-start', 'marker-mid', 'marker-end',
    /* a halo is text stroked in the card colour and painted stroke first; without this a copy paints the
       halo over the letters */
    'paint-order'];
  var SVG_NS = 'http://www.w3.org/2000/svg';
  /* presentation attributes whose value may be url(#id) */
  var URL_ATTRS = ['marker-start', 'marker-mid', 'marker-end', 'fill', 'stroke', 'clip-path', 'mask', 'filter'];
  /* url(#id), url('#id') and url("#id") of each id in `ids`, with any address
     before the # that a computed value may carry, become url("#<prefix>id") */
  function renameUrls(text, ids, prefix) {
    return String(text).replace(/url\(\s*(["']?)([^"')]*)#([^"')\s]+)\1\s*\)/g, function (all, q, before, id) {
      return ids.indexOf(id) >= 0 ? 'url("#' + prefix + id + '")' : all;
    });
  }

  function svgSize(svgEl) {
    var vb = svgEl.viewBox && svgEl.viewBox.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) return { w: vb.width, h: vb.height };
    var r = svgEl.getBoundingClientRect();
    return { w: Math.round(r.width) || 900, h: Math.round(r.height) || 600 };
  }

  /* A copy of an <svg> that draws the same with no stylesheet: each node
     carries its computed paint. CSS variables do not survive a standalone
     SVG, and neither does a class. `prefix` renames every id (and what
     points at one), for a copy that goes back into the same document. */
  function styledClone(svgEl, prefix) {
    var copy = svgEl.cloneNode(true);
    var from = [svgEl].concat([].slice.call(svgEl.querySelectorAll('*')));
    var to = [copy].concat([].slice.call(copy.querySelectorAll('*')));
    var ids = [];
    from.forEach(function (node, i) {
      var target = to[i];
      if (!target || !target.style) return;
      var cs = global.getComputedStyle(node);
      SVG_PROPS.forEach(function (p) {
        var v = cs.getPropertyValue(p);
        if (!v || (v === 'none' && p.indexOf('marker') === 0)) return;
        /* visibility only where a node differs from its parent's. On a Ctrl+P the
           copy is made on beforeprint, after a print rule (print-area.css's
           `body * { visibility: hidden }`) has hidden every node of the page; written
           inline, that hid the whole picture on paper. What a sim hides on purpose
           still differs from its parent and is kept. */
        if (p === 'visibility' && node.parentNode && node.parentNode.nodeType === 1 &&
            global.getComputedStyle(node.parentNode).getPropertyValue('visibility') === v) return;
        target.style.setProperty(p, v);
      });
      target.removeAttribute('class');
      target.removeAttribute('tabindex');
      if (target.id) ids.push(target.id);
    });
    to.forEach(function (target) {
      if (!target.style) return;
      if (prefix) {
        if (target.id) target.id = prefix + target.id;
        ['href', 'xlink:href', 'aria-describedby', 'aria-labelledby'].forEach(function (a) {
          var v = target.getAttribute(a);
          if (v === null) return;
          if (a.indexOf('href') >= 0) { if (v.charAt(0) === '#') target.setAttribute(a, '#' + prefix + v.slice(1)); }
          else target.removeAttribute(a);
        });
      }
      /* every url(#id) that names an id in the copy: in the style the copy carries
         and in the attributes that point at one (an arrowhead's marker-end, a
         gradient fill). Renamed with the prefix, and with any page address a
         computed value carried taken off, so a standalone copy still finds it. */
      ['style'].concat(URL_ATTRS).forEach(function (a) {
        var v = target.getAttribute(a);
        if (v && v.indexOf('url(') >= 0) target.setAttribute(a, renameUrls(v, ids, prefix || ''));
      });
    });
    var size = svgSize(svgEl);
    copy.setAttribute('xmlns', SVG_NS);
    copy.setAttribute('width', String(size.w));
    copy.setAttribute('height', String(size.h));
    if (!copy.getAttribute('viewBox')) copy.setAttribute('viewBox', '0 0 ' + size.w + ' ' + size.h);
    copy.style.setProperty('display', 'block');
    return { el: copy, w: size.w, h: size.h };
  }

  function needChart() {
    var C = global.ChartSvg;
    if (!C || typeof C.toPngBlob !== 'function') throw new Error('SimKit.snapshot needs _shared/chart-svg.js loaded before it');
    return C;
  }
  function svgToBlob(svgEl) {
    return new global.Promise(function (resolve, reject) {
      var C = needChart();
      var c = styledClone(svgEl);
      var text = new global.XMLSerializer().serializeToString(c.el);
      C.toPngBlob(text, c.w, c.h, resolve, function () { reject(new Error('The picture could not be drawn.')); });
    });
  }
  function blobToImage(blob) {
    return new global.Promise(function (resolve, reject) {
      var url = global.URL.createObjectURL(blob);
      var img = new global.Image();
      img.onload = function () { global.URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { global.URL.revokeObjectURL(url); reject(new Error('The picture could not be read back.')); };
      img.src = url;
    });
  }
  function canvasToBlob(canvas) {
    return new global.Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('The picture could not be saved.')); }, 'image/png');
    });
  }
  function canvasSize(c) {
    var w = Number(c.getAttribute('data-sim-w')), h = Number(c.getAttribute('data-sim-h'));
    if (w > 0 && h > 0) return { w: w, h: h };
    var r = c.getBoundingClientRect();
    return { w: Math.round(r.width) || c.width, h: Math.round(r.height) || c.height };
  }
  var CAPTION_H = 44;

  /* layers: [{ source: an image or a canvas, x, y, w, h }] in logical px, onto
     one canvas `scale` times that size, on `background`, a caption under it. */
  function compose(layers, w, h, o) {
    var scale = o.scale > 0 ? Number(o.scale) : 2;
    var caption = o.caption === undefined || o.caption === null ? '' : String(o.caption);
    var out = doc.createElement('canvas');
    out.width = Math.round(w * scale);
    out.height = Math.round((h + (caption ? CAPTION_H : 0)) * scale);
    var ctx = out.getContext('2d');
    ctx.fillStyle = o.background || '#fff';
    ctx.fillRect(0, 0, out.width, out.height);
    layers.forEach(function (l) { ctx.drawImage(l.source, l.x * scale, l.y * scale, l.w * scale, l.h * scale); });
    if (caption) {
      ctx.fillStyle = '#111';
      ctx.font = (20 * scale) + 'px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(caption, 12 * scale, (h + CAPTION_H / 2) * scale, (w - 24) * scale);
    }
    return canvasToBlob(out);
  }
  function plainShot(o) {
    return !o.caption && (o.scale === undefined || o.scale === 2) && (!o.background || o.background === '#fff');
  }

  var snapshot = {
    /* An <svg> as a PNG, `scale` (2) times its viewBox: a 900x600 stage is 1800x1200. */
    svg: function (svgEl, opts) {
      var o = opts || {};
      var size = svgSize(svgEl);
      return svgToBlob(svgEl).then(function (blob) {
        if (plainShot(o)) return blob;
        return blobToImage(blob).then(function (img) {
          return compose([{ source: img, x: 0, y: 0, w: size.w, h: size.h }], size.w, size.h, o);
        });
      });
    },
    canvas: function (canvasEl, opts) {
      var size = canvasSize(canvasEl);
      return compose([{ source: canvasEl, x: 0, y: 0, w: size.w, h: size.h }], size.w, size.h, opts || {});
    },
    /* Every <svg> and <canvas> inside the stage, each where it is on screen. */
    stage: function (stageEl, opts) {
      var o = opts || {};
      var box = stageEl.getBoundingClientRect();
      var parts = [].slice.call(stageEl.querySelectorAll('svg, canvas')).filter(function (n) {
        var r = n.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !(n.parentNode && n.parentNode.closest && n.parentNode.closest('svg'));
      });
      return global.Promise.all(parts.map(function (n) {
        var r = n.getBoundingClientRect();
        var place = { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
        if (String(n.tagName).toLowerCase() === 'canvas') { place.source = n; return place; }
        return svgToBlob(n).then(blobToImage).then(function (img) { place.source = img; return place; });
      })).then(function (layers) {
        /* width: the logical width of the picture, when the stage is drawn smaller than it is meant */
        var k = o.width > 0 && box.width > 0 ? o.width / box.width : 1;
        layers.forEach(function (l) { l.x *= k; l.y *= k; l.w *= k; l.h *= k; });
        return compose(layers, box.width * k, box.height * k, o);
      });
    },
    /* Download it. source is an <svg>, a <canvas>, or the stage element. */
    save: function (source, opts) {
      var o = opts || {};
      var tag = String(source.tagName).toLowerCase();
      var job = tag === 'svg' ? snapshot.svg(source, o) : tag === 'canvas' ? snapshot.canvas(source, o) : snapshot.stage(source, o);
      var name = String(o.filename === undefined || o.filename === null ? '' : o.filename)
        .replace(/\.png$/i, '').replace(/[^\w\- ]+/g, '').replace(/\s+/g, ' ').trim() || 'simulation';
      return job.then(function (blob) {
        needChart().downloadBlob(blob, name + '.png');
        if (o.announcer && typeof o.announcer.announce === 'function') o.announcer.announce('Saved ' + name + '.png');
        return blob;
      });
    }
  };

  /* ── state: what a share link carries ────────────────────────────── */

  /* Only what a link should hold: finite numbers, strings and booleans. */
  function plainValues(obj) {
    var out = {};
    if (!obj || typeof obj !== 'object') return out;
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v))) out[k] = v;
    });
    return out;
  }

  function state(opts) {
    var o = opts || {};
    var param = o.param || 'sim';
    var schema = o.schema === undefined || o.schema === null ? 1 : o.schema;
    function need() {
      var Sh = global.Share;
      if (!Sh || typeof Sh.mount !== 'function') throw new Error('SimKit.state needs _shared/share.js (and state-link.js) loaded before it');
      return Sh;
    }
    function note(text, isError) { if (typeof o.onMessage === 'function') o.onMessage(text, !!isError); }
    /* The gate the teacher's question lives in: the page's, else the last one made. */
    function gateNow() { return o.gate !== undefined ? o.gate : lastGate; }
    function payload() {
      var values = plainValues(typeof o.get === 'function' ? o.get() : {});
      var g = gateNow();
      var c = g && typeof g.custom === 'function' ? g.custom() : null;
      if (c) {
        RESERVED_KEYS.forEach(function (k) { delete values[k]; });
        var mine = customValues(c);
        Object.keys(mine).forEach(function (k) { values[k] = mine[k]; });
      }
      return { schema: schema, values: values };
    }
    /* What a payload holds: { clean, custom }. clean is what the sim's validate() clamped (the
       reserved keys of the teacher's question are taken off first); null when it is not this
       sim's, not this schema, or validate() said no. */
    function inspect(p) {
      if (!p || typeof p !== 'object' || p.schema !== schema) return null;
      if (!p.values || typeof p.values !== 'object' || Array.isArray(p.values)) return null;
      if (typeof o.validate !== 'function') return null;
      var split = splitCustom(plainValues(p.values));
      var clean = o.validate(split.rest);
      return clean && typeof clean === 'object' ? { clean: clean, split: split } : null;
    }
    function check(p) {
      var got = inspect(p);
      return got ? got.clean : null;
    }
    /* After the sim has its setup: the teacher's question into the gate, or a word that it was left out. */
    function takeCustom(split) {
      if (!split.found) return;
      var g = gateNow();
      if (split.custom) {
        if (g && typeof g.addCustom === 'function') g.addCustom(split.custom);
        else note('This sim has no Predict panel, so the teacher\'s question in this link was left out. The rest of the setup is open.', false);
      } else {
        note('The teacher\'s question in this link was not valid, so it was left out. The rest of the setup is open.', false);
      }
    }
    function apply(p) {
      var got = inspect(p);
      if (got === null) return false;
      if (typeof o.set === 'function') o.set(got.clean);
      takeCustom(got.split);
      return true;
    }
    function receiver() {
      var got = null;
      return {
        param: param,
        validate: function (p) { got = inspect(p); return got !== null; },
        onState: function () { if (typeof o.set === 'function') o.set(got.clean); takeCustom(got.split); return true; },
        onError: function (message) { note(message, true); }
      };
    }
    return {
      param: param,
      schema: schema,
      payload: payload,
      check: check,
      apply: apply,
      mountShare: function (button) {
        var Sh = need();
        return Sh.mount(button || o.shareButton, {
          getState: payload,
          param: param,
          tool: o.tool,
          title: o.title || 'Share this setup',
          noun: o.noun || 'this setup',
          filename: o.filename || o.tool || 'simulation',
          note: o.note,
          successMessage: o.successMessage,
          onMessage: note
        });
      },
      /* Opens ?sim= if the address has one. true when a setup was applied. */
      receive: function () { return !!need().receive(receiver()); },
      receiveFile: function (file) { return need().receiveFile(file, receiver()); }
    };
  }

  /* ── observationSheet: what a student writes on ──────────────────── */

  var SHEET_PROMPTS = ['My prediction', 'What happened', 'Why'];
  var sheetCount = 0;

  function ruled(into, n) {
    for (var i = 0; i < n; i++) into.appendChild(make('div', 'sim-sheet-line'));
  }
  /* The stage as it is now, in a form that is ready the moment it is in the
     page (Ctrl+P does not wait): an <svg> is copied with its paint written on
     each node, a <canvas> becomes an <img> of its pixels. */
  function sheetPicture(source, alt) {
    var tag = String(source.tagName).toLowerCase();
    if (tag === 'canvas') {
      var img = make('img');
      img.alt = alt;
      img.src = source.toDataURL('image/png');
      return img;
    }
    if (tag === 'svg' && typeof source.cloneNode === 'function' && global.getComputedStyle) {
      sheetCount += 1;
      var copy = styledClone(source, 'sim-sheet-' + sheetCount + '-').el;
      copy.removeAttribute('width');
      copy.removeAttribute('height');
      copy.setAttribute('role', 'img');
      copy.setAttribute('aria-label', alt);
      [].slice.call(copy.querySelectorAll('[role], [aria-label], [aria-roledescription], [aria-valuenow], [aria-valuemin], [aria-valuemax], [aria-valuetext], [aria-orientation], [aria-hidden]')).forEach(function (n) {
        ['role', 'aria-label', 'aria-roledescription', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext', 'aria-orientation', 'aria-hidden'].forEach(function (a) { n.removeAttribute(a); });
      });
      return copy;
    }
    return source;   // an element the sim made itself
  }

  /* The teacher's question as a student sees it: the question, the choices lettered, "Circle one."
     and two ruled lines. The right answer and the why stay off the paper. */
  function customBlock(c) {
    var block = make('div', 'sim-sheet-custom');
    var q = make('p', 'sim-sheet-q');
    q.appendChild(make('strong', '', 'Teacher\'s question: '));
    q.appendChild(make('span', '', c.question));
    block.appendChild(q);
    var list = make('ul', 'sim-sheet-choices');
    c.choices.forEach(function (t, i) {
      var li = make('li');
      li.appendChild(make('span', 'sim-sheet-letter', LETTERS[i]));
      li.appendChild(make('span', 'sim-sheet-choice-text', t));
      list.appendChild(li);
    });
    list.appendChild(make('li', 'sim-sheet-circle', '(circle one)'));
    block.appendChild(list);
    ruled(block, 2);
    return block;
  }
  function hasClassName(n, c) { return !!n && String(n.className || '').split(/\s+/).indexOf(c) >= 0; }
  /* A sheet the page built, with the teacher's question put in after its prompts. */
  function addCustomTo(sheet, c) {
    var kids = sheet.children ? [].slice.call(sheet.children) : [];
    for (var i = 0; i < kids.length; i++) if (hasClassName(kids[i], 'sim-sheet-custom')) return;
    var block = customBlock(c);
    var after = null;
    var vocab = null;
    kids.forEach(function (k) {
      if (hasClassName(k, 'sim-sheet-prompt')) after = k;
      if (hasClassName(k, 'sim-sheet-vocab') && !vocab) vocab = k;
    });
    var before = after ? kids[kids.indexOf(after) + 1] : vocab;
    if (before && typeof sheet.insertBefore === 'function') sheet.insertBefore(block, before);
    else sheet.appendChild(block);
    if (!hasClassName(sheet, 'sim-sheet-tight')) sheet.className = String(sheet.className || '') + ' sim-sheet-tight';
  }

  function observationSheet(spec) {
    var s = spec || {};
    var root = make('div', 'sim-sheet');
    root.appendChild(make('h1', 'sim-sheet-title', s.title || 'Observation sheet'));
    var who = make('p', 'sim-sheet-who');
    [['Name', 'sim-sheet-blank sim-sheet-blank-long'], ['Date', 'sim-sheet-blank']].forEach(function (pair) {
      var item = make('span', 'sim-sheet-field');
      item.appendChild(make('span', '', pair[0]));
      item.appendChild(make('span', pair[1]));
      who.appendChild(item);
    });
    root.appendChild(who);
    if (s.learningGoal) {
      var goal = make('p', 'sim-sheet-goal');
      goal.appendChild(make('strong', '', 'Learning goal: '));
      goal.appendChild(make('span', '', s.learningGoal));
      root.appendChild(goal);
    }
    /* the setup and the picture share a row, so the sheet stays one page */
    var top = make('div', 'sim-sheet-top');
    if (s.setup && s.setup.length) {
      var setup = make('table', 'sim-sheet-table sim-sheet-setup');
      setup.appendChild(make('caption', '', 'Setup'));
      var body = make('tbody');
      s.setup.forEach(function (row) {
        if (!row) return;
        var tr = make('tr');
        var th = make('th', '', row.label);
        th.setAttribute('scope', 'row');
        tr.appendChild(th);
        tr.appendChild(make('td', '', row.value));
        body.appendChild(tr);
      });
      setup.appendChild(body);
      top.appendChild(setup);
    }
    if (s.picture) {
      var fig = make('div', 'sim-sheet-picture');
      fig.appendChild(sheetPicture(s.picture, s.pictureAlt || 'The simulation as it was set up'));
      top.appendChild(fig);
    }
    if (top.children.length) root.appendChild(top);
    (s.prompts === undefined ? SHEET_PROMPTS : s.prompts || []).forEach(function (p) {
      if (!p) return;
      var label = typeof p === 'string' ? p : p.label;
      var n = typeof p === 'object' && p.lines >= 0 ? Math.floor(p.lines) : 2;
      var block = make('div', 'sim-sheet-prompt');
      block.appendChild(make('h2', 'sim-sheet-h', label));
      ruled(block, n);
      root.appendChild(block);
    });
    var mine = s.custom ? cleanCustom({ question: s.custom.question, choices: s.custom.choices, answer: 0 }) : null;
    if (mine) { root.appendChild(customBlock(mine)); root.className += ' sim-sheet-tight'; }
    (s.tables || []).forEach(function (t) {
      if (!t) return;
      var table = make('table', 'sim-sheet-table sim-sheet-data');
      if (t.caption) table.appendChild(make('caption', '', t.caption));
      var head = make('thead');
      var hr = make('tr');
      (t.cols || []).forEach(function (c) {
        var th = make('th', '', c);
        th.setAttribute('scope', 'col');
        hr.appendChild(th);
      });
      head.appendChild(hr);
      table.appendChild(head);
      var tb = make('tbody');
      var rows = typeof t.rows === 'number' ? [] : (t.rows || []);
      var count = typeof t.rows === 'number' ? Math.max(0, Math.floor(t.rows)) : rows.length;
      for (var i = 0; i < count; i++) {
        var tr = make('tr');
        for (var j = 0; j < (t.cols || []).length; j++) {
          var cell = rows[i] ? rows[i][j] : undefined;
          tr.appendChild(make('td', '', cell === undefined || cell === null ? '' : cell));
        }
        tb.appendChild(tr);
      }
      table.appendChild(tb);
      root.appendChild(table);
    });
    if (s.lines > 0) {
      var notes = make('div', 'sim-sheet-prompt');
      notes.appendChild(make('h2', 'sim-sheet-h', 'Notes'));
      ruled(notes, Math.floor(s.lines));
      root.appendChild(notes);
    }
    if (s.vocab && s.vocab.length) {
      var box = make('div', 'sim-sheet-vocab');
      box.appendChild(make('h2', 'sim-sheet-h', 'Word box'));
      var words = make('ul', 'sim-sheet-words');
      s.vocab.forEach(function (w) { if (w) words.appendChild(make('li', '', w)); });
      box.appendChild(words);
      root.appendChild(box);
    }
    return root;
  }

  /* ── mountPrint: the sheet on paper, and its preview ─────────────── */

  function mountPrint(printBtn, previewBtn, build, opts) {
    var o = opts || {};
    var PK = global.PrintKit;
    if (!PK || typeof PK.setPage !== 'function') throw new Error('SimKit.mountPrint needs _shared/print-kit.js loaded before it');
    var area = o.area || doc.getElementById('printArea');
    if (!area) throw new Error('SimKit.mountPrint needs an element with id="printArea", a direct child of <body>');
    var fresh = false;        // a button built the sheet a moment ago; Ctrl+P did not
    function gateNow() { return o.gate !== undefined ? o.gate : lastGate; }
    PK.setPage({ paper: 'letter', orientation: 'portrait', margin: '0.5in' });

    function render() {
      while (area.firstChild) area.removeChild(area.firstChild);
      var sheet = build();
      var g = gateNow();
      var c = sheet && g && typeof g.custom === 'function' ? g.custom() : null;
      if (c) addCustomTo(sheet, c);
      if (sheet) area.appendChild(sheet);
      return sheet;
    }
    function print() {
      render();
      fresh = true;
      try { global.print(); } finally { fresh = false; }
    }
    function preview() {
      render();
      return PK.preview({ trigger: previewBtn, onPrint: print });
    }
    /* Ctrl+P presses no button: the sheet is built for it here. */
    function onBeforePrint() { if (!fresh) render(); }
    if (printBtn) printBtn.addEventListener('click', print);
    if (previewBtn) previewBtn.addEventListener('click', preview);
    if (global.addEventListener) global.addEventListener('beforeprint', onBeforePrint);
    return {
      area: area,
      render: render,
      print: print,
      preview: preview,
      destroy: function () {
        if (printBtn) printBtn.removeEventListener('click', print);
        if (previewBtn) previewBtn.removeEventListener('click', preview);
        if (global.removeEventListener) global.removeEventListener('beforeprint', onBeforePrint);
      }
    };
  }

  /* ── remote: the phone's pad for a sim (wishlist 2026-12-13 WS02) ──────
       var phone = SimKit.remote({
         title: 'Forces and Motion',
         mount: document.getElementById('phoneRemote'),     // outside #simApp, so never in the fullscreen stage
         loop: loop, gate: gate,
         buttons: { play: $('play'), step: $('step'), reset: $('reset'), ask: $('ask') },   // the page's own buttons
         preset: $('preset'),                               // the "Start from" select, filled already
         reset: false,                                      // only for a sim whose board has no Reset button
         outs: outs, show: ['net', 'accel', 'vel']          // readouts to send (6 at most), or readouts: [{ label, get() }]
       });
     A sim with no loop of the kit's (a drop, a view you move through) leaves loop out and gives its own commands as
     extra: [{ id, label, first: true (top of the pad), whileAsking, run(), el, why, unless() }]; el is the page's own button for it (no run needed: the press is its click):
     when it is off (disabled) the phone is told why (why: 'There are no offspring to clear.'), and an unless() that gives words (a command for another mode of
     the page) refuses with those words; a run() that gives words refuses with them. The same unless() goes on a select of selects. holdPlay: true for a page
     whose Play would draw the answer (095's next arrow): while a question is open Play is refused like Step. words: ['drop the object'] says them in the card's
     note; askLabel / askWords (a string or a list): the words for the page's own "next question" (145: 'Next card'); a select may carry words: 'choose a cell'; step: false (no Step command: 149's dots have nothing to step); noteExtra: one more sentence for the card's note (156: what the phone does not show while its target is hidden); stepUnless(): words when Step would do nothing on the board now, asked before the press; playRefused and stepRefused: the words when Play or Step did nothing (141: 'Take a species out on the board first.'), a string or a function that gives them; selects: [{ id, label, el }] gives another <select> of the page its own command ("Boundary": a choice of its
     own labels, its own change event); stepExtra() adds what else a press depends on (the object in the tank) to the step key. No loop: no Running / Paused row.
     It hands the phone the same panel ProjectorRemote gives the twelve projector tools (a closed <details>; no code and
     no connection until it is opened; a new code after a dropped line; the teacher's focus and caret kept when the phone
     presses something) and fills it with the sim's pad: Play / Pause, Step, Reset, Start from (the select's own labels;
     one command for each <optgroup> if it has them; 40 choices at most and 60 characters each, the rest are not offered),
     Ask the next question and Reveal the answer. A press runs the page's OWN button, so the phone can do nothing the
     board's button cannot. A press that is refused says why on the phone ("Board says").
     NOTHING IS GIVEN AWAY. From the moment a question opens (gate.open is set before the panel is built) until the board
     reveals it, no readout is sent in clear (the phone is told they are hidden), and only Play / Pause (the board's own
     button, which shows nothing the veil hides) and Reveal are done; the rest is refused with the reason. A state is
     never sent from inside the gate's own opening: events wait for the page's handler to finish (a microtask).
     THE STEP is the preset (a counter of the select's changes), the gate (open, revealed) and running or paused:
     never the clock. Play then Play, or a press after the board moved on, is refused as stale.
     PUSHES: a paired phone is told when the sim's state changed, at most twice a second, whenever a phone is connected
     and the tab is visible (the card open or shut), never in a hidden tab; one timer, nothing queued. The first state
     after connecting is always sent. A missing script, or any error here, leaves the page as it is and the card says the
     remote could not be loaded. Pure part: SimKit.remoteSpec(opts). */
  var REMOTE_ROWS = 6, REMOTE_PERIOD = 500, REMOTE_HIDDEN = 'Hidden on the board until it is revealed';
  var REMOTE_ASKING = 'A question is open: reveal it first.';

  function remoteText(v) {
    var s = String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();
    return s.length > 190 ? s.slice(0, 189) + '…' : s;
  }

  /* Every <option> of a select in the order it shows them, optgroups opened up. */
  function flatOptions(sel) {
    if (sel && sel.options && sel.options.length !== undefined) return Array.prototype.slice.call(sel.options);
    var out = [], kids = (sel && sel.children) || [];
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.children && k.children.length && !k.value && String(k.tagName || '').toUpperCase() !== 'OPTION') { for (var j = 0; j < k.children.length; j++) out.push(k.children[j]); } else out.push(k);
    }
    return out;
  }

  /* The choices a select offers: its option labels (the empty "A setup…" left out), in groups when it has them. */
  function remoteChoices(sel) {
    var groups = [], loose = { label: '', items: [] };
    if (!sel || !sel.children) return groups;
    function add(list, opt) {
      var label = remoteText(opt.textContent).slice(0, 60);
      if (opt.value === '' || !label) return;
      for (var i = 0; i < list.items.length; i++) if (list.items[i].label === label) return;
      if (list.items.length < 40) list.items.push({ label: label, value: opt.value });
    }
    var kids = sel.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (String(k.tagName).toLowerCase() === 'optgroup') {
        var g = { label: remoteText(k.getAttribute ? k.getAttribute('label') : k.label).slice(0, 40), items: [] };
        var opts = k.children || [];
        for (var j = 0; j < opts.length; j++) add(g, opts[j]);
        if (g.items.length) groups.push(g);
      } else add(loose, k);
    }
    if (loose.items.length) groups.unshift(loose);
    return groups;
  }

  function remoteWhy(w) { try { return typeof w === 'function' ? w() : w; } catch (e) { return ''; } }

  function remoteSpec(opts) {
    var o = opts || {};
    var lp = o.loop, gate = o.gate, btn = o.buttons || {}, sel = o.preset;
    var commands = [], stateView = [], rows = [];
    var presetSeq = 0;
    var groups = remoteChoices(sel);
    var byCommand = {};
    var says = '', saysAt = '';

    function gated() { return !!gate && gate.open !== null && gate.open !== undefined && !gate.revealed; }
    var has = { reset: !!lp && o.reset !== false, step: !!lp && o.step !== false };
    if (lp) {
      commands.push({ id: 'play', label: 'Play / Pause', group: 'Run' });
      if (has.step) commands.push({ id: 'step', label: 'Step', group: 'Run' });   // step: false for a sim whose loop has nothing to step (149)
      if (has.reset) commands.push({ id: 'reset', label: 'Reset', group: 'Run' });   // reset: false for a sim whose board has no Reset
    }
    /* other selects of the page ("Boundary", "View"): one command each, a choice of the select's own labels */
    var selMap = {};
    (o.selects || []).forEach(function (sx) {
      if (!sx || !sx.el || typeof sx.id !== 'string') return;
      var items = [], os = flatOptions(sx.el);                // one flat list, in the order the select shows them (optgroups are not split)
      for (var oi = 0; oi < os.length && items.length < 40; oi++) {
        var ol = remoteText(os[oi].textContent).slice(0, 60), dup = false;
        if (os[oi].value === '' || !ol) continue;
        items.forEach(function (x) { if (x.label === ol) dup = true; });
        if (!dup) items.push({ label: ol, value: os[oi].value });
      }
      if (!items.length) return;
      var id = 'select-' + sx.id;
      selMap[id] = { el: sx.el, items: items, unless: sx.unless };
      commands.push({ id: id, label: remoteText(sx.label).slice(0, 60) || 'Choose', group: sx.group || 'Setup',
        arg: { kind: 'choice', choices: items.map(function (x) { return x.label; }) } });
      if (sx.el.addEventListener) sx.el.addEventListener('change', function () { presetSeq += 1; });
    });
    groups.forEach(function (g, i) {
      var id = i === 0 ? 'preset' : 'preset-' + (i + 1);
      byCommand[id] = g;
      commands.push({ id: id, label: g.label ? 'Start from: ' + g.label : 'Start from', group: 'Start from',
        arg: { kind: 'choice', choices: g.items.map(function (x) { return x.label; }) } });
    });
    if (gate) {
      commands.push({ id: 'ask', label: remoteText(o.askLabel).slice(0, 60) || 'Ask the next question', group: 'Question' });
      commands.push({ id: 'reveal', label: 'Reveal the answer', group: 'Question' });
    }
    var extra = {}, firsts = [];
    (o.extra || []).forEach(function (c) {
      if (!c || typeof c.id !== 'string') return;
      extra[c.id] = c;
      var cmd = { id: c.id, label: c.label, group: c.group || 'More' };
      if (c.arg) cmd.arg = c.arg;
      if (c.confirm) cmd.confirm = c.confirm;
      if (c.first === true) firsts.push(cmd); else commands.push(cmd);   // first: true puts it at the top of the pad (a sim with no loop)
    });
    commands = firsts.concat(commands);

    if (lp) stateView.push({ key: 'run', label: 'Sim' });             // a sim with no loop of the kit's has no Running / Paused
    if (gate) stateView.push({ key: 'ask', label: 'Question' });
    if (o.outs && o.show) {
      o.show.slice(0, REMOTE_ROWS).forEach(function (id) {
        var row = o.outs.el.querySelector('[data-sim-readout="' + id + '"]');
        var dt = row && row.querySelector('dt');
        rows.push({ label: dt ? dt.textContent : String(id), get: function () { return o.outs.text(id); } });
      });
    }
    (o.readouts || []).forEach(function (r) { if (rows.length < REMOTE_ROWS && r && typeof r.get === 'function') rows.push(r); });
    rows = rows.slice(0, REMOTE_ROWS);
    rows.forEach(function (r, i) { stateView.push({ key: 'r' + i, label: remoteText(r.label).slice(0, 60) || 'Value ' + (i + 1) }); });
    stateView.push({ key: 'says', label: 'Board says' });

    /* The words of the note above the code: only what this sim's pad has. */
    var what = (o.words || []).map(String);                    // the page's own extra commands, in its own words ('drop the object')
    if (lp) { what.push('play or pause'); if (has.step) what.push('step'); if (has.reset) what.push('reset'); }
    if (groups.length) what.push('start from a setup');
    (o.selects || []).forEach(function (sx) { if (selMap['select-' + (sx && sx.id)]) what.push(sx.words || 'choose the ' + remoteText(sx.label).toLowerCase()); });
    if (gate) { [].concat(o.askWords || ['ask a question', 'reveal the answer']).forEach(function (w) { what.push(w); }); }
    function note() {
      var t = 'Pair a phone to ' + what.join(', ').replace(/, ([^,]*)$/, ' and $1') + ' from your seat. ';
      if (gate) t += 'While a question is open, the phone shows no readout the board is hiding. ';
      if (o.noteExtra) t += remoteText(o.noteExtra) + ' ';      // a page with a hidden thing of its own (156's target) says what the phone does not show
      t += 'Pair it before you go fullscreen (this card is not on the full-screen stage); the phone keeps working in fullscreen. ' +
        'If the link drops, it does not come back by itself: scan the new code the board shows.';
      return t;
    }

    function state() {
      var out = {};
      if (lp) out.run = lp.running ? 'Running' : 'Paused';
      var asking = gated();
      if (gate) {
        out.ask = gate.open === null || gate.open === undefined ? 'No question open'
          : gate.revealed ? 'The board has shown the answer' : 'Open on the board: ' + remoteText(gate.question);
      }
      rows.forEach(function (r, i) {
        var v;
        if (asking) v = REMOTE_HIDDEN;
        else { try { v = remoteText(r.get()); } catch (e) { v = ''; } }
        out['r' + i] = v;
      });
      if (says && saysAt !== stepKey()) says = '';            // the board has moved on: the reason is no longer true
      out.says = says;
      return out;
    }
    function stepKey() {
      var key = [presetSeq, gate ? [gate.open === undefined ? null : gate.open, !!gate.revealed] : 0, lp ? !!lp.running : 0];
      /* stepExtra(): what else a press depends on in a sim with no loop (the object in the tank, the view), never the clock and never an answer */
      if (typeof o.stepExtra === 'function') { try { key.push(o.stepExtra()); } catch (e) { key.push(null); } }
      return JSON.stringify(key);
    }
    function press(el, fallback) {
      if (el && typeof el.click === 'function') { if (el.disabled) return false; el.click(); return true; }
      if (typeof fallback === 'function') { fallback(); return true; }
      return false;
    }
    function refuse(why) { says = why; saysAt = stepKey(); return false; }
    function done(r) { if (r !== false) says = ''; return r; }
    function onCommand(id, arg) {
      if (id === 'reveal') {
        if (!gate || !gated()) return refuse('There is no question to reveal.');
        return done(!!gate.reveal() || refuse('The board did not reveal it.'));
      }
      var xc = extra[id];
      /* A question is open: only the board's own Play / Pause (it shows nothing the veil hides) and Reveal are done. */
      if (gated() && (id !== 'play' || o.holdPlay === true) && !(xc && xc.whileAsking === true)) return refuse(REMOTE_ASKING);
      if (id === 'ask') {
        if (!gate) return refuse('This sim has no questions.');
        press(btn.ask, function () { gate.next(); });
        return done(gate.open !== null && gate.open !== undefined || refuse('The board did not open a question.'));
      }
      if (xc) {
        var why = typeof xc.unless === 'function' ? xc.unless() : '';
        if (why) return refuse(String(why));
        if (xc.el && xc.el.disabled) return refuse((typeof xc.why === 'function' ? xc.why() : xc.why) || 'That button is off on the board now.');
        var res = typeof o.onCommand === 'function' ? o.onCommand(id, arg)
          : typeof xc.run === 'function' ? xc.run(arg)
          : xc.el && typeof xc.el.click === 'function' ? (xc.el.click(), true) : refuse('Not done.');
        if (typeof res === 'string') return refuse(res);      // a run() that says why it did nothing
        if (res === false) return refuse('Nothing happened on the board.');      // never leave the last reason standing for a press that did nothing
        return done(res);
      }
      if (id === 'play' && lp) {
        var was = lp.running;
        press(btn.play, function () { lp.toggle(); });
        return done(lp.running !== was || refuse(remoteWhy(o.playRefused) || 'The run is at its end: Reset or pick a setup.'));
      }
      if (id === 'step' && lp && has.step) {
        var swhy0 = typeof o.stepUnless === 'function' ? o.stepUnless() : '';      // a Step that would do nothing says why (141: nothing taken out, the ripple settled)
        if (swhy0) return refuse(String(swhy0));
        /* a page's Step may be its own (an eighth of a cycle, a phase), so the loop's count is not the proof: the press is */
        return done(press(btn.step, function () { lp.step(); }) || refuse(remoteWhy(o.stepRefused) || 'The board’s Step button is not available now.'));
      }
      if (id === 'reset' && lp && has.reset) return done(press(btn.reset, function () { lp.reset(); }) || refuse('The board’s Reset button is not available now.'));
      var sm = selMap[id];
      if (sm) {
        var swhy = typeof sm.unless === 'function' ? sm.unless() : '';
        if (swhy) return refuse(String(swhy));
        var pick = null;
        sm.items.forEach(function (x) { if (x.label === arg) pick = x; });
        if (!pick) return refuse('That choice is not in the list.');
        sm.el.value = pick.value;
        if (sm.el.value !== pick.value) return refuse('The board could not take that choice.');
        sm.el.dispatchEvent(typeof global.Event === 'function' ? new global.Event('change', { bubbles: true }) : { type: 'change' });
        return done(true);
      }
      var g = byCommand[id];
      if (g && sel) {
        var hit = null;
        g.items.forEach(function (x) { if (x.label === arg) hit = x; });
        if (!hit) return refuse('That setup is not in the list.');
        sel.value = hit.value;
        if (sel.value !== hit.value) return refuse('The board could not take that setup.');
        var ev = typeof global.Event === 'function' ? new global.Event('change', { bubbles: true }) : { type: 'change' };
        sel.dispatchEvent(ev);
        return done(true);
      }
      return refuse('Not done.');
    }
    if (sel && sel.addEventListener) sel.addEventListener('change', function () { presetSeq += 1; });
    return { commands: commands, stateView: stateView, state: state, stepKey: stepKey, onCommand: onCommand, groups: groups, note: note };
  }

  /* The card when the remote cannot be built: the page goes on without it, and it says so. */
  function remoteMissing(o, why) {
    var host = typeof o.mount === 'string' ? doc.querySelector(o.mount) : o.mount;
    if (!host) host = doc.body;
    var d = doc.createElement('details');
    d.className = 'projector-remote sim-remote';
    d.setAttribute('data-projector-remote', 'panel');
    var sum = doc.createElement('summary');
    sum.textContent = 'Phone remote';
    var p = doc.createElement('p');
    p.className = 'pr-note';
    p.textContent = 'The phone remote could not be loaded on this page, so it cannot pair.';
    d.appendChild(sum); d.appendChild(p);
    host.appendChild(d);
    if (global.console && global.console.warn) global.console.warn('SimKit.remote: ' + why);
    return { details: d, push: function () {}, controller: function () { return null; }, destroy: function () { if (d.parentNode) d.parentNode.removeChild(d); }, missing: true, spec: null };
  }

  function remote(opts) {
    var o = opts || {};
    var PR = global.ProjectorRemote;
    if (!global.Remote || !PR || typeof PR.attach !== 'function') {
      return remoteMissing(o, 'needs _shared/webrtc-pair.js, remote-channel.js, remote.js and projector-remote.js loaded first.');
    }
    var spec, phone;
    try {
      spec = remoteSpec(o);
      phone = PR.attach({
        title: o.title || 'Simulation',
        mount: o.mount,
        joinUrl: o.joinUrl,
        note: spec.note(),
        hostOptions: { commands: spec.commands, stateView: spec.stateView, state: spec.state, stepKey: spec.stepKey, onCommand: spec.onCommand }
      });
    } catch (e) {
      return remoteMissing(o, String((e && e.message) || e));
    }
    phone.details.className += ' sim-remote';
    var timer = null, last = null, lastAt = 0, was = false, offs = [], watched = null;
    function clock() { return global.performance && global.performance.now ? global.performance.now() : Date.now(); }
    function signature() { return JSON.stringify([spec.state(), spec.stepKey()]); }
    /* Tell a connected phone what changed. The first look after a connection sends the state: the hello carried the
       state of its own moment, and anything that changed since is the phone's to hear. */
    function check(force) {
      var c = phone.controller();
      if (!c || c.status() !== 'connected') { was = false; return; }
      if (doc && doc.hidden) return;                       // a hidden tab pushes nothing; the first look after it catches up
      var sig = signature();
      if (was && (sig === last || (!force && clock() - lastAt < REMOTE_PERIOD - 50))) return;
      was = true; last = sig; lastAt = clock();
      phone.push();
    }
    /* A listener on the sim's own events runs inside the page's handler (a question is still opening, a setup half
       applied): the look waits until the handler has finished. */
    function soon() { Promise.resolve().then(function () { check(false); }); }
    function begin() {
      var c = phone.controller();
      if (!c) return;
      if (c !== watched) {
        watched = c;
        /* the hello is sent when the link opens, with the state of that moment: remember it, so a change in the first
           half second is a change the phone has not heard */
        if (c.onStatus) c.onStatus(function (st) { if (st === 'connected') { was = true; last = signature(); lastAt = clock(); } else was = false; });
      }
      if (!timer && !(doc && doc.hidden)) timer = global.setInterval(function () { check(false); }, REMOTE_PERIOD);
    }
    function end() { if (timer) { global.clearInterval(timer); timer = null; } }
    phone.details.addEventListener('toggle', function () { if (phone.details.open) begin(); });
    if (phone.details.open) begin();
    /* Escape in the open card closes it and puts the focus back on its summary (the card has no dialog to dismiss). */
    phone.details.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !phone.details.open || e.defaultPrevented) return;
      var sum = phone.details.querySelector('summary');
      phone.details.open = false;
      if (sum && sum.focus) sum.focus();
      e.preventDefault();
    });
    if (doc && doc.addEventListener) {
      /* the timer follows the tab, not the card: whenever a phone is paired and the tab shows, the card open or shut */
      var vis = function () { if (doc.hidden) end(); else { begin(); soon(); } };
      doc.addEventListener('visibilitychange', vis);
      offs.push(function () { doc.removeEventListener('visibilitychange', vis); });
    }
    ['play', 'pause', 'reset'].forEach(function (t) { if (o.loop && o.loop.on) offs.push(o.loop.on(t, soon)); });
    var base = phone.destroy;
    phone.destroy = function () { end(); offs.forEach(function (f) { f(); }); offs = []; base(); };
    phone.spec = spec;
    return phone;
  }

  global.SimKit = {
    clamp: clamp,
    roundTo: roundTo,
    snapTo: snapTo,
    nudge: nudge,
    fixedStepper: fixedStepper,
    motion: motion,
    drag: drag,
    controls: controls,
    SPEEDS: SPEEDS.slice(),
    loop: loop,
    announcer: announcer,
    readouts: readouts,
    predict: predict,
    mountStage: mountStage,
    fitWidth: fitWidth,
    recorder: recorder,
    table: table,
    mountData: mountData,
    mountWords: mountWords,
    mountPlan: mountPlan,
    fitCanvas: fitCanvas,
    plotRange: plotRange,
    plot: plot,
    snapshot: snapshot,
    state: state,
    observationSheet: observationSheet,
    mountPrint: mountPrint,
    remote: remote,
    remoteSpec: remoteSpec
  };
})(typeof window !== 'undefined' ? window : globalThis);
