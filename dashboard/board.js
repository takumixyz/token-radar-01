// Earlylight's board views: chrome, the ranked board, the live table.
(function () {
 'use strict';

 var el = TR.el;
 var div = TR.div;
 var fmt = TR.fmt;
 var PAGE_SIZE = 25;

 /** A table cell. */
 function td(text, cls) { return el('td', { class: cls || 'num', text: text }); }

 /** A name cell: name, category and chains, and any record flags. */
 function nameCell(r, flags) {
  var kids = [TR.b(r.name), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })];
  if (flags && flags.length) kids.push(el('span', { class: 'flags', text: flags.join(' · ') }));
  return el('td', null, div('name', kids));
 }

 /** A select's wiring: set the key, back to page one, re-render. */
 function pick(elm, key) { elm.addEventListener('change', function () { TR.state[key] = elm.value; TR.state.page = 1; TR.writeHash(); TR.render(); }); }

 /** A labelled control. */
 function field(forId, label, control) { return div('field', el('label', forId ? { for: forId, text: label } : { text: label }), control); }

 function header() {
  return el('header', { class: 'top' },
   div('brand', el('span', { class: 'mark', 'aria-hidden': 'true' }),
    el('span', null, el('span', { class: 'brand-name', text: 'Earlylight' }), el('span', { class: 'brand-sub', text: 'token launch radar' }))),
   div('top-meta',
    el('span', null, 'Snapshot ', TR.b(TR.DATA.as_of)),
    el('span', { text: 'DefiLlama protocol index' }),
    el('span', null, 'Model ', TR.b(TR.DATA.model_version))));
 }

 function lede() {
  var D = TR.DATA;
  var top = D.rows[0];
  var thin = D.rows.filter(function (r) { return r.backing === 1; }).length;
  var deep = D.rows.filter(function (r) { return r.backing >= 5; }).length;
  var facts = [
   ['Watchlist covered', D.rows.filter(function (r) { return r.watchlist; }).length + ' / ' + D.watchlist_size],
   ['Pre-token rows scored', D.board_size],
   ['Early rows below the floor', D.early_size],
   ['Set aside, each with a reason', D.set_asides.length],
   ['Live-token protocols, kept apart', D.live_total],
   ['Median market multiple', fmt.mult(D.calibration.global_median)],
   ['Backtest median (leave-one-out)', D.backtest.median_ratio.toFixed(2) + 'x of the actual cap'],
   ['Rows priced on 5+ comparables', deep],
   ['Rows priced on a single comparable', thin],
  ];
  return el('section', { class: 'lede' },
   div(null,
    el('h1', { text: D.board_size + ' pre-token protocols, ranked by implied value' }),
    el('p', null,
     'The watchlist is the floor: every protocol with at least ', TR.b('$' + Math.round(D.floor_usd / 1e6) + 'M'),
     ' of TVL and no token on record. The early radar adds ', TR.b(D.early_size),
     ' pre-token protocols below that floor, so the board finds launches early. Rank 1 is ',
     TR.b(top ? top.name : 'n/a'), ' at ', TR.b(top ? fmt.usd(top.implied_value_usd) : 'n/a'),
     ' of implied value — the model price discounted toward its range\u2019s low end by the share of its multiple the category\u2019s own evidence did not earn, with the undiscounted price beside it. Implied value is a model, not a promise: every row carries a confidence grade, names the live protocols pricing it, and shows the range their middle half implies. Every figure is re-checked in the browser, and the model\u2019s leave-one-out track record on the protocols that did launch is printed in full below.')),
   div('facts', facts.map(function (f) { return div('fact', el('span', { text: f[0] }), TR.b(f[1])); })));
 }

 function options(list, current, allLabel) {
  return [el('option', { value: 'all', text: allLabel })].concat(list.map(function (v) {
   return el('option', { value: v, text: v, selected: v === current ? 'selected' : null });
  }));
 }

 function controls() {
  var D = TR.DATA;
  var state = TR.state;
  var categories = Array.from(new Set(D.rows.map(function (r) { return r.category || 'Other'; }))).sort();
  var chains = Array.from(new Set(D.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
  var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
  search.addEventListener('input', function () { state.q = search.value; state.page = 1; TR.writeHash(); TR.render(); });
  var cat = el('select', { id: 'category', 'aria-label': 'Filter by category' }, options(categories, state.category, 'All categories'));
  pick(cat, 'category');
  var chain = el('select', { id: 'chain', 'aria-label': 'Filter by chain' }, options(chains, state.chain, 'All chains'));
  pick(chain, 'chain');
  var scope = el('select', { id: 'scope', 'aria-label': 'Watchlist or early' },
   [['all', 'Watchlist + early'], ['watchlist', 'Watchlist only'], ['early', 'Early only']].map(function (o) {
    return el('option', { value: o[0], text: o[1], selected: state.scope === o[0] ? 'selected' : null });
   }));
  pick(scope, 'scope');
  return div('controls',
   field('q', 'Search', search),
   field('category', 'Category', cat),
   field('chain', 'Chain', chain),
   field('scope', 'Scope', scope),
   field(null, 'Token status', div('tabs', tabButton('pre-token', 'Pre-token'), tabButton('live', 'Live token'))),
   el('span', { class: 'count', text: state.tab === 'pre-token' ? TR.rows().length + ' rows shown' : D.live.length + ' of ' + D.live_total + ' live-token protocols shown' }));
 }

 function sortHeader(key, label) {
  var state = TR.state;
  return el('th', { scope: 'col' },
   el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } state.page = 1; TR.render(); } },
    label, state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null));
 }

 /** A tab button. */
 function tabButton(tab, label) {
  var state = TR.state;
  return el('button', { type: 'button', 'aria-pressed': state.tab === tab ? 'true' : 'false', text: label, onclick: function () { state.tab = tab; state.page = 1; TR.render(); } });
 }

 /** A pager button. */
 function pagerButton(label, disabled, delta) {
  return el('button', { class: 'button', type: 'button', text: label, disabled: disabled ? 'disabled' : null, onclick: function () { TR.state.page += delta; TR.render(); } });
 }

 function boardTable() {
  var D = TR.DATA;
  var state = TR.state;
  var list = TR.sortedRows(TR.rows());
  if (list.length === 0) {
   return div('panel', div('empty',
    el('h2', { text: 'No protocol matches that filter' }),
    el('p', { text: 'Clear the search or pick another category to see the board again.' }),
    el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.scope = 'all'; state.page = 1; TR.writeHash(); TR.render(); } })));
  }
  var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (state.page > pages) state.page = pages;
  var page = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
  // Record flags, computed from the whole board.
  var catTop = {};
  var catCount = {};
  var topTvl = {};
  D.rows.forEach(function (r) {
   var c = r.category || 'Other';
   catCount[c] = (catCount[c] || 0) + 1;
   if (!catTop[c] || r.tvl_usd > catTop[c].tvl_usd) catTop[c] = r;
  });
  D.rows.slice().sort(function (a, b) { return b.tvl_usd - a.tvl_usd; }).slice(0, 10).forEach(function (r) { topTvl[r.slug] = true; });
  function flagsOf(r) {
   var c = r.category || 'Other';
   var flags = [];
   if (catCount[c] === 1) flags.push('sole pre-token in ' + c);
   else if (catTop[c] === r) flags.push('largest pre-token in ' + c);
   if (topTvl[r.slug]) flags.push('top-10 TVL on the board');
   return flags;
  }
  var max = (TR.sortedRows(D.rows)[0] || { implied_value_usd: 1 }).implied_value_usd || 1;
  var tbody = TR.tbodyOf(page, function (r) {
   var growth = r.change_7d === null ? 'n/a' : fmt.pct(r.change_7d);
   var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
   return el('tr', {
    'data-selected': state.selected === r.slug ? 'true' : 'false',
    tabindex: '0',
    onclick: function () { TR.openDetail(r.slug); },
    onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); TR.openDetail(r.slug); } }
   },
    td(r.rank), nameCell(r, flagsOf(r)),
    td(fmt.usd(r.tvl_usd)), td(growth, 'num ' + growthClass),
    td(fmt.age(r.age_days)), td(fmt.mult(r.multiple), 'mult'),
    TR.gradeCell(r),
    el('td', null, div('implied',
     el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
     div('name', el('span', { class: 'num', text: fmt.usd(r.implied_value_usd) }), el('span', { class: 'sub', text: 'model ' + fmt.usd(r.point_value_usd) })))),
    el('td', null, el('span', { class: r.watchlist ? 'pill watch' : 'pill early', text: r.watchlist ? 'watchlist' : 'early' })));
  });
  return div('panel',
   div('table-wrap',
    el('table', null,
     el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. The grade is a verdict on the evidence behind the price, not a second ranking. Select a row for its model and farm plan. A flag marks a snapshot record: the row is its category\u2019s largest or only pre-token protocol, or one of the board\u2019s ten largest by TVL.' }),
     el('thead', null, el('tr', null,
      [['implied', 'Rank'], ['name', 'Protocol'], ['tvl', 'TVL'], ['growth', '7d'], ['age', 'Age'], ['multiple', 'Multiple'], ['confidence', 'Confidence'], ['implied', 'Implied value']].map(function (c) { return sortHeader(c[0], c[1]); }),
      el('th', { scope: 'col', text: 'Scope' }))),
     tbody)),
   div('pager', el('span', { text: 'Page ' + state.page + ' of ' + pages + ' (' + list.length + ' rows)' }), el('span', { class: 'spacer' }), pagerButton('Previous', state.page <= 1, -1), pagerButton('Next', state.page >= pages, 1)));
 }

 function liveTable() {
  var D = TR.DATA;
  var tbody = TR.tbodyOf(D.live, function (r) {
   return el('tr', null,
    el('td', null, el('span', { class: 'pill live', text: 'live' })), nameCell(r),
    td(fmt.usd(r.tvl_usd)), el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmt.pct(r.change_7d) }),
    td(fmt.usd(r.mcap_usd)), td(fmt.mult(r.multiple), 'mult'));
  });
  return div('panel',
   div('table-wrap',
    el('table', null,
     el('caption', { class: 'sub', text: 'Token live: the ' + D.live.length + ' largest of the ' + D.live_total + ' protocols that already trade: their market cap is a fact, not a model, and their mcap / TVL is the multiple the model calibrates on. They sit outside the pre-token ranking.' }),
     el('thead', null, el('tr', null, ['Status', 'Protocol', 'TVL', '7d', 'Market cap', 'mcap / TVL'].map(function (t) { return el('th', { scope: 'col', text: t }); }))),
     tbody)));
 }

 TR.header = header;
 TR.lede = lede;
 TR.controls = controls;
 TR.boardTable = boardTable;
 TR.liveTable = liveTable;
})();
