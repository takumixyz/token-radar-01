// Earlylight's formatting and scoring helpers: the numbers a reader sees, the element
// builder every view uses, and the recomputations that let the page check its own data.
window.TR = window.TR || {};
(function () {
 'use strict';

 function bad(n) { return n === null || n === undefined || !isFinite(n); }

 function fmtUsd(n) {
  if (bad(n)) return 'n/a';
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Math.round(n);
 }
 function fmtPct(n) {
  if (bad(n)) return 'n/a';
  return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
 }
 function fmtAge(days) {
  if (days === null || days === undefined) return 'unknown';
  if (days >= 365) return (days / 365).toFixed(1) + 'y';
  return Math.max(0, Math.round(days)) + 'd';
 }
 function fmtMult(n) {
  if (bad(n)) return 'n/a';
  return n.toFixed(2) + 'x';
 }

 function el(tag, attrs) {
  var node = document.createElement(tag);
  if (attrs) {
   Object.keys(attrs).forEach(function (k) {
    if (k === 'class') node.className = attrs[k];
    else if (k === 'text') node.textContent = attrs[k];
    else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
    else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
   });
  }
  for (var i = 2; i < arguments.length; i++) {
   var child = arguments[i];
   if (child === null || child === undefined) continue;
   if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
   else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
   else node.appendChild(child);
  }
  return node;
 }

 // The model price: TVL x multiple x growth x maturity, recomputed from the row's figures.
 function impliedOf(row) {
  return Math.max(1, Math.round(row.tvl_usd * row.multiple * row.growth_multiplier * row.maturity_multiplier));
 }

 // The headline: the model price slid toward its range's low end by doubt, in log space.
 function headlineOf(row, m) {
  var point = impliedOf(row);
  var doubt = m.shrink_prior / (row.backing + m.shrink_prior);
  var headline = Math.max(1, Math.round(Math.exp((1 - doubt) * Math.log(point) + doubt * Math.log(row.implied_low_usd))));
  return { point: point, doubt: doubt, headline: headline };
 }

 // The confidence grade, recomputed with lib/model.ts's published weights and quartile letters.
 function gradeOf(row, m, bands) {
  var evidence = m.confidence_backing_weight * Math.min(1, Math.log(1 + row.backing) / Math.log(1 + m.confidence_backing_cap));
  var spread = row.implied_low_usd > 0 && row.implied_high_usd > row.implied_low_usd
   ? Math.log(row.implied_high_usd / row.implied_low_usd)
   : Math.log(m.confidence_spread_cap);
  var range = m.confidence_range_weight * Math.max(0, 1 - spread / Math.log(m.confidence_spread_cap));
  var known = function (v) { return v !== null && v !== undefined; };
  var data = m.confidence_data_weight * ((known(row.change_7d) ? 0.5 : 0) + (known(row.age_days) ? 0.5 : 0));
  var record = known(row.age_days) ? m.confidence_age_weight * Math.min(1, Math.log(1 + row.age_days) / Math.log(1 + m.confidence_age_cap_days)) : 0;
  var score = Math.round(evidence + range + data + record);
  var t = bands || { a: 75, b: 55, c: 35 };
  return {
   score: score, grade: score >= t.a ? 'A' : score >= t.b ? 'B' : score >= t.c ? 'C' : 'D',
   evidence: Math.round(evidence), range: Math.round(range), data: Math.round(data), record: Math.round(record),
  };
 }

 // How much evidence prices a row, in one word: the comparables behind its multiple.
 function confOf(backing) {
  if (backing >= 5) return 'deep';
  if (backing >= 3) return 'moderate';
  if (backing >= 1) return 'thin';
  return 'global';
 }

 // FNV-1a over the text's code units, as eight hex digits: the fingerprint lib/model.ts
 // stamps over each farm plan, so the checks panel can prove a regenerated plan matches.
 function digestOf(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
 }

 // A note paragraph, the page's recurring small print: panels and drawers build many.
 function note() { return el.apply(null, ['p', { class: 'note' }].concat(Array.prototype.slice.call(arguments))); }

 TR.fmt = { usd: fmtUsd, pct: fmtPct, age: fmtAge, mult: fmtMult };
 TR.el = el;
 TR.note = note;
 TR.digestOf = digestOf;
 TR.impliedOf = impliedOf;
 TR.headlineOf = headlineOf;
 TR.gradeOf = gradeOf;
 TR.confOf = confOf;
})();
