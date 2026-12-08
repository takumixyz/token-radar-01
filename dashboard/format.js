// Earlylight's helpers: the element builder, number formats, and the
// recomputations that let the page check its own data.
window.TR = window.TR || {};(function () {
 'use strict';

 function bad(n) { return n === null || n === undefined || !isFinite(n); }

 function fmtUsd(n) {
  if (bad(n)) return 'n/a';
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Math.round(n);
 }
 function fmtPct(n) { return bad(n) ? 'n/a' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
 function fmtAge(days) {
  if (days === null || days === undefined) return 'unknown';
  return days >= 365 ? (days / 365).toFixed(1) + 'y' : Math.max(0, Math.round(days)) + 'd';
 }
 function fmtMult(n) { return bad(n) ? 'n/a' : n.toFixed(2) + 'x'; }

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
   else node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
 }

 // The model price, recomputed from the row's figures.
 function impliedOf(row) { return Math.max(1, Math.round(row.tvl_usd * row.multiple * row.growth_multiplier * row.maturity_multiplier)); }

 // The headline: the price slid toward its low end by doubt, in log space.
 function headlineOf(row, m) {
  var point = impliedOf(row);
  var doubt = m.shrink_prior / (row.backing + m.shrink_prior);
  var headline = Math.max(1, Math.round(Math.exp((1 - doubt) * Math.log(point) + doubt * Math.log(row.implied_low_usd))));
  return { point: point, doubt: doubt, headline: headline };
 }

 // The confidence grade, recomputed from the published weights.
 function gradeOf(row, m, bands) {
  var evidence = m.confidence_backing_weight * Math.min(1, Math.log(1 + row.backing) / Math.log(1 + m.confidence_backing_cap));
  var spread = row.implied_low_usd > 0 && row.implied_high_usd > row.implied_low_usd
   ? Math.log(row.implied_high_usd / row.implied_low_usd) : Math.log(m.confidence_spread_cap);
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

 // The evidence behind a row in one word.
 function confOf(backing) { return backing >= 5 ? 'deep' : backing >= 3 ? 'moderate' : backing >= 1 ? 'thin' : 'global'; }

 // FNV-1a, as eight hex digits: the fingerprint lib/model.ts stamps over each
 // farm plan; the checks panel proves a regenerated plan by it.
 function digestOf(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
 }

 // A note paragraph: the recurring small print.
 function note() { return el.apply(null, ['p', { class: 'note' }].concat(Array.prototype.slice.call(arguments))); }

 // A row's grade cell: the board and the collapse table show the same one.
 function gradeCell(r) {
  return el('td', null, el('div', { class: 'name' },
   el('span', { class: 'grade g' + r.grade.toLowerCase(), text: r.grade + ' · ' + r.confidence }),
   el('span', { class: 'sub', text: r.backing === 0 ? 'global median' : r.backing + (r.backing === 1 ? ' comparable' : ' comparables') })));
 }

 // A bold element over its text.
 function b(text) { return el('b', { text: text }); }

 // A div with a class (or none).
 function div(cls) { return el.apply(null, ['div', cls ? { class: cls } : null].concat(Array.prototype.slice.call(arguments, 1))); }

 // A table body from a list and its row builder.
 function tbodyOf(list, fn) { var b = el('tbody'); list.forEach(function (x, i) { b.appendChild(fn(x, i)); }); return b; }

 TR.fmt = { usd: fmtUsd, pct: fmtPct, age: fmtAge, mult: fmtMult };
 TR.el = el;
 TR.div = div;
 TR.tbodyOf = tbodyOf;
 TR.note = note;
 TR.b = b;
 TR.gradeCell = gradeCell;
 TR.digestOf = digestOf;
 TR.impliedOf = impliedOf;
 TR.headlineOf = headlineOf;
 TR.gradeOf = gradeOf;
 TR.confOf = confOf;
})();
