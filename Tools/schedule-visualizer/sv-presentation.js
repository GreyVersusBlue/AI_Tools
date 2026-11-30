// sv-presentation.js — the School Layout Visualizer's presentation mode: the `PresentationMode`
// object (enter, exit, toggle, the cycle timer, syncLegend) and its glue, `initPresentationMode()`:
// the Present and Exit buttons, the auto-cycle play and interval controls, the observer that
// keeps the mirrored legend fresh, and the P / Escape keys. Moved out of the page's classic script
// as a view module (rank 140: the wiring at the tenth increment, the object at the eleventh); the
// bodies are the page's, line for line, with `export` on each. The module reads AppState, which
// stays on the page, by bare name at call time, as sv-onboarding.js and sv-apply.js reach the page.
//
// The page's module script copies both exports onto window (so `PresentationMode` is still a bare
// name for a console or a suite; it was a classic-script `const` and is now a window property);
// the page's init() (on DOMContentLoaded, after the module has run) calls initPresentationMode()
// by bare name, as it always did. Nothing else on the page reads PresentationMode.
//
// Its browser check is test/smoke-presentation.mjs.

/* global AppState -- 035's page object, read at call time */

/* ==============================================
   R58 — PRESENTATION MODE (Option P1)
   One-click projector view for the Visualize tab: hides editing chrome via
   body.presentation-mode, mirrors the legend into a floating card, pins the
   congestion summary open, and optionally auto-cycles transition mods.
   All hiding is CSS-only, so exit restores the normal layout; the only
   stateful bit (congestion open/collapsed) is snapshotted and restored.
============================================== */
export const PresentationMode = {
  active: false,
  _prevCongestionOpen: null,
  _cycleTimer: null,

  toggle() { this.active ? this.exit() : this.enter(); },

  enter() {
    if (this.active || AppState.ui.activeTab !== 'visualize') return;
    this.active = true;
    // Snapshot + pin the congestion dock open for the demo.
    this._prevCongestionOpen = AppState.viz.congestionOpen;
    AppState.viz.congestionOpen = true;
    document.getElementById('viz-congestion-panel')?.classList.remove('collapsed');
    document.body.classList.add('presentation-mode');
    this.syncLegend();
    this._dispatchResize();
  },

  exit() {
    if (!this.active) return;
    this.active = false;
    this._stopCycle();
    document.body.classList.remove('presentation-mode');
    // Restore the exact prior congestion dock state.
    if (this._prevCongestionOpen !== null) {
      AppState.viz.congestionOpen = this._prevCongestionOpen;
      document.getElementById('viz-congestion-panel')
        ?.classList.toggle('collapsed', !this._prevCongestionOpen);
      this._prevCongestionOpen = null;
    }
    this._dispatchResize();
  },

  /** Mirror the live legend list into the floating card. */
  syncLegend() {
    if (!this.active) return;
    const src = document.getElementById('viz-legend-list');
    const dst = document.getElementById('pres-legend-list');
    if (src && dst) dst.innerHTML = src.innerHTML;
  },

  _dispatchResize() {
    // Same settle pattern as the blueprint panel toggles: let the layout
    // reflow, then force the canvas fit recalculation.
    setTimeout(() => window.dispatchEvent(new Event('resize')), 240);
  },

  _startCycle() {
    this._stopCycle();
    const sec = parseInt(document.getElementById('pres-cycle-interval')?.value, 10) || 10;
    this._cycleTimer = setInterval(() => this._advanceTransition(), sec * 1000);
    document.getElementById('pres-cycle-play')?.classList.add('active');
    const btn = document.getElementById('pres-cycle-play');
    if (btn) { btn.textContent = '❚❚'; btn.title = 'Pause auto-cycle'; }
  },

  _stopCycle() {
    if (this._cycleTimer) { clearInterval(this._cycleTimer); this._cycleTimer = null; }
    const btn = document.getElementById('pres-cycle-play');
    if (btn) { btn.classList.remove('active'); btn.textContent = '▶'; btn.title = 'Auto-cycle through transitions (off by default)'; }
  },

  /** Advance the transition-mod filter to the next concrete option (wraps). */
  _advanceTransition() {
    const sel = document.getElementById('viz-transition-select');
    if (!sel) return;
    const opts = Array.from(sel.options).filter(o => o.value !== '');
    if (!opts.length) return;
    const idx = opts.findIndex(o => o.value === sel.value);
    sel.value = opts[(idx + 1) % opts.length].value;
    sel.dispatchEvent(new Event('change'));
  },
};

/* ==============================================
   PRESENTATION MODE — the wiring (R58)
=============================================== */
export function initPresentationMode() {
  document.getElementById('viz-present-btn')?.addEventListener('click', () => PresentationMode.enter());
  document.getElementById('pres-exit')?.addEventListener('click', () => PresentationMode.exit());
  document.getElementById('pres-cycle-play')?.addEventListener('click', () => {
    PresentationMode._cycleTimer ? PresentationMode._stopCycle() : PresentationMode._startCycle();
  });
  // Changing the interval while cycling restarts the timer at the new pace.
  document.getElementById('pres-cycle-interval')?.addEventListener('change', () => {
    if (PresentationMode._cycleTimer) PresentationMode._startCycle();
  });

  // Keep the mirrored legend fresh — renderVizLegend rewrites #viz-legend-list,
  // so observe it rather than threading a hook through the renderer.
  const legendSrc = document.getElementById('viz-legend-list');
  if (legendSrc && window.MutationObserver) {
    new MutationObserver(() => PresentationMode.syncLegend())
      .observe(legendSrc, { childList: true, subtree: true });
  }

  // Keyboard: P toggles (Visualize tab, not in a field); Esc exits.
  document.addEventListener('keydown', (e) => {
    if (AppState.ui.activeTab !== 'visualize') return;
    if (e.key === 'Escape') { if (PresentationMode.active) PresentationMode.exit(); return; }
    const t = e.target;
    const tag = (t && t.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
    if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      PresentationMode.toggle();
    }
  });
}
