// _old-page.mjs — a verbatim copy of 072's print and Present markup builders as they were before the layouts
// (v752), taken from the page's own source so a test can prove an old save still prints and presents
// byte for byte. Never "update" this file to follow the page: it is the thing the page is compared to.
//
// Both take the old page's `state` and return the string the old code assigned to innerHTML.

const escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAGE_LABELS = { exposition: 'Exposition', rising: 'Rising Action', climax: 'Climax', falling: 'Falling Action', resolution: 'Resolution' };
const STAGE_POS = { exposition: { left: '0%', top: '82%' }, rising: { left: '12%', top: '38%' }, climax: { left: '41%', top: '2%' }, falling: { left: '68%', top: '38%' }, resolution: { left: '80%', top: '82%' } };

export function oldPrintHtml(state) {
  var title = state.title.trim() || 'Plot Diagram';
  var author = state.author.trim() ? 'by ' + escapeHtml(state.author.trim()) : '';
  var EM_DASH = '—';
  var elementsHtml = '<div class="print-elements">' +
    '<div><b>Characters:</b> ' + escapeHtml(state.characters || EM_DASH) + '</div>' +
    '<div><b>Setting:</b> ' + escapeHtml(state.setting || EM_DASH) + '</div>' +
    '<div><b>Conflict:</b> ' + escapeHtml(state.conflict || EM_DASH) + '</div>' +
    '<div><b>Theme:</b> ' + escapeHtml(state.theme || EM_DASH) + '</div>' +
    '</div>';
  var stagesHtml = Object.keys(STAGE_LABELS).map(function (key) {
    var pos = STAGE_POS[key];
    return '<div class="print-stage-box" style="left:' + pos.left + ';top:' + pos.top + ';">' +
      '<div class="stage-label">' + STAGE_LABELS[key] + '</div><div>' + escapeHtml(state.stages[key] || EM_DASH) + '</div></div>';
  }).join('');
  return '<h1 class="print-title">' + escapeHtml(title) + '</h1>' +
    (author ? '<p class="print-author">' + author + '</p>' : '') +
    elementsHtml +
    '<div class="print-mountain-wrap"><svg style="position:absolute;top:0;left:0;width:100%;height:100%;" viewBox="0 0 1000 340" preserveAspectRatio="none">' +
    '<polyline points="20,300 260,300 500,20 740,300 980,300" fill="none" stroke="#1f3550" stroke-width="4" stroke-linejoin="round"/></svg>' +
    stagesHtml + '</div>';
}

export function oldPresentHtml(state) {
  var title = state.title.trim() || 'Plot Diagram';
  var author = state.author.trim() ? 'by ' + escapeHtml(state.author.trim()) : '';
  var EM_DASH = '—';
  var elementsHtml = '<div class="present-elements">' +
    '<div><b>Characters:</b> ' + escapeHtml(state.characters || EM_DASH) + '</div>' +
    '<div><b>Setting:</b> ' + escapeHtml(state.setting || EM_DASH) + '</div>' +
    '<div><b>Conflict:</b> ' + escapeHtml(state.conflict || EM_DASH) + '</div>' +
    '<div><b>Theme:</b> ' + escapeHtml(state.theme || EM_DASH) + '</div>' +
    '</div>';
  var stagesHtml = Object.keys(STAGE_LABELS).map(function (key) {
    var pos = STAGE_POS[key];
    var raw = state.stages[key] || '';
    var cls = raw.trim() ? 'present-stage-text' : 'present-stage-text empty';
    return '<div class="present-stage-box" style="left:' + pos.left + ';top:' + pos.top + ';">' +
      '<div class="present-stage-label">' + STAGE_LABELS[key] + '</div>' +
      '<div class="' + cls + '">' + escapeHtml(raw || EM_DASH) + '</div></div>';
  }).join('');
  return '<h1 class="present-title">' + escapeHtml(title) + '</h1>' +
    (author ? '<p class="present-author">' + author + '</p>' : '') +
    elementsHtml +
    '<div class="present-mountain-wrap"><svg class="present-mountain-svg" viewBox="0 0 1000 380" preserveAspectRatio="none">' +
    '<polyline points="20,340 260,340 500,40 740,340 980,340" fill="none" stroke="#f4f6fa" stroke-width="4" stroke-linejoin="round"/></svg>' +
    stagesHtml + '</div>';
}
