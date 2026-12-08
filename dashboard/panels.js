// Earlylight's standing panels: Mirages, model, checks, footer.
(function () {
 'use strict';

 var el = TR.el;
 var div = TR.div;
 var fmt = TR.fmt;
 var note = TR.note;

 var REASON_LABEL = { exchange: 'Exchange', versioned: 'Versioned pool', 'above-floor': 'Not on the watchlist' };
 var REASON_TEXT = {
  exchange: 'an exchange: the house rule sets exchanges aside, and there is no token launch to farm',
  versioned: 'a versioned pool of another protocol: the parent carries any launch, not this pool',
  'above-floor': 'above the floor but not on the watchlist: the list is the authority there, and the snapshot carries no record to overrule it',
 };

 /** The panels' cells and head. */
 function td(text, cls) { return el('td', cls ? { class: cls, text: text } : { text: text }); }
 function thead(cols) { return el('thead', null, el('tr', null, cols.map(function (c) { return el('th', { text: c }); }))); }

 /** A predicted / actual ratio at its earned precision. */
 function ratioText(n) { return (n >= 100 ? Math.round(n) : n >= 1 ? n.toFixed(2) : n.toFixed(4)) + 'x'; }

 /** A name cell with its category beside it. */
 function nameTd(x) { return el('td', null, TR.b(x.name), el('span', { class: 'sub', text: ' ' + (x.category || 'Other') })); }

 /** A panel table in its scrolling wrap. */
 function table(cols, body, cls, wrap) {
  return div('table-wrap' + (wrap ? ' ' + wrap : ''), el('table', { class: 'calib' + (cls ? ' ' + cls : '') }, thead(cols), body));
 }

 // The catch view: the two claims a reader is likeliest to over-trust.
 function miragesPanel() {
  var D = TR.DATA;
  // (a) Rank collapse at the range's low end.
  var collapse = D.rows.map(function (r) {
   var lowRank = 1 + D.rows.filter(function (o) { return o.implied_low_usd > r.implied_low_usd; }).length;
   return { r: r, lowRank: lowRank, drop: lowRank - r.rank };
  }).filter(function (c) { return c.drop > 0; })
   .sort(function (a, b) { return b.drop - a.drop || b.r.implied_value_usd - a.r.implied_value_usd; })
   .slice(0, 7);
  var collapseBody = TR.tbodyOf(collapse, function (c) {
   return el('tr', null, nameTd(c.r), td('#' + c.r.rank, 'num'), td(fmt.usd(c.r.implied_value_usd), 'num'),
    td(fmt.usd(c.r.implied_low_usd), 'num'), td('#' + c.lowRank + ' (-' + c.drop + ')', 'num neg'), TR.gradeCell(c.r));
  });
  // (b) The TVL crown: a TVL-only table's top, all set aside.
  var crownBody = TR.tbodyOf(D.set_asides.slice(0, 6), function (s) {
   return el('tr', null, td('#' + s.naive_rank, 'num'), nameTd(s), td(fmt.usd(s.tvl_usd), 'num'), td(REASON_LABEL[s.reason]));
  });
  var top = collapse[0];
  var crownTop = D.set_asides[0];
  return el('section', { class: 'panel model', id: 'mirages', 'aria-label': 'Mirages: where the headline misleads' },
   el('h2', { text: 'Mirages: where the headline misleads' }),
   note(
    'A rank is only as solid as the range under it. Priced at the low end of its own range, ',
    TR.b(top ? top.r.name : ''), ' falls from #', TR.b(top ? top.r.rank : ''),
    ' to #', TR.b(top ? top.lowRank : ''),
    ' — its headline rank is mostly range width. A TVL-only table would crown ',
    TR.b(crownTop ? crownTop.name : ''), ' at ', TR.b(crownTop ? fmt.usd(crownTop.tvl_usd) : ''),
    ', set aside before any ranking starts: ' + (crownTop ? REASON_TEXT[crownTop.reason] : '') +
    '. Both checks are computed from the same snapshot as the board.'),
   el('h3', { text: 'Rank collapse: priced at the low end of the range' }),
   table(['Protocol', 'Rank', 'Implied', 'Low end', 'Rank at low end', 'Grade'], collapseBody, 'tight'),
   el('h3', { text: 'What a TVL table would crown' }),
   table(['TVL rank', 'Protocol', 'TVL', 'Why it is not ranked'], crownBody, 'tight'),
   note('Every protocol in the second table is in the set-aside ledger below, with its reason.'));
 }

 function modelPanel() {
  var D = TR.DATA;
  var m = D.model;
  var bands = D.grade_bands;
  var cal = D.grade_calibration;
  var tbody = TR.tbodyOf(D.calibration.categories, function (c) {
   return el('tr', null, td(c.category), td(c.live_count, 'num'),
    td(fmt.mult(c.multiple), 'num'), td(fmt.mult(c.low_multiple) + ' to ' + fmt.mult(c.high_multiple), 'num'));
  });
  tbody.appendChild(el('tr', null,
   el('td', null, TR.b('Global (no priced category)')),
   td(D.calibration.live_count, 'num'), td(fmt.mult(D.calibration.global_median), 'num'), td('fallback', 'num')));
  // The set-aside ledger: every unranked no-token protocol and its reason.
  var ledgerBody = TR.tbodyOf(D.set_asides, function (s) {
   return el('tr', null, nameTd(s), td(fmt.usd(s.tvl_usd), 'num'), td(REASON_TEXT[s.reason]));
  });
  var groupLines = D.set_aside_groups.map(function (g) {
   return el('li', null, TR.b(REASON_LABEL[g.reason] + ': ' + g.count + ' protocols, ' + fmt.usd(g.tvl_usd) + ' of TVL'), ' — ' + REASON_TEXT[g.reason] + '.');
  });
  // The backtest's widest misses, named.
  var bt = D.backtest;
  var missBody = TR.tbodyOf(bt.misses, function (x) {
   return el('tr', null, nameTd(x), td(fmt.usd(x.predicted_usd), 'num'), td(fmt.usd(x.actual_usd), 'num'), td(ratioText(x.ratio), 'num'));
  });
  return el('section', { class: 'panel model', 'aria-label': 'Model' },
   el('h2', { text: 'The model: ' + D.model_version }),
   note(
    'The model price is TVL x category multiple x growth multiplier x maturity multiplier. The category multiple is the median ' +
    'mcap / TVL of the category\u2019s live protocols, shrunk toward the global median (' + fmt.mult(D.calibration.global_median) +
    ') in log space: the category\u2019s own figure carries weight n against ' + m.shrink_prior + ' phantom protocols at the global figure, ' +
    'so a category priced on one live protocol keeps only about ' + Math.round(100 / (1 + m.shrink_prior)) +
    '% of the distance to its own median, and a deep category barely moves. The growth multiplier is 1 + the seven-day TVL change x ' +
    m.growth_weight + ', clamped to ' + m.growth_floor + '% to +' + m.growth_cap + '%, so it runs ' +
    (1 + (m.growth_floor / 100) * m.growth_weight).toFixed(2) + 'x to ' + (1 + (m.growth_cap / 100) * m.growth_weight).toFixed(2) +
    'x: a strong week raises the price without deciding it. The maturity multiplier is ' + m.maturity_floor.toFixed(2) +
    'x at listing, rising by ' + m.maturity_range.toFixed(2) + ' over the first ' + m.maturity_days +
    ' days to 1.00x; an unrecorded listing date counts as ' + m.unknown_age_days + ' days.'),
   note(
    'The headline the board ranks by discounts that price toward the low end of the row\u2019s own range — the category\u2019s ' +
    'first-to-third quartile multiples, shrunk the same way — by doubt, the share of the multiple the category\u2019s own evidence did not earn: ' +
    'doubt = ' + m.shrink_prior + ' / (comparables + ' + m.shrink_prior + '), the shrinkage\u2019s own prior weight. One comparable leaves ' +
    Math.round((100 * m.shrink_prior) / (1 + m.shrink_prior)) + '% of the price unearned, so its headline sits that far from the model price toward the low end; ' +
    m.confidence_backing_cap + ' comparables leave ' + Math.round((100 * m.shrink_prior) / (m.confidence_backing_cap + m.shrink_prior)) +
    '%, and a category with no live protocol is priced at its low end outright. The model price rides beside the headline on the board ' +
    'and in every drawer: the discount is a line of the equation, not a quiet edit.'),
   el('h3', { text: 'The confidence grade: the evidence behind the price' }),
   note(
    'Each row carries a confidence score from 0 to 100 — a verdict on the evidence behind its price, never a second ranking; ' +
    'the board ranks by implied value alone. Evidence: ' + m.confidence_backing_weight + ' points for the live comparables behind the category multiple, log-scaled, ' +
    'so one comparable to two is worth more than nine to ten, capped at ' + m.confidence_backing_cap + ' comparables. ' +
    'Range: ' + m.confidence_range_weight + ' points for how tight the category\u2019s middle half is around the point value, log-scaled, ' +
    'and a range ' + m.confidence_spread_cap + 'x wide earns none. Data: ' + m.confidence_data_weight + ' points, half for a reported seven-day growth ' +
    'and half for a recorded listing date — the two snapshot fields the model must otherwise assume. Record: ' + m.confidence_age_weight +
    ' points for how long the protocol itself has run tokenless, log-scaled to ' + m.confidence_age_cap_days +
    ' days — the one term that is the row\u2019s own, not its category\u2019s.'),
   note(
    'The letters are this board\u2019s own quartiles, cut from the scores: A at ' + bands.a + ' and up (' + cal.counts.A + ' rows), B at ' +
    bands.b + ' (' + cal.counts.B + '), C at ' + bands.c + ' (' + cal.counts.C + '), D below (' + cal.counts.D + ') — every letter exercised, ' +
    'where fixed cutoffs left a single row in D. The score is the verdict; the letter is its standing on this board. The weights are judgment, ' +
    'so their stability is measured, not asserted: scaling any one by a tenth moves no score by more than ' + cal.max_score_move +
    ' points, and at most ' + cal.max_band_flips + ' of the ' + D.board_size + ' rows across a letter line. ' +
    'The grade is printed on the board and recomputed in the detail drawer, so it can be checked like the price.'),
   el('h3', { text: 'What the radar does not rank, and why' }),
   note(
    'The snapshot holds ' + (D.board_size + D.live_total + D.set_asides.length) + ' protocols. ' + D.board_size + ' are ranked above, ' + D.live_total +
    ' already record a token (the Live view shows the largest), and ' + D.set_asides.length + ' record no token but are set aside, in three classes:'),
   el('ul', { class: 'groups' }, groupLines),
   note(
    'The set-asides hold wrapped, staked and bridged products and anything the watchlist did not pick: pricing one would price ' +
    'a host asset\u2019s value as if it were a launch.'),
   table(['Set-aside protocol', 'TVL', 'Reason'], ledgerBody, '', 'ledger'),
   el('h3', { text: 'Calibration: market multiple by category' }),
   note('Read from the snapshot at build time: ' + D.calibration.live_count + ' live protocols across ' + D.calibration.categories.length + ' priced categories — nothing hardcoded: change the snapshot and every multiple, range and grade moves.'),
   table(['Category', 'Live protocols', 'Multiple used', 'Range multiples'], tbody),
   note('A row is only as good as its category\u2019s evidence: the board shows the backing beside every price, the grade weighs it, and the drawer names the protocols behind the multiple.'),
   el('h3', { text: 'The model\u2019s track record: a leave-one-out backtest' }),
   note(
    'Belief should be earned, so the model is tested where the answer is known. Each of the snapshot\u2019s ' + bt.live_total +
    ' live protocols is removed from the calibration in turn and priced by the model\u2019s formula — TVL x the leave-one-out ' +
    'category multiple x its own growth x its own maturity — as if still pre-token, then set against its actual market cap. ' +
    'The evidence discount is left out: it is a ranking haircut toward the cautious end, not a price estimate. ' +
    bt.skipped_single + ' sit in a category of one, where removing them leaves nothing to price from, ' +
    'so the test covers ' + bt.tested + '. The median prediction lands at ' + bt.median_ratio.toFixed(2) + 'x the actual cap; ' +
    bt.within_2x + ' of ' + bt.tested + ' predictions land within 2x of the cap priced, and ' + bt.within_3x + ' within 3x. ' +
    'The spread is wide because the snapshot\u2019s own multiples are wide (0.0003x to 400x), and that spread, measured ' +
    'rather than asserted away, is why every row carries a range, a discount and a grade instead of a bare point. ' +
    'The widest misses are named, not trimmed:'),
   table(['Backtest miss', 'Predicted', 'Actual cap', 'Predicted / actual'], missBody, 'tight'),
   note('The misses carry their own lesson: the widest price something wider or narrower than the row — a parent protocol, an exchange, funds only passing through — which is why the radar sets exchanges and versioned pools aside rather than pricing them.'),
   catTable(bt));
 }

 /** The backtest by category (3+ tested, four to a row); its caption names the
  *  truest and widest. */
 function catTable(bt) {
  var cats = bt.categories;
  var med = function (c) { return c.median_ratio.toFixed(2) + 'x'; };
  var byMiss = cats.slice().sort(function (a, b) { return Math.abs(Math.log(a.median_ratio)) - Math.abs(Math.log(b.median_ratio)); });
  var cells = [];
  cats.forEach(function (c) { cells.push(td(c.category), td(c.tested, 'num'), td(med(c), 'num')); });
  while (cells.length % 12) cells.push(td(''));
  var body = el('tbody');
  for (var i = 0; i < cells.length; i += 12) body.appendChild(el.apply(null, ['tr', null].concat(cells.slice(i, i + 12))));
  var head = [];
  for (var h = 0; h < 4; h++) head.push('Category', 'Tested', 'Median');
  var last = byMiss.length - 1;
  return div('table-wrap', el('table', { class: 'calib tight' },
   el('caption', { class: 'sub', text: 'By category — median predicted / actual, categories with 3+ tested. Truest: ' + byMiss[0].category + ' (' + med(byMiss[0]) + ') and ' + byMiss[1].category + ' (' + med(byMiss[1]) + '). Widest: ' + byMiss[last].category + ' (' + med(byMiss[last]) + ') and ' + byMiss[last - 1].category + ' (' + med(byMiss[last - 1]) + ').' }),
   thead(head), body));
 }

 // The checks panel: recomputations over every row at once, FAIL included.
 function checksPanel() {
  var D = TR.DATA;
  var m = D.model;
  var rows = D.rows;
  var n = rows.length;
  var byRank = rows.slice().sort(function (a, b) { return a.rank - b.rank; });
  var ranksOk = byRank.every(function (r, i) { return r.rank === i + 1 && (i === 0 || r.implied_value_usd <= byRank[i - 1].implied_value_usd); });
  var calib = {};
  D.calibration.categories.forEach(function (c) { calib[c.category] = c.multiple; });
  // The per-row checks, as data: label, test, closing words.
  var ROW_CHECKS = [
   ['Range brackets the headline', function (r) { return r.implied_low_usd <= r.implied_value_usd && r.implied_value_usd <= r.implied_high_usd; }, 'rows with low \u2264 implied \u2264 high'],
   ['Headline recomputed from the factors', function (r) { return Math.abs(TR.headlineOf(r, m).headline - r.implied_value_usd) <= Math.max(2, r.implied_value_usd * 0.002); }, 'rows match the board figure within rounding'],
   ['Grade recomputed from the published weights', function (r) { var g = TR.gradeOf(r, m, D.grade_bands); return g.score === r.confidence && g.grade === r.grade; }, 'rows: score and letter both match'],
   ['Farm plans regenerate byte for byte', function (r, i) { return TR.digestOf(TR.farmSteps(r).join('\n')) === D.farm_digests[i]; }, 'regenerated plans match the shipped plan fingerprint'],
   ['Every multiple matches the calibration table', function (r) {
     var e = calib[r.category === null ? '(none)' : r.category];
     return Math.abs(r.multiple - (e === undefined ? Math.min(m.multiple_cap, Math.max(m.multiple_floor, D.calibration.global_median)) : e)) < 0.0001;
    }, 'rows priced by their category\u2019s table entry'],
  ];
  var rowResults = ROW_CHECKS.map(function (c) {
   var k = rows.filter(c[1]).length;
   return [c[0], k === n, k + ' of ' + n + ' ' + c[2]];
  });
  var watch = rows.filter(function (r) { return r.watchlist; }).length;
  var ledgerCounts = {};
  var ledgerTvl = {};
  D.set_asides.forEach(function (s) { ledgerCounts[s.reason] = (ledgerCounts[s.reason] || 0) + 1; ledgerTvl[s.reason] = (ledgerTvl[s.reason] || 0) + s.tvl_usd; });
  var ledgerOk = D.set_aside_groups.every(function (g) { return ledgerCounts[g.reason] === g.count && Math.abs(ledgerTvl[g.reason] - g.tvl_usd) < 1; })
   && D.set_aside_groups.reduce(function (a, g) { return a + g.count; }, 0) === D.set_asides.length;
  var universe = n + D.live_total + D.set_asides.length;
  var checks = [
   ['Universe accounted', universe === D.protocol_total, universe + ' of ' + D.protocol_total + ' protocols: ' + n + ' ranked + ' + D.live_total + ' live-token + ' + D.set_asides.length + ' set aside'],
   ['Watchlist covered', watch === D.watchlist_size, watch + ' of ' + D.watchlist_size + ' watchlist protocols on the board'],
   ['Ranks run 1 to ' + n + ', value never rises', ranksOk, n + ' ranks, each once, implied value non-rising with rank'],
   rowResults[0], rowResults[1], rowResults[2], rowResults[3],
   ['Set-aside ledger adds up', ledgerOk, D.set_asides.length + ' set-asides: group counts and TVL sums recount exactly'],
   rowResults[4],
  ];
  var passed = checks.filter(function (c) { return c[1]; }).length;
  var body = TR.tbodyOf(checks, function (c) {
   return el('tr', null,
    el('td', null, el('span', { class: 'grade g' + (c[1] ? 'b' : 'd'), text: c[1] ? 'pass' : 'FAIL' }), ' ', TR.b(c[0])),
    td(c[2]));
  });
  return el('section', { class: 'panel model', id: 'checks', 'aria-label': 'Checks: the page audits its own data' },
   el('h2', { text: 'Checks: this page audits its own data' }),
   note('Run in your browser just now, against the data this page ships: ' + passed + ' of ' + checks.length + ' checks pass — the same recomputations the drawers run one row at a time, here over every row at once.'),
   table(['Check', 'Counted result'], body, 'tight'));
 }

 function footer() {
  var D = TR.DATA;
  return el('footer', { class: 'foot' },
   el('p', null,
    TR.b('Earlylight'),
    ' — a token launch radar, built from the DefiLlama protocol index snapshot of ' + D.as_of +
    ' (' + (D.board_size + D.live_total + D.set_asides.length) + ' protocols). Implied value is a model of what a launch could price at — ' +
    'not a forecast, not financial advice. No row was placed by hand; no name is special-cased.'));
 }

 TR.miragesPanel = miragesPanel;
 TR.modelPanel = modelPanel;
 TR.checksPanel = checksPanel;
 TR.footer = footer;
})();
