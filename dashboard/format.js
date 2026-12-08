// Earlylight's formatting and scoring helpers: the numbers a reader sees, the one element
// builder every view uses, and the two recomputations (implied value, confidence grade) that
// let the page check its own data against the model in lib/model.ts.
window.TR = window.TR || {};
(function () {
  'use strict';

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(2) + 'x';
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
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

  // The model in one function: the page recomputes a row from the snapshot figures and checks
  // the number board.json carries, so the page's code and the board's data are visibly the
  // same arithmetic.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * row.multiple * row.growth_multiplier * row.maturity_multiplier));
  }

  // The confidence grade, recomputed with the same published weights lib/model.ts uses:
  // evidence (live comparables, log scale), range tightness (the middle half's spread, log
  // scale), data completeness (growth reported, listing date recorded). A verdict on the
  // evidence behind the price, never a second ranking.
  function gradeOf(row, m) {
    var evidence = (m.confidence_backing_weight * Math.log(1 + row.backing)) / Math.log(1 + m.confidence_backing_cap);
    var spread = row.implied_low_usd > 0 && row.implied_high_usd > row.implied_low_usd
      ? Math.log(row.implied_high_usd / row.implied_low_usd)
      : Math.log(m.confidence_spread_cap);
    var range = m.confidence_range_weight * Math.max(0, 1 - spread / Math.log(m.confidence_spread_cap));
    var data = m.confidence_data_weight * ((row.change_7d !== null && row.change_7d !== undefined ? 0.5 : 0) + (row.age_days !== null && row.age_days !== undefined ? 0.5 : 0));
    var score = Math.round(evidence + range + data);
    return {
      score: score,
      grade: score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D',
      evidence: Math.round(evidence),
      range: Math.round(range),
      data: Math.round(data),
    };
  }

  // How much evidence prices a row, in one word: the live protocols behind its category multiple.
  function confOf(backing) {
    if (backing >= 5) return { word: 'deep', cls: 'deep' };
    if (backing >= 3) return { word: 'moderate', cls: 'moderate' };
    if (backing >= 1) return { word: 'thin', cls: 'thin' };
    return { word: 'global', cls: 'global' };
  }

  TR.fmt = { usd: fmtUsd, pct: fmtPct, age: fmtAge, mult: fmtMult };
  TR.el = el;
  TR.impliedOf = impliedOf;
  TR.gradeOf = gradeOf;
  TR.confOf = confOf;
})();
